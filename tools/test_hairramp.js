// node tools/shot.mjs http://127.0.0.1:8765/ /tmp/x.png 900 1000 tools/test_hairramp.js <game folder>
// Hair base and tips colour through the menu's own panel (window 900 x 1000): Hair tab, Any colour, a red base swatch, Tips, a magenta swatch.
// Expect rampRootRed true, rampTipMagenta true, partRamp true.
(async () => {
  const { View } = await import('./view.js'), { Menu } = await import('./menu.js'), wait = ms => new Promise(r => setTimeout(r, ms));
  let v = null, m = null; const s = View.prototype.set; View.prototype.set = function (...a) { v = this; return s.apply(this, a); }; const f = Menu.prototype.frame; Menu.prototype.frame = function (...a) { m = this; return f.apply(this, a); };
  for (let i = 0; i < 300 && !(v && m && v.parts.has('eyes')); i++) await wait(200);
  const q = m.c.width / innerWidth, at = (x, y, d, p) => m.x.pointer(x * q, y * q, d, p, 0), click = async (x, y) => { at(x, y, 0, 0); await wait(150); at(x, y, 1, 1); await wait(100); at(x, y, 0, 0); await wait(500); };
  await click(33, 262); await wait(600); await click(578, 127); await wait(700); await click(680, 381); await wait(800); await click(542, 318); await wait(700); await click(854, 467); await wait(1000);
  const co = m.colours(), row = co.ramps[0].slice(0, 192), px = i => [row[3 * i], row[3 * i + 1], row[3 * i + 2]], part = [...v.parts.entries()].find(([k]) => k.startsWith('hair'))?.[1];
  v.yaw = .3; v.pitch = .05; v.frame(.36, .82); await wait(600);
  const r = { root: px(0), tip: px(15), rampRootRed: px(0)[0] > 150 && px(0)[1] < 90 && px(0)[2] < 60, rampTipMagenta: px(15)[0] > 150 && px(15)[2] > 100 && px(15)[1] < 90, partRamp: !!part?.ramp, hair: co.hair };
  document.title = 'done'; return r;
})()
