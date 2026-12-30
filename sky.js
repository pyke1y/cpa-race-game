// 天上飞过的立体动物：云鲸、蝠鲼、水母、热气球、纸鹤群、云龙。全是几何体拼的，每帧让身体自己动
import * as T from './vendor/three.module.min.js';

const V = (...p) => new T.Vector3(...p), C = c => new T.Color(c), mix = (a, b, k) => C(a).lerp(C(b), Math.min(1, Math.max(0, k)));
const M = o => new T.MeshPhongMaterial({ shininess: 46, specular: '#ffd6ea', emissive: '#5a2347', emissiveIntensity: .1, fog: false, ...o });
const sm = k => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };

// 一圈圈围成的身体：n 圈，每圈 m 个点。at(t, a) 给出位置，hue(t, a, 位置) 给出颜色
const skin = (n, m, at, hue) => {
  const g = new T.BufferGeometry(), P = [], K = [], I = [], p = V();
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { at(i / n, j / m * Math.PI * 2, p); P.push(p.x, p.y, p.z); const c = hue(i / n, j / m * Math.PI * 2, p); K.push(c.r, c.g, c.b); if (i && j) { const a = i * (m + 1) + j, b = a - m - 1; I.push(a, a - 1, b, b, a - 1, b - 1); } }
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(K, 3)); g.setIndex(I); g.computeVertexNormals(); g.rest = new Float32Array(P); return g;
};
// 按原来的形状重新摆每个点
const bend = (g, f) => { const a = g.attributes.position, r = g.rest; for (let i = 0; i < a.count; i++) { const x = r[i * 3], y = r[i * 3 + 1], z = r[i * 3 + 2]; f(x, y, z, i, a); } a.needsUpdate = true; };
const put = (geo, mat, to, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.frustumCulled = false; to.add(m); return m; };
const ball = (r, c, to, x, y, z, o) => put(new T.SphereGeometry(r, 12, 9), M({ color: c, ...o }), to, x, y, z);

