// node tools/shot.mjs http://127.0.0.1:8765/ /tmp/x.png 900 1000 tools/test_tool.js <game folder>
// The face tool's own panels, by clicking them (window 900 x 1000, rail: Skin, Face, Eyes, Hair): the Ebony then the Porcelain skin preset, a blue eye swatch, and on Hair a red
// base then, under Tips, a magenta tip. Expect skinDarkOk, skinLightOk, eyeOk, hairBaseOk, hairTipOk, rampOk all true.
(async () => {
  const { View } = await import('./view.js'), { Menu } = await import('./menu.js'), wait = ms => new Promise(r => setTimeout(r, ms));
  let v = null, m = null; const s = View.prototype.set; View.prototype.set = function (...a) { v = this; return s.apply(this, a); }; const f = Menu.prototype.frame; Menu.prototype.frame = function (...a) { m = this; return f.apply(this, a); };
  for (let i = 0; i < 300 && !(v && m && v.parts.has('eyes')); i++) await wait(200);
  const q = m.c.width / innerWidth, at = (x, y, d, p) => m.x.pointer(x * q, y * q, d, p, 0), click = async (x, y) => { at(x, y, 0, 0); await wait(150); at(x, y, 1, 1); await wait(100); at(x, y, 0, 0); await wait(600); };
  const r = {};
  await click(33, 87); await wait(500); await click(830, 235); await wait(700);   // Skin, Ebony
  let k = m.colours().skin; r.skinDark = [k[0], k[1]]; r.skinDarkOk = k[0] === 70 && k[1] === 15 && v.parts.get('skin0').grade[0] < .6;
  await click(457, 195); await wait(700);                                         // Porcelain
  k = m.colours().skin; r.skinLight = [k[0], k[1]]; r.skinLightOk = k[0] === -60 && v.parts.get('skin0').grade[0] > 1.1;
  await click(33, 174); await wait(600); await click(718, 295); await wait(900);   // Eyes, blue
  r.eyeOk = m.colours().eye?.join() === '46,108,200' && v.parts.get('eyes').iris?.[3] === 1;
  await click(33, 218); await wait(700); await click(680, 264); await wait(700);   // Hair, a red swatch as the base
  let c = m.colours(); r.hairBaseOk = c.hair[0]?.[0] > 150 && c.hair[0]?.[1] < 90;
  await click(535, 201); await wait(500); await click(851, 351); await wait(900);  // Tips, magenta
  c = m.colours(); const row = c.ramps[0], tip = [row[45], row[46], row[47]]; r.tip = tip; r.hairTipOk = tip[0] > 150 && tip[2] > 100 && tip[1] < 90;
  r.rampOk = !![...v.parts.entries()].find(([k2]) => k2.startsWith('hair'))?.[1].ramp;
  document.title = 'done'; return r;
})()
