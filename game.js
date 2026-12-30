import * as T from './vendor/three.module.min.js';
import { makeFx } from './fx.js';
import { makeTrack, makePlan, LEN } from './track.js';
import { BANK, SUBJECTS } from './questions.js';

/* ---------- 可调参数 ---------- */
const LEGS = 10;          // 一局几题
const V0 = 40;            // 基础速度，不点答案约 10 秒跑完一棒
const VMAX = 66;          // 选定后的最高速度
const ACCEL = 0.9;        // 选定后加速的快慢
const TUBE_OK = 1.0, TUBE_NO = 5.0; // 直通、绕路的秒数
const LANE = [-4.6, 0, 4.6];
const BET_NO = 6.4, BET_BURST = 2.4;      // 加注答错，绕路的秒数
const FULL = 6;           // 几颗星星攒满
const PERFECT = 0.3;      // 完美起跑的时间窗
const BEATS = [1.4, 2.7, 4.0]; // 绕路时光环经过球的时刻
const BEAT_WIN = 0.22, BEAT_CUT = 0.5; // 踩点的宽容度，踩中省多少秒
const REVIEW_DAYS = [1, 3, 7];
const RIVALS = [          // skill 答对率，think 几秒后选定
  { name: '阿借', color: '#7cc0f7', skill: .85, think: 2.8 },
  { name: '小贷', color: '#a88af2', skill: .7, think: 2.2 },
  { name: '函证侠', color: '#74d6b8', skill: .95, think: 4.2 },
  { name: '老假账', color: '#ffa873', skill: .2, think: 1.2 },
];

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = t => `${Math.floor(t / 60)}:${(Math.floor(t * 10) % 600 / 10).toFixed(1).padStart(4, '0')}`;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- 存档：设置、最好成绩、错题 ---------- */
const KEY = 'cpa-race-v1';
let save = { tips: {}, eggs: {}, skin: '', sub: 'mix', slow: false, sound: true, best: {}, wrong: {}, seen: {}, right: {}, games: 0 };
try { save = { ...save, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { /* 无痕模式等 */ }
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* 存不了就只玩这一次 */ } };
const bestKey = () => save.sub + (save.slow ? '-slow' : '');
const today = () => { const d = new Date(); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };

/* ---------- 声音 ---------- */
let ac;
const beep = (f0, f1, dur, type = 'square', vol = .06, wait = 0) => {
  if (!save.sound || !ac) return;
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + wait;
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur);
};
const sfx = {
  pick: () => beep(420, 720, .09), tick: () => beep(440, 440, .1), go: () => beep(880, 880, .28),
  ok: n => { const k = 2 ** (Math.min(n - 1, 7) / 12); [523, 659, 784, 1047].forEach((f, i) => beep(f * k, f * k, i === 3 ? .34 : .1, 'triangle', .16, i * .07)); }, // 连对越多，音越高
  star: n => beep(700 + n * 90, 1000 + n * 90, .1, 'triangle', .1), full: () => { [660, 880, 1320].forEach((f, i) => beep(f, f, .12, 'triangle', .1, i * .07)); },
  jump: () => beep(300, 760, .2, 'triangle', .12), fall: () => beep(1300, 160, 1.1, 'triangle', .1), land: () => { beep(150, 45, .32, 'sine', .3); beep(420, 1200, .22, 'triangle', .08, .05); }, dash: () => beep(200, 1100, .35, 'triangle', .12), bet: () => { beep(520, 780, .1); beep(780, 1170, .16, 'square', .06, .1); },
  egg: () => { [523, 659, 784, 1047, 1319].forEach((f, i) => beep(f, f, .2, 'triangle', .11, i * .09)); },
  no: () => { beep(330, 311, .16, 'square', .06); beep(233, 208, .4, 'square', .06, .17); beep(160, 60, .5, 'triangle', .16, .17); },
};
const wakeAudio = () => { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch { /* 没有声音也能玩 */ } };
const buzz = ms => { try { navigator.vibrate?.(ms); } catch { /* iPhone 不支持 */ } };

