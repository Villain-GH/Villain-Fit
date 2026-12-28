// Villain Wear's own menu (menu.wasm, built from its source), drawn on a canvas; its card pictures come from cards/.
const PARTS = [['cards/cards.pack', 47183546], ['cards/cards.1.pack', 41448502]];
const KEYS = { ArrowUp: 0, ArrowDown: 1, ArrowLeft: 2, ArrowRight: 3, Enter: 4, Escape: 5, '/': 6, Tab: 7, PageUp: 9, PageDown: 10, '[': 11, ']': 12, Backspace: 16, Home: 17, Delete: 20 };
export class Menu {
  /** starts: the hex item ids Lucia and Jason wear at first; on: {worn(ids), tab(i), lead(name), file(name, text), pick()} */
  static async open(canvas, starts, on) {
    const { instance } = await WebAssembly.instantiateStreaming(fetch('menu.wasm'), {}), m = new Menu(); m.x = instance.exports; m.c = canvas; m.g = canvas.getContext('2d'); m.on = on; m.last = ['', -1, 0, '']; m.t = 0;
    m.x.seed(Math.random()); m.give(starts.map(s => s.join('\n')).join('\n\n')); m.size(); if (!m.x.start(canvas.width, canvas.height)) throw new Error('the menu did not start');
    m.hear(); m.pictures(); const step = t => { m.frame(t); requestAnimationFrame(step); }; requestAnimationFrame(step); return m;
  }
  give(b) { if (typeof b === 'string') b = new TextEncoder().encode(b); const p = this.x.take_bytes(b.length); new Uint8Array(this.x.memory.buffer, p, b.length).set(b); }
  /** The mod's own head sculpt on a head's vertex block, for these `face key value` lines: Float32 [x, y, z, dx, dy, dz] per vertex, or null. */
  deform(blob, text) {
    if (!this.x.face_deform) return null;
    const t = new TextEncoder().encode(text), n = 4 + blob.length + t.length, p = this.x.take_bytes(n), m = new Uint8Array(this.x.memory.buffer, p, n);
    new DataView(m.buffer, p, 4).setUint32(0, blob.length, true); m.set(blob, 4); m.set(t, 4 + blob.length);
    const k = this.x.face_deform(); return k ? new Float32Array(this.took(k).buffer) : null;
  }
  took(n) { return new Uint8Array(this.x.memory.buffer, this.x.out_ptr(), n).slice(); }
  /** The colours the player chose: {eye: [r,g,b] | null, hair: [[r,g,b] | null, [r,g,b] | null] (null: the game's own), ramps: per hair target the game's 4 strand kinds x 16 root-to-tip colours x RGB, dyes: Map(item hex -> [r,g,b])}. */
  colours() {
    if (!this.x.colours) return null; const b = this.took(this.x.colours()), d = new DataView(b.buffer), rgb = i => b[i] ? [b[i + 1], b[i + 2], b[i + 3]] : null, n = d.getUint32(12, true), dyes = new Map();
    for (let i = 0; i < n; i++) { const o = 16 + 8 * i; dyes.set(d.getUint32(o, true).toString(16).padStart(8, '0'), [b[o + 4], b[o + 5], b[o + 6]]); }
    const at = 16 + 8 * n, ramps = [0, 1].map(t => b.slice(at + 192 * t, at + 192 * (t + 1))), skin = Array.from({ length: 9 }, (_, i) => d.getFloat32(at + 384 + 4 * i, true));
    return { key: b.join(), eye: rgb(0), hair: [rgb(4), rgb(8)], ramps, skin, dyes };
  }
  /** The Skin tab: tone, warmth and the head, upper body and lower body amounts. */
  skinSet(tone, warmth, head = 0, upper = 0, lower = 0) { this.x.skin_set?.(tone, warmth, head, upper, lower); }
  /** The skin tone as the character's skin file text. */
  skinText() { return this.x.skin_text ? new TextDecoder().decode(this.took(this.x.skin_text())) : ''; }
  /** The photo's hair colour (hex rrggbb) as the hair colour of the head. */
  hairSet(hex) { if (hex) this.x.hair_set?.(parseInt(hex, 16)); }
  /** The photo's eye colour (hex rrggbb) into the Eyes tab; null puts back the character's own. */
  eyeSet(hex) { this.x.eye_set?.(hex ? parseInt(hex, 16) : 0x1000000); }
  /** Tells the menu what each of these worn pieces is before any dye: [[item number, 0xRRGGBB], ...]. */
  stock(list) { for (const [item, rgb] of list) this.x.stock?.(item, rgb); }
  /** The page starts (true) or ends (false) dragging a handle of the face warp: the face tool's history keeps one step for the whole drag. */
  drag(on) { this.x.drag_hold?.(on ? 1 : 0); }
  /** The Face tab's sliders now, as `face key value` lines. */
  faceText() { return this.x.face_text ? new TextDecoder().decode(this.took(this.x.face_text())) : ''; }
  /** `face key value` lines into the Face tab's sliders; the lines now in them. The page is not told of this change by `on.face`: the caller has the lines. */
  faceLoad(text) { this.give(text); this.x.face_load(); this.last[2] = this.x.face_rev(); return this.faceText(); }
  size() { const q = devicePixelRatio || 1, w = Math.round(innerWidth * q), h = Math.round(innerHeight * q); if (this.c.width === w && this.c.height === h) return false; this.c.width = w; this.c.height = h; return true; }
  async pictures() { const r = await fetch('cards/index.tsv'); if (!r.ok) return; this.give(new Uint8Array(await r.arrayBuffer())); this.x.cards(PARTS.reduce((a, p) => a + p[1], 0)); }
  // Pictures wanted at the same time and close together come in one request.
  bring() {
    const n = this.x.cards_wanted(); if (!n) return; const w = new Uint32Array(this.took(n).buffer), all = []; for (let i = 0; i < w.length; i += 2) all.push([w[i], w[i + 1]]); all.sort((a, b) => a[0] - b[0]); const runs = [];
    for (const p of all) { const r = runs.at(-1); if (r && p[0] - r.end < 32768 && p[0] - r.at < 1 << 20 && (p[0] < PARTS[0][1]) === (r.at < PARTS[0][1])) { r.end = p[0] + p[1]; r.list.push(p); } else runs.push({ at: p[0], end: p[0] + p[1], list: [p] }); }
    for (const r of runs) { const k = r.at < PARTS[0][1] ? 0 : 1, base = k ? PARTS[0][1] : 0; fetch(PARTS[k][0], { headers: { Range: `bytes=${r.at - base}-${r.end - base - 1}` } }).then(async a => { if (!a.ok) throw 0; const b = new Uint8Array(await a.arrayBuffer()), from = a.status === 206 ? r.at : base; for (const [o, l] of r.list) { this.give(b.subarray(o - from, o - from + l)); this.x.card_here(o); } }).catch(() => setTimeout(() => { for (const [o] of r.list) { this.give(new Uint8Array(0)); this.x.card_here(o); } }, 3000)); }
  }
  frame(t) {
    if (this.size()) { this.x.resize(this.c.width, this.c.height); }
    const dt = Math.min(250, t - this.t); this.t = t; if (!this.x.frame(t, dt)) return;
    this.g.putImageData(new ImageData(new Uint8ClampedArray(this.x.memory.buffer, this.x.pixels(), this.c.width * this.c.height * 4), this.c.width, this.c.height), 0, 0); this.bring();
    const lead = this.x.lead(0), tab = this.x.tab(), ids = [...new Uint32Array(this.took(this.x.worn()).buffer)].map(i => i.toString(16).padStart(8, '0')), key = lead + ids.join();
    if (key !== this.last[0]) { this.last[0] = key; this.on.worn(lead === 2 ? 'jason' : 'lucia', ids); } if (tab !== this.last[1]) { this.last[1] = tab; this.on.tab(tab); }
    const co = this.colours(); if (co && co.key !== this.last[3]) { this.last[3] = co.key; this.on.colours?.(co); }
    const fr = this.x.face_rev?.() ?? 0; if (fr !== this.last[2]) { this.last[2] = fr; this.on.face?.(this.faceText()); }
    const n = this.x.file(); if (n) { const [name, ...text] = new TextDecoder().decode(this.took(n)).split('\n'); this.on.file(name, text.join('\n')); } if (this.x.import_asked()) this.on.pick();
  }
  /** Where the figure stands, in page pixels. */
  centre() { const q = this.c.width / innerWidth, a = new Float32Array(this.took(this.x.centre()).buffer); return [...a].map(v => v / q); }
  read(text) { this.give(text); return this.x.import(); }
  /** Is something of the menu drawn there? Elsewhere the pointer belongs to the figure. */
  over(e) { const q = this.c.width / innerWidth, x = Math.floor(e.clientX * q), y = Math.floor(e.clientY * q); if (x < 0 || y < 0 || x >= this.c.width || y >= this.c.height) return false; return new Uint8Array(this.x.memory.buffer, this.x.pixels() + (y * this.c.width + x) * 4 + 3, 1)[0] > 0; }
  hear() {
    const at = (e, press = 0, wheel = 0) => { const q = this.c.width / innerWidth; this.x.pointer(e.clientX * q, e.clientY * q, e.buttons & 1, press, wheel); };
    addEventListener('pointermove', e => { if (!e.buttons) this.c.style.pointerEvents = this.over(e) ? 'auto' : 'none'; at(e); }); this.c.addEventListener('pointerdown', e => { this.c.setPointerCapture(e.pointerId); at(e, e.button === 2 ? 2 : e.button ? 0 : 1); }); addEventListener('pointerup', e => at(e)); document.addEventListener('pointerleave', () => this.x.pointer(-1, -1, 0, 0, 0));
    this.c.addEventListener('contextmenu', e => e.preventDefault()); this.c.addEventListener('wheel', e => { e.preventDefault(); at(e, 0, e.deltaMode ? e.deltaY / 3 : e.deltaY / 100); }, { passive: false });
    addEventListener('keydown', e => { if (e.target.closest?.('button,a,input')) return; const z = (e.ctrlKey || e.metaKey) && e.key.toLowerCase(); if (z === 'z' || z === 'y') { e.preventDefault(); return this.x.key(z === 'y' || e.shiftKey ? 14 : 13); } if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key === 'Tab' && e.shiftKey ? 8 : KEYS[e.key]; if (k !== undefined) { e.preventDefault(); this.x.key(k); } else if (e.key.length === 1) { this.give(e.key); this.x.typed(); } });
  }
}
