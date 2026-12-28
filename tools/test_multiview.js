// node tools/shot.mjs http://127.0.0.1:8765/ /tmp/x.png 1400 900 tools/test_multiview.js <game folder>   (SHOT_TIMEOUT=200000)
// A synthetic check of the proportion fit: the head is rendered with known sliders, that picture goes through the same reading and fit as a photo, and the sliders that come out are
// compared with the ones that went in. Expect `after` far below `before`, and each slider close to what went in.
(async () => {
  const figure = await import('./figure.js'), face = await import('./face.js'), fitm = await import('./fit.js'), { Menu } = await import('./menu.js'), { View } = await import('./view.js'), wait = ms => new Promise(r => setTimeout(r, ms));
  let m = null, v = null; const f = Menu.prototype.frame; Menu.prototype.frame = function (...a) { m = this; return f.apply(this, a); }; const s = View.prototype.set; View.prototype.set = function (...a) { v = this; return s.apply(this, a); };
  for (let i = 0; i < 300 && !(m && v && v.parts.has('eyes')); i++) await wait(200);
  document.querySelector('#who [data-who=jason]').click(); await wait(2500);
  const run = (b, t) => m.deform(b, t), out = { cases: [] };
  for (const truth of [{ head_h: -.05, head_w: .04, jaw_s: .05, jaw_wm: .006, cheek_s: .12, nose_w: .14, nose_l: -.003, mouth_w: .10, lip_f: .12, chin_u: .004, nose_b: .004, chin_f: -.006 },
    { head_h: .04, head_w: -.05, jaw_s: -.06, jaw_wm: -.005, cheek_s: -.12, nose_w: -.12, nose_l: -.002, mouth_w: -.10, lip_f: -.12, chin_u: -.004, nose_b: -.004, chin_f: .007 }]) {
    const text = Object.entries(truth).map(([k, x]) => `face ${k} ${x}`).join('\n'), canvases = [];
    for (const [yw, pt] of [[0, .02], [.65, .02], [-.65, .02]]) { const c = await figure.headShot(text, run, yw, pt), d = document.createElement('canvas'); d.width = 480; d.height = 600; d.getContext('2d', { willReadFrequently: true }).drawImage(c, 0, 0); canvases.push(d); }
    const r = await face.readSeries(canvases), t0 = performance.now(), res = await fitm.fit(r, run);
    out.cases.push({ angles: r.frames.map(f => Math.round(f.pose.yaw * 57.3)), depth: res?.depth, ms: Math.round(performance.now() - t0), before: res?.before, after: res?.after, got: Object.fromEntries(Object.keys(truth).map(k => [k, [truth[k], res?.values[k]]])) });
  }
  document.title = 'done'; return out;
})()
