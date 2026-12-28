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

/** Asks the player for the folder (the browser starts in the one used last time; the page keeps nothing) and writes there. */
export async function toGame(name, text) {
  const dir = await showDirectoryPicker({ id: 'villain-wear-data', mode: 'readwrite' });
  return write(dir, name, text);
}

export const canSave = () => typeof window.showDirectoryPicker === 'function';
