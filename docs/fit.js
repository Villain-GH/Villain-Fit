// Fits the face sliders to a photo by looking at both with the same eyes. The page renders the head for a set of sliders, finds the 468 face landmarks on the
// render exactly as it does on the photo, lines the two sets up (move, turn, scale: only the shape is compared) and moves the sliders until the shapes agree.
// Whatever the landmark finder gets wrong, it gets wrong on both pictures, so it cancels. The sliders that matter here are the ones that change the head seen from
// the front; depth sliders (jaw forward, chin forward, nose bridge, head depth) cannot be seen in a front photo and stay at 0.
import { landmarksOf, pose } from './face.js';
import { headShot } from './figure.js';

/** Slider, lowest, highest: the ranges of the Face tab. The depth sliders can only be seen from more than one angle: they join when there is more than one picture. */
const K0 = [['head_w', -.15, .10], ['head_h', -.15, .10], ['jaw_s', -.12, .12], ['jaw_wm', -.010, .012], ['jaw_u', -.008, .008], ['chin_s', -.30, .30], ['chin_w', -.30, .30], ['chin_u', -.008, .008],
  ['cheek_s', -.30, .30], ['cheek_o', -.008, .010], ['cheek_u', -.006, .006], ['nose_w', -.30, .30], ['nose_l', -.006, 0], ['nose_u', -.005, .005], ['lip_f', -.30, .30], ['mouth_w', -.25, .25]];
const DEPTH = [['jaw_f', -.008, .008], ['chin_f', -.010, .010], ['nose_b', -.005, .005], ['head_d', -.15, .10]];
const reach = k => .7 * Math.max(Math.abs(k[1]), Math.abs(k[2]));   // a fit never needs the ends of a slider, and the ends look odd
const holdOf = n => /^(jaw_s|jaw_wm|jaw_u|chin|cheek)/.test(n) ? tune.jaw : 1;   // jaw, chin and cheeks follow the outline, which a beard or a shadow moves: held back harder
const JAW = new Set([172, 136, 150, 149, 176, 148, 152, 377, 400, 378, 379, 365, 397, 288, 361, 323, 58, 132, 93, 234, 454]);
const LEFT = 234, RIGHT = 454, BROWS = [105, 66, 107, 336, 296, 334, 70, 63, 300, 293];
const valueOf = (ks, k, x) => Math.max(ks[k][1], Math.min(ks[k][2], x * reach(ks[k])));
export const textOf = (ks, x) => x.map((v, k) => [ks[k][0], valueOf(ks, k, v)]).filter(([, v]) => Math.abs(v) > 1e-6).map(([n, v]) => `face ${n} ${v.toFixed(5)}`).join('\n');
export const valuesOf = (ks, x) => Object.fromEntries(x.map((v, k) => [ks[k][0], +valueOf(ks, k, v).toFixed(5)]));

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
/** The average of several pictures' landmark shapes of the same pose, each lined up with the first (the landmark finder's jitter is mostly independent from picture to picture). */
function meanShape(group) {
  const shapes = group.map(g => shape(g.pts, ...g.size)), W = weights(shapes[0]), aligned = [shapes[0], ...shapes.slice(1).map(L => align(L, shapes[0], W))];
  return shapes[0].map((_, i) => [0, 1].map(a => aligned.reduce((t, L) => t + L[i][a], 0) / aligned.length));
}
export let why = '', trace = [];
export const tune = { lam: .12, jaw: 2 };   // how hard the sliders are held near 0, against the mean squared effect of a slider, and how much harder the jaw, chin and cheeks are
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
const line = pts => { if (pts.length < 2) return null; const n = pts.length, mx = pts.reduce((t, p) => t + p[0], 0) / n, my = pts.reduce((t, p) => t + p[1], 0) / n, vx = pts.reduce((t, p) => t + (p[0] - mx) ** 2, 0); return vx ? { a: pts.reduce((t, p) => t + (p[0] - mx) * (p[1] - my), 0) / vx, b: 0, mx, my } : null; };
/** How the render camera's yaw and pitch show up in the finder's own pose numbers, measured on renders, so that a picture turned by some amount can be matched by a render turned by the same. */
async function calibrate(run) {
  const yaw = [], pitch = [];
  for (const t of [-.6, 0, .6]) if (await landmarksOf(await headShot('', run, t, .02)) && pose) yaw.push([t, pose.yaw]);
  for (const t of [-.3, 0, .3]) if (await landmarksOf(await headShot('', run, 0, .02 + t)) && pose) pitch.push([.02 + t, pose.pitch]);
  return { yaw: line(yaw), pitch: line(pitch) };
}
const viewFor = (cal, p) => ({ yaw: cal.yaw && Math.abs(cal.yaw.a) > .2 ? Math.max(-.9, Math.min(.9, cal.yaw.mx + (p.yaw - cal.yaw.my) / cal.yaw.a)) : 0, pitch: cal.pitch && Math.abs(cal.pitch.a) > .2 ? Math.max(-.5, Math.min(.5, cal.pitch.mx + (p.pitch - cal.pitch.my) / cal.pitch.a)) : .02 });

