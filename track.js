// 赛道生成器。一局是一条连续的三维曲线，十二段首尾相接：转弯、断崖、俯冲、翻滚圈、螺旋。
// 比赛逻辑只认“从起点走了多远 s、偏左偏右 x、离地多高 h”，由 at() 和 quat() 换算成空间里的位置和朝向。
import * as T from './vendor/three.module.min.js';
import { rng, mix } from './rand.js';

export const LEN = 400;            // 每段长度，一局十九段
export const TAIL = 160;           // 终点之后再多算一段
const A = 60;                      // 起点之前多算一段，每米一个点
const P0 = -.12;                   // 平时的坡度
let rand = Math.random; // 比赛时换成按种子来的随机数，同一个种子铺出同一条路
const rnd = (a, b) => a + rand() * (b - a), pm = () => rand() < .5 ? -1 : 1, shuffle = a => mix(a, rand);
const sm = k => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };
const plateau = (k, e = .25) => sm(k / e) * sm((1 - k) / e); // 两头缓起缓落的平台

/* 每种路段：m 是长度，put(写入器, 起点, 方向) 往坡度、朝向、侧倾里写 */
const turn = (m, ang, bank) => ({ m, put(w, a, d) { let sum = 0; for (let i = 0; i < m; i++) sum += plateau(i / m, .3); for (let i = 0; i < m; i++) { const k = plateau(i / m, .3); w.yawRate[a + i] += d * ang * k / sum; w.roll[a + i] += d * bank * k; } } });
const KIND = {
  bend: () => turn(60, rnd(.7, 1.1), .32),
  hairpin: () => turn(96, rnd(2.2, 2.7), .5),
  snake: () => ({ m: 112, put(w, a, d) { [1, -1, 1].forEach((k, i) => turn(i === 1 ? 48 : 32, i === 1 ? 1.5 : .8, .42).put(w, a + [0, 32, 80][i], d * k)); } }),
  waves: () => ({ m: 84, put(w, a) { for (let i = 0; i < 84; i++) w.pitch[a + i] += .34 * Math.sin(i / 84 * Math.PI * 4) * plateau(i / 84, .12); } }),
  dive: () => ({ m: 88, put(w, a) { for (let i = 0; i < 88; i++) w.pitch[a + i] += i < 24 ? .32 * sm(i / 24) : i < 42 ? .32 - 1.25 * sm((i - 24) / 18) : i < 62 ? -.93 : -.93 * (1 - sm((i - 62) / 26)); } }),
  // 断崖：路在这里断开，球沿抛物线坠下去，落在下面那段路上
  gap: () => ({ m: 100, put(w, a) { for (let i = 0; i < 100; i++) w.pitch[a + i] += i < 20 ? .36 * sm(i / 20) : i < 72 ? .36 - 1.32 * (i - 20) / 52 : -.96 * (1 - sm((i - 72) / 28)); w.gaps.push([a + 20, a + 70]); } }),
  // 长断崖：飞四秒多，人在空中选落点
  leap: () => ({ m: 250, put(w, a) { for (let i = 0; i < 250; i++) w.pitch[a + i] += i < 22 ? .5 * sm(i / 22) : i < 224 ? .5 - 1.12 * (i - 22) / 202 : -.62 * (1 - sm((i - 224) / 26)); w.gaps.push([a + 22, a + 222]); } }),
  loop: () => ({ m: 118, put(w, a, d) { let sum = 0, c = 0; for (let i = 0; i < 118; i++) sum += plateau(i / 118, .2); for (let i = 0; i < 118; i++) { c += plateau(i / 118, .2) / sum; w.pitch[a + i] += 2 * Math.PI * c - P0 * plateau(i / 118, .1); w.side[a + i] += d * 25 * sm(i / 117); } for (let i = a + 118; i < LEN; i++) { w.pitch[i] += 2 * Math.PI; w.side[i] += d * 25; } } }),
  cork: () => ({ m: 92, put(w, a, d) { for (let i = 0; i < 92; i++) { const r = 2 * Math.PI * d * sm(i / 91); w.roll[a + i] += r; w.lift[a + i] = 5 * plateau(i / 92, .2); } for (let i = a + 92; i < LEN; i++) w.roll[i] += 2 * Math.PI * d; } }),
  helix: () => ({ m: 176, put(w, a, d) { turn(176, 2 * Math.PI, .52).put(w, a, d); for (let i = 0; i < 176; i++) w.pitch[a + i] -= .2 * plateau(i / 176, .15); } }),
};
const STAR = ['gap', 'loop', 'cork', 'helix', 'dive'], FILL = ['bend', 'hairpin', 'snake', 'waves', 'dive'];

const v = new T.Vector3(), u = new T.Vector3(), e = new T.Euler(0, 0, 0, 'YXZ'), q = new T.Quaternion(), q2 = new T.Quaternion();
const blur = (a, r) => { const N = a.length; for (let pass = 0; pass < 2; pass++) { const b = a.slice(); for (let i = 0; i < N; i++) { let s = 0; for (let k = -r; k <= r; k++) s += b[Math.min(N - 1, Math.max(0, i + k))]; a[i] = s / (2 * r + 1); } } return a; };