/* ---------- 场景 ---------- */
const canvas = $('view');
let R;
try { R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
catch { $('best').textContent = '这个浏览器打不开 3D 画面'; throw new Error('WebGL unavailable'); }
const scene = new T.Scene(), cam = new T.PerspectiveCamera(80, .5, .3, 900);
scene.fog = new T.FogExp2('#ffe5ee', .0058);
let tr = makeTrack('bend', true); const at = (x, s, h, o) => tr.at(x, s, h, o); // 当前这一棒的赛道
const hdr = (c, k) => new T.Color(c).multiplyScalar(k); // 超过 1 的亮度会泛光
const basic = o => new T.MeshBasicMaterial(o);
const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
const V = (...p) => new T.Vector3(...p);
const add = (geo, mat, parent = scene) => { const m = new T.Mesh(geo, mat); m.frustumCulled = false; parent.add(m); return m; };
const FS = 'Race,"PingFang SC","HarmonyOS Sans SC","Noto Sans SC","Noto Sans CJK SC","Microsoft YaHei",sans-serif';

scene.add(new T.HemisphereLight('#ffffff', '#ffb9d6', 2.5));
const sun = new T.DirectionalLight('#fff4ee', 1.7); sun.position.set(-7, 24, 5); scene.add(sun);

// 天空
const skyC = document.createElement('canvas'); skyC.width = 4; skyC.height = 256;
const skyT = new T.CanvasTexture(skyC); skyT.colorSpace = T.SRGBColorSpace;
const sky = add(new T.SphereGeometry(600, 24, 24), new T.MeshBasicMaterial({ map: skyT, side: T.BackSide, fog: false, depthWrite: false })); sky.renderOrder = -1;
const now5 = [...Array(5)].map(() => new T.Color('#ffe5ee')), to5 = now5.map(c => c.clone()); let den = .0044, denTo = .0044, skyMix = 0;
const paintSky = s => { [...s.sky, s.fog].forEach((c, i) => to5[i].set(c)); denTo = s.density; skyMix = 1; }; // 换科目时慢慢变色
const fadeSky = dt => {
  if (skyMix <= 0) return; skyMix -= dt * .6; const k = 1 - Math.exp(-4 * dt); now5.forEach((c, i) => c.lerp(to5[i], k)); den += (denTo - den) * k;
  const g = skyC.getContext('2d'), q = g.createLinearGradient(0, 0, 0, 256), h = i => '#' + now5[i].getHexString();
  [[0, h(0)], [.2, h(0)], [.38, h(1)], [.5, h(2)], [.57, h(3)], [1, h(3)]].forEach(a => q.addColorStop(...a));
  g.fillStyle = q; g.fillRect(0, 0, 4, 256); skyT.needsUpdate = true; scene.fog.color.copy(now5[3]); scene.fog.density = den; hazes.forEach((m, i) => m.material.color.copy(now5[2]).lerp(now5[1], i % 3 * .18));
};

// 楼群
const winTex = tex(256, 512, (g, w, h) => {
  const b = g.createLinearGradient(0, 0, w, 0);[[0, '#ffffff'], [.35, '#fff3f8'], [.7, '#eeb6d1'], [1, '#ffffff']].forEach(a => b.addColorStop(...a)); g.fillStyle = b; g.fillRect(0, 0, w, h); // 左亮右暗，圆塔才有体积
  for (let y = 26; y < h; y += 64) for (let x = 14; x < w; x += 30) if (Math.random() < .55) { g.fillStyle = Math.random() < .5 ? '#ffd9a0' : '#eaa6c8'; g.globalAlpha = .75; g.beginPath(); g.ellipse(x + 4, y, 4, 9, 0, Math.PI, 0); g.lineTo(x + 8, y + 26); g.lineTo(x, y + 26); g.fill(); } // 拱形小窗
  g.globalAlpha = .5; g.fillStyle = '#fff'; for (let y = 0; y < h; y += 128) g.fillRect(0, y, w, 7);
});
winTex.wrapS = winTex.wrapT = T.RepeatWrapping; winTex.repeat.set(1, 3);
const FN = 40, N = 96, inst = (geo, n) => { const m = new T.InstancedMesh(geo, basic({ map: winTex }), n); m.frustumCulled = false; scene.add(m); return m; };
const cyl = new T.CylinderGeometry(.5, .5, 1, 28), city = inst(cyl, N * 2), blocks = inst(new T.CylinderGeometry(.62, .62, 1, 6), N), far = inst(cyl, FN * 2), roofs = inst(new T.ConeGeometry(.5, 1, 28), N), farRoofs = inst(new T.ConeGeometry(.5, 1, 20), FN); roofs.material.map = farRoofs.material.map = null;
// 云
const hazeT = tex(128, 128, g => { const q = g.createRadialGradient(64, 64, 4, 64, 64, 64); q.addColorStop(0, '#fff'); q.addColorStop(.4, '#fff9'); q.addColorStop(1, '#fff0'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); });
const cloudT = tex(512, 256, (g, w, h) => { for (let i = 0; i < 34; i++) { const u = Math.random(), R0 = (34 + Math.random() * 46) * (1 - Math.abs(u - .5) * 1.1), x = 80 + u * 352, y = (i < 12 ? 192 : 160) - Math.random() * 74 * (1 - Math.abs(u - .5) * 1.6), q = g.createRadialGradient(x, y - R0 * .2, R0 * .1, x, y, R0); const low = i < 12; q.addColorStop(0, low ? '#ffc9deb0' : '#ffffffe8'); q.addColorStop(.6, low ? '#ffd3e480' : '#ffffffa0'); q.addColorStop(1, low ? '#ffd3e400' : '#ffffff00'); g.fillStyle = q; g.fillRect(0, 0, w, h); } });
const hazes = [...Array(22)].map(() => add(new T.PlaneGeometry(92, 46), basic({ map: cloudT, transparent: true, opacity: .96, depthWrite: false, fog: false })));
const gq = new T.Quaternion(), gp = V(), UP = V(0, 1, 0), pv = V(), pw = V(); // 终点墙的朝向和位置
const buildCity = () => { // 楼立在真实空间里，沿着这一棒的路线摆；挡路的就压矮
  const m = new T.Matrix4(), q = new T.Quaternion(), p = new T.Vector3(), s = new T.Vector3(), tint = new T.Color(), roofC = ['#f79cc0', '#c7adf3', '#ffbfa3', '#ff9fb8'].map(c => new T.Color(c)), way = [];
  for (let k = -40; k <= LEN + 90; k += 6) way.push(at(0, k, 0, V())); if (tr.side) for (let k = 0; k <= 1; k += .2) way.push(V().lerpVectors(tr.side.eye, tr.side.c, k).add(V(0, -14, 0))); const low = Math.min(...way.map(a => a.y));
  const spot = (k, side, off) => { const c = at(0, Math.min(k, LEN), 0, pv), a = tr.flat(Math.min(k, LEN)), z = Math.max(0, k - LEN); return pw.set(c.x + Math.cos(a) * side * off - Math.sin(a) * z, c.y - z * .12, c.z - Math.sin(a) * side * off - Math.cos(a) * z); };
  const room = (x, z, r) => { let top = 1e9, bot = 1e9; for (const a of way) { const d = (a.x - x) ** 2 + (a.z - z) ** 2; if (d < (r + 17) ** 2) top = Math.min(top, a.y - 14); if (d < 130 ** 2) bot = Math.min(bot, a.y); } return [top, bot > 1e8 ? low : bot]; };
  const put = (mesh, i, x, y, z, w, h, c) => { mesh.setMatrixAt(i, m.compose(p.set(x, y + h / 2, z), q, s.set(w, h, w))); mesh.setColorAt(i, c); };
  for (let i = 0; i < N * 2; i++) {
    const w = 10 + Math.random() * 14, o = spot(-40 + Math.random() * (LEN + 480), i % 2 ? 1 : -1, 30 + w / 2 + Math.pow(Math.random(), 1.4) * 105), x = o.x, z = o.z, [top, bot] = room(x, z, w / 2), h2 = 10 + Math.random() * 20, cap = 12 + Math.random() * 14, y = bot - 58, h = Math.max(6, Math.min(o.y - 8 + Math.random() * 82, top - (i < N ? h2 + cap : 0)) - y);
    q.setFromAxisAngle(UP, Math.random() * 3); tint.setHSL([.93, .96, .78, .05][Math.random() * 4 | 0], .7, .88 + Math.random() * .1);
    if (i < N) { put(city, i * 2, x, y, z, w, h, tint); put(city, i * 2 + 1, x, y + h, z, w * .62, h2, tint); put(roofs, i, x, y + h + h2, z, w * .86, cap, roofC[i % 4]); } // 上面收一圈
    else put(blocks, i - N, x, y, z, w, h, tint);
  }
  for (let i = 0; i < FN; i++) {
    const w = 14 + Math.random() * 14, d = (i / FN - .5) * 330 + Math.random() * 6, o = spot(LEN + 105 + Math.random() * 130, 1, d), x = o.x, z = o.z, [top, bot] = room(x, z, w / 2), y = Math.min(bot, o.y) - 60, h = Math.max(6, Math.min(gp.y + (Math.abs(d) < 30 ? 6 : 34) + Math.random() * 50, top - 48) - y); tint.setHSL([.93, .78, .97][i % 3], .7, .94);
    put(far, i * 2, x, y, z, w, h, tint); put(far, i * 2 + 1, x, y + h, z, w * .55, 22, tint); put(farRoofs, i, x, y + h + 22, z, w * .8, 26, roofC[i % 4]);
  }
  for (const c of [city, blocks, far, roofs, farRoofs]) { c.instanceMatrix.needsUpdate = true; c.instanceColor.needsUpdate = true; }
  hazes.forEach((c, i) => { const o = spot(i * 27, i % 2 ? 1 : -1, 50 + (i * 37) % 46), [top] = room(o.x, o.z, 26); c.position.set(o.x, Math.min(o.y - 8 + (i * 13) % 11 + (i % 4 === 0 ? 34 : 0), top - 12), o.z); });
  flows.forEach((f, i) => { // 楼间流动的车灯
    const [sd, h] = f.at, cu = new T.CatmullRomCurve3([...Array(10)].map((_, k) => { const o = spot(-30 + k * 62, sd, 25 + 9 * Math.sin(k * 1.5 + i * 2)), t = room(o.x, o.z, 1)[0]; return V(o.x, Math.min(o.y + h + 7 * Math.cos(k * 1.1 + i), t < 1e8 && t < o.y - 16 ? t : 1e9), o.z); })); f.mesh.geometry.dispose(); f.mesh.geometry = new T.TubeGeometry(cu, 130, .22, 4);
  });
};

// 赛道
const W = 7.4, prof = [];
for (let i = 8; i >= 0; i--) { const a = i / 8 * 1.2; prof.push([-W - 2.6 * Math.sin(a), 2.6 - 2.6 * Math.cos(a)]); }
prof.push([-2.3, 0], [2.3, 0]); for (let i = 0; i <= 8; i++) { const a = i / 8 * 1.2; prof.push([W + 2.6 * Math.sin(a), 2.6 - 2.6 * Math.cos(a)]); }
const XM = prof.at(-1)[0];
const ROWS = 300, roadG = new T.BufferGeometry(), lips = new T.InstancedMesh(new T.BoxGeometry(2 * XM * .97, .16, .3), basic({ color: '#ff8fbc', fog: false, transparent: true, opacity: .75 }), 6), hoops = new T.InstancedMesh(new T.TorusGeometry(8.6, .1, 8, 64), basic({ fog: false, transparent: true, opacity: .62, depthWrite: false }), 24); lips.frustumCulled = hoops.frustumCulled = false; scene.add(lips, hoops);
{ const m = prof.length; roadG.setAttribute('position', new T.BufferAttribute(new Float32Array((ROWS + 1) * m * 3), 3)); roadG.setAttribute('uv', new T.BufferAttribute(new Float32Array((ROWS + 1) * m * 2), 2)); roadG.setIndex(new T.BufferAttribute(new Uint16Array(ROWS * (m - 1) * 6), 1)); }
const layRoad = t => { // 按这一棒的曲线重新铺路，断崖处留空
  tr = t; const m = prof.length, P = roadG.attributes.position.array, U = roadG.attributes.uv.array, I = roadG.index.array, sOf = j => -50 + (LEN + 50) * j / ROWS; let n = 0;
  for (let j = 0; j <= ROWS; j++) { const s = sOf(j); for (let i = 0; i < m; i++) { const [x, y] = prof[i], a = j * m + i; at(x, s, y, pv).toArray(P, a * 3); U[a * 2] = (x + XM) / (2 * XM); U[a * 2 + 1] = s / 60; } }
  for (let j = 0; j < ROWS; j++) if (!t.air(sOf(j + .5))) for (let i = 0; i < m - 1; i++) { const a = j * m + i; I.set([a, a + 1, a + m, a + 1, a + m + 1, a + m], n); n += 6; }
  roadG.setDrawRange(0, n); roadG.attributes.position.needsUpdate = roadG.attributes.uv.needsUpdate = roadG.index.needsUpdate = true;
  const M = new T.Matrix4(), q = new T.Quaternion(), one = V(1, 1, 1), c = new T.Color(), place = (mesh, i, s, h) => mesh.setMatrixAt(i, M.compose(at(0, s, h, pv), t.quat(s, q), one)); let k = 0;
  t.gaps.forEach(g => { place(lips, k++, g[0], -.2); place(lips, k++, g[1], -.2); }); lips.count = k; lips.instanceMatrix.needsUpdate = true; k = 0; // 断口两端的亮边
  for (const f of t.feats) if (f.k === 'gap' || f.k === 'cork' || f.k === 'dive') for (let s = f.a + 27; s < f.b - 24 && k < 24; s += 9) { place(hoops, k, s, 2.4); hoops.setColorAt(k, c.set(['#ff86b8', '#ffc072', '#fff', '#8fd4f7', '#b58cf8'][k++ % 5])); } // 坠落时穿过的光圈
  hoops.count = k; hoops.instanceMatrix.needsUpdate = true; if (hoops.instanceColor) hoops.instanceColor.needsUpdate = true;
  t.arches = []; for (let i = 0; i < 5; i++) { let s = 44 + i * 74; for (let n = 0; n < 20 && (t.feat(s) && !['bend', 'hairpin', 'snake'].includes(t.feat(s).k)); n++) s += 6; if (s > (t.arches.at(-1) ?? 0) + 14 && s < LEN - 24) t.arches.push(s); }
  arches.forEach(a => { t.arches.forEach((s, i) => a.setMatrixAt(i, M.compose(at(0, s, .2, pv), t.quat(s, q), pw.set(1, .92, 1)))); a.count = t.arches.length; a.instanceMatrix.needsUpdate = true; });
  at(0, LEN, 0, gp); gq.setFromAxisAngle(UP, t.flat(LEN)); for (const g of [gate, loops]) { g.position.copy(gp); g.quaternion.copy(gq); }
};
{
  const t = tex(512, 1024, (c, w, h) => {
    const px = x => (x + XM) / (2 * XM) * w;
    const q = c.createLinearGradient(0, 0, w, 0);[[0, '#ffc4da'], [.16, '#ffe2ec'], [.5, '#fff1f6'], [.84, '#eeddfa'], [1, '#d3bdf6']].forEach(a => q.addColorStop(...a)); c.fillStyle = q; c.fillRect(0, 0, w, h);
    c.lineCap = c.lineJoin = 'round'; c.lineWidth = 2;
    for (let k = 0; k < 26; k++) { const x = Math.random() * w, y = Math.random() * h, l = 80 + Math.random() * 200, g = c.createLinearGradient(0, y, 0, y + l); g.addColorStop(0, '#ffb6d300'); g.addColorStop(.5, '#ffb6d366'); g.addColorStop(1, '#ffb6d300'); c.strokeStyle = g; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + l); c.stroke(); }
    c.shadowBlur = 8; c.lineWidth = 6; for (const [x, k] of [[6, '#ff94bd'], [w - 6, '#b79af0'], [px(-W), '#ffffff'], [px(W), '#ffffff']]) { c.strokeStyle = c.shadowColor = k; c.beginPath(); c.moveTo(x, -20); c.lineTo(x, h + 20); c.stroke(); }
    c.shadowBlur = 8; c.lineWidth = 5; c.strokeStyle = c.shadowColor = '#f2a3c4'; for (const x of [-2.3, 2.3]) for (let y = 40; y < h; y += 256) { c.beginPath(); c.moveTo(px(x), y); c.lineTo(px(x), y + 120); c.stroke(); }
    c.shadowBlur = 6; c.shadowColor = '#ff9cc0'; c.lineWidth = 8; // 加速弧线
    LANE.forEach((x, i) => { for (let k = 0; k < 3; k++) { c.strokeStyle = `rgba(255,140,182,${.85 - k * .25})`; const y = 170 + i * 300 + k * 32; c.beginPath(); c.moveTo(px(x) - 34, y + 20); c.quadraticCurveTo(px(x), y - 20, px(x) + 34, y + 20); c.stroke(); } });
  });
  t.wrapT = T.RepeatWrapping; t.anisotropy = R.capabilities.getMaxAnisotropy();
  add(roadG, basic({ map: t, side: T.DoubleSide }));
  const sheen = tex(256, 4, (c, w) => { const q = c.createLinearGradient(0, 0, w, 0); q.addColorStop(0, '#ff9ec480'); q.addColorStop(.14, '#ffd9a840'); q.addColorStop(.32, '#ffffff00'); q.addColorStop(.7, '#ffffff00'); q.addColorStop(.88, '#b5e6f550'); q.addColorStop(1, '#c0a2f580'); c.fillStyle = q; c.fillRect(0, 0, w, 4); });
  add(roadG, basic({ map: sheen, transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 })); // 两侧霓虹映在路面上
}

