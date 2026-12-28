// node tools/shot.mjs http://127.0.0.1:8765/ /tmp/x.png 1400 900 tools/test_facetab.js <game folder>
// The Face tab is live: a slider change (the wasm's FaceShared) sculpts the page's head, zero puts it back, the save panel shows,
// and the menu's own Face tab is open in the picture. Expect moved > 0, backToStart true, faceTextHasJaw and faceTextHasBone true (values are clamped to each control's range), saveShown true.
(async () => {
  const { Menu } = await import('./menu.js'), { View } = await import('./view.js'), wait = ms => new Promise(r => setTimeout(r, ms));
  let m = null, v = null; const f = Menu.prototype.frame; Menu.prototype.frame = function (...a) { m = this; return f.apply(this, a); };
  const s = View.prototype.set; View.prototype.set = function (...a) { v = this; return s.apply(this, a); };
  for (let i = 0; i < 300 && !(m && v && v.parts.has('skin0')); i++) await wait(200);
  const pos = () => { const { gl } = v, b = v.parts.get('skin0').bufs[0], n = gl.getBufferParameter(gl.ARRAY_BUFFER, gl.BUFFER_SIZE); gl.bindBuffer(gl.ARRAY_BUFFER, b); const o = new Float32Array(gl.getBufferParameter(gl.ARRAY_BUFFER, gl.BUFFER_SIZE) / 4); gl.getBufferSubData(gl.ARRAY_BUFFER, 0, o); return o; };
  const same = (a, b) => { let d = 0; for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 1e-6) d++; return d; };
  const r = {}, start = pos(); r.vertices = start.length / 3;
  m.give('face jaw_s 0.5\nface chin_w 0.5\nface nose_w 0.5\nface head_w 0.4\n'); m.x.face_load(); await wait(700);
  const moved = pos(); r.moved = same(start, moved) / 3; r.faceTextHasJaw = /face jaw_s /.test(m.faceText()); r.faceTextHasBone = /face head_w /.test(m.faceText()); r.saveShown = !document.getElementById('out').hidden;
  m.give(''); m.x.face_load(); await wait(700); r.backToStart = same(start, pos()) === 0;
  m.give('face jaw_s 0.5\nface chin_w 0.5\nface nose_w 0.5\nface head_w 0.4\n'); m.x.face_load(); await wait(300);
  // click "Face" on the rail (the menu fills the window: the rail's Face entry sits at about x 70, y 117 of a 1400 x 900 window)
  const q = m.c.width / innerWidth, at = (x, y, down, press) => m.x.pointer(x * q, y * q, down, press, 0);
  at(70, 117, 0, 0); await wait(150); at(70, 117, 1, 1); await wait(100); at(70, 117, 0, 0); await wait(600);
  r.tab = m.x.tab() & 0xffff; r.text = m.faceText(); r.keys = ['jaw_s', 'chin_w', 'nose_w', 'head_w'].map(k => new RegExp('face ' + k + ' ').test(r.text));
  document.title = 'done'; return r;
})()