// 都朝 +x 游
const whale = () => {
  const g = new T.Group(), R = t => 3.1 * Math.sqrt(1 - (1 - Math.min(1, t / .3)) ** 2) * (1 - .93 * Math.max(0, (t - .3) / .7) ** 1.25); // t=0 是头
  const body = skin(26, 20, (t, a, p) => p.set(8 - (t = t * t * .35 + t * .65) * 17, Math.sin(a) * R(t) * (Math.sin(a) < 0 ? .86 : .92) - .5 * sm(t), Math.cos(a) * R(t) * 1.04), (t, a, p) => { const s = Math.sin(a), groove = s < -.35 && t < .55 && Math.round(a * 20 / Math.PI / 2) % 2 ? .1 : 0; return mix('#fff6fa', mix('#ff8fbd', '#a98af0', t * 1.1), (s + .32) * 5).multiplyScalar(1 - groove); });
  put(body, M({ vertexColors: true }), g);
  const fluke = new T.Group(); g.add(fluke); const lobe = skin(8, 8, (t, a, p) => p.set(-t * 2.6 + Math.cos(a) * 1.25 * Math.sin(Math.PI * (t * .9 + .1)), Math.sin(a) * .2 * (1 - t), t * 4), t => mix('#c08af0', '#ff9fc9', t)); const fm = M({ vertexColors: true, side: T.DoubleSide }); put(lobe, fm, fluke); put(lobe, fm, fluke).scale.z = -1;
  const fin = skin(8, 8, (t, a, p) => p.set(-t * 2.2 + Math.cos(a) * 1.05 * Math.sin(Math.PI * (t * .85 + .15)), Math.sin(a) * .22 * (1 - t * .7), t * 4.4), t => mix('#f07fb4', '#ffd0e4', t)), fins = [1, -1].map(s => { const h = new T.Group(); h.position.set(3, -1.5, s * 2.3); h.scale.z = s; put(fin, fm, h); g.add(h); return h; });
  for (const s of [1, -1]) { ball(.36, '#4a1d42', g, 5.2, -.1, s * 2.82, { emissiveIntensity: 0, shininess: 120 }); ball(.12, '#ffffff', g, 5.36, .1, s * 3.12, { emissive: '#ffffff' }); }
  return { g, size: 7, spout: V(4.6, 3, 0), move(t) {
    const w = x => { const k = sm((3 - x) / 12); return Math.sin(t * 2.4 + x * .22) * 1.5 * k * k; }; bend(body, (x, y, z, i, a) => a.setXYZ(i, x, y + w(x), z));
    const e = -8.7; fluke.position.set(e, w(e) - .5, 0); fluke.rotation.z = -Math.cos(t * 2.4 + e * .22) * .5; fins.forEach(h => { h.rotation.x = h.scale.z * (.45 + Math.sin(t * 1.7) * .35); }); g.rotation.x = Math.sin(t * .8) * .12;
  } };
};
const manta = () => {
  const g = new T.Group(), w = skin(20, 10, (t, a, p) => { const z = (t * 2 - 1) * 7, k = Math.abs(t * 2 - 1), ch = 5.4 * Math.pow(1 - k, .75) + .15; p.set(Math.cos(a) * ch * .5 - k * k * 2.8 + .8, Math.sin(a) * (1.15 * (1 - k) ** 1.4 + .06), z); }, (t, a) => { const k = Math.abs(t * 2 - 1); return Math.sin(a) < -.1 ? C('#fff4fa') : mix('#8f7bf0', '#ff9fd0', k * 1.1); });
  put(w, M({ vertexColors: true, side: T.DoubleSide }), g);
  const tail = skin(14, 6, (t, a, p) => p.set(-2 - t * 8, Math.sin(a) * .22 * (1 - t), Math.cos(a) * .22 * (1 - t)), t => mix('#8f7bf0', '#ffc0dc', t)); put(tail, M({ vertexColors: true }), g);
  for (const s of [1, -1]) { const h = put(new T.ConeGeometry(.3, 1.8, 8), M({ color: '#9d86f2' }), g, 3.9, 0, s * 1.05); h.rotation.z = -1.45; ball(.2, '#4a1d42', g, 2.9, .5, s * 1.35, { emissiveIntensity: 0 }); }
  return { g, size: 6, move(t) { bend(w, (x, y, z, i, a) => { const k = Math.abs(z) / 7; a.setXYZ(i, x, y + Math.sin(t * 2.6 - k * 1.5) * 3.4 * k ** 1.6, z * (1 - .1 * k * Math.abs(Math.sin(t * 2.6)))); }); bend(tail, (x, y, z, i, a) => { const k = (-2 - x) / 8; a.setXYZ(i, x, y + Math.sin(t * 2.6 + x * .5) * 1.1 * k, z + Math.sin(t * 1.4 + x * .4) * .9 * k); }); g.rotation.x = Math.sin(t * .9) * .28; } };
};
const jelly = () => {
  const g = new T.Group(), N = [['#ff9fcb', '#fff0f7', 1, 0, 0, 0], ['#a98af5', '#efe6ff', .68, 5.6, 2.6, -2], ['#7fcdf5', '#eefaff', .52, -5, -1.8, 1.6]].map(([c, c2, s, x, y, z], n) => {
    const h = new T.Group(); h.position.set(x, y, z); h.scale.setScalar(s); g.add(h);
    const dome = skin(12, 22, (t, a, p) => { const r = 3.2 * Math.sin(Math.min(1, t * 1.05) * Math.PI * .56) * (1 + .05 * Math.cos(a * 8) * sm((t - .6) / .4)); p.set(Math.cos(a) * r, 3 * Math.cos(t * Math.PI * .56), Math.sin(a) * r); }, t => mix(c2, c, .15 + t * .95));
    put(dome, M({ vertexColors: true, transparent: true, opacity: .8, side: T.DoubleSide, shininess: 110, depthWrite: false }), h).renderOrder = 2; ball(1.15, c, h, 0, .9, 0, { emissive: c, emissiveIntensity: .45 });
    const legs = [...Array(8)].map((_, i) => { const a = i / 8 * 6.283, thick = i % 2 ? .34 : .16, L = i % 2 ? 5.6 : 8, q = skin(12, 5, (t, b, p) => p.set(Math.cos(a) * (i % 2 ? 1 : 2.5) + Math.cos(b) * thick * (1 - t * .8), -t * L + .2, Math.sin(a) * (i % 2 ? 1 : 2.5) + Math.sin(b) * thick * (1 - t * .8)), t => mix(c, c2, t)); put(q, M({ vertexColors: true, transparent: true, opacity: .86 }), h); return { q, a }; });
    return { h, y, dome, legs, n };
  });
  return { g, size: 5.5, move(t) { N.forEach(({ h, y, dome, legs, n }) => { const u = t * 2.6 + n * 1.7, k = Math.sin(u) * .5 + .5; h.position.y = y + Math.sin(u - 1.1) * .8; h.rotation.z = -.22 + Math.sin(t * .7 + n) * .1; bend(dome, (x, Y, z, i, a) => { const e = 1 - .22 * k * sm((3 - Y) / 3.4); a.setXYZ(i, x * e, Y * (1 + .1 * k), z * e); }); legs.forEach(({ q, a: b }) => bend(q, (x, Y, z, i, a) => { const d = -Y * .13, s = Math.sin(u * .9 + Y * .8 + b) * d; a.setXYZ(i, x + Math.cos(b) * s - d * d * 1.4, Y * (1 - .1 * k), z + Math.sin(b) * s); })); }); } };
};
const balloons = () => {
  const g = new T.Group(), N = [[['#ff86b5', '#fff6fa'], 1, 0, 0, 0], [['#ffc067', '#fff3da'], .66, 6.4, 2.6, -3], [['#8fcff5', '#f2fbff'], .56, -5.8, -1.6, 2], [['#b295f5', '#fff'], .42, 2.4, -4.2, 4]].map(([[c1, c2], s, x, y, z], n) => {
    const h = new T.Group(); h.position.set(x, y, z); h.scale.setScalar(s); g.add(h);
    const S = skin(16, 24, (t, a, p) => { const b = Math.min(1, t / .6) * 1.75, k = Math.max(0, (t - .6) / .4), r = 3.5 * Math.sin(b) * (1 - .72 * k ** 1.15), Y = t < .6 ? 3.5 * Math.cos(b) : 3.5 * Math.cos(1.75) - k * 3.3; p.set(Math.cos(a) * r * (1 + .025 * Math.cos(a * 12)), Y, Math.sin(a) * r * (1 + .025 * Math.cos(a * 12))); }, (t, a) => C(Math.floor(a / 6.284 * 12) % 2 ? c1 : c2)); put(S, M({ vertexColors: true, side: T.DoubleSide }), h);
    put(new T.CylinderGeometry(.75, .6, 1.05, 10), M({ color: '#c98a5e' }), h, 0, -6.1, 0); put(new T.TorusGeometry(.75, .13, 6, 14), M({ color: '#fff1dc' }), h, 0, -5.55, 0).rotation.x = 1.57; for (let i = 0; i < 4; i++) { const a = i * 1.57 + .78, r = put(new T.CylinderGeometry(.045, .045, 1.9, 4), M({ color: '#a2607c' }), h, Math.cos(a) * .85, -4.75, Math.sin(a) * .85); r.rotation.set(-Math.sin(a) * .16, 0, Math.cos(a) * .16); }
    const f = put(new T.ConeGeometry(.3, 1, 8), new T.MeshBasicMaterial({ color: '#ffb23e', fog: false }), h, 0, -4.4, 0); return { h, y, n, f };
  });
  return { g, size: 6, move(t) { N.forEach(({ h, y, n, f }) => { h.position.y = y + Math.sin(t * .9 + n * 1.9) * .7; h.rotation.set(Math.sin(t * .8 + n) * .07, t * .35 + n, Math.sin(t * .7 + n * 2) * .09); f.scale.set(1, .5 + Math.max(0, Math.sin(t * 3 + n * 2)) * 1.3, 1); }); } };
};
const cranes = () => {
  const g = new T.Group(), tri = (P, cs) => { const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(P.flat(), 3)); q.setAttribute('color', new T.Float32BufferAttribute(cs.flatMap(c => { const k = C(c); return [k.r, k.g, k.b, k.r, k.g, k.b, k.r, k.g, k.b]; }), 3)); q.computeVertexNormals(); return q; };
  const wing = tri([[1, 0, 0], [-1, 0, 0], [-.5, .15, 2.8], [1, 0, 0], [-.5, .15, 2.8], [.25, 0, 1.5]], ['#ffffff', '#ffe3ef']), body = tri([[1.1, 0, .28], [-1, 0, 0], [0, .6, 0], [1.1, 0, -.28], [0, .6, 0], [-1, 0, 0], [1.1, 0, .28], [0, -.5, 0], [-1, 0, 0], [1.1, 0, -.28], [-1, 0, 0], [0, -.5, 0], [.7, .1, .22], [2.3, 1.4, 0], [.5, .4, 0], [.7, .1, -.22], [.5, .4, 0], [2.3, 1.4, 0], [2.3, 1.4, 0], [2.9, 1.05, 0], [2.1, 1.1, .06], [-.6, .1, .22], [-.6, .3, 0], [-2.7, 1.3, 0], [-.6, .1, -.22], [-2.7, 1.3, 0], [-.6, .3, 0]], ['#ffd9e8', '#ffeef5', '#f7b9d2', '#f3aecb', '#ff9cc4', '#ffb8d4', '#ff5f9a', '#ffc7de', '#ffd9e8']);
  const N = [...Array(9)].map((_, i) => { const h = new T.Group(), k = Math.ceil(i / 2), s = i % 2 ? 1 : -1, tint = ['#ffffff', '#ffd3e4', '#e2d4ff', '#ffe6bd', '#d3efff'][i % 5], m = M({ vertexColors: true, color: tint, side: T.DoubleSide, flatShading: true }); h.position.set(4 - k * 3, k * .8 + (i % 3) * .7 - 1.5, s * k * 3); h.scale.setScalar(1.5 - k * .1); g.add(h); put(body, m, h); const a = put(wing, m, h), b = put(wing, m, h); b.scale.z = -1; return { h, a, b, y: h.position.y, i }; });
  return { g, size: 6.5, move(t) { N.forEach(({ h, a, b, y, i }) => { const u = t * (6.4 + i % 3 * .5) + i * 1.1, f = Math.sin(u) * .75 * (Math.sin(t * .9 + i * .4) > -.45 ? 1 : .15) + .12; a.rotation.x = -f; b.rotation.x = f; h.position.y = y + Math.sin(u - .8) * .22; h.rotation.z = .06 + Math.sin(t + i) * .08; }); } };
};
const dragon = () => {
  const g = new T.Group(), n = 34, seg = new T.InstancedMesh(new T.SphereGeometry(1, 12, 9), M({ color: '#ffffff' }), n), spine = new T.InstancedMesh(new T.ConeGeometry(.42, 1.3, 5), M({ color: '#ffb84a', emissive: '#c06a10', emissiveIntensity: .3 }), n); for (const m of [seg, spine]) { m.frustumCulled = false; g.add(m); }
  for (let i = 0; i < n; i++) seg.setColorAt(i, mix('#ff8fbd', '#a08cf5', i / n * 1.15));
  const head = new T.Group(); g.add(head); ball(1.5, '#ff86b8', head, 0, 0, 0).scale.set(1.15, .95, 1); ball(.9, '#ffc2da', head, 1.55, -.3, 0).scale.set(1.15, .72, 1.05); const gold = { color: '#ffb84a', emissive: '#c06a10', emissiveIntensity: .3 };
  for (const s of [1, -1]) { ball(.36, '#ffffff', head, .95, .72, s * .85, { emissive: '#ffffff', emissiveIntensity: .3 }); ball(.19, '#4a1d42', head, 1.2, .8, s * 1.02, { emissiveIntensity: 0 }); const h = put(new T.ConeGeometry(.24, 2.3, 7), M(gold), head, -.6, 1.75, s * .72); h.rotation.set(s * .3, 0, .6); put(new T.ConeGeometry(.4, 1.7, 5), M({ color: '#ffd9e8' }), head, -1.2, .1, s * 1.35).rotation.set(s * 1.2, 0, 1); ball(.14, '#c94a80', head, 2.4, -.02, s * .32); }
  const beard = [1, -1].map(s => { const q = skin(12, 5, (t, a, p) => p.set(-t * 4.8 + Math.cos(a) * .001, Math.sin(a) * .11 * (1 - t), Math.cos(a) * .11 * (1 - t)), t => mix('#ffb84a', '#fff0d0', t)); put(q, M({ vertexColors: true }), head, 2.1, -.45, s * .7); return { q, s }; });
  const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), pt = (i, t, o) => o.set(9 - i * .68, Math.sin(t * 2.2 - i * .31) * 2.1 * (1 - .45 * (1 - i / n)), Math.cos(t * 1.7 - i * .3) * 1.7), a = V(), b = V(), s3 = V();
  return { g, size: 7.5, move(t) {
    for (let i = 0; i < n; i++) { pt(i, t, a); pt(i + .5, t, b); const an = Math.atan2(a.y - b.y, a.x - b.x), r = 1.2 * Math.sin(Math.PI * Math.min(1, (i + 7) / (n + 7))) ** .7 + .14; q.setFromEuler(e.set(0, 0, an)); seg.setMatrixAt(i, m4.compose(a, q, s3.set(r * .8, r, r))); spine.setMatrixAt(i, m4.compose(b.set(-Math.sin(an) * r * 1.1, Math.cos(an) * r * 1.1, 0).add(a), q, s3.setScalar(r * .85))); }
    seg.instanceMatrix.needsUpdate = spine.instanceMatrix.needsUpdate = true; pt(-1.6, t, head.position); pt(0, t, a); head.rotation.z = Math.atan2(head.position.y - a.y, head.position.x - a.x) * .6; beard.forEach(({ q, s }) => bend(q, (x, y, z, i, A) => A.setXYZ(i, x, y + Math.sin(t * 3 + x * .9) * .5 * (-x / 4), z - x * .22 * s + Math.sin(t * 2.3 + x * .7) * .4 * (-x / 4) * s)));
  } };
};

