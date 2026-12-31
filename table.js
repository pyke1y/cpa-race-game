// 弹珠进洞：悬在赛道上空的圆台。这里只管圆台自己：样子、滚动、碰撞、瞄准线。什么时候上台、进洞之后怎样，由 game.js 决定。
// 台面坐标：x 向右，z 朝向镜头，台面高度是 0。球拉得越远打得越快。
import * as T from './vendor/three.module.min.js';
import { candy, paintPlate, plate, swirl } from './kit.js';

const BALL = 1.15, HOLE = 1.85, WALL = 9.5, PULL = 5.2; // 球、洞、台边的半径；最多往后拉多远；圆台离路面多高
export const HIGH = 9;
const DRAG = .55, ROUGH = 5, MAXV = 35, START = [0, 6.3];
const HUES = [['#ff5f9a', '#ffc0da'], ['#ff9a2e', '#ffe2a0'], ['#8a5cf0', '#d9c4ff']];
/* 三张台面。柱子只摆在路线之间和洞的后面，从起点到三个洞都有一条直路；偏了会被柱子弹开，也可能弹进别的洞 */
const LAYOUTS = [
  { holes: [[-5.1, -2.2], [0, -5.7], [5.1, -2.2]], posts: [[-2.55, -3.9, .85], [2.55, -3.9, .85]] },
  { holes: [[-5.5, -1.4], [0, -4.4], [5.5, -1.4]], posts: [[-3.5, -5.6, .9], [3.5, -5.6, .9], [0, -7.7, .75]] },
  { holes: [[-5.1, -3], [0, -6], [5.1, -3]], posts: [], orbit: { at: [[-2.5, -4.3], [2.5, -4.3]], r: .22, n: 2, w: 2.6, size: .65 } }, // 两根柱子各自打转
];
const smooth = k => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };

