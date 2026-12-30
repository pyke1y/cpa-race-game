// 球：每种一个造型，颜色另选。造型在着色器里按方向算出高低和花纹，放多大都清楚，换球不用重新画图。
import * as T from './vendor/three.module.min.js';

/* 键（存档和战书里用，顺序不能动）、名字、默认颜色、飞到第几层解锁、怎么动：滚、自转、脸朝镜头 */
export const LOOKS = [
  { key: '', name: '琉璃', tint: 0 }, { key: 'mint', name: '钻石', tint: 3, lv: 2 }, { key: 'night', name: '星球', tint: 5, lv: 3, move: 'turn' }, { key: 'candy', name: '糖果', tint: 1, lv: 5 }, { key: 'onyx', name: '金甲', tint: 6, lv: 7 },
  { key: 'gold', name: '满分金', tint: 2, fixed: true }, { key: 'cat', name: '招财猫', tint: 1, move: 'face' }, { key: 'puff', name: '足球', tint: 5 }, { key: 'dice', name: '骰子', tint: 2 }, { key: 'felt', name: '网球', tint: 3 }, { key: 'yarn', name: '毛线', tint: 4 },
];
export const TINTS = [['粉', '#ff5f9a', '#b48cf5'], ['珊瑚', '#ff7660', '#ffc27a'], ['琥珀', '#ffa92b', '#ff8a6e'], ['薄荷', '#33c497', '#7cc6f5'], ['天蓝', '#409ff2', '#8fd6ff'], ['紫', '#8a5fee', '#5fa8f5'], ['墨', '#4a3350', '#ffc65a'], ['珍珠', '#f3dbe8', '#ff9fc3']]; // 名字、主色、副色
export const lookAt = key => LOOKS.find(l => l.key === key) || LOOKS[0];

export const RB = 1.15;
const SHAPE = `
uniform int K; uniform vec3 P[32]; float Q = 1.;
vec3 desc(vec3 p){ p = abs(p); if (p.x < p.y) p.xy = p.yx; if (p.y < p.z) p.yz = p.zy; if (p.x < p.y) p.xy = p.yx; return p; }
vec3 patchOf(vec3 d){ float a = -1., b = -1., id = 0.; for (int i = 0; i < 32; i++) { float v = dot(d, P[i]) * (i < 12 ? .97418 : 1.); if (v > a) { b = a; a = v; id = float(i); } else if (v > b) b = v; } return vec3(a, a - b, id); }
float seam(vec3 d){ vec3 g = vec3(2.1 * d.y, 2.1 * d.x, 1.); float f = d.z + 2.1 * d.x * d.y; g -= d * dot(g, d); return abs(f) / max(length(g), .3); }
float star(vec3 d){ int j = 0; float a = -1.; for (int i = 0; i < 12; i++) { float v = dot(d, P[i]); if (v > a) { a = v; j = i; } } vec3 n = P[j], u = normalize(cross(n, abs(n.y) < .6 ? vec3(0., 1., 0.) : vec3(1., 0., 0.))), w = cross(n, u); vec2 q = vec2(dot(d, u), dot(d, w)) / a; float r = length(q), h = abs(mod(atan(q.y, q.x) + .62832, 1.25664) - .62832); return (r * cos(h) + r * sin(h) * 2.05 - .37) / 2.1; }
vec2 yarn(vec3 d){ float a = sin(d.x * 3.1 + d.y * 2.3 + .4), b = sin(d.y * 3.4 - d.z * 2.6 + 1.9), c = sin(d.z * 3.2 + d.x * 2.2 + 3.7); vec3 n = a > b && a > c ? vec3(.36, .8, .48) : b > c ? vec3(-.62, .3, .72) : vec3(.74, -.46, .49); return vec2(asin(clamp(dot(d, normalize(n)), -1., 1.)) * 7.2, a > b && a > c ? a - max(b, c) : b > c ? b - max(a, c) : c - max(a, b)); }
float pip(vec3 d){ vec3 p = abs(d); vec2 q; float n; if (p.x > p.y && p.x > p.z) { q = d.yz / p.x; n = d.x > 0. ? 1. : 6.; } else if (p.y > p.z) { q = d.xz / p.y; n = d.y > 0. ? 2. : 5.; } else { q = d.xy / p.z; n = d.z > 0. ? 3. : 4.; }
  float r = 9., o = .44; if (mod(n, 2.) > .5) r = length(q) - (n < 2. ? .1 : 0.); if (n > 1.5) r = min(r, min(length(q - o), length(q + o))); if (n > 3.5) r = min(r, min(length(q - vec2(o, -o)), length(q + vec2(o, -o)))); if (n > 5.5) r = min(r, min(length(q - vec2(o, 0.)), length(q + vec2(o, 0.)))); return r; }
float H(vec3 d){
  if (K == 1) { vec3 s = desc(d); return .93 / dot(s, vec3(.826, .521, .2157)); }
  if (K == 2) return .8;
  if (K == 3) { float w = length(d.xz), s = abs(sin((atan(d.z, d.x) + d.y * 1.5) * 4.)); return .945 + mix(.07 * s, .085 * sqrt(s + .003), Q) * smoothstep(0., .5, w) + .04 * (1. - smoothstep(0., .5, w)); }
  if (K == 4) { vec3 s = desc(d); float c = dot(s, vec3(.57735)); return .985 + Q * (.04 * smoothstep(.15, .1, s.z) - .025 * smoothstep(.035, 0., abs(s.z - .165)) + .05 * smoothstep(.972, .984, c)); }
  if (K == 5) return .985 + Q * .05 * smoothstep(.026, -.026, star(d));
  if (K == 7) { vec3 v = patchOf(d); return .955 + mix(.05 * smoothstep(0., .22, v.y), .06 * pow(smoothstep(0., .13, v.y), .55), Q); }
  if (K == 8) { vec3 p = abs(d); return .85 / pow(dot(p * p, p * p), .25) - Q * .035 * smoothstep(.17, .1, pip(d)); }
  if (K == 9) return 1. - Q * .045 * smoothstep(.085, .04, seam(d)) + .006 * Q * sin(d.x * 61.) * sin(d.y * 57.) * sin(d.z * 59.);
  if (K == 10) { vec2 y = yarn(d); return .985 + Q * (.05 * sqrt(abs(cos(y.x * 3.14159))) - .05) - Q * .02 * smoothstep(.12, 0., y.y); }
  return 1.; }`;
