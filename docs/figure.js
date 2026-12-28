// The figure beside the menu: the worn pieces from the player's own files, on Lucia or Jason.
import { loadModel, loadHair } from './decode.js'; import { loadTexture } from './texture.js'; import { colour } from './colour.js';
// Category -> tab and place on the body. A dress takes the places of a top and a bottom.
const TABS = { Hair: ['Hairstyles'], Tops: ['T-Shirts & Tops', 'Shirts', 'Sweatshirts', 'Hoodies'], Jackets: ['Jackets & Coats', 'Vests & Gilets'], Bottoms: ['Pants', 'Shorts', 'Skirts'], Dresses: ['Dresses & Jumpsuits', 'Coveralls & Unitards', 'Outfits & Uniforms'], Swimwear: ['Bodysuits & Swimsuits'], Underwear: ['Underwear', 'Bras & Bikini Tops', 'Bikini Bottoms & Leggings'], Shoes: ['Shoes'], Hats: ['Hats & Caps', 'Helmets'], Glasses: ['Glasses'], Masks: ['Masks'], Jewelry: ['Watches', 'Bracelets', 'Necklaces & Chains', 'Piercings & Earrings', 'Rings'], Gloves: ['Gloves'], Bags: ['Bags'], Nails: ['Nails', 'Fingernails'], Toenails: ['Toenails'] };
const PLACE = { Hair: 'hair', Tops: 'top', Jackets: 'jacket', Bottoms: 'bottom', Dresses: 'dress', Swimwear: 'suit', Shoes: 'shoes', Hats: 'hat', Glasses: 'glasses', Masks: 'mask', Gloves: 'gloves', Bags: 'bag', Nails: 'nails', Toenails: 'toenails' };
const BACK = { skin: .016, bra: .011, briefs: .011, suit: .009, bottom: .005, top: .006, shoes: .003, hair: .004, gloves: .003, nails: .004, toenails: .004 };
const BODY = { lucia: { skin: [0.316, 0.180, 0.117], parts: ['player_story000_00_head_fr1_lat_000_m', 'hand_fr1_000_full'], eyes: 'player_story000_00_head_fr1_lat_000_m_eyes', legs: 'feet_fr1_000_shortshigh_a02', bare: 'feet_fr1_000_full' }, jason: { skin: [0.369, 0.190, 0.133], parts: ['player_story000_01_head_mr1_cau_000_m', 'hand_mr1_000_nude_cull'], eyes: 'player_story000_01_head_mr1_cau_000_m_eyes', legs: 'feet_mr1_000_shortsmid_a02', bare: 'feet_mr1_000_nude_cull' } };
const FIRST = { lucia: [/^hair.*ponytail/, /^tshirtcrewneck_fr1_033/, /^pantsjeans_fr1_/, /^shoessneakers_fr1_050/], jason: [/^haircrew_mr1_000/, /^tshirtcrewneck_mr1/, /^pantsjeans_mr1_/, /^shoessneakers_mr1_/] };
let data, looks, src, cloth = [], who = 'lucia', worn = [], turn = 0; const cache = new Map();

