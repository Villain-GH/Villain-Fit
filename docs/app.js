import { FileSource } from './decode.js'; import { View } from './view.js'; import { choose, dropped } from './game.js'; import { Menu } from './menu.js'; import * as figure from './figure.js'; import { put, character, fileName, lines } from './likeness.js'; import * as saver from './save.js'; import * as reshape from './reshape.js';
const $ = id => document.getElementById(id), say = t => $('say').textContent = t; let menu, view, editor, looked, now = ['lucia', []];
// What the figure's picture shows for the menu's tabs (their order on the rail): from this height to that.
const WHOLE = [-1.12, .78], HEAD = [.36, .82], UPPER = [-.12, .78], NEAR = [WHOLE, WHOLE, WHOLE, HEAD, HEAD, HEAD, HEAD, WHOLE, HEAD, UPPER, WHOLE, WHOLE, WHOLE, WHOLE, WHOLE, WHOLE, WHOLE];
const place = () => { const [x, y, w, h] = menu.centre(); const m = $('missing').style; m.left = x + 'px'; m.width = w + 'px'; m.top = y + h - 30 + 'px'; for (const e of [$('view').style, $('start').style]) { e.left = x + 'px'; e.top = y + 'px'; e.width = w + 'px'; e.height = h + 'px'; } };
async function show() { try { const missing = await figure.dress(view, ...now); if (missing) $('missing').textContent = missing.length ? `${missing.length} worn ${missing.length > 1 ? 'pieces are' : 'piece is'} not shown on the figure.` : ''; } catch (e) { $('missing').textContent = 'Your game files could not be read: ' + e.message; } }
const on = { // what the menu tells the page
  worn(who, ids) { now = [who, ids]; showWho(who); menu.stock(figure.stockOf(ids)); if (view) show(); },
  colours(c) { figure.setColours(c); if (view && figure.ready()) figure.recolour(view); },
  tab() { view?.frame(...HEAD); },
  face(text) { setFaceNow(text); },
  file(name, text) { download(name, faceNow || looked ? put(text, faceObj(faceNow), eyeNow(), true) : text); },
  pick() { $('file').value = ''; $('file').click(); },
};
const started = (async () => { const first = await figure.tables(); menu = await Menu.open($('menu'), [first.lucia, first.jason], on); await new Promise(requestAnimationFrame); place(); $('start').hidden = false; for (const b of $('who').children) b.disabled = false; addEventListener('resize', () => requestAnimationFrame(place)); })().catch(e => { $('start').hidden = false; say('The menu did not start: ' + e.message); });
export async function begin(source, near) { await started; say('Reading your game files...'); const wrong = await figure.files(source, near); if (wrong) return say(wrong); $('start').hidden = true; view ??= new View($('view')); editor ??= reshape.attach({ view, menu, figure, change: text => setFaceNow(menu.faceLoad(text)) }); $('reshape').disabled = false; await figure.prepareShot(); view.frame(...HEAD); await show(); }
const start = f => f === undefined ? 0 : f ? begin(new FileSource(f.game), f.near) : say('No packs.rpf in there. Choose the folder the game is in.');
$('choose').onclick = async () => { try { start(await choose($('folder'))); } catch { say('Your browser could not open that folder. Drop it here instead.'); } };
$('file').onchange = async () => $('file').files[0] && menu.read(await $('file').files[0].text());
let over = 0; addEventListener('dragenter', () => { over++; document.body.classList.add('drop'); }); addEventListener('dragleave', () => { if (!--over) document.body.classList.remove('drop'); }); addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', async e => { e.preventDefault(); over = 0; document.body.classList.remove('drop'); const d = await dropped(e.dataTransfer); if (d.text !== undefined) { await started; menu.read(d.text); } else if (!figure.ready()) start(d.game ? d : null); });
// A face from a photo: read here, on this PC. The dialog has the whole flow: who it is for, what a good photo is, the photo, and what was found.
const faceSay = t => $('faceSay').textContent = t, dsay = t => $('dsay').textContent = t;
$('photo').onclick = () => $('tips').showModal();
$('tipsx').onclick = () => $('tips').close();
$('duse').onclick = () => $('tips').close();
$('pick').onclick = () => { $('photofile').value = ''; $('photofile').click(); };
$('photofile').onchange = () => { const fs = [...$('photofile').files]; if (fs.length) readPhoto(fs); };
$('vidpick').onclick = () => { $('videofile').value = ''; $('videofile').click(); };
$('videofile').onchange = () => { const f = $('videofile').files[0]; if (f) readPhoto([f]); };
$('tips').addEventListener('dragover', e => { e.preventDefault(); e.stopPropagation(); });
$('tips').addEventListener('drop', e => { e.preventDefault(); e.stopPropagation(); over = 0; document.body.classList.remove('drop'); const fs = [...e.dataTransfer.files], vid = fs.find(f => f.type.startsWith('video/')), imgs = fs.filter(f => f.type.startsWith('image/')); if (vid) readPhoto([vid]); else if (imgs.length) readPhoto(imgs); else dsay('That is not a picture or a video. Drop a photo of a face.'); });
// How far to go with the fit: it chases landmark distance, which is not the same as looking like someone, so only part of it is used until the person says more.
let lastFit = null;
/** Which proportions of the photo the head now has, and which it could not reach (a slider ran out of range, or two sliders pull on the same measure). */
const matchSay = f => { const off = f.rows.filter(r => Math.abs(r.after - r.photo) > .02); return `${f.rows.length - off.length} of ${f.rows.length} proportions match the photo to within 2% of the face's width` + (off.length ? `; not reached: ${off.map(r => `${r.name} (photo ${r.photo}, head ${r.after})`).join(', ')}.` : '.'); };
const strengthened = () => { const k = $('dstr').value / 100; return lastFit.fitted ? lastFit.scale(lastFit.fitted, k) : Object.fromEntries(Object.entries(lastFit.rough).map(([n, v]) => [n, +(v * k).toFixed(5)])); };
$('dstr').oninput = () => { $('dstrv').textContent = $('dstr').value + '%'; };
// The sliders and the warp handles at the chosen strength, as the face text the menu takes.
const faceTextAt = () => { const k = $('dstr').value / 100, w = lastFit.warp ? new Map([...lastFit.warp].map(([v, d]) => [v, d.map(x => x * k)])) : new Map(); return lines(strengthened(), null).join('\n') + '\n' + reshape.lines(w); };
$('dstr').onchange = () => { if (lastFit) setFaceNow(menu.faceLoad(faceTextAt())); };
async function readPhoto(f) {
  dsay('Reading the face...'); faceSay('Reading the face...'); $('dres').hidden = true; $('duse').hidden = true;
  try {
    const { scaled: scaledFit } = await import('./fit.js'), { readAny } = await import('./face.js'), r = await readAny(f, dsay), name = who() === 'jason' ? 'Jason' : 'Lucia';
    // With the game folder open the sliders are fitted to the photo by comparing landmarks on the photo and on the render; without it, a rougher guess from the proportions.
    let fitted = null; if (figure.ready() && r.pts) { dsay('Fitting the face...'); try { fitted = await (await import('./fit.js')).fit(r, (b, t) => menu.deform(b, t), dsay); } catch (e) { fitted = null; } }
    lastFit = { fitted, rough: r.all, scale: scaledFit }; const sliders = strengthened(), n = Object.keys(sliders).length;
    // then the free-form part: handles for what the sliders cannot reach (outline, lips, brows), fitted on the head those sliders make
    let warped = null; if (fitted && figure.ready() && r.pts && $('dwarp').checked) { dsay('Reshaping the face...'); try { warped = await (await import('./fit.js')).warpFit(r, (b, t) => menu.deform(b, t), lines(sliders, null).join('\n'), dsay); } catch (e) { warped = null; } }
    lastFit.warp = warped?.warp ?? null;
    looked = r; setFaceNow(menu.faceLoad(faceTextAt())); menu.eyeSet(r.eye);
    // The skin tone and the hair colour follow the photo too, unless that is switched off (lighting can fool them).
    const css = c => `rgb(${c.join()})`, hexOf = h => [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); let skinSay = '', hairSay = '';
    if ($('dmatch').checked && r.skin) { const k = figure.matchSkin(r.skin, who()); menu.skinSet(k.tone, k.warmth, k.head, k.upper, k.lower); skinSay = `Skin tone ${k.tone}, warmth ${k.warmth}`; $('dskin').style.background = css(r.skin); }
    if ($('dmatch').checked && r.hair) { menu.hairSet(r.hair); hairSay = 'Hair colour'; $('dhair').style.background = css(hexOf(r.hair)); }
    $('dskinp').hidden = !skinSay; $('dskint').textContent = skinSay; $('dhairp').hidden = !hairSay; $('dhairt').textContent = hairSay; $('skinf').hidden = !skinSay;
    const seen = figure.ready(); if (seen) { await show(); view.yaw = 0; view.pitch = .02; view.frame(...HEAD); }
    $('dface').getContext('2d').drawImage(r.preview, 0, 0, 120, 150);
    $('dsum').textContent = `${n} face slider${n === 1 ? '' : 's'} set for ${name}.` + (fitted ? `${warped ? ` Reshaped with ${warped.n} handles (experimental): the jaw, nose, lips and chin points of the head were ${warped.before}% of the face width from the photo's, now ${warped.after}%.` : ''} ${fitted.depth ? `Used the front and ${fitted.frames - 1} turned picture${fitted.frames > 2 ? 's' : ''}, so the nose and chin projection are matched too. ` : ''}${matchSay(fitted)}` : ' A rough guess from the proportions: choose your game folder for a fit.');
    $('deye').hidden = $('deyet').hidden = !r.eye; if (r.eye) { $('deye').style.background = '#' + r.eye; $('deyet').textContent = 'Eye colour'; }
    $('dres').hidden = false; $('duse').hidden = false; $('pick').textContent = 'Choose another photo'; $('cam').hidden = true; $('drop').hidden = false; $('duse').scrollIntoView({ block: 'nearest' });
    const gameOnly = Object.keys(sliders).filter(k => ['iris_s', 'pupil_s', 'teeth_s'].includes(k)); dsay((seen ? (figure.faceNote || (gameOnly.length ? `The head on the page shows every slider except ${gameOnly.join(', ')}, which ${gameOnly.length === 1 ? 'shows' : 'show'} in the game only.` : 'The head on the page shows every slider.')) : 'Choose your game folder to see the head.') + ' Adjust them in the Face and Eyes tabs, then save.');
    faceSay(`Face from your photo for ${name}: ${n} face slider${n === 1 ? '' : 's'}${r.eye ? ' and the eye colour' : ''}. Adjust them in the Face tab, then save.` + (saver.canSave() ? '' : ' This browser cannot save into a folder from a page' + (isSecureContext ? '' : ' (it needs https)') + ', so the file downloads.'));
  } catch (e) { $('cam').hidden = true; $('drop').hidden = false; dsay(e.message || 'The face could not be read.'); faceSay(e.message || 'The face could not be read.'); }
}
// The camera: a few seconds of looking at the lens and turning the head a little each way. Frames are kept one per angle, and the same reading as for photos follows.
let camStop = null;
$('tips').addEventListener('close', () => camStop?.());
$('camgo').onclick = async () => {
  if (!navigator.mediaDevices?.getUserMedia) return dsay('This browser cannot use a camera from a page (it needs https).');
  let stream; try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }); } catch { return dsay('The camera could not be opened. Allow it for this site, or choose a photo or a video instead.'); }
  const face = await import('./face.js'), v = $('camv'), got = new Map(), seen = { a: false, b: false, up: false, down: false }; let base = null, tick = 0, done = false, busy = false;
  v.srcObject = stream; await v.play(); $('cam').hidden = false; $('drop').hidden = true; $('dres').hidden = true; $('duse').hidden = true; dsay('');
  const grab = () => { const k = Math.min(1, 800 / Math.max(v.videoWidth, v.videoHeight)), c = document.createElement('canvas'); c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k); c.getContext('2d', { willReadFrequently: true }).drawImage(v, 0, 0, c.width, c.height); return c; };
  const finish = async go => {
    if (done) return; done = true; clearInterval(tick); stream.getTracks().forEach(t => t.stop()); v.srcObject = null; camStop = null;
    if (go && got.size) readPhoto([...got.values()]); else { $('cam').hidden = true; $('drop').hidden = false; dsay(go ? 'No face was seen. Try again with the face in the middle of the picture.' : ''); }
  };
  camStop = () => finish(false); $('camstop').onclick = () => finish(true); $('camx').onclick = () => finish(false);
  const t0 = performance.now(), deg = r => r * 180 / Math.PI;
  tick = setInterval(async () => {
    if (done || busy || v.readyState < 2) return; busy = true; const c = grab(), L = await face.landmarksOf(c), p = face.pose; busy = false; if (done) return;
    if (L && p && face.seen === 1) {
      base ??= p; const dy = deg(p.yaw - base.yaw), dp = deg(p.pitch - base.pitch), key = `${Math.round(dy / 9)}|${Math.round(dp / 7)}`; if (!got.has(key) && got.size < 30) got.set(key, c);
      if (dy < -12) seen.a = true; if (dy > 12) seen.b = true; if (dp < -7) seen.up = true; if (dp > 7) seen.down = true;
    }
    const tick2 = t => t ? '✓' : '·';
    $('camsay').textContent = !L ? 'Put your face in the middle of the picture.' : !(seen.a || seen.b) ? 'Look at the camera, then turn your head slowly to one side.' : `Keep turning slowly: one side ${tick2(seen.a)}  the other side ${tick2(seen.b)}  chin up ${tick2(seen.up)}  chin down ${tick2(seen.down)}. Press Done when you have had enough.`;
    if ((seen.a && seen.b && seen.up && seen.down) || performance.now() - t0 > 16000) finish(true);
  }, 160);
};
// Lucia or Jason: the menu owns the choice (the file says who it is for); these buttons ask it to switch.
const who = () => document.querySelector('#who [aria-pressed=true]').dataset.who;
function showWho(w) { for (const g of [$('who'), $('dwho')]) for (const b of g.children) b.setAttribute('aria-pressed', String(b.dataset.who === w)); }
for (const g of [$('who'), $('dwho')]) for (const b of g.children) b.onclick = () => { showWho(b.dataset.who); menu?.x.lead(b.dataset.who === 'jason' ? 2 : 1); };
// The sliders of the Face tab are the one truth: the head, the saved file and the menu's own Export all read them.
let faceNow = '';
const faceObj = text => Object.fromEntries(text.split('\n').map(l => l.trim().split(/\s+/)).filter(w => w[0] === 'face' && w.length === 3).map(w => [w[1], +w[2]]));
const setFaceNow = text => { faceNow = text; figure.setFace(Object.keys(faceObj(text)).length || reshape.has(text) ? text : '', (blob, t) => menu.deform(blob, t)); $('warpf').hidden = !reshape.has(text); if (view && figure.ready()) figure.reface(view); $('out').hidden = false; };
// The character file: face and eye colour only, for the one chosen above.
const eyeNow = () => { const e = menu?.colours()?.eye; return e ? e.map(x => x.toString(16).padStart(2, '0')).join('') : null; };
const made = () => character($('cname').value, who(), faceObj(faceNow), eyeNow()), named = () => $('cname').value.trim() || 'My face';
$('save').hidden = !saver.canSave();
function download(name, text) { const a = document.createElement('a'), u = URL.createObjectURL(new Blob([text], { type: 'text/plain' })); a.href = u; a.download = name; a.click(); URL.revokeObjectURL(u); }
const folderKnown = async () => { $('forget').hidden = !(saver.canSave() && await saver.hasFolder()); };
folderKnown();
$('save').onclick = async () => {
  try { const path = await saver.toGame(named(), made()), shape = reshape.has(faceNow) ? await saver.toData(`villain-wear-face-${MODELS[who()]}.txt`, menu.faceText()) : ''; faceSay(`Saved to ${path}. In the game: Saved outfits, then Import.` + (shape ? ` The reshaped face went to ${shape}: the game reads it when the character loads (an older one there is kept as "previous").` : '')); }
  catch (e) { faceSay(e.name === 'AbortError' ? 'No folder picked. Nothing was saved.' : 'It could not be saved there: ' + e.message); }
  folderKnown();
};
const MODELS = { lucia: '6b13b6b43f959856', jason: 'fbf1dae41545b75d' };
$('skinf').onclick = () => { download(`villain-wear-skin-${MODELS[who()]}.txt`, menu.skinText()); faceSay('Downloaded the skin tone file. Put it in Villain Wear\'s data folder (not in villain-wear-characters), replacing the one for this character if there is one.'); };
$('warpf').onclick = () => { download(`villain-wear-face-${MODELS[who()]}.txt`, menu.faceText()); faceSay('Downloaded the face shape file. Put it in Villain Wear\'s data folder (not in villain-wear-characters), replacing the one for this character if there is one. Keep the old one first if you made that face in the game.'); };
$('reshape').onclick = () => { const on = $('reshape').getAttribute('aria-pressed') !== 'true'; $('reshape').setAttribute('aria-pressed', String(on)); editor?.set(on); $('mirrorl').hidden = $('clearwarp').hidden = !on; if (on) { view?.frame(...HEAD); faceSay('Press on the face and drag: the face follows. Press beside the face to turn the head. Double-click a gold dot to take it away.'); } };
$('mirror').onchange = () => editor?.mirror($('mirror').checked);
$('clearwarp').onclick = () => editor?.clear();
$('forget').onclick = async () => { await saver.forget(); folderKnown(); faceSay('Folder forgotten. The next save asks for it again.'); };
$('dl').onclick = () => { download(fileName(named()), made()); faceSay('Downloaded. Put the file in villain-wear-characters (in Villain Wear\'s data folder), then Import in the game.'); };
