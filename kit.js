// 两种公用的材质：糖果釉面（有柔光箱倒影和亮边）、漩涡（光环和洞口里转动的光）。
import * as T from './vendor/three.module.min.js';

const END = '\n#include <colorspace_fragment>\n';
/* 不参与泛光：大块浅色牌子上的字才不会被冲淡。原理是把画面的透明通道写低，提亮那一步会跳过 */
export const crisp = m => Object.assign(m, { blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor });
export const candy = (a, b, o = {}) => new T.ShaderMaterial({ transparent: !!o.clear, depthTest: o.depthTest ?? true, depthWrite: o.depthWrite ?? true, side: o.side ?? T.FrontSide,
  uniforms: { a: { value: new T.Color(a) }, b: { value: new T.Color(b) }, al: { value: 1 }, hot: { value: 0 }, hc: { value: new T.Color('#ffffff') } },
  vertexShader: `varying vec3 n, w, o; void main(){ vec4 p = vec4(position, 1.); vec3 m = normal;
  #ifdef USE_INSTANCING
  p = instanceMatrix * p; m = mat3(instanceMatrix) * m;
  #endif
  o = position; n = normalize(mat3(modelMatrix) * m); p = modelMatrix * p; w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,
  fragmentShader: `uniform vec3 a, b, hc; uniform float al, hot; varying vec3 n, w, o;
void main(){ vec3 N = normalize(n), V = normalize(cameraPosition - w); if (!gl_FrontFacing) N = -N; vec3 L = reflect(-V, N); float f = pow(1. - clamp(dot(N, V), 0., 1.), 2.6);
  float up = N.y * .5 + .5; vec3 c = mix(a, b, smoothstep(.1, .95, 1. - up)); c *= .8 + .28 * up;                                     // 上亮下暗，两种颜色过渡
  float box = smoothstep(.45, .62, L.y) * smoothstep(.98, .9, L.y) * smoothstep(-.75, -.45, L.x) * smoothstep(.75, .45, L.x), strip = smoothstep(.82, .9, L.x) * smoothstep(-.35, .1, L.y); // 柔光箱和侧灯的倒影
  c = mix(c, vec3(1.), box * .62 + strip * .3 + f * .55); c = mix(c, hc, hot); gl_FragColor = vec4(c, al);${END} }` });

export const swirl = (a, b, o = {}) => new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { a: { value: new T.Color(a) }, b: { value: new T.Color(b) }, t: { value: 0 }, al: { value: 1 }, hot: { value: 0 } },
  vertexShader: 'varying vec2 q; void main(){ q = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `uniform vec3 a, b; uniform float t, al, hot; varying vec2 q;
void main(){ float d = length(q), h = atan(q.y, q.x); if (d > 1.) discard; float s = .5 + .5 * sin(h * 3. + log(d + .06) * 5.5 + t * 4.2), s2 = .5 + .5 * sin(h * 5. - log(d + .05) * 8. + t * 6.);
  vec3 c = mix(a, b, clamp(s * .75 + d * .35, 0., 1.)); c = mix(c, vec3(1.), pow(s, 6.) * .55 + pow(s2, 10.) * .5 + smoothstep(.42, .0, d) * .9); c = mix(c, vec3(1.), hot * .7);
  c = pow(c, vec3(1.25)); float e = ${o.deep ? 'mix(.95, 1., d)' : 'smoothstep(1., .9, d) * (.72 + .28 * s)'}; gl_FragColor = vec4(c, clamp(e + hot * .5, 0., 1.) * al);${END} }` });

/* 答案牌：带色边的圆角牌，四个字以内一行，再长分两行 */
const plateG = new T.PlaneGeometry(5.4, 3.04);
export const plate = (to, a) => { const c = document.createElement('canvas'); c.width = 512; c.height = 288; const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; const m = new T.Mesh(plateG, crisp(new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false, fog: false }))); m.frustumCulled = false; m.renderOrder = 9; to.add(m); return { c, t, m, a, text: null }; };
export const paintPlate = (s, text, FS) => {
  s.text = text; const q = s.c.getContext('2d'), n = text.length; q.clearRect(0, 0, 512, 288); if (!n) return void (s.t.needsUpdate = true); const cut = n > 4 ? Math.ceil(n / 2) : n, rows = [text.slice(0, cut), text.slice(cut)].filter(Boolean), f = Math.min(rows.length > 1 ? 118 : 128, 440 / cut); q.font = `900 ${f}px ${FS}`; q.textAlign = 'center'; q.textBaseline = 'middle';
  const w = Math.max(...rows.map(r => q.measureText(r).width)) + 64, h = rows.length * f * 1.02 + 34, y0 = 268 - h; q.fillStyle = s.a; q.beginPath(); q.moveTo(226, 262); q.lineTo(286, 262); q.lineTo(256, 287); q.fill(); q.beginPath(); q.roundRect(256 - w / 2, y0, w, h, Math.min(56, h / 2)); q.fill(); const g = q.createLinearGradient(0, y0, 0, y0 + h); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#ffeaf3'); q.fillStyle = g; q.beginPath(); q.roundRect(256 - w / 2 + 9, y0 + 9, w - 18, h - 18, Math.min(48, h / 2 - 9)); q.fill();
  q.fillStyle = '#4a0f35'; rows.forEach((r, i) => q.fillText(r, 256, y0 + 21 + f * (i * 1.02 + .54))); s.t.needsUpdate = true;
};
