// A face's landmarks (MediaPipe's 478 points) become Villain Wear face sliders. Pure maths, no page, so it can be tested alone.
// The sliders are the ones in Villain Wear's face tab (cac-menu/body-pure/src/face.rs FACE_CTLS); `lo` and `hi` are copied from there.
// NORMS are starting estimates of an average adult face (every length is measured in eye-to-eye distances), not measurements of the
// game's own head. They are meant to be tuned in the game, one line each. A face on the norm gives 0, which leaves the slider alone.

const SPREAD = 0.07;   // how far a measurement may stray from its norm, as a share of the norm, to count as one step
const FULL = 2.5;      // steps from the norm that use the slider's whole range
const MAX_TURN = 0.5;  // sine of the head turn beyond which the photo is refused (about 30 degrees)

// [slider key, measurement, norm, lo, hi, sign]. sign -1 where a bigger measurement means a smaller slider.
export const RULES = [
  ['head_w', 'faceW', 2.20, -0.15, 0.10, 1],
  ['head_h', 'faceH', 3.00, -0.15, 0.10, 1],
  ['jaw_wm', 'jawW', 0.80, -0.010, 0.012, 1],
  ['chin_w', 'chinW', 0.30, -0.30, 0.30, 1],
  ['chin_u', 'chinH', 0.17, -0.008, 0.008, -1],
  ['nose_w', 'noseW', 0.56, -0.30, 0.30, 1],
  ['nose_l', 'noseL', 0.22, -0.006, 0.0, 1],
  ['mouth_w', 'mouthW', 0.80, -0.25, 0.25, 1],
  ['lip_f', 'lipH', 0.32, -0.30, 0.30, 1],
  ['eye_s', 'eyeW', 0.47, -0.12, 0.12, 1],
  ['eye_o', 'eyeGap', 0.4545, -0.004, 0.004, 1],
  ['eye_u', 'eyeLine', 0.47, -0.004, 0.004, -1],
  ['iris_s', 'irisW', 0.40, -0.25, 0.25, 1],
];

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const n = Math.hypot(...a); return a.map(v => v / n); };
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];

/** points: [{x, y, z}] as the landmarker gives them (x, y share of the picture's width and height, z in widths); w, h: the picture's size in pixels.
 *  Returns {m: measurements, turn: [yaw, pitch] as sines} with the head turned back to face the camera. */
export function measure(points, w, h) {
  if (points.length < 474) throw new Error('not a full face');
  const Q = i => [points[i].x * w, points[i].y * h, points[i].z * w];
  const ex = unit(sub(Q(454), Q(234))), down = sub(Q(152), Q(10));
  const ez = unit(cross(ex, down)), ey = cross(ez, ex);   // ey points down the face
  const o = Q(1), at = i => { const d = sub(Q(i), o); return [dot(d, ex), dot(d, ey), dot(d, ez)]; };
  const eyeR = mid(at(33), at(133)), eyeL = mid(at(362), at(263)), iod = Math.hypot(eyeL[0] - eyeR[0], eyeL[1] - eyeR[1]);
  const X = (a, b) => Math.abs(at(a)[0] - at(b)[0]), Y = (a, b) => Math.abs(at(a)[1] - at(b)[1]), D = (a, b) => Math.hypot(at(a)[0] - at(b)[0], at(a)[1] - at(b)[1]);
  const faceW = X(454, 234), faceH = Y(152, 10);
  const eyeLevel = (eyeR[1] + eyeL[1]) / 2, top = at(10)[1];
  const m = {
    faceW: faceW / iod, faceH: faceH / iod,
    jawW: X(397, 172) / faceW, chinW: X(400, 176) / faceW, chinH: Y(152, 17) / faceH,
    noseW: X(358, 129) / iod, noseL: Y(2, 168) / faceH,
    mouthW: X(291, 61) / iod, lipH: Y(17, 0) / iod,
    eyeW: (X(133, 33) + X(263, 362)) / 2 / iod, eyeGap: iod / faceW,
    eyeLine: (eyeLevel - top) / faceH,
    irisW: (D(469, 471) + D(470, 472) + D(474, 476) + D(475, 477)) / 4 / ((X(133, 33) + X(263, 362)) / 2),   // the two circles' widths
  };
  return { m, turn: [ex[2], ey[2]] };
}

