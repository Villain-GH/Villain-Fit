// Puts a character file into the game's own folder: the one the player picks (Villain Wear's data folder, or villain-wear-characters itself).
import { fileName } from './likeness.js';
export const FOLDER = 'villain-wear-characters';

/** Writes `text` into `dir` (a directory handle). Never replaces a file: a taken name gets " (2)", " (3)"... Returns the path shown to the player. */
export async function write(dir, name, text) {
  const target = dir.name === FOLDER ? dir : await dir.getDirectoryHandle(FOLDER, { create: true });
  const base = fileName(name).slice(0, -4);
  for (let n = 1; n < 100; n++) {
    const file = n === 1 ? base + '.txt' : `${base} (${n}).txt`;
    try { await target.getFileHandle(file); continue; } catch (e) { if (e.name !== 'NotFoundError') throw e; }
    const w = await (await target.getFileHandle(file, { create: true })).createWritable();
    try { await w.write(text); await w.close(); } catch (e) { await w.abort().catch(() => {}); throw e; }
    return (target === dir ? '' : dir.name + '/') + FOLDER + '/' + file;
  }
  throw new Error('Too many files with that name in the folder. Pick another name.');
}

// The picked folder is remembered in this browser only (IndexedDB holds the folder handle, never a file or a path), so the next save is one click.
const KEY = 'game-folder';
const idb = (mode, run) => new Promise((ok, no) => {
  const open = indexedDB.open('villain-fit', 1);
  open.onupgradeneeded = () => open.result.createObjectStore('handles');
  open.onerror = () => no(open.error);
  open.onsuccess = () => {
    const db = open.result, q = run(db.transaction('handles', mode).objectStore('handles'));
    q.onerror = () => { db.close(); no(q.error); };
    q.onsuccess = () => { db.close(); ok(q.result); };
  };
});
export const hasFolder = () => idb('readonly', s => s.count(KEY)).then(n => n > 0, () => false);
export const forget = () => idb('readwrite', s => s.delete(KEY)).catch(() => {});

/** The remembered folder if the browser still lets the page write there (a click may bring up the browser's own permission question); else null. */
async function remembered() {
  const dir = await idb('readonly', s => s.get(KEY)).catch(() => null);
  if (!dir) return null;
  const o = { mode: 'readwrite' };
  try { if (await dir.queryPermission(o) === 'granted' || await dir.requestPermission(o) === 'granted') return dir; } catch (e) { /* the folder is gone: ask again */ }
  return null;
}

/** Writes into the remembered folder, or asks the player for the folder once (the browser starts in the one used last time) and remembers it. */
export async function toGame(name, text) {
  let dir = await remembered();
  if (dir) {
    try { return await write(dir, name, text); }
    catch (e) { if (!['NotFoundError', 'NotAllowedError', 'InvalidStateError', 'SecurityError'].includes(e.name)) throw e; await forget(); }
  }
  dir = await showDirectoryPicker({ id: 'villain-wear-data', mode: 'readwrite' });
  const path = await write(dir, name, text);
  await idb('readwrite', s => s.put(dir, KEY)).catch(() => {});
  return path;
}

/** Writes `text` as `name` straight into Villain Wear's data folder (the one that holds villain-wear-characters). A different file of that name already there is kept
 *  first as "<name> previous" (the one before it is replaced), so a face saved in the game is never lost to this. Returns the path shown to the player. */
export async function toData(name, text) {
  let dir = await remembered();
  if (!dir || dir.name === FOLDER) dir = await showDirectoryPicker({ id: 'villain-wear-data', mode: 'readwrite' });
  if (dir.name === FOLDER) throw new Error('That is the villain-wear-characters folder. Pick the folder that holds it (Villain Wear\'s data folder).');
  const put = async (file, t) => { const w = await (await dir.getFileHandle(file, { create: true })).createWritable(); try { await w.write(t); await w.close(); } catch (e) { await w.abort().catch(() => {}); throw e; } };
  let old = null; try { old = await (await (await dir.getFileHandle(name)).getFile()).text(); } catch (e) { if (e.name !== 'NotFoundError') throw e; }
  if (old !== null && old !== text) await put(name.replace(/\.txt$/, '.previous.txt'), old);
  await put(name, text);
  await idb('readwrite', s => s.put(dir, KEY)).catch(() => {});
  return dir.name + '/' + name;
}

export const canSave = () => typeof window.showDirectoryPicker === 'function';
