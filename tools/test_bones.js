// node tools/shot.mjs http://127.0.0.1:8765/ /tmp/x.png 1400 900 tools/test_bones.js <game folder>
// Each bone slider on its own: how many head (skin0) and eye vertices move, how far, and where. Expect every slider except iris_s, pupil_s and teeth_s to move something.
(async () => {
  const { Menu } = await import('./menu.js'), { View } = await import('./view.js'), wait = ms => new Promise(r => setTimeout(r, ms));
  let m = null, v = null; const f = Menu.prototype.frame; Menu.prototype.frame = function (...a) { m = this; return f.apply(this, a); }; const s = View.prototype.set; View.prototype.set = function (...a) { v = this; return s.apply(this, a); };
  for (let i = 0; i < 300 && !(m && v && v.parts.has('eyes')); i++) await wait(200);
  const pos = k => { const { gl } = v, b = v.parts.get(k).bufs[0]; gl.bindBuffer(gl.ARRAY_BUFFER, b); const o = new Float32Array(gl.getBufferParameter(gl.ARRAY_BUFFER, gl.BUFFER_SIZE) / 4); gl.getBufferSubData(gl.ARRAY_BUFFER, 0, o); return o; };
  const diff = (a, b) => { let n = 0, mx = 0, sx = [0, 0, 0]; for (let i = 0; i < a.length; i += 3) { const d = [b[i] - a[i], b[i + 1] - a[i + 1], b[i + 2] - a[i + 2]], l = Math.hypot(...d); if (l > 1e-6) { n++; mx = Math.max(mx, l); for (let k = 0; k < 3; k++) sx[k] += d[k]; } } return { moved: n, max: +mx.toFixed(4), mean: n ? sx.map(x => +(x / n).toFixed(4)) : null }; };
  const apply = async t => { m.give(t); m.x.face_load(); await wait(500); };
  const head0 = pos('skin0'), eyes0 = pos('eyes'), r = {}, ext = a => { let lo = 1e9, hi = -1e9; for (let i = 0; i < a.length; i += 3) { lo = Math.min(lo, a[i]); hi = Math.max(hi, a[i]); } return +(hi - lo).toFixed(4); };
  r.width0 = ext(head0);
  const top = { head_w: .1, head_h: .1, head_d: .1, ear_s: .3, ear_o: .008, ear_u: .008, ear_lobe: .6, occ: .012, throat: .01, neck_w: .01, eye_s: .12, eye_o: .004, eye_u: .004, eye_f: .004, iris_s: .25, pupil_s: .8, teeth_s: .15 };
  for (const [k, val] of Object.entries(top)) { await apply(`face ${k} ${val}\n`); r[k] = { head: diff(head0, pos('skin0')), eyes: diff(eyes0, pos('eyes')) }; if (k === 'head_w') { r.widthWide = ext(pos('skin0')); r.follow = v.head && v.head.s.map(x => +x.toFixed(3)); } }
  await apply(''); r.backHead = diff(head0, pos('skin0')).moved === 0; r.backEyes = diff(eyes0, pos('eyes')).moved === 0; r.followGone = !v.head;
  document.title = 'done'; return r;
})()