/** Measurements to sliders: {key: value}, only the ones that matter (a slider within a hundredth of its range of 0 is left out). */
export function sliders(m) {
  const out = {};
  for (const [key, name, norm, lo, hi, sign] of RULES) {
    const steps = sign * (m[name] - norm) / (SPREAD * norm) / FULL, t = Math.max(-1, Math.min(1, steps));
    const v = t >= 0 ? t * hi : -t * lo;
    if (Math.abs(v) >= 0.01 * (hi - lo)) out[key] = Math.round(v * 1e5) / 1e5;
  }
  return out;
}

/** Eye colour from the pixels of one iris: the middle colour of the ring between pupil and edge, without the bright spot of the light. */
export function irisColour(rgba, w, h, cx, cy, r) {
  const px = [];
  for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(h - 1, Math.ceil(cy + r)); y++) {
    for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(w - 1, Math.ceil(cx + r)); x++) {
      const d = Math.hypot(x - cx, y - cy); if (d < r * 0.4 || d > r * 0.9) continue;
      const i = (y * w + x) * 4, l = (rgba[i] * 2 + rgba[i + 1] * 5 + rgba[i + 2]) / 8; if (l > 215) continue;
      px.push([rgba[i], rgba[i + 1], rgba[i + 2], l]);
    }
  }
  if (px.length < 12) return null;
  px.sort((a, b) => a[3] - b[3]);
  const mid3 = px.slice(Math.floor(px.length * 0.2), Math.ceil(px.length * 0.8));
  const c = [0, 1, 2].map(k => Math.round(mid3.reduce((s, p) => s + p[k], 0) / mid3.length));
  return c.map(v => v.toString(16).padStart(2, '0')).join('');
}

/** The sliders the page can show on its figure: the 17 that move the head's own vertices (the mod's `MeshShape` ones).
 *  The others turn skeleton bones; the page has no skeleton, so it neither sets nor saves them: what it saves is what it shows. */
export const SHOWN = new Set(['jaw_s', 'jaw_wm', 'jaw_f', 'jaw_u', 'chin_s', 'chin_w', 'chin_f', 'chin_u', 'cheek_s', 'cheek_o', 'cheek_u', 'nose_w', 'nose_l', 'nose_u', 'nose_b', 'lip_f', 'mouth_w']);

/** The lines of a character file that carry the face (what Villain Wear's `face` and `eye` lines read). */
export function lines(face, eye) {
  const out = Object.entries(face).map(([k, v]) => `face ${k} ${v}`);
  if (eye) out.push(`eye ${eye}`);
  return out;
}

/** A character file text with these lines in it: its old lines for the sliders this sets, and its eye colour, give way. `full`: `face` is every slider the Face tab has, so all the file's own `face` lines give way. */
export function put(text, face, eye, full = false) {
  const ours = new Set(RULES.map(r => r[0]));
  const keep = text.split('\n').filter(l => !(eye && l.startsWith('eye ')) && !(l.startsWith('face ') && (ours.has(l.split(' ')[1]) || full)));
  while (keep.length && keep.at(-1) === '') keep.pop();
  return [...keep, ...lines(face, eye)].join('\n') + '\n';
}

/** A character file made of nothing but a face: who it is for (`lucia` or `jason`), its sliders and its eye colour. */
export function character(name, who, face, eye) {
  const w = who === 'jason' ? 'jason' : 'lucia', clean = [...String(name)].filter(c => !/\p{Cc}/u.test(c)).slice(0, 80).join('').trim() || 'Face from a photo';
  return ['villain-wear character 2', `name ${clean}`, `who ${w}`, `sex ${w === 'jason' ? 'male' : 'female'}`, '---', ...lines(face, eye)].join('\n') + '\n';
}

/** Villain Wear's own rule for a character's file name (cac_core::impex::file_name): letters, digits, space - _ ( ) only. */
export function fileName(name) {
  let o = [...String(name)].slice(0, 60).map(c => /^[A-Za-z0-9 _()-]$/.test(c) ? c : '_').join('').replace(/^[ _]+|[ _]+$/g, '');
  if (['CON', 'PRN', 'AUX', 'NUL', ...Array.from({ length: 9 }, (_, i) => 'COM' + (i + 1)), ...Array.from({ length: 9 }, (_, i) => 'LPT' + (i + 1))].includes(o.toUpperCase())) o = '_' + o;
  return (o || 'character') + '.txt';
}
