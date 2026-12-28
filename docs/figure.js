// The figure beside the menu: the worn pieces from the player's own files, on Lucia or Jason.
import { loadModel, loadHair } from './decode.js'; import { loadTexture } from './texture.js'; import { colour } from './colour.js';
// Category -> tab and place on the body. A dress takes the places of a top and a bottom.
const TABS = { Hair: ['Hairstyles'], Tops: ['T-Shirts & Tops', 'Shirts', 'Sweatshirts', 'Hoodies'], Jackets: ['Jackets & Coats', 'Vests & Gilets'], Bottoms: ['Pants', 'Shorts', 'Skirts'], Dresses: ['Dresses & Jumpsuits', 'Coveralls & Unitards', 'Outfits & Uniforms'], Swimwear: ['Bodysuits & Swimsuits'], Underwear: ['Underwear', 'Bras & Bikini Tops', 'Bikini Bottoms & Leggings'], Shoes: ['Shoes'], Hats: ['Hats & Caps', 'Helmets'], Glasses: ['Glasses'], Masks: ['Masks'], Jewelry: ['Watches', 'Bracelets', 'Necklaces & Chains', 'Piercings & Earrings', 'Rings'], Gloves: ['Gloves'], Bags: ['Bags'], Nails: ['Nails', 'Fingernails'], Toenails: ['Toenails'] };
const PLACE = { Hair: 'hair', Tops: 'top', Jackets: 'jacket', Bottoms: 'bottom', Dresses: 'dress', Swimwear: 'suit', Shoes: 'shoes', Hats: 'hat', Glasses: 'glasses', Masks: 'mask', Gloves: 'gloves', Bags: 'bag', Nails: 'nails', Toenails: 'toenails' };
const BACK = { skin: .016, bra: .011, briefs: .011, suit: .009, bottom: .005, top: .006, shoes: .003, hair: .004, gloves: .003, nails: .004, toenails: .004 };
const BODY = { lucia: { skin: [0.316, 0.180, 0.117], parts: ['player_story000_00_head_fr1_lat_000_m', 'hand_fr1_000_full'], eyes: 'player_story000_00_head_fr1_lat_000_m_eyes', legs: 'feet_fr1_000_shortshigh_a02', bare: 'feet_fr1_000_full' }, jason: { skin: [0.369, 0.190, 0.133], parts: ['player_story000_01_head_mr1_cau_000_m', 'hand_mr1_000_nude_cull'], eyes: 'player_story000_01_head_mr1_cau_000_m_eyes', legs: 'feet_mr1_000_shortsmid_a02', bare: 'feet_mr1_000_nude_cull' } };
const FIRST = { lucia: [/^hair.*ponytail/, /^tshirtcrewneck_fr1_033/, /^pantsjeans_fr1_/, /^shoessneakers_fr1_050/], jason: [/^haircrew_mr1_000/, /^tshirtcrewneck_mr1/, /^pantsjeans_mr1_/, /^shoessneakers_mr1_/] };
let data, looks, rig, skinBase, src, cloth = [], who = 'lucia', worn = [], turn = 0; const cache = new Map();

