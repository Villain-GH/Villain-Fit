import { FileSource, loadModel, loadHair } from './decode.js'; import { View } from './view.js'; import { choose, dropped } from './game.js'; import { write, read } from './character.js'; import { colour, css } from './colour.js';
const $ = id => document.getElementById(id), D = fetch('data/models.json').then(r => r.json()).then(prepare);
const say = t => $('say').textContent = t; let noteOff; const note = t => { $('note').textContent = t; clearTimeout(noteOff); noteOff = setTimeout(() => $('note').textContent = '', 3500); };
// Category -> tab and place on the body. A dress takes the places of a top and a bottom.
const TABS = { Hair: ['Hairstyles'], Tops: ['T-Shirts & Tops', 'Shirts', 'Sweatshirts', 'Hoodies'], Jackets: ['Jackets & Coats', 'Vests & Gilets'], Bottoms: ['Pants', 'Shorts', 'Skirts'], Dresses: ['Dresses & Jumpsuits', 'Coveralls & Unitards', 'Outfits & Uniforms'], Swimwear: ['Bodysuits & Swimsuits'], Underwear: ['Underwear', 'Bras & Bikini Tops', 'Bikini Bottoms & Leggings'], Shoes: ['Shoes'], Hats: ['Hats & Caps', 'Helmets'], Glasses: ['Glasses'], Masks: ['Masks'], Jewelry: ['Watches', 'Bracelets', 'Necklaces & Chains', 'Piercings & Earrings', 'Rings'], Gloves: ['Gloves'], Bags: ['Bags'] };
const PLACE = { Hair: 'hair', Tops: 'top', Jackets: 'jacket', Bottoms: 'bottom', Dresses: 'dress', Swimwear: 'suit', Shoes: 'shoes', Hats: 'hat', Glasses: 'glasses', Masks: 'mask', Gloves: 'gloves', Bags: 'bag' };
const BACK = { skin: .016, bra: .011, briefs: .011, suit: .009, bottom: .005, top: .006, shoes: .003, hair: .004, gloves: .003 }, GONE = { dress: ['top', 'bottom', 'jacket'], top: ['dress'], bottom: ['dress'], hat: ['mask'], mask: ['hat'] };
const BODY = { lucia: { skin: [.56, .29, .175], parts: ['player_story000_00_head_fr1_lat_000_m', 'hand_fr1_000_full'], eyes: 'player_story000_00_head_fr1_lat_000_m_eyes', legs: 'feet_fr1_000_shortshigh_a02', bare: 'feet_fr1_000_full' }, jason: { skin: [.62, .36, .24], parts: ['player_story000_01_head_mr1_cau_000_m', 'hand_mr1_000_nude_cull'], eyes: 'player_story000_01_head_mr1_cau_000_m_eyes', legs: 'feet_mr1_000_shortsmid_a02', bare: 'feet_mr1_000_nude_cull' } };
const FIRST = { lucia: [/^hair.*ponytail/, /^tshirtcrewneck_fr1_033/, /^pantsjeans_fr1_/, /^shoessneakers_fr1_050/], jason: [/^hair.*short/, /^tshirtcrewneck_mr1/, /^pantsjeans_mr1_/, /^shoessneakers_mr1_/] }, MAYBE = { bra: /^brabikini_fr1/, briefs: { lucia: /^(briefs|panties|underwear|bikini)[a-z]*_fr1/, jason: /^(boxer|briefs|underwear)[a-z]*_mr1/ } };
let data, src, view, who = 'lucia', worn = new Map(), tab = 'Tops', open = null, turn = 0; const cache = new Map();

