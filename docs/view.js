// The 3D view: parts with a colour, patterns, a print and cloth relief, turned with the mouse. Model space: z up, the character looks to -y.
const VS = `#version 300 es
in vec3 p; in vec3 n; in vec2 t; out vec2 T; uniform mat4 m; uniform vec3 eye; uniform float back; uniform vec3 hp, hs; uniform float follow; out vec3 N; out vec3 P;
void main(){ vec3 q=follow>0.?hp+(p-hp)*hs:p; N=n; P=q; T=t; vec4 a=m*vec4(q,1.), b=m*vec4(q+normalize(q-eye)*back,1.); gl_Position=vec4(a.xy,b.z/b.w*a.w,a.w); }`;
const FS = `#version 300 es
precision highp float; in vec3 N; in vec3 P; in vec2 T; uniform vec3 tint, eye, dc[3]; uniform sampler2D l0, l1, l2, l3, print, relief, ramps; uniform vec4 lc[4], how, at; uniform float gloss; uniform vec4 ball, iris, strand; uniform vec3 grade; uniform float irisY, rampOn; out vec4 o;
vec3 lin(vec3 c){ return pow(c,vec3(2.2)); }
void main(){ vec3 V=normalize(eye-P), n=normalize(N); if(dot(n,V)<0.) n=-n;
 vec2 q=T*3.; vec3 col=tint; vec4 a0=texture(l0,q), a1=texture(l1,q), a2=texture(l2,q), a3=texture(l3,q);
 col=how.x>0.?lin(a0.rgb):mix(col,lc[0].rgb,a0.r*lc[0].a); col=mix(col,lc[1].rgb,a1.r*lc[1].a); col=mix(col,lc[2].rgb,a2.r*lc[2].a); col=mix(col,lc[3].rgb,a3.r*lc[3].a);
 vec2 pu=how.z>0.?vec2(.5+(P.x-at.x)*3.912,.5-(P.z-at.y)*3.912):T; vec4 d4=texture(print,pu); float on=how.y>2.?1.:how.y>0.?d4.a:0.; if(how.z>0.&&(any(lessThan(pu,vec2(0.)))||any(greaterThan(pu,vec2(1.)))||N.y>0.)) on=0.;
 col=mix(col,how.y>1.?lin(d4.rgb):mix(mix(dc[0],dc[1],d4.r),dc[2],d4.b),on);
 if(iris.w>0.&&how.y>2.){ vec3 c=d4.rgb*255.; float y=dot(c,vec3(.299,.587,.114)), hi=max(c.r,max(c.g,c.b)), sat=hi>0.?(hi-min(c.r,min(c.g,c.b)))/hi:0.; float hl=clamp((y-200.)/40.,0.,1.)*(1.-clamp((sat-.10)/.15,0.,1.)); float w=d4.a*clamp((y/irisY-.40)/.25,0.,1.)*(1.-hl); col=lin(mix(c,clamp(iris.rgb*255.*(y/irisY),0.,255.),w)/255.); }
 vec3 px=dFdx(P), py=dFdy(P); vec2 ux=dFdx(T), uy=dFdy(T); if(how.w>0.){ vec3 a=cross(py,n), b=cross(n,px), tx=a*ux.x+b*uy.x, ty=a*ux.y+b*uy.y; float big=max(dot(tx,tx),dot(ty,ty)); if(big>0.){ vec2 r=texture(relief,T).rg*2.-1.; n=normalize((tx*r.x+ty*r.y)/sqrt(big)+n*sqrt(max(1.-dot(r,r),.05))); } }
 if(ball.w>0.){ float a=acos(clamp(-normalize(P-vec3(sign(P.x)*ball.x,ball.yz)).y,-1.,1.)); col=mix(vec3(.02),mix(vec3(.12,.05,.02),vec3(.75,.72,.7),smoothstep(.46,.5,a)),smoothstep(.19,.22,a)); }
 vec3 k=normalize(vec3(-.45,-.8,.75)), f=normalize(vec3(.8,-.45,.15)), r=normalize(vec3(.35,.9,.45));
 float d=max(dot(n,k),0.), wrap=max((dot(n,f)+.35)/1.35,0.), rim=pow(1.-max(dot(n,V),0.),3.)*max(dot(n,r)+.4,0.);
 vec3 sky=mix(vec3(.17,.15,.21),vec3(.36,.36,.42),n.z*.5+.5); float s=pow(max(dot(n,normalize(k+V)),0.),40.)*gloss;
 col*=grade;
 if(strand.x>0.){ if(rampOn>0.){ float k=T.y<.55?0.:T.y<.75?1.:T.y<.95?2.:3.; col=lin(texture(ramps,vec2(T.x,(k+.5)/4.)).rgb)*(1.+strand.w*(fract(T.y*13.)-.5)); } else col*=mix(1.-strand.y,1.+strand.z,T.x)*(1.+strand.w*(T.y-.5)); rim*=.3; }
 vec3 c=col*(sky+d*vec3(1.05,.98,.9)+wrap*vec3(.22,.2,.28))+s+rim*vec3(.32,.26,.38);
 c*=.74; o=vec4(pow(min(c*(1.+c*.12)/(1.+c*.42),1.),vec3(1./2.2)),1.); }`;