// 一段的坡度、朝向、侧倾，两头留平直，好和前后接上
const design = (names, wobble) => {
  const f = () => new Float64Array(LEN), w = { yawRate: f(), pitch: f().fill(P0), roll: f(), side: f(), lift: f(), gaps: [] }, feats = []; let at = rnd(52, 62);
  const parts = names.map(k => [k, KIND[k]()]), spare = LEN - 80 - at - parts.reduce((n, p) => n + p[1].m, 0);
  parts.forEach(([k, p], i) => { at += rnd(0, Math.max(0, spare) / (parts.length - i) * .55); const a = Math.round(at), d = pm(); p.put(w, a, d); feats.push({ k, d, a, b: a + p.m }); at = a + p.m; });
  const ph = rnd(0, 6.28); for (let i = 0; i < LEN; i++) w.yawRate[i] += wobble * Math.cos(i / 27 + ph) * sm(i / 40) * sm((LEN - 60 - i) / 40);
  blur(w.yawRate, 4); blur(w.pitch, 4); blur(w.roll, 4); return { w, feats };
};
const flatLeg = () => ({ w: { yawRate: new Float64Array(LEN), pitch: new Float64Array(LEN).fill(P0), roll: new Float64Array(LEN), side: new Float64Array(LEN), lift: new Float64Array(LEN), gaps: [] }, feats: [] });
const raw = new T.Vector3(), prev = new T.Vector3(), up0 = new T.Vector3();
// 从 st 记下的位置和朝向接着往下走 n 米，写进 o 的第 at0 个点开始
const walk = (o, { w }, st, at0, n) => {
  raw.copy(st.raw); prev.copy(st.prev); let yaw = st.yaw;
  for (let i = 0; i < n; i++) {
    const g = at0 + i, j = g * 4; yaw += w.yawRate[i]; q.setFromEuler(e.set(w.pitch[i], yaw, 0)); up0.set(0, 1, 0).applyQuaternion(q); q2.setFromEuler(e.set(w.pitch[i], yaw, w.roll[i])); v.set(0, 0, -1).applyQuaternion(q2);
    if (g) { u.set(1, 0, 0).applyQuaternion(q2); o.kx[g] = u.dot(v) - u.dot(prev); u.set(0, 1, 0).applyQuaternion(q2); o.ky[g] = u.dot(v) - u.dot(prev); raw.add(v); const d = i ? w.side[i] - w.side[i - 1] : 0; raw.x += Math.cos(yaw) * d; raw.z -= Math.sin(yaw) * d; } prev.copy(v); o.grade[g] = v.y;
    u.copy(raw);
    if (w.lift[i]) { u.addScaledVector(up0, w.lift[i]); v.set(0, 1, 0).applyQuaternion(q2); u.addScaledVector(v, -w.lift[i]); } // 螺旋翻滚：绕着路面上方的轴转
    o.pos.set([u.x, u.y, u.z], g * 3); o.rot.set([q2.x, q2.y, q2.z, q2.w], j); const R = o.rot;
    if (g && R[j] * R[j - 4] + R[j + 1] * R[j - 3] + R[j + 2] * R[j - 2] + R[j + 3] * R[j - 1] < 0) for (let k = 0; k < 4; k++) R[j + k] *= -1;
  }
  return { raw: raw.clone(), prev: prev.clone(), yaw };
};
// 路不能和自己撞上：隔得远的两段，要么水平离得开，要么上下离得开。从新到旧比，已经高出很多的老路不用再比
const clear = (P, from, to) => { for (let i = from; i < to; i += 5) for (let j = i - 45; j >= 0; j -= 5) { const y = P[j * 3 + 1] - P[i * 3 + 1]; if (y > 160) break; if (Math.abs(y) < 17) { const x = P[i * 3] - P[j * 3], z = P[i * 3 + 2] - P[j * 3 + 2]; if (x * x + z * z < 500) return false; } } return true; };

