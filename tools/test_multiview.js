// node tools/shot.mjs http://127.0.0.1:8765/ /tmp/x.png 1400 900 tools/test_multiview.js <game folder>
// A synthetic check of the several-angle fit: the head is rendered with known sliders (depth ones too) from five angles, those pictures go through the same reading and fit
// as photos, and the sliders that come out are compared with the ones that went in. Expect frames >= 4, and `after` far below `before`.
(async () => {
  const figure = await import('./figure.js'), face = await import('./face.js'), fitm = await import('./fit.js'), { Menu } = await import('./menu.js'), { View } = await import('./view.js'), wait = ms => new Promise(r => setTimeout(r, ms));
  let m = null, v = null; const f = Menu.prototype.frame; Menu.prototype.frame = function (...a) { m = this; return f.apply(this, a); }; const s = View.prototype.set; View.prototype.set = function (...a) { v = this; return s.apply(this, a); };
  for (let i = 0; i < 300 && !(m && v && v.parts.has('eyes')); i++) await wait(200);
  document.querySelector('#who [data-who=jason]').click(); await wait(2500);
  const run = (b, t) => m.deform(b, t), truth = { head_w: .04, head_h: -.05, jaw_s: .06, chin_w: .12, nose_w: .15, lip_f: .15, jaw_f: .005, chin_f: -.006, nose_b: .004, head_d: .05 }, text = Object.entries(truth).map(([k, x]) => `face ${k} ${x}`).join('\n');
  const canvases = []; for (const [yw, pt] of [[0, .02], [-.5, .02], [.5, .02], [0, -.25], [0, .3]]) { const c = await figure.headShot(text, run, yw, pt), d = document.createElement('canvas'); d.width = 480; d.height = 600; d.getContext('2d', { willReadFrequently: true }).drawImage(c, 0, 0); canvases.push(d); }
  const r = await face.readSeries(canvases), t0 = performance.now(), res = await fitm.fit(r, run);
  const out = { frames: r.frames.length, poses: r.frames.map(f => [Math.round(f.pose.yaw * 57.3), Math.round(f.pose.pitch * 57.3)]), ms: Math.round(performance.now() - t0), before: res?.before, after: res?.after, got: {} };
  for (const k of Object.keys(truth)) out.got[k] = [truth[k], res?.values[k] ?? 0];
  document.title = 'done'; return out;
})()