function prepare(d) {
  const tabOf = Object.fromEntries(Object.entries(TABS).flatMap(([t, cs]) => cs.map(c => [c, t]))), n = {}, groups = new Map(), byId = new Map(), items1 = new Map();
  for (const [id, g, cat, name, variant, m] of d.items) {
    const t = tabOf[cat]; if (!t) continue; const model = d.models[m][0]; if (t === 'Hair' && !d.hair[model]) continue; const sex = /_mr\d_/.test(model) ? 'jason' : /_fr\d_/.test(model) ? 'lucia' : g === 'M' ? 'jason' : 'lucia';
    const place = t === 'Underwear' ? (/(^|_)(undies|basebottoms|shorts)/.test(model) ? 'briefs' : /(^|_)(bra|bodice|basetops)/.test(model) ? 'bra' : 'top') : t === 'Jewelry' ? cat : PLACE[t], clean = name.replace(/~[^~]*~/g, '').trim(), key = sex + cat + (clean || model);
    let gr = groups.get(key); if (!gr) groups.set(key, gr = { name: clean || `${cat.replace(/ & .*/, '').replace(/s$/, '')} ${n[sex + cat] = (n[sex + cat] ?? 0) + 1}`, tab: t, sex, place, items: [] });
    const it = { id, name: gr.name, variant, m, model, gr }; gr.items.push(it); byId.set(id, it); items1.set(model, items1.get(model) ?? it);
  }
  return { ...d, groups: [...groups.values()], byId, items1, at: new Map(d.models.map((m, i) => [m[0], i])) };
}
function mesh(i) { // (a model is kept while the page is open; the oldest go)
  let p = cache.get(i); if (p) cache.delete(i); else { const h = data.hair[data.models[i][0]]; p = h ? loadHair(src, h, data.models[i][0]) : loadModel(src, data.models[i], rig?.[data.models[i][0]]); p.catch(() => cache.delete(i)); } cache.set(i, p); if (cache.size > 160) cache.delete(cache.keys().next().value); return p;
}
// How a piece looks: its colours, and what the player's own files hold of its patterns, print and relief. Without them it has one colour.
const pictures = new Map(), linear = (h, n) => Array.from({ length: n }, (_, i) => i === 3 ? parseInt(h.slice(6, 8), 16) / 255 : (parseInt(h.slice(i * 2, i * 2 + 2), 16) / 255) ** 2.2);
function image(i) { if (i === undefined || !cloth[looks.tex[i][0]]) return null; let p = pictures.get(i); if (p) pictures.delete(i); else p = loadTexture(cloth[looks.tex[i][0]], looks.tex[i]).catch(() => null); pictures.set(i, p); if (pictures.size > 120) pictures.delete(pictures.keys().next().value); return p; }
const tint = (it, place) => { const l = looks.looks[it.id]; return l ? linear(l[0], 3) : colour(it, place); };
const NO = { layers: [], pattern: false }, painted = async (sheet, relief) => { const [print, r] = await Promise.all([image(sheet ?? undefined), image(relief ?? undefined)]); return { ...NO, print, whole: true, relief: r }; };
async function lookOf(it) {
  if (!looks.looks[it.id]) return painted(looks.sheet[it.m], looks.relief[it.m]);
  const [, layers = [], print, cols, chest] = looks.looks[it.id] ?? [], [relief, p, ...ls] = await Promise.all([image(looks.relief[it.m]), image(print), ...layers.map(l => image(l[0]))]);
  return { layers: ls.map((tex, i) => ({ tex, col: layers[i][1] ? linear(layers[i][1], 4) : [0, 0, 0, 0] })), pattern: layers[0]?.[1] === '', print: p, printCols: cols?.length ? cols.flatMap(c => linear(c, 3)) : null, chest, relief };
}
// Never without clothes. What counts is where a piece really is: enough of it at the hips and at both sides of the chest.
function covers(m) { if (m.covers) return m.covers; let hips = 0, l = 0, r = 0; const p = m.pos; for (let i = 0; i < p.length; i += 3) { const x = p[i], z = p[i + 2]; if (z > -.16 && z < -.06 && Math.abs(x) < .035) hips++; if (z > .14 && z < .24 && p[i + 1] < -.06) { if (x > .04 && x < .12) l++; if (x < -.04 && x > -.12) r++; } } return m.covers = { hips: hips >= 20, chest: Math.min(l, r) >= (m.box[1][2] - m.box[0][2] > .4 ? 6 : 30) }; }
const PLAIN = { lucia: { bra: 'brasports_fr1_005_regular_ws00_full', briefs: 'undiesbriefs_fr1_000_compression_lw_full' }, jason: { briefs: 'undiesbriefs_mr1_000_compression_lw_full' } }, plain = p => data.groups.find(g => g.place === p && g.items[0].model === PLAIN[who][p])?.items[0] ?? data.items1.get(PLAIN[who][p]);

