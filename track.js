// 赛道生成器。每一棒是一条真正的三维曲线：转弯、断崖、俯冲、翻滚圈、螺旋。
// 比赛逻辑只认“走了多远 s、偏左偏右 x、离地多高 h”，由 at() 和 quat() 换算成空间里的位置和朝向。
import * as T from './vendor/three.module.min.js';

export const LEN = 400;            // 每棒赛道长度
const A = 60, B = 160, N = A + LEN + B + 1; // 起点前、终点后各多算一段，每米一个点
const P0 = -.12;                   // 平时的坡度
const rnd = (a, b) => a + Math.random() * (b - a), pm = () => Math.random() < .5 ? -1 : 1;
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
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
  loop: () => ({ m: 118, put(w, a, d) { let sum = 0, c = 0; for (let i = 0; i < 118; i++) sum += plateau(i / 118, .2); for (let i = 0; i < 118; i++) { c += plateau(i / 118, .2) / sum; w.pitch[a + i] += 2 * Math.PI * c - P0 * plateau(i / 118, .1); w.side[a + i] += d * 25 * sm(i / 117); } for (let i = a + 118; i < N; i++) { w.pitch[i] += 2 * Math.PI; w.side[i] += d * 25; } } }),
  cork: () => ({ m: 92, put(w, a, d) { for (let i = 0; i < 92; i++) { const r = 2 * Math.PI * d * sm(i / 91); w.roll[a + i] += r; w.lift[a + i] = 5 * plateau(i / 92, .2); } for (let i = a + 92; i < N; i++) w.roll[i] += 2 * Math.PI * d; } }),
  helix: () => ({ m: 176, put(w, a, d) { turn(176, 2 * Math.PI, .52).put(w, a, d); for (let i = 0; i < 176; i++) w.pitch[a + i] -= .2 * plateau(i / 176, .15); } }),
};
const STAR = ['gap', 'loop', 'cork', 'helix', 'dive'], FILL = ['bend', 'hairpin', 'snake', 'waves', 'dive'];

const v = new T.Vector3(), u = new T.Vector3(), e = new T.Euler(0, 0, 0, 'YXZ'), q = new T.Quaternion(), q2 = new T.Quaternion();
const blur = (a, r) => { for (let pass = 0; pass < 2; pass++) { const b = a.slice(); for (let i = 0; i < N; i++) { let s = 0; for (let k = -r; k <= r; k++) s += b[Math.min(N - 1, Math.max(0, i + k))]; a[i] = s / (2 * r + 1); } } return a; };

const build = (names, wobble) => {
  const f = () => new Float64Array(N), w = { yawRate: f(), pitch: f().fill(P0), roll: f(), side: f(), lift: f(), gaps: [] }, feats = []; let at = A + rnd(52, 62);
  const parts = names.map(k => [k, KIND[k]()]), spare = A + LEN - 80 - at - parts.reduce((n, p) => n + p[1].m, 0); if (spare < 0) return null;
  parts.forEach(([k, p], i) => { at += rnd(0, spare / (parts.length - i) * .55); const a = Math.round(at), d = pm(); p.put(w, a, d); feats.push({ k, d, a: a - A, b: a - A + p.m }); at = a + p.m; });
  const ph = rnd(0, 6.28); for (let i = 0; i < N; i++) { const s = i - A; w.yawRate[i] += wobble * Math.cos(s / 27 + ph) * sm(s / 40) * sm((LEN - 60 - s) / 40); }
  blur(w.yawRate, 4); blur(w.pitch, 4); blur(w.roll, 4);
  const pos = new Float32Array(N * 3), rot = new Float32Array(N * 4), kx = new Float32Array(N), ky = new Float32Array(N), grade = new Float32Array(N), raw = new T.Vector3(), prev = new T.Vector3(), up0 = new T.Vector3();
  let yaw = 0; for (let i = 0; i < A; i++) yaw -= w.yawRate[i];
  for (let i = 0; i < N; i++) {
    yaw += w.yawRate[i]; q.setFromEuler(e.set(w.pitch[i], yaw, 0)); up0.set(0, 1, 0).applyQuaternion(q); q2.setFromEuler(e.set(w.pitch[i], yaw, w.roll[i])); v.set(0, 0, -1).applyQuaternion(q2);
    if (i) { u.set(1, 0, 0).applyQuaternion(q2); kx[i] = u.dot(v) - u.dot(prev); u.set(0, 1, 0).applyQuaternion(q2); ky[i] = u.dot(v) - u.dot(prev); raw.add(v); const d = w.side[i] - w.side[i - 1]; raw.x += Math.cos(yaw) * d; raw.z -= Math.sin(yaw) * d; } prev.copy(v); grade[i] = v.y;
    u.copy(raw);
    if (w.lift[i]) { u.addScaledVector(up0, w.lift[i]); v.set(0, 1, 0).applyQuaternion(q2); u.addScaledVector(v, -w.lift[i]); } // 螺旋翻滚：绕着路面上方的轴转
    pos.set([u.x, u.y, u.z], i * 3); rot.set([q2.x, q2.y, q2.z, q2.w], i * 4);
    if (i && rot[i * 4] * rot[i * 4 - 4] + rot[i * 4 + 1] * rot[i * 4 - 3] + rot[i * 4 + 2] * rot[i * 4 - 2] + rot[i * 4 + 3] * rot[i * 4 - 1] < 0) for (let k = 0; k < 4; k++) rot[i * 4 + k] *= -1;
  }
  const o = [pos[A * 3], pos[A * 3 + 1], pos[A * 3 + 2]]; for (let i = 0; i < N * 3; i++) pos[i] -= o[i % 3];
  blur(kx, 3); blur(ky, 3);
  return { pos, rot, kx, ky, grade, yaw, feats, gaps: w.gaps.map(g => g.map(i => i - A)) };
};
// 路不能和自己撞上：隔得远的两段，要么水平离得开，要么上下离得开
const clear = t => { for (let i = 0; i < N; i += 5) for (let j = i + 45; j < N; j += 5) { const x = t.pos[i * 3] - t.pos[j * 3], y = t.pos[i * 3 + 1] - t.pos[j * 3 + 1], z = t.pos[i * 3 + 2] - t.pos[j * 3 + 2]; if (Math.abs(y) < 17 && x * x + z * z < 500) return false; } return true; };

