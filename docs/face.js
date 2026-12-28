// Reads one face out of a picture, on this PC (MediaPipe Face Landmarker from face/, nothing is sent anywhere), and turns it into sliders.
import { measure, sliders, irisColour, SHOWN } from './likeness.js';

const BIGGEST = 1280;   // the picture is shrunk to this many pixels on its long side before it is read
let landmarker;

async function open() {
  if (landmarker) return landmarker;
  const { FaceLandmarker, FilesetResolver } = await import('./face/vision_bundle.mjs');
  const files = await FilesetResolver.forVisionTasks('face/wasm');
  return landmarker = await FaceLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: 'face/face_landmarker.task', delegate: 'CPU' },
    runningMode: 'IMAGE', numFaces: 2, outputFacialTransformationMatrixes: true,
  });
}

/** The face landmarks (468 points, x and y 0..1 across the canvas) of the one face in a canvas, or null. Works on a picture of the 3D head as on a photo. */
export let seen = 0, pose = null;
/** Where a head is turned, in radians, from the finder's 4 x 4 head matrix. The signs come from the finder; fit.js measures them on renders instead of assuming them. */
const poseOf = m => { if (!m) return null; const d = m.data, R = (r, c) => d[c * 4 + r]; return { yaw: Math.atan2(R(0, 2), R(2, 2)), pitch: Math.atan2(-R(1, 2), Math.hypot(R(0, 2), R(2, 2))), roll: Math.atan2(R(1, 0), R(1, 1)) }; };
export async function landmarksOf(canvas) { const r = (await open()).detect(canvas); seen = r.faceLandmarks.length; pose = poseOf(r.facialTransformationMatrixes?.[0]); return r.faceLandmarks[0] ?? null; }

/** The middle value of each colour channel of the pixels inside a circle that pass `keep(luma)`; null when too few do. */
function median(rgba, w, h, cx, cy, r, keep = () => true, skip = () => false) {
  const c = [[], [], []]; for (let y = Math.max(0, Math.floor(cy - r)); y < Math.min(h, cy + r); y++) for (let x = Math.max(0, Math.floor(cx - r)); x < Math.min(w, cx + r); x++) {
    if ((x - cx) ** 2 + (y - cy) ** 2 > r * r) continue; const i = 4 * (y * w + x), l = .299 * rgba[i] + .587 * rgba[i + 1] + .114 * rgba[i + 2]; if (keep(l) && !skip(rgba[i], rgba[i + 1], rgba[i + 2])) { c[0].push(rgba[i]); c[1].push(rgba[i + 1]); c[2].push(rgba[i + 2]); }
  }
  return c[0].length < 30 ? null : c.map(a => a.sort((p, q) => p - q)[a.length >> 1]);
}
/** The skin colour of the face: the middle of five patches (forehead, cheeks), the odd one out dropped (a shadow, a glint). sRGB 0..255, or null. */
function skinOf(rgba, w, h, pts) {
  const fw = Math.abs(pts[454].x - pts[234].x) * w, r = .035 * fw, ps = [151, 50, 280, 205, 425].map(i => median(rgba, w, h, pts[i].x * w, pts[i].y * h, r, l => l > 30 && l < 238)).filter(Boolean);
  if (ps.length < 3) return null; const luma = p => .299 * p[0] + .587 * p[1] + .114 * p[2], mid = ps.map(luma).sort((a, b) => a - b)[ps.length >> 1];
  const keep = ps.sort((a, b) => Math.abs(luma(a) - mid) - Math.abs(luma(b) - mid)).slice(0, ps.length - 1); return [0, 1, 2].map(k => Math.round(keep.reduce((t, p) => t + p[k], 0) / keep.length));
}
/** The hair colour just above the hairline, as hex rrggbb: of the pixels in a patch there that are not like the skin and not sky, the middle of the darker part (the light
 *  gaps in spiky or thin hair show what is behind it). Null when it is bare or off the picture. */