const pick = (sex, place, re) => data.groups.filter(g => g.sex === sex && g.place === place).flatMap(g => g.items).find(i => re.test(i.model));
/** The tables; what each lead starts in, as item ids. */
export async function tables() {
  const get = n => fetch(`data/${n}.json`).then(r => r.json()); [data, looks, rig, skinBase] = await Promise.all([get('models').then(prepare), get('looks'), get('rig'), get('skin')]);
  return Object.fromEntries(Object.keys(FIRST).map(w => [w, FIRST[w].map((re, i) => pick(w, ['hair', 'top', 'bottom', 'shoes'][i], re)?.id).filter(Boolean)]));
}
/** The player's files. null = ready, else what is wrong. */
export async function files(source, near) {
  if (source.size !== data.size) return `This copy of the game is another version. The site knows ${data.game}.`;
  src = source; cloth = await Promise.all(looks.files.map(async ([p, size]) => { const f = await near?.(p).catch(() => null); return f?.size === size ? new source.constructor(f) : null; }));
  try { await mesh(data.at.get(BODY.lucia.parts[0])); return null; } catch (e) { src = null; return 'That did not work: ' + e.message; }
}
export const ready = () => !!src;

// The face sliders on the head. The sculpt is the mod's own code (menu.wasm, `face_deform`) run on the game's own head
// vertices, so the head is the one the game makes. Positions only: the game leaves the head's normals as they are, so do we.
let sculpt = null; const sculpted = new WeakMap();
/** `text`: `face key value` lines (none = no face); `run(blob, text)`: Menu.deform. */
export function setFace(text, run) { sculpt = text ? { text, run } : null; }
/** Whether the last head came out of the game's sculpt: true, or false with the reason. */
export let faceNote = '';
function sculptHead(m) {
  faceNote = ''; if (!sculpt) return m; if (!m.blob) { faceNote = 'This head is not one the sculpt knows.'; return m; }
  const c = sculpted.get(m); if (c?.text === sculpt.text) return c.mesh;
  const r = sculpt.run(m.blob, sculpt.text), n = m.pos.length / 3;
  if (!r || r.length !== 6 * n) { faceNote = 'The head could not be sculpted here.'; return m; }
  let worst = 0; for (let i = 0; i < n; i++) worst = Math.max(worst, Math.abs(m.pos[3 * i] + r[6 * i]), Math.abs(m.pos[3 * i + 1] - r[6 * i + 1]), Math.abs(m.pos[3 * i + 2] - r[6 * i + 2]));
  if (worst > 1e-3) { faceNote = `The page's head and the game's differ by ${worst.toFixed(4)}, so the preview is off.`; return m; }
  const pos = new Float32Array(m.pos); for (let i = 0; i < n; i++) { pos[3 * i] -= r[6 * i + 3]; pos[3 * i + 1] += r[6 * i + 4]; pos[3 * i + 2] += r[6 * i + 5]; }
  const box = [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]]; for (const k of m.idx) for (let a = 0; a < 3; a++) { const p = pos[k * 3 + a]; if (p < box[0][a]) box[0][a] = p; if (p > box[1][a]) box[1][a] = p; }
  const mesh = { ...m, pos, box, blob: m.blob }; sculpted.set(m, { text: sculpt.text, mesh }); return mesh;
}
// What the player chose in the menu's colour panels, on the parts: hair colour, garment dye, eye colour. The menu's wasm holds the choices
// (`colours`); this only paints them. A dye sets the piece's base colour and its pattern layers' colours, so prints keep their own.
// Skin tone. The mod's ten named tones each pair a tone and a warmth with the skin colour they give; the colour of any tone and warmth is the nearest of
// those weighted by distance. The skin of the figure is its own texture times a grade: the colour of the tone over the colour of tone 0, warmth 0.
const SKIN_PRESETS = [[-60, -10, 243, 220, 210], [-42, 0, 236, 201, 180], [-25, 5, 224, 181, 150], [-8, 10, 212, 162, 126], [10, 30, 201, 147, 98], [25, 10, 176, 133, 92], [40, 30, 161, 112, 71], [55, 35, 132, 89, 55], [85, 0, 102, 66, 45], [70, 15, 69, 44, 32]];
function skinRgb(t, w) {
  let sw = 0; const a = [0, 0, 0];
  for (const [pt, pw, r, g, b] of SKIN_PRESETS) { const d2 = (t - pt) ** 2 + (w - pw) ** 2; if (d2 < 1e-6) return [r, g, b]; const k = d2 ** -1.5; sw += k; a[0] += k * r; a[1] += k * g; a[2] += k * b; }
  return a.map(v => v / sw);
}
const lin255 = c => c.map(v => (v / 255) ** 2.2), SKIN0 = lin255(skinRgb(0, 0));
const skinGrade = (t, w) => lin255(skinRgb(t, w)).map((v, i) => v / SKIN0[i]);
/** The tone, warmth and head, upper and lower amounts that give the skin `rgb` (sRGB 0..255, as seen on a face) to the lead `who`. */
export function matchSkin(rgb, who) {
  const target = lin255(rgb), best = (zone, wFixed) => {
    const base = lin255(skinBase[who][zone]), want = target.map((v, i) => Math.log(v / base[i])); let b = { e: 1e9 };
    for (let t = -60; t <= 90; t++) for (let w = wFixed ?? -15; w <= (wFixed ?? 40); w++) { const g = skinGrade(t, w), e = g.reduce((s, v, i) => s + (Math.log(v) - want[i]) ** 2, 0); if (e < b.e) b = { e, t, w }; }
    return b;
  };
  const head = best('head'), up = best('upper', head.w), lo = best('lower', head.w), amt = z => Math.max(-100, Math.min(100, z.t - head.t));
  return { tone: head.t, warmth: head.w, head: 0, upper: amt(up), lower: amt(lo) };
}
let chosen = { eye: null, hair: [null, null], ramps: [null, null], skin: null, dyes: new Map() }; const first = new WeakMap(), toLinear = c => c.map(x => (x / 255) ** 2.2);
export function setColours(c) { chosen = c; }
export function recolour(view) {
  for (const [p, it] of worn) {
    const part = view.parts.get(p + it.id); if (!part) continue; if (!first.has(part)) first.set(part, { col: part.col, lc: part.lc });
    const was = first.get(part), dye = chosen.dyes.get(it.id), hair = p === 'hair' ? chosen.hair[0] : null, c = dye ?? hair;
    part.col = c ? toLinear(c) : was.col;
    if (p === 'hair') part.ramp = chosen.hair[0] && chosen.ramps?.[0] ? view.ramp(chosen.ramps[0]) : null;
    if (was.lc) { part.lc = dye ? Float32Array.from(was.lc, (x, i) => i % 4 < 3 && was.lc[i - i % 4 + 3] > 0 ? toLinear(dye)[i % 4] : x) : was.lc; }
  }
  if (chosen.skin) { const [tone, warmth, head, upper, lower, wet, sweat] = chosen.skin; [['skin0', head], ['skin1', upper], ['skin2', lower]].forEach(([k, amt]) => { const part = view.parts.get(k); if (part) { part.grade = skinGrade(tone + amt, warmth); part.gloss = .05 + .4 * wet / 100 + .2 * sweat / 100; } }); }
  const eyes = view.parts.get('eyes'); if (eyes) { eyes.iris = chosen.eye ? [...chosen.eye.map(x => x / 255), 1] : [0, 0, 0, 0]; eyes.irisY = looks.iris?.[looks.skin[BODY[who].eyes][0]] ?? 1; }
  view.draw();
}
/** What each of these worn pieces is before any dye, as [item number, 0xRRGGBB]: the garment dye panel shows it. */
export function stockOf(ids) {
  const sRGB = c => Math.round(255 * c ** (1 / 2.2));
  return ids.map(id => data.byId.get(id)).filter(Boolean).map(it => { const l = looks.looks[it.id], c = l ? linear(l[0], 3) : colour(it, it.gr.place), n = c.map(sRGB); return [parseInt(it.id, 16), n[0] << 16 | n[1] << 8 | n[2]]; });
}
// The bone sliders on the head. The mod moves bones on top of the game's pose: a scale along the head's side, up or forward, or a move in metres (the
// right-hand bone of a pair mirrored). Here a bone is its skin weights on the head mesh: a vertex goes to v + sum of w * ((scale - 1) * (v - pivot) + move),
// the pivot being the weighted centre of the bone's vertices (the head bone: the middle of the ear and neck bones). The model faces -y, z is up and the
// character's left is -x. Sliders for the iris, the pupil and the teeth have nothing to turn on the page: the iris and pupil are painted on the eye
// texture and the teeth are not drawn.
const AXIS = { side: [-1, 0, 0], up: [0, 0, 1], fwd: [0, -1, 0], back: [0, -1, 0] }, EAR = ['earrig_l_canal', 'earrig_r_canal'];
const BONE_CTL = { head_w: [['bm_head'], 'x'], head_h: [['bm_head'], 'z'], head_d: [['bm_head'], 'y'], ear_s: [EAR, 'all'], ear_lobe: [['earrig_l_lobe', 'earrig_r_lobe'], 'all'], ear_o: [EAR, 'side'], ear_u: [EAR, 'up'],
  occ: [['bm_occipitalis'], 'back'], throat: [['bm_throat2'], 'fwd'], neck_w: [['bm_l_mastoid2', 'bm_r_mastoid2'], 'side'] };