const VERT = `uniform float grow; varying vec3 vD, vN, vW, vE;
${SHAPE}
void main(){ vec3 p = position, d = normalize(position); vD = K < 0 ? position : d; vN = normalize(mat3(modelMatrix) * normal); Q = 0.; if (K >= 0) p = d * (H(d) + grow) * ${RB}; else p += normal * grow; vE = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz / ${RB};
  vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FRAG = `uniform mat4 mw; uniform vec3 a, b, fogColor; uniform float al, grow, dim, fogDensity; varying vec3 vD, vN, vW, vE;
${SHAPE}
float ln(float v, float w){ float f = fwidth(v) + .0001; return 1. - smoothstep(w - f, w + f, v); }
vec4 glass(vec3 d, vec3 r){ r = refract(r, d, .7); float L = -2. * dot(r, d), st = L / 26., A = 0.; vec3 c = vec3(0.); // 琉璃：视线折进球里，一步步穿过拧着的彩带
  for (int i = 0; i < 26; i++) { vec3 q = d + r * st * (float(i) + .5 + (fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) - .5) * .8); float R = length(q.xz), e = sqrt(max(0., 1. - q.y * q.y)) * .78, h = atan(q.z, q.x) + q.y * 2.1, v = abs(sin(h * 1.5)) * R, m = smoothstep(.2, .03, v) * smoothstep(e, e - .16, R) * .42; vec3 k = mix(vec3(1.), sin(h * .75) > 0. ? a : b, smoothstep(.02, .3, R)); c += (1. - A) * m * k; A += (1. - A) * m; }
  vec3 g = mix(mix(vec3(1.), a, .22), a, smoothstep(2., .3, L) * .75); return vec4(c + g * (1. - A), A); }
