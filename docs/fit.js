// Fits the face sliders to a photo by matching proportions. A few ratios are measured on the photo (how long the face is, how wide the jaw, the cheeks, the nose and the mouth
// are, how long the nose, how full the lips) and the same ratios are measured on a render of the head, found with the same landmark finder, so that what the finder gets
// wrong gets wrong on both and cancels. The sliders are then moved until each ratio on the head equals the one on the photo. A ratio is a few landmarks averaged, so it is far
// less noisy than comparing all 468 points, and each slider has a ratio it is for. Depth cannot be seen from the front and is left alone.
import { landmarksOf, pose } from './face.js';
import { headShot } from './figure.js';

/** Landmarks as [x, y] in units of the face's width, from the left cheek to the right, over the first 468 points (the 10 after them are the irises: where the person looks). */
export function shape(pts, w, h) {
  const a = pts[234], b = pts[454], fw = Math.hypot((a.x - b.x) * w, (a.y - b.y) * h) || 1;
  return pts.slice(0, 468).map(p => [p.x * w / fw, p.y * h / fw]);
}
/** The shape turned so that the eyes lie level, then moved to the tip of the nose and scaled to a face width of 1 (the picture may be rolled or taken from near or far). */
export function level(P) {
  const a = P[33], b = P[263], t = Math.atan2(b[1] - a[1], b[0] - a[0]), c = Math.cos(-t), s = Math.sin(-t), o = P[1];
  const R = P.map(p => { const x = p[0] - o[0], y = p[1] - o[1]; return [c * x - s * y, s * x + c * y]; }), w = Math.hypot(R[234][0] - R[454][0], R[234][1] - R[454][1]) || 1;
  return R.map(p => [p[0] / w, p[1] / w]);
}
const dx = (P, i, j) => Math.abs(P[i][0] - P[j][0]), dy = (P, i, j) => P[i][1] - P[j][1];
/** The face length as a shape that is not turned shows it, and the other proportions measured on a face seen from the front, all in face widths; the sliders that turn them, with the Face tab's ranges. */
const dxm = (P, i, j) => Math.abs(P[i][0] - P[j][0]);
const FRONT = [
  [P => dy(P, 152, 168), 'face length'], [P => dxm(P, 288, 58), 'upper jaw'], [P => dxm(P, 397, 172), 'lower jaw'], [P => dxm(P, 425, 205), 'cheeks'], [P => dxm(P, 358, 129), 'nose width'],
  [P => dy(P, 2, 168), 'nose length'], [P => dxm(P, 291, 61), 'mouth width'], [P => dy(P, 17, 0), 'lip height'], [P => dy(P, 152, 17), 'chin height'],
];
/** From a picture turned to one side, in face lengths (nasion to chin) with the face turned to +x: how far the nose tip and the chin stand out sideways. */
const TURNED = [[P => P[1][0], 'nose projection'], [P => P[152][0] - P[17][0], 'chin projection']];
const SL = [['head_h', -.15, .10], ['head_w', -.15, .10], ['jaw_s', -.12, .12], ['jaw_wm', -.010, .012], ['cheek_s', -.30, .30], ['nose_w', -.30, .30], ['nose_l', -.006, 0], ['mouth_w', -.25, .25], ['lip_f', -.30, .30], ['chin_u', -.008, .008]];
const DEPTH = [['nose_b', -.005, .005], ['chin_f', -.010, .010]];
export const tune = { cap: .7, lam: .02 };   // how much of a slider's range the fit may use (the ends look odd), and how hard sliders are held near 0
const reach = k => tune.cap * Math.max(Math.abs(k[1]), Math.abs(k[2]));
const valueOf = (k, x) => Math.max(k[1], Math.min(k[2], x * reach(k)));
export const valuesOf = (ks, x) => Object.fromEntries(x.map((v, i) => [ks[i][0], +valueOf(ks[i], v).toFixed(5)]));
export const textOf = (ks, x) => x.map((v, i) => [ks[i][0], valueOf(ks[i], v)]).filter(([, v]) => Math.abs(v) > 1e-6).map(([n, v]) => `face ${n} ${v.toFixed(5)}`).join('\n');
/** The fitted sliders with only `k` (0..1) of the way from the head's own values. */
export const scaled = (res, k) => valuesOf(res.ks, res.x.map(v => v * k));
/** `P` turned so the eyes lie level, moved to the nasion and scaled to the nasion-to-chin length; mirrored when `s` is -1. */
function levelH(P, s) {
  const a = P[33], b = P[263], t = Math.atan2(b[1] - a[1], b[0] - a[0]), c = Math.cos(-t), sn = Math.sin(-t), o = P[168];
  const R = P.map(p => { const x = p[0] - o[0], y = p[1] - o[1]; return [c * x - sn * y, sn * x + c * y]; }), h = Math.abs(R[152][1]) || 1;
  return R.map(p => [s * p[0] / h, p[1] / h]);
}

