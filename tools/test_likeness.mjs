// node tools/test_likeness.mjs : the maths of docs/likeness.js on a made-up face (no picture, no browser).
import { measure, sliders, put, irisColour, RULES, character, fileName } from '../docs/likeness.js';
import assert from 'node:assert/strict';

// An average face drawn from RULES' own norms, eye-to-eye distance 1, y down, nose tip at 0,0.
function face(over = {}) {
  const n = Object.fromEntries(RULES.map(r => [r[1], r[2]])), v = { ...n, ...over };
  const P = Array.from({ length: 478 }, () => [0, 0, 0]), set = (i, x, y, z = 0) => { P[i] = [x, y, z]; };
  const top = -0.8 - v.eyeLine * v.faceH, chin = top + v.faceH, W = v.faceW;
  set(10, 0, top); set(152, 0, chin); set(234, -W / 2, -0.7); set(454, W / 2, -0.7);
  const ew = v.eyeW, gap = 0.5;   // eye distance is 1 by definition; eyeGap follows from faceW
  const rc = -gap, lc = gap;
  set(33, rc - ew / 2, -0.8); set(133, rc + ew / 2, -0.8); set(362, lc - ew / 2, -0.8); set(263, lc + ew / 2, -0.8);
  set(397, v.jawW * W / 2, 0.3); set(172, -v.jawW * W / 2, 0.3); set(400, v.chinW * W / 2, 0.7); set(176, -v.chinW * W / 2, 0.7);
  set(17, 0, chin - v.chinH * v.faceH); set(0, 0, chin - v.chinH * v.faceH - v.lipH);
  set(358, v.noseW / 2, 0.05); set(129, -v.noseW / 2, 0.05); set(2, 0, 0.1); set(168, 0, 0.1 - v.noseL * v.faceH);
  set(291, v.mouthW / 2, 0.45); set(61, -v.mouthW / 2, 0.45);
  const r = v.irisW * ew / 2; set(468, rc, -0.8); set(473, lc, -0.8);
  set(469, rc - r, -0.8); set(471, rc + r, -0.8); set(470, rc, -0.8 - r); set(472, rc, -0.8 + r);
  set(474, lc - r, -0.8); set(476, lc + r, -0.8); set(475, lc, -0.8 - r); set(477, lc, -0.8 + r);
  return P;
}
const asPoints = (P, w = 1000, h = 1000, yaw = 0, roll = 0) => P.map(([x, y, z]) => {
  const c = Math.cos(yaw), s = Math.sin(yaw), xr = x * c + z * s, zr = -x * s + z * c, cr = Math.cos(roll), sr = Math.sin(roll);
  return { x: (0.5 + (xr * cr - y * sr) / 4), y: (0.5 + (xr * sr + y * cr) / 4), z: zr / 4 };   // 4 eye distances span the picture
});
const near = (a, b, e = 0.002) => assert.ok(Math.abs(a - b) <= e * Math.max(1, Math.abs(b)), `${a} vs ${b}`);

// 1. an average face leaves every slider alone
let { m } = measure(asPoints(face()), 1000, 1000);
for (const [, name, norm] of RULES) near(m[name], norm, 0.001);
assert.deepEqual(sliders(m), {});

// 2. a wider nose and a wider mouth move only their sliders, the right way
m = measure(asPoints(face({ noseW: 0.70, mouthW: 0.70 })), 1000, 1000).m;
let s = sliders(m);
assert.deepEqual(Object.keys(s).sort(), ['mouth_w', 'nose_w']);
assert.ok(s.nose_w > 0 && s.mouth_w < 0, JSON.stringify(s));

// 3. turning the head (yaw 25 degrees, roll 10) does not change the sliders; the measurements hold to a few percent
const flat = sliders(measure(asPoints(face({ noseW: 0.70, eyeW: 0.40 })), 1000, 1000).m);
const turned = measure(asPoints(face({ noseW: 0.70, eyeW: 0.40 }), 1000, 1000, 25 * Math.PI / 180, 10 * Math.PI / 180), 1000, 1000);
assert.ok(Math.abs(turned.turn[0]) < 0.5);
for (const k of Object.keys(flat)) near(sliders(turned.m)[k], flat[k], 0.05);

// 4. a head turned 40 degrees reports a turn above the refusal line
assert.ok(Math.abs(measure(asPoints(face(), 1000, 1000, 40 * Math.PI / 180), 1000, 1000).turn[0]) > 0.5);

// 5. extreme faces stay inside each slider's range
m = measure(asPoints(face({ faceW: 3.5, noseW: 1.5, eyeW: 0.9, lipH: 0.8, chinH: 0.5 })), 1000, 1000).m;
s = sliders(m);
for (const [k, , , lo, hi] of RULES) if (k in s) assert.ok(s[k] >= lo && s[k] <= hi, k);

// 6. the file text: old lines of these sliders and the old eye colour give way, others stay
const out = put('villain-wear character 2\nname A\nwho lucia\nsex female\n---\nface nose_w 0.1\nface ear_s 0.2\neye 112233\npiece 1 2 X\n', { nose_w: 0.15, eye_s: -0.05 }, 'aabbcc');
assert.equal(out, 'villain-wear character 2\nname A\nwho lucia\nsex female\n---\nface ear_s 0.2\npiece 1 2 X\nface nose_w 0.15\nface eye_s -0.05\neye aabbcc\n');
assert.equal(put('a\n---\neye 112233\n', {}, null), 'a\n---\neye 112233\n');
assert.equal(put('a\n---\nface ear_s 0.2\nface nose_w 0.3\neye 112233\n', { nose_w: 0.1 }, null, true), 'a\n---\neye 112233\nface nose_w 0.1\n', 'a full set replaces every face line');

// 7. iris colour: a brown ring with a white light spot and a black pupil gives brown
const W = 60, rgba = new Uint8ClampedArray(W * W * 4);
for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
  const d = Math.hypot(x - 30, y - 30), i = (y * W + x) * 4; let c = [240, 240, 240];
  if (d < 20) c = [110, 70, 40]; if (d < 7) c = [5, 5, 5]; if (Math.hypot(x - 36, y - 24) < 3) c = [255, 255, 255];
  rgba.set([...c, 255], i);
}
assert.equal(irisColour(rgba, W, W, 30, 30, 20), '6e4628');
// 8. the character file for Lucia and Jason, and the file name rule of cac_core::impex::file_name
assert.equal(character('Me', 'jason', { nose_w: 0.15 }, 'aabbcc'), 'villain-wear character 2\nname Me\nwho jason\nsex male\n---\nface nose_w 0.15\neye aabbcc\n');
assert.match(character('', 'whatever', {}, null), /^villain-wear character 2\nname Face from a photo\nwho lucia\nsex female\n---\n$/);
assert.equal(fileName('Ab:c.d/e'), 'Ab_c_d_e.txt'); assert.equal(fileName('con'), '_con.txt'); assert.equal(fileName('  __ '), 'character.txt'); assert.equal(fileName('My face (2)'), 'My face (2).txt');
console.log('likeness: all passed');
