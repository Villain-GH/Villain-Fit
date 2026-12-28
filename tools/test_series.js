// node tools/shot.mjs http://127.0.0.1:8765/ /tmp/x.png 1400 900 tools/test_series.js <game folder>   (needs docs/_photo.jpg and docs/_photo2.jpg: two pictures of one face; never committed)
// Several pictures at once: the page reads them as angles of one face, fits all of them, depth sliders included. Expect fitted true, angles 2.
(async () => {
  const { Menu } = await import('./menu.js'), { View } = await import('./view.js'), wait = ms => new Promise(r => setTimeout(r, ms)), $ = id => document.getElementById(id);
  let m = null, v = null; const f = Menu.prototype.frame; Menu.prototype.frame = function (...a) { m = this; return f.apply(this, a); }; const s = View.prototype.set; View.prototype.set = function (...a) { v = this; return s.apply(this, a); };
  for (let i = 0; i < 300 && !(m && v && v.parts.has('eyes')); i++) await wait(200);
  $('photo').click(); await wait(300); document.querySelector('#dwho [data-who=jason]').click(); await wait(2200);
  const dt = new DataTransfer(); for (const n of ['_photo.jpg', '_photo2.jpg']) dt.items.add(new File([await (await fetch(n)).blob()], n, { type: 'image/jpeg' }));
  const t0 = performance.now(); $('photofile').files = dt.files; $('photofile').dispatchEvent(new Event('change'));
  for (let i = 0; i < 600 && !$('dsum').textContent; i++) await wait(200);
  const r = { ms: Math.round(performance.now() - t0), dsum: $('dsum').textContent, dsay: $('dsay').textContent, faceText: m.faceText().split('\n').filter(l => l.startsWith('face')).map(l => l.slice(5)).join(', ') };
  r.fitted = /Fitted to 2 angles/.test(r.dsum); document.title = 'done'; return r;
})()