function hairOf(rgba, w, h, pts, skin) {
  const fw = Math.abs(pts[454].x - pts[234].x) * w, cx = pts[10].x * w, cy = pts[10].y * h - .09 * fw, r = .11 * fw; if (cy - r < 0) return null;
  const px = []; for (let y = Math.floor(cy - r); y < cy + r; y++) for (let x = Math.floor(cx - r); x < cx + r; x++) {
    if ((x - cx) ** 2 + (y - cy) ** 2 > r * r) continue; const i = 4 * (y * w + x), R = rgba[i], G = rgba[i + 1], B = rgba[i + 2], l = .299 * R + .587 * G + .114 * B;
    const sky = B > R + 12 && B >= G && l > 120, like = skin && Math.hypot(R - skin[0], G - skin[1], B - skin[2]) < 45; if (!sky && !like && l > 12 && l < 245) px.push([R, G, B, l]);
  }
  if (px.length < 60) return null; px.sort((a, b) => a[3] - b[3]); const dark = px.slice(0, Math.ceil(px.length * .7)), mid = k => dark.map(p => p[k]).sort((a, b) => a - b)[dark.length >> 1];
  return [0, 1, 2].map(k => mid(k).toString(16).padStart(2, '0')).join('');
}
/** The face found, cut out of the picture at 4 : 5 with some room around it: a small canvas for the person to see what was read. */
function crop(canvas, pts) {
  const xs = pts.map(p => p.x * canvas.width), ys = pts.map(p => p.y * canvas.height), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  let sh = Math.max((y1 - y0) * 1.5, (x1 - x0) * 1.5 / .8), sw = sh * .8; const k = Math.min(1, canvas.width / sw, canvas.height / sh); sw *= k; sh *= k;
  const sx = Math.max(0, Math.min(canvas.width - sw, (x0 + x1) / 2 - sw / 2)), sy = Math.max(0, Math.min(canvas.height - sh, (y0 + y1) / 2 - sh / 2));
  const c = document.createElement('canvas'); c.width = 120; c.height = 150; c.getContext('2d').drawImage(canvas, sx, sy, sw, sh, 0, 0, 120, 150); return c;
}

const sizeTo = (src, w, h) => { const c = document.createElement('canvas'), k = Math.min(1, BIGGEST / Math.max(w, h)); c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext('2d', { willReadFrequently: true }).drawImage(src, 0, 0, c.width, c.height); return c; };
async function canvasOf(file) {
  let bitmap; try { bitmap = await createImageBitmap(file); } catch { throw new Error('That file is not a picture this browser can open.'); }
  const c = sizeTo(bitmap, bitmap.width, bitmap.height); bitmap.close(); return c;
}
/** What a person is told when the first look at a picture fails. */
function checks(found, pts) {
  if (!found) throw new Error('No face found. Try a clear picture of a face looking at the camera.');
  if (Math.abs(pts[454].x - pts[234].x) < 0.18) throw new Error('The face is too small in the picture. Crop closer, so the head fills about half of it.');
}
/** The sliders, colours and preview from one picture of a face (`canvas`, with its landmarks `pts`). */
function readCanvas(canvas, pts) {
  const w = canvas.width, h = canvas.height, g = canvas.getContext('2d', { willReadFrequently: true }), { m, turn } = measure(pts, w, h);
  if (Math.abs(turn[0]) > 0.5 || Math.abs(turn[1]) > 0.5) throw new Error('The face is turned too far from the camera. Use a picture where it looks straight at you.');
  const rgba = g.getImageData(0, 0, w, h).data, ring = (c, i, j) => Math.hypot((pts[i].x - pts[j].x) * w, (pts[i].y - pts[j].y) * h) / 2;
  const eyes = [[468, 469, 471], [473, 474, 476]].map(([c, a, b]) => irisColour(rgba, w, h, pts[c].x * w, pts[c].y * h, ring(c, a, b))).filter(Boolean);
  const eye = eyes.length === 2 ? [0, 1, 2].map(i => Math.round((parseInt(eyes[0].slice(i * 2, i * 2 + 2), 16) + parseInt(eyes[1].slice(i * 2, i * 2 + 2), 16)) / 2).toString(16).padStart(2, '0')).join('') : eyes[0] ?? null;
  const skin = skinOf(rgba, w, h, pts), hair = hairOf(rgba, w, h, pts, skin), all = sliders(m), face = Object.fromEntries(Object.entries(all).filter(([k]) => SHOWN.has(k)));
  return { face, all, held: Object.keys(all).filter(k => !SHOWN.has(k)), eye, skin, hair, measures: m, preview: crop(canvas, pts), pts, size: [w, h] };
}

/** file: an image File. Resolves {face, eye, preview, ...} or throws an Error whose message says what to tell the person. */
export async function read(file) {
  const canvas = await canvasOf(file), found = (await open()).detect(canvas).faceLandmarks;
  if (found.length > 1) throw new Error('More than one face in the picture. Crop it to the one you want.');
  checks(found.length, found[0] ?? null); return readCanvas(canvas, found[0]);
}