const faceVals = () => sculpt ? Object.fromEntries(sculpt.text.split('\n').map(l => l.trim().split(/\s+/)).filter(w => w[0] === 'face' && w.length === 3).map(w => [w[1], +w[2]])) : {};
function boneXf(vals) {
  const xf = {};
  for (const [key, [names, kind]] of Object.entries(BONE_CTL)) {
    const v = vals[key]; if (!v) continue;
    names.forEach((nm, k) => {
      const b = xf[nm] ??= { s: [1, 1, 1], t: [0, 0, 0] };
      if (kind === 'all') b.s = b.s.map(x => x * (1 + v)); else if ('xyz'.includes(kind)) b.s['xyz'.indexOf(kind)] *= 1 + v;
      else { const sg = (kind === 'side' && k === 1) || kind === 'back' ? -1 : 1; for (let a = 0; a < 3; a++) b.t[a] += AXIS[kind][a] * v * sg; }
    });
  }
  return xf;
}
const pivotOf = new WeakMap();
function pivots(m) {
  let c = pivotOf.get(m); if (c) return c; const nb = m.bones.length, n = m.pos.length / 3, sum = Array.from({ length: nb }, () => [0, 0, 0, 0]);
  for (let i = 0; i < n; i++) for (let k = 0; k < nb; k++) { const w = m.bw[i * nb + k]; if (w) { const q = sum[k]; q[0] += w * m.pos[3 * i]; q[1] += w * m.pos[3 * i + 1]; q[2] += w * m.pos[3 * i + 2]; q[3] += w; } }
  c = Object.fromEntries(m.bones.map((nm, k) => [nm, sum[k][3] ? [0, 1, 2].map(a => sum[k][a] / sum[k][3]) : [0, 0, 0]]));
  const mid = ['earrig_l_canal', 'earrig_r_canal', 'bm_occipitalis', 'bm_l_mastoid2', 'bm_r_mastoid2'].map(nm => c[nm]); c.bm_head = [0, 1, 2].map(a => mid.reduce((x, p) => x + p[a], 0) / mid.length); c.bm_head[0] = 0;
  pivotOf.set(m, c); return c;
}
const riggedOf = new WeakMap();
function rigged(s, base) {
  if (!base.bw || !sculpt) return s; const c = riggedOf.get(s); if (c?.text === sculpt.text) return c.mesh;
  const xf = boneXf(faceVals()), act = base.bones.map((nm, k) => [k, xf[nm], pivots(base)[nm]]).filter(([, x]) => x && (x.s.some(v => v !== 1) || x.t.some(v => v !== 0)));
  if (!act.length) { riggedOf.set(s, { text: sculpt.text, mesh: s }); return s; }
  const nb = base.bones.length, n = s.pos.length / 3, pos = new Float32Array(s.pos);
  for (let i = 0; i < n; i++) for (const [k, x, p] of act) { const w = base.bw[i * nb + k]; if (!w) continue; for (let a = 0; a < 3; a++) pos[3 * i + a] += w * ((x.s[a] - 1) * (s.pos[3 * i + a] - p[a]) + x.t[a]); }
  const box = [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]]; for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) { const v = pos[3 * i + a]; if (v < box[0][a]) box[0][a] = v; if (v > box[1][a]) box[1][a] = v; }
  const mesh = { ...s, pos, box }; riggedOf.set(s, { text: sculpt.text, mesh }); return mesh;
}
function shaped(m) { return rigged(sculptHead(m), m); }
/** What hats, hair, glasses and the like do when the head bone changes: a scale about the head's pivot (the shader does it, so no part is built again). */
function headXf(m) {
  const v = faceVals(); if (!m?.bw || !(v.head_w || v.head_h || v.head_d)) return null;
  return { p: pivots(m).bm_head, s: [1 + (v.head_w || 0), 1 + (v.head_d || 0), 1 + (v.head_h || 0)] };
}
const FOLLOW = new Set(['hair', 'hat', 'glasses', 'mask', 'Piercings & Earrings']);
// The eyes: each eye turns about its own middle (the left eye is the one at -x).
function eyed(m, v) {
  if (!(v.eye_s || v.eye_o || v.eye_u || v.eye_f)) return m;
  const n = m.pos.length / 3, c = [[0, 0, 0, 0], [0, 0, 0, 0]]; for (let i = 0; i < n; i++) { const q = c[m.pos[3 * i] < 0 ? 0 : 1]; q[0] += m.pos[3 * i]; q[1] += m.pos[3 * i + 1]; q[2] += m.pos[3 * i + 2]; q[3]++; }
  const pos = new Float32Array(m.pos); for (let i = 0; i < n; i++) {
    const side = m.pos[3 * i] < 0 ? 0 : 1, q = c[side], sg = side ? -1 : 1;
    for (let a = 0; a < 3; a++) pos[3 * i + a] = q[a] / q[3] + (m.pos[3 * i + a] - q[a] / q[3]) * (1 + (v.eye_s || 0)) + AXIS.side[a] * (v.eye_o || 0) * sg + AXIS.up[a] * (v.eye_u || 0) + AXIS.fwd[a] * (v.eye_f || 0);
  }
  return { ...m, pos };
}
let eyesNow = null;
// A picture of the head alone, front on, for the sliders in `text`: the page looks at it the way it looks at a photo (fit.js). Its own canvas and view, so the
// figure on the page does not move. `run`: Menu.deform.
let shot = null, shotMesh = null;
/** The render view as the last `headShot` left it, with the head it drew: for finding which vertex lies under a pixel of that picture. */
export const shotHead = () => shotMesh && shot && head ? { view: shot, pos: shotMesh.pos, idx: shotMesh.idx, own: head.m.pos } : null;
/** Makes the render view now. It has to exist before the landmark finder starts: a view made after it renders nothing the finder can see. */
export async function prepareShot() { if (!shot) { const { View } = await import('./view.js'), c = document.createElement('canvas'); c.width = 480; c.height = 600; shot = new View(c); } }
export async function headShot(text, run, yaw = 0, pitch = .02) {
  if (!head) return null;
  await prepareShot();
  const old = sculpt, note = faceNote; sculpt = text ? { text, run } : null;
  try {
    const m = shotMesh = shaped(head.m), [lo, hi] = [head.m.box[0][2], head.m.box[1][2]];
    shot.set('skin0', m, head.skin, { look: head.look, gloss: .05, back: 0 });
    if (eyesNow) shot.set('eyes', eyed(eyesNow.m, faceVals()), [.8, .8, .8], eyesNow.opts);
    shot.head = headXf(head.m); shot.yaw = yaw; shot.pitch = pitch; shot.frame(lo + .01, hi + .02); shot.now();   // now(), not draw(): draw() waits for the next frame
  } finally { sculpt = old; faceNote = note; }
  // a plain 2D copy: the landmark finder reads that the way it reads a photo
  const c = shot.flat ??= Object.assign(document.createElement('canvas'), { width: 480, height: 600 }), g = c.getContext('2d'); g.clearRect(0, 0, 480, 600); g.drawImage(shot.canvas, 0, 0); return c;
}
/** The head as the last dress drew it, so a slider can sculpt it again without dressing everything again. */
let head = null;
/** The head as the figure shows it now: its vertices (sculpted, the bone sliders on), its triangles, and the vertices as the game made it, or null before a head is drawn. */
export function headNow() { if (!head) return null; const m = shaped(head.m); return { pos: m.pos, idx: m.idx, own: head.m.pos }; }
/** The Face tab moved a slider: the head again, from the sliders given to `setFace`. */
export function reface(view) {
  if (!head) return; view.set('skin0', shaped(head.m), head.skin, { look: head.look, gloss: .05, back: 0 });
  if (eyesNow) view.set('eyes', eyed(eyesNow.m, faceVals()), [.8, .8, .8], eyesNow.opts);
  view.head = headXf(head.m); view.draw();
}
/** Draws `name` in the pieces `ids`. Returns the ids it has no model for, or undefined when a newer call took over. */
export async function dress(view, name, ids) {
  if (!src) return; who = name; const mine = ++turn, b = BODY[who], get = n => mesh(data.at.get(n)), skinOf = n => painted(...looks.skin[n]), all = ids.map(i => data.byId.get(i)), other = who === 'jason' ? /_fr\d_/ : /_mr\d_/, fits = it => it && !other.test(it.model), missing = ids.filter((_, i) => !fits(all[i])); worn = all.filter(fits).map(it => [it.gr.place, it]); const has = p => worn.some(w => w[0] === p);
  const parts = [...b.parts, has('shoes') ? b.legs : b.bare], got = await Promise.all([Promise.all(parts.map(async n => [await get(n), await skinOf(n)])), Promise.all([get(b.eyes), skinOf(b.eyes)]), Promise.all(worn.map(async ([p, it]) => [p, it, ...await Promise.all([mesh(it.m).catch(() => null), lookOf(it)])]))]); if (mine !== turn) return;
  const [bodies, [eyes, eyeLook], some] = got, clothes = some.filter(c => c[2]); for (const c of some) if (!c[2]) missing.push(c[1].id);
  for (const [p, k] of who === 'lucia' ? [['bra', 'chest'], ['briefs', 'hips']] : [['briefs', 'hips']]) if (!clothes.some(c => covers(c[2])[k]) || (k === 'hips' && !has('briefs') && clothes.some(c => c[0] === 'dress' || /skirt/.test(c[1].model)))) { const it = plain(p), [m, look] = await Promise.all([mesh(it.m), lookOf(it)]); if (mine !== turn) return; clothes.push(['plain' + p, it, m, look]); }
  head = { m: bodies[0][0], look: bodies[0][1], skin: b.skin };
  view.clear(); bodies.forEach(([m, look], i) => view.set('skin' + i, i ? m : shaped(m), b.skin, { look, gloss: .05, back: i ? BACK.skin : 0 }));
  const [l, h] = eyes.box, eyeOpts = { look: eyeLook, gloss: .5, follow: true, ball: eyeLook.print ? [0, 0, 0, 0] : [h[0] - (h[2] - l[2]) / 2, (l[1] + h[1]) / 2, (l[2] + h[2]) / 2, 1] };
  eyesNow = { m: eyes, opts: eyeOpts }; view.set('eyes', eyed(eyes, faceVals()), [.8, .8, .8], eyeOpts); view.head = headXf(head.m);
  for (const [p, it, m, look] of clothes) view.set(p + it.id, m, tint(it, p), { look, back: BACK[p.replace('plain', '')] ?? 0, gloss: /leather|latex|glasses|shades/i.test(it.name + it.variant + it.model) ? .35 : .04, strand: p === 'hair' ? [1, .3, .15, .3] : undefined, follow: FOLLOW.has(p) });
  recolour(view);
  return missing;
}
