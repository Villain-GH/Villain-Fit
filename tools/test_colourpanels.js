// node tools/shot.mjs http://127.0.0.1:8765/ /tmp/x.png 900 1000 tools/test_colourpanels.js <game folder>
// The menu's own colour panels reach the figure, by clicking them (window 900 x 1000, the positions are that layout's):
// Eyes tab, blue swatch -> iris; Hair tab, Any colour chip, a red swatch -> hair colour; Clothing tab, In this look, the worn card hovered,
// Garment Dye chip, teal preset -> the shirt. Expect eyeOk, hairOk, dyeOk, dyeBackOk all true.
(async () => {
  const { View } = await import('./view.js'), { Menu } = await import('./menu.js'), wait = ms => new Promise(r => setTimeout(r, ms));
  let v = null, m = null; const s = View.prototype.set; View.prototype.set = function (...a) { v = this; return s.apply(this, a); }; const f = Menu.prototype.frame; Menu.prototype.frame = function (...a) { m = this; return f.apply(this, a); };
  for (let i = 0; i < 300 && !(v && m && v.parts.has('eyes')); i++) await wait(200);
  const q = m.c.width / innerWidth, at = (x, y, d, p) => m.x.pointer(x * q, y * q, d, p, 0), click = async (x, y) => { at(x, y, 0, 0); await wait(150); at(x, y, 1, 1); await wait(100); at(x, y, 0, 0); await wait(500); };
  const r = {}, near = (a, b) => a && b && a.every((x, i) => Math.abs(x - b[i]) < 1e-3);
  await click(33, 218); await wait(600); await click(718, 295); await wait(900);
  r.eyeOk = m.colours().eye?.join() === '46,108,200' && near(v.parts.get('eyes').iris, [46 / 255, 108 / 255, 200 / 255, 1]) && v.parts.get('eyes').irisY > 1;
  await click(33, 262); await wait(600); await click(578, 127); await wait(700); await click(680, 381); await wait(900);
  const hair = [...v.parts.entries()].find(([k]) => k.startsWith('hair'))?.[1];
  r.hairOk = m.colours().hair[0]?.join() === '194,44,17' && !!hair && hair.col[0] > .4 && hair.col[1] < .05;
  await click(33, 352); await wait(600); await click(697, 294); await wait(800); at(500, 330, 0, 0); await wait(400); at(505, 335, 0, 0); await wait(400); await click(483, 160); await wait(800); await click(740, 340); await wait(1000);
  const top = [...v.parts.entries()].find(([k]) => k.startsWith('top'))?.[1], dyes = m.colours().dyes;
  r.dyeOk = dyes.size === 1 && [...dyes.values()][0].join() === '24,152,168' && !!top && near([...top.col], [0.0055, 0.3204, 0.3993]);
  await click(750, 435); await wait(900); r.dyeBackOk = m.colours().dyes.size === 0;
  document.title = 'done'; return r;
})()