/** Frames of a video file, evenly spaced, as canvases. */
export async function framesOfVideo(file, count = 36) {
  const v = document.createElement('video'), url = URL.createObjectURL(file), once = (t) => new Promise((ok, no) => { v.addEventListener(t, ok, { once: true }); v.addEventListener('error', () => no(new Error('This browser cannot play that video.')), { once: true }); });
  v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url; await once('loadedmetadata');
  if (!isFinite(v.duration) || !v.videoWidth) throw new Error('This browser cannot read that video.');
  const out = []; for (let i = 0; i < count; i++) { v.currentTime = v.duration * (i + .5) / count; await once('seeked'); out.push(sizeTo(v, v.videoWidth, v.videoHeight)); }
  URL.revokeObjectURL(url); return out;
}

/** A picture's pose for choosing: how many degrees from straight. */
const deg = r => r * 180 / Math.PI;
/** Chooses up to 7 of the analysed frames: the straightest, then the ones nearest to 38 and 25 degrees to each side and 14 up and down, each at least 14 degrees from the others. */
function choose(frames) {
  const ok = frames.filter(f => f.pose), front = [...ok].sort((a, b) => Math.hypot(a.pose.yaw, a.pose.pitch) - Math.hypot(b.pose.yaw, b.pose.pitch))[0]; if (!front) return [];
  const picks = [front], want = [[-38, 0], [38, 0], [-25, 0], [25, 0], [0, -14], [0, 14]];
  for (const [y, p] of want) {
    const dy = f => Math.hypot(deg(f.pose.yaw - front.pose.yaw) - y, deg(f.pose.pitch - front.pose.pitch) - p), best = ok.filter(f => !picks.includes(f) && dy(f) < 10 && picks.every(q => Math.hypot(deg(f.pose.yaw - q.pose.yaw), deg(f.pose.pitch - q.pose.pitch)) > 14)).sort((a, b) => dy(a) - dy(b))[0];
    if (best) picks.push(best);
  }
  // pictures that are nearly as straight as the first add nothing to the angles but average out the landmark finder's noise: up to two more
  const near = f => Math.hypot(deg(f.pose.yaw - front.pose.yaw), deg(f.pose.pitch - front.pose.pitch));
  // the ones within 6 degrees of straight (a video of looking at the lens gives dozens) are averaged into one low-noise reference; fit.js does the averaging
  front.group = ok.filter(f => near(f) < 6).sort((a, b) => near(a) - near(b)).slice(0, 14).map(f => ({ pts: f.pts, size: f.size }));
  picks.push(...ok.filter(f => !picks.includes(f) && near(f) >= 6 && near(f) < 9).sort((a, b) => near(a) - near(b)).slice(0, 1));
  return picks;
}
/** Canvases from a series (the frames of a video, or several pictures, or what the camera saw): the same result as `read`, from the straightest one, with `frames` for the fit.
 *  `say`: progress text. */
export async function readSeries(canvases, say = () => {}) {
  const all = []; let i = 0;
  for (const canvas of canvases) {
    say(`Looking at picture ${++i} of ${canvases.length}...`); const found = (await open()).detect(canvas); pose = poseOf(found.facialTransformationMatrixes?.[0]);
    if (found.faceLandmarks.length === 1 && Math.abs(found.faceLandmarks[0][454].x - found.faceLandmarks[0][234].x) > .1 && pose) all.push({ canvas, pts: found.faceLandmarks[0], pose, size: [canvas.width, canvas.height] });
  }
  if (!all.length) throw new Error('No face found. Try a clear picture of a face looking at the camera.');
  const picks = choose(all), front = picks[0]; checks(true, front.pts);
  return { ...readCanvas(front.canvas, front.pts), frames: picks.map(f => ({ pts: f.pts, size: f.size, pose: f.pose, group: f.group })), seen: all.length };
}
/** What the person gave: one picture, several pictures, one video, or canvases from the camera. Resolves the same as `read`. */
export async function readAny(items, say = () => {}) {
  if (!Array.isArray(items)) items = [items];
  if (items[0] instanceof HTMLCanvasElement) return readSeries(items, say);
  if (items.length === 1 && items[0].type.startsWith('video/')) { say('Reading the video...'); return readSeries(await framesOfVideo(items[0]), say); }
  if (items.length === 1) return read(items[0]);
  return readSeries(await Promise.all(items.map(canvasOf)), say);
}