function prepare(d) {
  const tabOf = Object.fromEntries(Object.entries(TABS).flatMap(([t, cs]) => cs.map(c => [c, t]))), n = {}, groups = new Map(), byId = new Map();
  for (const [id, g, cat, name, variant, m] of d.items) {
    const t = tabOf[cat]; if (!t) continue; const model = d.models[m][0]; if (t === 'Hair' && !d.hair[model]) continue; const sex = /_mr\d_/.test(model) ? 'jason' : /_fr\d_/.test(model) ? 'lucia' : g === 'M' ? 'jason' : 'lucia';
    const place = t === 'Underwear' ? (/(^|_)bra/.test(model) ? 'bra' : 'briefs') : t === 'Jewelry' ? cat : PLACE[t], clean = name.replace(/~[^~]*~/g, '').trim(), key = sex + cat + (clean || model);
    let gr = groups.get(key); if (!gr) groups.set(key, gr = { name: clean || `${cat.replace(/ & .*/, '').replace(/s$/, '')} ${n[sex + cat] = (n[sex + cat] ?? 0) + 1}`, tab: t, sex, place, items: [] });
    const it = { id, name: gr.name, variant, m, model, gr }; gr.items.push(it); byId.set(id, it);
  }
  return { ...d, groups: [...groups.values()], byId, at: new Map(d.models.map((m, i) => [m[0], i])) };
}
function mesh(i) { // (a model is kept while the page is open; the oldest go)
  let p = cache.get(i); if (p) cache.delete(i); else { const h = data.hair[data.models[i][0]]; p = h ? loadHair(src, h) : loadModel(src, data.models[i]); p.catch(() => cache.delete(i)); } cache.set(i, p); if (cache.size > 160) cache.delete(cache.keys().next().value); return p;
}
const pick = (sex, places, re) => { for (const g of data.groups) if (g.sex === sex && places.includes(g.place)) { const it = g.items.find(i => re.test(i.model)); if (it) return it; } return data.groups.find(g => g.sex === sex && places.includes(g.place))?.items[0]; };
// Never without clothes: what is missing gets plain underwear.
function covered() { const w = new Map(worn), has = (...p) => p.some(x => w.has(x)); if (who === 'lucia' && !has('top', 'dress', 'suit', 'bra')) w.set('bra', pick(who, ['bra'], MAYBE.bra)); if (!has('bottom', 'dress', 'suit', 'briefs')) w.set('briefs', pick(who, ['briefs'], MAYBE.briefs[who])); return w; }

async function dress() {
  const mine = ++turn, w = covered(), b = BODY[who], get = n => mesh(data.at.get(n)), skin = [...b.parts, w.has('shoes') ? b.legs : b.bare];
  const got = await Promise.all([Promise.all(skin.map(get)), get(b.eyes), Promise.all([...w].map(async ([p, it]) => [p, it, await mesh(it.m).catch(() => null)]))]).catch(e => { note('Could not read your game files: ' + e.message); return null; });
  if (!got || mine !== turn) return; const [bodies, eyes, clothes] = got, bad = clothes.find(c => !c[2]);
  if (bad) { note(`${bad[1].name} could not be read.`); if (worn.get(bad[0]) === bad[1]) { worn.delete(bad[0]); return dress(); } return; }
  view.clear(); bodies.forEach((m, i) => view.set('skin' + i, m, b.skin, { gloss: .05, back: i ? BACK.skin : 0 }));
  const [l, h] = eyes.box; view.set('eyes', eyes, [.8, .8, .8], { gloss: .5, ball: [h[0] - (h[2] - l[2]) / 2, (l[1] + h[1]) / 2, (l[2] + h[2]) / 2, 1] });
  for (const [p, it, m] of clothes) view.set(p, m, colour(it, p), { back: BACK[p] ?? 0, gloss: /leather|latex|glasses|shades/i.test(it.name + it.variant + it.model) ? .35 : .04 });
  showWorn();
}
function wear(it) { const p = it.gr.place; if (worn.get(p) === it) worn.delete(p); else { for (const g of GONE[p] ?? []) worn.delete(g); worn.set(p, it); } dress(); marks(); }
function showWorn() { $('worn').replaceChildren(...[...worn].map(([p, it]) => { const b = document.createElement('button'); b.textContent = it.name; b.title = 'Take off'; b.onclick = () => { worn.delete(p); dress(); marks(); }; return b; })); }

