// Finds packs.rpf and the clothes' textures (data/ttdb/peds, beside it) in what the player chose or dropped. Nothing is kept: a reload forgets it.
const NAME = 'packs.rpf', DEEP = 3, isIt = n => n.toLowerCase() === NAME;
async function inHandle(dir, deep = DEEP) {
  const below = [];
  for await (const h of dir.values()) if (h.kind === 'file') { if (isIt(h.name)) return { game: await h.getFile(), near: async p => { let d = dir; const way = p.split('/'), last = way.pop(); for (const w of way) d = await d.getDirectoryHandle(w); return (await d.getFileHandle(last)).getFile(); } }; } else below.push(h);
  if (deep) for (const d of below) { const f = await inHandle(d, deep - 1).catch(() => null); if (f) return f; }
  return null;
}
const fileOf = e => new Promise((ok, no) => e.file(ok, no));
async function inEntry(e, deep = DEEP) {
  if (e.isFile) return isIt(e.name) ? { game: await fileOf(e), near: async () => null } : null;
  const r = e.createReader(), all = []; for (;;) { const some = await new Promise((ok, no) => r.readEntries(ok, no)); if (!some.length) break; all.push(...some); }
  const f = all.find(x => x.isFile && isIt(x.name)); if (f) return { game: await fileOf(f), near: p => new Promise((ok, no) => e.getFile(p, {}, ok, no)).then(fileOf) };
  if (deep) for (const d of all.filter(x => x.isDirectory)) { const g = await inEntry(d, deep - 1).catch(() => null); if (g) return g; }
  return null;
}
/** Opens the browser's folder window. {game, near}: packs.rpf, and a way to a file beside it; undefined: closed without choosing; null: no packs.rpf in it. */
export async function choose(input) {
  if (window.showDirectoryPicker) {
    let dir; try { dir = await window.showDirectoryPicker({ mode: 'read' }); } catch (e) { if (e.name === 'AbortError') return undefined; throw e; }
    return inHandle(dir);
  }
  return new Promise(ok => { input.value = ''; input.onchange = () => { const all = [...input.files], game = all.find(f => isIt(f.name)), root = game?.webkitRelativePath.slice(0, -NAME.length); ok(game ? { game, near: async p => all.find(f => f.webkitRelativePath === root + p) ?? null } : null); }; input.oncancel = () => ok(undefined); input.click(); });
}
/** What was dropped: {game, near} (packs.rpf, from the folder or by itself), {text} (a character file) or {}. */
export async function dropped(data) {
  const entries = [...data.items].map(i => i.webkitGetAsEntry?.()).filter(Boolean), files = [...data.files]; // (both must be asked before the first wait)
  for (const f of files) if (f.name.toLowerCase().endsWith('.txt') && f.size < 1 << 20) return { text: await f.text() };
  for (const e of entries) { const found = await inEntry(e).catch(() => null); if (found) return found; }
  return {};
}
