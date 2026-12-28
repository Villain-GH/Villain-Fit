// node tools/shot.mjs http://127.0.0.1:8765/ /tmp/x.png 900 1000 tools/test_colours.js <game folder>
// The colour paths: the page paints hair, a garment dye and an eye colour from what the menu's wasm reports. Direct: setColours + recolour.
(async () => {
  const figure = await import('./figure.js'), { View } = await import('./view.js'), { Menu } = await import('./menu.js'), wait = ms => new Promise(r => setTimeout(r, ms));
  let v = null, m = null; const s = View.prototype.set; View.prototype.set = function (...a) { v = this; return s.apply(this, a); }; const f = Menu.prototype.frame; Menu.prototype.frame = function (...a) { m = this; return f.apply(this, a); };
  for (let i = 0; i < 300 && !(v && m && v.parts.has('eyes')); i++) await wait(200);
  v.yaw = .35; v.pitch = .03; v.frame(.36, .82); await wait(200);
  const keys = [...v.parts.keys()], top = keys.find(k => k.startsWith('top')), hair = keys.find(k => k.startsWith('hair'));
  const r = { keys: keys.join(' '), stockSample: figure.stockOf([top?.slice(3)]).map(([i, c]) => [i.toString(16), c.toString(16)]), colours0: m.colours()?.key };
  figure.setColours({ eye: [40, 120, 255], hair: [[190, 30, 30], null], dyes: new Map(top ? [[top.slice(3), [30, 200, 60]]] : []) }); figure.recolour(v); await wait(300);
  r.eyeIris = v.parts.get('eyes').iris; r.irisY = v.parts.get('eyes').irisY; r.hairCol = hair && v.parts.get(hair).col; r.topCol = top && v.parts.get(top).col;
  document.title = 'done'; return r;
})()
