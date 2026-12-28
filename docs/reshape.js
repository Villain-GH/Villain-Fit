// Free-form face editing, the way a character creator does it: press on the face, drag, and the face follows. Each press-and-drag sets one handle of
// the warp: a vertex of the character's own head and how far it was moved, in metres. The head around it follows smoothly; that part is the mod's own code
// (`face_deform`, which the game runs too). Handles live in the menu as `warp <vertex> <dx> <dy> <dz>` lines (millimetres) beside the Face tab's sliders, so the
// head on the page, Undo and the saved file all read the same lines. Nothing here reads or sends anything about the visitor's computer.
export const REACH = .025;                       // the mod's own limit on one handle (face.rs WARP_REACH), metres
const MAX = 96;                                  // and on how many (WARP_MAX)

/** The `warp` lines of a face text as a Map: vertex -> [dx, dy, dz] in metres. */
export function parse(text) {
  const m = new Map();
  for (const l of text.split('\n')) {
    const w = l.split('#')[0].trim().split(/\s+/);
    if (w[0] !== 'warp' || w.length !== 5) continue;
    const v = +w[1], d = w.slice(2).map(x => +x / 1000);
    if (Number.isInteger(v) && v >= 0 && d.every(Number.isFinite)) m.set(v, d);
  }
  return m;
}
/** A Map of handles as `warp` lines (millimetres); a handle that is back at rest is left out. */
export function lines(map) {
  let s = '', n = 0;
  for (const [v, d] of map) if (d.some(x => Math.abs(x) > 5e-6) && n++ < MAX) s += `warp ${v} ${d.map(x => (x * 1000).toFixed(2)).join(' ')}\n`;
  return s;
}
/** A face text without its `warp` lines. */
export const strip = text => text.split('\n').filter(l => !/^\s*warp\s/.test(l)).join('\n');
/** Whether the text holds a handle. */
export const has = text => parse(text).size > 0;
/** A move kept within the reach. */
export function limit(d) { const n = Math.hypot(...d); return n > REACH ? d.map(x => x * REACH / n) : d; }

/** The nearest triangle the ray (start `o`, unit direction `d`) meets in a mesh: { t, p, v } with v the triangle's corner nearest the hit, or null. */
export function hit(pos, idx, o, d) {
  let best = null;
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
    const e1x = pos[b] - pos[a], e1y = pos[b + 1] - pos[a + 1], e1z = pos[b + 2] - pos[a + 2], e2x = pos[c] - pos[a], e2y = pos[c + 1] - pos[a + 1], e2z = pos[c + 2] - pos[a + 2];
    const px = d[1] * e2z - d[2] * e2y, py = d[2] * e2x - d[0] * e2z, pz = d[0] * e2y - d[1] * e2x, det = e1x * px + e1y * py + e1z * pz;
    if (Math.abs(det) < 1e-14) continue;
    const k = 1 / det, tx = o[0] - pos[a], ty = o[1] - pos[a + 1], tz = o[2] - pos[a + 2], u = (tx * px + ty * py + tz * pz) * k;
    if (u < 0 || u > 1) continue;
    const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (d[0] * qx + d[1] * qy + d[2] * qz) * k;
    if (v < 0 || u + v > 1) continue;
    const t = (e2x * qx + e2y * qy + e2z * qz) * k;
    if (t > 1e-4 && (!best || t < best.t)) best = { t, i, u, v };
  }
  if (!best) return null;
  const w = [1 - best.u - best.v, best.u, best.v], corner = w.indexOf(Math.max(...w));
  return { t: best.t, p: o.map((x, a) => x + d[a] * best.t), v: idx[best.i + corner] };
}

/** The vertex across the head from v (the character's left is -x, the middle is x = 0), found on the head as the game made it; v itself when it is on the middle line. */
export function across(own, v) {
  const x = -own[3 * v], y = own[3 * v + 1], z = own[3 * v + 2];
  if (Math.abs(x) < .0015) return v;                       // on the middle line: its own twin (the head is not exact to the millimetre)
  let best = v, bd = Infinity;
  for (let i = 0; i < own.length; i += 3) { const d = (own[i] - x) ** 2 + (own[i + 1] - y) ** 2 + (own[i + 2] - z) ** 2; if (d < bd) { bd = d; best = i / 3; } }
  return best;
}

/** Wires the editor to the figure canvas. `change(text)` puts a new face text into the menu and the head; `menu.drag(on)` holds the history for a drag.
 *  Returns { set(on), mirror(on), clear(), redraw() }. */
