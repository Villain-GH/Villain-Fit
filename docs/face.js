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
    runningMode: 'IMAGE', numFaces: 2,
  });
}

/** The face found, cut out of the picture at 4 : 5 with some room around it: a small canvas for the person to see what was read. */
function crop(canvas, pts) {
  const xs = pts.map(p => p.x * canvas.width), ys = pts.map(p => p.y * canvas.height), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  let sh = Math.max((y1 - y0) * 1.5, (x1 - x0) * 1.5 / .8), sw = sh * .8; const k = Math.min(1, canvas.width / sw, canvas.height / sh); sw *= k; sh *= k;
  const sx = Math.max(0, Math.min(canvas.width - sw, (x0 + x1) / 2 - sw / 2)), sy = Math.max(0, Math.min(canvas.height - sh, (y0 + y1) / 2 - sh / 2));
  const c = document.createElement('canvas'); c.width = 120; c.height = 150; c.getContext('2d').drawImage(canvas, sx, sy, sw, sh, 0, 0, 120, 150); return c;
}

/** file: an image File. Resolves {face, eye, preview} or throws an Error whose message says what to tell the person. */
export async function read(file) {
  let bitmap;
  try { bitmap = await createImageBitmap(file); } catch { throw new Error('That file is not a picture this browser can open.'); }
  const k = Math.min(1, BIGGEST / Math.max(bitmap.width, bitmap.height)), w = Math.round(bitmap.width * k), h = Math.round(bitmap.height * k);
  const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
  const g = canvas.getContext('2d', { willReadFrequently: true }); g.drawImage(bitmap, 0, 0, w, h); bitmap.close();
  const found = (await open()).detect(canvas).faceLandmarks;
  if (!found.length) throw new Error('No face found. Try a clear picture of a face looking at the camera.');
  if (found.length > 1) throw new Error('More than one face in the picture. Crop it to the one you want.');
  const pts = found[0], { m, turn } = measure(pts, w, h);
  if (Math.abs(pts[454].x - pts[234].x) < 0.18) throw new Error('The face is too small in the picture. Crop closer, so the head fills about half of it.');
  if (Math.abs(turn[0]) > 0.5 || Math.abs(turn[1]) > 0.5) throw new Error('The face is turned too far from the camera. Use a picture where it looks straight at you.');
  const rgba = g.getImageData(0, 0, w, h).data, ring = (c, i, j) => Math.hypot((pts[i].x - pts[j].x) * w, (pts[i].y - pts[j].y) * h) / 2;
  const eyes = [[468, 469, 471], [473, 474, 476]].map(([c, a, b]) => irisColour(rgba, w, h, pts[c].x * w, pts[c].y * h, ring(c, a, b))).filter(Boolean);
  const eye = eyes.length === 2 ? [0, 1, 2].map(i => Math.round((parseInt(eyes[0].slice(i * 2, i * 2 + 2), 16) + parseInt(eyes[1].slice(i * 2, i * 2 + 2), 16)) / 2).toString(16).padStart(2, '0')).join('') : eyes[0] ?? null;
  const all = sliders(m), face = Object.fromEntries(Object.entries(all).filter(([k]) => SHOWN.has(k)));
  return { face, all, held: Object.keys(all).filter(k => !SHOWN.has(k)), eye, measures: m, preview: crop(canvas, pts) };
}