const cl = (x, a, b) => x < a ? a : x > b ? b : x;
class Track {
  constructor(t) { Object.assign(this, t); this.q = new T.Quaternion(); }
  num(a, s) { const f = cl(s + A, 0, N - 1.001), i = f | 0; return a[i] + (a[i + 1] - a[i]) * (f - i); }
  quat(s, out) { const f = cl(s + A, 0, N - 1.001), i = f | 0, k = f - i, r = this.rot, j = i * 4; return out.set(r[j] + (r[j + 4] - r[j]) * k, r[j + 1] + (r[j + 5] - r[j + 1]) * k, r[j + 2] + (r[j + 6] - r[j + 2]) * k, r[j + 3] + (r[j + 7] - r[j + 3]) * k).normalize(); }
  at(x, s, h, out) { const f = cl(s + A, 0, N - 1.001), i = f | 0, k = f - i, p = this.pos, j = i * 3; this.quat(s, this.q); return out.set(x, h, f - s - A).applyQuaternion(this.q).add(v.set(p[j] + (p[j + 3] - p[j]) * k, p[j + 1] + (p[j + 4] - p[j + 1]) * k, p[j + 2] + (p[j + 5] - p[j + 2]) * k)); }
  flat(s) { this.quat(s, q); v.set(0, 0, -1).applyQuaternion(q); if (v.y * v.y > .8) return this.flat(s - 12); u.set(0, 1, 0).applyQuaternion(q); const g = u.y < 0 ? -1 : 1; return Math.atan2(-v.x * g, -v.z * g); } // 只取水平朝向，给楼和招牌用
  inner(x, s) { return cl(this.num(this.kx, s) * x * .55, -.12, .14); } // 正数表示正走在内侧
  tight(s) { return cl(this.num(this.ky, s) * 14, 0, 1); }        // 往上弯得多急，翻滚圈里镜头要收近
  air(s) { return this.gaps.find(g => s > g[0] && s < g[1]) || null; }
  feat(s) { return this.feats.find(f => s >= f.a && s < f.b) || null; }
  push(s) { return cl(1 - .42 * (this.num(this.grade, s) + .12), .8, 1.3); } // 下坡快，上坡慢
}
// star：这一棒的重头戏。前后再配一两段普通弯
export const makeTrack = (star, calm) => {
  let t; for (let n = 0; n < 60; n++) {
    let names; if (calm) names = shuffle(['bend', 'bend']); else { names = [star]; let left = 258 - KIND[star]().m; for (const k of shuffle(FILL)) { const m = KIND[k]().m; if (m <= left && k !== star && names.length < 3) { names.push(k); left -= m; } } names = shuffle(names); }
    t = build(names, .012) || t; if (t && clear(t)) break;
  }
  t = new Track(t); t.side = sideCam(t); return t;
};
// 一局十棒的重头戏：每种至少出现两次，第一棒就让人坠下去
// 翻滚圈的侧面机位：站在圈外，正对圆心
export const sideCam = t => { const f = t.feats.find(f => f.k === 'loop'); if (!f) return null; const c = new T.Vector3(), o = new T.Vector3(); let n = 0; for (let s = f.a + 12; s < f.b - 12; s += 4) { c.add(t.at(0, s, 0, o)); n++; } c.divideScalar(n); const a = t.flat(f.a + 2), eye = new T.Vector3(c.x - Math.cos(a) * f.d * 37 + Math.sin(a) * 13, c.y + 1, c.z + Math.sin(a) * f.d * 37 + Math.cos(a) * 13); return { a: f.a, b: f.b, c, eye }; };
export const makePlan = calm => calm ? Array(10).fill('bend') : ['gap', ...shuffle(['loop', 'cork', 'helix', 'gap', 'loop', 'dive', 'helix', 'cork', 'gap'])];
export const KINDS = Object.keys(KIND);