void main(){
  if (grow > 0.) { vec3 o = mix(a * .52 + vec3(.05, .0, .05), vec3(.72, .52, .68), dim); float g = 1. - exp(-pow(fogDensity * distance(vW, cameraPosition), 2.)); gl_FragColor = vec4(mix(o, fogColor, g), al);
#include <colorspace_fragment>
  return; }
  vec3 d = K < 0 ? vD : normalize(vD), N = vN; float px = length(fwidth(d)); Q = smoothstep(.05, .012, px);
  float gloss = 1., metal = 0., ao = 1.; vec3 c = a, cream = vec3(1., .93, .9);
  if (K == 1 || K == 3 || K == 4 || K == 5 || K >= 7) { vec3 t = normalize(cross(d, abs(d.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.))), u = cross(d, t); float e = max(.006, px * .7); vec3 p0 = d * H(d), d1 = normalize(d + t * e), d2 = normalize(d + u * e); N = normalize(cross(d1 * H(d1) - p0, d2 * H(d2) - p0)); if (dot(N, d) < 0.) N = -N; N = mat3(mw) * N; }
  N = normalize(N); vec3 V = normalize(cameraPosition - vW); if (!gl_FrontFacing) N = -N; vec3 L = reflect(-V, N); float f = pow(1. - clamp(dot(N, V), 0., 1.), 2.6), up = N.y * .5 + .5;
  if (K == 0) { c = glass(d, normalize(d - vE)).rgb; }
  else if (K == 1) { vec3 s = desc(d), g = sign(d); float id = fract(sin(dot(g, vec3(3.1, 7.7, 13.3)) + step(abs(d.x), abs(d.y)) * 5.1 + step(abs(d.y), abs(d.z)) * 9.3 + step(abs(d.z), abs(d.x)) * 2.7) * 43.7), e = min(min(s.x - s.y, s.y - s.z), s.z); c = mix(mix(a, b, id * .75), vec3(1.), .12 + .5 * pow(fract(id * 7.3 + dot(L, vec3(.6, .9, .4)) * .8), 5.)) * (.8 + .34 * id); c = mix(c, vec3(1.), ln(e, .012) * .75 * Q); }
  else if (K == 2) { float y = d.y + .05 * sin(atan(d.z, d.x) * 3. + d.y * 8.), s = .5 + .5 * sin(y * 13. + sin(y * 5.) * 1.4); c = mix(a * .82, mix(a, b, .6), s); c = mix(c, vec3(1.), smoothstep(.86, 1., s) * .35 + ln(length(vec2(d.y + .28, abs(sin(atan(d.z, d.x) * .5 + .4)) * .8)), .13) * .5); gloss = .55; }
  else if (K == 3) { float s = sin((atan(d.z, d.x) + d.y * 1.5) * 4.), w = length(d.xz); c = mix(a, cream, smoothstep(-fwidth(s), fwidth(s), s)); c = mix(c, mix(a, b, .5), ln(w, .2)); ao = mix(1., smoothstep(0., .22, abs(s)) * .3 + .7, smoothstep(.15, .4, w)); }
  else if (K == 4) { vec3 s = desc(d); float g = max(ln(s.z, .13), smoothstep(.976, .98, dot(s, vec3(.57735)))); vec3 gold = mix(vec3(1., .56, .16), vec3(1., .8, .42), up); c = mix(a, gold, g); metal = g; ao = 1. - .45 * smoothstep(.035, 0., abs(s.z - .15)); }
  else if (K == 5) { float s = star(d); c = mix(vec3(1., .54, .12), vec3(1., .83, .45), smoothstep(.02, -.02, s)); metal = 1.; ao = 1. - .22 * smoothstep(.05, 0., abs(s - .02)); }
  else if (K == 6) { vec2 q = d.xy / (1. + d.z); vec3 ink = vec3(.2, .03, .1); c = vec3(1., .955, .92); float m = max(ln(length((q - vec2(.52, .58)) * vec2(1., .85)), .4), ln(length((d - normalize(vec3(-.5, .4, -.8))) * .8), .42)); m = max(m, ln(length(d - normalize(vec3(.7, -.3, -.6))), .4)); c = mix(c, a, m); gloss = .7;
    if (d.z > -.2) { vec2 e = vec2(abs(q.x), q.y), k = e - vec2(.27, .06); c = mix(c, vec3(1., .5, .6), .55 * smoothstep(.16, .05, length((e - vec2(.46, -.12)) * vec2(1., 1.35)))); float i = ln(abs(length(k) - .1), .021) * step(0., k.y + .01); i = max(i, ln(length(e - vec2(.055, -.17) ) < .001 ? 0. : abs(length(e - vec2(.055, -.155)) - .055), .015) * step(e.y, -.15)); i = max(i, max(ln(abs(e.y + .06 - (e.x - .6) * .12), .011), ln(abs(e.y + .17 + (e.x - .6) * .12), .011)) * step(.52, e.x) * step(e.x, .82)); c = mix(c, ink, i); c = mix(c, vec3(.95, .3, .45), ln(length((q - vec2(0., -.125)) * vec2(1., 1.4)), .045)); } }
  else if (K == 7) { vec3 v = patchOf(d); c = v.z < 11.5 ? a : vec3(1., .96, .97); ao = .62 + .38 * smoothstep(0., .05, v.y); gloss = .8; }
  else if (K == 8) { float r = pip(d); c = mix(a, vec3(1.), ln(r, .135)); ao = 1. - .25 * smoothstep(.05, 0., abs(r - .15)); }
  else if (K == 9) { float s = seam(d); c = mix(mix(a, vec3(1.), .1 + .1 * Q * sin(d.x * 43. + d.z * 31.) * sin(d.y * 47.)), vec3(1.), ln(s, .06)); gloss = .12; ao = 1. - .22 * smoothstep(.06, 0., abs(s - .085)); }
  else if (K == 10) { vec2 y = yarn(d); float s = abs(cos(y.x * 3.14159)); c = mix(a, mix(a, vec3(1.), .42), s * (.7 + .3 * sin(y.x * 25. + (d.x + d.y - d.z) * 38.) * Q)); ao = mix(1., .6 + .4 * smoothstep(0., .5, s), Q) * (.78 + .22 * smoothstep(0., .1, y.y)); gloss = .1; }
  else if (K == -2) { float r = length(d.xz) / ${RB}; c = mix(mix(b, vec3(1.), .5), mix(a, b, .7), .5 + .5 * sin(r * 62.)); gloss = .8; }
  c *= (.76 + .34 * up) * ao;
  float box = smoothstep(.45, .62, L.y) * smoothstep(.98, .9, L.y) * smoothstep(-.75, -.45, L.x) * smoothstep(.75, .45, L.x), strip = smoothstep(.82, .9, L.x) * smoothstep(-.35, .1, L.y); // 柔光箱和侧灯的倒影
  if (metal > 0.) c = mix(c, c * (.62 + .75 * smoothstep(-.35, .5, L.y)) + vec3(.16, .1, .04) * smoothstep(.1, .9, L.y), metal);
  c = mix(c, vec3(1.), clamp((box * .6 + strip * .28) * gloss + f * (.22 + .3 * gloss), 0., 1.));
  c = mix(c, mix(vec3(.86, .7, .82), vec3(.97, .88, .95), up), dim * .92);
  float g = 1. - exp(-pow(fogDensity * distance(vW, cameraPosition), 2.)); gl_FragColor = vec4(mix(c, fogColor, g), al * (al < .99 ? 1. : .55));
#include <colorspace_fragment>
}`;

const PT = []; { const f = (1 + 5 ** .5) / 2, S = [-1, 1], push = (...v) => PT.push(new T.Vector3(...v).normalize()); for (const s of S) for (const t of S) { push(0, s, t * f); push(s, t * f, 0); push(t * f, 0, s); } for (const s of S) for (const t of S) { push(s / f, 0, t * f); push(t * f, s / f, 0); push(0, t * f, s / f); } for (const s of S) for (const t of S) for (const u of S) push(s, t, u); } // 前 12 个是五边形中心，后 20 个是六边形中心
const body = new T.SphereGeometry(RB, 96, 64);
const saturn = new T.LatheGeometry(Array.from({ length: 17 }, (_, i) => { const h = i / 16 * Math.PI * 2; return new T.Vector2(RB * (1.01 + Math.cos(h) * .115), RB * Math.sin(h) * .022); }), 72);
const ear = (r, h, z) => { const g = new T.LatheGeometry(Array.from({ length: 13 }, (_, i) => { const k = i / 12; return new T.Vector2(r * Math.pow(1 - k, .72) + .0001, h * k); }), 28); g.scale(1, 1, z); return g; }, earG = ear(.46, .74, .5), earIn = ear(.3, .52, .3);

/* 一颗球的造型。wear 换样子，alpha 淡入淡出，lock 还没解锁 */
export const makeModel = to => {
  const obj = new T.Group(), all = []; let kind = -9, extra = []; to.add(obj);
  const shared = { P: { value: PT }, a: { value: new T.Color() }, b: { value: new T.Color() }, al: { value: 1 }, dim: { value: 0 }, fogColor: { value: new T.Color() }, fogDensity: { value: 0 } };
  const part = (geo, k, grow, own = {}) => {
    const mat = new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, fog: true, side: grow ? T.BackSide : T.FrontSide, uniforms: { ...shared, K: { value: k }, grow: { value: grow }, mw: { value: null }, ...own } }), m = new T.Mesh(geo, mat); mat.uniforms.mw.value = m.matrixWorld; obj.add(m); all.push(m); return m;
  };
  const core = [part(body, 0, 0), part(body, 0, .045)];
  const add2 = (geo, k, place, own) => [0, .045].forEach(g => { const m = part(geo, k, g, own); place(m); extra.push(m); });
  const m = {
    obj, key: '', tint: 0, move: 'roll',
    wear(key, tint) {
      const l = lookAt(key), k = LOOKS.indexOf(l), t = TINTS[tint] || TINTS[l.tint]; m.key = key; m.tint = tint; m.move = l.move || 'roll'; shared.a.value.set(t[1]); shared.b.value.set(t[2]); if (k === kind) return; kind = k; core.forEach(c => c.material.uniforms.K.value = k);
      extra.forEach(e => { obj.remove(e); e.material.dispose(); all.splice(all.indexOf(e), 1); }); extra = [];
      if (key === 'night') add2(saturn, -2, () => {});
      if (key === 'cat') for (const s of [-1, 1]) { const set = z => e => { e.position.set(s * .62, .72, z); e.rotation.set(z ? .1 : 0, 0, -s * .5); }; add2(earG, -1, set(0), s > 0 ? {} : { a: { value: new T.Color('#fff4ec') } }); const i = part(earIn, -1, 0, { a: { value: new T.Color('#ff9ab8') } }); set(.13)(i); extra.push(i); }
      m.alpha(shared.al.value);
    },
    alpha(k) { shared.al.value = k; for (const e of all) { e.material.transparent = k < .99; e.visible = !(e.material.side === T.BackSide && k < .98); } },
    lock(v) { shared.dim.value = v ? 1 : 0; },
  };
  return m;
};
const X = new T.Vector3(1, 0, 0), Z = new T.Vector3(0, 0, 1), q0 = new T.Quaternion(), e0 = new T.Euler();
/* 滚一小步。w 每秒转多少弧度，side 这一帧横着走了多远 */
export const roll = (m, w, side, dt) => {
  const o = m.obj.quaternion, a = m.a = (m.a || 0) + w * dt, q = m.q ||= new T.Quaternion();
  if (m.move === 'face') o.setFromEuler(e0.set(-.42 + Math.sin(a) * .13, Math.sin(a * .6) * .16, Math.cos(a * .8) * .1 - side * .6));
  else if (m.move === 'turn') o.setFromEuler(e0.set(.34, 0, -.36 + Math.sin(a * .3) * .06)).multiply(q0.setFromAxisAngle(e0.up ||= new T.Vector3(0, 1, 0), a * .7));
  else o.copy(q.premultiply(q0.setFromAxisAngle(X, -w * dt)).premultiply(q0.setFromAxisAngle(Z, -side / RB)).normalize());
};

/* 流光环：以前答错的题又来了，两道细细的光绕着球转 */
export const makeHalo = to => {
  const g = new T.Group(), k = { value: 0 }, t = { value: 0 }; to.add(g); let want = 0;
  [[.5, .34, 0], [-.62, -.5, .37]].forEach(([x, z, o]) => {
    const m = new T.Mesh(new T.TorusGeometry(RB * 1.36, .052, 8, 120), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { k, t, o: { value: o } },
      vertexShader: 'uniform float k, t, o; varying float v; void main(){ v = pow(fract(uv.x - t + o), 2.6); vec3 c = vec3(normalize(position.xy) * ' + (RB * 1.36).toFixed(4) + ', 0.); gl_Position = projectionMatrix * modelViewMatrix * vec4((c + (position - c) * (.15 + v)) * (1.35 - .35 * k), 1.); }',
      fragmentShader: 'uniform float k; varying float v; void main(){ vec3 c = mix(vec3(.42, .24, .95), vec3(1., .93, 1.), smoothstep(.55, 1., v)); gl_FragColor = vec4(c, v * k * .95);\n#include <colorspace_fragment>\n}' }));
    m.rotation.set(Math.PI / 2 + x, z, 0); m.renderOrder = 4; g.add(m);
  });
  g.visible = false; return { set(v) { want = v ? 1 : 0; }, step(dt) { k.value += (want - k.value) * (1 - Math.exp(-6 * dt)); t.value = (t.value + dt * .62) % 1; g.visible = k.value > .02; } };
};
