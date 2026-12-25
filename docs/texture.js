// Reads one texture out of the player's own .ttpf files: zlib parts, tiled BC blocks -> plain BC levels for the graphics card.
// Tile layout after VISE's scripts/stream-texture/ttpf.py (MIT, Copyright (c) 2026 letilav0), Mesa's addrlib (MIT) and OpenRage's tiling.rs.
import { inflate } from './decode.js';
const P4 = { 8: [0, 0, 0, 1, -1, -2, 2, 3, -3, 4, -4, 5], 16: [0, 0, 0, 0, -1, -2, 1, 2, -3, 3, -4, 4] };
const P64 = { 8: [0, 0, 0, 1, -1, 2, 3, -2, -3, 4, -4, 5, -5, 6, -6, 7], 16: [0, 0, 0, 0, 1, -1, 2, -2, -3, 3, -4, 4, -5, 5, -6, 6] };
const half = (pat, v, s) => pat.reduce((a, k, bit) => k * s > 0 ? a | (v >> (k * s - 1) & 1) << bit : a, 0);
function layout(w, h, mips, el, small) {
  const log = el === 8 ? 3 : 4, tile = small ? 4096 : 65536, [bits, most] = small ? [6, 8] : [8, 12], ta = 1 << (bits - (log >> 1)), td = 1 << (bits - ((log + 1) >> 1)), across = Math.ceil(w / 4), down = Math.ceil(h / 4);
  const size = i => [Math.max(1, Math.ceil(across / 2 ** i)), Math.max(1, Math.ceil(down / 2 ** i))], ls = []; let tail = mips;
  for (let i = 0; i < mips; i++) { const [a, d] = size(i); if (mips > 1 && a <= ta / 2 && d <= td && mips - i <= most) { tail = i; break; } const row = Math.ceil(a / ta); ls.push({ a, d, row, at: 0, len: row * Math.ceil(d / td) * tile }); }
  let at = tail < mips ? tile : 0; for (let i = ls.length - 1; i >= 0; i--) { ls[i].at = at; at += ls[i].len; }
  for (let i = tail; i < mips; i++) { const e = most - 1 - (i - tail), [a, d] = size(i); ls.push({ a, d, row: 1, at: e > 6 ? 16 << e : e << 8, len: 0 }); }
  return { ls, tail, tile, ta, td, pat: (small ? P4 : P64)[el] };
}
/** t: [file, format, width, height, mips, small tiles, first level, [[offset, packed, unpacked, place]...]] -> {fmt, w, h, levels} */
export async function loadTexture(src, [, fmt, w, h, mips, small, first, parts]) {
  const el = fmt === 71 || fmt === 72 || fmt === 80 ? 8 : 16, { ls, tail, tile, ta, td, pat } = layout(w, h, mips, el, small), end = Math.max(tail < mips ? tile : 0, ...ls.slice(first).map(l => l.at + l.len)), all = new Uint8Array(end);
  await Promise.all(parts.map(async ([o, c, n, at]) => { const raw = await src.read(o, c), b = c === n ? new Uint8Array(raw) : await inflate(raw, n), from = Math.max(0, -at); all.set(b.subarray(from, Math.min(n, end - at)), at + from); }));
  const levels = ls.slice(first).map(l => {
    const out = new Uint8Array(l.a * l.d * el), xs = Array.from({ length: l.a }, (_, x) => half(pat, x, 1)); let to = 0;
    for (let y = 0; y < l.d; y++) { const yb = half(pat, y, -1), row = Math.floor(y / td) * l.row; for (let x = 0; x < l.a; x++, to += el) { const o = l.at + (row + Math.floor(x / ta)) * tile + (xs[x] | yb); for (let k = 0; k < el; k++) out[to + k] = all[o + k]; } }
    return out;
  });
  return { fmt, w: Math.max(1, w >> first), h: Math.max(1, h >> first), levels };
}
