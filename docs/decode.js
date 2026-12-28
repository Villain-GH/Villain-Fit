// Reads one model out of the player's own packs.rpf. Vertex and index layout: 24/24/16 bit positions, meshlet triangles.
const u16 = (d, o) => d.getUint16(o, true), u32 = (d, o) => d.getUint32(o, true), f32 = (d, o) => d.getFloat32(o, true);
const need = (ok, why) => { if (!ok) throw new Error(why); };

export class FileSource {
  constructor(file) { this.file = file; this.size = file.size; }
  async read(at, len) { return this.file.slice(at, at + len).arrayBuffer(); }
}
export async function inflate(bytes, len) {
  const out = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
  need(out.byteLength === len, 'the file is not the version this site knows');
  return new Uint8Array(out);
}
/** model: [name, [[offset, packed, unpacked]...], [[vb, vbSize, ib, ibSize]...]] -> {pos, uv, idx, nrm, box} */
export async function loadModel(src, [, parts, geos], rig) {
  const from = Math.min(...parts.map(p => p[0])), to = Math.max(...parts.map(p => p[0] + p[1]));
  need(to <= src.size, 'the file is shorter than this game version');
  const whole = to - from < 8e6 ? await src.read(from, to - from) : null;
  const bufs = await Promise.all(parts.map(async ([o, c, n]) => inflate(whole ? whole.slice(o - from, o - from + c) : await src.read(o, c), n)));
  const all = new Uint8Array(bufs.reduce((a, b) => a + b.length, 0)); let at = 0;
  for (const b of bufs) { all.set(b, at); at += b.length; }
  const g = geos.map(([vb, vs, ib, is], k) => geometry(all, vb, vs, ib, is, rig?.[k]));
  const nv = g.reduce((a, x) => a + x.n, 0), ni = g.reduce((a, x) => a + x.idx.length, 0);
  const pos = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = new Uint32Array(ni); let v = 0, i = 0;
  for (const x of g) { pos.set(x.pos, v * 3); uv.set(x.uv, v * 2); for (const k of x.idx) idx[i++] = k + v; v += x.n; }
  const box = [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]];
  for (const k of idx) for (let a = 0; a < 3; a++) { const p = pos[k * 3 + a]; if (p < box[0][a]) box[0][a] = p; if (p > box[1][a]) box[1][a] = p; }
  return { pos, uv, idx, nrm: normals(pos, idx), box, blob: g.length === 1 && g[0].rot === 0 ? g[0].blob : null, ...(g.length === 1 && g[0].bw ? { bw: g[0].bw, bones: g[0].bones } : {}) };
}
function geometry(b, vb, vs, ib, is, rig) {
  need(vb + vs <= b.length && ib + is <= b.length, 'model data out of bounds');
  const d = new DataView(b.buffer, vb, vs), slot = k => { const w = u32(d, 4 * k); return w ? [(w >>> 8) * 2, w & 255] : null; };
  need(u32(d, 0) === 0x4042 && slot(2), 'vertex block not known');
  const n = (slot(2)[0] - 0x80) / 8; need(n > 0 && n <= 65536 && 0x80 + 8 * n <= vs, 'vertex count out of range');
  const off = [0, 4, 8].map(o => f32(d, 0x60 + o)), sc = [0, 4, 8].map(o => f32(d, 0x70 + o)), rot = u32(d, 0x6c); need(rot < 3, 'axis order not known');
  const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), s = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    const o = 0x80 + 8 * i, a = u16(d, o);
    s[0] = (u16(d, o + 2) * 256 + (a >> 8)) * sc[0] + off[0]; s[1] = (u16(d, o + 4) * 256 + (a & 255)) * sc[1] + off[1]; s[2] = u16(d, o + 6) * sc[2] + off[2];
    if (rot === 0) { pos[3 * i] = -s[2]; pos[3 * i + 1] = s[1]; pos[3 * i + 2] = s[0]; } else for (let j = 0; j < 3; j++) pos[3 * i + j] = s[(j - rot + 2) % 3];
  }
  const t = slot(3); if (t && t[1] === 0x28 && t[0] + 4 * n <= vs) for (let i = 0; i < 2 * n; i++) uv[i] = u16(d, t[0] + 2 * i) / 8192;
  const e = new DataView(b.buffer, ib, is), nm = u32(e, 0) & 0xffff, nt = u32(e, 4), nl = u32(e, 8), T = 12 + 16 * nm, L = T + 4 * nt; need(nm && nt && L + 2 * nl <= is, 'index block not known');
  const idx = new Uint32Array(nt * 3);
  for (let i = 0; i < nt; i++) { const w = u32(e, T + 4 * i), m = w >>> 21; need(m < nm, 'triangle out of range'); const vo = u32(e, 12 + 16 * m + 4) & 0xffff; for (let k = 0; k < 3; k++) { const v = u16(e, L + 2 * (vo + ((w >>> (7 * k)) & 127))); need(v < n, 'vertex out of range'); idx[3 * i + k] = v; } }
  // Skin: eight influences a vertex, as palette index and weight. Weights are bytes (slots 6 and 7) that add up to 255; the indices are u32 (slot 9) and
  // the low u16 of each u32 pair (slot 8). `rig` says which palette index is which face bone (tools/rig.py); only those bones are kept: bw[vertex * bones + bone].
  let bw = null, bones = null; const s6 = slot(6), s7 = slot(7), s8 = slot(8), s9 = slot(9);
  if (rig && s6 && s7 && s8 && s9 && s6[0] + 4 * n <= vs && s7[0] + 4 * n <= vs && s8[0] + 16 * n <= vs && s9[0] + 16 * n <= vs) {
    bones = Object.keys(rig); const map = new Int16Array(256).fill(-1); bones.forEach((nm, k) => { map[rig[nm]] = k; }); bw = new Float32Array(n * bones.length);
    for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) {
      let k = map[Math.min(255, u32(d, s9[0] + 16 * i + 4 * j))]; if (k >= 0) bw[i * bones.length + k] += d.getUint8(s6[0] + 4 * i + j) / 255;
      k = map[Math.min(255, u16(d, s8[0] + 16 * i + 4 * j))]; if (k >= 0) bw[i * bones.length + k] += d.getUint8(s7[0] + 4 * i + j) / 255;
    }
  }
  return { n, pos, uv, idx, rot, blob: b.slice(vb, vb + 0x80 + 8 * n), bw, bones };
}
// Smooth over seams: vertices at the same place share a normal.
function normals(pos, idx) {
  const n = pos.length / 3, key = new Map(), id = new Uint32Array(n), nrm = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const k = `${Math.round(pos[3 * i] * 2e4)},${Math.round(pos[3 * i + 1] * 2e4)},${Math.round(pos[3 * i + 2] * 2e4)}`; let v = key.get(k); if (v === undefined) key.set(k, v = i); id[i] = v; }
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3], ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (const k of [a, b, c]) { const j = id[k / 3] * 3; nrm[j] += x; nrm[j + 1] += y; nrm[j + 2] += z; }
  }
  for (let i = 0; i < n; i++) { const j = id[i] * 3, l = Math.hypot(nrm[j], nrm[j + 1], nrm[j + 2]) || 1; if (id[i] === i) { nrm[j] /= l; nrm[j + 1] /= l; nrm[j + 2] /= l; } else { nrm[3 * i] = nrm[j]; nrm[3 * i + 1] = nrm[j + 1]; nrm[3 * i + 2] = nrm[j + 2]; } }
  return nrm;
}

