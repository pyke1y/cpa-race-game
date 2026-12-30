// 华丽的部分：尾流丝带、粒子、冲击波、破风锥。全部在显卡上算，每帧只传几十个点。
import * as T from './vendor/three.module.min.js';

const SEG = 48, PN = 520, RINGS = 6, R0 = 1.15;
const BEND = 'gl_Position = projectionMatrix * mv;';
const PAL = `uniform vec3 pal[5]; vec3 hue(float x){ x = fract(x) * 5.; int i = int(x); float f = smoothstep(0., 1., fract(x)); vec3 a = i == 0 ? pal[0] : i == 1 ? pal[1] : i == 2 ? pal[2] : i == 3 ? pal[3] : pal[4]; vec3 b = i == 0 ? pal[1] : i == 1 ? pal[2] : i == 2 ? pal[3] : i == 3 ? pal[4] : pal[0]; return mix(a, b, f); }`;
const END = '\n#include <colorspace_fragment>\n';
const lin = c => new T.Color(c);

export const makeFx = scene => {
  const fq = new T.Quaternion(), fw = new T.Vector3(), up = new T.Vector3(0, 1, 0); // 球所在路面的朝向，粒子按它往后洒
  const u = { t: { value: 0 }, boost: { value: 0 }, rain: { value: 0 }, wide: { value: 1 }, wide2: { value: 1 }, uP: { value: Array.from({ length: SEG }, () => new T.Vector3()) }, uU: { value: Array.from({ length: SEG }, () => new T.Vector3(0, 1, 0)) }, cA: { value: lin('#ff5f9a') }, cB: { value: lin('#b48cf5') }, px: { value: 800 }, pal: { value: ['#ff5c9e', '#ff9f7a', '#ffc987', '#7cbff5', '#9b6cf2'].map(lin) } };
  const mat = (vs, fs, uniforms = u) => new T.ShaderMaterial({ uniforms, vertexShader: 'uniform float t, boost, wide;\n' + vs, fragmentShader: 'uniform float t, boost, rain, wide2; uniform vec3 cA, cB;\n' + PAL + fs, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor });
  const add = (geo, m, order) => { const o = new T.Mesh(geo, m); o.frustumCulled = false; o.renderOrder = order; scene.add(o); return o; };

  /* 尾流：一条贴地的彗尾，加三条绕着球拧成麻花的丝带 */
  const pos = [], ix = [];
  const SUB = 4, ROW = (SEG - 1) * SUB + 1; // 每两个路径点之间再细分，拧起来才圆顺
  for (let k = 0; k < 4; k++) for (let i = 0; i < ROW; i++) { pos.push(i / SUB, -1, k, i / SUB, 1, k); if (i) { const a = (k * ROW + i) * 2; ix.push(a - 2, a - 1, a, a - 1, a + 1, a); } }
  const rg = new T.BufferGeometry(); rg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); rg.setIndex(ix);
  const ribbon = add(rg, mat(`uniform vec3 uP[${SEG}], uU[${SEG}]; varying vec3 q; varying float face;
void main(){ int i = min(int(position.x + .001), ${SEG - 2}); float fr = position.x - float(i); face = 1.; float a = position.x / ${SEG - 1}., k = position.z; vec3 A = uP[max(i - 1, 0)], B = uP[i], C = uP[i + 1], D = uP[min(i + 2, ${SEG - 1})], p = B + .5 * fr * (C - A + fr * (2. * A - 5. * B + 4. * C - D + fr * (3. * (B - C) + D - A))), d = mix(uP[i + 1] - uP[max(i - 1, 0)], uP[min(i + 2, ${SEG - 1})] - uP[i], fr); float L = length(d); d = L > 1e-4 ? d / L : vec3(0., 0., 1.);
  vec3 U = mix(uU[i], uU[i + 1], fr), s = normalize(cross(U, d) + vec3(1e-5)), n = cross(d, s), o = p; q = vec3(a, position.y, k);
  if (k < .5) { p += s * position.y * wide * mix(1.1 + boost * 1.3, .3 + boost * 1.9, a); p -= n * ${R0 - 0.09}; }
  else { float w = (k - 1.) * 2.0944 + a * (5.5 + boost * 3.) - t * (5. + boost * 9.), r = (1.32 + boost * .75) * wide * smoothstep(0., .14, a) * (1. - a * .4) + .15; vec3 out1 = s * cos(w) + n * sin(w); p += out1 * r; face = abs(dot(normalize(cameraPosition - p), out1)); p += (n * cos(w) - s * sin(w)) * position.y * wide * (.16 + boost * .42) * (1. - a * .5); float dip = -${R0 - 0.14} - dot(p - o, n); p += n * .5 * (dip + sqrt(dip * dip + .5)); }
  vec4 mv = viewMatrix * vec4(p, 1.); ${BEND} }`, `varying vec3 q; varying float face;
void main(){ float a = q.x, v = q.y, e = 1. - v * v, R = clamp(rain + boost * .42, 0., 1.); vec3 c; float al;
  if (q.z < .5) { // 薄纱：底色很淡，亮的是里面一根根发丝光
    float w = sin(a * 6. - t * 5.) * .16 * a, x = v + w, h1 = pow(.5 + .5 * sin(x * 21. + sin(a * 7. - t * 6.)), 14.), h2 = pow(.5 + .5 * sin((v - w * .7) * 37. - a * 3. + t * 3.), 22.), veil = .5 + .5 * sin(x * 5. - a * 8. + t * 5.);
    c = mix(mix(cA, cB, smoothstep(0., .8, a + v * .25)), hue(v * .3 + .5 - a * .3 + t * .12), R); c = mix(c, vec3(1.), (h1 + h2) * .55);
    al = smoothstep(0., .8, e) * smoothstep(0., .07, a) * pow(1. - a, 1.4) * (.13 + .3 * veil + .34 * h1 + .24 * h2) * (.7 + boost * .75) * (.6 + wide2 * .4); }
  else { // 丝带：中间近乎全透，只有两条边缘发亮
    float rim = smoothstep(.72, .93, abs(v)) * smoothstep(1., .95, abs(v)), sheen = pow(.5 + .5 * sin(a * 16. - t * 8. + q.z * 2.), 5.);
    c = mix(mix(cA, cB, fract(q.z * .37) * .7 + a * .4), hue(q.z * .21 + a * .4 - t * .15), R); c = mix(c, vec3(1.), .06 + sheen * .4);
    al = smoothstep(0., .14, a) * pow(1. - a, 1.5) * (.14 + rim * .85 + sheen * .28 * e) * (.45 + boost * .75) * (.5 + wide2 * .5) * smoothstep(.02, .5, face); }
  al = clamp(al, 0., 1.); gl_FragColor = vec4(c * al, al * .82);${END} }`), 5);

  // 走过的路：按弧长取点，速度变化时丝带不会抖
  const hist = []; let len = 6;
  const node = () => { const v = new T.Vector3(); v.up = new T.Vector3(0, 1, 0); return v; };
  const reset = p => { hist.length = 0; for (let i = 0; i < 40; i++) { const v = node(); v.set(0, 0, i * .8).applyQuaternion(fq).add(p); v.up.copy(up); hist.push(v); } };
  const trail = (p, want, dt) => {
    if (!hist.length || hist[0].distanceToSquared(p) > 225) reset(p); else if (hist[0].distanceToSquared(p) > .16) { const o = hist.length > 90 ? hist.pop() : node(); o.up.copy(up); hist.unshift(o.copy(p)); }
    len += (want - len) * (1 - Math.exp(-5 * dt)); const st = len / (SEG - 1), P = u.uP.value, Q = u.uU.value; P[0].copy(p); Q[0].copy(up); let a = p, b = hist[0], j = 0, seg = a.distanceTo(b), done = 0;
    for (let i = 1; i < SEG; i++) { const want2 = i * st; while (done + seg < want2 && j < hist.length - 1) { done += seg; a = hist[j]; b = hist[++j]; seg = a.distanceTo(b); } P[i].lerpVectors(a, b, seg > 1e-5 ? Math.min(1, (want2 - done) / seg) : 0); Q[i].copy(b.up); }
  };

  /* 粒子：出生时写一次，之后的飞行全由着色器推算 */
  const A = { position: new T.BufferAttribute(new Float32Array(PN * 3), 3), vel: new T.BufferAttribute(new Float32Array(PN * 4), 4), life: new T.BufferAttribute(new Float32Array(PN * 4).fill(-99), 4), tint: new T.BufferAttribute(new Float32Array(PN * 3), 3) };
  const pg = new T.BufferGeometry(); for (const k in A) { A[k].setUsage(T.DynamicDrawUsage); pg.setAttribute(k, A[k]); }
  const pts = new T.Points(pg, mat(`attribute vec4 vel, life; attribute vec3 tint; uniform float px; varying vec4 q; varying vec3 c;
void main(){ float a = t - life.x, k = a / life.y; q = vec4(k, life.w, life.x * 7. + a * (2. + fract(life.x * 9.) * 4.), 0.); c = tint; if (k < 0. || k > 1.) { gl_Position = vec4(9., 9., 9., 1.); gl_PointSize = 0.; return; }
  vec3 p = position + vel.xyz * (1. - exp(-1.6 * a)) / 1.6; p.y -= vel.w * a * a * .5; vec4 mv = viewMatrix * vec4(p, 1.); ${BEND} gl_PointSize = min(life.z * px / -mv.z * sin(3.1416 * pow(k, .45)) * .62, 64.); }`, `varying vec4 q; varying vec3 c;
void main(){ vec2 p = gl_PointCoord * 2. - 1.; float s = sin(q.z), o = cos(q.z), al, w = 0.; int k = int(q.y + .5);
  if (k == 1) { p = mat2(o, s, -s, o) * p; float d = abs(p.x) * abs(p.y); al = smoothstep(.03, 0., d) * smoothstep(1., .15, length(p)); w = smoothstep(.5, 0., length(p)); }
  else if (k == 2) { p = mat2(o, s, -s, o) * p; p.y *= 1. + .8 * abs(sin(q.z * 1.3)); float d = length(vec2(p.x * 1.5, p.y + p.x * p.x * .6)); al = smoothstep(.95, .85, d); w = .35 - p.y * .3; }
  else if (k == 3) { p.x /= max(.18, abs(cos(q.z * 1.6))); float d = length(p); al = smoothstep(.95, .85, d); w = smoothstep(.66, .6, d) * .35 + (max(abs(p.x), abs(p.y)) < .24 ? .5 : 0.) + smoothstep(.3, 0., abs(p.x + p.y * .6 - sin(q.z) * 1.4)) * .4; }
  else { float d = length(p); al = smoothstep(1., 0., d); al *= al; w = smoothstep(.45, 0., d) * .8; }
  if (al < .01) discard; vec3 h = mix(c, vec3(1.), clamp(w, 0., 1.)); al *= smoothstep(1., .45, q.x) * (k == 3 ? .95 : k == 2 ? .7 : .62); gl_FragColor = vec4(h * al, al * .9);${END} }`)); pts.frustumCulled = false; pts.renderOrder = 7; scene.add(pts);
  const COL = ['#ff8dba', '#ffc79a', '#ffe0a8', '#c6a6fa', '#ffffff', '#ffffff'].map(lin), GOLD = ['#ffc23d', '#ffdd7a', '#ff9f43'].map(lin); let head = 0, dirty = false;
  const rnd = (a = 1) => (Math.random() - .5) * 2 * a;
  const emit = (x, y, z, vx, vy, vz, g, life, size, kind, col) => { const i = head; head = (head + 1) % PN; A.position.setXYZ(i, x, y, z); A.vel.setXYZW(i, vx, vy, vz, g); A.life.setXYZW(i, u.t.value, life, size, kind); const c = col || COL[Math.random() * COL.length | 0]; A.tint.setXYZ(i, c.r, c.g, c.b); dirty = true; };
  const send = (p, x, y, z, vx, vy, vz, ...r) => { fw.set(x, y, z).applyQuaternion(fq); const a = p.x + fw.x, b = p.y + fw.y, c = p.z + fw.z; fw.set(vx, vy, vz).applyQuaternion(fq); emit(a, b, c, fw.x, fw.y, fw.z, ...r); }; // 按路面朝向发射
  const burst = (p, n, { power = 9, vz = 0, kind = 1, size = .9, g = 9, life = .9, gold = false } = {}) => { n = Math.ceil(n * .7); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, h = rnd(), r = Math.sqrt(1 - h * h), v = power * (.45 + Math.random() * .75); send(p, 0, 0, 0, Math.cos(a) * r * v, h * v + power * .3, Math.sin(a) * r * v + vz, g, life * (.7 + Math.random() * .6), size * (.5 + Math.random()), kind < 0 ? i % 2 : kind, gold ? GOLD[i % 3] : undefined); } };

  /* 冲击波：留在原地扩散，镜头会从里面穿过去 */
  const ringG = new T.PlaneGeometry(2, 2), rings = Array.from({ length: RINGS }, (_, i) => { const v = { ...u, k: { value: 1 }, hu: { value: i * .19 } }, m = add(ringG, mat(`varying vec2 q; void main(){ q = uv * 2. - 1.; vec4 mv = modelViewMatrix * vec4(position, 1.); ${BEND} }`, `uniform float k, hu; varying vec2 q; void main(){ float d = length(q), a = atan(q.y, q.x), w = mix(.13, .025, k), e = smoothstep(w, 0., abs(d - .9 + w * .4)); e = e * .75 + .12 * smoothstep(.3, .9, d) * smoothstep(.92, .85, d); vec3 c = mix(hue(hu + a * .16 + k * .3), vec3(1.), smoothstep(.75, 1., e) * .8); float al = e * pow(1. - k, 1.6) * .6; gl_FragColor = vec4(c * al, al * .8);${END} }`, v), 6); m.visible = false; m.material.depthTest = false; return { m, v, age: 9, life: .6, max: 8 }; }); let rh = 0;
  const ring = (p, max = 9, life = .6, delay = 0) => { const r = rings[rh = (rh + 1) % RINGS]; r.m.position.copy(p); r.m.quaternion.copy(fq); r.age = -delay; r.max = max; r.life = life; };

  /* 破风锥：全速时裹住球 */
  const prof = []; for (let i = 0; i <= 18; i++) { const k = i / 18; prof.push(new T.Vector2(.05 + 2.7 * Math.pow(k, .55), k * 7.5 - 2.1)); }
  const cone = add(new T.LatheGeometry(prof, 40).rotateX(Math.PI / 2), mat(`varying vec2 q; void main(){ q = uv; vec4 mv = modelViewMatrix * vec4(position, 1.); ${BEND} }`, `varying vec2 q; void main(){ float a = q.x * 6.2832, k = q.y, s = pow(.5 + .5 * sin(a * 11. + sin(k * 5. - t * 16.) * 1.6), 5.) + .6 * pow(.5 + .5 * sin(a * 19. + t * 7.), 9.); vec3 c = mix(hue(q.x * 2. + t * .35), vec3(1.), .25 + .4 * s * (1. - k)); float al = clamp((.10 + s) * smoothstep(.02, .2, k) * pow(1. - k, 1.5) * smoothstep(.35, 1., boost) * .34, 0., 1.); gl_FragColor = vec4(c * al, al * .7);${END} }`), 6);

  let raining = 0, spill = 0, drops = 0;
  return {
    u, trail, reset, burst, ring, emit, send,
    face(q) { fq.copy(q); up.set(0, 1, 0).applyQuaternion(q); }, ribbon, cone, pts, rings, objs: [ribbon, pts, cone, ...rings.map(r => r.m)],
    coins(s) { raining = s; },
    colors(a, b) { u.cA.value.set(a); u.cB.value.set(b); },
    // 每帧一次。rate：每秒从球身上洒落多少光点；v：球速
    update(dt, ball, rate, v, height) {
      u.t.value += dt; u.px.value = height * .9; cone.position.copy(ball); cone.quaternion.copy(fq); cone.visible = u.boost.value > .36;
      spill = Math.min(8, spill + rate * .55 * dt); while (spill >= 1) { spill--; const a = Math.random() * 6.283, r = .5 + Math.random() * .8, b = u.boost.value; send(ball, Math.cos(a) * r, Math.sin(a) * r * .8, Math.random() * 1.6, Math.cos(a) * (1.5 + b * 5), Math.sin(a) * (1.5 + b * 4) + 1.5, -v * (.35 + Math.random() * .3), 3, .55 + Math.random() * .6, .28 + Math.random() * (.4 + b * .5), Math.random() < .55 ? 1 : 0); }
      if (raining > 0) { raining -= dt; drops += 70 * dt; while (drops >= 1) { drops--; send(ball, rnd(13), 11 + Math.random() * 5, -6 - Math.random() * 34, 0, -2, -v * .7, 13, 1.6, .75 + Math.random() * .4, 3, GOLD[Math.random() * 3 | 0]); } }
      for (const r of rings) { r.age += dt; const k = r.age / r.life; r.m.visible = k >= 0 && k < 1; if (r.m.visible) { const e = 1 - (1 - k) ** 3; r.v.k.value = k; r.m.scale.setScalar(1.2 + r.max * e); } }
      if (dirty) { for (const k in A) A[k].needsUpdate = true; dirty = false; }
    },
  };
};