// 终点墙和三个洞
const HOLE_Y = 2.7, gate = new T.Group(); scene.add(gate);
{
  const s = new T.Shape(); s.moveTo(-9.6, -5); s.bezierCurveTo(-12, 3, -10.5, 10.6, 0, 11.4); s.bezierCurveTo(10.5, 10.6, 12, 3, 9.6, -5); const rim = s.getPoints(40).slice(0, -1);
  LANE.forEach(x => { const h = new T.Path(); h.absarc(x, HOLE_Y, 1.95, 0, 7, true); s.holes.push(h); });
  const wallT = tex(8, 256, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#ffd3e4'); q.addColorStop(.45, '#fff6fa'); q.addColorStop(1, '#e6d5fb'); g.fillStyle = q; g.fillRect(0, 0, w, h); });
  const geo = new T.ShapeGeometry(s, 40), P = geo.attributes.position, U = geo.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, .5, (P.getY(i) + 5) / 16.4);
  add(geo, basic({ map: wallT }), gate);
  for (const [w, c, k] of [[.3, '#ff9cc2', 1], [.14, '#ffffff', 1]]) add(new T.TubeGeometry(new T.CatmullRomCurve3(rim.map(q => V(q.x, q.y, .1))), 90, w, 6), basic({ color: hdr(c, k), fog: false }), gate);
}
const glowT = tex(256, 256, (g, w) => { const q = g.createRadialGradient(128, 128, 60, 128, 128, 128); q.addColorStop(0, '#ff8ab500'); q.addColorStop(.12, '#ff8ab500'); q.addColorStop(.2, '#ff8ab5a0'); q.addColorStop(.55, '#ffb3cf50'); q.addColorStop(1, '#ffc6da00'); g.fillStyle = q; g.fillRect(0, 0, w, w); });
const signs = LANE.map(x => {
  add(new T.TorusGeometry(2, .15, 10, 48), basic({ color: hdr('#ff7fae', 1), fog: false }), gate).position.set(x, HOLE_Y, .1);
  add(new T.PlaneGeometry(7.4, 7.4), basic({ map: glowT, transparent: true, depthWrite: false, fog: false }), gate).position.set(x, HOLE_Y, .2);
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
  add(new T.PlaneGeometry(4.9, 2.45), basic({ map: t, transparent: true, fog: false, depthWrite: false, color: '#fff' }), gate).position.set(x, 6.15, .25);
  return { c, t };
});
const inside = new T.Group(); gate.add(inside); // 洞里的光环和深度
LANE.forEach(x => {
  const c = add(new T.CylinderGeometry(1.93, 1.93, 17, 28, 1, true), basic({ color: '#e58fb6', side: T.BackSide }), inside); c.rotation.x = Math.PI / 2; c.position.set(x, HOLE_Y, -8.5);
  add(new T.CircleGeometry(1.93, 32), basic({ color: '#fff7ea', fog: false }), inside).position.set(x, HOLE_Y, -16.9);
});
{ const m = new T.InstancedMesh(new T.TorusGeometry(1.86, .04, 6, 40), basic({ color: '#fff', fog: false }), 24), a = new T.Matrix4(); m.frustumCulled = false; for (let i = 0; i < 24; i++) m.setMatrixAt(i, a.makeTranslation(LANE[i % 3], HOLE_Y, -.5 - (i / 3 | 0) * 2)); inside.add(m); }
const loops = new T.Group(); scene.add(loops); // 墙后绕圈的红管，左右各一条，不透露答案
const paintSign = (s, text) => {
  // 答案沿着洞口上沿弯成弧
  s.text = text; const g = s.c.getContext('2d'), w = 512, h = 256, n = text.length, f = Math.min(108, 440 / n), rad = 330; g.clearRect(0, 0, w, h); g.font = `900 ${f}px ${FS}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#8a2f62'; g.shadowColor = '#fff'; g.shadowBlur = 14;
  [...text].forEach((c, i) => { const a = (i - (n - 1) / 2) * f * 1.02 / rad; g.save(); g.translate(w / 2 + Math.sin(a) * rad, 135 + rad - Math.cos(a) * rad); g.rotate(a); g.fillText(c, 0, 0); g.restore(); }); s.t.needsUpdate = true;
};

// 路边霓虹：只画图形，不写字
const neon = [];
const DRAW = {
  coin: (l, a) => { a(128, 128, 88); l([[100, 100], [156, 100], [156, 156], [100, 156], [100, 100]]); },
  scale: (l, a) => { l([[128, 44], [128, 206]]); l([[84, 210], [172, 210]]); l([[50, 82], [128, 62], [206, 82]]); a(50, 128, 36, 0, Math.PI); a(206, 128, 36, 0, Math.PI); l([[50, 82], [16, 128]]); l([[50, 82], [84, 128]]); l([[206, 82], [172, 128]]); l([[206, 82], [240, 128]]); },
  lens: (l, a) => { a(108, 108, 66); a(108, 108, 44, 3.4, 4.6); l([[156, 156], [214, 214]]); },
  abacus: (l, a) => { for (const y of [70, 128, 186]) { l([[28, y], [228, y]]); for (const x of y === 128 ? [62, 96, 176] : [80, 160, 194]) a(x, y, 15); } a(28, 128, 76, 1.9, 4.38); a(228, 128, 76, -1.24, 1.24); },
  bolt: (l, a) => { l([[146, 30], [72, 142], [124, 142], [104, 226], [186, 108], [134, 108], [146, 30]]); },
  cat: (l, a) => { a(128, 146, 72, -.6, 3.74); l([[70, 106], [72, 48], [110, 78]]); l([[186, 106], [184, 48], [146, 78]]); a(128, 160, 90, 4.36, 5.06); a(100, 138, 9, 3.4, 6); a(156, 138, 9, 3.4, 6); a(120, 166, 9, .2, 2.9); a(136, 166, 9, .2, 2.9); },
};
const strokes = (g, d) => d(p => { g.beginPath(); p.forEach((q, j) => j ? g.lineTo(...q) : g.moveTo(...q)); g.stroke(); }, (x, y, R0, a = 0, e = 6.3) => { g.beginPath(); g.arc(x, y, R0, a, e); g.stroke(); });
const makeNeon = () => Object.values(DRAW).slice(0, 6).forEach((d, i) => {
  const map = tex(256, 256, g => {
    const c = ['#ff86b2', '#ab8df0', '#ffb468'][i % 3]; g.lineCap = g.lineJoin = 'round'; g.shadowColor = c;
    for (const [w, k, b] of [[22, '#fff', 10], [13, c, 0], [4, '#ffffffc0', 0]]) { g.lineWidth = w; g.strokeStyle = k; g.shadowBlur = b; strokes(g, d); }
  });
  neon.push(add(new T.PlaneGeometry(13, 13), basic({ map, transparent: true, depthWrite: false, fog: true })));
});
const placeNeon = () => shuffle(neon).forEach((m, i) => { // 沿途找离路够远的空位
  const sd = i % 2 ? 1 : -1; for (let n = 0; n < 12; n++) { const s = 44 + i * 58 + Math.random() * 30 + n * 5, a = tr.flat(s), o = at(0, s, 0, pv), d = 17 + Math.random() * 4; m.position.set(o.x + Math.cos(a) * sd * d, o.y + 9 + Math.random() * 5, o.z - Math.sin(a) * sd * d); m.rotation.y = a - sd * .45; let ok = true; for (let k = 0; k <= LEN; k += 5) if (at(0, k, 3, pw).distanceToSquared(m.position) < 190) { ok = false; break; } if (ok) break; }
  m.userData.y = m.position.y;
});

// 一路穿过的光拱
const arches = ['#ff9fc3', '#ffd2a6', '#ffffff', '#b9dff7', '#c3a8f5'].map((c, k) => {
  const m = new T.InstancedMesh(new T.TorusGeometry(13.4 - k * .42, .21, 8, 60, Math.PI), basic({ color: c }), 5); m.frustumCulled = false; scene.add(m); return m;
});
// 楼间流动的车灯
const flowT = tex(256, 8, (g, w) => { for (let k = 0; k < 5; k++) { const x = k * 51 + Math.random() * 20, q = g.createLinearGradient(x, 0, x + 34, 0); q.addColorStop(0, '#fff0'); q.addColorStop(1, '#fff'); g.fillStyle = q; g.fillRect(x, 0, 34, 8); } }); flowT.wrapS = T.RepeatWrapping;
const flows = [[-1, 6, '#ff9cc2'], [1, 16, '#b79af0'], [-1, 26, '#ffb98a'], [1, -6, '#ff9cc2']].map(([sd, y, c]) => { const t = flowT.clone(); t.repeat.set(9, 1); t.needsUpdate = true; return { at: [sd, y], t, mesh: add(new T.BufferGeometry(), basic({ map: t, color: c, transparent: true, depthWrite: false })) }; });
// 空中的花瓣
const DN = 160, dustP = new Float32Array(DN * 3).map((_, i) => i % 3 === 0 ? Math.random() * 60 - 30 : i % 3 === 1 ? Math.random() * 26 : -Math.random() * 100), dustG = new T.BufferGeometry(); dustG.setAttribute('position', new T.BufferAttribute(dustP, 3));
const petalT = tex(64, 64, g => { const q = g.createLinearGradient(0, 0, 64, 64); q.addColorStop(0, '#fff'); q.addColorStop(1, '#ff9dc2'); g.fillStyle = q; g.beginPath(); g.moveTo(32, 6); g.bezierCurveTo(60, 16, 54, 48, 32, 58); g.bezierCurveTo(10, 48, 4, 16, 32, 6); g.fill(); });
const dust = new T.Points(dustG, new T.PointsMaterial({ map: petalT, size: .75, transparent: true, opacity: .95, depthWrite: false })); dust.frustumCulled = false; scene.add(dust);

// 管道：直通一条，绕路一条
const RT = 2.3, tubeTex = tex(256, 256, (g, w, h) => { g.fillStyle = '#ffffff30'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff'; g.fillRect(0, 0, 26, h); g.fillStyle = '#ffffff55'; for (let k = 0; k < 4; k++) g.fillRect(0, k * 64, w, 4); });
tubeTex.wrapS = tubeTex.wrapT = T.RepeatWrapping;
const mkTube = (pts, color, rep) => {
  const curve = new T.CatmullRomCurve3(pts), t = tubeTex.clone(); t.repeat.set(rep, 1); t.needsUpdate = true;
  const mesh = add(new T.TubeGeometry(curve, Math.round(rep * 3), RT, 20), basic({ map: t, color, transparent: true, side: T.DoubleSide, depthWrite: false }));
  return { curve, mesh };
};
const tubes = {
  ok: mkTube([V(0, 0, 4), V(0, -1, -30), V(0, -6, -70), V(0, -14, -120), V(0, -20, -160)], '#ffc777', 22),
  no: mkTube([V(0, 0, 4), V(-2, 2, -30), V(-12, 20, -70), V(-6, 44, -115), V(12, 52, -160), V(15, 36, -205), V(2, 16, -245), V(-13, 12, -290), V(-8, -4, -335), V(0, -18, -380), V(0, -24, -430)], '#b195f3', 64),
};
for (const sd of [-1, 1]) {
  const c = new T.CatmullRomCurve3([[8, 4, -18], [17, 12, -34], [31, 27, -48], [33, 42, -62], [18, 50, -74], [5, 40, -84], [6, 22, -92], [16, 4, -104]].map(a => V(a[0] * sd * (sd > 0 ? 1.12 : 1), a[1] * (sd > 0 ? .9 : 1), a[2]))), t = tubeTex.clone(); t.repeat.set(34, 1); t.needsUpdate = true;
  add(new T.TubeGeometry(c, 120, 2.6, 16), basic({ map: t, color: '#ff9fc3', transparent: true, side: T.DoubleSide, depthWrite: false, fog: false }), loops);
}
const placeTubes = lane => { for (const k in tubes) { const m = tubes[k].mesh; m.position.set(LANE[lane], HOLE_Y, 0).applyQuaternion(gq).add(gp); m.quaternion.copy(gq); } };

// 球
const RB = 1.15, ballGeo = new T.SphereGeometry(RB, 36, 24);
const skin = (color, num, crack, big, look) => tex(big ? 1024 : 512, big ? 512 : 256, (q, W, H) => {
  const w = 1024, h = 512; q.scale(W / w, H / h);
  if (look === 'gold') { const g = q.createLinearGradient(0, 0, 0, h);[[0, '#fff2c4'], [.4, '#ffcf6b'], [1, '#f5a13d']].forEach(a => g.addColorStop(...a)); color = g; } if (look === 'cat') color = '#fffaf5';
  q.fillStyle = color; q.fillRect(0, 0, w, h);
  if (look === 'cat') { q.fillStyle = '#ffb98a'; for (let k = 0; k < 9; k++) { q.beginPath(); q.ellipse(Math.random() * w, k % 2 ? 60 : 440, 70, 44, 0, 0, 7); q.fill(); } } q.fillStyle = '#ffffff'; q.fillRect(0, h * .45, w, h * .1); q.lineWidth = 7; q.strokeStyle = '#ffffffb0';
  for (let k = 0; k < 8; k++) { q.beginPath(); q.moveTo(k * w / 8, 0); q.lineTo(k * w / 8, h * .3); q.lineTo(k * w / 8 + 30, h * .45); q.moveTo(k * w / 8 + 30, h * .55); q.lineTo(k * w / 8, h * .7); q.lineTo(k * w / 8, h); q.stroke(); }
  if (crack) { q.strokeStyle = '#7b4bb0'; q.lineWidth = 7; for (let k = 0; k < 12; k++) { let x = Math.random() * w, y = Math.random() * h; q.beginPath(); q.moveTo(x, y); for (let j = 0; j < 5; j++) q.lineTo(x += Math.random() * 90 - 45, y += 18 + Math.random() * 26); q.stroke(); } }
  for (let k = 0; k < 4; k++) { const X = k * w / 4 + 128; q.fillStyle = '#ffffff'; q.beginPath(); q.arc(X, h / 2, 94, 0, 7); q.fill(); q.fillStyle = '#fff3f8'; q.beginPath(); q.arc(X, h / 2, 80, 0, 7); q.fill(); q.fillStyle = '#7d2f5c'; q.font = `900 112px ${FS}`; q.textAlign = 'center'; q.textBaseline = 'middle'; if (look === 'cat') { q.save(); q.translate(X - 92, h / 2 - 104); q.scale(.72, .72); q.lineCap = q.lineJoin = 'round'; q.lineWidth = 15; q.strokeStyle = '#7d2f5c'; strokes(q, DRAW.cat); q.restore(); } else q.fillText(num, X, h / 2 + 6); }
});
const shadowT = tex(64, 64, g => { const q = g.createRadialGradient(32, 32, 4, 32, 32, 32); q.addColorStop(0, '#a04a7a90'); q.addColorStop(1, '#a04a7a00'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); });
const poolT = tex(64, 128, (g, w, h) => { const q = g.createRadialGradient(32, 32, 2, 32, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(.35, '#fff7'); q.addColorStop(1, '#fff0'); g.setTransform(1, 0, 0, 2, 0, 0); g.fillStyle = q; g.fillRect(0, 0, w, h); });
const TRAIL = 26;
const mkBall = (color, ghost) => {
  const g = new T.Group(), mat = new T.MeshPhongMaterial({ shininess: 140, specular: '#c9c9c9', transparent: !!ghost, opacity: ghost ? .38 : 1 });
  const ball = add(ballGeo, mat, g);
  if (!ghost) add(new T.SphereGeometry(RB * 1.035, 32, 20), basic({ color: '#c2608f', side: T.BackSide }), g);
  const sh = add(new T.PlaneGeometry(3.6, 3.6), basic({ map: shadowT, transparent: true, depthWrite: false }), g); sh.rotation.x = -Math.PI / 2; sh.position.y = -RB + .06; const ground = [sh];
  if (!ghost) for (const [w, h, z, o] of [[6.4, 9, .6, .32], [1.5, 6.5, 3.4, .5]]) { const f = ground[ground.length] = add(new T.PlaneGeometry(w, h), basic({ map: poolT, color, transparent: true, opacity: o, depthWrite: false }), g); f.rotation.x = -Math.PI / 2; f.position.set(0, -RB + .04, z); } // 地面反光
  scene.add(g);
  const geo = new T.BufferGeometry(), pos = new Float32Array(TRAIL * 12), col = new Float32Array(TRAIL * 16), ix = [], c = new T.Color(color);
  for (let i = 0; i < TRAIL; i++) { const f = (1 - i / (TRAIL - 1)) ** 1.4 * (ghost ? .25 : .75); for (let k = 0; k < 4; k++) { const e = k < 2 ? c : c.clone().lerp(new T.Color('#fff'), .6); col.set([e.r, e.g, e.b, f], i * 16 + k * 4); } if (i) for (const o of [0, 2]) { const a = i * 4 - 4 + o, b = i * 4 + o; ix.push(a, a + 1, b, a + 1, b + 1, b); } }
  geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('color', new T.BufferAttribute(col, 4)); geo.setIndex(ix);
  const trail = add(geo, basic({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, fog: false }));
  return {
    g, ball, trail, sh, ground, color, hist: [],
    make(num, crack) { const mine = color === '#ff7fae'; return skin(color, num, crack, mine, mine ? look() : ''); },
    prep(num, crack) { this.next = { key: num + '|' + !!crack + look(), map: this.make(num, crack) }; R.initTexture(this.next.map); }, // 提前画好下一棒的球，换棒时不卡
    skin(num, crack) { const old = mat.map, n = this.next; if (n?.key === num + '|' + !!crack + look()) { mat.map = n.map; this.next = null; } else mat.map = this.make(num, crack); old?.dispose(); if (!old) mat.needsUpdate = true; },
    show(v) { g.visible = trail.visible = v; if (!v) this.hist.length = 0; },
    drag(len) { // 拖尾跟着走过的路线弯
      const h = this.hist, x = this.x, z = -this.s; if (!h.length || h[0][1] - z > .5) { h.unshift([x, z]); if (h.length > 80) h.pop(); }
      for (let i = 0; i < TRAIL; i++) {
        const zz = z + len * i / (TRAIL - 1); let X = h.at(-1)[0]; for (let k = 0; k < h.length; k++) if (h[k][1] >= zz) { const a = k ? h[k - 1] : [x, z], b = h[k], f = clamp((zz - a[1]) / (b[1] - a[1] || 1), 0, 1); X = a[0] + (b[0] - a[0]) * f; break; }
        const w = RB * .82 * (1 - .75 * i / TRAIL), o = i * 12; at(X - w, -zz, .07, pv).toArray(pos, o); at(X + w, -zz, .07, pv).toArray(pos, o + 3); at(X - w * .45, -zz, .08, pv).toArray(pos, o + 6); at(X + w * .45, -zz, .08, pv).toArray(pos, o + 9);
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
};

// 速度线
const SL = 64, streakG = new T.BoxGeometry(.05, .05, 1, 1, 1, 6); { const z = streakG.attributes.position, c = []; for (let i = 0; i < z.count; i++) c.push(1, 1, 1, (1 - (2 * z.getZ(i)) ** 2) ** 2); streakG.setAttribute('color', new T.Float32BufferAttribute(c, 4)); } // 两头渐隐的光丝
const streak = new T.InstancedMesh(streakG, basic({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, fog: false }), SL); streak.frustumCulled = false; scene.add(streak);
const sl = Array.from({ length: SL }, () => { const a = Math.random() * 6.283, r = 7 + Math.random() * 8; return [Math.cos(a) * r, Math.abs(Math.sin(a)) * r + 1, Math.random() * 90]; });
{ const c = ['#ff86b8', '#b58cf8', '#ffb95e', '#7fd0f7', '#ff9fd0'].map(k => new T.Color(k)); sl.forEach((_, i) => streak.setColorAt(i, c[i % 5])); }
const mat4 = new T.Matrix4(), vone = V(1, 1, 1);
const fx = makeFx(scene), jobs = [];
let boost = 0, punch = 0, launch = 0, tubeFrom = null, foeX = 0;
const kick = (k, waves = 0) => { punch = Math.max(punch, k); for (let i = 0; i < waves; i++) fx.ring(me.g.position, 8 + i * 4, .55 + i * .12, i * .07); if (waves) fx.burst(me.g.position, 26 + waves * 10, { power: 13, vz: -34, kind: -1, size: .9, g: 4 }); };

// 星星、绕路时的光环、云鲸
const starShape = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? .42 : .86; i ? starShape.lineTo(Math.cos(a) * q, -Math.sin(a) * q) : starShape.moveTo(Math.cos(a) * q, -Math.sin(a) * q); }
const starGeo = new T.ExtrudeGeometry(starShape, { depth: .2, bevelEnabled: true, bevelSize: .12, bevelThickness: .12, bevelSegments: 2 });
const starMesh = new T.InstancedMesh(starGeo, new T.MeshPhongMaterial({ color: '#ffc35a', emissive: '#a85a10', shininess: 90 }), 8); starMesh.frustumCulled = false; scene.add(starMesh);
const beatRing = add(new T.TorusGeometry(1.75, .16, 10, 48), basic({ color: '#ffb23e', fog: false })); beatRing.visible = false;
const whale = add(new T.PlaneGeometry(19, 12.4), basic({ transparent: true, fog: false, depthWrite: false, depthTest: false, map: tex(512, 334, (g, w, h) => {
  const q = g.createLinearGradient(0, 60, 0, 300); q.addColorStop(0, '#ff9fc6'); q.addColorStop(1, '#b79af0'); g.fillStyle = q; g.beginPath(); g.moveTo(40, 180); g.bezierCurveTo(50, 70, 250, 50, 350, 150); g.bezierCurveTo(390, 180, 420, 160, 430, 110); g.bezierCurveTo(400, 100, 392, 70, 400, 50); g.bezierCurveTo(430, 56, 446, 74, 448, 92); g.bezierCurveTo(460, 70, 484, 62, 504, 66); g.bezierCurveTo(504, 96, 484, 118, 458, 118); g.bezierCurveTo(450, 230, 330, 300, 200, 296); g.bezierCurveTo(100, 292, 36, 250, 40, 180); g.fill();
  g.fillStyle = '#fff4f8'; g.beginPath(); g.moveTo(44, 206); g.bezierCurveTo(120, 250, 250, 252, 330, 232); g.bezierCurveTo(280, 296, 120, 312, 60, 252); g.fill(); g.strokeStyle = '#f3bcd6'; g.lineWidth = 5; for (let k = 0; k < 5; k++) { g.beginPath(); g.moveTo(90 + k * 42, 238 + k * 2); g.quadraticCurveTo(100 + k * 42, 262, 96 + k * 42, 280 - k * 2); g.stroke(); }
  g.fillStyle = '#e986b8'; g.beginPath(); g.ellipse(214, 238, 22, 50, -.7, 0, 7); g.fill(); g.fillStyle = '#6a2a58'; g.beginPath(); g.arc(112, 170, 10, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(115, 166, 4, 0, 7); g.fill(); g.fillStyle = '#ff7fae88'; g.beginPath(); g.ellipse(136, 196, 18, 10, 0, 0, 7); g.fill();
  g.strokeStyle = '#fff'; g.lineWidth = 9; g.lineCap = 'round'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(180, 84); g.quadraticCurveTo(180, 36, 180 + s * 34, 40); g.stroke(); }
}) })); whale.visible = false; whale.renderOrder = 9;

/* ---------- 比赛逻辑 ---------- */
let mode = 'load', G = null, wear = null, me, ghostBall, rivalBalls = [], camX = 0, fov = 80, flash = 0, sideK = 0;

const look = () => wear ?? save.skin; // 本局临时换的样子优先
const pickQuestions = () => {
  const pool = BANK.filter(q => save.sub === 'mix' || q.sub === save.sub), d = today();
  const due = shuffle(pool.filter(q => save.wrong[q.id]?.due <= d)).slice(0, 3);
  // 没见过的先出；刚见过的先歇几局；其余按权重随机：越久没见越容易来，连着答对的少来，上次答错的多来
  const gap = Math.min(9, pool.length / LEGS / 2 | 0), now = ++save.games, luck = {};
  const ago = q => now - (save.seen[q.id] || 0), rank = q => !save.seen[q.id] ? 0 : ago(q) > gap ? 1 : 2 + gap - ago(q);
  const weight = q => (ago(q) / gap) ** 2 * (save.wrong[q.id] ? 3 : 1 / (1 + (save.right[q.id] || 0)));
  pool.forEach(q => luck[q.id] = save.seen[q.id] ? Math.random() ** (1 / weight(q)) : 0);
  const rest = shuffle(pool.filter(q => !due.includes(q))), take = [], used = {}, left = {};
  rest.forEach(q => { if (!rank(q)) left[q.sub] = (left[q.sub] || 0) + 1; }); due.forEach(q => used[q.sub] = (used[q.sub] || 0) + 1);
  while (due.length + take.length < LEGS) { // 同一档里各科轮着来，剩得多的科目先出
    const cost = q => rank(q) * 1e4 + (used[q.sub] || 0) * 100 - (left[q.sub] || 0) - luck[q.id], q = rest.reduce((a, b) => cost(b) < cost(a) ? b : a);
    rest.splice(rest.indexOf(q), 1); take.push(q); used[q.sub] = (used[q.sub] || 0) + 1; if (!rank(q)) left[q.sub]--;
  }
  return shuffle([...due, ...take]).map(q => ({ ...q, old: due.includes(q), opts: shuffle(q.opts) }));
};

const newRacer = o => ({ leg: 0, phase: 'run', s: 0, v: V0, lane: 1, x: 0, sel: null, t: 0, tube: 0, dur: 0, ok: true, vx: 0, burst: 0, bk: 0, brake: 0, hit: 0, splits: [], done: 0, ...o });
const plan = (r, q) => { const right = q.opts.findIndex(o => o.ok), good = Math.random() < r.skill; r.want = good ? right : (right + 1 + (Math.random() * 2 | 0)) % 3; r.at = r.think * (.75 + Math.random() * .6); r.t = 0; };
const progress = r => r.done ? 1e6 - r.done : r.leg * 100 + (r.phase === 'run' ? r.s / LEN * 90 : 90 + 10 * r.tube / r.dur);

const night = () => { const h = new Date().getHours(); return h >= 23 || h < 5; }, NIGHT = { sky: ['#a99be6', '#d3c0f4', '#ffe3f0'], fog: '#e3d3f6', density: .0044 }; // 深夜打开，天色会变
const startRace = () => {
  wakeAudio();
  const qs = pickQuestions(), best = save.best[bestKey()];
  G = { tracks: makePlan(calm).map(k => makeTrack(k, calm)), qs, time: 0, count: 2.4, log: [], k: save.slow ? .7 : 1, p: newRacer({}), ai: RIVALS.map(r => newRacer({ ...r })), ghost: best?.splits || null, rank: 1, slip: false };
  G.ai.forEach((r, i) => { plan(r, qs[0]); r.lane = i % 3; r.x = LANE[r.lane]; r.s = 4 + i * 3.2; });
  ['home', 'over', 'pause'].forEach(i => $(i).hidden = true); $('hud').hidden = false; $('dots').innerHTML = '<i></i>'.repeat(LEGS);
  Object.assign(G, { energy: 0, catDone: false, foul: false, shot: 0, combo: 0, stars: [], tap: '', early: false, perfect: false, betWins: 0, whaleLeg: Math.random() < .55 ? 1 + (Math.random() * 8 | 0) : -1, whaleT: -1, hue: 0, dive: 0 }); wear = null; boost = punch = 0;
  mode = 'race'; enterLeg(); $('answers').className = 'away'; $('card').className = 'away'; $('toast').className = $('judge').className = ''; hint('');
};

const enterLeg = () => {
  const p = G.p, q = G.qs[p.leg]; p.phase = 'run'; p.s = 0; p.sel = null; p.lane = 1; p.x = 0; p.v = V0 + Math.min(G.combo, 5) * 2.5; p.bet = false; p.cut = -1; p.slipT = 0; p.jump = 0; p.skip = 0; p.beats = []; p.vx = p.brake = 0; p.bk = 0; launch = p.leg ? 1 : 0; tubeFrom = null; G.arch = 0; p.air = null; p.flip = 0; p.trick = false; layRoad(G.tracks[p.leg]);
  if (G.carry) { p.v = VMAX; p.burst = BET_BURST; p.bk = .5; G.carry = false; G.out = true; } else p.burst = 0; // 加注答对，下一棒全速出洞
  placeStars();
  paintSky(night() ? NIGHT : SUBJECTS[q.sub]); buildCity(); placeNeon();
  while (jobs.length) jobs.shift()(); q.opts.forEach((o, i) => { if (signs[i].text !== o.t) paintSign(signs[i], o.t); }); me.skin(p.leg + 1, q.old); rivalBalls.forEach(b => { b.hist.length = 0; }); me.hist.length = 0;
  for (const k in tubes) tubes[k].mesh.visible = false; camX = 0;
  if (G.count <= 0) showQuestion();
};
const showQuestion = () => {
  const p = G.p, q = G.qs[p.leg], bs = $('answers').children; $('qsub').textContent = `${SUBJECTS[q.sub].name} ${q.year} 真题` + (q.old ? '，上次错过' : ''); $('qtext').textContent = q.q;
  q.opts.forEach((o, i) => { bs[i].firstElementChild.textContent = o.t; bs[i].firstElementChild.className = o.t.length === 5 ? 'five' : ''; bs[i].className = ''; bs[i].style.setProperty('--b', 0); }); $('toast').className = $('judge').className = '';
  $('card').className = 'away'; $('answers').className = 'away'; void $('card').offsetWidth; $('card').className = q.old ? 'old' : ''; $('answers').className = 'live';
  hint(''); if (p.leg === 0) tip('pick', '选一条路'); else if (p.leg === 1) tip('star', '绕去吃星星，还是直奔答案'); G.whaleT = p.leg === G.whaleLeg ? 0 : -1; meter();
  [...$('dots').children].forEach((d, i) => d.className = i < p.leg ? (G.log[i].ok ? 'ok' : 'no') : i === p.leg ? 'now' : '');
};
const choose = i => {
  if (mode !== 'race' || !G || G.count > 0) return; const p = G.p; if (p.phase !== 'run' || p.done || p.sel === i || p.cut === i) return;
  if (p.sel !== null) p.brake = .25; else kick(.3); p.sel = p.lane = i; p.bet = false; p.pickAt = G.time; if (p.leg === 0) tip('early', '选得越早，冲得越快'); else if (p.leg === 2) tip('bet', '有把握？再点一下加注'); sfx.pick(); buzz(12);
  [...$('answers').children].forEach((b, k) => { b.className = k === i ? 'sel' : k === p.cut ? 'cut' : ''; b.style.setProperty('--b', 0); });
};
const bet = () => { // 加注：答对下一棒全速出洞，答错绕得更远
  const p = G.p; if (p.phase !== 'run' || p.sel === null || p.bet || G.time - p.pickAt < .15) return; p.bet = true; $('answers').children[p.sel].classList.add('bet'); sfx.bet(); buzz([15, 30, 25]); tip('bet2', '对了起飞，错了绕更远');
};
const placeStars = () => { // 前后两串，不在同一条道；第二串末尾常有一颗要跳起来才够得着
  const a = Math.random() * 3 | 0, b = (a + 1 + (Math.random() * 2 | 0)) % 3, high = Math.random() < .6; G.stars = [];
  for (let i = 0; i < 3; i++) G.stars.push({ lane: a, s: 106 + i * 14, high: false }); for (let i = 0; i < 3; i++) { const s = 212 + i * 17; G.stars.push({ lane: b, s, high: high && i === 2 && !tr.air(s) }); }
};
const meter = () => { const full = G.energy >= FULL, box = $('pips'); if (!box.children.length) box.innerHTML = '<i></i>'.repeat(FULL); [...box.children].forEach((b, i) => { b.className = i < G.energy ? 'on' : ''; }); $('hud').classList.toggle('full', full); };
const gain = n => { if (G.energy >= FULL) return; G.energy = Math.min(FULL, G.energy + n); sfx.star(G.energy); buzz(8); meter(); if (G.energy >= FULL) { sfx.full(); tip('use', '攒满了，冲刺还是排除'); } };
const spend = kind => {
  const p = G.p; if (mode !== 'race' || G.energy < FULL || p.phase !== 'run' || G.count > 0) return;
  if (kind === 'dash') { p.burst = 1.8; kick(1, 4); sfx.dash(); }
  else { const w = G.qs[p.leg].opts.map((o, i) => o.ok ? -1 : i).filter(i => i >= 0 && i !== p.cut), i = w[Math.random() * w.length | 0]; p.cut = i; if (p.sel === i) { p.sel = null; p.bet = false; } $('answers').children[i].className = 'cut'; paintSign(signs[i], ''); sfx.bet(); }
  G.energy = 0; meter(); buzz(20);
};
const jump = () => { // 上滑跃起。尾流攒够了就变成借力超车
  const p = G?.p; if (mode !== 'race' || G.count > 0 || p.phase !== 'run') return;
  if (p.air) { if (p.trick) return; p.trick = true; p.flip = 1; sfx.dash(); buzz([10, 30, 10]); shout('空翻'); fx.ring(me.g.position, 7, .5); fx.burst(me.g.position, 26, { power: 10, vz: -p.v, kind: 1, gold: true }); gain(1); return; } // 坠落途中上滑
  if (p.jump > 0) return; p.jump = .8; sfx.jump(); buzz(10);
  if (!G.hang && upside(p.s)) { G.hang = true; G.hue = 6; p.burst = Math.max(p.burst, 1); kick(.9, 3); egg('hang', '倒挂金钩'); } // 在翻滚圈的最高处跃起
  if (p.slipT >= 1) { p.burst = 1.3; p.slipT = 0; kick(.9, 3); sfx.dash(); shout('借力'); }
};
const upside = s => tr.quat(s, qt) && pv.set(0, 1, 0).applyQuaternion(qt).y < -.55;
/* 彩蛋都藏在比赛里，条件散在各处，搜 egg( 就能找到 */
const egg = (id, name) => { save.eggs[id] = (save.eggs[id] || 0) + 1; persist(); sfx.egg(); buzz([20, 40, 20, 40, 40]); shout(name); };
const judge = (ok, sub) => { const e = $('judge'); e.children[1].textContent = ok ? '答对了' : '答错了'; e.children[2].textContent = sub; e.className = ''; void e.offsetWidth; e.className = ok ? 'yes' : 'no'; }; // 单独一层，不和其他弹字抢
const shout = (t, sub) => { const e = $('toast'); e.innerHTML = `<b>${t}</b>${sub ? `<p>${sub}</p>` : ''}`; e.className = ''; void e.offsetWidth; e.className = 'on good'; };
const tapTube = () => { // 绕路时，光环套住球的瞬间点一下
  const p = G.p, i = BEATS.findIndex((b, k) => !p.beats[k] && Math.abs(p.tube - b) < BEAT_WIN); if (p.ok || i < 0) return; p.beats[i] = true; kick(.6, 1); if (p.beats.filter(Boolean).length === BEATS.length) { G.carry = true; egg('back', '绝处逢生'); } p.skip = (p.skip || 0) + BEAT_CUT; sfx.star(i * 2); buzz(15);
};
const early = side => { // 倒数时的点击：最后一瞬是完美起跑，点早了作废；左右左右是彩蛋
  if (side !== null) { G.tap += side; if (/0202$|2020$/.test(G.tap)) { G.hue = 1e9; egg('scale', '有借有贷'); G.early = false; return; } }
  if (G.count <= PERFECT && !G.early) G.perfect = true; else G.early = true;
};
const land = () => {
  const p = G.p, q = G.qs[p.leg], o = q.opts[p.lane], ok = !!o.ok; G.log.push({ q, pick: o, ok, old: q.old }); G.combo = ok ? G.combo + 1 : 0; if (ok && p.bet) { G.carry = true; if (++G.betWins === 3) { fx.coins(3.5); egg('coin', '落袋为安'); } } p.jump = 0; p.beats = []; p.skip = 0;
  p.phase = 'tube'; p.tube = 0; p.ok = ok; p.dur = ok ? TUBE_OK : p.bet ? BET_NO : TUBE_NO; placeTubes(p.lane); tubeFrom = { p: cam.position.clone(), q: cam.quaternion.clone() }; if (ok) kick(.7, 2); else kick(.35, 1);
  { const n = G.qs[p.leg + 1]; if (n) jobs.push(...n.opts.map((x, i) => () => { paintSign(signs[i], x.t); R.initTexture(signs[i].t); }), () => me.prep(p.leg + 2, n.old), ...rivalBalls.map(b => () => { if (b.num !== p.leg + 1) b.prep(p.leg + 2, false); })); }
  tubes.ok.mesh.visible = ok; tubes.no.mesh.visible = !ok;
  const right = q.opts.find(x => x.ok), t = $('toast'); [...$('answers').children].forEach((b, i) => b.className = q.opts[i].ok ? 'ok' : i === p.lane ? 'no' : ''); $('answers').className = 'done'; $('card').className = 'away'; hint('');
  if (!ok) tip('beat', '光环套住球时，点一下抄近路');
  if (!ok) { t.innerHTML = `<small>正确答案</small><b>${esc(right.t)}</b><p>${esc(right.why)}</p><p class="x">你选了${esc(o.t)}：${esc(o.why)}</p>`; t.className = 'on bad'; }
  judge(ok, ok ? (p.bet ? '加注成功，下一棒起飞' : G.combo > 1 ? `连对 ${G.combo}` : '') : ''); if (ok) fx.burst(me.g.position, 60, { power: 14, vz: -20, kind: 1, gold: true, size: 1.3, g: 8 });
  $('dots').children[p.leg].className = ok ? 'ok' : 'no'; ok ? sfx.ok(G.combo) : sfx.no(); buzz(ok ? 25 : [60, 50, 60]);
  save.seen[q.id] = save.games; save.right[q.id] = ok ? (save.right[q.id] || 0) + 1 : 0; // 第几局见过、连着答对几次，抽题时用
  const d = today(), w = save.wrong[q.id]; // 错题按 1、3、7 天回来，答对三次才消掉
  if (!ok) save.wrong[q.id] = { stage: 0, due: d + REVIEW_DAYS[0] };
  else if (w && q.old) { if (w.stage + 1 >= REVIEW_DAYS.length) delete save.wrong[q.id]; else save.wrong[q.id] = { stage: w.stage + 1, due: d + REVIEW_DAYS[w.stage + 1] }; }
  persist();
};

const runTo = (r, dt, k) => { // 一个选手往前走，返回是否刚进洞。下坡更快，弯道内侧更近
  const t = G.tracks[r.leg], way = t.push(r.s) / (1 - t.inner(r.x, r.s)); r.in = t.inner(r.x, r.s);
  if (r.brake > 0) { r.brake -= dt; r.v += (Math.min(r.v, V0) - r.v) * (1 - Math.exp(-14 * dt)); }
  else r.v += r.sel === null ? (V0 - r.v) * Math.min(1, dt * 2) : (VMAX - r.v) * (1 - Math.exp(-ACCEL * dt));
  { const w = 11, to = LANE[r.lane], d = r.x - to, j = (r.vx + w * d) * dt, e = Math.exp(-w * dt); r.vx = (r.vx - w * j) * e; r.x = to + (d + j) * e; } // 临界阻尼：起步和收尾都顺
  r.burst = Math.max(0, r.burst - dt); r.bk += ((r.burst > 0 ? 1 : 0) - r.bk) * (1 - Math.exp(-(r.burst > 0 ? 12 : 3.5) * dt)); r.hit = Math.max(0, r.hit - dt);
  r.s += r.v * k * (r.slip ? 1.12 : 1) * (1 + .45 * r.bk) * (r.hit > 0 ? .5 : 1) * way * dt; return r.s >= LEN;
};
const nextLeg = r => { r.splits.push(G.time); r.leg++; if (r.leg >= LEGS) { r.done = G.time; return false; } r.phase = 'run'; r.s = 0; r.sel = null; r.lane = 1; r.v = V0; return true; };

const step = dt => {
  if (G.count > 0) { // 倒数三下
    if (!G.beat || Math.ceil(G.count / .8) !== G.beat) { G.beat = Math.ceil(G.count / .8); sfx.tick(); const t = $('toast'); t.innerHTML = `<b class="n">${G.beat}</b>`; t.className = ''; void t.offsetWidth; t.className = 'on beat'; }
    G.count -= dt; if (G.count <= 0) { sfx.go(); showQuestion(); if (G.perfect) { G.p.v = VMAX; G.p.burst = 1; kick(1, 3); shout('完美起跑'); sfx.dash(); } } else if (save.tips.pick) tip('go', '数到 1，在出发那一瞬点一下'); return;
  }
  G.time += dt; const p = G.p;
  for (const r of G.ai) {
    if (r.done) continue; r.t += dt;
    if (r.phase === 'run') { if (r.sel === null && r.t > r.at / G.k) r.sel = r.lane = r.want; if (runTo(r, dt, G.k)) { r.phase = 'tube'; r.tube = 0; r.ok = !!G.qs[r.leg].opts[r.lane].ok; r.dur = r.ok ? TUBE_OK : TUBE_NO; } }
    else if ((r.tube += dt) >= r.dur && nextLeg(r)) plan(r, G.qs[r.leg]);
  }
  if (p.phase === 'run') {
    p.slip = G.ai.some(r => r.leg === p.leg && r.phase === 'run' && !r.done && r.lane === p.lane && r.s > p.s + 1 && r.s < p.s + 28);
    if (p.slip) { p.slipT = Math.min(1, p.slipT + dt); if (p.slipT >= 1 && p.leg > 1) tip('sling', '尾流满了，往上滑'); } else p.slipT = Math.max(0, p.slipT - dt * 1.2);
    if (p.jump > 0 && (p.jump -= dt) <= 0) { fx.ring(tmp.copy(me.g.position), 4, .35); fx.burst(tmp, 14, { power: 6, vz: -p.v * .8, kind: 2, size: .7 }); punch = Math.max(punch, .2); }
    { const a = tr.air(p.s); if (a && !p.air) { p.air = a; p.trick = false; p.jump = 0; kick(.55, 1); sfx.fall(); tip('fall', '坠落时往上滑，来个空翻'); } else if (!a && p.air) { p.air = null; kick(.95, 3); sfx.land(); buzz(35); fx.burst(at(p.x, p.s, .4, tmp), 46, { power: 15, vz: -p.v * .7, kind: 2, size: 1.1, g: 12 }); } }
    p.flip = Math.max(0, p.flip - dt * 1.5); if (p.leg > 0 && tr.feat(p.s + 16)?.k === 'hairpin') tip('inner', '弯道走内侧，路更短');
    if (G.out) { G.out = false; kick(1, 4); }
    while (p.s >= tr.arches[G.arch]) { G.arch++; if (height(p) > 1.7) { G.hue = 4; p.burst = Math.max(p.burst, .7); kick(.8, 3); egg('arch', '穿虹'); } } // 跃起穿过彩虹
    { const r = G.ai[3]; if (!G.foul && p.bk > .5 && r.leg === p.leg && r.phase === 'run' && !r.done && Math.abs(r.s - p.s) < 3 && Math.abs(r.x - p.x) < 2) { G.foul = true; r.hit = 1.6; r.v = V0; fx.burst(at(r.x, r.s, 1.5, tmp), 40, { power: 15, vz: -30, kind: 2, size: 1.3 }); kick(.8, 2); egg('audit', '查账'); } } // 全速撞上老假账
    G.hue = Math.max(0, G.hue - dt);
    for (const t of G.stars) if (!t.got && Math.abs(p.s - t.s) < 2.4 && Math.abs(p.x - LANE[t.lane]) < 1.5 && (!t.high || height(p) > 1.5)) { t.got = true; fx.burst(at(LANE[t.lane], t.s, t.high ? 4.6 : 1.5, tmp), 16, { power: 8, vz: -p.v * .8, gold: true, size: .8 }); gain(t.high ? 2 : 1); }
    if (runTo(p, dt, G.k)) land();
  } else if ((p.tube += dt * (p.skip > 0 ? 3 : 1), p.skip = Math.max(0, p.skip - dt * 2), p.tube) >= p.dur) { flash = calm ? 0 : .7; if (nextLeg(p)) enterLeg(); else return finish(); }
  G.rank = 1 + G.ai.filter(r => progress(r) > progress(p)).length;
};

const height = p => p.jump > 0 ? Math.sin((1 - p.jump / .8) * Math.PI) * 3.3 : 0;
let hintOff = 0; const tip = (k, t, n = 2) => { if ((save.tips[k] || 0) >= n || $('hint').textContent) return; save.tips[k] = (save.tips[k] || 0) + 1; persist(); hint(t); clearTimeout(hintOff); hintOff = setTimeout(() => hint(''), k === 'beat' ? 4200 : 2600); }; // 每条技巧只在用得上时提示两次
const hint = t => { const h = $('hint'); if (h.textContent !== t) { h.textContent = t; h.className = ''; void h.offsetWidth; h.className = t ? 'on' : ''; } };
const finish = () => {
  mode = 'over'; const p = G.p, k = bestKey(), old = save.best[k], right = G.log.filter(l => l.ok).length, rank = 1 + G.ai.filter(r => r.done).length;
  if (!old || p.done < old.time) { save.best[k] = { time: p.done, splits: p.splits, right }; persist(); }
  const diff = old ? p.done - old.time : 0;
  if (right === LEGS) { save.gold = 1; save.skin ||= 'gold'; persist(); for (let i = 0; i < 6; i++) setTimeout(() => { sfx.star(i); fx.burst(tmp.copy(me.g.position).add(tan.set((i % 3 - 1) * 5, 3 + i % 2 * 4, -8)), 60, { power: 14, gold: i % 2 > 0, kind: -1, size: 1.4, g: 7, life: 1.4 }); }, i * 260); } // 十题全对，满天烟花，球变金色
  $('orank').textContent = `第${rank}名`; $('otime').textContent = fmt(p.done); $('osum').textContent = !old ? '下次和这颗影子球比' : diff < 0 ? `快了 ${(-diff).toFixed(1)} 秒，新纪录` : `离最好成绩差 ${diff.toFixed(1)} 秒`;
  $('beads').innerHTML = G.log.map((l, i) => `<button class="${l.ok ? 'ok' : 'no'}" aria-label="第${i + 1}题，${l.ok ? '对' : '错'}">${i + 1}</button>`).join('');
  const log = G.log, show = i => { const l = log[i], a = l.q.opts.find(o => o.ok); [...$('beads').children].forEach((b, k) => b.setAttribute('aria-current', k === i)); $('detail').innerHTML = `<p class="q">${esc(l.q.q)}</p><b>${esc(a.t)}</b><p>${esc(a.why)}</p>${l.ok ? '' : `<p class="x">你选了${esc(l.pick.t)}，${esc(l.pick.why)}</p>`}`; $('detail').className = ''; void $('detail').offsetWidth; $('detail').className = 'in'; };
  [...$('beads').children].forEach((b, i) => b.onclick = () => show(i)); show(Math.max(0, log.findIndex(l => !l.ok)));
  $('hud').hidden = true; $('over').hidden = false;
};

/* ---------- 画面更新 ---------- */
const tmp = V(), tan = V();
const qt = new T.Quaternion(), qr = new T.Quaternion(), AZ = V(0, 0, 1), setBall = (b, x, s, h = 0, lean = 0) => { b.show(true); b.x = x; b.s = s; at(x, s, RB + h, b.g.position); tr.quat(s, b.g.quaternion); if (lean) b.g.quaternion.multiply(qr.setFromAxisAngle(AZ, lean)); };
let homeS = 0, homeOut = false, homeX = 0, hop = 0, hopDir = 1, hm = 1;
const spin = (b, v, dt, low) => { b.a = (b.a || 0) + v * dt * .22; b.ball.rotation.set((low ? -.1 : -.42) + Math.sin(b.a) * .16, -.72 + Math.sin(b.a * .6) * .14, -.18 + Math.cos(b.a) * .08); }; // 数字始终朝向镜头，只做滚动的晃动
const ease = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); }, text = (e, t) => { t = '' + t; if (e.textContent !== t) e.textContent = t; }; let homeCss = '';
const draw = (dt, now) => {
  { const p = G?.p, want = !p || G.count > 0 || mode !== 'race' ? 0 : p.phase === 'run' ? Math.max(p.bk, clamp((p.v - V0) / (VMAX - V0), 0, 1) * .3, p.air ? .55 : 0, sideK * .75, p.in > .09 ? .42 : 0) : p.ok || p.skip > 0 ? .85 : .12; boost += (want - boost) * (1 - Math.exp(-(want > boost ? 11 : 3) * dt)); punch *= Math.exp(-3.6 * dt); launch *= Math.exp(-4.2 * dt); }
  const p = G?.p; let speed = V0, z, inTube = false;
  if (mode === 'home' || mode === 'load') { homeS += dt * 15; if (homeS > 300 && !homeOut) { homeOut = true; canvas.style.opacity = 0; } if (homeS > 312) { homeS = 0; homeOut = false; canvas.style.opacity = 1; layRoad(makeTrack('bend', true)); buildCity(); placeNeon(); me.hist.length = 0; }
    z = -homeS; hop = Math.max(0, hop - dt * 1.7); setBall(me, homeX += (0 - homeX) * (1 - Math.exp(-7 * dt)), homeS, Math.sin(hop * Math.PI) * 1.5); fx.face(me.g.quaternion); fx.trail(me.g.position, 10 + hop * 9, dt); spin(me, 13, dt); me.ball.rotation.y += hop * hop * 6.28 * hopDir; rivalBalls.forEach(b => b.show(false)); ghostBall.show(false); }
  else if (p) {
    z = -p.s; speed = p.phase === 'run' && G.count <= 0 ? p.v * (1 + .45 * p.bk) * tr.push(p.s) : p.phase === 'tube' ? 80 : 0; inTube = p.phase === 'tube' && !p.done;
    if (p.phase === 'run') { const h = height(p); tr.quat(p.s, qt); fx.face(qt); setBall(me, p.x, p.s, h, -p.vx * .012); const gd = !p.air; for (const m of me.ground) m.visible = gd; me.sh.position.y = -RB + .06 - h; const sq = p.jump > 0 ? 1 + Math.cos((1 - p.jump / .8) * Math.PI * 2) * -.12 : 1; me.g.scale.set(1 / Math.sqrt(sq), sq, (1 / Math.sqrt(sq)) * (1 + .3 * p.bk)).multiplyScalar(1 + sideK * .9); me.g.position.addScaledVector(pv.set(0, 1, 0).applyQuaternion(qt), RB * .9 * sideK); fx.u.wide.value = 1 + sideK * 1.3; fx.u.wide2.value = 1 + sideK * 1.4; fx.trail(me.g.position, 7 + sideK * 20 + Math.max(0, p.v - V0) * .35 + p.bk * 14, dt); }
    spin(me, speed, dt, inTube); if (p.flip > 0) me.ball.rotation.x -= ease(1 - p.flip) * 12.566;
    G.ai.forEach((r, i) => { const b = rivalBalls[i], v = r.leg === p.leg && r.phase === 'run' && !r.done && p.phase === 'run' && r.s > p.s - 3.5; if (!v) return b.show(false); if (b.num !== r.leg) b.skin((b.num = r.leg) + 1, false); setBall(b, r.x, r.s, r.hit > 0 ? Math.abs(Math.sin(r.hit * 6)) * 1.6 : 0); if (r.hit > 0) { b.ball.rotation.z += dt * 14; } b.drag(4 + (r.v - V0) * .4); spin(b, r.v, dt); });
    let gs = -1; if (G.ghost && p.phase === 'run' && !p.done) { const a = p.leg ? G.ghost[p.leg - 1] : 0, e = G.ghost[p.leg]; gs = (G.time - a) / (e - a) / .9 * LEN; }
    if (gs > p.s - 3.5 && gs < LEN - 2 && G.count <= 0) { setBall(ghostBall, 2.3, gs); ghostBall.drag(5); spin(ghostBall, V0, dt); } else ghostBall.show(false);
  }
  starMesh.visible = !!p && p.phase === 'run' && mode !== 'home'; if (starMesh.visible) { G.stars.forEach((t, i) => { const k = t.got ? 0 : t.high ? 1.35 : 1; mat4.compose(at(LANE[t.lane], t.s, (t.high ? 4.6 : 1.5) + Math.sin(now * .004 + i) * .15, tmp), tr.quat(t.s, qt).multiply(qr.setFromAxisAngle(UP, now * .003 + i)), tan.set(k, k, k)); starMesh.setMatrixAt(i, mat4); }); starMesh.count = G.stars.length; starMesh.instanceMatrix.needsUpdate = true; }
  whale.visible = !!p && !inTube && G.whaleT >= 0 && G.whaleT < 9 && G.dive < 1.5 && G.count <= 0 && mode !== 'home'; if (whale.visible && mode !== 'pause') G.whaleT += dt;
  fadeSky(dt); flows.forEach(({ t }, i) => { t.offset.x -= dt * (.35 + i * .08 + boost * 1.6); }); neon.forEach((m, i) => { m.position.y = m.userData.y + Math.sin(now * .0011 + i * 2) * .7; m.rotation.z = Math.sin(now * .0008 + i) * .06; m.material.opacity = calm ? 1 : Math.sin(now * .013 + i * 9) * Math.sin(now * .0021 + i * 5) > .93 ? .35 : 1; });
  hazes.forEach(m => { m.rotation.y = Math.atan2(cam.position.x - m.position.x, cam.position.z - m.position.z); }); at(0, -z - 14, Math.sin(now * .0004) * 1.5 - 2, dust.position); tr.quat(12 - z, dust.quaternion); { const a = dustG.attributes.position; for (let i = 0; i < DN; i++) { let Z = a.getZ(i) + speed * dt * .9; if (Z > 2) Z -= 100; a.setZ(i, Z); } a.needsUpdate = true; }
  far.visible = farRoofs.visible = loops.visible = inside.visible = hoops.visible = !inTube; arches.forEach(a => { a.visible = !inTube; });
  if (inTube) {
    const tb = p.ok ? tubes.ok : tubes.no, u = clamp(p.tube / p.dur, 0, 1), o = tb.mesh.position, L = p.ok ? 160 : 520, on = d => clamp(u * .955 + d / L, 0, 1);
    tb.curve.getPointAt(on(4 + 5 * ease(p.tube / .4)), tmp); me.show(true); me.g.scale.set(1, 1, 1); me.g.quaternion.copy(cam.quaternion); fx.face(cam.quaternion); me.g.position.copy(tmp.applyQuaternion(gq)).add(o); me.g.position.y -= .9; for (const m of me.ground) m.visible = false; fx.trail(me.g.position, 6.5, dt);
    tb.curve.getPointAt(on(0), tmp); cam.position.copy(tmp.applyQuaternion(gq)).add(o); cam.position.y += .55; tb.curve.getPointAt(on(14), tmp); tan.copy(tmp.applyQuaternion(gq)).add(o); cam.up.set(calm ? 0 : Math.sin(p.tube * 1.6) * (p.ok ? 0 : .35), 1, 0); cam.lookAt(tan);
    if (tubeFrom && p.tube < .4) { const k = ease(p.tube / .4); cam.position.lerpVectors(tubeFrom.p, cam.position, k); cam.quaternion.slerpQuaternions(tubeFrom.q, cam.quaternion.clone(), k); } // 镜头跟着球滑进洞口，不硬切
    if (jobs.length && p.tube > .45) jobs.shift()();
    const nb = p.ok ? -1 : BEATS.findIndex((b, i) => !p.beats[i] && p.tube < b + BEAT_WIN); beatRing.visible = nb >= 0 && !p.done;
    if (beatRing.visible) { const gap = BEATS[nb] - p.tube, d = on(9 + gap * 46); tb.curve.getPointAt(d, tmp); beatRing.position.copy(tmp.applyQuaternion(gq)).add(o); beatRing.position.y -= .9 * clamp(1 - gap, 0, 1); beatRing.lookAt(cam.position); beatRing.scale.setScalar(Math.abs(gap) < BEAT_WIN ? 1.2 : 1); beatRing.material.color.set(Math.abs(gap) < BEAT_WIN ? '#ff5f9a' : '#ffb23e'); }
  } else {
    beatRing.visible = false;
    const cs = -z, tight = (tr.tight(cs - 5) + tr.tight(cs) + tr.tight(cs + 6)) / 3, ahead = 16 - tight * 9, tx = (p && mode !== 'home' ? p.x : 0) * .62; camX += (tx - camX) * (1 - Math.exp(-6 * dt));
    hm += ((mode === 'home' ? 1 : 0) - hm) * (1 - Math.exp(-3 * dt)); const wide = cam.aspect > 1, L1 = (a, b) => a + (b - a) * hm, back = L1(12.5, 7.6) + boost * 1.6 + punch * 1.8 - launch * 6.5, sh = calm || !p ? 0 : boost * .07 + punch * .2; at(camX + Math.sin(now * .043) * sh + Math.sin(now * .071) * sh * .6, cs - back * (1 - tight * .2), (L1(7.4, 3.5) - boost * .9 - launch * 3.6) * (1 - tight * .18) + Math.sin(now * .057 + 2) * sh, cam.position); cam.up.set(0, 1, 0).applyQuaternion(tr.quat(cs - 3, qt)); cam.lookAt(at(camX * .9, cs + ahead, L1(wide ? -1.4 : .2, wide ? .1 : 1.6) + tight * .8, tan));
    const sc = p && mode !== 'home' && !calm ? tr.side : null; sideK = sc ? ease((cs - sc.a + 8) / 32) * ease((sc.b + 4 - cs) / 38) : 0; if (sideK > 0) { qr.copy(cam.quaternion); tmp.copy(cam.position); cam.position.copy(sc.eye); cam.up.set(0, 1, 0); cam.lookAt(tan.lerpVectors(sc.c, me.g.position, .3).add(pv.set(0, wide ? -7 : -3, 0))); cam.position.lerpVectors(tmp, sc.eye, sideK); cam.quaternion.slerpQuaternions(qr, qt.copy(cam.quaternion), sideK); } // 翻滚圈：镜头滑到圈外看全景 cam.rotateZ(calm ? 0 : (camX - tx) * .035 - .02 + Math.sin(now * .037) * punch * .012);
  }
  const zoom = !inTube && p && mode !== 'home' ? clamp(1 - (LEN + z - 16) / 60, 0, 1) : 0, f = innerFov * (1 - zoom * .14) * (1 - hm * .22) + (inTube ? 6 : 0) + (calm ? 0 : boost * 10 + punch * 8 + launch * 9); fov += (f - fov) * (1 - Math.exp(-9 * dt)); cam.fov = fov; cam.updateProjectionMatrix(); sky.position.copy(cam.position);
  if (whale.visible) { cam.updateMatrixWorld(); const t = G.whaleT / 9, d = 58; tmp.set(1.35 - t * 2.7, (cam.aspect > 1 ? .3 : .36) + Math.sin(now * .0016) * .03, .5).unproject(cam).sub(cam.position).normalize().multiplyScalar(d); whale.position.copy(cam.position).add(tmp); whale.quaternion.copy(cam.quaternion); whale.rotateZ(Math.sin(now * .0022) * .08); if (G.dive > 0) { G.dive += dt; const k = clamp(G.dive / 1.5, 0, 1); whale.position.y += Math.sin(k * Math.PI) * 7 - k * k * 16; whale.rotateZ(k * k * 1.5); whale.scale.setScalar(1 + Math.sin(k * Math.PI) * .7); if (Math.random() < dt * 90) fx.burst(whale.position, 2, { power: 16, vz: -speed, kind: 1, gold: true, size: 1.6, g: 14 }); } else whale.scale.setScalar(1); }
  const so = calm ? 0 : clamp((speed - 45) / 34, 0, 1) * (.22 + boost * .4); streak.material.opacity += (so - streak.material.opacity) * (1 - Math.exp(-7 * dt)); streak.visible = streak.material.opacity > .02 && !inTube;
  if (streak.visible) { const low = 1 - tr.tight(-z + 10) * .5; sl.forEach((a, i) => { a[2] -= speed * 1.6 * dt; if (a[2] < 0) a[2] += 90; const S = a[2] - z - 14; mat4.compose(at(camX + a[0], S, a[1] * low, tmp), tr.quat(S, qt), tan.set(1, 1, 7 + boost * 20)); streak.setMatrixAt(i, mat4); }); streak.instanceMatrix.needsUpdate = true; }
  if (flash > 0 || $('veil').style.opacity > 0) { flash = Math.max(0, flash - dt * 2.2); $('veil').style.opacity = flash.toFixed(2); }
  if (mode === 'race') {
    text($('rank'), G.rank); text($('clock'), fmt(G.time));
    if (p.phase === 'run' && p.sel !== null) $('answers').children[p.sel].style.setProperty('--b', clamp((p.v - V0) / (VMAX - V0) / .95, 0, 1).toFixed(2));
    $('hud').style.setProperty('--slip', p.phase === 'run' ? p.slipT.toFixed(2) : 0); $('hud').classList.toggle('ready', p.phase === 'run' && p.slipT >= 1);
  }
  fx.u.boost.value = boost; fx.u.rain.value += ((G?.hue > 0 ? 1 : 0) - fx.u.rain.value) * (1 - Math.exp(-5 * dt)); fx.ribbon.visible = me.g.visible; me.trail.visible = false;
  fx.update(dt, me.g.position, G && (G.count > 0 || mode !== 'race') ? 0 : 9 + boost * 95 + (p ? Math.min(40, Math.abs(p.vx) * 1.6) + (p.in > .09 ? 60 : 0) : 0), speed, canvas.height); if (night() && mode !== 'over' && Math.random() < dt * .7) fx.send(cam.position, Math.random() * 60 - 20, 26 + Math.random() * 12, -82, -46, -20, -speed * .8, 0, 1.1, 3.2, 1); // 深夜有流星
  tmp.copy(me.g.position).project(cam); pOut.uniforms.ctr.value.set(tmp.x * .5 + .5, tmp.y * .5 + .5); pOut.uniforms.rad.value = calm ? 0 : (clamp(boost - .3, 0, 1) * .16 + punch * .12) * (1 - sideK * .9); pOut.uniforms.asp.value = cam.aspect;
  render();
  if (mode === 'home') { tmp.copy(me.g.position).project(cam); const r0 = RB / Math.tan(cam.fov * Math.PI / 360) / cam.position.distanceTo(me.g.position) * 50; const css = `--x:${(tmp.x * 50 + 50).toFixed(2)}%;--y0:${(50 - tmp.y * 50).toFixed(2)}%;--r0:${r0.toFixed(2)}cqh`; if (css !== homeCss) $('home').style.cssText = homeCss = css; }
};

/* ---------- 后期：柔光、边缘泛白 ---------- */
const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), qs = new T.Scene(), qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; qs.add(quad);
const vs = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }', pass = (fs, u) => new T.ShaderMaterial({ vertexShader: vs, fragmentShader: 'varying vec2 v;\n' + fs, uniforms: u, depthTest: false, depthWrite: false });
const canPost = !!R.extensions.get('EXT_color_buffer_float') || !!R.extensions.get('EXT_color_buffer_half_float'), half = { type: T.HalfFloatType, depthBuffer: false };
const rt = { main: new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 }), a: new T.WebGLRenderTarget(4, 4, half), b: new T.WebGLRenderTarget(4, 4, half), c: new T.WebGLRenderTarget(4, 4, half), d: new T.WebGLRenderTarget(4, 4, half) };
const tx = () => ({ value: null }), pBright = pass('uniform sampler2D t; void main(){ vec3 c = min(texture2D(t, v).rgb, vec3(3.)); float m = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(.62, 1.15, m), 1.); }', { t: tx() });
const pBlur = pass('uniform sampler2D t; uniform vec2 d; void main(){ vec3 c = texture2D(t, v).rgb * .227; c += (texture2D(t, v + d * 1.385).rgb + texture2D(t, v - d * 1.385).rgb) * .316; c += (texture2D(t, v + d * 3.231).rgb + texture2D(t, v - d * 3.231).rgb) * .0703; gl_FragColor = vec4(c, 1.); }', { t: tx(), d: { value: new T.Vector2() } });
const pOut = pass(`uniform sampler2D t, g1, g2; uniform vec2 ctr; uniform float rad, asp;
void main(){ vec2 c = v - .5; float q = dot(c, c); vec2 s = c * q * .006;
  vec3 k = vec3(texture2D(t, v + s).r, texture2D(t, v).g, texture2D(t, v - s).b);
  if (rad > .004) { // 径向拉丝：离球越远拖得越长，两端分出一点彩边
    vec2 d = v - ctr; float m = smoothstep(.16, .62, length(d * vec2(min(asp, 1.) + .35, 1.))) * (1. - .92 * smoothstep(.0, -.1, d.y) * smoothstep(.34, .1, abs(d.x) * asp / max(.6, -d.y * 1.7))), j = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453); vec3 a = vec3(0.), w = vec3(0.);
    if (m > .01) { for (int i = 0; i < 9; i++) { float x = (float(i) + j) / 9.; vec3 h = vec3(.35 + x, 1., 1.35 - x); a += min(texture2D(t, v - d * rad * m * x).rgb, vec3(2.)) * h; w += h; } k = mix(k, a / w, min(1., m * 1.6)); } }
  vec3 g = clamp(texture2D(g1, v).rgb * .16 + texture2D(g2, v).rgb * .22, 0., 1.); k = 1. - (1. - clamp(k, 0., 1.)) * (1. - g); // 柔光
  k = mix(k * 12.92, 1.055 * pow(max(k, vec3(1e-5)), vec3(1. / 2.4)) - .055, step(.0031308, k));
  float l = dot(k, vec3(.3, .59, .11)); k = mix(vec3(l), k, 1.22); k = mix(k, vec3(1., .93, .96), smoothstep(.2, .7, q) * .35); gl_FragColor = vec4(k, 1.); }`, { t: tx(), g1: tx(), g2: tx(), ctr: { value: new T.Vector2(.5, .5) }, rad: { value: 0 }, asp: { value: 1 } });
let post = canPost;
const blit = (m, src, dst) => { if (src) m.uniforms.t.value = src.texture; quad.material = m; R.setRenderTarget(dst); R.render(qs, qc); };
const blur = (a, b) => { const d = pBlur.uniforms.d.value; d.set(1 / a.width, 0); blit(pBlur, a, b); d.set(0, 1 / a.height); blit(pBlur, b, a); };
const render = () => {
  if (!post) { R.setRenderTarget(null); R.render(scene, cam); return; }
  R.setRenderTarget(rt.main); R.render(scene, cam); blit(pBright, rt.main, rt.a); blur(rt.a, rt.b); blit(pBlur, rt.a, rt.c); blur(rt.c, rt.d); blur(rt.c, rt.d);
  pOut.uniforms.g1.value = rt.a.texture; pOut.uniforms.g2.value = rt.c.texture; blit(pOut, rt.main, null);
};

let innerFov = 80;
const fit = () => {
  const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
  R.setPixelRatio(Math.min(devicePixelRatio || 1, quality)); R.setSize(w, h, false); cam.aspect = w / h;
  const pw = canvas.width, ph = canvas.height, z = (a, k) => a.setSize(Math.max(2, pw / k | 0), Math.max(2, ph / k | 0)); z(rt.main, 1); z(rt.a, 4); z(rt.b, 4); z(rt.c, 12); z(rt.d, 12);
  innerFov = clamp(2 * Math.atan(Math.tan(26 * Math.PI / 180) / cam.aspect) * 180 / Math.PI, cam.aspect > 1 ? 60 : 50, 92); // 保证三条车道都进画面
};
let quality = 2, slowFrames = 0, last = 0;
new ResizeObserver(fit).observe(canvas);
const loop = now => {
  requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; if (mode === 'pause' || document.hidden) return; const dt = clamp(raw, 0, .1);
  if (raw > (quality > 1 ? .024 : .045) && raw < .2) slowFrames++; else slowFrames = Math.max(0, slowFrames - 1); // 手机吃力就降清晰度
  if (slowFrames > 45 && (quality > 1 || post)) { if (quality > 1) quality = Math.max(1, quality - .5); else post = false; slowFrames = 0; fit(); }
  if (mode === 'race') step(dt); draw(dt, now);
};

/* ---------- 界面 ---------- */
const KEYS = ['mix', ...Object.keys(SUBJECTS)], nameOf = k => k === 'mix' ? '混合' : SUBJECTS[k].name, skyOf = k => night() ? NIGHT : SUBJECTS[k === 'mix' ? 'acc' : k], near7 = d => KEYS[(KEYS.indexOf(save.sub) + d + KEYS.length) % KEYS.length];
const refreshHome = () => {
  $('subName').textContent = nameOf(save.sub); $('prev').textContent = nameOf(near7(-1)); $('next').textContent = nameOf(near7(1));
  $('slow').setAttribute('aria-pressed', save.slow); $('mute').setAttribute('aria-pressed', save.sound);
  const b = save.best[bestKey()], d = today(), due = Object.entries(save.wrong).filter(([id, w]) => w.due <= d && (save.sub === 'mix' || id.startsWith(save.sub))).length;
  $('best').textContent = due ? `${due} 颗裂纹球在等你` : b ? `最好 ${fmt(b.time)}` : '';
};
const faceBall = () => { const c = { cat: ['#ffb07a', '#ff8fc0'], gold: ['#ffc23d', '#ff9a4a'] }[look()] || ['#ff5f9a', '#b48cf5']; fx.colors(...c); me?.skin(nameOf(save.sub)[0], false); };
const turnTo = d => { save.sub = near7(d); persist(); hop = 1; hopDir = d; homeX = d * 1.6; paintSky(skyOf(save.sub)); faceBall(); refreshHome(); const n = $('subName'); n.className = ''; void n.offsetWidth; n.className = d > 0 ? 'fromR' : 'fromL'; wakeAudio(); sfx.pick(); buzz(8); };
const goHome = () => { mode = 'home'; G = null; wear = null; layRoad(makeTrack('bend', true)); buildCity(); placeNeon(); $('hud').hidden = $('over').hidden = $('pause').hidden = true; $('home').hidden = false; for (const k in tubes) tubes[k].mesh.visible = false; homeS = 0; homeOut = false; canvas.style.opacity = 1; paintSky(skyOf(save.sub)); faceBall(); refreshHome(); };
const pause = () => { if (mode === 'race') { mode = 'pause'; $('pause').hidden = false; } };
$('prev').onclick = () => turnTo(-1); $('next').onclick = () => turnTo(1);
let hx = null, swiped = false; // 首页左右滑选球，点球出发
$('home').onpointerdown = e => { hx = e.clientX; swiped = false; }; $('home').onpointerup = e => { if (hx === null) return; const d = e.clientX - hx; hx = null; if (Math.abs(d) > 36) { swiped = true; turnTo(d < 0 ? 1 : -1); } };
$('slow').onclick = () => { save.slow = !save.slow; persist(); refreshHome(); };
$('mute').onclick = () => { save.sound = !save.sound; persist(); wakeAudio(); refreshHome(); sfx.pick(); };
$('start').onclick = () => { if (!swiped) startRace(); }; $('again').onclick = startRace; $('back').onclick = $('quit').onclick = goHome;
$('pauseBtn').onclick = pause; $('resume').onclick = () => { $('pause').hidden = true; last = performance.now(); mode = 'race'; };
let press = null; // 踏板：按下即选，已选中的再点一下是加注，往上滑是跃起
[...$('answers').children].forEach((b, i) => {
  b.onpointerdown = e => { e.preventDefault(); b.setPointerCapture?.(e.pointerId); if (!G) return; if (G.count > 0) return early(i); press = { y: e.clientY, again: G.p.sel === i }; if (!press.again) choose(i); };
  b.onpointermove = e => { if (press && press.y - e.clientY > 36) { press = null; jump(); } };
  b.onpointerup = () => { if (press?.again && mode === 'race') bet(); press = null; }; b.onpointercancel = () => { press = null; };
  b.onclick = e => { if (e.detail === 0 && G && mode === 'race') G.p.sel === i ? bet() : choose(i); }; // 键盘和读屏
});
$('dash').onclick = () => spend('dash'); $('cut').onclick = () => spend('cut');
let knock = 0, knockAt = 0; $('title').onclick = e => { const t = e.timeStamp; knock = t - knockAt < 1200 ? knock + 1 : 1; knockAt = t; hop = .5; if (knock >= 5) { knock = 0; const all = ['', 'cat', ...(save.gold ? ['gold'] : [])]; save.skin = all[(all.indexOf(save.skin) + 1) % all.length]; persist(); sfx.egg(); fx.ring(me.g.position, 6, .6); fx.burst(me.g.position, 40, { power: 9, kind: -1 }); faceBall(); refreshHome(); hop = 1; } };
let down = null; // 画面上点左中右，或左右滑，也能换道
canvas.onpointerdown = e => {
  if (mode !== 'race' || !G) return; const r = canvas.getBoundingClientRect(), side = clamp((e.clientX - r.left) / r.width * 3 | 0, 0, 2); if (G.count > 0) return early(side); if (G.p.phase === 'tube') return tapTube();
  if (whale.visible) { tmp.copy(whale.position).project(cam); const dx = (e.clientX - r.left) / r.width * 2 - 1 - tmp.x, dy = 1 - (e.clientY - r.top) / r.height * 2 - tmp.y; if (Math.abs(dx) < (cam.aspect > 1 ? .2 : .36) && Math.abs(dy) < .16) { G.dive = .001; gain(FULL); egg('whale', '云鲸'); return; } }
  { const m = neon[5], a = tmp.copy(m.position).project(cam); if (!G.catDone && a.z < 1 && Math.abs((e.clientX - r.left) / r.width * 2 - 1 - a.x) < .2 && Math.abs(1 - (e.clientY - r.top) / r.height * 2 - a.y) < .14) { G.catDone = true; wear = 'cat'; me.skin(G.p.leg + 1, false); fx.burst(me.g.position, 40, { power: 10, vz: -G.p.v, kind: -1 }); kick(.5, 2); egg('cat', '招财猫'); return; } } // 点亮路边的猫招牌
  down = [e.clientX, e.clientY];
};
canvas.onpointermove = e => { if (down && down[1] - e.clientY > 40 && Math.abs(e.clientX - down[0]) < 60) { down = null; jump(); } };
canvas.onpointerup = e => { if (!down || !G) return; const dx = e.clientX - down[0], r = canvas.getBoundingClientRect(); down = null; if (Math.abs(dx) > 28) return choose(clamp(G.p.lane + Math.sign(dx), 0, 2)); const i = clamp((e.clientX - r.left) / r.width * 3 | 0, 0, 2); G.p.sel === i ? bet() : choose(i); };
addEventListener('keydown', e => { if (e.repeat) return; if (mode === 'home' && e.key.startsWith('Arrow')) return turnTo(e.key === 'ArrowLeft' ? -1 : 1); if (mode === 'race' && G.count > 0 && e.key !== 'Escape') return early({ ArrowLeft: 0, ArrowRight: 2 }[e.key] ?? null); if (mode === 'race' && G.p.phase === 'tube' && e.key !== 'Escape') return tapTube(); if (e.key === 'ArrowUp') jump(); else if ('123'.includes(e.key)) G?.p.sel === +e.key - 1 ? bet() : choose(+e.key - 1); else if (e.key === 'ArrowLeft' && G) choose(clamp(G.p.lane - 1, 0, 2)); else if (e.key === 'ArrowRight' && G) choose(clamp(G.p.lane + 1, 0, 2)); else if (e.key === 'Escape') pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
document.addEventListener('contextmenu', e => e.preventDefault());

for (const m of [save.wrong, save.seen, save.right]) for (const id in m) if (!BANK.some(q => q.id === id)) delete m[id]; // 换过题库，旧编号清掉
refreshHome(); paintSky(skyOf(save.sub));
await Promise.race([document.fonts.load('700 60px Race', '极速过账').catch(() => { }), new Promise(r => setTimeout(r, 3000))]);
makeNeon(); me = mkBall('#ff7fae'); me.skin(1, false); ghostBall = mkBall('#d9b8e8', true); ghostBall.skin('影', false);
rivalBalls = RIVALS.map(r => mkBall(r.color)); rivalBalls.forEach(b => b.skin(1, false)); signs.forEach((s, i) => paintSign(s, ['借方', '贷方', '平衡'][i]));
fit(); goHome(); { const off = []; scene.traverse(o => { if (!o.visible) { off.push(o); o.visible = true; } }); for (const s of signs) R.initTexture(s.t); render(); off.forEach(o => { o.visible = false; }); } // 先把所有着色器编译好，免得第一次出现时卡一下
 $('start').disabled = false; $('app').classList.add('ready'); requestAnimationFrame(t => { last = t; loop(t); });
if (location.hash === '#test') window.game = { jobs, get tr() { return tr; }, get G() { return G; }, get mode() { return mode; }, fx, neon, kick, step, draw, choose, bet, jump, spend, tapTube, early, egg, shout, whale, cam, save, R, pickQuestions };
