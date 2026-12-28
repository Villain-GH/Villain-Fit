// node tools/shot.mjs http://127.0.0.1:8765/ /tmp/x.png 1400 900 tools/test_sculpt.js <game folder>
// The page's head and the mod's sculpt agree: same vertices, and the sliders move some of them. Expect worstDecodeMismatch < 1e-3, moved > 0.
(async () => {
  const figure = await import('./figure.js'), { View } = await import('./view.js'), { Menu } = await import('./menu.js'), { lines } = await import('./likeness.js');
  const heads = [], set = View.prototype.set;
  View.prototype.set = function (key, mesh, ...r) { if (key === 'skin0' && mesh) heads.push(mesh); return set.call(this, key, mesh, ...r); };
  for (let i = 0; i < 300 && !heads.length; i++) await new Promise(r => setTimeout(r, 200));
  const base = heads.at(-1), first = await figure.tables(), cv = document.createElement('canvas'); cv.width = 800; cv.height = 600; cv.style.display = 'none'; document.body.append(cv);
  const m = await Menu.open(cv, [first.lucia, first.jason], { worn() {}, tab() {}, file() {}, pick() {} });
  const raw = m.deform(base.blob, lines({ nose_w: 0.3, chin_w: 0.3, lip_f: 0.3, jaw_wm: 0.012, cheek_s: 0.3, mouth_w: 0.25 }, null).join('\n')), n = base.pos.length / 3;
  let worst = 0, moved = 0; for (let i = 0; i < n; i++) { worst = Math.max(worst, Math.abs(base.pos[3 * i] + raw[6 * i]), Math.abs(base.pos[3 * i + 1] - raw[6 * i + 1]), Math.abs(base.pos[3 * i + 2] - raw[6 * i + 2])); if (raw[6 * i + 3] || raw[6 * i + 4] || raw[6 * i + 5]) moved++; }
  return { vertices: n, worstDecodeMismatch: worst, moved, noFaceMovesNothing: m.deform(base.blob, '').slice(3).every((v, i) => i % 6 > 2 || v === 0) };
})()