/** Several pictures' landmark shapes of the same pose averaged: the finder's jitter is mostly independent from picture to picture. Each is leveled and scaled first. */
function meanShape(group) {
  const shapes = group.map(g => level(shape(g.pts, ...g.size)));
  return shapes[0].map((_, i) => [0, 1].map(a => shapes.reduce((t, L) => t + L[i][a], 0) / shapes.length));
}
/** Solves A x = b (A square, positive definite) by elimination. */
function solve(A, b) {
  const n = b.length, M = A.map((row, i) => [...row, b[i]]);
  for (let i = 0; i < n; i++) { let p = i; for (let j = i + 1; j < n; j++) if (Math.abs(M[j][i]) > Math.abs(M[p][i])) p = j; [M[i], M[p]] = [M[p], M[i]]; for (let j = i + 1; j < n; j++) { const f = M[j][i] / M[i][i]; for (let k = i; k <= n; k++) M[j][k] -= f * M[i][k]; } }
  const x = Array(n).fill(0); for (let i = n - 1; i >= 0; i--) { let s = M[i][n]; for (let j = i + 1; j < n; j++) s -= M[i][j] * x[j]; x[i] = s / M[i][i]; } return x;
}

const line = pts => { if (pts.length < 2) return null; const n = pts.length, mx = pts.reduce((t, p) => t + p[0], 0) / n, my = pts.reduce((t, p) => t + p[1], 0) / n, vx = pts.reduce((t, p) => t + (p[0] - mx) ** 2, 0); return vx ? { a: pts.reduce((t, p) => t + (p[0] - mx) * (p[1] - my), 0) / vx, mx, my } : null; };
/** How the render camera's yaw shows up in the finder's own pose numbers, measured on renders, so a picture turned by some amount can be matched by a render turned by the same. */
async function calibrate(run) {
  const yaw = []; for (const t of [-.7, 0, .7]) if (await landmarksOf(await headShot('', run, t, .02)) && pose) yaw.push([t, pose.yaw]);
  return line(yaw);
}
const deg = r => r * 180 / Math.PI;

export let why = '', trace = [];
/** `photo`: what face.js gave (landmarks `pts`, picture size `size`, `frames` for several pictures); `run`: Menu.deform; `say`: progress text.
 *  Resolves {x, ks, values, text, before, after, rows, depth} or null when the head cannot be seen. `rows`: each measure on the photo, on the head before, and on the head after. */
