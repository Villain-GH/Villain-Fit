// Fits the face sliders to a photo by looking at both with the same eyes. The page renders the head for a set of sliders, finds the 468 face landmarks on the
// render exactly as it does on the photo, lines the two sets up (move, turn, scale: only the shape is compared) and moves the sliders until the shapes agree.
// Whatever the landmark finder gets wrong, it gets wrong on both pictures, so it cancels. The sliders that matter here are the ones that change the head seen from
// the front; depth sliders (jaw forward, chin forward, nose bridge, head depth) cannot be seen in a front photo and stay at 0.
import { landmarksOf } from './face.js';
import { headShot } from './figure.js';

/** Slider, lowest, highest: the ranges of the Face tab. */
const K = [['head_w', -.15, .10], ['head_h', -.15, .10], ['jaw_s', -.12, .12], ['jaw_wm', -.010, .012], ['jaw_u', -.008, .008], ['chin_s', -.30, .30], ['chin_w', -.30, .30], ['chin_u', -.008, .008],
  ['cheek_s', -.30, .30], ['cheek_o', -.008, .010], ['cheek_u', -.006, .006], ['nose_w', -.30, .30], ['nose_l', -.006, 0], ['nose_u', -.005, .005], ['lip_f', -.30, .30], ['mouth_w', -.25, .25],
];
const SCALE = K.map(([, lo, hi]) => .7 * Math.max(Math.abs(lo), Math.abs(hi)));   // a fit never needs the ends of a slider, and the ends look odd
const HOLD = Object.fromEntries(K.map(([n]) => [n, /^(jaw|chin|cheek)/.test(n) ? 3 : 1]));   // jaw, chin and cheeks follow the outline, which a beard or a shadow moves: held back harder
const JAW = new Set([172, 136, 150, 149, 176, 148, 152, 377, 400, 378, 379, 365, 397, 288, 361, 323, 58, 132, 93, 234, 454, 323, 361, 288]);
const LEFT = 234, RIGHT = 454, BROWS = [105, 66, 107, 336, 296, 334, 70, 63, 300, 293];
const valueOf = (k, x) => Math.max(K[k][1], Math.min(K[k][2], x * SCALE[k]));
export const textOf = x => x.map((v, k) => [K[k][0], valueOf(k, v)]).filter(([, v]) => Math.abs(v) > 1e-6).map(([n, v]) => `face ${n} ${v.toFixed(5)}`).join('\n');
export const valuesOf = x => Object.fromEntries(x.map((v, k) => [K[k][0], +valueOf(k, v).toFixed(5)]));

/** Landmarks as [x, y] in units of the face's width, from the left cheek to the right, over the first 468 points (the 10 after them are the irises: where the person looks). */
export function shape(pts, w, h) {
  const a = pts[LEFT], b = pts[RIGHT], fw = Math.hypot((a.x - b.x) * w, (a.y - b.y) * h) || 1;
  return pts.slice(0, 468).map(p => [p.x * w / fw, p.y * h / fw]);
}
/** The weight of each point: the forehead is guessed from the hair line, so it counts less. */
export function weights(P) {
  const top = Math.min(...BROWS.map(i => P[i][1])); return P.map((p, i) => (p[1] < top - .16 ? .25 : 1) * (JAW.has(i) ? .5 : 1));
}

