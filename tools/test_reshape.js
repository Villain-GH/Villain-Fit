// node tools/shot.mjs http://127.0.0.1:8765/ /tmp/x.png 1400 900 tools/test_reshape.js <game folder>
// The reshape editor: press on the face and drag, and a warp handle appears; the head moves; a mirrored twin follows on the other side; the whole drag is one
// step of Undo; a double press takes the handle away. Pointer events are made by hand on the figure's canvas.
(async () => {
  const { Menu } = await import('./menu.js'), { View } = await import('./view.js'), figure = await import('./figure.js'), wait = ms => new Promise(r => setTimeout(r, ms));
  let m = null, v = null; const f = Menu.prototype.frame; Menu.prototype.frame = function (...a) { m = this; return f.apply(this, a); }; const s = View.prototype.set; View.prototype.set = function (...a) { v = this; return s.apply(this, a); };
  for (let i = 0; i < 300 && !(m && v && v.parts.has('eyes')); i++) await wait(200);
  await wait(800);
  const r = {}, canvas = v.canvas, q = m.c.width / innerWidth, click = async (x, y) => { const at = (d, p) => m.x.pointer(x * q, y * q, d, p, 0); at(0, 0); await wait(150); at(1, 1); await wait(100); at(0, 0); await wait(700); };
  const ev = (type, x, y) => new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 7, button: 0, buttons: type === 'pointerup' ? 0 : 1 });
  const rect = () => canvas.getBoundingClientRect(), screen = p => { const [x, y, t] = v.project(p), b = rect(); return [b.left + x, b.top + y, t]; };
  const warp = () => m.faceText().split('\n').filter(l => l.startsWith('warp ')).map(l => l.split(' ')), head = () => figure.headNow();
  document.getElementById('reshape').click(); await wait(300);
  r.modeOn = document.getElementById('reshape').getAttribute('aria-pressed') === 'true' && !document.getElementById('mirrorl').hidden;
  r.noneAtStart = warp().length === 0;

  // 1. the nose tip (on the middle line): drag up 30 px
  let h = head(), tip = 0; for (let i = 0; i < h.pos.length / 3; i++) if (h.pos[3 * i + 1] < h.pos[3 * tip + 1]) tip = i;
  const own0 = [...h.pos.slice(3 * tip, 3 * tip + 3)], [x0, y0, t0] = screen(own0), mpp = v.mpp(t0);
  canvas.dispatchEvent(ev('pointermove', x0, y0)); await wait(100);
  canvas.dispatchEvent(ev('pointerdown', x0, y0)); for (let k = 1; k <= 6; k++) { canvas.dispatchEvent(ev('pointermove', x0, y0 - 5 * k)); await wait(60); } canvas.dispatchEvent(ev('pointerup', x0, y0 - 30)); await wait(500);
  let w = warp(); r.oneHandle = w.length === 1; r.handleLine = w[0]?.join(' ');
  const moved = [...head().pos.slice(3 * +w[0][1], 3 * +w[0][1] + 3)], handleOwn = [...h.pos.slice(3 * +w[0][1], 3 * +w[0][1] + 3)];
  r.noseVertexNearTip = Math.hypot(...own0.map((x, a) => x - handleOwn[a])) < .012;
  const dz = moved[2] - handleOwn[2]; r.upMm = +(dz * 1000).toFixed(1); r.expectedUpMm = +(30 * mpp * 1000).toFixed(1);
  r.movedUp = dz > 0 && Math.abs(dz - 30 * mpp) < 30 * mpp * .6;
  r.middleLineNoSideMove = Math.abs(+w[0][2]) < .01;

  // 2. the whole drag is one step of Undo
  await click(1174, 25); r.undoGone = warp().length === 0; await click(1253, 25); r.redoBack = warp().length === 1;

  // 3. a cheek vertex, mirrored: drag outward 20 px
  h = head(); let ch = -1, bd = 1e9; for (let i = 0; i < h.pos.length / 3; i++) { const d = Math.hypot(h.pos[3 * i] - .045, h.pos[3 * i + 1] - (own0[1] + .05), h.pos[3 * i + 2] - (own0[2] - .03)); if (d < bd) { bd = d; ch = i; } }
  const cp = [...h.pos.slice(3 * ch, 3 * ch + 3)], [x1, y1] = screen(cp);
  canvas.dispatchEvent(ev('pointermove', x1, y1)); await wait(100);
  canvas.dispatchEvent(ev('pointerdown', x1, y1)); for (let k = 1; k <= 4; k++) { canvas.dispatchEvent(ev('pointermove', x1 + 5 * k, y1)); await wait(60); } canvas.dispatchEvent(ev('pointerup', x1 + 20, y1)); await wait(500);
  w = warp(); r.threeHandles = w.length === 3;   // the nose tip, the cheek and its twin
  const side = w.filter(l => +l[1] !== +warp()[0][1]).map(l => ({ v: +l[1], dx: +l[2] }));
  r.twinsOpposite = side.length === 2 && Math.sign(side[0].dx) === -Math.sign(side[1].dx) && Math.abs(Math.abs(side[0].dx) - Math.abs(side[1].dx)) < .05;
  r.sideLine = side.map(s => `${s.v}:${s.dx}`).join(' ');
  const here = head(); let xs = side.map(s => here.pos[3 * s.v]); r.facesOutward = xs.length === 2 && xs[0] * xs[1] < 0;

  // 4. a double press on the cheek takes it and its twin away
  const [x2, y2] = screen([...head().pos.slice(3 * side[0].v, 3 * side[0].v + 3)]);
  canvas.dispatchEvent(ev('pointermove', x2, y2)); await wait(100); canvas.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, clientX: x2, clientY: y2 })); await wait(500);
  r.doubleRemoves = warp().length === 1;

  // 5. the warp reaches the saved file text and the face shape button
  r.fileHasWarp = /^warp \d+ /m.test(m.faceText()); r.warpButton = !document.getElementById('warpf').hidden;
  document.getElementById('clearwarp').click(); await wait(500); r.clearEmpties = warp().length === 0 && document.getElementById('warpf').hidden;

  // 6. beside the face still turns the head
  const yaw = v.yaw; canvas.dispatchEvent(ev('pointerdown', rect().left + 4, rect().top + 4)); canvas.dispatchEvent(ev('pointermove', rect().left + 44, rect().top + 4)); canvas.dispatchEvent(ev('pointerup', rect().left + 44, rect().top + 4)); await wait(200);
  r.orbitStillWorks = v.yaw !== yaw;
  document.title = 'done'; return r;
})()