// Pictures of the pieces are drawn here, from the player's files, when they come into sight.
let small, busy = Promise.resolve(); const seen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { seen.unobserve(e.target); const c = e.target; busy = busy.then(() => c.isConnected && picture(c)).catch(() => {}); } }), { root: $('list'), rootMargin: '200px' });
async function picture(c) {
  const it = c.piece, m = await mesh(it.m); if (!small) { const s = document.createElement('canvas'); s.width = s.height = 220; small = new View(s, true); }
  small.clear(); small.set('x', m, colour(it, it.gr.place)); const [l, h] = m.box; small.at = l.map((v, i) => (v + h[i]) / 2); small.dist = Math.max(.12, Math.hypot(h[0] - l[0], h[1] - l[1], h[2] - l[2]) * 1.75); small.yaw = it.gr.tab === 'Shoes' ? 1.1 : .35; small.pitch = .08; small.now();
  c.width = c.height = 220; c.getContext('2d').drawImage(small.canvas, 0, 0);
}
function list() {
  const q = $('find').value.trim().toLowerCase(), has = g => q ? (g.name + ' ' + g.items.map(i => i.variant).join(' ')).toLowerCase().includes(q) : g.tab === tab;
  for (const b of $('tabs').children) b.setAttribute('aria-pressed', !q && b.textContent === tab);
  seen.disconnect(); $('list').scrollTop = 0; $('list').replaceChildren(...data.groups.filter(g => g.sex === who && has(g)).slice(0, 600).map(g => {
    const b = document.createElement('button'), c = document.createElement('canvas'), s = document.createElement('span'); b.className = 'piece'; b.group = g; c.piece = g.items[0]; s.textContent = g.name; b.title = g.name; b.append(c, s); seen.observe(c);
    b.onclick = () => { const on = worn.get(g.place); open = g; wear(on?.gr === g ? on : g.items[0]); }; return b;
  })); marks();
}
function marks() {
  $('list').querySelector('.colours')?.remove();
  for (const b of $('list').children) { const g = b.group, on = worn.get(g.place)?.gr === g; b.setAttribute('aria-pressed', on);
    if (on && open === g && g.items.length > 1) { const box = document.createElement('div'), t = document.createElement('b'), now = worn.get(g.place); box.className = 'colours'; t.textContent = now.variant || g.name; box.append(t, ...g.items.map(it => { const d = document.createElement('button'); d.style.background = css(colour(it, g.place)); d.title = it.variant || g.name; d.setAttribute('aria-label', d.title); d.setAttribute('aria-pressed', it === now); d.onclick = () => it !== now && wear(it); return d; })); queueMicrotask(() => b.after(box)); } }
}
function be(name, items) {
  who = name; worn = new Map(); open = null; let not = 0; for (const it of items ?? FIRST[who].map((re, i) => pick(who, [['hair'], ['top'], ['bottom'], ['shoes']][i], re))) if (it?.gr.sex === who) worn.set(it.gr.place, it); else not++;
  for (const b of $('who').children) b.setAttribute('aria-pressed', b.dataset.who === who); list(); if (not) note(`${not} pieces are not shown here.`); return dress();
}
function loadText(t) { try { const c = read(t); return be(c.who, c.items.map(i => data.byId.get(i))); } catch (e) { note(e.message); } }

export async function begin(source) {
  data = await D; if (source.size !== data.size) return say(`This copy of the game is another version. The site knows ${data.game}.`);
  src = source; say('Getting your character ready...');
  try { await mesh(data.at.get(BODY.lucia.parts[0])); $('start').hidden = true; $('studio').hidden = false; view ??= new View($('view')); } catch (e) { $('start').hidden = false; $('studio').hidden = true; return say('That did not work: ' + e.message); }
  $('tabs').replaceChildren(...Object.keys(TABS).map(t => { const b = document.createElement('button'); b.textContent = t; b.onclick = () => { tab = t; $('find').value = ''; list(); }; return b; })); view.frame(-1.12, .78); await be('lucia');
}
const start = f => f === undefined ? 0 : f ? begin(new FileSource(f)) : say('No packs.rpf in there. Choose the folder the game is in.');
$('choose').onclick = async () => { try { start(await choose($('folder'))); } catch (e) { say('Your browser could not open that folder. Drop it here instead.'); } };
let over = 0; addEventListener('dragenter', () => { over++; document.body.classList.add('drop'); }); addEventListener('dragleave', () => { if (!--over) document.body.classList.remove('drop'); }); addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', async e => { e.preventDefault(); over = 0; document.body.classList.remove('drop'); const d = await dropped(e.dataTransfer); if (d.text !== undefined) src ? loadText(d.text) : say('Drop your game folder first, then the character.'); else if (!src) start(d.game ?? null); });
$('who').onclick = e => e.target.dataset.who && e.target.dataset.who !== who && be(e.target.dataset.who); let typing; $('find').oninput = () => { clearTimeout(typing); typing = setTimeout(list, 150); };
$('load').onclick = () => { $('file').value = ''; $('file').click(); }; $('file').onchange = async () => $('file').files[0] && loadText(await $('file').files[0].text());
export const saved = () => write(who, [...covered().values()].map(i => i.id));
$('save').onclick = () => { const a = document.createElement('a'), u = URL.createObjectURL(new Blob([saved()], { type: 'text/plain' })); a.href = u; a.download = 'character.txt'; a.click(); URL.revokeObjectURL(u); note('Saved. Put it in the villain-wear-characters folder, then press Import in the game.'); };
