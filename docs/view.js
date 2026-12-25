// The 3D view: parts with one colour each, turned with the mouse. Model space: z up, the character looks to -y.
const VS = `#version 300 es
in vec3 p; in vec3 n; uniform mat4 m; uniform vec3 eye; uniform float back; out vec3 N; out vec3 P;
void main(){ N=n; P=p; vec4 a=m*vec4(p,1.), b=m*vec4(p+normalize(p-eye)*back,1.); gl_Position=vec4(a.xy,b.z/b.w*a.w,a.w); }`;
const FS = `#version 300 es
precision highp float; in vec3 N; in vec3 P; uniform vec3 tint, eye; uniform float gloss; uniform vec4 ball; out vec4 o;
void main(){ vec3 V=normalize(eye-P), n=normalize(N); if(dot(n,V)<0.) n=-n;
 vec3 col=tint; if(ball.w>0.){ float a=acos(clamp(-normalize(P-vec3(sign(P.x)*ball.x,ball.yz)).y,-1.,1.)); col=mix(vec3(.02),mix(vec3(.12,.05,.02),vec3(.75,.72,.7),smoothstep(.46,.5,a)),smoothstep(.19,.22,a)); }
 vec3 k=normalize(vec3(-.45,-.8,.75)), f=normalize(vec3(.8,-.45,.15)), r=normalize(vec3(.35,.9,.45));
 float d=max(dot(n,k),0.), wrap=max((dot(n,f)+.35)/1.35,0.), rim=pow(1.-max(dot(n,V),0.),3.)*max(dot(n,r)+.4,0.);
 vec3 sky=mix(vec3(.17,.15,.21),vec3(.36,.36,.42),n.z*.5+.5); float s=pow(max(dot(n,normalize(k+V)),0.),40.)*gloss;
 vec3 c=col*(sky+d*vec3(1.05,.98,.9)+wrap*vec3(.22,.2,.28))+s+rim*vec3(.32,.26,.38);
 c*=.74; o=vec4(pow(min(c*(1.+c*.12)/(1.+c*.42),1.),vec3(1./2.2)),1.); }`;
export class View {
  constructor(canvas, still = false) {
    const gl = this.gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: false }); if (!gl) throw new Error('this browser has no WebGL 2');
    this.canvas = canvas; this.parts = new Map(); this.yaw = .35; this.pitch = .06; this.dist = 3.1; this.at = [0, 0, 0];
    const pr = this.pr = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(pr, x); }
    gl.bindAttribLocation(pr, 0, 'p'); gl.bindAttribLocation(pr, 1, 'n'); gl.linkProgram(pr); this.u = Object.fromEntries(['m', 'tint', 'eye', 'gloss', 'ball', 'back'].map(n => [n, gl.getUniformLocation(pr, n)]));
    if (still) this.draw = () => {}; else { new ResizeObserver(() => this.draw()).observe(canvas); this.mouse(); }
  }
  /** back: how far behind others it is drawn, in metres (skin behind clothes); ball: an eye's middle and size */
  set(key, mesh, col, { gloss = .06, back = 0, ball = [0, 0, 0, 0] } = {}) {
    this.drop(key); if (!mesh) return this.draw(); const gl = this.gl, vao = gl.createVertexArray(), bufs = []; gl.bindVertexArray(vao);
    for (const [i, a] of [[0, mesh.pos], [1, mesh.nrm]]) { const b = gl.createBuffer(); bufs.push(b); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 0, 0); }
    const e = gl.createBuffer(); bufs.push(e); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.idx, gl.STATIC_DRAW); gl.bindVertexArray(null);
    this.parts.set(key, { vao, bufs, n: mesh.idx.length, col, gloss, back, ball, box: mesh.box }); this.draw();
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
  draw() { if (!this.wait) { this.wait = true; requestAnimationFrame(() => { this.wait = false; this.now(); }); } }
  now() {
    const gl = this.gl, c = this.canvas, q = Math.min(devicePixelRatio || 1, 2), w = c.clientWidth * q | 0 || c.width, h = c.clientHeight * q | 0 || c.height; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), f = [sy * cp, cy * cp, -sp], eye = this.at.map((v, i) => v - f[i] * this.dist), r = [cy, -sy, 0], u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
    const F = 1 / Math.tan(.26), A = w / h, n = .02, fa = 20, dot = a => -(a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2]), P = (fa + n) / (fa - n), Q = -2 * fa * n / (fa - n), m = [];
    for (let k = 0; k < 4; k++) { const g = a => k < 3 ? a[k] : dot(a); m.push(F / A * g(r), F * g(u), P * g(f) + (k === 3 ? Q : 0), g(f)); }
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.useProgram(this.pr); gl.uniformMatrix4fv(this.u.m, false, m); gl.uniform3fv(this.u.eye, eye);
    for (const p of this.parts.values()) { gl.uniform3fv(this.u.tint, p.col); gl.uniform1f(this.u.gloss, p.gloss); gl.uniform1f(this.u.back, p.back); gl.uniform4fv(this.u.ball, p.ball); gl.bindVertexArray(p.vao); gl.drawElements(gl.TRIANGLES, p.n, gl.UNSIGNED_INT, 0); } gl.bindVertexArray(null);
  }
}