/** `photo`: what face.js gave (landmarks `pts`, picture size `size`, and `frames` when there were several angles); `run`: Menu.deform; `say`: progress text.
 *  Resolves {values, text, before, after, frames} (the two numbers are how far apart the shapes are, in percent of the face's width) or null when the head cannot be seen. */
export async function fit(photo, run, say = () => {}) {
  why = ''; trace = [];
  const many = photo.frames?.length > 1, ks = many ? [...K0, ...DEPTH] : K0, cal = many ? await calibrate(run) : null;
  const frames = (many || photo.frames?.length === 1 ? photo.frames : [{ pts: photo.pts, size: photo.size, pose: null }]).map(f => { const P = f.group?.length > 1 ? meanShape(f.group) : shape(f.pts, ...f.size); return { P, W: weights(P), view: f.pose && cal ? viewFor(cal, f.pose) : { yaw: 0, pitch: .02 } }; });
  const looks = async x => { const t = textOf(ks, x), out = []; for (const f of frames) { const L = await landmarksOf(await headShot(t, run, f.view.yaw, f.view.pitch)); if (!L) return null; out.push(shape(L, 480, 600)); } return out; };
  const resid = Ls => Ls.flatMap((L, i) => residual(frames[i].P, L, frames[i].W)), count = frames.length * 468;
  const err = r => Math.sqrt(r.reduce((t, v) => t + v * v, 0) / count), hold = ks.map(([n]) => holdOf(n));
  let x = Array(ks.length).fill(0), Ls = await looks(x); if (!Ls) { why = 'no face on the baseline render'; return null; }
  let r = resid(Ls), before = err(r), best = { x: [...x], e: before };
  for (let outer = 0; outer < 3; outer++) {
    say(`Fitting the face... round ${outer + 1} of 3`);
    const J = []; for (let k = 0; k < ks.length; k++) {
      if (many) { // forward differences: more pictures, so more renders for each slider
        const up = [...x]; up[k] = x[k] > .4 ? x[k] - .6 : x[k] + .6; const Lu = await looks(up); if (!Lu) { why = `no face on the render for ${ks[k][0]}`; return null; } const ru = resid(Lu), h = up[k] - x[k]; J.push(r.map((v, i) => (v - ru[i]) / h));
      } else { // central differences, so the picture-to-picture noise of the landmark finder averages out
        const up = [...x], dn = [...x]; up[k] = Math.min(1, x[k] + .6); dn[k] = Math.max(-1, x[k] - .6); const Lu = await looks(up), Ld = await looks(dn); if (!Lu || !Ld) { why = `no face on the render for ${ks[k][0]}`; return null; }
        const ru = resid(Lu), rd = resid(Ld), h = up[k] - dn[k]; J.push(rd.map((v, i) => (v - ru[i]) / h));
      }
    }
    const mean = J.reduce((t, c) => t + c.reduce((a, v) => a + v * v, 0), 0) / ks.length, z = bounded(J, r, x, tune.lam * mean, hold);
    trace.push({ outer, e: +err(r).toFixed(5), x: z.map(v => +v.toFixed(2)) });
    x = x.map((v, k) => v + .7 * (z[k] - v)); Ls = await looks(x); if (!Ls) break; r = resid(Ls); const e = err(r); if (e < best.e) best = { x: [...x], e };
  }
  return { values: valuesOf(ks, best.x), text: textOf(ks, best.x), before: +(100 * before).toFixed(2), after: +(100 * best.e).toFixed(2), frames: frames.length };
}
