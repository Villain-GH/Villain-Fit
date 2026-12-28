import { FileSource } from './decode.js'; import { View } from './view.js'; import { choose, dropped } from './game.js'; import { Menu } from './menu.js'; import * as figure from './figure.js'; import { put, character, fileName, lines } from './likeness.js'; import * as saver from './save.js';
const $ = id => document.getElementById(id), say = t => $('say').textContent = t; let menu, view, looked, now = ['lucia', []];
// What the figure's picture shows for the menu's tabs (their order on the rail): from this height to that.
const WHOLE = [-1.12, .78], HEAD = [.36, .82], UPPER = [-.12, .78], NEAR = [WHOLE, WHOLE, WHOLE, HEAD, HEAD, HEAD, HEAD, WHOLE, HEAD, UPPER, WHOLE, WHOLE, WHOLE, WHOLE, WHOLE, WHOLE, WHOLE];
const place = () => { const [x, y, w, h] = menu.centre(); const m = $('missing').style; m.left = x + 'px'; m.width = w + 'px'; m.top = y + h - 30 + 'px'; for (const e of [$('view').style, $('start').style]) { e.left = x + 'px'; e.top = y + 'px'; e.width = w + 'px'; e.height = h + 'px'; } };
async function show() { try { const missing = await figure.dress(view, ...now); if (missing) $('missing').textContent = missing.length ? `${missing.length} worn ${missing.length > 1 ? 'pieces are' : 'piece is'} not shown on the figure.` : ''; } catch (e) { $('missing').textContent = 'Your game files could not be read: ' + e.message; } }
const on = { // what the menu tells the page
  worn(who, ids) { now = [who, ids]; showWho(who); menu.stock(figure.stockOf(ids)); if (view) show(); },
  colours(c) { figure.setColours(c); if (view && figure.ready()) figure.recolour(view); },
  tab(i) { view?.frame(...(NEAR[i] ?? WHOLE)); },
  face(text) { setFaceNow(text); },
  file(name, text) { download(name, faceNow || looked ? put(text, faceObj(faceNow), looked?.eye, true) : text); },
  pick() { $('file').value = ''; $('file').click(); },
};
const started = (async () => { const first = await figure.tables(); menu = await Menu.open($('menu'), [first.lucia, first.jason], on); await new Promise(requestAnimationFrame); place(); $('start').hidden = false; for (const b of $('who').children) b.disabled = false; addEventListener('resize', () => requestAnimationFrame(place)); })().catch(e => { $('start').hidden = false; say('The menu did not start: ' + e.message); });
export async function begin(source, near) { await started; say('Reading your game files...'); const wrong = await figure.files(source, near); if (wrong) return say(wrong); $('start').hidden = true; view ??= new View($('view')); view.frame(...(NEAR[menu.x.tab()] ?? WHOLE)); await show(); }
const start = f => f === undefined ? 0 : f ? begin(new FileSource(f.game), f.near) : say('No packs.rpf in there. Choose the folder the game is in.');
$('choose').onclick = async () => { try { start(await choose($('folder'))); } catch { say('Your browser could not open that folder. Drop it here instead.'); } };
$('file').onchange = async () => $('file').files[0] && menu.read(await $('file').files[0].text());
let over = 0; addEventListener('dragenter', () => { over++; document.body.classList.add('drop'); }); addEventListener('dragleave', () => { if (!--over) document.body.classList.remove('drop'); }); addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', async e => { e.preventDefault(); over = 0; document.body.classList.remove('drop'); const d = await dropped(e.dataTransfer); if (d.text !== undefined) { await started; menu.read(d.text); } else if (!figure.ready()) start(d.game ? d : null); });
// A face from a photo: read here, on this PC. The next Export of a character carries its sliders and eye colour.
const faceSay = t => $('faceSay').textContent = t;
$('photo').onclick = () => $('tips').showModal();
$('tipsx').onclick = () => $('tips').close();
$('pick').onclick = () => { $('tips').close(); $('photofile').value = ''; $('photofile').click(); };
$('photofile').onchange = async () => {
  const f = $('photofile').files[0]; if (!f) return; faceSay('Reading the face...');
  try {
    const { read } = await import('./face.js'), r = await read(f), n = Object.keys(r.all).length;
    looked = r; setFaceNow(menu.faceLoad(lines(r.all, null).join('\n')));
    const seen = figure.ready(); if (seen) { await show(); view.yaw = 0; view.pitch = .02; view.frame(...HEAD); }
    faceSay(`Face read for ${who() === 'jason' ? 'Jason' : 'Lucia'}: ${n} face slider${n === 1 ? '' : 's'}${r.eye ? ' and the eye colour' : ''}. ` + (seen ? (figure.faceNote || 'The head shows them.') : 'Choose your game folder to see the head.') + (r.held.length ? ` The head here shows the jaw, chin, cheek, nose, lip and mouth sliders. ${r.held.join(', ')} are set too and show in the game.` : '') + ' Adjust them in the Face tab, then save.' + (saver.canSave() ? '' : ' This browser cannot save into a folder from a page' + (isSecureContext ? '' : ' (it needs https)') + ', so the file downloads.'));
  } catch (e) { faceSay(e.message || 'The face could not be read.'); }
};
// Lucia or Jason: the menu owns the choice (the file says who it is for); these buttons ask it to switch.
const who = () => document.querySelector('#who [aria-pressed=true]').dataset.who;
function showWho(w) { for (const b of $('who').children) b.setAttribute('aria-pressed', String(b.dataset.who === w)); }
for (const b of $('who').children) b.onclick = () => { showWho(b.dataset.who); menu?.x.lead(b.dataset.who === 'jason' ? 2 : 1); };
// The sliders of the Face tab are the one truth: the head, the saved file and the menu's own Export all read them.
let faceNow = '';
const faceObj = text => Object.fromEntries(text.split('\n').map(l => l.trim().split(/\s+/)).filter(w => w[0] === 'face' && w.length === 3).map(w => [w[1], +w[2]]));
const setFaceNow = text => { faceNow = text; figure.setFace(Object.keys(faceObj(text)).length ? text : '', (blob, t) => menu.deform(blob, t)); if (view && figure.ready()) figure.reface(view); $('out').hidden = false; };
// The character file: face and eye colour only, for the one chosen above.
const made = () => character($('cname').value, who(), faceObj(faceNow), looked?.eye), named = () => $('cname').value.trim() || 'My face';
$('save').hidden = !saver.canSave();
function download(name, text) { const a = document.createElement('a'), u = URL.createObjectURL(new Blob([text], { type: 'text/plain' })); a.href = u; a.download = name; a.click(); URL.revokeObjectURL(u); }
const folderKnown = async () => { $('forget').hidden = !(saver.canSave() && await saver.hasFolder()); };
folderKnown();
$('save').onclick = async () => {
  try { faceSay(`Saved to ${await saver.toGame(named(), made())}. In the game: Saved outfits, then Import.`); }
  catch (e) { faceSay(e.name === 'AbortError' ? 'No folder picked. Nothing was saved.' : 'It could not be saved there: ' + e.message); }
  folderKnown();
};
$('forget').onclick = async () => { await saver.forget(); folderKnown(); faceSay('Folder forgotten. The next save asks for it again.'); };
$('dl').onclick = () => { download(fileName(named()), made()); faceSay('Downloaded. Put the file in villain-wear-characters (in Villain Wear\'s data folder), then Import in the game.'); };