function prepare(d) {
  const tabOf = Object.fromEntries(Object.entries(TABS).flatMap(([t, cs]) => cs.map(c => [c, t]))), n = {}, groups = new Map(), byId = new Map(), items1 = new Map();
  for (const [id, g, cat, name, variant, m] of d.items) {
    const t = tabOf[cat]; if (!t) continue; const model = d.models[m][0]; if (t === 'Hair' && !d.hair[model]) continue; const sex = /_mr\d_/.test(model) ? 'jason' : /_fr\d_/.test(model) ? 'lucia' : g === 'M' ? 'jason' : 'lucia';
    const place = t === 'Underwear' ? (/(^|_)(undies|basebottoms|shorts)/.test(model) ? 'briefs' : /(^|_)(bra|bodice|basetops)/.test(model) ? 'bra' : 'top') : t === 'Jewelry' ? cat : PLACE[t], clean = name.replace(/~[^~]*~/g, '').trim(), key = sex + cat + (clean || model);
    let gr = groups.get(key); if (!gr) groups.set(key, gr = { name: clean || `${cat.replace(/ & .*/, '').replace(/s$/, '')} ${n[sex + cat] = (n[sex + cat] ?? 0) + 1}`, tab: t, sex, place, items: [] });
    const it = { id, name: gr.name, variant, m, model, gr }; gr.items.push(it); byId.set(id, it); items1.set(model, items1.get(model) ?? it);
  }
  return { ...d, groups: [...groups.values()], byId, items1, at: new Map(d.models.map((m, i) => [m[0], i])) };
}
function mesh(i) { // (a model is kept while the page is open; the oldest go)
  let p = cache.get(i); if (p) cache.delete(i); else { const h = data.hair[data.models[i][0]]; p = h ? loadHair(src, h, data.models[i][0]) : loadModel(src, data.models[i]); p.catch(() => cache.delete(i)); } cache.set(i, p); if (cache.size > 160) cache.delete(cache.keys().next().value); return p;
}
// How a piece looks: its colours, and what the player's own files hold of its patterns, print and relief. Without them it has one colour.
const pictures = new Map(), linear = (h, n) => Array.from({ length: n }, (_, i) => i === 3 ? parseInt(h.slice(6, 8), 16) / 255 : (parseInt(h.slice(i * 2, i * 2 + 2), 16) / 255) ** 2.2);
function image(i) { if (i === undefined || !cloth[looks.tex[i][0]]) return null; let p = pictures.get(i); if (p) pictures.delete(i); else p = loadTexture(cloth[looks.tex[i][0]], looks.tex[i]).catch(() => null); pictures.set(i, p); if (pictures.size > 120) pictures.delete(pictures.keys().next().value); return p; }
const tint = (it, place) => { const l = looks.looks[it.id]; return l ? linear(l[0], 3) : colour(it, place); };
const NO = { layers: [], pattern: false }, painted = async (sheet, relief) => { const [print, r] = await Promise.all([image(sheet ?? undefined), image(relief ?? undefined)]); return { ...NO, print, whole: true, relief: r }; };
async function lookOf(it) {
  if (!looks.looks[it.id]) return painted(looks.sheet[it.m], looks.relief[it.m]);
  const [, layers = [], print, cols, chest] = looks.looks[it.id] ?? [], [relief, p, ...ls] = await Promise.all([image(looks.relief[it.m]), image(print), ...layers.map(l => image(l[0]))]);
  return { layers: ls.map((tex, i) => ({ tex, col: layers[i][1] ? linear(layers[i][1], 4) : [0, 0, 0, 0] })), pattern: layers[0]?.[1] === '', print: p, printCols: cols?.length ? cols.flatMap(c => linear(c, 3)) : null, chest, relief };
}
// Never without clothes. What counts is where a piece really is: enough of it at the hips and at both sides of the chest.
function covers(m) { if (m.covers) return m.covers; let hips = 0, l = 0, r = 0; const p = m.pos; for (let i = 0; i < p.length; i += 3) { const x = p[i], z = p[i + 2]; if (z > -.16 && z < -.06 && Math.abs(x) < .035) hips++; if (z > .14 && z < .24 && p[i + 1] < -.06) { if (x > .04 && x < .12) l++; if (x < -.04 && x > -.12) r++; } } return m.covers = { hips: hips >= 20, chest: Math.min(l, r) >= (m.box[1][2] - m.box[0][2] > .4 ? 6 : 30) }; }
const PLAIN = { lucia: { bra: 'brasports_fr1_005_regular_ws00_full', briefs: 'undiesbriefs_fr1_000_compression_lw_full' }, jason: { briefs: 'undiesbriefs_mr1_000_compression_lw_full' } }, plain = p => data.groups.find(g => g.place === p && g.items[0].model === PLAIN[who][p])?.items[0] ?? data.items1.get(PLAIN[who][p]);