/** `L` moved, turned and scaled to lie as close to `P` as it can (weighted least squares). */
export function align(L, P, W) {
  let sw = 0, cl = [0, 0], cp = [0, 0]; L.forEach((l, i) => { sw += W[i]; cl[0] += W[i] * l[0]; cl[1] += W[i] * l[1]; cp[0] += W[i] * P[i][0]; cp[1] += W[i] * P[i][1]; });
  cl = cl.map(x => x / sw); cp = cp.map(x => x / sw); let a = 0, b = 0, n = 0;
  L.forEach((l, i) => { const x = l[0] - cl[0], y = l[1] - cl[1], u = P[i][0] - cp[0], v = P[i][1] - cp[1]; a += W[i] * (x * u + y * v); b += W[i] * (x * v - y * u); n += W[i] * (x * x + y * y); });
  const s = Math.hypot(a, b) / n, c = a / Math.hypot(a, b) * s, d = b / Math.hypot(a, b) * s;
  return L.map(l => { const x = l[0] - cl[0], y = l[1] - cl[1]; return [c * x - d * y + cp[0], d * x + c * y + cp[1]]; });
}
const residual = (P, L, W) => { const A = align(L, P, W); return P.flatMap((p, i) => [Math.sqrt(W[i]) * (p[0] - A[i][0]), Math.sqrt(W[i]) * (p[1] - A[i][1])]); };
const norm = r => Math.sqrt(r.reduce((s, v) => s + v * v, 0) / (r.length / 2));
/** Solves A x = b (A square, positive definite) by elimination. */
function solve(A, b) {
  const n = b.length, M = A.map((row, i) => [...row, b[i]]);
  for (let i = 0; i < n; i++) { let p = i; for (let j = i + 1; j < n; j++) if (Math.abs(M[j][i]) > Math.abs(M[p][i])) p = j; [M[i], M[p]] = [M[p], M[i]]; for (let j = i + 1; j < n; j++) { const f = M[j][i] / M[i][i]; for (let k = i; k <= n; k++) M[j][k] -= f * M[i][k]; } }
  const x = Array(n).fill(0); for (let i = n - 1; i >= 0; i--) { let s = M[i][n]; for (let j = i + 1; j < n; j++) s -= M[i][j] * x[j]; x[i] = s / M[i][i]; } return x;
}

/** `photo`: what face.js `read` gave (landmarks `pts`, picture size `size`); `run`: Menu.deform; `say`: progress text.
 *  Resolves {values, text, before, after} (the two numbers are how far apart the shapes are, in percent of the face's width) or null when the head cannot be seen. */
export let why = '', trace = [];
const LAM = .3;   // how hard the sliders are held near 0, against the mean squared effect of a slider
/** Minimises |r - J d|^2 + lam |x + d|^2 with every x + d in [-1, 1]: cyclic coordinate descent on the quadratic model. Returns the new x. */
function bounded(J, r, x, lam, hold) {
  const K = x.length, z = [...x], rr = [...r], dg = J.map(c => c.reduce((t, v) => t + v * v, 0));
  for (let sweep = 0; sweep < 200; sweep++) {
    let moved = 0;
    for (let k = 0; k < K; k++) {
      const col = J[k], old = z[k]; let num = dg[k] * old; for (let i = 0; i < col.length; i++) num += col[i] * rr[i];
      const nz = Math.max(-1, Math.min(1, num / (dg[k] + lam * hold[k]))), d = nz - old; if (d) { z[k] = nz; for (let i = 0; i < col.length; i++) rr[i] -= col[i] * d; moved = Math.max(moved, Math.abs(d)); }
    }
    if (moved < 1e-4) break;
  }
  return z;
}
export async function fit(photo, run, say = () => {}) {
  why = ''; trace = [];
  const P = shape(photo.pts, ...photo.size), W = weights(P), look = async x => { const L = await landmarksOf(await headShot(textOf(x), run)); return L && shape(L, 480, 600); };
  let x = Array(K.length).fill(0), L = await look(x); if (!L) { why = 'no face on the baseline render'; return null; }
  let r = residual(P, L, W), before = norm(r), best = { x: [...x], e: before };
  for (let outer = 0; outer < 3; outer++) {
    say(`Fitting the face... round ${outer + 1} of 3`);
    // central differences, so the picture-to-picture noise of the landmark finder averages out
    const J = []; for (let k = 0; k < K.length; k++) {
      const up = [...x], dn = [...x]; up[k] = Math.min(1, x[k] + .6); dn[k] = Math.max(-1, x[k] - .6); const Lu = await look(up), Ld = await look(dn); if (!Lu || !Ld) { why = `no face on the render for ${K[k][0]}`; return null; }
      const ru = residual(P, Lu, W), rd = residual(P, Ld, W), h = up[k] - dn[k]; J.push(rd.map((v, i) => (v - ru[i]) / h));
    }
    const mean = J.reduce((t, c) => t + c.reduce((a, v) => a + v * v, 0), 0) / K.length, z = bounded(J, r, x, LAM * mean, K.map(([n]) => HOLD[n]));
    trace.push({ outer, e: +norm(r).toFixed(5), x: z.map(v => +v.toFixed(2)) });
    x = x.map((v, k) => v + .7 * (z[k] - v)); L = await look(x); if (!L) break; r = residual(P, L, W); const e = norm(r); if (e < best.e) best = { x: [...x], e };
  }
  return { values: valuesOf(best.x), text: textOf(best.x), before: +(100 * before).toFixed(2), after: +(100 * best.e).toFixed(2) };
}