// Hair is strands: every guide is drawn as a small bundle of thin ribbons that lie on the head.
const f16 = h => { const s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 31, m = h & 1023; return e ? s * 2 ** (e - 15) * (1 + m / 1024) : s * m * 2 ** -24; };
/** The curl the game names in a hair model (`..._wavy_...`, `..._curly_...`): [amplitude m, wavelength m, helix]. The strand file holds only the guides' own shape;
 *  how the game curls its child strands is not readable, so these sizes are estimates, not the game's. */
const CURL = { wavy: [.009, .09, false], curly: [.012, .045, true] };
export async function loadHair(src, pieces, model = '') {
  const guides = [];
  for (const [ns, np, d, ps] of await Promise.all(pieces.map(async ([o, c, n, ns, np, ps]) => [ns, np, new DataView((await inflate(await src.read(o, c), n)).buffer), ps]))) {
    need(u16(d, 0x58) === ns && u32(d, 0x5c) === np && u32(d, 0x44) === ps && ps + 8 * ns * np <= d.byteLength, 'hair not known');
    const step = np > 16 ? 2 : 1;
    for (let s = 0; s < ns; s++) { const g = []; for (let k = 0; k < np; k += k + step >= np && k < np - 1 ? np - 1 - k : step) { const o = ps + 8 * (s * np + k); g.push([f16(u16(d, o)), f16(u16(d, o + 2)), f16(u16(d, o + 4))]); } if (g.length > 1) guides.push(g); }
  }
  const curl = CURL[(model.match(/_(wavy|curly)_/) ?? [])[1]], kids = Math.max(5, Math.min(16, Math.round(9000 / guides.length))), rows = guides.reduce((a, g) => a + g.length, 0) * kids, pos = new Float32Array(rows * 6), nrm = new Float32Array(rows * 6), uv = new Float32Array(rows * 4), idx = new Uint32Array((rows - guides.length * kids) * 6); let v = 0, t = 0, seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - .5, mid = [0, 0, 0]; for (const g of guides) for (let a = 0; a < 3; a++) mid[a] += g[0][a] / guides.length; mid[2] -= .03;
  const unit = x => { const l = Math.hypot(...x) || 1; return x.map(y => y / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  for (const g of guides) {
    const arc = [0]; for (let i = 1; i < g.length; i++) arc.push(arc[i - 1] + Math.hypot(g[i][0] - g[i - 1][0], g[i][1] - g[i - 1][1], g[i][2] - g[i - 1][2])); const clump = (rnd() + .5) * 6.28;
    for (let c = 0; c < kids; c++) {
    const off = [rnd(), rnd(), rnd()].map(x => x * .013), tone = [rnd(), rnd(), rnd()].map(x => x * .5), phase = clump + rnd() * .45, vary = rnd() + .5;
    g.forEach((p0, i) => {
      let p = p0;
      const a = i / (g.length - 1), dir = unit(g[Math.min(i + 1, g.length - 1)].map((x, k) => x - g[Math.max(i - 1, 0)][k])), out = unit([p[0] - mid[0], p[1] - mid[1], (p[2] - mid[2]) * (p[2] > mid[2] ? 1 : .15)]), side = unit(cross(dir, out)), w = .0011 * (1.15 - a), spread = .55 + .45 * a;
      if (curl) { const k = Math.min(1, arc[i] / .04) * curl[0], w = 6.28 * arc[i] / curl[1] + phase, sw = Math.sin(w) * k, ow = curl[2] ? (Math.cos(w) - 1) * k : 0; p = p0.map((x, j) => x + side[j] * sw + out[j] * ow); }
      const n = unit(out.map((x, k) => x + tone[k] - dir[k] * .3));
      for (const s of [-1, 1]) { uv[v * 2] = a; uv[v * 2 + 1] = vary; for (let k = 0; k < 3; k++) { pos[v * 3 + k] = p[k] + off[k] * spread + out[k] * .0015 + side[k] * w * s; nrm[v * 3 + k] = n[k]; } v++; }
      if (i) { idx.set([v - 4, v - 3, v - 2, v - 3, v - 1, v - 2], t); t += 6; }
    });
    }
  }
  const box = [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]]; for (let i = 0; i < pos.length; i++) { const a = i % 3; if (pos[i] < box[0][a]) box[0][a] = pos[i]; if (pos[i] > box[1][a]) box[1][a] = pos[i]; }
  return { pos, nrm, uv, idx, box };
}
