// node tools/shot.mjs http://127.0.0.1:8765/ /tmp/x.png 1400 900 tools/test_save.js
// Save into the game: the folder is asked for once, then remembered; a folder that is gone is asked for again; Forget removes it.
// Uses the browser's private folder in place of a real one. Expect picksAfterFirst 1, picksAfterSecond 1, secondFile "... (2).txt", picksAfterGone 2, hasAfterForget false.
(async () => {
  const saver = await import('./save.js'), root = await navigator.storage.getDirectory(), r = {};
  const fresh = async n => { await root.removeEntry(n, { recursive: true }).catch(() => {}); return root.getDirectoryHandle(n, { create: true }); };
  let data = await fresh('vw-test-a'), picks = 0;
  window.showDirectoryPicker = async () => { picks++; return data; };
  await saver.forget(); r.hasBefore = await saver.hasFolder();
  r.firstFile = await saver.toGame('Test one', 'a'); r.picksAfterFirst = picks; r.hasAfterFirst = await saver.hasFolder();
  r.secondFile = await saver.toGame('Test one', 'b'); r.picksAfterSecond = picks;
  const dir = await data.getDirectoryHandle('villain-wear-characters'); r.files = []; for await (const [n] of dir.entries()) r.files.push(n); r.files.sort();
  await root.removeEntry('vw-test-a', { recursive: true }); data = await fresh('vw-test-b');
  r.afterGone = await saver.toGame('Test two', 'c'); r.picksAfterGone = picks;
  await saver.forget(); r.hasAfterForget = await saver.hasFolder();
  r.buttons = ['save', 'dl', 'forget'].map(i => !!document.getElementById(i));
  await root.removeEntry('vw-test-b', { recursive: true });
  return r;
})()