export const ZOO = [['whale', '云鲸', whale], ['manta', '飞鳐', manta], ['jelly', '星空水母', jelly], ['balloons', '热气球', balloons], ['cranes', '纸鹤群', cranes], ['dragon', '云龙', dragon]];
/* 一次飞过一位。跟着球走，但朝向慢半拍，转弯时能看出远近 */
export const makeZoo = (scene, STAY = 10) => {
  const all = ZOO.map(([id, name, f]) => { const a = f(); a.id = id; a.name = name; a.g.visible = false; a.root = new T.Group(); a.root.add(a.g); scene.add(a.root); a.move(0); return a; });
  let now = null, t = 0, dir = 1, yaw = 0, y = 0, play = -1; const f = V(), n = V(), RIGHT = V();
  return {
    all, get on() { return now; }, get played() { return play >= 0; },
    show(id, pos, face) { this.hide(); now = all.find(a => a.id === id); now.g.visible = true; t = 0; play = -1; dir = Math.random() < .5 ? -1 : 1; yaw = face; y = pos.y; },
    hide() { if (now) now.g.visible = false; now = null; },
    poke() { if (!now || play >= 0) return false; play = 0; return true; }, // 被点到：翻个跟头，加速飞走
    step(dt, pos, face, wide) { // 路线：从一侧远处飞进来，横过画面，从另一侧飞出去
      if (!now) return; t += dt; if (play >= 0) play += dt; const k = t / STAY; if (k > 1 || play > 2.2) return this.hide();
      let d = face - yaw; d -= Math.round(d / 6.2832) * 6.2832; yaw += d * (1 - Math.exp(-1.5 * dt)); y += (pos.y - y) * (1 - Math.exp(-3 * dt)); y = Math.min(pos.y + 26, Math.max(pos.y - 14, y));
      const u = k * 2 - 1, D = 60 + u * u * 26, x = dir * u * (wide ? 62 : 38), jump = play >= 0 ? Math.sin(Math.min(1, play / 1.1) * Math.PI) * 7 + Math.max(0, play - 1) ** 2 * 40 : 0; f.set(-Math.sin(yaw), 0, -Math.cos(yaw)); RIGHT.set(Math.cos(yaw), 0, -Math.sin(yaw));
      n.copy(pos).setY(y).addScaledVector(f, D).addScaledVector(RIGHT, x); n.y += (wide ? 9 : 15) + Math.sin(t * .9) * 1.4 + jump; now.root.position.copy(n);
      now.root.rotation.set(0, yaw + (dir > 0 ? 0 : Math.PI) + (dir > 0 ? -1 : 1) * .42 * (1 - u), 0); now.root.rotation.z = play >= 0 ? sm(play / 1.1) * 6.2832 : 0; now.root.scale.setScalar(sm(t / .8) * (wide ? 1.2 : 1.6)); now.move(t * (play >= 0 ? 1.8 : 1));
    },
  };
};
