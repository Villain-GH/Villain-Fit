// node tools/shot.mjs http://127.0.0.1:8765/ /tmp/x.png 1400 900 tools/test_undo.js <game folder>
// The top bar's Undo, Redo and Reset act on the face, eye, skin and hair values (1400 x 900: Undo, Redo, Reset sit at x 1174, 1253, 1320 on y 25).
// Expect every flag true: one photo-like load is one step, undo puts the face back, redo returns it, reset clears all and can be undone.
(async () => {
  const { Menu } = await import('./menu.js'), { View } = await import('./view.js'), wait = ms => new Promise(r => setTimeout(r, ms));
  let m = null, v = null; const f = Menu.prototype.frame; Menu.prototype.frame = function (...a) { m = this; return f.apply(this, a); }; const s = View.prototype.set; View.prototype.set = function (...a) { v = this; return s.apply(this, a); };
  for (let i = 0; i < 300 && !(m && v && v.parts.has('eyes')); i++) await wait(200);
  const q = m.c.width / innerWidth, at = (x, y, d, p) => m.x.pointer(x * q, y * q, d, p, 0), click = async (x, y) => { at(x, y, 0, 0); await wait(150); at(x, y, 1, 1); await wait(100); at(x, y, 0, 0); await wait(700); };
  const r = {}, has = k => new RegExp('face ' + k + ' ').test(m.faceText());
  m.give('face jaw_s 0.1\nface chin_w 0.2\n'); m.x.face_load(); m.eyeSet('2e6cc8'); m.skinSet(40, 10); m.hairSet('c22c11'); await wait(900);   // all four at once, as a photo does
  const state = () => JSON.stringify([m.faceText(), m.colours().eye, m.colours().skin.slice(0, 2), m.colours().hair[0]]); const loaded = state();
  r.loaded = has('jaw_s') && m.colours().eye?.join() === '46,108,200' && m.colours().skin[0] === 40 && !!m.colours().hair[0];
  await click(1174, 25); const undone = state(); r.undoOk = !has('jaw_s') && !has('chin_w') && !m.colours().eye && m.colours().skin[0] === 0 && !m.colours().hair[0];
  await click(1253, 25); r.redoOk = state() === loaded;
  await click(1320, 25); r.resetOk = !has('jaw_s') && !m.colours().eye && m.colours().skin[0] === 0 && !m.colours().hair[0];
  await click(1174, 25); r.resetUndoOk = state() === loaded;
  await click(1174, 25); r.twiceOk = state() === undone;   // and one more back: the load itself is one step, so this is the start
  document.title = 'done'; return r;
})()
