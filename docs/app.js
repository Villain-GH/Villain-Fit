import { FileSource } from './decode.js'; import { View } from './view.js'; import { choose, dropped } from './game.js'; import { Menu } from './menu.js'; import * as figure from './figure.js'; import { put } from './likeness.js';
const $ = id => document.getElementById(id), say = t => $('say').textContent = t; let menu, view, looked, now = ['lucia', []];
// What the figure's picture shows for the menu's tabs (their order on the rail): from this height to that.
const WHOLE = [-1.12, .78], HEAD = [.36, .82], UPPER = [-.12, .78], NEAR = [WHOLE, WHOLE, WHOLE, HEAD, HEAD, HEAD, HEAD, WHOLE, HEAD, UPPER, WHOLE, WHOLE, WHOLE, WHOLE, WHOLE, WHOLE, WHOLE];
const place = () => { const [x, y, w, h] = menu.centre(); const m = $('missing').style; m.left = x + 'px'; m.width = w + 'px'; m.top = y + h - 30 + 'px'; for (const e of [$('view').style, $('start').style]) { e.left = x + 'px'; e.top = y + 'px'; e.width = w + 'px'; e.height = h + 'px'; } };
async function show() { try { const missing = await figure.dress(view, ...now); if (missing) $('missing').textContent = missing.length ? `${missing.length} worn ${missing.length > 1 ? 'pieces are' : 'piece is'} not shown on the figure.` : ''; } catch (e) { $('missing').textContent = 'Your game files could not be read: ' + e.message; } }
const on = { // what the menu tells the page
  worn(who, ids) { now = [who, ids]; if (view) show(); },
  tab(i) { view?.frame(...(NEAR[i] ?? WHOLE)); },
  file(name, text) { if (looked) text = put(text, looked.face, looked.eye); const a = document.createElement('a'), u = URL.createObjectURL(new Blob([text], { type: 'text/plain' })); a.href = u; a.download = name; a.click(); URL.revokeObjectURL(u); },
  pick() { $('file').value = ''; $('file').click(); },
};
const started = (async () => { const first = await figure.tables(); menu = await Menu.open($('menu'), [first.lucia, first.jason], on); await new Promise(requestAnimationFrame); place(); $('start').hidden = false; addEventListener('resize', () => requestAnimationFrame(place)); })().catch(e => { $('start').hidden = false; say('The menu did not start: ' + e.message); });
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
    const { read } = await import('./face.js'), r = await read(f), n = Object.keys(r.face).length;
    looked = r; faceSay(`Face read: ${n} face slider${n === 1 ? '' : 's'}${r.eye ? ' and the eye colour' : ''} are set. In Saved outfits, press Export to put them in the file.`);
  } catch (e) { faceSay(e.message || 'The face could not be read.'); }
};