const cl = (x, a, b) => x < a ? a : x > b ? b : x;
class Track {
  constructor(t) { Object.assign(this, t); this.n = this.grade.length; this.q = new T.Quaternion(); }
  num(a, s) { const f = cl(s + A, 0, this.n - 1.001), i = f | 0; return a[i] + (a[i + 1] - a[i]) * (f - i); }
  quat(s, out) { const f = cl(s + A, 0, this.n - 1.001), i = f | 0, k = f - i, r = this.rot, j = i * 4; return out.set(r[j] + (r[j + 4] - r[j]) * k, r[j + 1] + (r[j + 5] - r[j + 1]) * k, r[j + 2] + (r[j + 6] - r[j + 2]) * k, r[j + 3] + (r[j + 7] - r[j + 3]) * k).normalize(); }
  at(x, s, h, out) { const f = cl(s + A, 0, this.n - 1.001), i = f | 0, k = f - i, p = this.pos, j = i * 3; this.quat(s, this.q); return out.set(x, h, f - s - A).applyQuaternion(this.q).add(v.set(p[j] + (p[j + 3] - p[j]) * k, p[j + 1] + (p[j + 4] - p[j + 1]) * k, p[j + 2] + (p[j + 5] - p[j + 2]) * k)); }
  flat(s) { this.quat(s, q); v.set(0, 0, -1).applyQuaternion(q); if (v.y * v.y > .8) return this.flat(s - 12); u.set(0, 1, 0).applyQuaternion(q); const g = u.y < 0 ? -1 : 1; return Math.atan2(-v.x * g, -v.z * g); } // 只取水平朝向，给楼和招牌用
  inner(x, s) { return cl(this.num(this.kx, s) * x * .55, -.12, .14); } // 正数表示正走在内侧
  tight(s) { return cl(this.num(this.ky, s) * 14, 0, 1); }        // 往上弯得多急，翻滚圈里镜头要收近
  air(s) { return this.gaps.find(g => s > g[0] && s < g[1]) || null; }
  feat(s) { return this.feats.find(f => s >= f.a && s < f.b) || null; }
  side(s) { return this.sides.find(c => s > c.a - 8 && s < c.b + 4) || null; }
  push(s) { return cl(1 - .42 * (this.num(this.grade, s) + .12), .8, 1.3); } // 下坡快，上坡慢
}
const pick = (star, calm) => { if (star === 'leap') return ['leap']; if (calm) return ['bend', 'bend']; const names = [star]; let left = 258 - KIND[star]().m; for (const k of shuffle(FILL)) { const m = KIND[k]().m; if (m <= left && k !== star && names.length < 3) { names.push(k); left -= m; } } return shuffle(names); };
// plan：每一棒的重头戏，前后再配一两段普通弯。十二段接成一条路，接缝处位置、朝向、坡度都连着
export const makeTrack = (plan, calm, seed) => {
  const n = A + plan.length * LEN + TAIL, o = { pos: new Float32Array(n * 3), rot: new Float32Array(n * 4), kx: new Float32Array(n), ky: new Float32Array(n), grade: new Float32Array(n) }, feats = [], gaps = [];
  let st = walk(o, flatLeg(), { raw: new T.Vector3(), prev: new T.Vector3(0, 0, -1), yaw: 0 }, 0, A);
  plan.forEach((star, leg) => {
    const g = A + leg * LEN; let d, end;
    for (let k = 0; k < 90; k++) { rand = seed === undefined ? Math.random : rng(seed, 'leg', leg, k); d = design(k < 70 ? pick(star, calm) : ['bend'], k < 70 ? .012 : 0); end = walk(o, d, st, g, LEN); if (clear(o.pos, g, g + LEN)) break; }
    st = end; d.feats.forEach(f => feats.push({ ...f, a: f.a + leg * LEN, b: f.b + leg * LEN })); d.w.gaps.forEach(x => gaps.push(x.map(i => i + leg * LEN)));
  });
  rand = Math.random; walk(o, flatLeg(), st, n - TAIL, TAIL);
  const z = [o.pos[A * 3], o.pos[A * 3 + 1], o.pos[A * 3 + 2]]; for (let i = 0; i < n * 3; i++) o.pos[i] -= z[i % 3];
  blur(o.kx, 3); blur(o.ky, 3);
  const t = new Track({ ...o, feats, gaps, legs: plan.length, end: plan.length * LEN + TAIL }); t.leaps = gaps.filter(g => g[1] - g[0] > 120); t.sides = feats.filter(f => f.k === 'loop').map(f => sideCam(t, f));
  t.arches = []; for (let leg = 0; leg < plan.length; leg++) for (let i = 0; i < 5; i++) { let s = leg * LEN + 44 + i * 74; for (let k = 0; k < 20 && (t.feat(s) && !['bend', 'hairpin', 'snake'].includes(t.feat(s).k)); k++) s += 6; if (s > (t.arches.at(-1) ?? 0) + 14 && s < (leg + 1) * LEN - 24) t.arches.push(s); }
  return t;
};
// 翻滚圈的侧面机位：站在圈外，正对圆心
const sideCam = (t, f) => { const c = new T.Vector3(), o = new T.Vector3(); let n = 0; for (let s = f.a + 12; s < f.b - 12; s += 4) { c.add(t.at(0, s, 0, o)); n++; } c.divideScalar(n); const a = t.flat(f.a + 2), eye = new T.Vector3(c.x - Math.cos(a) * f.d * 37 + Math.sin(a) * 13, c.y + 1, c.z + Math.sin(a) * f.d * 37 + Math.cos(a) * 13); return { a: f.a, b: f.b, c, eye }; };
// 一局的安排：开场先坠一次，从第 2 段起每三段一处长断崖，其余随机；最后多接一段平路，冲线后滑行用
export const makePlan = (calm, seed) => { const r = calm ? Array(12).fill('bend') : mix(['loop', 'cork', 'helix', 'dive', 'loop', 'cork', 'helix', 'dive', 'loop', 'cork', 'helix', 'dive'], seed === undefined ? Math.random : rng(seed, 'plan')); return [calm ? 'bend' : 'gap', ...[0, 2, 4, 6, 8, 10].flatMap(i => ['leap', r[i], r[i + 1]]), 'bend']; };
export const KINDS = Object.keys(KIND);