export const makeTable = (scene, FS) => {
  const g = new T.Group(), up = new T.Group(); scene.add(g); g.add(up); g.visible = false;
  const add = (geo, m, to = up) => { const o = new T.Mesh(geo, m); o.frustumCulled = false; to.add(o); return o; };
  const cv = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };

  /* 台面：珍珠底，放射的花瓣纹，外圈一道金线 */
  const face = cv(1024, 1024, (q, w) => {
    const c = w / 2, r = q.createRadialGradient(c, c * .86, 20, c, c, c); [[0, '#ffeef6'], [.4, '#ffd3e6'], [.74, '#ffb0d2'], [1, '#b48cf0']].forEach(a => r.addColorStop(...a)); q.fillStyle = r; q.fillRect(0, 0, w, w);
    q.save(); q.translate(c, c); for (let i = 0; i < 24; i++) { q.rotate(Math.PI / 12); const p = q.createLinearGradient(0, 60, 0, 460); p.addColorStop(0, '#ffffff00'); p.addColorStop(.6, i % 2 ? '#ffffffa0' : '#ff8fc048'); p.addColorStop(1, '#ffffff00'); q.fillStyle = p; q.beginPath(); q.moveTo(0, 50); q.quadraticCurveTo(62, 270, 0, 470); q.quadraticCurveTo(-62, 270, 0, 50); q.fill(); }
    for (const [R, l, k] of [[472, 7, '#ffcf7a'], [455, 2, '#ffffff'], [300, 3, '#ffffffc0'], [150, 3, '#ffffffc0']]) { q.lineWidth = l; q.strokeStyle = k; q.beginPath(); q.arc(0, 0, R, 0, 7); q.stroke(); }
    for (let i = 0; i < 48; i++) { q.rotate(Math.PI / 24); q.fillStyle = i % 4 ? '#ffffffc0' : '#ff9cc4'; q.beginPath(); q.arc(0, 424, i % 4 ? 3 : 6, 0, 7); q.fill(); } q.restore();
  });
  const topM = new T.ShaderMaterial({ uniforms: { m: { value: face }, t: { value: 0 } }, vertexShader: 'varying vec2 q; varying vec3 w; void main(){ q = uv; vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }', // 漆面：一道柔光慢慢扫过去
    fragmentShader: 'uniform sampler2D m; uniform float t; varying vec2 q; varying vec3 w; void main(){ vec3 c = texture2D(m, q).rgb; vec3 V = normalize(cameraPosition - w); float f = pow(1. - V.y, 3.), x = q.x * .8 + q.y + V.x * .4, s = smoothstep(.1, 0., abs(fract(x * .5 - t * .07) - .5) - .05); c = mix(c, vec3(1.), s * .32 + f * .4); gl_FragColor = vec4(c, 0.); }' }), top = add(new T.BufferGeometry(), topM);
  const rim = add(new T.TorusGeometry(WALL + .55, .55, 22, 110).rotateX(Math.PI / 2), candy('#ff9ac4', '#b07cf2')); rim.position.y = .32;
  const trimM = candy('#fff3cf', '#ffb545'), trim = add(new T.TorusGeometry(WALL + 1.02, .16, 10, 110).rotateX(Math.PI / 2), trimM); trim.position.y = .62;
  add(new T.LatheGeometry([[0, -4.4], [3, -4.3], [6.4, -3.8], [8.6, -2.8], [9.8, -1.3], [10.35, .15]].map(a => new T.Vector2(...a)), 72), candy('#ffd9ea', '#a679ee', { side: T.DoubleSide }));
  const knobM = candy('#ffffff', '#ffc4dc'); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + .5; add(new T.SphereGeometry(.55, 18, 12), knobM).position.set(Math.cos(a) * 7.9, -3.4, Math.sin(a) * 7.9); }
  const PN = 36, pearls = new T.InstancedMesh(new T.SphereGeometry(.2, 12, 8), new T.MeshBasicMaterial(), PN), m4 = new T.Matrix4(), col = new T.Color(); pearls.frustumCulled = false; up.add(pearls);
  for (let i = 0; i < PN; i++) { const a = i / PN * Math.PI * 2; pearls.setMatrixAt(i, m4.makeTranslation(Math.cos(a) * (WALL + .55), .92, Math.sin(a) * (WALL + .55))); pearls.setColorAt(i, col.set('#fff')); }
  // 台底往路面照的一束光，远远就能看见
  const beamT = cv(4, 128, (q, w, h) => { const r = q.createLinearGradient(0, 0, 0, h); r.addColorStop(0, '#ffffffb0'); r.addColorStop(1, '#ffffff00'); q.fillStyle = r; q.fillRect(0, 0, w, h); });
  const beam = add(new T.CylinderGeometry(2.6, 6.4, HIGH - 2, 40, 1, true), new T.MeshBasicMaterial({ map: beamT, color: '#ffb3d2', transparent: true, opacity: .55, depthWrite: false, side: T.DoubleSide, fog: false }), g); beam.position.y = -3 - (HIGH - 3) / 2;

  const shadeT = cv(128, 128, q => { const r = q.createRadialGradient(64, 64, 10, 64, 64, 64); r.addColorStop(0, '#5a1f6a'); r.addColorStop(.6, '#5a1f6a90'); r.addColorStop(1, '#5a1f6a00'); q.fillStyle = r; q.fillRect(0, 0, 128, 128); }), shade = (to, r, o) => { const m = add(new T.RingGeometry(to.isHole ? 0 : HOLE, r, 48, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: shadeT, transparent: true, opacity: o, depthWrite: false, fog: false }), to); const P = m.geometry.attributes.position, U = m.geometry.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, P.getX(i) / r / 2 + .5, P.getZ(i) / r / 2 + .5); m.position.y = .03; m.renderOrder = 1; return m; }; // 洞口和柱脚的一圈暗影
  /* 三个洞：洞壁、洞底的漩涡、洞口的亮圈、牌子 */
  const wallT = cv(4, 64, (q, w, h) => { const r = q.createLinearGradient(0, 0, 0, h); r.addColorStop(0, '#ffffff'); r.addColorStop(.25, '#e6c8e0'); r.addColorStop(1, '#8a5aa8'); q.fillStyle = r; q.fillRect(0, 0, w, h); });
  const holes = HUES.map(([a, b], i) => { const h = new T.Group(); up.add(h); add(new T.CylinderGeometry(HOLE, HOLE * .96, 2.6, 44, 1, true), new T.MeshBasicMaterial({ map: wallT, color: b, side: T.BackSide }), h).position.y = -1.3; const s = add(new T.CircleGeometry(HOLE * .97, 44).rotateX(-Math.PI / 2), swirl(a, b, { deep: true }), h); s.position.y = -2.4; s.renderOrder = 1; const m = candy(b, a), r = add(new T.TorusGeometry(HOLE + .12, .2, 14, 56).rotateX(Math.PI / 2), m, h); r.position.y = .08; const sign = plate(up, a); shade(h, HOLE + 1.3, .5); return { h, s, r, m, sign, x: 0, z: 0, lit: 0 }; });
  // 柱子：蘑菇形的弹射器，撞上会鼓一下
  const star = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, q = i % 2 ? .2 : .44; i ? star.lineTo(Math.sin(a) * q, Math.cos(a) * q) : star.moveTo(Math.sin(a) * q, Math.cos(a) * q); }
  const postG = new T.LatheGeometry([[.62, 0], [.62, .75], [1, .95], [1.02, 1.2], [.9, 1.5], [.55, 1.72], [0, 1.8]].map(a => new T.Vector2(...a)), 40), starG = new T.ExtrudeGeometry(star, { depth: .1, bevelEnabled: true, bevelSize: .05, bevelThickness: .05, bevelSegments: 2 }).rotateX(-Math.PI / 2);
  // 透明通道写 0，柱子就不会泛白
  const posts = [0, 1, 2].map(() => { const k = new T.Group(), m = candy('#ffd35c', '#ee6a2c'); m.uniforms.al.value = 0; up.add(k); k.isHole = true; shade(k, 1.75, .6); add(postG, m, k); add(starG, new T.MeshBasicMaterial({ color: '#ffffff' }), k).position.y = 1.78; return { k, m, x: 0, z: 0, r: 1, vx: 0, vz: 0, pop: 0 }; });

  /* 瞄准：一串往前流的光点、身后的拉力带、手指的位置 */
  const DN = 30, dotT = cv(64, 64, q => { q.fillStyle = '#ffffff'; q.beginPath(); q.arc(32, 32, 30, 0, 7); q.fill(); q.fillStyle = '#ff4f90'; q.beginPath(); q.arc(32, 32, 20, 0, 7); q.fill(); });
  const dotM = new T.MeshBasicMaterial({ map: dotT, transparent: true, depthWrite: false, fog: false }), dots = new T.InstancedMesh(new T.PlaneGeometry(.78, .78).rotateX(-Math.PI / 2), dotM, DN); dots.frustumCulled = false; dots.renderOrder = 3; up.add(dots);
  const ghostM = new T.MeshBasicMaterial({ color: '#ff4f90', transparent: true, depthWrite: false, fog: false }), spot = add(new T.RingGeometry(BALL * .86, BALL, 40).rotateX(-Math.PI / 2), ghostM); spot.renderOrder = 3;
  const tailM = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { k: { value: 0 }, t: { value: 0 }, al: { value: 1 } }, vertexShader: 'varying vec2 q; void main(){ q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float k, t, al; varying vec2 q; void main(){ float x = abs(q.x * 2. - 1.), y = 1. - q.y, w = mix(1., .5, y), a = fwidth(x) * 1.5; float body = 1. - smoothstep(w - a, w, x); vec3 c = mix(vec3(1., .3, .52), vec3(1., .5, .05), smoothstep(.15, .6, k)); c = mix(c, vec3(.95, .06, .22), smoothstep(.7, 1., k));
  float v = fract(y * (1.2 + k * 3.) + x * .35 - t * (1.2 + k * 2.5)), ch = smoothstep(.0, .08, v) * smoothstep(.5, .4, v); c = mix(c, vec3(1.), ch * .72); float e = smoothstep(w - .2, w - .06, x); c = mix(c, vec3(1.), e); gl_FragColor = vec4(c, body * al * mix(.95, .55, y));\n#include <colorspace_fragment>\n}` });
  const tail = add(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, .5), tailM); tail.renderOrder = 3; tail.position.y = .07;
  const tipT = cv(96, 96, q => { const r = q.createRadialGradient(48, 48, 4, 48, 48, 46); r.addColorStop(0, '#ffffffff'); r.addColorStop(.55, '#ffffffd0'); r.addColorStop(.7, '#ff7fb0c0'); r.addColorStop(.82, '#ff7fb050'); r.addColorStop(1, '#ff7fb000'); q.fillStyle = r; q.fillRect(0, 0, 96, 96); });
  const tip = add(new T.PlaneGeometry(2.3, 2.3).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: tipT, transparent: true, depthWrite: false, depthTest: false, fog: false })); tip.renderOrder = 9; tip.position.y = .3;
  const base = add(new T.RingGeometry(BALL * 1.18, BALL * 1.42, 48).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ff5f9a', transparent: true, depthWrite: false, fog: false })); base.position.y = .06; base.renderOrder = 2;

  let L = LAYOUTS[0], clock = 0, pull = null, seen = 0, idle = 0, flash = 0; const ball = { x: 0, z: 0, vx: 0, vz: 0 };
  const orbit = (t, i, o = L.orbit) => { const a = t * o.w + i * Math.PI * 2 / o.n; const [x, z] = o.at[i]; return [x + Math.cos(a) * o.r, z + Math.sin(a) * o.r, -Math.sin(a) * o.r * o.w, Math.cos(a) * o.r * o.w]; };
  const movePosts = t => { if (L.orbit) for (let i = 0; i < L.orbit.n; i++) { const [x, z, vx, vz] = orbit(t, i); Object.assign(posts[i], { x, z, vx, vz }); } };
  /* 滚一小步。真打和画瞄准线用的是同一段，所以线指到哪，球就到哪 */
  const roll = (b, h) => {
    let hit = null; const v = Math.hypot(b.vx, b.vz); if (v > 0) { const k = Math.max(0, v - (ROUGH + DRAG * v) * h) / v; b.vx *= k; b.vz *= k; } b.x += b.vx * h; b.z += b.vz * h;
    for (const p of posts) { if (!p.r) continue; const dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz) || 1e-6, D = p.r + BALL; if (d >= D) continue; const nx = dx / d, nz = dz / d, vn = (b.vx - p.vx) * nx + (b.vz - p.vz) * nz; b.x = p.x + nx * D; b.z = p.z + nz * D; if (vn < 0) { const kick = vn < -3 ? 5 : 0; b.vx += (-1.9 * vn + kick) * nx; b.vz += (-1.9 * vn + kick) * nz; hit = { k: 'post', p, v: -vn }; } }
    { const d = Math.hypot(b.x, b.z), lim = WALL - BALL; if (d > lim) { const nx = b.x / d, nz = b.z / d, vn = b.vx * nx + b.vz * nz; b.x = nx * lim; b.z = nz * lim; if (vn > 0) { b.vx -= 1.84 * vn * nx; b.vz -= 1.84 * vn * nz; hit = { k: 'wall', v: vn }; } } }
    for (let i = 0; i < 3; i++) { const o = holes[i], dx = o.x - b.x, dz = o.z - b.z, d = Math.hypot(dx, dz); if (d >= HOLE) continue; const s = Math.hypot(b.vx, b.vz); if (d < HOLE * .3 || d < HOLE * .58 && s < 27) return { k: 'in', i, v: s }; const a = (26 + 80 * (1 - d / HOLE)) * h / (d || 1); b.vx += dx * a; b.vz += dz * a; } // 洞沿会把球往里带；太快会从洞上飞过去
    return hit;
  };
  const H = 1 / 240; let rest = 0;
  const speedOf = k => k <= 0 ? 0 : 7 + (MAXV - 7) * k;
  const path = []; let aimed = -1, stop = null;
  const trace = (dx, dz, k) => { // 照现在这样松手，会滚到哪
    path.length = 0; aimed = -1; stop = null; const b = { x: ball.x, z: ball.z, vx: dx * speedOf(k), vz: dz * speedOf(k) }; let far = 0, end = 1.15, t = 0, n = 0; const keep = posts.map(p => [p.x, p.z, p.vx, p.vz]);
    for (; t < end && path.length < 200; t += H) { if (L.orbit) movePosts(clock + t); const x = b.x, z = b.z, e = roll(b, H); far += Math.hypot(b.x - x, b.z - z); if (e?.k === 'in') { aimed = e.i; path.push([holes[e.i].x, holes[e.i].z, far]); break; } if (e && ++n === 1) stop = [b.x, b.z]; if (e && n === 2) break; if (e && n === 1) end = Math.min(end, t + .42); if (++seen % 3 === 0) path.push([b.x, b.z, far]); if (Math.hypot(b.vx, b.vz) < .4) break; }
    posts.forEach((p, i) => { [p.x, p.z, p.vx, p.vz] = keep[i]; });
  };
  const v3 = new T.Vector3(), drawPath = (now, al) => {
    let n = 0; const step = 1.02, off = now * .006 % step, total = path.length ? path.at(-1)[2] : 0; let j = 0;
    for (let d = BALL + .35 + off; d < total && n < DN; d += step) { while (j < path.length - 1 && path[j][2] < d) j++; const s = (1 - n / DN * .55) * Math.min(1, (d - BALL - .3) * 1.6) * Math.min(1, (total - d) * 2); if (s <= .02) continue; m4.makeScale(s, 1, s).setPosition(path[j][0], .06, path[j][1]); dots.setMatrixAt(n++, m4); }
    dots.count = n; dots.visible = n > 0; dots.instanceMatrix.needsUpdate = true; dotM.opacity = al; spot.visible = !!stop && aimed < 0; if (stop) spot.position.set(stop[0], .07, stop[1]); ghostM.opacity = al * .8;
  };
  const showPull = (dx, dz, k, now, al) => { // 往后拉着的样子
    tail.visible = tip.visible = k > .02; if (tail.visible) { const len = BALL + k * PULL; tail.position.set(ball.x, .07, ball.z); tail.rotation.y = Math.atan2(-dx, -dz); tail.scale.set(1.5 + k * .9, 1, len); tailM.uniforms.k.value = k; tailM.uniforms.al.value = al; tip.position.set(ball.x - dx * len, .3, ball.z - dz * len); tip.material.opacity = al; }
    trace(dx, dz, k); drawPath(now, al);
  };

  const api = {
    g, ball, holes, posts, get aimed() { return aimed; }, get pull() { return pull; },
    setup(n, opts, r) { // 换一张台面，写上三个答案
      L = LAYOUTS[n % LAYOUTS.length]; clock = r * 6; const s = new T.Shape(); s.absarc(0, 0, WALL + .5, 0, Math.PI * 2);
      L.holes.forEach(([x, z], i) => { const h = holes[i]; h.x = x; h.z = z; h.lit = 0; h.h.position.set(x, 0, z); h.h.scale.setScalar(1); const p = new T.Path(); p.absarc(x, -z, HOLE, 0, Math.PI * 2); s.holes.push(p); h.sign.m.position.set(x, 2.6, z - 1.5); h.sign.m.material.opacity = 1; if (h.sign.text !== opts[i]) paintPlate(h.sign, opts[i], FS); });
      const geo = new T.ShapeGeometry(s, 56).rotateX(-Math.PI / 2), P = geo.attributes.position, U = geo.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, P.getX(i) / 20 + .5, -P.getZ(i) / 20 + .5); top.geometry.dispose(); top.geometry = geo;
      posts.forEach((p, i) => { const a = L.posts[i]; Object.assign(p, a ? { x: a[0], z: a[1], r: a[2], vx: 0, vz: 0 } : L.orbit && i < L.orbit.n ? { r: L.orbit.size } : { r: 0 }); p.k.visible = p.r > 0; }); movePosts(clock);
      Object.assign(ball, { x: START[0], z: START[1], vx: 0, vz: 0 }); pull = null; rest = flash = idle = 0;
    },
    /* 手指拖动：从按下的地方往后拉，球就朝反方向打 */
    aim(dx, dz) { const d = Math.hypot(dx, dz), k = Math.min(1, d / PULL); pull = d < .35 ? { x: 0, z: -1, k: 0 } : { x: -dx / d, z: -dz / d, k }; return pull.k; },
    reach(dx, dz) { const k = api.aim(dx, dz); trace(pull.x, pull.z, k); return aimed; }, // 这样拉会进哪个洞，不进是 -1
    sign(i, out) { const m = holes[i].sign.m; m.updateWorldMatrix(true, false); return out.set(0, 1.5, 0).applyMatrix4(m.matrixWorld); }, // 答案牌的上沿
    drop() { pull = null; },
    shoot() { const p = pull; pull = null; if (!p || p.k < .08) return false; const v = speedOf(p.k); ball.vx = p.x * v; ball.vz = p.z * v; return p.k; },
    toward(i) { const h = holes[i], dx = h.x - ball.x, dz = h.z - ball.z, d = Math.hypot(dx, dz) || 1; pull = { x: dx / d, z: dz / d, k: Math.min(1, .3 + d / 26) }; }, // 键盘用：直直打向某个洞
    turn(a) { const p = pull || { x: 0, z: -1, k: .6 }, c = Math.cos(a), s = Math.sin(a); pull = { x: p.x * c - p.z * s, z: p.x * s + p.z * c, k: Math.max(.5, p.k) }; },
    step(dt) { // 走一帧，返回这一帧里最重的一次碰撞或者进洞
      let out = null; clock += dt; rest += dt; while (rest >= H) { rest -= H; movePosts(clock - rest); const e = roll(ball, H); if (e) { if (e.k === 'post') { e.p.pop = 1; flash = 1; } if (e.k === 'in') { ball.x = holes[e.i].x; ball.z = holes[e.i].z; ball.vx = ball.vz = 0; return e; } if (!out || e.v > out.v) out = e; } } return out;
    },
    speed: () => Math.hypot(ball.vx, ball.vz),
    world(x, y, z, out) { up.updateWorldMatrix(true, false); return out.set(x, y, z).applyMatrix4(up.matrixWorld); }, // 台面坐标换成空间位置
    /* 每帧的样子。k：圆台出现的程度；state：aim 等着打，roll 在滚，其余只是摆着 */
    draw(dt, now, k, state, cam, touched) {
      g.visible = k > .01; if (!g.visible) return; const e = smooth(k); up.scale.setScalar(Math.max(.001, e)); up.position.y = (1 - e) * 5 + Math.sin(now * .0016) * .12; beam.visible = state === 'far'; beam.material.opacity = .4 + .15 * Math.sin(now * .004);
      flash = Math.max(0, flash - dt * 2.6); for (let i = 0; i < PN; i++) { const a = (i / PN * 3 - now * .0009) % 1, on = (a + 1) % 1 < .34; pearls.setColorAt(i, col.set(flash > .1 ? '#ffb52e' : on ? '#ffb845' : '#fff6fa')); } pearls.instanceColor.needsUpdate = true;
      const aim = state === 'aim', show = aim && pull && pull.k > .02; base.visible = aim && !show; if (base.visible) { const s = 1 + .16 * Math.sin(now * .006); base.position.set(ball.x, .06, ball.z); base.scale.set(s, 1, s); base.material.opacity = .85 - (s - 1) * 3; }
      if (show) showPull(pull.x, pull.z, pull.k, now, 1);
      else if (aim && !touched) { idle += dt; const c = Math.max(0, idle - .5) % 2.6 / 2.6, kk = c < .5 ? smooth(c / .5) * .62 : c < .66 ? .62 : 0, a = Math.max(0, idle - .5) % 5.2 < 2.6 ? .42 : -.42; if (kk) showPull(Math.sin(a), -Math.cos(a), kk, now, .75); else { tail.visible = tip.visible = spot.visible = dots.visible = false; aimed = -1; } } // 还没碰过：自己演示一遍往后拉
      else { tail.visible = tip.visible = spot.visible = dots.visible = false; aimed = -1; } tailM.uniforms.t.value = topM.uniforms.t.value = now * .001;
      holes.forEach((h, i) => { h.lit += ((show && aimed === i ? 1 : 0) - h.lit) * (1 - Math.exp(-14 * dt)); h.s.material.uniforms.t.value = now * .001; h.m.uniforms.hot.value = h.lit * (.5 + .3 * Math.sin(now * .02)); const s = 1 + h.lit * .1; h.r.scale.set(s, 1, s); h.sign.m.quaternion.copy(g.quaternion).invert().multiply(cam.quaternion); h.sign.m.scale.setScalar(1.14 + h.lit * .18); h.sign.m.position.y = 2.6 + Math.sin(now * .002 + i * 2) * .12; h.sign.m.visible = state !== 'far'; });
      posts.forEach(p => { if (!p.r) return; p.pop = Math.max(0, p.pop - dt * 3.2); const b = Math.sin(p.pop * Math.PI) * .32; p.k.position.set(p.x, 0, p.z); p.k.scale.set(p.r * (1 + b), .95 * (1 - b * .5), p.r * (1 + b)); p.k.rotation.y = now * .0008; p.m.uniforms.hot.value = p.pop * .6; });
    },
  };
  return api;
};
