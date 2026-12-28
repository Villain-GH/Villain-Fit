// node tools/shot.mjs http://127.0.0.1:8765/ /tmp/x.png 1400 900 tools/test_input.js <game folder>   with SHOT_TIMEOUT=300000
// needs docs/_video.webm (a video of a face; never committed). `?camera` in the address: use the camera instead (start the browser with a fake camera, see BRAVE_FLAGS in shot.mjs).
// Expect done true and a result sentence in dsum.
(async () => {
  const { Menu } = await import('./menu.js'), { View } = await import('./view.js'), wait = ms => new Promise(r => setTimeout(r, ms)), $ = id => document.getElementById(id), cam = location.search.includes('camera');
  let m = null, v = null; const f = Menu.prototype.frame; Menu.prototype.frame = function (...a) { m = this; return f.apply(this, a); }; const s = View.prototype.set; View.prototype.set = function (...a) { v = this; return s.apply(this, a); };
  for (let i = 0; i < 300 && !(m && v && v.parts.has('eyes')); i++) await wait(200);
  $('photo').click(); await wait(300); document.querySelector('#dwho [data-who=jason]').click(); await wait(2200);
  const t0 = performance.now(), r = {};
  if (cam) { $('camgo').click(); for (let i = 0; i < 60 && $('cam').hidden; i++) await wait(200); r.cameraOpen = !$('cam').hidden; await wait(2500); r.say = $('camsay').textContent; $('camstop').click(); }
  else { const dt = new DataTransfer(); dt.items.add(new File([await (await fetch('_video.webm')).blob()], '_video.webm', { type: 'video/webm' })); $('videofile').files = dt.files; $('videofile').dispatchEvent(new Event('change')); }
  for (let i = 0; i < 1200 && $('dres').hidden && !/cannot|No face|could not|not a |More than/i.test($('dsay').textContent); i++) await wait(250);
  r.ms = Math.round(performance.now() - t0); r.dsum = $('dsum').textContent; r.dsay = $('dsay').textContent; r.done = !!r.dsum; document.title = 'done'; return r;
})()