const pick = (sex, place, re) => data.groups.filter(g => g.sex === sex && g.place === place).flatMap(g => g.items).find(i => re.test(i.model));
/** The tables; what each lead starts in, as item ids. */
export async function tables() {
  const get = n => fetch(`data/${n}.json`).then(r => r.json()); [data, looks] = await Promise.all([get('models').then(prepare), get('looks')]);
  return Object.fromEntries(Object.keys(FIRST).map(w => [w, FIRST[w].map((re, i) => pick(w, ['hair', 'top', 'bottom', 'shoes'][i], re)?.id).filter(Boolean)]));
}
/** The player's files. null = ready, else what is wrong. */
export async function files(source, near) {
  if (source.size !== data.size) return `This copy of the game is another version. The site knows ${data.game}.`;
  src = source; cloth = await Promise.all(looks.files.map(async ([p, size]) => { const f = await near?.(p).catch(() => null); return f?.size === size ? new source.constructor(f) : null; }));
  try { await mesh(data.at.get(BODY.lucia.parts[0])); return null; } catch (e) { src = null; return 'That did not work: ' + e.message; }
}
export const ready = () => !!src;

// The face sliders on the head. The sculpt is the mod's own code (menu.wasm, `face_deform`) run on the game's own head
// vertices, so the head is the one the game makes. Positions only: the game leaves the head's normals as they are, so do we.
let sculpt = null; const sculpted = new WeakMap();
/** `text`: `face key value` lines (none = no face); `run(blob, text)`: Menu.deform. */
export function setFace(text, run) { sculpt = text ? { text, run } : null; }
/** Whether the last head came out of the game's sculpt: true, or false with the reason. */
export let faceNote = '';
function shaped(m) {
  faceNote = ''; if (!sculpt) return m; if (!m.blob) { faceNote = 'This head is not one the sculpt knows.'; return m; }
  const c = sculpted.get(m); if (c?.text === sculpt.text) return c.mesh;
  const r = sculpt.run(m.blob, sculpt.text), n = m.pos.length / 3;
  if (!r || r.length !== 6 * n) { faceNote = 'The head could not be sculpted here.'; return m; }
  let worst = 0; for (let i = 0; i < n; i++) worst = Math.max(worst, Math.abs(m.pos[3 * i] + r[6 * i]), Math.abs(m.pos[3 * i + 1] - r[6 * i + 1]), Math.abs(m.pos[3 * i + 2] - r[6 * i + 2]));
  if (worst > 1e-3) { faceNote = `The page's head and the game's differ by ${worst.toFixed(4)}, so the preview is off.`; return m; }
  const pos = new Float32Array(m.pos); for (let i = 0; i < n; i++) { pos[3 * i] -= r[6 * i + 3]; pos[3 * i + 1] += r[6 * i + 4]; pos[3 * i + 2] += r[6 * i + 5]; }
  const box = [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]]; for (const k of m.idx) for (let a = 0; a < 3; a++) { const p = pos[k * 3 + a]; if (p < box[0][a]) box[0][a] = p; if (p > box[1][a]) box[1][a] = p; }
  const mesh = { ...m, pos, box, blob: m.blob }; sculpted.set(m, { text: sculpt.text, mesh }); return mesh;
}
// What the player chose in the menu's colour panels, on the parts: hair colour, garment dye, eye colour. The menu's wasm holds the choices
// (`colours`); this only paints them. A dye sets the piece's base colour and its pattern layers' colours, so prints keep their own.
let chosen = { eye: null, hair: [null, null], ramps: [null, null], dyes: new Map() }; const first = new WeakMap(), toLinear = c => c.map(x => (x / 255) ** 2.2);
export function setColours(c) { chosen = c; }
export function recolour(view) {
  for (const [p, it] of worn) {
    const part = view.parts.get(p + it.id); if (!part) continue; if (!first.has(part)) first.set(part, { col: part.col, lc: part.lc });
    const was = first.get(part), dye = chosen.dyes.get(it.id), hair = p === 'hair' ? chosen.hair[0] : null, c = dye ?? hair;
    part.col = c ? toLinear(c) : was.col;
    if (p === 'hair') part.ramp = chosen.hair[0] && chosen.ramps?.[0] ? view.ramp(chosen.ramps[0]) : null;
    if (was.lc) { part.lc = dye ? Float32Array.from(was.lc, (x, i) => i % 4 < 3 && was.lc[i - i % 4 + 3] > 0 ? toLinear(dye)[i % 4] : x) : was.lc; }
  }
  const eyes = view.parts.get('eyes'); if (eyes) { eyes.iris = chosen.eye ? [...chosen.eye.map(x => x / 255), 1] : [0, 0, 0, 0]; eyes.irisY = looks.iris?.[looks.skin[BODY[who].eyes][0]] ?? 1; }
  view.draw();
}
/** What each of these worn pieces is before any dye, as [item number, 0xRRGGBB]: the garment dye panel shows it. */
export function stockOf(ids) {
  const sRGB = c => Math.round(255 * c ** (1 / 2.2));
  return ids.map(id => data.byId.get(id)).filter(Boolean).map(it => { const l = looks.looks[it.id], c = l ? linear(l[0], 3) : colour(it, it.gr.place), n = c.map(sRGB); return [parseInt(it.id, 16), n[0] << 16 | n[1] << 8 | n[2]]; });
}
/** The head as the last dress drew it, so a slider can sculpt it again without dressing everything again. */
let head = null;
/** The Face tab moved a slider: the head again, from the sliders given to `setFace`. */
export function reface(view) { if (head) view.set('skin0', shaped(head.m), head.skin, { look: head.look, gloss: .05, back: 0 }); }
/** Draws `name` in the pieces `ids`. Returns the ids it has no model for, or undefined when a newer call took over. */
export async function dress(view, name, ids) {
  if (!src) return; who = name; const mine = ++turn, b = BODY[who], get = n => mesh(data.at.get(n)), skinOf = n => painted(...looks.skin[n]), all = ids.map(i => data.byId.get(i)), other = who === 'jason' ? /_fr\d_/ : /_mr\d_/, fits = it => it && !other.test(it.model), missing = ids.filter((_, i) => !fits(all[i])); worn = all.filter(fits).map(it => [it.gr.place, it]); const has = p => worn.some(w => w[0] === p);
  const parts = [...b.parts, has('shoes') ? b.legs : b.bare], got = await Promise.all([Promise.all(parts.map(async n => [await get(n), await skinOf(n)])), Promise.all([get(b.eyes), skinOf(b.eyes)]), Promise.all(worn.map(async ([p, it]) => [p, it, ...await Promise.all([mesh(it.m).catch(() => null), lookOf(it)])]))]); if (mine !== turn) return;
  const [bodies, [eyes, eyeLook], some] = got, clothes = some.filter(c => c[2]); for (const c of some) if (!c[2]) missing.push(c[1].id);
  for (const [p, k] of who === 'lucia' ? [['bra', 'chest'], ['briefs', 'hips']] : [['briefs', 'hips']]) if (!clothes.some(c => covers(c[2])[k]) || (k === 'hips' && !has('briefs') && clothes.some(c => c[0] === 'dress' || /skirt/.test(c[1].model)))) { const it = plain(p), [m, look] = await Promise.all([mesh(it.m), lookOf(it)]); if (mine !== turn) return; clothes.push(['plain' + p, it, m, look]); }
  head = { m: bodies[0][0], look: bodies[0][1], skin: b.skin };
  view.clear(); bodies.forEach(([m, look], i) => view.set('skin' + i, i ? m : shaped(m), b.skin, { look, gloss: .05, back: i ? BACK.skin : 0 }));
  const [l, h] = eyes.box; view.set('eyes', eyes, [.8, .8, .8], { look: eyeLook, gloss: .5, ball: eyeLook.print ? [0, 0, 0, 0] : [h[0] - (h[2] - l[2]) / 2, (l[1] + h[1]) / 2, (l[2] + h[2]) / 2, 1] });
  for (const [p, it, m, look] of clothes) view.set(p + it.id, m, tint(it, p), { look, back: BACK[p.replace('plain', '')] ?? 0, gloss: /leather|latex|glasses|shades/i.test(it.name + it.variant + it.model) ? .35 : .04, strand: p === 'hair' ? [1, .3, .15, .3] : undefined });
  recolour(view);
  return missing;
}
