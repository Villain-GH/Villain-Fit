// node tools/shot.mjs http://127.0.0.1:8765/ /tmp/x.png 1400 900 tools/test_photo.js <game folder>   (needs docs/_photo.jpg, a face; never committed)
// The whole import: open the dialog, choose Jason, give the photo to the real file input, and read what the page made of it.
(async () => {
  const { Menu } = await import('./menu.js'), { View } = await import('./view.js'), wait = ms => new Promise(r => setTimeout(r, ms)), $ = id => document.getElementById(id);
  let m = null, v = null; const f = Menu.prototype.frame; Menu.prototype.frame = function (...a) { m = this; return f.apply(this, a); }; const s = View.prototype.set; View.prototype.set = function (...a) { v = this; return s.apply(this, a); };
  for (let i = 0; i < 300 && !(m && v && v.parts.has('eyes')); i++) await wait(200);
  $('photo').click(); await wait(300); document.querySelector('#dwho [data-who=jason]').click(); await wait(600);
  const file = new File([await (await fetch('_photo.jpg')).blob()], 'p.jpg', { type: 'image/jpeg' }), dt = new DataTransfer(); dt.items.add(file); $('photofile').files = dt.files; $('photofile').dispatchEvent(new Event('change'));
  for (let i = 0; i < 150 && !$('dsum').textContent && !/face|picture|small|turned|More/i.test($('dsay').textContent.replace('Reading the face...', '')); i++) await wait(200);
  await wait(1500); $('duse').scrollIntoView({ block: 'nearest' }); await wait(300);
  const pressed = [...document.querySelectorAll('#who [aria-pressed=true]')].map(b => b.dataset.who), co = m.colours();
  const r = { pressed, dsay: $('dsay').textContent, dsum: $('dsum').textContent, eye: co.eye, faceText: m.faceText().split('\n').filter(l => l.startsWith('face')).map(l => l.slice(5)).join(', '), resultShown: !$('dres').hidden, useShown: !$('duse').hidden, saveShown: !$('out').hidden, dialogOpen: $('tips').open };
  document.title = 'done'; return r;
})()