export function attach({ view, menu, figure, change }) {
  const canvas = view.canvas, marks = document.createElement('canvas'); marks.className = 'marks'; marks.setAttribute('aria-hidden', 'true'); document.body.append(marks);
  let on = false, mirror = true, hover = null, drag = null;
  const at = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  // The handle within 12 pixels of the pointer, if any: pressing near one takes that handle, not a new one beside it.
  const near = (e, h) => {
    const [x, y] = at(e); let best = null, bd = 12;
    for (const v of parse(menu.faceText()).keys()) { const [sx, sy, t] = view.project([h.pos[3 * v], h.pos[3 * v + 1], h.pos[3 * v + 2]]), d = Math.hypot(sx - x, sy - y); if (t > 0 && d < bd) { bd = d; best = v; } }
    return best;
  };
  const pick = e => { const h = figure.headNow(); if (!h) return null; const [x, y] = at(e), r = view.ray(x, y), p = hit(h.pos, h.idx, r.o, r.d); return p && { ...p, v: near(e, h) ?? p.v, head: h }; };
  const send = map => change(strip(menu.faceText()).replace(/\n*$/, '\n') + lines(map));
  function redraw() {
    const r = canvas.getBoundingClientRect(), q = devicePixelRatio || 1;
    Object.assign(marks.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', display: on ? '' : 'none' });
    if (!on) return;
    if (marks.width !== Math.round(r.width * q) || marks.height !== Math.round(r.height * q)) { marks.width = Math.round(r.width * q); marks.height = Math.round(r.height * q); }
    const g = marks.getContext('2d'), h = figure.headNow(); g.setTransform(q, 0, 0, q, 0, 0); g.clearRect(0, 0, r.width, r.height); if (!h) return;
    const dot = (v, col, big) => { const [x, y, t] = view.project([h.pos[3 * v], h.pos[3 * v + 1], h.pos[3 * v + 2]]); if (t <= 0) return; g.beginPath(); g.arc(x, y, big ? 8 : 6, 0, 7); g.lineWidth = 2; g.strokeStyle = col; g.stroke(); if (!big) { g.fillStyle = col + '66'; g.fill(); } };
    for (const v of parse(menu.faceText()).keys()) dot(v, '#f0c24a', false);
    if (hover !== null) dot(hover, '#ffffff', true);
  }
  view.after = redraw; addEventListener('resize', redraw);

  // Pressing on the face takes the handle there; pressing beside it turns the head, as it always did.
  canvas.addEventListener('pointerdown', e => {
    if (!on || e.button) return;
    const p = pick(e); if (!p) return;
    e.stopImmediatePropagation(); try { canvas.setPointerCapture(e.pointerId); } catch { /* a stand-in pointer has no capture */ }
    const base = parse(menu.faceText()), twin = mirror ? across(p.head.own, p.v) : null;
    drag = { v: p.v, twin, base, from: [e.clientX, e.clientY], t: p.t, moved: false }; hover = p.v; menu.drag(1);
  }, true);
  canvas.addEventListener('pointermove', e => {
    if (!on) return;
    if (!drag) { const p = pick(e); const v = p ? p.v : null; if (v !== hover) { hover = v; redraw(); } canvas.style.cursor = p ? 'crosshair' : ''; return; }
    const { r, u } = view.basis(), s = view.mpp(drag.t), dx = e.clientX - drag.from[0], dy = e.clientY - drag.from[1], now = new Map(drag.base);
    const move = [0, 1, 2].map(a => (r[a] * dx - u[a] * dy) * s), own = drag.base.get(drag.v) ?? [0, 0, 0];
    let d = limit(own.map((x, a) => x + move[a]));
    if (drag.twin === drag.v) d = [0, d[1], d[2]];                 // on the middle line the two sides are the same handle
    now.set(drag.v, d);
    if (drag.twin !== null && drag.twin !== drag.v) { const was = drag.base.get(drag.twin) ?? [0, 0, 0]; now.set(drag.twin, limit([was[0] - move[0], was[1] + move[1], was[2] + move[2]])); }
    drag.moved = true; send(now);
  });
  const done = () => { if (!drag) return; drag = null; menu.drag(0); redraw(); };
  canvas.addEventListener('pointerup', done); canvas.addEventListener('pointercancel', done);
  canvas.addEventListener('pointerleave', () => { if (!drag && hover !== null) { hover = null; redraw(); } });
  // A double press on a handle takes it away (and its twin).
  canvas.addEventListener('dblclick', e => {
    if (!on) return;
    const h = figure.headNow(), v = h && near(e, h); if (v === null || v === undefined) return;
    const m = parse(menu.faceText()), twin = mirror ? across(h.own, v) : null;
    m.delete(v); if (twin !== null) m.delete(twin); send(m);
  });
  return {
    set(v) { on = !!v; hover = null; canvas.style.cursor = ''; redraw(); },
    mirror(v) { mirror = !!v; },
    clear() { send(new Map()); redraw(); },
    redraw,
  };
}