export async function fit(photo, run, say = () => {}) {
  why = ''; trace = [];
  const fr = photo.frames ?? [], f0 = fr[0], front = f0?.group?.length > 1 ? meanShape(f0.group) : level(shape(photo.pts, ...photo.size));
  // pictures turned well to one side show how far the nose and the chin stand out; they need the render camera turned the same
  let turned = fr.slice(1).filter(f => f.pose && Math.abs(deg(f.pose.yaw - f0.pose.yaw)) > 20).slice(0, 2), cal = turned.length ? await calibrate(run) : null;
  if (!cal || Math.abs(cal.a) < .2) turned = [];
  const views = turned.map(f => ({ yaw: Math.max(-.95, Math.min(.95, cal.mx + (f.pose.yaw - cal.my) / cal.a)), s: Math.sign(f.pose.yaw - f0.pose.yaw), P: shape(f.pts, ...f.size) }));
  const ks = turned.length ? [...SL, ...DEPTH] : SL, names = [...FRONT.map(m => m[1]), ...turned.flatMap((_, t) => TURNED.map(m => `${m[1]} ${t + 1}`))], nF = FRONT.length;
  const measure = (F, T) => [...FRONT.map(m => m[0](F)), ...T.flatMap(P => TURNED.map(m => m[0](P)))];
  const want = measure(front, views.map(v => levelH(v.P, v.s)));
  // `all`: also render the turned pictures' angles (only the depth stage needs them)
  const look = async (x, all) => {
    const t = textOf(ks, x), L = await landmarksOf(await headShot(t, run)); if (!L) return null; const F = level(shape(L, 480, 600)), T = [];
    for (const v of all ? views : []) { const Lt = await landmarksOf(await headShot(t, run, v.yaw, .02)); if (!Lt) return null; T.push(levelH(shape(Lt, 480, 600), v.s)); }
    return all ? measure(F, T) : FRONT.map(m => m[0](F));
  };
  /** Gauss-Newton on the sliders `ids` against the measures `rows`, three rounds; the other sliders stay where they are. Returns the best x and the measures there. */
  const stage = async (x, ids, rows, all, label) => {
    const pick = v => rows.map(i => v[i]), tgt = pick(want), err = v => Math.sqrt(v.reduce((t, a, i) => t + (a - tgt[i]) ** 2, 0) / v.length);
    let m = await look(x, all); if (!m) return null; let best = { x: [...x], e: err(pick(m)), m };
    for (let round = 0; round < 3; round++) {
      say(`Matching the ${label}... ${round + 1} of 3`);
      const S = []; for (const k of ids) { const y = [...x]; y[k] = x[k] > .4 ? x[k] - .5 : x[k] + .5; const mk = await look(y, all); if (!mk) { why = `no face on the render for ${ks[k][0]}`; return null; } const h = y[k] - x[k]; S.push(rows.map(i => (mk[i] - m[i]) / h)); }
      const r = tgt.map((v, i) => v - m[rows[i]]), dg = S.map(c => c.reduce((t, v) => t + v * v, 0)), A = S.map((a, i) => S.map((b, j) => a.reduce((t, v, q) => t + v * b[q], 0) + (i === j ? tune.lam * dg[i] + 1e-9 : 0)));
      const d = solve(A, S.map((c, a) => c.reduce((t, v, i) => t + v * r[i], 0) - tune.lam * x[ids[a]] * dg[a]));
      trace.push({ label, round, e: +err(pick(m)).toFixed(5), d: d.map(v => +v.toFixed(2)) });
      x = x.map((v, k) => { const a = ids.indexOf(k); return a < 0 ? v : Math.max(-1, Math.min(1, v + .9 * d[a])); }); m = await look(x, all); if (!m) break; const e = err(pick(m)); if (e < best.e) best = { x: [...x], e, m };
    }
    return best;
  };
  const x0 = Array(ks.length).fill(0), first = await look(x0, turned.length > 0); if (!first) { why = 'no face on the baseline render'; return null; }
  // the proportions seen from the front first, then, with those held, how far the nose and the chin stand out from the turned pictures
  const a = await stage(x0, SL.map((_, k) => k), FRONT.map((_, i) => i), false, 'face'); if (!a) return null;
  let best = a, depthM = a.m;
  if (turned.length) { const b = await stage(a.x, DEPTH.map((_, k) => SL.length + k), names.map((_, i) => i).filter(i => i >= nF), true, 'depth'); if (b) { best = b; depthM = b.m; } }
  const after = turned.length ? await look(best.x, true) : a.m, errAll = v => Math.sqrt(v.reduce((t, c, i) => t + (c - want[i]) ** 2, 0) / want.length);
  best = { x: best.x, m: after ?? depthM, e: errAll(after ?? depthM) };
  const rows = names.map((name, i) => ({ name, photo: +want[i].toFixed(3), before: +first[i].toFixed(3), after: +best.m[i].toFixed(3) }));
  return { x: best.x, ks, values: valuesOf(ks, best.x), text: textOf(ks, best.x), before: +(100 * errAll(first)).toFixed(2), after: +(100 * best.e).toFixed(2), rows, frames: 1 + turned.length, depth: turned.length > 0 };
}
