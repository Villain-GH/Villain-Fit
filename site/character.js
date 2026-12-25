// The character file Villain Wear imports ("villain-wear character 1", core/src/impex.rs). Only who it is and the pieces: no names, no dates.
const PACK = '44e21c90', MAGIC = 'villain-wear character ';
export const write = (who, items) => `${MAGIC}1\nname Character\nwho ${who}\nsex ${who === 'lucia' ? 'female' : 'male'}\n---\n` + items.map(i => `piece ${i} ${PACK}\n`).join('');
/** -> {who: 'lucia'|'jason', items: [id...]}; throws with plain words */
export function read(text) {
  const lines = text.replace(/^\ufeff/, '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (!lines[0]?.startsWith(MAGIC)) throw new Error('That is not a character file.');
  const at = lines.indexOf('---'), head = lines.slice(1, at), v = k => head.find(l => l.startsWith(k + ' '))?.slice(k.length + 1); if (at < 0) throw new Error('That character file is not complete.');
  const who = v('who') === 'person' ? (v('sex') === 'male' ? 'jason' : 'lucia') : v('who'); if (who !== 'lucia' && who !== 'jason') throw new Error('That character file does not say who it is.');
  return { who, items: lines.slice(at + 1).map(l => /^piece ([0-9a-f]{1,8}) /i.exec(l)?.[1].toLowerCase().padStart(8, '0')).filter(Boolean).slice(0, 200) };
}
