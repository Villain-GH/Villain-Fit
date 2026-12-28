// node tools/shot.mjs <url> <out.png> [w] [h] [script.js]: opens a local page in a separate headless browser with an empty profile,
// drops the file or folder [drop] on it if given, waits for document.title "done", runs the script if given (awaited), saves a picture. Prints the page's console.
import { spawn } from 'node:child_process'; import { mkdtempSync, rmSync, writeFileSync, readFileSync, existsSync } from 'node:fs'; import { tmpdir } from 'node:os';
const [url, out, w = 1600, h = 1000, js, drop] = process.argv.slice(2), dir = mkdtempSync(tmpdir() + '/vfit-'), t0 = Date.now();
const b = spawn('brave-browser', [...(process.env.BRAVE_FLAGS ? process.env.BRAVE_FLAGS.split(' ') : []), '--headless=new', '--user-data-dir=' + dir, '--no-first-run', '--remote-debugging-port=0', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-networking', '--disable-component-update', '--disable-brave-update', `--window-size=${w},${h}`, 'about:blank'], { stdio: 'ignore', detached: true });
const end = c => { try { process.kill(-b.pid, 'SIGKILL'); } catch {} setTimeout(() => { rmSync(dir, { recursive: true, force: true }); process.exit(c); }, 300); }, wait = ms => new Promise(r => setTimeout(r, ms));
setTimeout(() => { console.log('timed out'); end(1); }, +(process.env.SHOT_TIMEOUT || 80000));
const pf = dir + '/DevToolsActivePort'; while (!existsSync(pf) || !readFileSync(pf, 'utf8').includes('\n')) await wait(100);
const port = readFileSync(pf, 'utf8').split('\n')[0]; let tab; while (!(tab = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'))) await wait(100);
const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r); let id = 0; const wants = new Map();
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { wants.get(m.id)?.(m.result ?? m.error); wants.delete(m.id); } else if (m.method === 'Runtime.consoleAPICalled') console.log('console:', ...m.params.args.map(a => a.value ?? a.description)); else if (m.method === 'Runtime.exceptionThrown') console.log('error:', m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text); else if (m.method === 'Log.entryAdded') console.log('log:', m.params.entry.text, m.params.entry.url ?? ''); };
const cmd = (method, params = {}) => new Promise(r => { wants.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
const run = async s => { const r = await cmd('Runtime.evaluate', { expression: s, awaitPromise: true, returnByValue: true }); return r.exceptionDetails ? 'ERR ' + (r.exceptionDetails.exception?.description ?? r.exceptionDetails.text) : r.result?.value; };
await cmd('Runtime.enable'); await cmd('Log.enable'); await cmd('Page.enable'); await cmd('Emulation.setDeviceMetricsOverride', { width: +w, height: +h, deviceScaleFactor: 1, mobile: false });
await cmd('Page.navigate', { url }); let n = 0; while (await run("document.title === 'done' || (document.title === 'Villain Fit' && document.readyState === 'complete')") !== true && n++ < 600) await wait(100);
if (drop) { const data = { items: [], files: [drop], dragOperationsMask: 1 }; for (const type of ['dragEnter', 'dragOver', 'drop']) await cmd('Input.dispatchDragEvent', { type, x: w / 2, y: h / 2, data }); await wait(300); }
if (js) console.log('script:', JSON.stringify(await run(readFileSync(js, 'utf8'))));
const s = await cmd('Page.captureScreenshot', { format: 'png' }); writeFileSync(out, Buffer.from(s.data, 'base64')); console.log('saved', out, (Date.now() - t0) / 1000 + ' s'); end(0);