const UNITS = ['l0', 'l1', 'l2', 'l3', 'print', 'relief', 'ramps'], NONE = { layers: [], pattern: false };
export class View {
  constructor(canvas, still = false) {
    const gl = this.gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: false }); if (!gl) throw new Error('this browser has no WebGL 2');
    this.canvas = canvas; this.parts = new Map(); this.yaw = .35; this.pitch = .06; this.dist = 3.1; this.at = [0, 0, 0];
    const pr = this.pr = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(pr, x); }
    gl.bindAttribLocation(pr, 0, 'p'); gl.bindAttribLocation(pr, 1, 'n'); gl.bindAttribLocation(pr, 2, 't'); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr)); this.u = Object.fromEntries(['m', 'tint', 'eye', 'gloss', 'ball', 'back', 'lc', 'dc', 'how', 'at', 'iris', 'irisY', 'strand', 'rampOn', 'hp', 'hs', 'follow', 'grade', ...UNITS].map(n => [n, gl.getUniformLocation(pr, n)]));
    gl.useProgram(pr); UNITS.forEach((n, i) => gl.uniform1i(this.u[n], i)); this.tex = new WeakMap(); this.s3 = gl.getExtension('WEBGL_compressed_texture_s3tc'); this.rg = gl.getExtension('EXT_texture_compression_rgtc'); this.b7 = gl.getExtension('EXT_texture_compression_bptc');
    this.none = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.none); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    if (still) this.draw = () => {}; else { new ResizeObserver(() => this.draw()).observe(canvas); this.mouse(); }
  }
  // A texture for this card; what it cannot read counts as not there. sRGB is undone in the shader.
  give(t) {
    if (!t) return null; if (this.tex.has(t)) return this.tex.get(t); const { gl, s3, rg, b7 } = this, f = { 71: s3?.COMPRESSED_RGBA_S3TC_DXT1_EXT, 72: s3?.COMPRESSED_RGBA_S3TC_DXT1_EXT, 77: s3?.COMPRESSED_RGBA_S3TC_DXT5_EXT, 78: s3?.COMPRESSED_RGBA_S3TC_DXT5_EXT, 80: rg?.COMPRESSED_RED_RGTC1_EXT, 83: rg?.COMPRESSED_RED_GREEN_RGTC2_EXT, 98: b7?.COMPRESSED_RGBA_BPTC_UNORM_EXT, 99: b7?.COMPRESSED_RGBA_BPTC_UNORM_EXT }[t.fmt]; let x = null;
    if (f) { x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); t.levels.forEach((l, i) => gl.compressedTexImage2D(gl.TEXTURE_2D, i, f, Math.max(1, t.w >> i), Math.max(1, t.h >> i), 0, l)); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, t.levels.length - 1); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
    this.tex.set(t, x); return x;
  }
  /** A 16 x 4 colour table (4 rows of 16 RGB from a strand's root to its tip) as a texture; the same bytes give the same texture. */
  ramp(rgb) {
    const key = rgb.join(); this.ramps ??= new Map(); let t = this.ramps.get(key); if (t) return t; const gl = this.gl, px = new Uint8Array(16 * 4 * 4);
    for (let i = 0; i < 64; i++) { px[4 * i] = rgb[3 * i]; px[4 * i + 1] = rgb[3 * i + 1]; px[4 * i + 2] = rgb[3 * i + 2]; px[4 * i + 3] = 255; }
    t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 16, 4, 0, gl.RGBA, gl.UNSIGNED_BYTE, px);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    if (this.ramps.size > 24) this.ramps.delete(this.ramps.keys().next().value); this.ramps.set(key, t); return t;
  }
  /** back: how far behind others it is drawn, in metres (skin behind clothes); ball: an eye's middle and size; strand: [on, root darker, tip lighter, strand-to-strand tone] for hair, which has its position along the strand in uv.x and a random in uv.y */
  set(key, mesh, col, { gloss = .06, back = 0, ball = [0, 0, 0, 0], look = NONE, strand, follow } = {}) {
    this.drop(key); if (!mesh) return this.draw(); const gl = this.gl, vao = gl.createVertexArray(), bufs = []; gl.bindVertexArray(vao);
    for (const [i, a, n] of [[0, mesh.pos, 3], [1, mesh.nrm, 3], ...(mesh.uv ? [[2, mesh.uv, 2]] : [])]) { const b = gl.createBuffer(); bufs.push(b); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 0, 0); }
    const e = gl.createBuffer(); bufs.push(e); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.idx, gl.STATIC_DRAW); gl.bindVertexArray(null);
    this.parts.set(key, { vao, bufs, n: mesh.idx.length, col, gloss, back, ball, strand, follow, box: mesh.box, ...this.dressed(look, mesh) }); this.draw();
  }
  dressed(look, { box: [l, h], uv }) {
    const ls = look.layers.map(x => [this.give(x.tex), x.col]), print = this.give(look.print), relief = this.give(look.relief), lc = new Float32Array(16), art = look.pattern && !!ls[0]?.[0]; let sheet = true;
    ls.forEach(([t, c], i) => t && lc.set(c, i * 4)); if (look.chest) for (let i = 0; sheet && i < uv.length; i++) sheet = uv[i] <= 1.05;
    return { units: [0, 1, 2, 3].map(i => ls[i]?.[0] ?? null).concat(print, relief), lc, dc: look.printCols ?? new Float32Array(9), how: [+art, print ? look.whole ? 3 : look.printCols ? 1 : 2 : 0, +(!!look.chest && !sheet), +!!relief], at: [(l[0] + h[0]) / 2, l[2] + .68 * (h[2] - l[2]), 0, 0] };
  }
  drop(key) { const p = this.parts.get(key); if (!p) return; this.gl.deleteVertexArray(p.vao); p.bufs.forEach(b => this.gl.deleteBuffer(b)); this.parts.delete(key); this.draw(); }
  frame(z0, z1) { this.at = [0, 0, (z0 + z1) / 2]; this.dist = (z1 - z0) * 2.1; this.draw(); }
  clear() { for (const k of [...this.parts.keys()]) this.drop(k); }
  mouse() {
    const c = this.canvas; let last = null;
    c.addEventListener('pointerdown', e => { last = [e.clientX, e.clientY, e.button || e.shiftKey]; c.setPointerCapture(e.pointerId); });
    c.addEventListener('pointermove', e => { if (!last) return; const dx = e.clientX - last[0], dy = e.clientY - last[1]; last[0] = e.clientX; last[1] = e.clientY; if (last[2]) this.at[2] += dy * this.dist / 1400; else { this.yaw -= dx * .008; this.pitch = Math.max(-.6, Math.min(1.1, this.pitch + dy * .005)); } this.draw(); });
    c.addEventListener('pointerup', () => last = null); c.addEventListener('contextmenu', e => e.preventDefault());
    c.addEventListener('wheel', e => { e.preventDefault(); this.dist = Math.max(.35, Math.min(6, this.dist * Math.exp(e.deltaY * .001))); this.draw(); }, { passive: false });
  }
  /** The camera's axes as unit vectors: forward, right and up, and the eye. */
  basis() {
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), f = [sy * cp, cy * cp, -sp], eye = this.at.map((v, i) => v - f[i] * this.dist), r = [cy, -sy, 0],
      u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
    return { f, eye, r, u };
  }
  /** The picture's size in CSS pixels (a canvas that is not on the page: its own size). */
  size() { const c = this.canvas; return [c.clientWidth || c.width, c.clientHeight || c.height]; }
  /** The ray through the pixel (x, y), CSS pixels from the canvas's corner: its start and a unit direction. */
  ray(x, y) {
    const { f, eye, r, u } = this.basis(), [w, h] = this.size(), F = 1 / Math.tan(.26), a = [(2 * x / w - 1) * (w / h) / F, (1 - 2 * y / h) / F], d = f.map((v, i) => v + r[i] * a[0] + u[i] * a[1]), n = Math.hypot(...d);
    return { o: eye, d: d.map(v => v / n) };
  }
  /** Where the point p lands: [x, y] in CSS pixels and its depth along the view, in metres. */
  project(p) {
    const { f, eye, r, u } = this.basis(), [w, h] = this.size(), F = 1 / Math.tan(.26), q = p.map((v, i) => v - eye[i]), dot = a => a[0] * q[0] + a[1] * q[1] + a[2] * q[2], t = dot(f);
    return [(F / (w / h) * dot(r) / t * .5 + .5) * w, (.5 - F * dot(u) / t * .5) * h, t];
  }
  /** Metres one CSS pixel covers at depth t. */
  mpp(t) { return 2 * t * Math.tan(.26) / this.size()[1]; }
  draw() { if (!this.wait) { this.wait = true; requestAnimationFrame(() => { this.wait = false; this.now(); this.after?.(); }); } }
  now() {
    const gl = this.gl, c = this.canvas, q = Math.min(devicePixelRatio || 1, 2), w = c.clientWidth * q | 0 || c.width, h = c.clientHeight * q | 0 || c.height; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const { f, eye, r, u } = this.basis();
    const F = 1 / Math.tan(.26), A = w / h, n = .02, fa = 20, dot = a => -(a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2]), P = (fa + n) / (fa - n), Q = -2 * fa * n / (fa - n), m = [];
    for (let k = 0; k < 4; k++) { const g = a => k < 3 ? a[k] : dot(a); m.push(F / A * g(r), F * g(u), P * g(f) + (k === 3 ? Q : 0), g(f)); }
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.useProgram(this.pr); gl.uniformMatrix4fv(this.u.m, false, m); gl.uniform3fv(this.u.eye, eye);
    for (const p of this.parts.values()) { gl.uniform3fv(this.u.tint, p.col); gl.uniform4fv(this.u.iris, p.iris ?? [0, 0, 0, 0]); gl.uniform1f(this.u.irisY, p.irisY ?? 1); gl.uniform4fv(this.u.strand, p.strand ?? [0, 0, 0, 0]); gl.uniform1f(this.u.rampOn, p.ramp ? 1 : 0); gl.uniform3fv(this.u.grade, p.grade ?? [1, 1, 1]); gl.uniform1f(this.u.follow, p.follow && this.head ? 1 : 0); if (p.follow && this.head) { gl.uniform3fv(this.u.hp, this.head.p); gl.uniform3fv(this.u.hs, this.head.s); } gl.uniform1f(this.u.gloss, p.gloss); gl.uniform1f(this.u.back, p.back); gl.uniform4fv(this.u.ball, p.ball); gl.uniform4fv(this.u.lc, p.lc); gl.uniform3fv(this.u.dc, p.dc); gl.uniform4fv(this.u.how, p.how); gl.uniform4fv(this.u.at, p.at); p.units.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t ?? this.none); }); gl.activeTexture(gl.TEXTURE0 + 6); gl.bindTexture(gl.TEXTURE_2D, p.ramp ?? this.none); gl.activeTexture(gl.TEXTURE0); gl.bindVertexArray(p.vao); gl.drawElements(gl.TRIANGLES, p.n, gl.UNSIGNED_INT, 0); } gl.bindVertexArray(null);
  }
}
