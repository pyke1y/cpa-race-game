import * as T from './vendor/three.module.min.js';
import { makeFx } from './fx.js';
import { makeTrack, makePlan, LEN } from './track.js';
import { BANK, SUBJECTS, kindOf, fits } from './questions.js';
import { makeZoo, ZOO } from './sky.js';
import { rng, mix } from './rand.js';
import { crisp } from './kit.js';
import { makeMusic } from './music.js';
import { setlist, tune, pitchAt, climb } from './songs.js';
import { LOOKS, TINTS, RB, lookAt, makeModel, makeHalo, roll } from './balls.js';
import { makeSort, splitMat } from './sort.js';
import { makeTable, HIGH } from './table.js';
import { pack, unpack, qr as qrOf } from './duel.js';

/* ---------- 可调参数 ---------- */
const FIN = 19 * LEN;     // 赛道多长。题目一道接一道，答多少算多少，先冲线的赢
/* 五种玩法轮着来：慢镜头（全场变慢，看清了再选）、空中选落点（飞过长断崖时选）、连环门（是就撞，不是就躲）、左右分拣（字牌送进该去的光环）、弹珠进洞（每局一次，时间暂停） */
const WARP = .13, READ0 = 5, READ1 = .08, ROOM = 130; // 慢镜头：时间放慢到几成；看题时间 = 固定几秒 + 每个字几秒；前方至少空出多少米
const EASE = { air: .7, door1: .6, door: .74, sort: .82 }; // 空中、连环门第一道、后面几道：没点之前全场放慢到几成，点了就恢复全速
const FLY = 4.7;                           // 空中：不选的话，飞几秒落地
const DOOR1 = 3, DOOR = 2.3;   // 连环门：第一道、后面每道隔几秒
const BEAT = 60 / 123, SLOWS = 3, RUSH = [[0, 1, 2, 2.5, 3], [0, 1, 1.5, 2.5, 3], [0, 1.5, 2, 3, 3.5]], OOPS = 2; // 左右分拣：一拍多少秒（每分钟 123 拍）；前三张每小节一张，错两张就停；后面是连甩，从小节头算起在第几拍落下，三种挑一种
const ON = .13, NEAR = .3, LATE = .3; // 离落点多近算踩准、算不错；过了落点多久算漏掉
const FAST0 = 14, FAST = 26, FAST2 = 8; // 十六分星星串：第几拍以后才有，两串之间至少隔几拍；副歌里隔几拍
const SWIPE = 44;           // 划多远就甩出去，划得快一半就够
const OPEN = 100, OPEN_AIR = .3; // 开局先冲多少米再出第一题；有几成的局不出连环门，一路冲到第一处断崖，在空中答
const HOP = 16;             // 弹珠进洞：离圆台多少米起跳
const HOT = 8, GAIN_BASE = 2, GAIN_TOP = 2.8; // 连对几题到顶；每连对一题，看题时和冲刺时各快多少
const V0 = 40;            // 基础速度，看题时就是这个速度
const VMAX = 66;          // 选定后的最高速度
const ACCEL = 0.9;        // 选定后加速的快慢
const TUBE_OK = 2.7, TUBE_NO = 3.7; // 对手答对冲刺、答错被泡泡裹住的秒数，之后出下一题
const SLOW = 18;          // 被裹住时的速度
const LANE = [-4.6, 0, 4.6];
const BET_BURST = 2.4;     // 加注答对，喷多久
const FULL = 6;           // 几颗星星攒满
const PERFECT = 0.3;      // 完美起跑的时间窗
const PERF = .09, GOOD = .2, LEAD = .95; // 前后差几秒内算完美、算不错；圈提前几秒出现
/* 节拍：全程一个钟（G.mt，单位秒），配乐、出题、撞门、落地、星星都对着它。下面的数都是拍 */
const RINGS = { n: [2, 4, 5, 7], slow: [2, 4, 5, 6] }; // 被裹住：第几拍要点、第几拍放出来
const REST = 8, CHORUS = 16, LOOK = 4.6; // 出题按拍子排，不按路程，跑得再快也不会来得更急：答完一题至少冲几拍；每三题来一段副歌（头一段早一点），几拍里只有星星；提前几拍把星星摆出来
const STRETCH = [.85, 1.18]; // 为了让下一件事落在拍上，全场最多放慢、加快到几成
const FLOW = .16; // 一路接得准，最多再快几成，慢慢加上去
const HOLD = 1.2, FRESH = .8; // 滑着选答案：停住至少几拍才开始提速；题目刚出来几秒内的滑动当成还在接星星，不算选
const GRADES = [[3, '神速', 2], [5.5, '漂亮', 1.5], [99, '', 1]]; // 几秒内选定、评语、分数倍数
const GOLD_ODDS = .15, GOLD_WAIT = 7;    // 金题双倍分，随机出现，最多隔几题必来一道
const MILES = { 3: '渐入佳境', 5: '火力全开', 8: '极速状态', 12: '势不可挡', 16: '一路封神' }; // 连对里程碑
const SKY = ['云海', '彩虹桥', '风铃谷', '晚霞湾', '极光原', '流星雨', '月亮港', '银河岸', '星云海', '宇宙尽头']; // 升空：分数变成高度，十分一米，一层一层往上飞
const GOALS = [['right', 15, '答对 15 题'], ['combo', 5, '连对 5 题'], ['top', 1, '跑进前二']], GOAL_XP = 1000; // 每天三个小目标
const REVIEW_DAYS = [1, 3, 7];
const RIVALS = [          // skill 答对率，think 几秒后选定
  { name: '阿借', look: 'yarn', tint: 4, skill: .9, think: 2.5 },
  { name: '小贷', look: 'puff', tint: 5, skill: .76, think: 2 },
  { name: '函证侠', look: 'felt', tint: 3, skill: .95, think: 4.2 },
  { name: '老假账', look: 'dice', tint: 2, skill: .2, think: 1.2 },
];

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const shuffle = a => mix(a);
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = t => `${Math.floor(t / 60)}:${(Math.floor(t * 10) % 600 / 10).toFixed(1).padStart(4, '0')}`;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- 存档：设置、最好成绩、错题 ---------- */
const KEY = 'cpa-race-v1';
let save = { eggs: {}, skin: '', sub: 'mix', slow: false, sound: true, best: {}, wrong: {}, seen: {}, right: {}, games: 0, xp: 0, day: null };
try { save = { ...save, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { /* 无痕模式等 */ }
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* 存不了就只玩这一次 */ } };
const levelOf = xp => { let n = 1, left = xp; while (left >= n * 3000) left -= n++ * 3000; return { n, left, need: n * 3000, title: SKY[Math.min(n, SKY.length) - 1], high: Math.floor(xp / 10) }; }; // 第 n 层往上要 300n 米
const nextUpText = v => { const b = LOOKS.find(l => l.lv === v.n + 1), m = Math.ceil((v.need - v.left) / 10); return `再升 ${m} 米` + (v.n < SKY.length ? `到${SKY[v.n]}` : '') + (b ? `，解锁${b.name}` : ''); };
const day = () => { const d = today(); if (save.day?.d !== d) save.day = { d, right: 0, combo: 0, top: 0, got: [] }; return save.day; };
const hasLook = l => l.lv ? levelOf(save.xp).n >= l.lv : l.key === 'gold' ? !!save.gold : l.key === 'cat' ? !!save.cat : true, tintFor = key => { const l = lookAt(key); return l.fixed ? l.tint : save.tint?.[l.key] ?? l.tint; };
const bestKey = () => save.sub + (save.slow ? '-slow' : '');
let rival = null; // 手上这封战书：对方跑出来的那一局
const subNow = () => rival ? KEYS[rival.sub] ?? 'mix' : save.sub;
const today = () => { const d = new Date(); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };

/* ---------- 声音 ---------- */
let ac, out; const music = makeMusic(() => save.sound); // 音效和配乐共用一条出口
const beep = (f0, f1, dur, type = 'square', vol = .06, wait = 0) => {
  if (!save.sound || !ac) return;
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + wait;
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g).connect(out); o.start(t); o.stop(t + dur);
};
const TUNED = 2 ** (-4 / 12), hum = (f0, f1, ...a) => beep(f0 * TUNED, f1 * TUNED, ...a); // 有音高的音效移到降 A 大调，和配乐同一个调
const sfx = {
  bump: f => { beep(210 + f * 160, 90, .1, 'triangle', .1 + f * .14); beep(900 + f * 500, 700, .04, 'square', .03); }, pick: () => beep(420, 720, .09), tick: () => beep(440, 440, .1), go: () => beep(880, 880, .28),
  ok: n => { const P = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760, 2093, 2349, 2637]; [0, 2, 3, 5].forEach((d, i) => { const f = P[Math.min(n - 1, 7) + d]; hum(f, f, i === 3 ? .34 : .1, 'triangle', .16, i * .07); }); }, // 连对越多，音越高
  gold: () => [1319, 1568, 2093].forEach((f, i) => hum(f, f, .16, 'triangle', .1, i * .06)), mile: n => [523, 659, 784, 1047, 1319, 1568].slice(0, n >= 8 ? 6 : 4).forEach((f, i) => { hum(f, f, .22, 'triangle', .13, i * .075); hum(f / 2, f / 2, .2, 'square', .03, i * .075); }), tock: k => beep(500 + k * 700, 500 + k * 700, .03, 'triangle', .06), pass: () => beep(700, 1400, .12, 'triangle', .1),
  star: n => hum(700 + n * 90, 1000 + n * 90, .1, 'triangle', .1), full: () => { [660, 880, 1320].forEach((f, i) => hum(f, f, .12, 'triangle', .1, i * .07)); },
  slow: () => { beep(900, 180, .5, 'triangle', .1); }, snap: () => { beep(160, 1300, .22, 'triangle', .13); beep(80, 50, .2, 'sine', .22); }, heart: () => { beep(95, 60, .1, 'sine', .22); beep(85, 50, .12, 'sine', .16, .16); }, door: (n, hit) => { const f = 523 * 2 ** ([0, 4, 7, 12, 16, 19][n] / 12); hum(f, f, .2, 'triangle', .16); hit ? hum(f * 2, f * 2, .12, 'triangle', .08, .05) : hum(700, 1300, .12, 'sine', .07); }, poke: () => [784, 988, 1175].forEach((f, i) => hum(f, f * 1.1, .12, 'triangle', .1, i * .06)),
  jump: () => beep(300, 760, .2, 'triangle', .12), fall: () => beep(1300, 160, 1.1, 'triangle', .1), land: () => { beep(150, 45, .32, 'sine', .3); beep(420, 1200, .22, 'triangle', .08, .05); }, dash: () => beep(200, 1100, .35, 'triangle', .12), bet: () => { beep(520, 780, .1); beep(780, 1170, .16, 'square', .06, .1); },
  hat: () => beep(2400, 1800, .03, 'square', .025), drum: () => { beep(150, 48, .16, 'sine', .3); }, beat: (i, g) => { const f = [659, 784, 1047][i]; hum(f, f, .24, 'triangle', .17); if (g > 1) hum(f * 2, f * 2, .16, 'triangle', .09, .04); }, off: () => beep(220, 170, .12, 'triangle', .09),
  swish: n => { const f = 392 * 2 ** ([0, 2, 4, 7, 9, 12][Math.min(n, 5)] / 12); hum(f, f, .18, 'triangle', .15); hum(f * 2, f * 2.02, .1, 'sine', .06, .03); hum(1800, 500, .09, 'sine', .04); }, snare: () => { beep(2600, 900, .07, 'square', .035); beep(330, 160, .09, 'triangle', .12); }, thud: () => { beep(200, 90, .16, 'triangle', .14); beep(150, 120, .2, 'square', .04, .04); },
  pull: k => beep(240 + k * 520, 250 + k * 540, .035, 'triangle', .06), fling: k => { beep(200 + k * 160, 800 + k * 700, .2, 'triangle', .14); beep(100, 46, .16, 'sine', .22); }, clack: v => { music.chime(v | 0, Math.min(.09, v * .005)); beep(700 + v * 14, 380, .05, 'triangle', Math.min(.2, .04 + v * .005)); beep(180, 90, .07, 'sine', Math.min(.2, v * .007)); }, post: () => { music.chime(2, .07); hum(880, 1320, .1, 'triangle', .12); hum(1760, 1760, .08, 'sine', .05, .04); }, sink: () => [1047, 880, 698, 523, 349].forEach((f, i) => hum(f, f * .9, .1, 'triangle', .12, i * .07)),
  egg: () => { [523, 659, 784, 1047, 1319].forEach((f, i) => hum(f, f, .2, 'triangle', .11, i * .09)); },
  no: () => { beep(330, 311, .16, 'square', .06); beep(233, 208, .4, 'square', .06, .17); beep(160, 60, .5, 'triangle', .16, .17); },
};
const wakeAudio = () => { try { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); out = music.wire(ac); } ac.resume(); } catch { /* 没有声音也能玩 */ } };
const buzz = ms => { try { navigator.vibrate?.(ms); } catch { /* iPhone 不支持 */ } };

/* ---------- 场景 ---------- */
const canvas = $('view');
let R;
try { R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
catch { $('best').textContent = '这个浏览器打不开 3D 画面'; throw new Error('WebGL unavailable'); }
const scene = new T.Scene(), cam = new T.PerspectiveCamera(80, .5, .3, 900);
scene.fog = new T.FogExp2('#ffe5ee', .0058);
let camX = 0, tr = makeTrack(['bend'], true); const at = (x, s, h, o) => tr.at(x, s, h, o); // 整局的赛道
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
/* 路和两边的景分段铺：手上总有三段，走过的那段收起来，铺到七百米外去，看不到接缝 */
const CN = 55, ROWS = 300, chunks = [...Array(3)].map(() => { const grp = new T.Group(); scene.add(grp); return { grp, leg: -1 }; });
const many = (geo, mat, n, grp) => { const m = new T.InstancedMesh(geo, mat, n); grp.add(m); return m; }, winM = basic({ map: winTex }), plainM = basic({}), cyl = new T.CylinderGeometry(.5, .5, 1, 28), hex = new T.CylinderGeometry(.62, .62, 1, 6), hat = new T.ConeGeometry(.5, 1, 28);
chunks.forEach(c => { c.city = many(cyl, winM, CN * 2, c.grp); c.blocks = many(hex, winM, CN, c.grp); c.roofs = many(hat, plainM, CN, c.grp); });
// 云
const hazeT = tex(128, 128, g => { const q = g.createRadialGradient(64, 64, 4, 64, 64, 64); q.addColorStop(0, '#fff'); q.addColorStop(.4, '#fff9'); q.addColorStop(1, '#fff0'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); });
const cloudT = tex(512, 256, (g, w, h) => { for (let i = 0; i < 34; i++) { const u = Math.random(), R0 = (34 + Math.random() * 46) * (1 - Math.abs(u - .5) * 1.1), x = 80 + u * 352, y = (i < 12 ? 192 : 160) - Math.random() * 74 * (1 - Math.abs(u - .5) * 1.6), q = g.createRadialGradient(x, y - R0 * .2, R0 * .1, x, y, R0); const low = i < 12; q.addColorStop(0, low ? '#ffc9deb0' : '#ffffffe8'); q.addColorStop(.6, low ? '#ffd3e480' : '#ffffffa0'); q.addColorStop(1, low ? '#ffd3e400' : '#ffffff00'); g.fillStyle = q; g.fillRect(0, 0, w, h); } });
const hazeG = new T.PlaneGeometry(92, 46), hazes = []; chunks.forEach(c => { c.hazes = [...Array(9)].map(() => add(hazeG, basic({ map: cloudT, transparent: true, opacity: .96, depthWrite: false, fog: false }), c.grp)); hazes.push(...c.hazes); });
const UP = V(0, 1, 0), pv = V(), pw = V(), mq = new T.Matrix4(), cq = new T.Quaternion(), one = V(1, 1, 1);
const roofC = ['#f79cc0', '#c7adf3', '#ffbfa3', '#ff9fb8'].map(c => new T.Color(c));
const seal = m => { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.computeBoundingSphere(); };
const cityJobs = (c, leg) => { // 楼立在真实空间里，沿着这一段的路线摆；挡路的就压矮。拆成几步做，不卡画面
  const t = tr, from = leg * LEN - (leg ? 0 : 40), to = (leg + 1) * LEN + (leg === t.legs - 1 ? 260 : 0), way = [], p = V(), sz = V(), tint = new T.Color(); let low = 0;
  const spot = (k, side, off) => { const e = Math.min(k, t.end), o = t.at(0, e, 0, pv), a = t.flat(e), z = k - e; return pw.set(o.x + Math.cos(a) * side * off - Math.sin(a) * z, o.y - z * .12, o.z - Math.sin(a) * side * off - Math.cos(a) * z); };
  const room = (x, z, r) => { let top = 1e9, bot = 1e9; for (const a of way) { const d = (a.x - x) ** 2 + (a.z - z) ** 2; if (d < (r + 17) ** 2) top = Math.min(top, a.y - 14); if (a.near && d < 130 ** 2) bot = Math.min(bot, a.y); } return [top, bot > 1e8 ? low : bot]; };
  const put = (mesh, i, x, y, z, w, h, col) => { mesh.setMatrixAt(i, mq.compose(p.set(x, y + h / 2, z), cq, sz.set(w, h, w))); mesh.setColorAt(i, col); };
  const tower = (big, i) => {
    const w = 10 + Math.random() * 14, o = spot(from + Math.random() * (to - from), Math.random() < .5 ? 1 : -1, 30 + w / 2 + Math.pow(Math.random(), 1.3) * 120), x = o.x, z = o.z, [top, bot] = room(x, z, w / 2), h2 = 10 + Math.random() * 20, cap = 12 + Math.random() * 14, y = bot - 58, h = Math.max(6, Math.min(o.y - 8 + Math.random() * 82, top - (big ? h2 + cap : 0)) - y);
    cq.setFromAxisAngle(UP, Math.random() * 3); tint.setHSL([.93, .96, .78, .05][Math.random() * 4 | 0], .7, .88 + Math.random() * .1);
    if (big) { put(c.city, i * 2, x, y, z, w, h, tint); put(c.city, i * 2 + 1, x, y + h, z, w * .62, h2, tint); put(c.roofs, i, x, y + h + h2, z, w * .86, cap, roofC[i % 4]); } // 上面收一圈
    else put(c.blocks, i, x, y, z, w, h, tint);
  };
  return [() => {
    for (let k = Math.max(-40, from - LEN * .6); k <= Math.min(t.end, to + LEN * .6); k += 6) { const a = t.at(0, k, 0, V()); a.near = k >= from && k <= to; way.push(a); } for (const f of t.sides) for (let k = 0; k <= 1; k += .2) way.push(V().lerpVectors(f.eye, f.c, k).add(V(0, -14, 0))); low = Math.min(...way.filter(a => a.near).map(a => a.y));
  }, ...[0, 1, 2, 3].map(k => () => { for (let i = Math.round(k * CN / 4); i < Math.round((k + 1) * CN / 4); i++) { tower(true, i); tower(false, i); } }), () => {
    [c.city, c.blocks, c.roofs].forEach(seal);
    c.hazes.forEach((h, i) => { const o = spot(from + i * 52, i % 2 ? 1 : -1, 50 + (i * 37) % 46), [top] = room(o.x, o.z, 26); h.position.set(o.x, Math.min(o.y - 8 + (i * 13) % 11 + (i % 4 === 0 ? 34 : 0), top - 12), o.z); });
  }, ...c.flows.map((f, i) => () => { // 楼间流动的车灯
    const [sd, h] = f.at, cu = new T.CatmullRomCurve3([...Array(9)].map((_, k) => { const o = spot(from + k * (to - from) / 8, sd, 25 + 9 * Math.sin(k * 1.5 + i * 2)), q = room(o.x, o.z, 1)[0]; return V(o.x, Math.min(o.y + h + 7 * Math.cos(k * 1.1 + i), q < 1e8 && q < o.y - 16 ? q : 1e9), o.z); })); f.mesh.geometry.dispose(); f.mesh.geometry = new T.TubeGeometry(cu, 110, .22, 4);
  })];
};

// 赛道
const W = 7.4, prof = [];
for (let i = 8; i >= 0; i--) { const a = i / 8 * 1.2; prof.push([-W - 2.6 * Math.sin(a), 2.6 - 2.6 * Math.cos(a)]); }
prof.push([-2.3, 0], [2.3, 0]); for (let i = 0; i <= 8; i++) { const a = i / 8 * 1.2; prof.push([W + 2.6 * Math.sin(a), 2.6 - 2.6 * Math.cos(a)]); }
const XM = prof.at(-1)[0];
const lipG = new T.BoxGeometry(2 * XM * .97, .16, .3), lipM = basic({ color: '#ff8fbc', fog: false, transparent: true, opacity: .75 }), hoopG = new T.TorusGeometry(8.6, .1, 8, 64), hoopM = basic({ transparent: true, opacity: .62, depthWrite: false });
chunks.forEach(c => {
  const m = prof.length, g = c.road = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array((ROWS + 1) * m * 3), 3)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array((ROWS + 1) * m * 2), 2)); g.setIndex(new T.BufferAttribute(new Uint16Array(ROWS * (m - 1) * 6), 1));
  c.lips = many(lipG, lipM, 6, c.grp); c.hoops = many(hoopG, hoopM, 24, c.grp);
});
const splitM = splitMat(); // 左右分拣时，路面从中间分成两种颜色
const roadJobs = (c, leg) => { // 按曲线铺这一段路，断崖处留空
  const t = tr, m = prof.length, P = c.road.attributes.position.array, U = c.road.attributes.uv.array, I = c.road.index.array, a0 = leg ? leg * LEN : -50, a1 = leg === t.legs - 1 ? t.end - 8 : (leg + 1) * LEN, sOf = j => a0 + (a1 - a0) * j / ROWS, on = f => f.a >= leg * LEN && f.a < (leg + 1) * LEN;
  const rows = (from, to) => { for (let j = from; j < to; j++) { const s = sOf(j); for (let i = 0; i < m; i++) { const [x, y] = prof[i], a = j * m + i; t.at(x, s, y, pv).toArray(P, a * 3); U[a * 2] = (x + XM) / (2 * XM); U[a * 2 + 1] = s / 60; } } };
  return [...[0, 1, 2, 3, 4].map(k => () => rows(k * 60, k * 60 + (k === 4 ? 61 : 60))), () => {
    let n = 0; for (let j = 0; j < ROWS; j++) if (!t.air(sOf(j + .5))) for (let i = 0; i < m - 1; i++) { const a = j * m + i; I.set([a, a + 1, a + m, a + 1, a + m + 1, a + m], n); n += 6; }
    c.road.setDrawRange(0, n); c.road.attributes.position.needsUpdate = c.road.attributes.uv.needsUpdate = c.road.index.needsUpdate = true; c.road.computeBoundingSphere();
    const col = new T.Color(), place = (mesh, i, s, h) => mesh.setMatrixAt(i, mq.compose(t.at(0, s, h, pv), t.quat(s, cq), one)); let k = 0;
    t.gaps.forEach(g => { if (g[0] >= leg * LEN && g[0] < (leg + 1) * LEN) { place(c.lips, k++, g[0], -.2); place(c.lips, k++, g[1], -.2); } }); c.lips.count = k; seal(c.lips); k = 0; // 断口两端的亮边
    for (const f of t.feats.filter(on)) if (f.k === 'gap' || f.k === 'cork' || f.k === 'dive') for (let s = f.a + 27; s < f.b - 24 && k < 24; s += 9) { place(c.hoops, k, s, 2.4); c.hoops.setColorAt(k, col.set(['#ff86b8', '#ffc072', '#fff', '#8fd4f7', '#b58cf8'][k++ % 5])); } // 坠落时穿过的光圈
    c.hoops.count = k; seal(c.hoops);
    const ar = t.arches.filter(s => s >= leg * LEN && s < (leg + 1) * LEN); c.arches.forEach(a => { ar.forEach((s, i) => a.setMatrixAt(i, mq.compose(t.at(0, s, .2, pv), t.quat(s, cq), pw.set(1, .92, 1)))); a.count = ar.length; seal(a); });
  }];
};
const jobs = []; // 零碎的活：每帧做一件
const fill = (c, leg, now) => { c.leg = leg; c.grp.visible = false; if (leg >= tr.legs) return; const a = [...roadJobs(c, leg), ...cityJobs(c, leg), () => placeNeon(c, leg), () => { c.grp.visible = true; }]; if (now) a.forEach(f => f()); else jobs.push(...a.map(f => () => { if (c.leg === leg) f(); })); };
const layTrack = t => { tr = t; jobs.length = 0; camX = 0; chunks.forEach((c, i) => fill(c, i, true)); };
const roll3 = s => { const cur = Math.floor(s / LEN), base = Math.max(0, s - cur * LEN > 230 ? cur : cur - 1); for (let k = base; k < base + 3; k++) if (!chunks.some(c => c.leg === k)) fill(chunks.find(c => c.leg < base || c.leg > base + 2), k, false); };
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
  const roadM = basic({ map: t, side: T.DoubleSide });
  const sheen = tex(256, 4, (c, w) => { const q = c.createLinearGradient(0, 0, w, 0); q.addColorStop(0, '#ff9ec480'); q.addColorStop(.14, '#ffd9a840'); q.addColorStop(.32, '#ffffff00'); q.addColorStop(.7, '#ffffff00'); q.addColorStop(.88, '#b5e6f550'); q.addColorStop(1, '#c0a2f580'); c.fillStyle = q; c.fillRect(0, 0, w, 4); });
  const sheenM = basic({ map: sheen, transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 }); // 两侧霓虹映在路面上
  chunks.forEach(c => { for (const m of [roadM, sheenM]) c.grp.add(new T.Mesh(c.road, m)); c.split = new T.Mesh(c.road, splitM); c.split.renderOrder = 1; c.split.visible = false; c.grp.add(c.split); });
}

// 光门：立在路上的三道拱，球直接穿过去，路在后面接着走
const GR = 2.12, GY = 2.2, gate = new T.Group(), archG = new T.Group(), padG = new T.Group(), films = [], pads = [], doors = []; scene.add(gate); gate.visible = false;
{
  const arc = [...Array(25)].map((_, i) => { const a = Math.PI * (1 - i / 24); return V(Math.cos(a) * GR, GY + Math.sin(a) * GR, 0); }), line = new T.CatmullRomCurve3([V(-GR, -.2, 0), V(-GR, 1, 0), ...arc, V(GR, 1, 0), V(GR, -.2, 0)]);
  const s = new T.Shape(); s.moveTo(-GR, 0); s.lineTo(-GR, GY); s.absarc(0, GY, GR, Math.PI, 0, true); s.lineTo(GR, 0);
  const filmT = tex(8, 128, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#ffffffc0'); q.addColorStop(.5, '#ffffff48'); q.addColorStop(1, '#ffffff90'); g.fillStyle = q; g.fillRect(0, 0, w, h); });
  const film = new T.ShapeGeometry(s, 24), P = film.attributes.position, U = film.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, .5, P.getY(i) / (GY + GR));
  const outer = new T.TubeGeometry(line, 70, .17, 8), core = new T.TubeGeometry(line, 70, .08, 6), outM = basic({ color: '#ff86b2' }), coreM = basic({ color: '#ffffff', depthTest: false, transparent: true });
  const arch = (to, x) => { add(outer, outM, to).position.x = x; const c = add(core, coreM, to); c.position.x = x; c.renderOrder = 2; const f = add(film, basic({ map: filmT, color: '#ff9cc2', transparent: true, opacity: .6, depthWrite: false, side: T.DoubleSide }), to); f.position.x = x; return f; };
  LANE.forEach(x => films.push(arch(archG, x))); gate.add(archG, padG);
  // 蹦床：空中题的落点
  const web = tex(256, 256, g => { const q = g.createRadialGradient(128, 128, 8, 128, 128, 128); q.addColorStop(0, '#ffffff'); q.addColorStop(.6, '#ffffffc0'); q.addColorStop(1, '#ffffffe0'); g.fillStyle = q; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill(); g.strokeStyle = '#ff7fae'; for (const [R0, w] of [[34, 10], [68, 7], [100, 5]]) { g.lineWidth = w; g.beginPath(); g.arc(128, 128, R0, 0, 7); g.stroke(); } });
  const beamT = tex(4, 64, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#ffffff00'); q.addColorStop(.6, '#ffffff50'); q.addColorStop(1, '#ffffffe0'); g.fillStyle = q; g.fillRect(0, 0, w, h); }), beamG = new T.CylinderGeometry(2, 1.9, 26, 24, 1, true);
  for (let i = 0; i < 5; i++) { const g = new T.Group(), k = new T.Group(); scene.add(g); g.add(k); k.scale.setScalar(1.3); g.visible = false; const beam = add(beamG, basic({ map: beamT, color: '#ffffff', transparent: true, opacity: .5, depthWrite: false, side: T.DoubleSide, fog: false }), g); beam.position.y = 13; doors.push({ g, film: arch(k, 0), beam }); }
  const bed = new T.CircleGeometry(2.05, 40), hoop = new T.TorusGeometry(2.1, .24, 10, 44), hoopM = new T.MeshPhongMaterial({ color: '#ff86b2', emissive: '#c2407a', emissiveIntensity: .35, shininess: 90 });
  LANE.forEach((x, i) => { const g = new T.Group(); g.position.set(x, .42, 0); add(beamG, basic({ map: beamT, color: ['#ff8fbf', '#ffc46a', '#a98af5'][i], transparent: true, opacity: .6, depthWrite: false, side: T.DoubleSide, fog: false }), g).position.y = 13; const b = add(bed, basic({ map: web, transparent: true, opacity: .95, side: T.DoubleSide }), g), h = add(hoop, hoopM, g); b.rotation.x = h.rotation.x = -Math.PI / 2; padG.add(g); pads.push({ g, b }); });
}
const mkSign = (to, x, y) => {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
  const m = add(new T.PlaneGeometry(4.9, 2.45), crisp(basic({ map: t, transparent: true, fog: false, depthWrite: false })), to); m.position.set(x, y, .25); m.renderOrder = 4;
  return { c, t, m };
}, signs = LANE.map(x => mkSign(gate, x, 5.3)); doors.forEach(d => { d.sign = mkSign(d.g, 0, 7); });
let gateK = 0, gateHit = null; // 升起的进度、刚穿过时的对错
const clearSpot = (s, kinds = ['gap', 'loop', 'cork', 'leap']) => { for (const f of tr.feats) if (kinds.includes(f.k) && s > f.a - 14 && s < f.b + 14) s = f.b + 15; return Math.min(s, FIN - 15); }; // 门不立在断崖、翻滚圈里
const raiseGate = (opts, air) => { // 三个答案立到路上。空中题是三张蹦床，其余是三道门
  G.up = true; gateK = 0; gateHit = null; archG.visible = !air; padG.visible = air; gate.at = G.gateS; at(0, G.gateS, 0, gate.position); tr.quat(G.gateS, gate.quaternion);
  films.forEach(f => { f.scale.set(1, 1, 1); f.material.color.set(G.gold ? '#ffca4a' : '#ff9cc2'); f.material.opacity = .6; }); pads.forEach(p => { p.g.scale.set(1, 1, 1); p.b.material.color.set(G.gold ? '#ffd98a' : '#ffffff'); });
  opts.forEach((o, i) => { signs[i].m.material.opacity = 1; if (signs[i].text !== o.t) jobs.unshift(() => paintSign(signs[i], o.t)); });
};
const raiseDoors = () => G.doors.forEach((d, i) => { const o = doors[i]; o.g.position.copy(at(LANE[d.lane], d.s, 0, pv)); tr.quat(d.s, o.g.quaternion); o.g.visible = false; o.film.scale.set(1, 1, 1); if (o.sign.text !== d.t) jobs.unshift(() => paintSign(o.sign, d.t)); });
// 终点：金色的大拱和格子线
const finishG = new T.Group(); scene.add(finishG); finishG.visible = false;
{
  for (const [R0, w, c] of [[10.6, .42, '#ffb93e'], [10.1, .16, '#ffffff'], [9.7, .2, '#ff86b2']]) add(new T.TorusGeometry(R0, w, 10, 64, Math.PI), basic({ color: c }), finishG);
  const ck = tex(256, 32, (g, w, h) => { for (let x = 0; x < 16; x++) for (let y = 0; y < 2; y++) { g.fillStyle = (x + y) % 2 ? '#fff' : '#e0528c'; g.fillRect(x * 16, y * 16, 16, 16); } }), c = add(new T.PlaneGeometry(W * 2, 2.4), basic({ map: ck, polygonOffset: true, polygonOffsetFactor: -4 }), finishG); c.rotation.x = -Math.PI / 2; c.position.y = .04;
  const word = tex(512, 192, (g, w, h) => { g.fillStyle = '#fffafdf0'; g.beginPath(); g.roundRect(36, 16, w - 72, h - 32, 80); g.fill(); g.font = `900 120px ${FS}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#d9480f'; g.fillText('终点', w / 2, h / 2 + 6); }); add(new T.PlaneGeometry(8, 3), basic({ map: word, transparent: true, fog: false, depthWrite: false }), finishG).position.set(0, 8.4, .5);
}
const drawGate = (dt, now) => {
  doors.forEach((o, i) => { // 连环门：下一道最亮，撞碎的散开，躲开的淡掉
    const d = G?.doors?.[i]; o.g.visible = !!d && d.s > G.p.s - 30 && d.s < G.p.s + 250 && !(d.t0 > .5); if (!o.g.visible) return; const m = o.film.material;
    if (d.hit === undefined) { m.color.set(G.gold ? '#ffca4a' : i === G.di ? '#ff86b8' : '#c9a6f5'); m.opacity = i === G.di ? .7 + Math.sin(now * .012) * .2 : .4; o.g.scale.set(1, ease((250 + G.p.s - d.s) / 40), 1); o.sign.m.material.opacity = i <= G.di + 1 ? 1 : .5; const far = clamp((d.s - G.p.s) / 26, 1.15, 3.4); o.sign.m.scale.setScalar(far); o.sign.m.position.y = 5.6 + far * 1.2; o.beam.material.color.copy(m.color); o.beam.material.opacity = i === G.di ? .75 : .3; } // 离得远，字就放大些
    else { d.t0 += dt; const a = clamp(d.t0 / .5, 0, 1); m.color.set(!d.good ? '#8455e0' : d.hit ? '#ffb02e' : '#ffffff'); m.opacity = (d.hit ? .95 : .3) * (1 - a); const z = d.hit ? 1 + a * .7 : 1 - a * .4; o.film.scale.set(z, z, 1); o.sign.m.material.opacity = 1 - a; o.beam.material.opacity = .6 * (1 - a); }
  });
  gate.visible = !!G && G.up; if (!gate.visible) return; gateK = Math.min(1, gateK + dt * 1.8); const k = 1 - (1 - gateK) ** 3; gate.scale.set(1, Math.max(.01, k), 1);
  if (gateHit) { gateHit.t += dt; const a = clamp(gateHit.t / .5, 0, 1); films.forEach((f, i) => { const hot = i === gateHit.ok || i === gateHit.at; f.material.color.set(i === gateHit.ok ? '#ffb02e' : i === gateHit.at ? '#8455e0' : '#ff9cc2'); f.material.opacity = (hot ? .95 : .3) * (1 - a); const z = i === gateHit.at ? 1 + a * .5 : 1; f.scale.set(z, z, 1); }); pads.forEach((p, i) => { p.b.material.color.set(i === gateHit.ok ? '#ffc04a' : i === gateHit.at ? '#a07af0' : '#ffffff'); const z = i === gateHit.at ? 1 + Math.sin(a * Math.PI) * .35 : 1; p.g.scale.set(z, z, z); }); }
  else { films.forEach((f, i) => { f.material.opacity = i === G.p.cut ? .08 : i === picked() ? .85 : .5 + Math.sin(now * .004 + i * 2) * .1; }); pads.forEach((p, i) => { const z = i === G.p.cut ? .4 : (i === picked() ? 1.16 : 1) + Math.sin(now * .007 + i * 2) * .05; p.g.scale.set(z, 1, z); }); }
};
const paintSign = (s, text) => {
  // 答案沿着拱门上沿弯成弧，垫一条白色光带
  s.text = text; const g = s.c.getContext('2d'), w = 512, h = 256, n = text.length, f = Math.min(108, 440 / n), rad = 330; g.clearRect(0, 0, w, h); if (n) { const a = Math.min(.74, (n * f * 1.02 / 2 + 6) / rad); g.lineCap = 'round'; g.lineWidth = f * 1.12; g.strokeStyle = '#fffafdee'; g.beginPath(); g.arc(w / 2, 135 + rad, rad, -Math.PI / 2 - a + f * .4 / rad, -Math.PI / 2 + a - f * .4 / rad); g.stroke(); } g.font = `900 ${f}px ${FS}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#8a2f62'; g.shadowColor = '#fff'; g.shadowBlur = 14;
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
const neonG = new T.PlaneGeometry(13, 13), makeNeon = () => Object.values(DRAW).slice(0, 6).forEach((d, i) => {
  const map = tex(256, 256, g => {
    const c = ['#ff86b2', '#ab8df0', '#ffb468'][i % 3]; g.lineCap = g.lineJoin = 'round'; g.shadowColor = c;
    for (const [w, k, b] of [[22, '#fff', 10], [13, c, 0], [4, '#ffffffc0', 0]]) { g.lineWidth = w; g.strokeStyle = k; g.shadowBlur = b; strokes(g, d); }
  });
  chunks.forEach(c => { const m = add(neonG, basic({ map, transparent: true, depthWrite: false, fog: true }), c.grp); m.userData.cat = i === 5; (c.neon ||= []).push(m); neon.push(m); });
});
const placeNeon = (c, leg) => { // 沿途找离路够远的空位
  const near = []; for (let k = Math.max(-20, (leg - 1) * LEN); k <= Math.min(tr.end, (leg + 2) * LEN); k += 6) near.push(at(0, k, 3, V()));
  shuffle(c.neon || []).forEach((m, i) => { const sd = i % 2 ? 1 : -1; for (let n = 0; n < 12; n++) { const s = leg * LEN + 44 + i * 66 + Math.random() * 30 + n * 5, a = tr.flat(s), o = at(0, s, 0, pv), d = 17 + Math.random() * 4; m.position.set(o.x + Math.cos(a) * sd * d, o.y + 9 + Math.random() * 5, o.z - Math.sin(a) * sd * d); m.rotation.y = a - sd * .45; if (near.every(q => q.distanceToSquared(m.position) > 190)) break; } m.userData.y = m.position.y; });
};

// 一路穿过的光拱
chunks.forEach(c => { c.arches = []; });
['#ff9fc3', '#ffd2a6', '#ffffff', '#b9dff7', '#c3a8f5'].forEach((col, k) => { const g = new T.TorusGeometry(13.4 - k * .42, .21, 8, 60, Math.PI), m = basic({ color: col }); chunks.forEach(c => c.arches.push(many(g, m, 5, c.grp))); });
// 楼间流动的车灯
const flowT = tex(256, 8, (g, w) => { for (let k = 0; k < 5; k++) { const x = k * 51 + Math.random() * 20, q = g.createLinearGradient(x, 0, x + 34, 0); q.addColorStop(0, '#fff0'); q.addColorStop(1, '#fff'); g.fillStyle = q; g.fillRect(x, 0, 34, 8); } }); flowT.wrapS = T.RepeatWrapping;
const flows = []; [[-1, 6, '#ff9cc2'], [1, 16, '#b79af0'], [-1, 26, '#ffb98a']].forEach(([sd, y, c]) => { const t = flowT.clone(); t.repeat.set(9, 1); t.needsUpdate = true; const m = basic({ map: t, color: c, transparent: true, depthWrite: false }); flows.push({ t, m }); chunks.forEach(k => (k.flows ||= []).push({ at: [sd, y], mesh: add(new T.BufferGeometry(), m, k.grp) })); });
// 空中的花瓣
const DN = 160, dustP = new Float32Array(DN * 3).map((_, i) => i % 3 === 0 ? (i % 2 ? 1 : -1) * (6 + Math.random() * 26) : i % 3 === 1 ? Math.random() * 26 : -Math.random() * 100), dustG = new T.BufferGeometry(); dustG.setAttribute('position', new T.BufferAttribute(dustP, 3));
const petalT = tex(64, 64, g => { const q = g.createLinearGradient(0, 0, 64, 64); q.addColorStop(0, '#fff'); q.addColorStop(1, '#ff9dc2'); g.fillStyle = q; g.beginPath(); g.moveTo(32, 6); g.bezierCurveTo(60, 16, 54, 48, 32, 58); g.bezierCurveTo(10, 48, 4, 16, 32, 6); g.fill(); });
const dust = new T.Points(dustG, new T.PointsMaterial({ map: petalT, size: .75, transparent: true, opacity: .95, depthWrite: false })); dust.frustumCulled = false; scene.add(dust);

// 球
const shadowT = tex(64, 64, g => { const q = g.createRadialGradient(32, 32, 4, 32, 32, 32); q.addColorStop(0, '#a04a7a90'); q.addColorStop(1, '#a04a7a00'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); });
const poolT = tex(64, 128, (g, w, h) => { const q = g.createRadialGradient(32, 32, 2, 32, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(.35, '#fff7'); q.addColorStop(1, '#fff0'); g.setTransform(1, 0, 0, 2, 0, 0); g.fillStyle = q; g.fillRect(0, 0, w, h); });
const TRAIL = 26;
const mkBall = ghost => {
  const g = new T.Group(), model = makeModel(g), pools = [];
  const sh = add(new T.PlaneGeometry(3.6, 3.6), basic({ map: shadowT, transparent: true, depthWrite: false }), g); sh.rotation.x = -Math.PI / 2; sh.position.y = -RB + .06; const ground = [sh];
  if (!ghost) for (const [w, h, z, o] of [[6.4, 9, .6, .32], [1.5, 6.5, 3.4, .5]]) { const f = ground[ground.length] = add(new T.PlaneGeometry(w, h), basic({ map: poolT, transparent: true, opacity: o, depthWrite: false }), g); pools.push(f.material); f.rotation.x = -Math.PI / 2; f.position.set(0, -RB + .04, z); } // 地面反光
  let bubble = null; if (!ghost) { bubble = add(new T.SphereGeometry(RB * 1.2, 28, 18), new T.MeshPhongMaterial({ color: '#8f63ea', emissive: '#5b34b4', shininess: 160, specular: '#ffffff', transparent: true, opacity: .42, depthWrite: false }), g); bubble.visible = false; bubble.renderOrder = 3; } // 答错时裹住球的泡泡
  scene.add(g);
  const geo = new T.BufferGeometry(), pos = new Float32Array(TRAIL * 12), col = new Float32Array(TRAIL * 16), ix = [];
  for (let i = 1; i < TRAIL; i++) for (const o of [0, 2]) { const a = i * 4 - 4 + o, b = i * 4 + o; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('color', new T.BufferAttribute(col, 4)); geo.setIndex(ix);
  const trail = add(geo, basic({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, fog: false }));
  return {
    g, ball: model.obj, model, trail, sh, ground, bubble, hist: [], color: '',
    wear(key, tint) { // 换样子：球、拖尾、地面反光一起换色
      model.wear(key, tint); const hue = TINTS[tint][1]; if (hue === this.color) return; this.color = hue; const c = new T.Color(hue), w = c.clone().lerp(new T.Color('#fff'), .6); for (const m of pools) m.color.set(hue);
      for (let i = 0; i < TRAIL; i++) { const f = (1 - i / (TRAIL - 1)) ** 1.4 * (ghost ? .3 : .75); for (let k = 0; k < 4; k++) { const e = k < 2 ? c : w; col.set([e.r, e.g, e.b, f], i * 16 + k * 4); } } geo.attributes.color.needsUpdate = true;
    },
    fade(k) { model.alpha(k); trail.visible = k > .3; }, // 落到镜头跟前时淡掉，不挡画面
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
const mat4 = new T.Matrix4();
const fx = makeFx(scene);
let boost = 0, punch = 0, tight = 0;
const kick = (k, waves = 0) => { punch = Math.max(punch, k); for (let i = 0; i < waves; i++) fx.ring(me.g.position, 8 + i * 4, .55 + i * .12, i * .07); if (waves) fx.burst(me.g.position, 26 + waves * 10, { power: 13, vz: -34, kind: -1, size: .9, g: 4 }); };

// 星星、挣脱用的光环、天上的动物
const starShape = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? .42 : .86; i ? starShape.lineTo(Math.cos(a) * q, -Math.sin(a) * q) : starShape.moveTo(Math.cos(a) * q, -Math.sin(a) * q); }
const starGeo = new T.ExtrudeGeometry(starShape, { depth: .2, bevelEnabled: true, bevelSize: .12, bevelThickness: .12, bevelSegments: 2 });
const starMesh = new T.InstancedMesh(starGeo, new T.MeshPhongMaterial({ color: '#ffffff', emissive: '#8a4a18', shininess: 90 }), 60), C_FULL = new T.Color('#ffc35a'), C_HALF = new T.Color('#ff86bb'), C_FAST = new T.Color('#b98cff'); starMesh.frustumCulled = false; scene.add(starMesh);
const bead = new T.InstancedMesh(new T.SphereGeometry(.22, 10, 8), new T.MeshBasicMaterial({ color: '#ffa63f', transparent: true, opacity: .85 }), 160); bead.frustumCulled = false; bead.visible = false; scene.add(bead); // 连着星星的小珠子
// 节拍圈：贴着球的判定带不动，外圈匀速缩进来。圈离判定线多远，就是离拍点多久，画面和判定用同一个数
const BJ = 1.95, BV = 2.5, BR = 5.6, beatU = { near: { value: 9 }, next: { value: 9 }, flash: { value: 9 }, grade: { value: 0 }, show: { value: 0 } };
const beatRing = add(new T.PlaneGeometry(BR * 2, BR * 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: beatU, vertexShader: 'varying vec2 q; void main(){ q = (uv * 2. - 1.) * ' + BR.toFixed(2) + '; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec2 q; uniform float near, next, flash, grade, show; const float J = ${BJ}, V = ${BV.toFixed(2)}, P = ${(PERF * BV).toFixed(3)}, W = ${(GOOD * BV).toFixed(3)};
float band(float d, float c, float w, float a){ return 1. - smoothstep(w - a, w + a, abs(d - c)); }
void lay(inout vec4 o, vec3 c, float a){ o.rgb = mix(o.rgb, c, a); o.a = a + o.a * (1. - a); }
void main(){
  float d = length(q), a = fwidth(d) * .9; vec4 o = vec4(1., 1., 1., 0.);
  vec3 pink = vec3(1., .1, .32), gold = vec3(1., .48, .03), vio = vec3(.3, .12, .8);
  lay(o, vec3(1., .82, .9), band(d, J, W, a) * .5 * show); lay(o, vec3(1., .66, .2), band(d, J, P, a) * .6 * show); // 判定带：浅色算不错，金色算完美
  lay(o, vec3(1.), max(band(d, J + W, .035, a), band(d, J - W, .035, a)) * .9 * show);
  for (int i = 1; i >= 0; i--) { float t = i == 0 ? near : next; if (t > ${LEAD} || t < -.25) continue; float c = J + t * V, g = clamp((${LEAD} - t) / ${(LEAD - GOOD).toFixed(2)}, 0., 1.), k = g * g * (1.6 - .6 * g) * smoothstep(-.25, -.12, t), w = mix(.03, .115, g); bool hot = abs(t) < ${PERF};
    lay(o, hot ? gold : pink, (1. - smoothstep(0., .75, d - c)) * step(c, d) * .22 * k); lay(o, vec3(1.), band(d, c, w + .065 * g, a) * k); lay(o, hot ? gold : pink, band(d, c, w, a) * k); } // 从透明细线慢慢变成实体，进判定带时刚好全实
  if (flash < .5) { float f = flash / .5, e = 1. - (1. - f) * (1. - f); vec3 c = grade > 1.5 ? gold : grade > .5 ? pink : vio; lay(o, c, band(d, J + e * (grade > .5 ? 2.8 : .5), .26 * (1. - f) + .02, a) * (1. - f)); lay(o, grade > .5 ? vec3(1., .95, .8) : vio, (1. - smoothstep(J - .1, J + W, d)) * (1. - f) * (1. - f) * (grade > .5 ? .55 : .25)); }
  if (o.a < .004) discard; gl_FragColor = o;
  #include <colorspace_fragment>
}` })); beatRing.visible = false; beatRing.renderOrder = 8;
const zoo = makeZoo(scene), table = makeTable(scene, FS), sorter = makeSort(scene, FS);

/* ---------- 比赛逻辑 ---------- */
let mode = 'load', G = null, wear = null, halo, me, ghostBall, rivalBalls = [], fov = 80, sideK = 0, heat = 0, slowK = 0, dim = 0;

const look = () => wear ?? save.skin, dressMe = crack => { halo.set(crack); me.wear(look(), tintFor(look())); }; // 本局临时换的样子优先
const pickQuestions = (kind, n, have = []) => { // 给某种玩法抽 n 题。have：这一局已经抽过的，不再抽
  const pool = BANK.filter(q => fits(q, kind) && (save.sub === 'mix' || q.sub === save.sub) && !have.some(h => h.id === q.id)), d = today(), now = save.games;
  const due = kind === 'hole' || have.some(q => q.old && kindOf(q) === kind) ? [] : shuffle(pool.filter(q => save.wrong[q.id]?.due <= d)).slice(0, kind === 'air' ? 1 : 2);
  // 没见过的先出；刚见过的先歇几局；其余按权重随机：越久没见越容易来，连着答对的少来，上次答错的多来
  const gap = clamp(pool.length / 10 | 0, 1, 9), luck = {}, ago = q => now - (save.seen[q.id] || 0), rank = q => !save.seen[q.id] ? 0 : ago(q) > gap ? 1 : 2 + gap - ago(q);
  const weight = q => (ago(q) / gap) ** 2 * (save.wrong[q.id] ? 3 : 1 / (1 + (save.right[q.id] || 0)));
  pool.forEach(q => luck[q.id] = save.seen[q.id] ? Math.random() ** (1 / weight(q)) : 0);
  const rest = shuffle(pool.filter(q => !due.includes(q))), take = [], used = {}, left = {};
  rest.forEach(q => { if (!rank(q)) left[q.sub] = (left[q.sub] || 0) + 1; }); [...have, ...due].forEach(q => used[q.sub] = (used[q.sub] || 0) + 1);
  while (due.length + take.length < n && rest.length) { // 同一档里各科轮着来，剩得多的科目先出
    const cost = q => rank(q) * 1e4 + (used[q.sub] || 0) * 100 - (left[q.sub] || 0) - luck[q.id], q = rest.reduce((a, b) => cost(b) < cost(a) ? b : a);
    rest.splice(rest.indexOf(q), 1); take.push(q); used[q.sub] = (used[q.sub] || 0) + 1; if (!rank(q)) left[q.sub]--;
  }
  return shuffle([...due, ...take]).map(q => ({ ...q, old: due.includes(q) }));
};
const nextQ = kind => { const st = G.stock[kind]; if (!st.length) { const a = pickQuestions(kind, 2, G.had); st.push(...a.length ? a : pickQuestions(kind, 2)); G.had.push(...st); } return st.shift(); };
const dress = q => { const r = rng(G.seed, q.id); return { ...q, ...(q.items ? { items: mix(q.items, r) } : q.cards ? { cards: mix(q.cards, r) } : { opts: mix(q.opts, r) }) }; }; // 选项怎么排，由这一局的种子和题号决定
const inSub = (q, sub) => sub === 'mix' || q.sub === sub;
const sameStock = D => { // 照战书备题：对方答过的先出，不够再按种子往下抽，两边抽到的一样
  const was = D.log.map(([id], i) => { const q = BANK.find(x => x.id === id); return q && { q, kind: i === D.hole ? 'hole' : kindOf(q) }; }).filter(Boolean), out = {};
  for (const k of ['slow', 'chain', 'sort', 'air', 'hole']) out[k] = [...was.filter(w => w.kind === k).map(w => w.q), ...mix(BANK.filter(q => inSub(q, KEYS[D.sub]) && fits(q, k) && !was.some(w => w.q === q)), rng(D.seed, 'stock', k)).slice(0, 10)]; return out;
};
const doorSet = (q, n) => { const R1 = rng(G.seed, 'doors', q.id); n = Math.min(n, q.items.length); // 从一组选项里挑几个做门：至少一个该撞、一个该躲，站哪条道全随机
  const yes = q.items.filter(o => o.ok), no = q.items.filter(o => !o.ok), k = clamp(1 + R1() * (n - 1) | 0, Math.max(1, n - no.length), Math.min(yes.length, n - 1)); let was = 1;
  return mix([...yes.slice(0, k), ...no.slice(0, n - k)], R1).map(o => ({ ...o, lane: was = R1() < .5 ? was : (was + 1 + (R1() * 2 | 0)) % 3, t0: 0 }));
};

const newRacer = o => ({ leg: 0, phase: 'run', s: 0, v: V0, base: V0, lane: 1, x: 0, sel: null, t: 0, tube: 0, dur: 0, skip: 0, combo: 0, ok: true, vx: 0, burst: 0, bk: 0, brake: 0, hit: 0, bump: 0, done: 0, beats: [], rings: [], outB: 0, slipT: 0, jump: 0, flip: 0, beats: [], ...o }); // s 从起跑线量到终点，中间不归零
const plan = r => { r.want = r.rand() * 3 | 0; r.ok = r.rand() < r.skill; r.at = r.think * (.75 + r.rand() * .6); r.t = 0; }; // 对手各答各的题：想好了换道，过一会儿见分晓
const top = r => VMAX + Math.min(r.combo, HOT) * GAIN_TOP; // 这个选手眼下的最高速度
const progress = r => r.done ? 1e6 - r.done : r.s;

const night = () => { const h = new Date().getHours(); return h >= 23 || h < 5; }, NIGHT = { sky: ['#a99be6', '#d3c0f4', '#ffe3f0'], fog: '#e3d3f6', density: .0044 }; // 深夜打开，天色会变
const COUNT = slow => slow ? BEAT / .7 : BEAT * 2; // 倒数一下隔多久
const startRace = () => {
  wakeAudio(); const D = rival; let seed = D ? D.seed : 0; if (!D) for (let i = 0; i < 99; i++) { seed = Math.random() * 2 ** 32 >>> 0; if (!setlist(seed).some(n => save.songs?.includes(n))) break; } save.songs = setlist(seed); persist(); /* 和上一局不放同样的曲子 */ const slow = D ? D.slow : save.slow;
  save.games++; let stock = {}, had = [], best = save.best[bestKey()]; if (D) { stock = sameStock(D); had = Object.values(stock).flat(); } else for (const [k, n] of [['hole', 1], ['slow', 6], ['chain', 3], ['sort', 3], ['air', 4]]) had.push(...stock[k] = pickQuestions(k, n, had));
  G = { duel: D, seed, sub: subNow(), stock: Object.fromEntries(Object.entries(stock).map(([k, a]) => [k, [...a]])), had, kind: '', q: null, next: null, askS: 1e9, doors: null, di: 0, warp: 1, slowT: 0, real: 0, time: 0, rec: [], count: 3 * COUNT(slow), log: [], k: slow ? .7 : 1, p: newRacer({}), ai: RIVALS.map((r, i) => newRacer({ ...r, rand: rng(seed, 'rival', i) })), ghost: D ? ghostPath(D) : best?.path || null, rank: 1, slip: false, longs: seed & 1, sort: null, tb: null, holed: false, spots: [], spot: undefined, steer: null, steered: false, mt: 0, beatN: 0, bt: BEAT / (slow ? .7 : 1), nextB: 2, runB: 0, lockB: null, lockS: 0, rate: 1, tune: 0, toastB: 0, hold: 4, since: 0, slows: 0, every: 2, chorus: null, last: false, planB: -1, fast: null, fastB: FAST0, fastN: 0, songs: setlist(seed), flow: 0, glow: 0, aimed: false, aimB: 0, soft: false, lat: 0, path: [],  gap: 0, lead: 0, leadAt: 0 };
  G.ai.forEach((r, i) => { plan(r); r.lane = i % 3; r.x = LANE[r.lane]; r.s = 4 + i * 3.2; });
  ['home', 'over', 'pause'].forEach(i => $(i).hidden = true); $('hud').hidden = false; $('hud').classList.remove('last'); $('score').textContent = '0'; $('feed').className = ''; dressGhost(D); dressRivals(D); $('dots').innerHTML = rivalBalls.map(b => `<i style="--c0:${b.color}"></i>`).join('') + (D ? `<i class="foe" style="--c0:${ghostBall.color}"></i>` : '') + `<i class="me" style="--c0:${TINTS[tintFor(save.skin)][1]}"></i>`; $('pal').hidden = true; $('pal').style.setProperty('--c0', ghostBall.color);
  Object.assign(G, { score: 0, shownScore: 0, think: 0, askAt: 0, gold: false, goldWait: 0, over: [0, 0, 0, 0], maxCombo: 0, energy: 0, catDone: false, foul: false, shot: 0, combo: 0, stars: [], tap: '', early: false, perfect: false, betWins: 0, zoo: shuffle(ZOO.map(z => z[0])), zooS: 330 + Math.random() * 120, gateS: 1e9, up: false, hue: 0, arch: 0 }); zoo.hide(); wear = null; boost = punch = heat = 0;
  layTrack(makeTrack(makePlan(calm, seed), calm, seed)); gateHit = null; G.spots = findSpots(); sorter.clear(); tableK = tableCam = 0; table.at = undefined; table.setup(seed % 4, ['', '', ''], 0); finishG.visible = true; at(0, FIN, 0, finishG.position); tr.quat(FIN, finishG.quaternion); paintSky(skyOf(G.sub)); me.hist.length = 0; dressMe(false); rivalBalls.forEach(b => { b.hist.length = 0; });
  music.reset(-G.count, G.bt, G.songs); mode = 'race'; $('answers').className = 'away'; $('card').className = 'away'; $('toast').className = $('judge').className = '';
};

/* 一题了结之后去哪：前面够长就上连环门或左右分拣，快到圆台就跳上去，快到长断崖就冲过去在空中答，其余进慢镜头。慢镜头不连着来 */
const doorSpots = (s, n, v) => Array.from({ length: n }, (_, i) => s = clearSpot(s + (i ? DOOR : DOOR1) * v, ['gap', 'loop', 'leap'])); // 几道门各立在哪
const beatNow = () => G.mt / G.bt;
const nextUp = fresh => { // 下一题出什么、在哪出。G.hold 拍之前不出题；挨着上一题的断崖就直接飞过去，不出题
  const p = G.p, v = (V0 + Math.min(p.combo, HOT) * GAIN_BASE + 4) * G.k, beat = G.bt * top(p) * G.k * 1.1, go = p.s + Math.max(0, G.hold - beatNow()) * beat; // beat：冲刺时一拍大约跑多少米；go：到那一拍时在哪
  if (!G.holed && (fresh || G.spot === undefined || p.s > G.spot - HOP + 3 || G.spot - p.s > 360)) { const k = G.spots.find(k => k - HOP >= go && k - HOP > p.s + 40); if (k !== G.spot) { G.spot = k; if (k !== undefined) seatTable(k); } } // 圆台快到了就不再挪
  const stops = [...tr.leaps.filter(g => p.s < g[0] + 8).map(g => ({ a: g[0], b: g[1], k: 'air' })), ...G.holed || G.spot === undefined ? [] : [{ a: G.spot - HOP, b: G.spot, k: 'hole' }], { a: FIN, b: FIN, k: null }].sort((x, y) => x.a - y.a); let from = go;
  for (const st of stops) { // 从近到远看每一段空路：摆得下就在这段里出题，摆不下就等到断崖或圆台
    const end = st.a - (st.k === 'air' ? 30 : (REST - 1) * beat), k = !G.kind ? opening(st.a - 12, v) : fitIn(from, end, v, beat); if (k) return k; if (!st.k) return [null, 1e9]; if (go <= st.a + 8) return [st.k, st.k === 'air' ? st.a + 3 : st.a]; from = Math.max(go, st.b + 30);
  }
};
const opening = (end, v) => { // 第一题不进慢镜头：先冲一段，接三道门，摆不下就两道；有时一路冲进第一处断崖
  const from = G.openS ??= G.p.s + OPEN, n = [3, 2].find(n => doorSpots(from, n, v).at(-1) < end); if (!n || !(G.k < 1 || rng(G.seed, 'open')() >= OPEN_AIR)) return; G.longs = 1; G.first = n; return ['chain', from];
};
const fitIn = (from, end, v, beat) => { // 从 from 到 end 摆得下什么：长的两种轮着来，和慢镜头各占一半左右；慢镜头要绕开翻滚圈，绕太远就还是出长的
  let s = from; for (let f; (f = tr.feats.find(f => ['gap', 'loop', 'cork', 'leap'].includes(f.k) && f.a - 4 < s + ROOM + 16 && f.b > s));) s = f.b + 1; const slow = s + ROOM + 10 < end, long = G.kind === 'chain' || G.kind === 'sort';
  if (!long || !slow || s - from > 3 * beat || G.longs <= G.slows) { const need = { chain: (DOOR1 + 3 * DOOR) * v * 1.15, sort: 24 * BEAT * EASE.sort * v * 1.25 }, two = G.longs % 2 ? ['chain', 'sort'] : ['sort', 'chain'], flip = tr.feats.find(f => ['loop', 'cork'].includes(f.k) && f.a < from + 110 && f.b > from - 4), at0 = { chain: from, sort: flip ? flip.b + 5 : from }, k = two.find(k => k !== G.kind && at0[k] + need[k] < end && !(slow && long && at0[k] > s)); if (k) return [k, at0[k]]; } // 分拣等翻完圈再开始
  if (slow) return ['slow', s];
};
const route = fresh => { // 一边冲一边重新估：快了就往前挪，保证冲够拍数
  if (G.last) return; const [kind, s] = nextUp(fresh); G.next = kind; G.askS = s; if (!kind) { G.last = true; $('hud').classList.add('last'); shout('最后冲刺'); }
};
const rest = from => { // 一题了结，从第 from 拍起留多久不出题。每三题一段副歌，从小节头开始
  if (++G.since >= G.every) { const a = Math.ceil(from / 4) * 4; G.since = 0; G.every = 3; G.chorus = [a, a + CHORUS]; G.fastB = Math.min(Math.max(a + 4, G.fast ? G.fast[0] + 4 : 0), G.fastB); return a + CHORUS; } return Math.ceil(from) + REST - 2;
};
const inChorus = b => !!G.chorus && b >= G.chorus[0] && b < G.chorus[1];
const findSpots = () => { // 圆台能悬在哪：路要直，附近没有断崖、翻滚圈和彩虹拱，头顶也没有别的路
  const out = [], way = []; for (let k = 0; k <= tr.end; k += 10) way.push(at(0, k, 0, V())); const busy = ['gap', 'leap', 'loop', 'cork', 'dive', 'helix', 'hairpin'];
  for (let k = FIN * .3; k < FIN * .82; k += 6) { if (tr.feats.some(f => busy.includes(f.k) && k > f.a - 30 && k < f.b + 26) || tr.arches.some(a => a > k - 46 && a < k + 22)) continue; const o = at(0, k, 0, pw); tr.quat(k, qt); if (pv.set(0, 1, 0).applyQuaternion(qt).y < .93) continue; if (way.every((a, i) => Math.abs(i * 10 - k) < 45 || a.y < o.y || a.y > o.y + 90 || (a.x - o.x) ** 2 + (a.z - o.z) ** 2 > 38 ** 2)) out.push(Math.round(k)); }
  return out;
};
const ghostPath = D => { const a = [0], P = [0, ...D.path]; for (let i = 1; i < P.length; i++) a.push((P[i - 1] + P[i]) / 2, P[i]); while (a.length * .5 < D.time) a.push(FIN); return a; }; // 每秒一格换成每半秒一格
const foeTime = (D, s) => { const P = D.at ||= [0, ...D.path.filter(x => x < FIN)]; let i = D.i || 0; if (P[i] > s) i = 0; while (i < P.length - 1 && P[i + 1] <= s) i++; D.i = i; const last = i === P.length - 1, a = P[i], b = last ? FIN : P[i + 1], t1 = last ? D.time : i + 1; return i + (t1 - i) * clamp((s - a) / (b - a || 1), 0, 1); }; // 对方跑到同一个地方时是第几秒
const friendTint = D => { const l = LOOKS[D.skin] || LOOKS[0]; return !l.fixed && TINTS[D.tint] ? D.tint : l.tint; };
const dressGhost = D => { const l = D ? LOOKS[D.skin] || LOOKS[0] : lookAt(save.skin); ghostBall.wear(l.key, D ? friendTint(D) : tintFor(l.key)); ghostBall.fade(D ? .86 : .4); };
const dressRivals = D => { // 四个对手各有各的样子；和玩家、朋友撞了造型或颜色，就换一个没人用的
  const L = new Set([save.skin]), C = new Set([tintFor(save.skin)]); if (D) { L.add(ghostBall.model.key); C.add(ghostBall.model.tint); }
  const pick = (want, spare, used) => { const v = used.has(want) ? spare.find(x => !used.has(x)) : want; used.add(v); return v; };
  const keep = RIVALS.map(r => [L.has(r.look), C.has(r.tint)]); RIVALS.forEach((r, i) => { if (!keep[i][0]) L.add(r.look); if (!keep[i][1]) C.add(r.tint); }); RIVALS.forEach((r, i) => rivalBalls[i].wear(keep[i][0] ? pick(r.look, ['candy', '', 'mint', 'night', 'onyx'], L) : r.look, keep[i][1] ? pick(r.tint, [1, 0, 7, 6], C) : r.tint));
};
const showQuestion = () => { // 球一直在跑，上一题刚了结，先痛快冲一段，再出下一题
  const p = G.p; p.phase = 'run'; p.sel = null; p.bet = false; p.cut = -1; G.doors = null; $('judge').className = ''; if (!G.toastB) $('toast').className = '';
  route(true); if (G.next && G.askS <= p.s) return ask(G.next);
  if (G.nextB < G.mt / G.bt) G.nextB = Math.round(G.mt / G.bt) + 1; G.stars = G.stars.filter(t => t.got || t.miss || t.b < G.nextB); p.free = true; p.base = top(p); $('card').className = $('answers').className = 'away';
};
const hideToast = () => { if (G.toastB) { G.toastB = 0; $('toast').className = ''; } }; // 分拣答错，边跑边看正确答案
const ask = kind => {
  bub.off(); down = null; hideToast(); const p = G.p, bs = $('answers').children, q = G.q = dress(nextQ(kind)); G.kind = kind; p.free = false; G.leapS = p.s; p.phase = 'run'; p.sel = null; p.bet = false; p.cut = -1; p.base = V0 + Math.min(p.combo, HOT) * GAIN_BASE; G.askAt = G.real; G.slowT = 0; G.sure = G.aimed = G.soft = false; G.aimB = 0; G.readT = !q.opts ? 0 : (READ0 + READ1 * (q.q.length + q.opts.reduce((n, o) => n + o.t.length, 0))) / G.k;
  G.gold = p.leg > 0 && (++G.goldWait >= GOLD_WAIT || rng(G.seed, 'gold', p.leg)() < GOLD_ODDS); if (G.gold) { G.goldWait = 0; sfx.gold(); fx.burst(me.g.position, 40, { power: 12, vz: -30, kind: 3, gold: true, size: 1.1 }); }
  $('qsub').textContent = (G.gold ? '金题双倍，' : '') + `${{ slow: '慢镜头', air: '选落点', chain: '连环门', sort: '左右分拣', hole: '弹珠进洞' }[kind]}　${SUBJECTS[q.sub].name}${q.year ? ' ' + q.year : ''}` + (q.old ? '，上次错过' : ''); $('qtext').textContent = q.q; $('qtext').className = q.q.length > 18 ? 'long' : '';
  $('card').className = 'away'; $('answers').className = 'away'; void $('card').offsetWidth; $('card').className = `${kind} ${G.gold ? 'gold' : q.old ? 'old' : ''}`; $('answers').className = 'live ' + kind; { const e = $('qtext'); if (e.offsetHeight > parseFloat(getComputedStyle(e).fontSize) * 2.7) e.classList.add('flow'); } // 最多两行，别顶到球
  paintSky(night() ? NIGHT : SUBJECTS[q.sub]); if (q.old) halo.set(true);
  G.sort = null; G.gateS = 1e9; if (kind === 'chain' || kind === 'sort') G.longs++; else if (kind === 'slow') G.slows++;
  if (kind === 'sort') startSort(q); else if (kind === 'hole') hopOn(q); else if (kind === 'chain') {
    G.doors = doorSet(q, !G.log.length ? G.first || 3 : G.combo >= 4 ? 5 : 4); G.di = 0; const spots = doorSpots(p.s, G.doors.length, (p.base + 4) * G.k); G.doors.forEach((d, i) => { d.s = spots[i]; }); raiseDoors(); plates(); G.gateS = G.doors[0].s; shout('连环门');
  } else {
    G.gateS = kind === 'air' ? tr.leaps.find(g => p.s < g[1])[1] + 9 : p.s + 58 + p.base * WARP * G.readT; raiseGate(q.opts, kind === 'air');
    q.opts.forEach((o, i) => { bs[i].firstElementChild.textContent = o.t; bs[i].firstElementChild.className = o.t.length === 5 ? 'five' : ''; bs[i].className = ''; bs[i].removeAttribute('aria-label'); bs[i].style.setProperty('--b', 0); });
    if (kind === 'air') { shout('起飞'); sfx.jump(); } else { sfx.slow(); }
  }
  meter();
};
/* ---------- 左右分拣 ---------- */
const startSort = q => {
  const p = G.p, [a, b] = [0, 1].map(t => q.cards.filter(c => c.to === t)), r = rng(G.seed, 'sort', q.id), n = Math.min(SLOWS + 5, q.cards.length), beats = RUSH[r() * RUSH.length | 0].slice(0, n - SLOWS); let to; // 三张慢的，五张连甩
  for (let i = 0; i < 60; i++) { to = []; for (let k = 0; k < n; k++) to.push(k > SLOWS && beats[k - SLOWS] - beats[k - SLOWS - 1] < 1 ? 1 - to[k - 1] : r() < .5 ? 0 : 1); const m = to.filter(t => !t).length; if (m > 2 && m <= a.length && n - m > 2 && n - m <= b.length) break; to = null; } // 只隔半拍的两张一定一左一右，手才甩得过来
  to ||= Array.from({ length: n }, (_, i) => i % 2); const pile = [mix(a, r), mix(b, r)], cards = to.map(t => pile[t].pop() || pile[1 - t].pop());
  const beat = BEAT / G.k, b0 = Math.floor(G.mt / beat), R = Math.ceil((b0 + 5) / 4) * 4 + SLOWS * 4 - b0, at = cards.map((_, i) => (i < SLOWS ? R - (SLOWS - i) * 4 : R + beats[i - SLOWS]) * beat); // 连甩从小节头开始
  G.sort = { cards, gas: 0, i: 0, beat, t: G.mt % beat, endB: 0, at, gap: at.map((x, i) => x - (at[i - 1] ?? 0)), end: 0, marks: [], hits: [], pull: 0, id: null, touched: false, lost: -9 }; p.lane = 1; sorter.start(cards.map(c => c.t), q.sides, cards.map(c => c.to), SLOWS); G.fastB = Math.max(G.fastB, b0 + R + 16);
  $('run').innerHTML = '<i></i>'.repeat(n); marks(); sfx.slow();
};
const marks = () => { const z = G.sort; [...$('run').children].forEach((e, i) => { e.className = i < z.marks.length ? z.marks[i] ? z.hits[i] === 2 ? 'ok top' : 'ok' : 'no' : i === z.i ? 'now' : ''; }); };
const drag = k => { const z = G.sort; z.pull = k; z.touched ||= k !== 0; };
const sorting = () => mode === 'race' && G?.sort && G.kind === 'sort' && G.p.phase === 'run' && !G.p.free && !G.sort.end && G.count <= 0 ? G.sort : null;
const cueAt = b => { // 第 b 拍要不要空一下（rest）、滚起来（roll）：连甩和十六分星星串都用
  const z = G.kind === 'sort' && !G.p.free && G.p.phase === 'run' && G.sort && !G.sort.end ? G.sort : null, list = z ? [[Math.round((G.mt + z.at[SLOWS] - z.t) / G.bt), 4]] : G.fast ? [G.fast] : []; for (const [from, n] of list) { if (b === from - 1) return 'rest'; if (b >= from && b < from + n) return 'roll'; }
};
const near = off => clamp(1 - (off - .05) / .5, 0, 1) ** 1.3; // 离落点差 off 秒，换来多少冲劲：正中是 1，越偏越少，差半秒多就没有
const sendSide = side => { // 把眼前这张字牌甩进左边或右边的光环。越贴着落点甩，评价越高，冲得也越猛
  const p = G.p, z = sorting(); if (!z) return; const fast = z.i >= SLOWS; if (fast && z.cards[z.i].to !== side) { if (z.t - z.lost < .16 || z.at[z.i] - z.t > .16) return; if (z.t > z.at[z.i] + .03 && z.cards[z.i + 1]?.to === side) { lose(z); if (!sorting()) return; } } // 连甩时慢了半步，算在该算的那张上，不连累下一张；手指回位带出来的反向小动作不理会
  const i = z.i, c = z.cards[i], ok = c.to === side, off = Math.abs(z.at[i] - z.t) * (fast ? 1.6 : 1), hit = off < ON ? 2 : off < NEAR ? 1 : 0; z.marks.push(ok); z.hits.push(ok ? hit : -1); sorter.send(i, side, ok, ok ? .5 + hit * .25 : 0); p.vx += side ? 44 : -44;
  z.touched = true; buzz(ok ? hit === 2 ? [12, 20, 22] : 14 : [30, 40, 30]);
  if (ok) { const n = z.marks.filter(Boolean).length; if (fast) { const t = Math.max(G.mt, G.mt + z.at[i] - z.t); music.star(t, pitchAt(G.songs, t / G.bt) + (hit ? 12 : 0) * (i % 2), hit > 0); } else sfx.swish(n - 1); if (hit === 2) sfx.snare(); const q = near(off); z.gas = Math.max(z.gas, q); if (q > 0) { p.burst = Math.max(p.burst, q * .8); punch = Math.max(punch, q * .6); } if (hit === 2) kick(.6, fast ? 1 : 2); score(20 + n * 10 + hit * 20); grade(hit, side); if (hit === 2) gain(1); } else { z.gas = 0; sfx.thud(); grade(-1, side); } nextCard(ok);
};
const grade = (hit, side) => { const e = $('beat'); e.style.left = `${side === undefined ? 50 : side ? 82 : 18}%`; e.style.top = `calc(${(1 - sorter.low) * 50}% + 150px)`; e.textContent = hit < 0 ? side === undefined ? '漏了' : '错了' : ['好', '漂亮', '完美'][hit]; e.className = ''; void e.offsetWidth; e.className = hit < 0 ? 'miss' : hit === 2 ? 'perf' : 'good'; }; // 评价从甩进去的那一边冒出来
const lose = z => { z.marks.push(false); z.hits.push(-1); z.gas = 0; z.lost = z.t; sorter.miss(z.i); grade(-1); if (z.i < SLOWS) { sfx.thud(); buzz(40); } nextCard(false); };
const nextCard = ok => {
  const z = G.sort; z.i++; if (z.marks.slice(0, SLOWS).filter(m => !m).length >= OOPS) { z.end = .7; z.ok = false; } else if (z.i >= z.cards.length) { z.end = .35; z.ok = true; if (z.marks.slice(SLOWS).every(Boolean)) kick(1, 3); }
  else { const bar = z.beat * 4, far = z.at[z.i] - z.t - z.gap[z.i], cut = z.i > SLOWS ? 0 : Math.floor(far / bar + .02) * bar; if (cut > 0) for (let i = z.i; i < z.at.length; i++) z.at[i] -= cut; } // 手快的人，后面整小节往前挪，不用干等
  if (z.end) { sorter.stop(); z.id = null; z.endB = Math.ceil((G.mt + z.end * .7) / G.bt); } drag(0); marks();
};
const stepSort = dt => {
  const z = G.sort, p = G.p; if (!z || p.phase !== 'run') return; if (z.end) { if (G.mt / G.bt >= z.endB) { z.end = 0; settle(z.ok); } return; }
  z.t += dt; z.gas *= Math.exp(-.8 * dt); // 冲一下，慢慢回落，下一张再冲
  if (z.t > z.at[z.i] + Math.min(LATE, (z.gap[z.i + 1] ?? 9) * .55)) lose(z);
};
/* 滑动：按在哪都行，字牌跟着手指走。划够了当场甩出去，手不用抬，接着划下一张 */
const slide = {
  down(e) { const z = sorting(); if (!z || z.id !== null) return !!z; Object.assign(z, { id: e.pointerId, x0: e.clientX, x: e.clientX, at0: e.timeStamp, tm: e.timeStamp, v: 0, sent: false, dir: 0 }); return true; },
  move(e) {
    const z = sorting(); if (!z || z.id !== e.pointerId) return; const dx = e.clientX - z.x, ms = Math.max(1, e.timeStamp - z.tm), v = dx / ms; z.v += (v - z.v) * Math.min(1, ms / 24); z.x = e.clientX; z.tm = e.timeStamp;
    if (z.dir) { if (Math.sign(dx) === z.dir && Math.abs(z.v) > .22) return void (z.x0 = z.x); if (dx && Math.sign(dx) !== z.dir || Math.abs(z.v) <= .22) { z.dir = 0; z.x0 = z.x - dx; } } // 甩完还在往同一边滑，不算下一张
    const d = z.x - z.x0, far = Math.abs(d); if (far > SWIPE || far > SWIPE * .45 && Math.abs(z.v) > .55 && Math.sign(z.v) === Math.sign(d)) { z.sent = true; z.dir = Math.sign(d); z.x0 = z.x; return sendSide(d > 0 ? 1 : 0); } drag(clamp(d / SWIPE, -1, 1) * .62);
  },
  up(e) { const z = G?.sort; if (!z || z.id !== e.pointerId) return; z.id = null; if (!sorting()) return; const c = canvas.getBoundingClientRect(), k = (e.clientX - c.left) / c.width; if (!z.sent && Math.abs(z.x - z.x0) < 9 && e.timeStamp - z.at0 < 260 && Math.abs(k - .5) > .16) return sendSide(k > .5 ? 1 : 0); drag(0); }, // 点左边或右边也行
  off() { const z = G?.sort; if (z) { z.id = null; if (sorting()) drag(0); } },
};
const onSort = (pos, side, how) => { if (how === 'no') return fx.burst(pos, 12, { power: 7, vz: -20, kind: 2, size: .8 }); fx.burst(pos, how === 'in' ? 30 : 10, { power: 9, vz: -18, kind: 1, gold: how === 'in', size: 1 }); };

/* ---------- 弹珠进洞：时间暂停，跳上圆台，进洞后掉回正下方的路上 ---------- */
let tableK = 0, tableCam = 0; const rollQ = new T.Quaternion(), pull0 = V(), holeAt = V(), roadAt = V();
const toBeat = min => Math.ceil((G.mt + min) / G.bt) * G.bt - G.mt; // 至少过 min 秒，再等到下一拍
const hopOn = q => {
  const p = G.p; G.holed = true; G.stars = []; if (table.at === undefined) seatTable(p.s + HOP); table.setup(G.seed % 4, q.opts.map(o => o.t), G.mt); G.tb = { phase: 'hop', t: 0, dur: toBeat(.8), shots: 0, touched: false, from: me.g.position.clone(), drag: null, tick: 0 }; tableK = Math.max(tableK, .6);
  p.sel = null; fx.coins(0); sfx.slow(); sfx.jump(); kick(.5, 2); buzz(20); shout('弹珠进洞'); $('answers').className = 'away hole'; $('card').classList.add('wait'); // 镜头到位了题目再出来
};
const seatTable = s => { table.at = s; at(0, s, 0, table.g.position).y += HIGH; table.g.rotation.set(0, tr.flat(s), 0); table.g.updateMatrixWorld(true); };
const potted = i => { // 进洞了。人马上算在洞口正下方，趁圆台挡着，先把下面的对手让开
  const p = G.p, b = G.tb, h = table.holes[i]; b.phase = 'sink'; b.t = 0; b.dur = toBeat(.75); b.i = i; sfx.sink(); buzz([20, 30, 40]); table.world(h.x, RB, h.z, holeAt); fx.ring(holeAt, 6, .5); fx.burst(holeAt, 40, { power: 9, kind: 1, gold: true, size: 1.1, g: 8 });
  p.lane = i; p.x = LANE[i]; p.vx = 0; p.s = table.at - h.z; p.v = top(p) * .85; collide(); at(p.x, p.s, RB, roadAt);
};
const stepTable = dt => {
  const b = G.tb; b.t += dt; if (b.phase === 'hop') { if (b.t >= b.dur) { b.phase = 'aim'; b.t = 0; sfx.clack(12); table.world(0, 0, table.ball.z, tmp); fx.ring(tmp, 4, .4); buzz(15); } return; }
  if (b.phase === 'sink') { if (b.t >= b.dur) touchDown(); return; }
  const e = table.step(dt); if (e?.k === 'in') return potted(e.i);
  if (e) { table.world(table.ball.x, .6, table.ball.z, tmp); if (e.k === 'post') { sfx.post(); fx.burst(tmp, 18, { power: 8, kind: 1, gold: true, size: .8 }); buzz(18); punch = Math.max(punch, .18); } else if (e.v > 2) { sfx.clack(e.v); fx.burst(tmp, 4 + e.v / 3 | 0, { power: 4 + e.v * .15, kind: 1, size: .7 }); buzz(Math.min(22, 6 + e.v / 2)); punch = Math.max(punch, e.v * .005); } }
  const v = table.speed(); if (b.phase === 'aim' && v > 1.5) { b.phase = 'roll'; b.drag = null; table.drop(); } else if (b.phase === 'roll' && v < .5) { b.phase = 'aim'; table.ball.vx = table.ball.vz = 0; }
};
const fling = () => { const b = G.tb, k = table.shoot(); if (!b || !k) return; b.phase = 'roll'; b.shots++; b.touched = true; sfx.fling(k); buzz(12 + k * 25); punch = Math.max(punch, k * .35); table.world(table.ball.x, .4, table.ball.z, tmp); fx.ring(tmp, 3 + k * 3, .4); fx.burst(tmp, 10 + k * 20 | 0, { power: 6 + k * 6, kind: 1, size: .8 }); };
const touchDown = () => { const p = G.p, b = G.tb, ok = !!G.q.opts[b.i].ok; G.tb = null; G.warp = 1; G.shots = b.shots; p.burst = ok ? BET_BURST : 0; sfx.land(); buzz(35); kick(.95, 3); fx.burst(at(p.x, p.s, .4, tmp), 46, { power: 15, vz: -p.v * .7, kind: 2, size: 1.1, g: 12 }); settle(ok); if (ok) { fx.coins(b.shots === 1 ? 3 : 1.6); gain(FULL); } };
const ray = new T.Raycaster(), flatP = new T.Plane(), onTable = (e, out) => { // 屏幕上的一点，落在台面的哪里
  const c = canvas.getBoundingClientRect(); ray.setFromCamera(pv.set((e.clientX - c.left) / c.width * 2 - 1, 1 - (e.clientY - c.top) / c.height * 2, 0), cam); flatP.setFromNormalAndCoplanarPoint(UP, table.g.position); if (!ray.ray.intersectPlane(flatP, out)) return null; return out.sub(table.g.position).applyAxisAngle(UP, -table.g.rotation.y);
};
const seat = out => { // 圆台这一段，球在哪
  const b = G.tb; if (b.phase === 'hop') { const k = Math.min(1, b.t / b.dur); table.world(table.ball.x, RB, table.ball.z, out); out.lerpVectors(b.from, out, ease(k) * .5 + k * .5); out.y += Math.sin(k * Math.PI) * 7; }
  else if (b.phase === 'sink') { const k = Math.min(1, b.t / b.dur), e = ease((k - .5) * 2); out.lerpVectors(holeAt, roadAt, e); out.y = holeAt.y + (roadAt.y - holeAt.y) * k * k; } else table.world(table.ball.x, RB, table.ball.z, out); return out;
};
const plates = () => { // 连环门的踏板：门在哪条道，哪块踏板就写着门上的字，其余两块画着往外让的箭头
  const d = G.doors[G.di]; [...$('answers').children].forEach((b, i) => { const e = b.firstElementChild, on = i === d.lane; e.textContent = on ? d.t : ''; on ? b.removeAttribute('aria-label') : b.setAttribute('aria-label', '躲开'); e.className = !on ? '' : d.t.length > 6 ? 'small' : d.t.length === 5 ? 'five' : ''; b.className = (on ? 'door' : i < d.lane ? 'dodge toL' : 'dodge toR') + (i === G.p.lane ? ' here' : ''); });
};
const passDoor = () => { // 到了一道门：该撞的撞上、该躲的躲开，就接着下一道
  const p = G.p, d = G.doors[G.di]; d.hit = Math.abs(p.x - LANE[d.lane]) < 2.3; d.good = d.hit === d.ok; if (!d.good) return settle(false, d);
  sfx.door(G.di, d.hit); buzz(d.hit ? 22 : 10); G.di++; if (d.hit) { p.burst = Math.max(p.burst, .3); kick(.5, 2); fx.burst(me.g.position, 34, { power: 13, vz: -22, kind: 1, gold: true, size: 1.1 }); } else fx.burst(at(LANE[d.lane], d.s, 2.2, tmp), 18, { power: 8, vz: -10, kind: 2, size: .8 });
  if (G.di === G.doors.length) return settle(true); score(30 * G.di, d.hit ? '撞对' : '躲开'); G.gateS = G.doors[G.di].s; G.sure = G.soft = false; G.aimB = 0; plates();
};
const mark = (cls, i) => [...$('answers').children].forEach((b, k) => { if (k === G.p.cut) return; if (cls === 'here') return b.classList.toggle('here', k === i); b.className = k === i ? cls : ''; b.style.setProperty('--b', 0); });
const picked = () => G.p.sel ?? (G.aimed ? G.p.lane : -1);
const choose = (i, soft) => { // 按踏板：选定，当场弹射。soft 是左右滑：球先过去，停住一会儿才慢慢提速
  if (mode !== 'race' || !G || G.count > 0 || G.tb) return; const p = G.p; const run = sprinting(); if (p.phase !== 'run' && !run || p.done || p.cut === i && !run) return; if (!run && G.kind === 'sort') return i === 1 ? undefined : sendSide(i ? 1 : 0);
  if (run) { if (p.lane === i) return; p.lane = i; sfx.pick(); return buzz(8); } // 没题的时候也能换道吃星星
  const chain = G.kind === 'chain', moved = p.lane !== i; p.lane = i; if (soft && G.real - G.askAt < FRESH) { if (moved) { sfx.pick(); buzz(6); } return G.aimed || chain ? mark('here', i) : undefined; }
  if (chain) { if (moved) { sfx.pick(); buzz(8); } mark('here', i); if (soft) waitAim(); else G.sure = true; return; }
  if (soft) { if (moved) { sfx.pick(); buzz(8); p.bet = false; } if (p.sel === null) { G.aimed = true; mark('here', i); waitAim(); } else if (moved) { p.sel = i; mark('sel', i); } return; }
  if (p.sel === i && !G.soft) return; const first = p.sel === null || G.soft; if (p.sel === null) G.think = G.real - G.askAt; G.soft = false; G.aimB = 0;
  if (!first) { p.brake = .25; sfx.pick(); } else if (G.kind === 'slow') { sfx.snap(); kick(.8, 3); p.v = Math.max(p.v, top(p) * .92); p.burst = Math.max(p.burst, .5); } else { sfx.pick(); kick(.4, 1); } // 选定的一瞬从慢镜头里弹射出去
  p.sel = i; p.bet = false; p.pickAt = G.real; buzz(12); mark('sel', i);
};
const waitAim = () => { G.aimT = G.real; G.aimM = G.mt; G.aimB = Math.ceil(G.mt / G.bt + HOLD); }; // 每滑一次重新等，等够了落在拍子上
const settleAim = () => { // 停住够久了：就选它，速度慢慢上来
  const p = G.p; G.aimB = 0; if (p.phase !== 'run' || p.free || p.lane === p.cut) return; G.soft = true; if (G.kind === 'chain') { G.sure = true; return; } if (p.sel !== null) return; G.think = G.aimT - G.askAt; p.sel = p.lane; p.bet = false; p.pickAt = G.real; mark('sel', p.lane); sfx.pick();
};
const single = () => G.kind === 'slow' || G.kind === 'air'; // 三选一的题，能加注、能排除
const bet = () => { // 加注：答对立刻起飞，答错被裹得更久
  const p = G.p; if (p.phase !== 'run' || p.sel === null || p.free || p.bet || !single() || G.real - p.pickAt < .15) return; p.bet = true; $('answers').children[p.sel].classList.add('bet'); sfx.bet(); buzz([15, 30, 25]);
};
/* ---------- 冲刺踩着拍子接星星 ---------- */
const sprinting = () => mode === 'race' && G && G.count <= 0 && !G.tb && !G.p.done && (G.p.phase === 'ok' || G.p.phase === 'run' && G.p.free); // 没有题的时候
const aiming = () => mode === 'race' && G && G.count <= 0 && !G.tb && G.p.phase === 'run' && !G.p.free && !G.p.done && G.kind !== 'sort' && G.kind !== 'hole'; // 看着题、还能左右挪的时候
const gliding = () => sprinting() || aiming() || mode === 'race' && G?.p.phase === 'tube' && !G.p.done; // 球能跟着手指左右走的时候
const place1 = ({ b, n, high }) => { let last = G.stars.at(-1); if (!last || last.b < b - 4) last = null; let lane = last ? last.lane : G.p.lane; if (last && b - last.b >= .75) lane = clamp(lane + Math.sign(n - last.n), 0, 2); G.stars.push({ lane, x: LANE[lane], b, n, s: null, high: !!high, half: b % 1 > 0, bar: G.tune, k: 0, off: false, got: false, miss: false }); };
const compose = (from, beats) => { // 从第 from 拍起，把曲子这一小节剩下的旋律摆成星星，返回写到第几拍。音往上走就往右排，往下走往左排；半拍的留在原道，来得及换。beats：被裹住时只摆这几拍
  G.tune++; const end = (Math.floor(from / 4) + 1) * 4, notes = beats ? beats.map(d => ({ b: from + d, n: pitchAt(G.songs, from + d) })) : tune(G.songs, from, end);
  notes.forEach(place1); return end;
};
const flurry = (from, end) => { // 隔一阵来一串十六分的小星星，排成斜线或 S 形，手指一滑全接到，旋律跟着滚到下一小节的头一个音。前面空一拍。摆得下就返回写到第几拍
  if (from < G.fastB) return; const bar = (Math.floor(from / 4) + 1) * 4, r = rng(G.seed, 'fast', G.fastN), len = bar - from >= 3 && r() < .6 ? 2 : 1, b = bar - len; if (bar > end || b - 1 < from) return;
  if (bar > G.hold && (G.p.phase === 'ok' || G.lockS !== (G.next ? G.askS : FIN))) return; // 还不知道下一题几时来，就先不排，免得排到一半被题目截断
  if (from < b - 1) for (const t of tune(G.songs, from, b - 1)) place1(t);
  const lane = G.stars.at(-1)?.b > from - 3 ? G.stars.at(-1).lane : G.p.lane, W = LANE[2], n = len * 4, side = lane === 1 ? r() < .5 ? -1 : 1 : 1 - lane, xs = Array.from({ length: n }, (_, i) => lane === 1 ? side * W * Math.sin(i / (n - 1) * Math.PI * len / 2) : -side * W * Math.cos(i / (n - 1) * Math.PI * len)); // 从眼下这条道出发
  const ways = xs.map((x, i) => Math.sign((xs[i + 1] ?? x * 2 - xs[i - 1]) - x) || 1), ns = climb(G.songs, bar, ways), id = ++G.tune, to = xs.at(-1) < -W / 2 ? 0 : xs.at(-1) > W / 2 ? 2 : 1; xs.forEach((x, i) => G.stars.push({ lane: to, x, b: b + i / 4, n: ns[i], s: null, high: false, half: false, fast: true, bar: id, k: 0, off: false, got: false, miss: false }));
  G.fast = [b, len]; G.fastN++; G.fastB = bar + (inChorus(bar) ? FAST2 : FAST + (r() * 16 | 0)); return bar;
};
const ahead = (reach, far) => { // 照眼下的势头往前推：每 .05 秒在哪。到了 far 就停，返回还要几秒
  const p = G.p, P = G.path, h = .05; let { s, v, burst, bk, skip } = p, w = 0; P.length = 0; P.push(s);
  while (w < reach && P.length < 200) { const way = tr.push(s) / (1 - tr.inner(p.x, s)); v = pace(p, v, way, h); burst = Math.max(0, burst - h); bk += ((burst > 0 ? 1 : 0) - bk) * (1 - Math.exp(-(burst > 0 ? 12 : 3.5) * h)); const d = v * G.k * (p.slip && w < .3 ? 1.12 : 1) * (1 + .45 * bk) * flowK(p) * (p.phase === 'tube' ? rush({ skip }) : 1) * way * h; skip = Math.max(0, skip - h * 2); if (s + d >= far) return w + (far - s) / d * h; s += d; w += h; P.push(s); }
  return null;
};
const along = t => { const P = G.path, f = Math.max(0, t / .05), i = Math.min(f | 0, P.length - 2), a = P[Math.max(0, i)], b = P[Math.max(0, i + 1)] ?? a; return a + (b - a) * (f - Math.max(0, i)); }; // t 秒后在哪
const ramp = want => want < .5 ? 9 : G.soft && want > G.warp ? 3 : 12; // 快慢切换得多急
const lock = want => { // 让下一件要紧的事正好落在拍上：全场跟着快一点或慢一点，谁也不吃亏
  const p = G.p, far = p.phase !== 'run' ? null : p.free ? G.next ? G.askS : FIN : G.kind === 'chain' || G.kind === 'air' || G.kind === 'slow' && p.sel !== null ? G.gateS : null, t = ahead(sprinting() || p.phase === 'tube' ? Math.max(4.5, LOOK * G.bt * 1.2) : far === null ? 0 : 4.5, far ?? 1e9); if (far !== G.lockS) { G.lockS = far; G.lockB = null; }
  if (t === null) { G.lockB = null; return 1; } const lag = Math.max(0, want - G.warp) / want / ramp(want), B = (G.mt + t / want + lag) / G.bt; if (G.lockB === null || Math.abs(G.lockB - B) > .7) G.lockB = Math.max(Math.round(B), Math.floor(G.mt / G.bt) + 1); const left = G.lockB * G.bt - G.mt - lag; const [lo, hi] = p.phase === 'run' && G.kind === 'slow' && !p.free ? STRETCH.map(x => 1 + (x - 1) * 1.9) : STRETCH; return left < .02 ? hi : clamp(t / want / left, lo, hi); // 慢镜头选完到光门只有一秒多，得调得快些
};
const stepStars = dt => {
  const p = G.p, now = G.mt / G.bt, run = sprinting(), tube = p.phase === 'tube', end = tube ? p.outB : !run ? now : p.phase === 'ok' ? G.hold : Math.max(G.hold - 1, G.lockB ?? 1e9);
  if (run) while (G.nextB < now + LOOK && G.nextB < end) G.nextB = flurry(G.nextB, end) || compose(G.nextB);
  for (const t of G.stars) {
    const d = (t.b - now) * G.bt; t.off = !t.got && !t.miss && (!run && !tube || t.b > end - .25); t.k += ((t.off || t.got ? 0 : 1) - t.k) * (1 - Math.exp(-(t.off ? 14 : 7) * dt)); if (t.got || t.miss) continue;
    if (d > 0 || t.s === null) { const to = along(Math.max(0, d) * G.warp * G.rate); t.s = t.s === null ? to : to + (t.s - to) * Math.exp(-(9 + .6 / Math.max(d, .01)) * dt); } // 球忽快忽慢，星星跟着挪，到那一拍正好在球面前
    if (t.off) { if (d < 0) t.miss = true; continue; } const off = Math.abs(p.x - t.x); if (d <= (t.fast ? .02 : .05) && off < (t.fast ? 2.8 : 1.7) && (!t.high || height(p) > 1.4)) catchStar(t, t.fast || off < .8); else if (d < -.07) { t.miss = true; G.flow = Math.max(0, G.flow - (t.fast ? .05 : .3)); }
  }
  G.stars = G.stars.filter(t => t.s === null || t.s > p.s - 16);
};
const catchStar = (t, good) => { // 接到一颗：旋律里的这个音就响了
  const p = G.p, mates = G.stars.filter(o => o.bar === t.bar && !o.off); t.got = true; music.star(t.b * G.bt, t.n, good); buzz(good ? 12 : 7); G.flow = Math.min(1, G.flow + (t.fast ? .06 : good ? .12 : .05)); score((good ? 30 : 20) * (t.high ? 2 : 1)); gain(t.high ? 1 : t.fast ? .15 : .4, true); if (t.fast) p.burst = Math.max(p.burst, .3); 
  at(t.x, p.s + 1.5, t.high ? 4.2 : 1.4, tmp); fx.burst(tmp, t.fast ? 8 : good ? 18 : 9, { power: good ? 9 : 6, vz: -p.v * .7, gold: !t.half, kind: 1, size: .75 }); if (good && !t.fast) fx.ring(tmp, 2.6 + G.flow * 1.6, .3); punch = Math.max(punch, good ? .1 : .04);
  if (t.fast) { if (mates.every(o => o.got)) { G.flow = 1; p.burst = Math.max(p.burst, 1); kick(.8, 3); score(150); buzz([10, 20, 30]); } } else if (mates.length > 2 && mates.every(o => o.got)) { music.full(t.b * G.bt, G.bt); G.flow = 1; punch = Math.max(punch, .15); fx.ring(me.g.position, 7, .5); fx.burst(me.g.position, 34, { power: 13, vz: -24, kind: 1, gold: true, size: 1 }); score(100); buzz([10, 25, 14]); } // 一小节全接到
};
const meter = () => { const full = G.energy >= FULL, box = $('pips'); if (!box.children.length) box.innerHTML = '<i></i>'.repeat(FULL); [...box.children].forEach((b, i) => { b.className = i + 1 <= G.energy ? 'on' : i < G.energy ? 'half' : ''; }); $('hud').classList.toggle('full', full); };
const gain = (n, mute) => { if (G.energy >= FULL) return; G.energy = Math.min(FULL, G.energy + n); if (!mute) { sfx.star(G.energy); buzz(8); } meter(); if (G.energy >= FULL) { sfx.full(); } };
const spend = kind => {
  const p = G.p; if (mode !== 'race' || G.energy < FULL || p.phase !== 'run' || (p.free || !single()) && kind !== 'dash' || G.tb || G.count > 0) return;
  if (kind === 'dash') { p.burst = 1.8; kick(1, 4); sfx.dash(); }
  else { const w = G.q.opts.map((o, i) => o.ok ? -1 : i).filter(i => i >= 0 && i !== p.cut), i = w[Math.random() * w.length | 0]; p.cut = i; if (p.sel === i) { p.sel = null; p.bet = false; } if (p.lane === i) { p.lane = i === 1 ? 0 : 1; G.aimed = false; G.aimB = 0; } $('answers').children[i].className = 'cut'; paintSign(signs[i], ''); sfx.bet(); }
  G.energy = 0; meter(); buzz(20);
};
const jump = () => { // 上滑跃起。尾流攒够了就变成借力超车
  const p = G?.p; if (mode !== 'race' || G.count > 0 || G.tb || p.phase === 'tube') return;
  if (p.air) { if (p.trick) return; p.trick = true; p.flip = 1; sfx.dash(); buzz([10, 30, 10]); shout('空翻'); fx.ring(me.g.position, 7, .5); fx.burst(me.g.position, 26, { power: 10, vz: -p.v, kind: 1, gold: true }); score(60, '空翻'); gain(1); return; } // 坠落途中上滑
  if (p.jump > 0) return; p.jump = .8; sfx.jump(); buzz(10);
  if (!G.hang && upside(p.s)) { G.hang = true; G.hue = 6; p.burst = Math.max(p.burst, 1); kick(.9, 3); egg('hang', '倒挂金钩'); } // 在翻滚圈的最高处跃起
  if (p.slipT >= 1) { p.burst = 1.3; p.slipT = 0; kick(.9, 3); sfx.dash(); shout('借力'); }
};
const upside = s => tr.quat(s, qt) && pv.set(0, 1, 0).applyQuaternion(qt).y < -.55;
/* 彩蛋都藏在比赛里，条件散在各处，搜 egg( 就能找到 */
const egg = (id, name) => { save.eggs[id] = (save.eggs[id] || 0) + 1; persist(); sfx.egg(); buzz([20, 40, 20, 40, 40]); shout(name); if (G) score(150, '彩蛋'); };
const judge = (ok, sub) => { const e = $('judge'); e.children[1].textContent = ok ? '答对了' : '答错了'; e.children[2].textContent = sub; e.className = ''; void e.offsetWidth; e.className = ok ? 'yes' : 'no'; }; // 单独一层，不和其他弹字抢
const shout = (t, sub) => { const e = $('toast'); e.innerHTML = `<b>${t}</b>${sub ? `<p>${sub}</p>` : ''}`; e.className = ''; void e.offsetWidth; e.className = 'on good'; };
const beatSay = (g, t) => { beatU.flash.value = 0; beatU.grade.value = g; const e = $('beat'); e.textContent = t; tmp.copy(me.g.position).project(cam); e.style.left = `${tmp.x * 50 + 50}%`; e.style.top = `${50 - tmp.y * 50}%`; e.className = ''; void e.offsetWidth; e.className = ['miss', 'good', 'perf'][g]; };
const liveBeats = p => p.rings.map((b, i) => i).filter(i => p.beats[i] === undefined), ringIn = (p, i) => p.rings[i] * G.bt - G.mt; // 离第 i 拍还有几秒
const REACH = .052; // 冲刺和被裹住时，手指划一像素，球横着走多少米
const bub = { // 球跟着手指左右走，手指停在原地才算点。被裹住时点一下是踩拍，按下的那一刻算数；离拍远的划动只管接星星
  id: null, pend: false,
  down(e, pad) { const p = G.p; Object.assign(this, { id: e.pointerId, x: e.clientX, from: p.x, lane: p.lane, t: G.mt, pad, moved: false, hit: false, old: false, pend: p.phase === 'tube' }); if (!this.pend) return; fx.ring(me.g.position, 4, .35); const i = liveBeats(p)[0]; if (i !== undefined && Math.abs(ringIn(p, i)) <= GOOD) { this.pend = false; this.hit = true; tapTube(this.t); } }, // 一按就漾开一圈；按在拍上当场算数，手指滑没滑都算
  move(e) {
    if (!gliding()) return; if (this.id === null && e.buttons) { this.down(e); this.hit = this.old = true; this.pend = false; } if (this.id !== e.pointerId) return; const p = G.p, dx = e.clientX - this.x; if (!this.moved && Math.abs(dx) < 12) return;
    this.moved = G.steered = true; this.pend = false; G.steer = clamp(this.from + dx * REACH, -EDGE, EDGE); this.to(LANE.reduce((a, x, i) => Math.abs(x - G.steer) < Math.abs(LANE[a] - G.steer) ? i : a, 0));
  },
  to(i) { const p = G.p; if (aiming()) { if (p.cut === i) return; if (p.lane !== i && !this.old) return choose(i, true); if (G.aimB) waitAim(); } if (p.lane === i) return; p.lane = i; sfx.pick(); buzz(6); if (aiming() && (G.aimed || G.kind === 'chain')) mark('here', i); }, // 手还在动，就一直等
  tick() { if (this.pend && G.mt - this.t > .1) { this.pend = false; this.hit = true; tapTube(this.t); } }, // 按住没动，就是踩拍，不用等抬手
  up(e) {
    if (this.id !== e.pointerId) return false; this.id = null; this.pend = false; if (!G) return true; G.steer = null; if (!gliding()) return true; const dx = e.clientX - this.x; if (this.moved) { if (Math.abs(dx) > 24 && G.p.lane === this.lane) this.to(clamp(this.lane + Math.sign(dx), 0, 2)); return true; }
    if (this.hit) return true; if (G.p.phase === 'tube') { tapTube(this.t); return true; } const r = canvas.getBoundingClientRect(), i = this.pad ?? clamp((e.clientX - r.left) / r.width * 3 | 0, 0, 2); G.p.sel === i && !(this.pad !== undefined && G.soft) ? bet() : choose(i, this.pad === undefined); return true;
  },
  off() { this.id = null; this.pend = false; if (G) G.steer = null; },
};
const tapTube = (t = G.mt) => { // 被裹住时跟着节拍点。离得太早只响一声；稍早先提醒，圈还在，再点准算不错；同一个圈早了两次才作废，免得乱点也能过
  const p = G.p; if (p.phase !== 'tube' || p.done) return; const i = liveBeats(p)[0]; if (i === undefined) return; const off = t - p.rings[i] * G.bt, hasty = p.hasty === p.rings[i], g = Math.abs(off) <= PERF && !hasty ? 2 : Math.abs(off) <= GOOD ? 1 : 0; if (off < -.45) return sfx.pick();
  if (!g) { if (hasty) p.beats[i] = 0; p.hasty = p.rings[i]; sfx.off(); beatSay(0, '早了'); return; }
  p.beats[i] = g;
  sfx.beat(i, g); buzz(g > 1 ? 28 : 14); kick(g > 1 ? .7 : .45, g); p.skip = g > 1 ? .7 : .5; score(g > 1 ? 50 : 20); if (g > 1) fx.burst(me.g.position, 30, { power: 11, vz: -24, kind: 1, gold: true, size: 1 });
  p.outB = Math.max(p.outB - (g > 1 ? 1 : .67), p.rings.at(-1) + 1); beatSay(g, g > 1 ? '完美' : '不错');
  if (i === p.rings.length - 1 && p.beats.every(Boolean) && p.beats.length === p.rings.length) { G.carry = true; egg('back', '绝处逢生'); } // 三拍全踩中，立刻冲出去
};
const beatClock = p => { bub.tick(); if (!p.done && !bub.pend) p.rings.forEach((b, i) => { if (p.beats[i] === undefined && -ringIn(p, i) > GOOD) { p.beats[i] = 0; beatSay(0, '漏了'); } }); }; // 过了还没点就算漏掉
const early = side => { // 倒数时的点击：最后一瞬是完美起跑，点早了作废；左右左右是彩蛋
  if (side !== null) { G.tap += side; if (/0202$|2020$/.test(G.tap)) { G.hue = 1e9; egg('scale', '有借有贷'); G.early = false; return; } }
  if (G.count <= PERFECT && !G.early) G.perfect = true; else G.early = true;
};
/* 分数：每件做得好的事都当场给回应。答对看手速、连对、金题、加注；超车、星星、空翻也算 */
const score = (n, why) => { G.score += n; if (!why) return; const e = $('feed'); e.innerHTML = `<b>+${n}</b> ${why}`; e.className = ''; void e.offsetWidth; e.className = 'on'; };
const reward = wager => { // 答对一题值多少
  const z = G.sort, all = z?.marks.every(Boolean), [, word, k] = z ? [0, all ? '全中' : `${z.marks.filter(Boolean).length}/${z.marks.length}`, all ? z.hits.filter(h => h > 1).length > 2 ? 2.4 : 1.8 : 1] : G.kind === 'hole' ? [0, G.shots === 1 ? '一杆进洞' : `${G.shots} 杆进洞`, G.shots === 1 ? 2.4 : G.shots === 2 ? 1.6 : 1] : GRADES.find(g => G.think <= g[0]), n = Math.round(10 * (1 + .2 * Math.min(G.combo, 12)) * k * (G.gold ? 2 : 1) * (wager ? 1.5 : 1)) * 10;
  score(n); if (G.gold) { fx.coins(1.6); sfx.gold(); } const m = MILES[G.combo]; if (m) { fx.coins(G.combo >= 8 ? 3 : 1.4); sfx.mile(G.combo); shout(m); }
  return [G.gold ? '金题' : G.kind === 'chain' ? '全中' : word, `+${n}`, wager ? '加注成功' : G.combo > 1 ? `连对 ${G.combo}` : ''].filter(Boolean).join('　');
};
const heatOf = r => Math.min(r.combo, HOT) / HOT; // 连对的热度，0 到 1，速度和特效都跟着它涨
const cross = (r, light) => { r.combo = r.ok ? r.combo + 1 : 0; r.base = V0 + Math.min(r.combo, HOT) * GAIN_BASE; r.phase = r.ok || light ? 'ok' : 'tube'; r.tube = r.skip = 0; r.dur = r.ok ? TUBE_OK : TUBE_NO; r.sel = null; }; // 见分晓：对了冲刺，错了被裹住，路接着走。light：答错也不困住
const land = () => { const p = G.p; if (p.sel === null) G.think = G.aimed ? G.aimT - G.askAt : 99; settle(!!G.q.opts[p.lane].ok); };
const settle = (ok, door) => { // 一题见分晓。door：连环门里出错的那一道
  const p = G.p, q = G.q, chain = G.kind === 'chain', z = G.kind === 'sort' ? G.sort : null, o = chain ? door : z ? null : q.opts[p.lane], wager = p.bet; if (chain) G.think = 3; const slips = z ? z.cards.filter((c, i) => z.marks[i] === false) : []; p.ok = ok; cross(p, z); G.combo = p.combo; G.maxCombo = Math.max(G.maxCombo, G.combo); const words = ok ? reward(wager) : ''; G.log.push({ q, pick: o, ok, old: q.old, slips, kind: G.kind }); p.beats = []; p.bet = false; const now = Math.round(G.mt / G.bt), R = G.k < 1 ? RINGS.slow : RINGS.n; G.nextB = now + 1; G.stars = G.stars.filter(t => t.got || t.miss); G.lockB = null; G.lockS = 0; p.outB = now + 2;
  if (!ok && z) { p.outB = now + 3; G.toastB = now + 8; G.flow = 0; } else if (!ok) { p.rings = R.slice(0, 3).map(b => now + b); p.outB = Math.max(p.rings[2] + 1, now + R[3] + (wager ? 2 : chain ? -Math.round(G.di * .8) : 0)); compose(now + 3, [0, 3]); G.flow = 0; } // 连环门撞对得越多，困得越短
  G.hold = rest(p.outB);
  if (ok && wager) { p.v = top(p); p.burst = BET_BURST; kick(1, 4); if (++G.betWins === 3) { fx.coins(3.5); egg('coin', '落袋为安'); } } else kick(ok ? .6 + heatOf(p) * .4 : .35, ok ? 2 + Math.round(heatOf(p) * 4) : 1); // 加注答对，当场起飞
  if (single()) gateHit = { ok: q.opts.findIndex(x => x.ok), at: p.lane, t: 0 }; if (G.kind === 'air' && ok) { p.jump = .8; p.burst = Math.max(p.burst, .9); } // 踩中蹦床，弹起来
  if (!ok && !z) fx.burst(me.g.position, 46, { power: 10, vz: -SLOW, kind: 2, size: 1.2, g: 5 });
  p.leg++; halo.set(false);
  const t = $('toast'); [...$('answers').children].forEach((b, i) => { b.className = z ? '' : chain ? (door && i === door.lane ? 'no' : '') : q.opts[i].ok ? 'ok' : i === p.lane ? 'no' : ''; }); $('answers').className = 'done ' + G.kind; $('card').className = 'away';
  if (!ok) { const right = q.opts?.find(x => x.ok), last = slips.at(-1), first = slips.length > 1 && slips[0]; t.innerHTML = z ? `<small>${q.sides[last.to]}</small><b>${esc(last.t)}</b><p>${esc(last.why)}</p>${first ? `<p class="x">${esc(first.t)}是${q.sides[first.to]}：${esc(first.why)}</p>` : ''}` : chain ? `<small>${o.ok ? '这个该撞' : '这个该躲'}</small><b>${esc(o.t)}</b><p>${esc(o.why)}</p>` : `<small>正确答案</small><b>${esc(right.t)}</b><p>${esc(right.why)}</p><p class="x">你选了${esc(o.t)}：${esc(o.why)}</p>`; t.className = 'on bad'; }
  judge(ok, words); if (ok) fx.burst(me.g.position, 50 + heatOf(p) * 90, { power: 14 + heatOf(p) * 8, vz: -20, kind: 1, gold: G.combo < 5, size: 1.3, g: 8 });
  ok ? sfx.ok(G.combo) : sfx.no(); buzz(ok ? 25 : [60, 50, 60]);
  save.seen[q.id] = save.games; save.right[q.id] = ok ? (save.right[q.id] || 0) + 1 : 0; // 第几局见过、连着答对几次，抽题时用
  const d = today(), w = save.wrong[q.id]; // 错题按 1、3、7 天回来，答对三次才消掉
  if (!ok) save.wrong[q.id] = { stage: 0, due: d + REVIEW_DAYS[0] };
  else if (w && q.old) { if (w.stage + 1 >= REVIEW_DAYS.length) delete save.wrong[q.id]; else save.wrong[q.id] = { stage: w.stage + 1, due: d + REVIEW_DAYS[w.stage + 1] }; }
  persist();
};

const rush = r => 1 + 2.6 * ease(r.skip * 2.2); // 踩中一拍往前窜一下，再滑着慢下来
const flowK = r => r === G.p && !r.done && (r.phase === 'ok' || r.free) ? 1 + FLOW * G.glow : 1; // 星星接得顺，冲刺更快
const pace = (r, v, way, dt) => { // 过了 dt 秒，速度变成多少。往前推算星星和门的时候也用它
  const go = 1 - Math.exp(-ACCEL * dt), mine = r === G.p && r.phase === 'run' && !r.free;
  if (r.done) return v * Math.exp(-1.3 * dt); // 冲线后滑行
  if (r.phase === 'tube') return v + (SLOW - v) * (1 - Math.exp(-7 * dt));
  if (r.phase === 'ok') return v + (top(r) - v) * go;
  if (mine && G.kind === 'sort') { const to = r.base + 4 + Math.max(0, top(r) - r.base - 4) * G.sort.gas; return v + (to - v) * Math.min(1, dt * (to > v ? 7 : 2.5)); } // 分拣：踩得越准冲得越快
  if (mine && G.kind === 'chain') return v + (r.base + 4 - v) * Math.min(1, dt * 2.5); // 连环门里匀速，好看清
  if (mine && G.kind === 'air' && r.sel === null) return v + ((G.gateS - G.leapS) / FLY / way - v) * Math.min(1, dt * 5); // 飞在空中，落地时间固定
  if (r.brake > 0) return v + (Math.min(v, V0) - v) * (1 - Math.exp(-14 * dt));
  return v + (r.sel === null ? (r.base - v) * Math.min(1, dt * 2) : (top(r) - v) * go);
};
const move = (r, dt, k, side = dt) => { // 一个选手往前走。下坡更快，弯道内侧更近
  const way = tr.push(r.s) / (1 - tr.inner(r.x, r.s)), stuck = r.phase === 'tube'; r.in = tr.inner(r.x, r.s);
  if (r.brake > 0 && r.phase === 'run') r.brake -= dt; r.v = pace(r, r.v, way, dt);
  { const mine = r === G.p, w = mine && G.steer !== null ? 24 : mine && r.free ? 15 : 11, to = mine && G.steer !== null ? G.steer : mine && stuck ? LANE[r.lane] + (G.steered ? 0 : Math.sin(r.tube * 3.4) * .7) : LANE[r.lane] + (mine && G.sort && !r.free ? G.sort.pull * 2.4 : 0), d = r.x - to, j = (r.vx + w * d) * side, e = Math.exp(-w * side); r.vx = (r.vx - w * j) * e; r.x = to + (d + j) * e; } // 临界阻尼：起步和收尾都顺。慢镜头里横着走不变慢，跟手
  r.burst = Math.max(0, r.burst - dt); r.bk += ((r.burst > 0 ? 1 : 0) - r.bk) * (1 - Math.exp(-(r.burst > 0 ? 12 : 3.5) * dt)); r.hit = Math.max(0, r.hit - dt); r.bump = Math.max(0, r.bump - dt);
  r.s = Math.min(tr.end - 30, r.s + r.v * k * (r.slip ? 1.12 : 1) * (1 + .45 * r.bk) * (r.hit > 0 ? .5 : 1) * (stuck ? rush(r) : 1) * flowK(r) * way * dt);
  if (r.phase !== 'run' && !r.done) { r.tube += dt; r.skip = Math.max(0, r.skip - dt * 2); }
};

/* 球和球不重叠。先往旁边让，让不开再前后错开；玩家的球不动，让的总是对手 */
const DIA = 2.62, EDGE = 5.4; // 两球中心至少隔多远（含描边和泡泡）；最多被挤到多偏
const need2 = (a, b) => { const D = DIA * (1 + .72 * sideK), h = (a === G.p ? height(a) : 0) - (b === G.p ? height(b) : 0); return D * D - h * h; }; // 跃起时从头上越过去
const pA = V(), pB = V(), span = (a, b) => { const s = (a.s + b.s) / 2, x = (a.x + b.x) / 2; return clamp(at(x, s + 1.3, RB, pA).distanceTo(at(x, s - 1.3, RB, pB)) / 2.6, .4, 1) / (1 + .16 * Math.max(a.bk, b.bk)); }; // 弯道内侧、翻滚圈里，同样的路程隔得更近
const apart = (a, b) => { const q = need2(a, b), dx = a.x - b.x; return q <= dx * dx ? 0 : Math.sqrt(q - dx * dx) / span(a, b); }; // 前后要错开多少
const touch = (a, b) => { const q = need2(a, b); return q > 0 && Math.abs(a.s - b.s) < 9 && at(a.x, a.s, RB, pA).distanceToSquared(at(b.x, b.s, RB, pB)) < q; }; // 按真实位置量
const collide = () => {
  const p = G.p, all = [p, ...G.ai], tight = r => { const d = G.gateS - r.s; return (G.up || G.doors) && d > -4 && d < 26; }; // 光门前不往旁边让，免得蹭到门柱
  for (let it = 0; it < 3; it++) for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i], b = all[j], ds = b.s - a.s; if (Math.abs(ds) > 9) continue; const q = need2(a, b), dz = ds * span(a, b), dx = b.x - a.x; if (q <= 0 || dz * dz + dx * dx >= q) continue;
    if (a === p) { if (!b.bump) { const f = Math.max(0, (p.v * (1 + .45 * p.bk) - b.v) / VMAX); at((a.x + b.x) / 2, (a.s + b.s) / 2, RB, tmp); fx.burst(tmp, 8 + f * 22 | 0, { power: 5 + f * 8, vz: -p.v * .7, kind: 1, size: .7 }); sfx.bump(f); buzz(10); punch = Math.max(punch, .15 + f * .3); if (ds > 0 && !b.done && b.phase !== 'tube') b.v = Math.min(VMAX, b.v + f * 14); foul(b); } b.bump = .45; } // 撞上时溅出火花，前面的球被顶快一点
    if (tight(a) || tight(b)) continue;
    const gap = Math.sqrt(q - Math.min(q, dz * dz)) - Math.abs(dx), sd = Math.abs(dx) > .04 ? Math.sign(dx) : b.x > .5 ? -1 : b.x < -.5 ? 1 : i % 2 ? 1 : -1, push = (r, d) => { r.x = clamp(r.x + d, -EDGE, EDGE); if (r.vx * d < 0) r.vx = 0; };
    if (a === p) push(b, sd * gap); else { push(a, -sd * gap / 2); push(b, sd * gap / 2); }
  }
  // 兜底：从玩家往前、往后依次排开，保证谁也不压着谁
  const set = [p]; for (const dir of [1, -1]) for (const r of G.ai.filter(r => (r.s >= p.s) === (dir > 0)).sort((a, b) => (a.s - b.s) * dir)) { for (let n = 0; n < 12; n++) { let moved = false; for (const o of set) { const g = apart(o, r); if (g && (r.s - o.s) * dir < g - 1e-4) { r.s = o.s + dir * (g + 1e-3); moved = true; } for (let k = 0; k < 40 && touch(o, r); k++) { r.s += dir * .08; moved = true; } } if (!moved) break; } set.push(r); }
};
const foul = r => { if (G.foul || r !== G.ai[3] || G.p.bk < .5 || r.done) return; G.foul = true; r.hit = 1.6; r.v = V0; fx.burst(tmp, 40, { power: 15, vz: -30, kind: 2, size: 1.3 }); kick(.8, 2); egg('audit', '查账'); }; // 全速撞上老假账

const step = dt => {
  if (G.count > 0) { // 倒数三下
    const c = COUNT(G.k < 1); G.mt = -G.count; music.step(G.mt, G.bt, 'count', 0); if (!G.beat || Math.ceil(G.count / c) !== G.beat) { G.beat = Math.ceil(G.count / c); sfx.tick(); const t = $('toast'); t.innerHTML = `<b class="n">${G.beat}</b>`; t.className = ''; void t.offsetWidth; t.className = 'on beat'; }
    G.count -= dt; if (G.count <= 0) { G.mt = 0; sfx.go(); showQuestion(); if (G.perfect) { G.p.v = VMAX; G.p.burst = 1; kick(1, 3); shout('完美起跑'); sfx.dash(); } } return;
  }
  { const p = G.p, m = G.tb ? 'hole' : p.phase === 'tube' ? 'tube' : p.phase !== 'run' || p.free ? 'run' : G.kind === 'slow' && p.sel !== null || G.kind === 'air' && p.sel !== null ? 'run' : G.kind; // 看题时只剩心跳和长音，一选定鼓就回来；连对越多，乐器叠得越厚
    G.mt += dt; music.step(G.mt, G.bt, m, Math.min(3, (G.combo >> 1) + (G.flow > .7 ? 1 : 0) + (p.free && !G.next ? 2 : 0)) + (inChorus(beatNow()) && m === 'run' ? 4 : 0), b => p.rings.includes(b), cueAt); if (p.phase === 'tube') beatClock(p); }
  if (G.chorus && !G.chorus.on && inChorus(beatNow())) { const p = G.p; G.chorus.on = true; G.hue = Math.max(G.hue, CHORUS * G.bt); G.flow = 1; p.burst = Math.max(p.burst, 1.4); kick(1, 4); fx.coins(1.6); buzz([15, 25, 40]); } // 副歌起：尾流变彩虹，冲一下
  if (G.tb) { G.warp = 0; return stepTable(dt); } // 圆台上时间暂停，对手和计时都停着
  if (G.kind === 'sort' && !G.p.free) stepSort(dt); if (G.toastB && G.mt / G.bt > G.toastB) hideToast(); if (mode !== 'race') return;
  { // 慢镜头：全场连同计时一起变慢，看完一选就恢复；拖太久也会恢复
    G.real += dt; const p = G.p, slow = G.kind === 'slow' && p.phase === 'run' && !p.free && p.sel === null && G.slowT < G.readT; if (slow) { G.slowT += dt; if (G.slowT >= G.readT) { G.soft = true; if (G.aimed) settleAim(); } }
    if (G.aimB && G.mt / G.bt >= G.aimB) settleAim(); G.glow += (G.flow - G.glow) * (1 - Math.exp(-dt * (G.flow > G.glow ? .9 : 2.5)));
    const on = p.phase === 'run' && !p.free, want = slow ? WARP : on && G.kind === 'air' && p.sel === null ? EASE.air : on && G.kind === 'chain' && !G.sure ? (G.di ? EASE.door : EASE.door1) : on && G.kind === 'sort' ? EASE.sort : 1;
    G.warp += (want - G.warp) * (1 - Math.exp(-ramp(want) * dt)); G.rate += (lock(want) - G.rate) * (1 - Math.exp(-16 * dt)); stepStars(dt); G.lat = dt; dt *= G.warp * G.rate;
  }
  const n = Math.max(1, Math.ceil(dt * 80)); for (let i = 0; i < n && mode === 'race' && !G.tb; i++) tick(dt / n, G.lat / n); // 走小步，快球不会一步跨过慢球
};
const coast = dt => { const n = Math.max(1, Math.ceil(dt * 80)); for (let i = 0; i < n; i++) { [G.p, ...G.ai].forEach(r => move(r, dt / n, G.k)); collide(); } }; // 冲线后各自滑行到停
const tick = (dt, real) => {
  const p = G.p; if (G.time >= G.rec.length * .5) G.rec.push(Math.round(p.s)); G.time += dt;
  p.slip = p.phase === 'run' && G.ai.some(r => !r.done && r.lane === p.lane && r.s > p.s + 1 && r.s < p.s + 28);
  for (const r of G.ai) { if (r.phase === 'run' && !r.done) { r.t += dt; if (r.sel === null && r.t > r.at / G.k) r.sel = r.lane = r.want; if (r.t > (r.at + 1.5) / G.k) cross(r); } move(r, dt, G.k); }
  move(p, dt, G.k, real); collide();
  for (const r of G.ai) if (!r.done) { if (r.s >= FIN) { r.done = G.time; r.phase = 'run'; r.sel = null; } else if (r.phase !== 'run' && r.tube >= r.dur) { r.phase = 'run'; plan(r); } }
  if (p.slip) { p.slipT = Math.min(1, p.slipT + dt); } else p.slipT = Math.max(0, p.slipT - dt * 1.2);
  if (p.jump > 0 && (p.jump -= dt) <= 0) { fx.ring(tmp.copy(me.g.position), 4, .35); fx.burst(tmp, 14, { power: 6, vz: -p.v * .8, kind: 2, size: .7 }); punch = Math.max(punch, .2); }
  { const a = tr.air(p.s); if (a && !p.air) { p.air = a; p.trick = false; p.jump = 0; kick(.55, 1); sfx.fall(); } else if (!a && p.air) { p.air = null; kick(.95, 3); sfx.land(); buzz(35); fx.burst(at(p.x, p.s, .4, tmp), 46, { power: 15, vz: -p.v * .7, kind: 2, size: 1.1, g: 12 }); } }
  p.flip = Math.max(0, p.flip - dt * 1.5);
  while (p.s >= tr.arches[G.arch]) { G.arch++; if (height(p) > 1.7) { G.hue = 4; p.burst = Math.max(p.burst, .7); kick(.8, 3); egg('arch', '穿虹'); } } // 跃起穿过彩虹
  G.hue = Math.max(0, G.hue - dt); if (gateHit && G.up && p.s > gate.at + 34) G.up = false; // 门已经在身后，收起来
  if (!G.holed && G.spot !== undefined && G.spot - p.s < 420) G.zooS = Math.max(G.zooS, G.spot + 60);
  if (p.s > G.zooS && !zoo.on && p.s < FIN - 300 && !tr.side(p.s)) { G.zooS = p.s + 420 + Math.random() * 180; const id = G.zoo.shift(); G.zoo.push(id); zoo.show(id, me.g.position, tr.flat(p.s)); }
  if (p.s >= FIN) { p.done = G.time; p.phase = 'run'; return finish(); }
  if (p.phase === 'run' && p.free) { const b = beatNow(); if (p.s >= G.askS) { if (b >= G.hold - .7) ask(G.next); else route(); } else if (b < G.hold - 2.5 && Math.floor(b) !== G.planB) { G.planB = Math.floor(b); route(); } } else if (p.phase === 'run') { if (p.s >= G.gateS) G.kind === 'chain' ? passDoor() : land(); else if (G.kind === 'sort' && !G.sort.end && tr.leaps.some(g => p.s > g[0] - 12 && p.s < g[0] + 60)) { G.sort.end = .01; G.sort.ok = G.sort.marks.filter(m => !m).length < OOPS; sorter.stop(); } }
  else if (G.carry || G.mt / G.bt >= p.outB) { if (G.carry) { G.carry = false; p.v = top(p); p.burst = BET_BURST; kick(1, 4); } showQuestion(); }
  G.ai.forEach((r, i) => { const lead = progress(p) - progress(r); if (lead > 3 && G.over[i] < 0 && p.s > 150) { score(50, `超过${r.name}`); sfx.pass(); G.over[i] = 1; } else if (lead < -12) G.over[i] = -1; }); // 从后面真正追过去才算
  if (G.duel) { G.gap = G.time - foeTime(G.duel, p.s); const a = Math.sign(G.gap); if (G.time > 6 && Math.abs(G.gap) > .25 && a !== G.lead) { if (G.lead && G.time - G.leadAt > 4) { if (a < 0) { shout('反超'); sfx.pass(); kick(.6, 2); } G.leadAt = G.time; } G.lead = a; } }
  G.rank = 1 + G.ai.filter(r => progress(r) > progress(p)).length;
};

const height = p => p.jump > 0 ? Math.sin((1 - p.jump / .8) * Math.PI) * 3.3 : 0;
const tally = (from, to, total, rank, mult, d, fresh, right) => { // 结算：分数滚上去，经验条涨满，升级和解锁当场亮出来
  $('goals').innerHTML = GOALS.map(([k, n, t]) => `<li class="${d.got.includes(k) ? 'got' : ''}${fresh.some(f => f[0] === k) ? ' new' : ''}">${t}${d.got.includes(k) ? '' : `<small>${Math.min(d[k], n)}/${n}</small>`}</li>`).join('');
  const up = to.n > from.n, got = up && LOOKS.filter(l => l.lv > from.n && l.lv <= to.n).map(l => l.name), box = $('xp'), t0 = performance.now(), me0 = G, end = () => { text($('oscore'), total); box.style.setProperty('--p', to.left / to.need); text($('xpName'), to.title); text($('xpNeed'), up ? (to.n <= SKY.length ? `飞到${to.title}了` : '又高了一层') + (got.length ? `，解锁${got.join('、')}` : '') : nextUpText(to)); box.classList.toggle('up', up); };
  box.classList.remove('up'); box.style.setProperty('--p', from.left / from.need); text($('xpName'), from.title); text($('xpNeed'), mult > 1 ? `第${rank}名加成 ×${mult}` : fresh.length ? `小目标 +${fresh.length * GOAL_XP / 10} 米` : ''); text($('oscore'), calm ? total : 0); if (calm) return end();
  let tick = 0; const roll = now => { if (G !== me0 || mode !== 'over') return; const k = clamp((now - t0 - 500) / 1400, 0, 1), e = 1 - (1 - k) ** 3; text($('oscore'), Math.round(total * e / 10) * 10); box.style.setProperty('--p', up ? from.left / from.need + (1 - from.left / from.need) * e : (from.left + (to.left - from.left) * e) / from.need); if (e * 24 > tick) { tick = Math.floor(e * 24) + 1; sfx.tock(e); } if (k < 1) return requestAnimationFrame(roll); end(); if (up) { sfx.mile(8); buzz([30, 40, 30, 40, 80]); } else if (fresh.length) sfx.gold(); }; requestAnimationFrame(roll);
};
const finish = () => {
  music.hush(.5);  mode = 'over'; sfx.mile(8); fx.coins(2.6); for (let i = 0; i < 4; i++) fx.ring(me.g.position, 10 + i * 5, .7 + i * .15, i * .09); const p = G.p, k = bestKey(), old = save.best[k], right = G.log.filter(l => l.ok).length, rank = 1 + G.ai.filter(r => r.done).length;
  const D = G.duel, won = D && p.done < D.time; if (!D && (!old || p.done < old.time)) { save.best[k] = { time: p.done, path: G.rec, right }; persist(); }
  const mult = [1.5, 1.25, 1.1][rank - 1] || 1, total = Math.round(G.score * mult / 10) * 10, dayNow = day(), was = levelOf(save.xp); // 名次加成
  dayNow.right += right; dayNow.combo = Math.max(dayNow.combo, G.maxCombo); if (rank <= 2) dayNow.top = 1;
  const fresh = GOALS.filter(([k, n]) => dayNow[k] >= n && !dayNow.got.includes(k)); fresh.forEach(g => dayNow.got.push(g[0])); save.xp += total + fresh.length * GOAL_XP; persist();
  const diff = old ? p.done - old.time : 0;
  if (right === G.log.length && right >= 8) { save.gold = 1; save.skin ||= 'gold'; persist(); for (let i = 0; i < 6; i++) setTimeout(() => { sfx.star(i); fx.burst(tmp.copy(me.g.position).add(tan.set((i % 3 - 1) * 5, 3 + i % 2 * 4, -8)), 60, { power: 14, gold: i % 2 > 0, kind: -1, size: 1.4, g: 7, life: 1.4 }); }, i * 260); } // 一局至少八题且全对，满天烟花，球变金色
  tally(was, levelOf(save.xp), total, rank, mult, dayNow, fresh, right);
  if (won) { fx.coins(4); setTimeout(() => sfx.mile(8), 500); }
  $('orank').textContent = D ? won ? '赢了' : '输了' : `第${rank}名`; $('orank').className = D && !won ? 'lost' : ''; $('otime').textContent = fmt(p.done); $('osum').textContent = D ? `${Math.abs(D.time - p.done) < .05 ? '只差一点点' : `${won ? '快' : '慢'} ${Math.abs(D.time - p.done).toFixed(1)} 秒`}，${G.log.length} 题对 ${right}` : `${G.log.length} 题对 ${right}` + (!old ? '' : diff < 0 ? `，快了 ${(-diff).toFixed(1)} 秒，新纪录` : `，离最好成绩差 ${diff.toFixed(1)} 秒`);
  const theirs = new Map(D?.log.map(([id, ok]) => [id, ok])); $('beads').innerHTML = G.log.map((l, i) => { const t = theirs.get(l.q.id); return `<button class="${l.ok ? 'ok' : 'no'}${t === undefined ? '' : t ? ' foe1' : ' foe0'}" aria-label="第${i + 1}题，${l.ok ? '对' : '错'}${t === undefined ? '' : t ? '，对方对' : '，对方错'}">${i + 1}</button>`; }).join(''); $('back').textContent = D ? '不比了' : '换一科'; $('again').textContent = D ? '再比一次' : '再来一局';
  const log = G.log, show = i => { const l = log[i], a = l.q.opts?.find(o => o.ok), list = ok => l.q.items.filter(o => o.ok === ok).map(o => o.t).join('、'), side = k => l.q.cards.filter(c => c.to === k).map(c => c.t).join('、'); [...$('beads').children].forEach((b, k) => b.setAttribute('aria-current', k === i)); $('detail').innerHTML = l.q.sides ? `<p class="q">${esc(l.q.q)}</p>${[0, 1].map(k => `<b class="list">${esc(l.q.sides[k])}</b><p>${esc(side(k))}</p>`).join('')}${l.slips.map(c => `<p class="x">${esc(c.t)}是${esc(l.q.sides[c.to])}，${esc(c.why)}</p>`).join('')}` : l.q.items ? `<p class="q">${esc(l.q.q)}</p><b class="list">${esc(list(true))}</b><p>不是：${esc(list(false))}</p>${l.ok ? '' : `<p class="x">${l.pick.ok ? '你漏了' : '你撞了'}${esc(l.pick.t)}，${esc(l.pick.why)}</p>`}` : `<p class="q">${esc(l.q.q)}</p><b>${esc(a.t)}</b><p>${esc(a.why)}</p>${l.ok ? '' : `<p class="x">你选了${esc(l.pick.t)}，${esc(l.pick.why)}</p>`}`; $('detail').className = ''; void $('detail').offsetWidth; $('detail').className = 'in'; };
  [...$('beads').children].forEach((b, i) => b.onclick = () => show(i)); if (log.length) show(Math.max(0, log.findIndex(l => !l.ok))); else $('detail').innerHTML = '';
  $('hud').hidden = true; $('over').hidden = false; G.final = { seed: G.seed, sub: KEYS.indexOf(G.sub), slow: G.k < 1, skin: LOOKS.indexOf(lookAt(save.skin)), tint: tintFor(save.skin), rank, time: p.done, score: total, hole: G.log.findIndex(l => l.kind === 'hole'), log: G.log.map(l => [l.q.id, l.ok]), path: G.rec.filter((_, i) => i && i % 2 === 0) };
};

/* ---------- 画面更新 ---------- */
const tmp = V(), tan = V();
const qt = new T.Quaternion(), qr = new T.Quaternion(), AZ = V(0, 0, 1), setBall = (b, x, s, h = 0, lean = 0) => { b.show(true); b.x = x; b.s = s; at(x, s, RB + h, b.g.position); tr.quat(s, b.g.quaternion); if (lean) b.g.quaternion.multiply(qr.setFromAxisAngle(AZ, lean)); };
let gs = -1, gapAt = 0, cardY = 0, drop = 0; // 影子球跑到哪了
let homeS = 0, homeOut = false, homeX = 0, hop = 0, hopDir = 1, hm = 1;
const spin = (b, v, dt) => { const x = b.x - (b.x0 ?? b.x); b.x0 = b.x; roll(b.model, Math.min(v / RB, 10), Math.abs(x) < 2 ? x : 0, dt); }; // 真的在滚：往前滚，横移时往旁边滚。最快一秒一圈半，再快就看不清花纹了
const ease = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); }, text = (e, t) => { t = '' + t; if (e.textContent !== t) e.textContent = t; }; let homeCss = '';
/* 朋友的标识：一个小人加相距多少米，挂在他的球旁边；他在身后看不见时，贴在屏幕边上 */
let palAt = 0, palX = 0, palY = 0; const palTag = (now, p) => {
  const e = $('pal'), on = gs >= 0 && G.count <= 0 && !G.tb && sideK < .3; if (e.hidden === on) e.hidden = !on; if (!on) return; const d = gs - p.s, w = canvas.clientWidth, h = canvas.clientHeight, r = RB / Math.tan(cam.fov * Math.PI / 360) * h / 2;
  let x, y, low = d < -7; at(8.22, Math.min(gs, p.s + 240), RB + .25, tmp); const far = tmp.distanceTo(cam.position); tmp.project(cam); if (!low && tmp.z < 1 && Math.abs(tmp.x) < 1.1) { const q = r / far; x = (tmp.x + 1) / 2 * w; y = (1 - tmp.y) / 2 * h - q - 13; } else { x = w; y = h * (w > h ? .6 : .56); low = true; }
  const W = e.offsetWidth / 2 + 8; x = clamp(x, W, w - W - (G.energy >= FULL ? 74 : 0)); y = clamp(y, h * .16, h * .7); const k = now - palAt > 400 ? 1 : .2; palAt = now; palX += (x - palX) * k; palY += (y - palY) * k; e.style.transform = `translate(${palX.toFixed(1)}px,${palY.toFixed(1)}px) translate(-50%,-50%)`; e.className = low && d < 0 ? 'back' : ''; if (now - gapAt > 200) { gapAt = now; text(e.lastElementChild, `${Math.round(Math.abs(d))} 米`); }
};
const draw = (dt, now) => {
  const warp = mode === 'race' && G ? G.warp : 1, wdt = dt * warp; slowK = mode === 'race' && !G?.tb ? clamp((1 - warp) / (1 - WARP), 0, 1) : 0;
  { const p = G?.p, want = !p || G.count > 0 || mode !== 'race' ? 0 : Math.max(p.bk, p.phase === 'tube' ? .85 * ease(p.skip * 2.2) : clamp((p.v - V0) / (VMAX - V0), 0, 1) * .3, p.phase === 'ok' ? p.ok ? .62 + heat * .3 : .15 : 0, p.phase === 'tube' ? 0 : heat * .42, sprinting() ? G.flow * .5 : 0, p.air ? .55 : 0, sideK * .75, p.in > .09 ? .42 : 0); boost += (want - boost) * (1 - Math.exp(-(want > boost ? 11 : 3) * dt)); punch *= Math.exp(-3.6 * dt); heat += ((p && mode === 'race' ? heatOf(p) : 0) - heat) * (1 - Math.exp(-2.2 * dt)); }
  if (jobs.length) jobs.shift()();
  halo.step(dt); const p = G?.p; let speed = V0, z;
  if (mode === 'home' || mode === 'load') { homeS += dt * 15; if (homeS > 300 && !homeOut) { homeOut = true; canvas.style.opacity = 0; } if (homeS > 312) { homeS = 0; homeOut = false; canvas.style.opacity = 1; layTrack(makeTrack(['bend'], true)); me.hist.length = 0; }
    z = -homeS; hop = Math.max(0, hop - dt * 1.7); setBall(me, homeX += ((rival ? -.95 : 0) - homeX) * (1 - Math.exp(-7 * dt)), homeS, Math.sin(hop * Math.PI) * 1.5); fx.face(me.g.quaternion); fx.trail(me.g.position, 10 + hop * 9, dt); spin(me, 6, dt); me.ball.quaternion.premultiply(rollQ.setFromAxisAngle(UP, hop * hop * 6.28 * hopDir)); rivalBalls.forEach(b => b.show(false)); if (rival) { setBall(ghostBall, homeX + 2.75, homeS + 3.4, Math.abs(Math.sin(now * .003)) * .3); ghostBall.drag(5); spin(ghostBall, 6, dt); } else ghostBall.show(false); if (shelf.on) shelf.draw(dt, now); }
  else if (p) {
    if (mode === 'over') coast(dt); else if (mode === 'race') roll3(p.s);
    z = -p.s; speed = G.count <= 0 ? p.v * (1 + .45 * p.bk) * tr.push(p.s) * (p.phase === 'tube' ? rush(p) : 1) * warp : 0;
    const swell = (b, r, h, lean) => { tr.quat(r.s, qt); setBall(b, r.x, r.s, h, lean); b.g.position.addScaledVector(pv.set(0, 1, 0).applyQuaternion(qt), RB * .8 * sideK); b.g.scale.setScalar(1 + sideK * .8); b.bubble.visible = r.phase === 'tube' && !r.done; if (b.bubble.visible) { const k = 1 - .03 * Math.sin(now * .012), q = Math.min(.2, Math.abs(r.vx) * .009); b.bubble.scale.set(k * (1 + q), k * (1 - q * .7), k); } }; // 翻滚圈里镜头远，球一起放大
    { const h = height(p); swell(me, p, h, -p.vx * .012); fx.face(qt); const gd = !p.air; for (const m of me.ground) m.visible = gd; me.sh.position.y = -RB + .06 - h; const sq = p.jump > 0 ? 1 + Math.cos((1 - p.jump / .8) * Math.PI * 2) * -.12 : 1; me.g.scale.multiply(pv.set(1 / Math.sqrt(sq), sq, (1 / Math.sqrt(sq)) * (1 + .3 * p.bk))); fx.u.wide.value = 1 + sideK * 1.3 + heat * .45; fx.u.wide2.value = 1 + sideK * 1.4 + heat * .7; fx.trail(me.g.position, 7 + heat * 12 + sideK * 20 + Math.max(0, p.v - V0) * .35 + p.bk * 14, dt); }
    if (G.tb) { // 在圆台上：位置听圆台的，滚动按真实方向转
      const b = G.tb; seat(me.g.position); me.g.quaternion.slerpQuaternions(qt, table.g.quaternion, b.phase === 'sink' ? 1 - ease(b.t / b.dur) : ease(b.t / .9 + (b.phase === 'hop' ? 0 : 1))); me.g.scale.setScalar(1); me.sh.position.y = -RB + .06; const on = b.phase === 'aim' || b.phase === 'roll'; for (const m of me.ground) m.visible = false; me.sh.visible = on; fx.face(table.g.quaternion); fx.trail(me.g.position, on ? .6 + table.speed() * .24 : 5, dt);
      if (on) { const v = table.speed(); if (v > .05) { me.ball.quaternion.premultiply(rollQ.setFromAxisAngle(pull0.set(table.ball.vz, 0, -table.ball.vx).divideScalar(v), v * dt / RB)); } else if (me.model.move === 'face') me.ball.quaternion.slerp(rollQ.setFromEuler(new T.Euler(-.95, 0, -.1)), 1 - Math.exp(-6 * dt)); me.model.q?.copy(me.ball.quaternion); }
    }
    if (!G.tb || G.tb.phase === 'hop' || G.tb.phase === 'sink') spin(me, G.tb ? 40 : speed, dt); if (p.flip > 0) me.ball.rotation.x -= ease(1 - p.flip) * 12.566; dim += ((mode === 'race' && p.phase === 'run' && !p.free && single() ? .6 : 0) - dim) * (1 - Math.exp(-6 * dt)); // 看题的时候对手淡一点
    G.ai.forEach((r, i) => { const b = rivalBalls[i]; if (r.s < p.s - 7.5 || r.s > p.s + 260) return b.show(false); swell(b, r, r.hit > 0 ? Math.abs(Math.sin(r.hit * 6)) * 1.6 : 0); b.drag(Math.max(2, 4 + (r.v - V0) * .4)); spin(b, r.v, wdt); b.fade(Math.min(clamp((r.s - p.s + 7.5) / 4, 0, 1), 1 - dim)); });
    gs = -1; if (G.ghost && mode !== 'over' && G.count <= 0) { const f = G.time * 2, i = f | 0; if (i + 1 < G.ghost.length) gs = G.ghost[i] + (G.ghost[i + 1] - G.ghost[i]) * (f - i); }
    if (gs > p.s - 11 && gs < p.s + 260) { setBall(ghostBall, 8.22, gs, .25); ghostBall.drag(5); spin(ghostBall, V0, wdt); } else ghostBall.show(false); // 影子球走路边的斜坡，不和别人抢道
  }
  drawGate(dt, now);
  const beatAt = p ? ((G.mt / G.bt) % 1 + 1) % 1 : 0, pulse = p && mode === 'race' ? Math.exp(-5 * beatAt) : 0; // 这一拍走到哪了；刚敲下去是 1，然后褪掉
  starMesh.visible = bead.visible = !!p && mode !== 'home'; if (starMesh.visible) { // 星星跟着拍子一蹦一蹦，落地就是拍点；一串小珠子连出要走的线
    const now2 = G.mt / G.bt; let i = 0, n = 0, prev = { x: p.x, b: now2, s: p.s, k: 1, got: true }; const hop = Math.sin(beatAt * Math.PI) * .55;
    for (const t of G.stars) { if (t.s === null) continue; const far = ease((p.s + 230 - t.s) / 60) * t.k, y = t.high ? 4.6 : 1.5;
      if (far > .02 && !t.got && i < 60) { const k = (t.high ? 1.5 : t.fast ? 1 : t.half ? 1 : 1.25) * (1 + clamp((t.s - p.s) / 70, 0, 1.3)) * far * (1 + .26 * pulse); mat4.compose(at(t.x, t.s, y + (t.half ? .55 - hop : hop), tmp), tr.quat(t.s, qt).multiply(qr.setFromAxisAngle(UP, now * .003 + t.b)), tan.set(k, k, k)); starMesh.setMatrixAt(i, mat4); starMesh.setColorAt(i++, t.fast ? C_FAST : t.half ? C_HALF : C_FULL); }
      if (t.got || t.miss) { prev = t.b > now2 ? t : prev; continue; } if (!t.off && t.b - prev.b <= 2.2) { for (let b = Math.ceil(prev.b * 8 + .01) / 8; b < t.b - .06 && n < 160; b += 1 / 8) { const f = (b - prev.b) / (t.b - prev.b); const e = f * f * (3 - 2 * f), S = prev.s + (t.s - prev.s) * f, k = ease((p.s + 190 - S) / 60) * ease((S - p.s - 2) / 5) * Math.min(prev.k, t.k) * (1 + clamp((S - p.s) / 80, 0, 1)) * (1 + .4 * pulse), y0 = prev.high ? 4.4 : 1.1, y1 = y > 2 ? 4.4 : 1.1; if (k < .02) continue; mat4.compose(at(prev.x + (t.x - prev.x) * e, S, y0 + (y1 - y0) * f, tmp), tr.quat(S, qt), tan.set(k, k, k)); bead.setMatrixAt(n++, mat4); } } prev = t; }
    starMesh.count = i; bead.count = n; starMesh.instanceMatrix.needsUpdate = bead.instanceMatrix.needsUpdate = true; if (starMesh.instanceColor) starMesh.instanceColor.needsUpdate = true;
  }
  if (p && mode !== 'pause') zoo.step(wdt * .5 + dt * .5, me.g.position, tr.flat(p.s), cam.aspect > 1); else if (!p) zoo.hide();
  if (zoo.on?.spout && Math.random() < dt * 26) { zoo.on.g.localToWorld(tmp.copy(zoo.on.spout)); fx.burst(tmp, 1, { power: 3.5, vz: 0, kind: 2, size: .9, g: 7 }); } // 云鲸喷水
  fadeSky(dt); flows.forEach(({ t, m }, i) => { t.offset.x -= dt * (.35 + i * .08 + boost * 1.6); m.opacity = p ? .62 + .38 * pulse : 1; }); // 路边的光带跟着拍子亮
  neon.forEach((m, i) => { m.position.y = m.userData.y + Math.sin(now * .0011 + i * 2) * .7; m.rotation.z = Math.sin(now * .0008 + i) * .06; m.material.opacity = calm ? 1 : pulse > .3 ? 1 : Math.sin(now * .013 + i * 9) * Math.sin(now * .0021 + i * 5) > .93 ? .35 : 1; m.material.opacity *= clamp((m.position.distanceTo(cam.position) - 14) / 14, 0, 1); }); // 贴到镜头前的先淡掉
  hazes.forEach(m => { m.rotation.y = Math.atan2(cam.position.x - m.position.x, cam.position.z - m.position.z); }); at(0, -z - 14, Math.sin(now * .0004) * 1.5 - 2, dust.position); tr.quat(12 - z, dust.quaternion); { const a = dustG.attributes.position; for (let i = 0; i < DN; i++) { let Z = a.getZ(i) + speed * dt * .9; if (Z > 2) Z -= 100; a.setZ(i, Z); } a.needsUpdate = true; }
  { // 节拍圈跟着球、正对镜头，半径只由时间决定，所以缩得匀
    const on = p?.phase === 'tube' && mode !== 'over' && !p.done, live = on ? liveBeats(p) : [], U = beatU; U.flash.value += dt; U.near.value = live.length ? ringIn(p, live[0]) : 9; U.next.value = live.length > 1 ? ringIn(p, live[1]) : 9;
    U.show.value += ((on && live.length && p.tube > .25 ? 1 : 0) - U.show.value) * (1 - Math.exp(-12 * dt)); beatRing.visible = U.show.value > .01 || U.flash.value < .5; beatRing.position.copy(me.g.position); beatRing.scale.setScalar(1 + sideK * .8);
  }
  {
    const cs = -z, tight = (tr.tight(cs - 5) + tr.tight(cs) + tr.tight(cs + 6)) / 3, ahead = 16 - tight * 9, tx = (p && mode !== 'home' ? p.x : 0) * .62; camX += (tx - camX) * (1 - Math.exp(-6 * dt));
    hm += ((mode === 'home' ? 1 : 0) - hm) * (1 - Math.exp(-3 * dt)); const wide = cam.aspect > 1, L1 = (a, b) => a + (b - a) * hm, back = L1(12.5, 7.6) + boost * 1.6 + punch * 1.8 , sh = calm || !p ? 0 : boost * .07 + punch * .2; at(camX + Math.sin(now * .043) * sh + Math.sin(now * .071) * sh * .6, cs - back * (1 - tight * .2), (L1(7.4, 3.5) - boost * .9) * (1 - tight * .18) + Math.sin(now * .057 + 2) * sh, cam.position); cam.up.set(0, 1, 0).applyQuaternion(tr.quat(cs - 3, qt)); cam.lookAt(at(camX * .9, cs + ahead, L1(wide ? -1.4 : .2, wide ? .1 : 1.6) + tight * .8, tan));
    const sc = p && mode !== 'home' && !calm ? tr.side(cs) : null; sideK = sc ? ease((cs - sc.a + 8) / 32) * ease((sc.b + 4 - cs) / 38) : 0; if (sideK > 0) { qr.copy(cam.quaternion); tmp.copy(cam.position); cam.position.copy(sc.eye); cam.up.set(0, 1, 0); cam.lookAt(tan.lerpVectors(sc.c, me.g.position, .3).add(pv.set(0, wide ? -7 : -3, 0))); cam.position.lerpVectors(tmp, sc.eye, sideK); cam.quaternion.slerpQuaternions(qr, qt.copy(cam.quaternion), sideK); } // 翻滚圈：镜头滑到圈外看全景 cam.rotateZ(calm ? 0 : (camX - tx) * .035 - .02 + Math.sin(now * .037) * punch * .012);
  }
  { // 圆台：镜头升到斜上方看全台面，进洞后跟着球落回赛道
    const b = G?.tb, near = p && mode !== 'home' && !G.holed && G.spot !== undefined && G.spot - p.s < 230, on = b && b.phase !== 'sink'; tableK = clamp(tableK + (on || near ? dt * 1.5 : -dt * (b ? .9 : 2.6)), 0, 1); tableCam = clamp(tableCam + (on ? dt / 1.05 : -dt / .95), 0, 1); if (mode === 'home' || !p) tableK = tableCam = 0;
    if (tableCam > 0) { const e = ease(tableCam), tv = Math.tan(cam.fov * Math.PI / 360), wide = cam.aspect > 1, D = Math.max(12.9 / (tv * cam.aspect) + 1.6, wide ? 29 : 24), y = table.g.rotation.y, tilt = wide ? 1.04 : 1.16, lean = b?.phase === 'aim' && table.pull ? table.pull.x * table.pull.k * .9 : 0; qr.copy(cam.quaternion); tmp.copy(cam.position); tan.set(lean + table.ball.x * .06, 0, wide ? -.8 : -4.6).applyAxisAngle(UP, y).add(table.g.position); cam.position.set(lean * 1.6 + Math.sin(now * .0005) * .5, Math.sin(tilt) * D, Math.cos(tilt) * D - .6).applyAxisAngle(UP, y).add(table.g.position); cam.position.x += Math.sin(now * .05) * punch * .3; cam.up.copy(UP); cam.lookAt(tan); const eye = tan.copy(cam.position); qt.copy(cam.quaternion); cam.position.lerpVectors(tmp, eye, e); cam.quaternion.slerpQuaternions(qr, qt, e); }
  }
  { const wide = cam.aspect > 1, to = shelf.on && mode === 'home' ? wide ? -21 : -3 : mode === 'home' || !p ? 0 : G.tb && G.tb.phase !== 'sink' ? wide ? 11 : 15 : sorting() ? wide ? 13 : 21 : 0; drop += (to - drop) * (1 - Math.exp(-5 * dt)); } // 要用手划的玩法，画面整体往下挪，拇指够得着
  tight += ((p && mode === 'race' && !calm ? { rest: 1, roll: .35 }[cueAt(Math.floor(G.mt / G.bt))] ?? 0 : 0) - tight) * (1 - Math.exp(-11 * dt)); // 变密之前，镜头和判定框一起收一下
  const zoom = p && mode !== 'home' && p.phase === 'run' && G.up && G.kind !== 'air' && !G.tb ? clamp(1 - (G.gateS + z - 16) / 60, 0, 1) * (1 - slowK) : 0, f = innerFov * (1 - zoom * .14 + slowK * -.1) * (1 - hm * .22) * (1 - tight * .1) + (calm ? 0 : boost * 10 + punch * 8); fov += (f - fov) * (1 - Math.exp(-9 * dt)); cam.fov = fov; cam.setViewOffset(100 * cam.aspect, 100, 0, (1 - hm) * (cam.aspect > 1 ? 17 : 5 + clamp((cam.aspect - .46) * 40, 0, 4)) - drop, 100 * cam.aspect, 100); cam.updateProjectionMatrix(); // 把球往上挪一点，给题目让出地方；屏幕越矮挪得越多
  sky.position.copy(cam.position); beatRing.quaternion.copy(cam.quaternion);
  table.draw(dt, now, mode === 'home' ? 0 : tableK, G?.tb ? G.tb.phase : 'far', cam, G?.tb?.touched || !!G?.tb?.drag);
  const z1 = z; { const z = p && mode !== 'home' && G.kind === 'sort' && !p.free && p.phase === 'run' ? G.sort : null, U = splitM.uniforms, k = z ? 1 : 0; U.k.value += (k - U.k.value) * (1 - Math.exp(-(k ? 9 : 4) * dt)); U.t.value = now * .001; U.s0.value = -(z1); U.far.value = z ? Math.min(260, U.far.value + dt * 210) : U.k.value < .03 ? 0 : U.far.value; for (const c of chunks) c.split.visible = U.k.value > .02; // 路面一分为二
    if (p && mode !== 'home') sorter.draw(dt, now, cam, me.g.position, G.sort ? { cur: G.sort.i, at: G.sort.at.map(a => a - G.sort.t), pull: G.sort.touched ? G.sort.pull : Math.sin(G.sort.t / G.sort.beat * Math.PI / 2) * .3 * clamp(G.sort.t - .6, 0, 1), beat: G.sort.t / G.sort.beat % 1, head: (cam.aspect > 1 ? 96 : 132) / canvas.clientHeight, tight } : { cur: 9, at: [], pull: 0, beat: 1, head: .15 }, onSort); if (z) { const y = Math.round((1 - sorter.base) * 50 * canvas.clientHeight / 100); if (y !== cardY) $('card').style.setProperty('--y', (cardY = y) + 'px'); } } // 题目紧贴在字牌下面
  if (G?.tb && G.tb.phase !== 'sink') { cam.updateMatrixWorld(); table.sign(1, tmp).project(cam); const y = Math.round((1 - tmp.y) / 2 * canvas.clientHeight); if (tableCam > .4) { if (y !== cardY) $('card').style.setProperty('--y', (cardY = y) + 'px'); $('card').classList.remove('wait'); } } // 进洞题的题目坐在答案牌上面
  const so = calm ? 0 : clamp((speed - 45) / 34, 0, 1) * (.22 + boost * .4 + heat * .25); streak.material.opacity += (so - streak.material.opacity) * (1 - Math.exp(-7 * dt)); streak.visible = streak.material.opacity > .02;
  if (streak.visible) { const low = 1 - tr.tight(-z + 10) * .5; sl.forEach((a, i) => { a[2] -= speed * 1.6 * dt; if (a[2] < 0) a[2] += 90; const S = a[2] - z - 14; mat4.compose(at(camX + a[0], S, a[1] * low, tmp), tr.quat(S, qt), tan.set(1, 1, 7 + boost * 20)); streak.setMatrixAt(i, mat4); }); streak.instanceMatrix.needsUpdate = true; }
  if (mode === 'race') {
    [...$('dots').children].forEach((e, i) => { e.style.transform = `translateX(${(clamp((i < 4 ? G.ai[i].s : e.className === 'foe' ? Math.max(0, gs) : p.s) / FIN, 0, 1) * 100).toFixed(1)}%)`; });
    if (G.duel) palTag(now, p);
    if (G.shown !== G.combo) { G.shown = G.combo; const c = $('combo'); c.textContent = G.combo > 1 ? `连对${G.combo}` : ''; c.className = ''; void c.offsetWidth; c.className = 'pop'; } $('hud').style.setProperty('--heat', heat.toFixed(2));
    if (G.shownScore !== G.score) { G.shownScore += Math.ceil((G.score - G.shownScore) * Math.min(1, dt * 9)); text($('score'), G.shownScore); }
    if (p.phase === 'run' && !p.free) $('hud').style.setProperty('--left', (G.kind === 'slow' ? clamp(1 - G.slowT / G.readT, 0, 1) : clamp((G.gateS - p.s) / (G.kind === 'air' ? G.gateS - G.leapS : (DOOR + .3) * (p.base + 4) * G.k), 0, 1)).toFixed(3)); $('hud').style.setProperty('--slowk', slowK.toFixed(2)); // 题目下面那条线：还剩多少时间
    text($('rank'), G.rank); text($('clock'), fmt(G.time));
    if (p.phase === 'run' && !p.free && p.sel !== null) $('answers').children[p.sel].style.setProperty('--b', G.soft ? 1 : clamp((p.v - V0) / (VMAX - V0) / .95, 0, 1).toFixed(2)); else if (aiming() && G.aimed && G.aimB) $('answers').children[p.lane].style.setProperty('--b', clamp((G.mt - G.aimM) / (G.aimB * G.bt - G.aimM), 0, 1).toFixed(2)); // 停住多久了，踏板就涨多满
    $('hud').style.setProperty('--slip', p.phase === 'run' ? p.slipT.toFixed(2) : 0); $('hud').classList.toggle('ready', p.phase === 'run' && p.slipT >= 1);
  }
  fx.u.boost.value = boost; fx.u.rain.value += ((G?.hue > 0 ? 1 : clamp((heat - .3) * 1.5, 0, 1)) - fx.u.rain.value) * (1 - Math.exp(-5 * dt)); fx.ribbon.visible = me.g.visible; me.trail.visible = false;
  fx.update(G?.tb ? dt : wdt, me.g.position, G && (G.count > 0 || mode !== 'race') ? 0 : 9 + boost * 95 + heat * 80 + (p ? Math.min(40, Math.abs(p.vx) * 1.6) + (p.in > .09 ? 60 : 0) : 0), speed, canvas.height); if (night() && mode !== 'over' && Math.random() < dt * .7) fx.send(cam.position, Math.random() * 60 - 20, 26 + Math.random() * 12, -82, -46, -20, -speed * .8, 0, 1.1, 3.2, 1); // 深夜有流星
  tmp.copy(me.g.position).project(cam); pOut.uniforms.ctr.value.set(tmp.x * .5 + .5, tmp.y * .5 + .5); pOut.uniforms.rad.value = calm ? 0 : (clamp(boost - .3, 0, 1) * .16 + punch * .12) * (1 - sideK * .9) * (sorting() ? .15 : 1); pOut.uniforms.asp.value = cam.aspect; pOut.uniforms.slow.value = slowK;
  render();
  if (mode === 'home') { tmp.copy(me.g.position).project(cam); const r0 = RB / Math.tan(cam.fov * Math.PI / 360) / cam.position.distanceTo(me.g.position) * 50; const css = `--x:${(tmp.x * 50 + 50).toFixed(2)}%;--y0:${(50 - tmp.y * 50).toFixed(2)}%;--r0:${r0.toFixed(2)}cqh`; if (css !== homeCss) $('home').style.cssText = homeCss = css; }
};

/* ---------- 后期：柔光、边缘泛白 ---------- */
const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), qs = new T.Scene(), qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; qs.add(quad);
const vs = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }', pass = (fs, u) => new T.ShaderMaterial({ vertexShader: vs, fragmentShader: 'varying vec2 v;\n' + fs, uniforms: u, depthTest: false, depthWrite: false });
const canPost = !!R.extensions.get('EXT_color_buffer_float') || !!R.extensions.get('EXT_color_buffer_half_float'), half = { type: T.HalfFloatType, depthBuffer: false };
const rt = { main: new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 }), a: new T.WebGLRenderTarget(4, 4, half), b: new T.WebGLRenderTarget(4, 4, half), c: new T.WebGLRenderTarget(4, 4, half), d: new T.WebGLRenderTarget(4, 4, half) };
const tx = () => ({ value: null }), pBright = pass('uniform sampler2D t; void main(){ vec4 p = texture2D(t, v); vec3 c = min(p.rgb, vec3(3.)) * clamp(p.a, 0., 1.); float m = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(.62, 1.15, m), 1.); }', { t: tx() });
const pBlur = pass('uniform sampler2D t; uniform vec2 d; void main(){ vec3 c = texture2D(t, v).rgb * .227; c += (texture2D(t, v + d * 1.385).rgb + texture2D(t, v - d * 1.385).rgb) * .316; c += (texture2D(t, v + d * 3.231).rgb + texture2D(t, v - d * 3.231).rgb) * .0703; gl_FragColor = vec4(c, 1.); }', { t: tx(), d: { value: new T.Vector2() } });
const pOut = pass(`uniform sampler2D t, g1, g2; uniform vec2 ctr; uniform float rad, asp, slow;
void main(){ vec2 c = v - .5; float q = dot(c, c); vec2 s = c * q * .006;
  vec3 k = vec3(texture2D(t, v + s).r, texture2D(t, v).g, texture2D(t, v - s).b);
  if (rad > .004) { // 径向拉丝：离球越远拖得越长，两端分出一点彩边
    vec2 d = v - ctr; float m = smoothstep(.16, .62, length(d * vec2(min(asp, 1.) + .35, 1.))) * (1. - .92 * smoothstep(.0, -.1, d.y) * smoothstep(.34, .1, abs(d.x) * asp / max(.6, -d.y * 1.7))), j = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453); vec3 a = vec3(0.), w = vec3(0.);
    if (m > .01) { for (int i = 0; i < 9; i++) { float x = (float(i) + j) / 9.; vec3 h = vec3(.35 + x, 1., 1.35 - x); a += min(texture2D(t, v - d * rad * m * x).rgb, vec3(2.)) * h; w += h; } k = mix(k, a / w, min(1., m * 1.6)); } }
  vec3 g = clamp(texture2D(g1, v).rgb * .16 + texture2D(g2, v).rgb * .22, 0., 1.); k = 1. - (1. - clamp(k, 0., 1.)) * (1. - g); // 柔光
  k = mix(k * 12.92, 1.055 * pow(max(k, vec3(1e-5)), vec3(1. / 2.4)) - .055, step(.0031308, k));
  float l = dot(k, vec3(.3, .59, .11)); k = mix(vec3(l), k, 1.22 - slow * .75 * smoothstep(.02, .2, dot((v - ctr) * vec2(asp, 1.), (v - ctr) * vec2(asp, 1.)))); k = mix(k, k * vec3(.86, .8, 1.) + vec3(.05, .03, .09), slow * .55 * smoothstep(.03, .3, q)); k = mix(k, vec3(1., .93, .96), smoothstep(.2, .7, q) * .35); gl_FragColor = vec4(k, 1.); }`, { t: tx(), g1: tx(), g2: tx(), ctr: { value: new T.Vector2(.5, .5) }, rad: { value: 0 }, asp: { value: 1 }, slow: { value: 0 } });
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
  innerFov = clamp(2 * Math.atan(Math.tan(26 * Math.PI / 180) / cam.aspect) * 180 / Math.PI, cam.aspect > 1 ? 66 : 50, 92); // 保证三条车道都进画面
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
  $('home').classList.toggle('duel', !!rival); if (rival) { $('vsTime').textContent = fmt(rival.time); $('vsBall').style.setProperty('--c1', TINTS[friendTint(rival)][1]); }
  $('subName').textContent = nameOf(subNow()); $('prev').textContent = nameOf(near7(-1)); $('next').textContent = nameOf(near7(1));
  $('slow').setAttribute('aria-pressed', save.slow); $('mute').setAttribute('aria-pressed', save.sound);
  const b = save.best[bestKey()], d = today(), due = Object.entries(save.wrong).filter(([id, w]) => w.due <= d && (save.sub === 'mix' || id.startsWith(save.sub))).length;
  const lv = levelOf(save.xp), pool = BANK.filter(q => save.sub === 'mix' || q.sub === save.sub), known = pool.filter(q => save.right[q.id] > 0).length; $('lvName').innerHTML = `${lv.title}<small>${lv.high} 米</small>`; $('climb').style.setProperty('--p', Math.min(1, (lv.n - 1 + lv.left / lv.need) / (SKY.length - 1))); $('climb').innerHTML = SKY.map((_, i) => { const b = LOOKS.find(l => l.lv === i + 1); return `<i class="${i + 1 === Math.min(lv.n, SKY.length) ? 'me' : i + 1 < lv.n ? 'got' : ''}${b ? ' ball' : ''}"${b ? ` style="--c1:${TINTS[b.tint][1]}"` : ''}></i>`; }).join(''); $('nextUp').textContent = nextUpText(lv); $('known').textContent = known ? `已掌握 ${known}/${pool.length} 题` : ''; $('ball').lastElementChild.textContent = lookAt(save.skin).name;
  $('best').textContent = due ? `${due} 道错题` : b ? `最好 ${fmt(b.time)}` : '';
};
const faceBall = () => { const t = TINTS[tintFor(look())]; fx.colors(t[1], t[2]); if (me) dressMe(false); };
/* 选球：球排成一排，左右滑，停在中间的就是选中的；下面一排颜色 */
const shelf = {
  on: false, at: 0, to: 0, off: 0, items: [], list: [],
  open() {
    this.on = true; this.list = LOOKS.filter(l => l.key !== 'cat' || save.cat); this.items.forEach(b => b.g.visible = false); this.to = this.at = Math.max(0, this.list.indexOf(lookAt(save.skin))); $('home').classList.add('dressing'); this.show();
  },
  item(i) { // 滑到附近才造，不一次造一堆
    let b = this.items[i]; if (!b) { const g = new T.Group(), sh = add(new T.PlaneGeometry(3.6, 3.6), basic({ map: shadowT, transparent: true, depthWrite: false }), g); sh.rotation.x = -Math.PI / 2; sh.position.y = -RB + .06; b = this.items[i] = { g, sh, model: makeModel(g) }; scene.add(g); }
    const l = this.list[i]; b.model.wear(l.key, tintFor(l.key)); b.model.lock(!hasLook(l)); return b;
  },
  go(d) { const n = clamp(this.to + d, 0, this.list.length - 1); if (n === this.to) return; this.to = n; sfx.star(n % 5); buzz(8); this.show(); },
  paint(i) { const l = this.list[this.to]; (save.tint ||= {})[l.key] = i; persist(); sfx.pick(); buzz(10); this.item(this.to); faceBall(); fx.ring(me.g.position, 4, .45); fx.burst(me.g.position, 26, { power: 7, kind: -1 }); this.show(); },
  show() {
    const l = this.list[this.to], ok = hasLook(l), n = $('dName'); if (ok && l.key !== save.skin) { save.skin = l.key; persist(); faceBall(); } text(n, l.name); n.className = ''; void n.offsetWidth; n.className = 'pop'; $('dLock').hidden = ok; $('dLock').lastElementChild.textContent = l.lv ? `${l.lv * (l.lv - 1) * 150} 米` : '全对';
    $('tints').className = ok && !l.fixed ? '' : 'off'; [...$('tints').children].forEach((b, i) => b.setAttribute('aria-pressed', i === tintFor(l.key))); text($('dOk'), ok ? '就用它' : '返回'); $('dOk').className = ok ? 'go' : '';
  },
  close() { this.on = false; this.items.forEach(b => b.g.visible = false); $('home').classList.remove('dressing'); hop = 1; hopDir = 1; faceBall(); if (!rival) dressGhost(null); refreshHome(); },
  draw(dt, now) {
    this.at += (this.to - this.at) * (1 - Math.exp(-11 * dt)); me.show(false); ghostBall.show(false); cam.updateMatrixWorld(); at(0, homeS, RB, tmp); { const far = tmp.distanceTo(cam.position); this.off += (-tmp.project(cam).x * far * Math.tan(cam.fov * Math.PI / 360) * cam.aspect - this.off) * .3; } // 路在拐弯，球一直摆在屏幕正中
    this.list.forEach((l, i) => { const k = i - this.at, a = Math.abs(k), near = a < 2.3; let b = this.items[i]; if (!near) { if (b) b.g.visible = false; return; } b ||= this.item(i); const e = ease(Math.min(1, a)), h = (1 - e) * (.5 + Math.sin(now * .0024) * .1); b.g.visible = true; at(this.off + k * 2.85, homeS + e * 1.6, RB * (1 - .24 * e) + h + Math.max(0, a - 1) * .5, b.g.position); tr.quat(homeS, b.g.quaternion); b.g.scale.setScalar(1 - .24 * e); b.sh.position.y = -RB + .06 - h; roll(b.model, 1.5 * (1 - e * .7), 0, dt); });
  },
};
const turnTo = d => { save.sub = near7(d); persist(); hop = 1; hopDir = d; homeX = d * 1.6; paintSky(skyOf(save.sub)); faceBall(); refreshHome(); const n = $('subName'); n.className = ''; void n.offsetWidth; n.className = d > 0 ? 'fromR' : 'fromL'; wakeAudio(); sfx.pick(); buzz(8); };
const goHome = () => { music.hush(); mode = 'home'; $('pal').hidden = true; G = null; sorter.clear(); splitM.uniforms.k.value = 0; wear = null; zoo.hide(); finishG.visible = false; layTrack(makeTrack(['bend'], true)); $('hud').hidden = $('over').hidden = $('pause').hidden = true; $('home').hidden = false; homeS = 0; homeOut = false; canvas.style.opacity = 1; paintSky(skyOf(subNow())); dressGhost(rival); faceBall(); refreshHome(); };
const pause = () => { if (mode === 'race') { music.hush(); mode = 'pause'; $('pause').hidden = false; } };
$('prev').onclick = () => turnTo(-1); $('next').onclick = () => turnTo(1);
let hx = null, swiped = false; // 首页左右滑选球，点球出发
$('home').onpointerdown = e => { hx = e.clientX; swiped = false; }; $('home').onpointerup = e => { if (hx === null) return; const d = e.clientX - hx; hx = null; if (shelf.on) { if (e.target.closest('button:not(#start)')) return; const w = canvas.clientWidth, k = (e.clientX - canvas.getBoundingClientRect().left) / w; swiped = true; return shelf.go(Math.abs(d) > 30 ? (d < 0 ? 1 : -1) : k < .3 ? -1 : k > .7 ? 1 : 0); } if (rival) return; if (Math.abs(d) > 36) { swiped = true; turnTo(d < 0 ? 1 : -1); } };
$('slow').onclick = () => { save.slow = !save.slow; persist(); refreshHome(); };
$('mute').onclick = () => { save.sound = !save.sound; persist(); wakeAudio(); refreshHome(); sfx.pick(); };
$('ball').onclick = () => { wakeAudio(); sfx.pick(); shelf.open(); };
$('dOk').onclick = () => { sfx.pick(); buzz(10); shelf.close(); }; $('tints').innerHTML = TINTS.map(([n, a, b], i) => `<button data-i="${i}" aria-label="${n}" style="--c1:${a};--c2:${b}"></button>`).join('');
$('tints').onclick = e => { const i = e.target.dataset.i; if (i !== undefined) shelf.paint(+i); };
$('start').onclick = () => { if (!swiped && !shelf.on) startRace(); }; $('again').onclick = startRace; $('back').onclick = $('quit').onclick = () => { if (rival) dropRival(); goHome(); };
$('pauseBtn').onclick = pause; $('resume').onclick = () => { $('pause').hidden = true; last = performance.now(); mode = 'race'; };
let press = null; // 踏板：点一下选定，再点一下是加注；按着左右滑只是挪球，往上滑是跃起
[...$('answers').children].forEach((b, i) => {
  b.onpointerdown = e => { e.preventDefault(); b.setPointerCapture?.(e.pointerId); if (!G) return; if (G.count > 0) return early(i); if (sorting()) return void slide.down(e); press = { y: e.clientY }; if (gliding()) bub.down(e, i); };
  b.onpointermove = e => { slide.move(e); bub.move(e); if (press && press.y - e.clientY > 36 && !bub.moved) { press = null; bub.hit = true; jump(); } };
  b.onpointerup = e => { if (bub.up(e)) return void (press = null); slide.up(e); press = null; }; b.onpointercancel = () => { slide.off(); bub.off(); press = null; };
  b.onclick = e => { if (e.detail === 0 && G && mode === 'race') G.p.sel === i ? bet() : choose(i); }; // 键盘和读屏
});
$('dash').onclick = () => spend('dash'); $('cut').onclick = () => spend('cut');
let knock = 0, knockAt = 0; $('title').onclick = e => { const t = e.timeStamp; knock = t - knockAt < 1200 ? knock + 1 : 1; knockAt = t; hop = .5; if (knock >= 5) { knock = 0; const all = ['', 'cat', ...(save.gold ? ['gold'] : [])]; save.skin = all[(all.indexOf(save.skin) + 1) % all.length]; if (save.skin === 'cat') save.cat = 1; persist(); sfx.egg(); fx.ring(me.g.position, 6, .6); fx.burst(me.g.position, 40, { power: 9, kind: -1 }); faceBall(); refreshHome(); hop = 1; } };
let down = null; // 画面上点左中右，或左右滑，也能换道
canvas.onpointerdown = e => {
  if (mode !== 'race' || !G) return; const r = canvas.getBoundingClientRect(), side = clamp((e.clientX - r.left) / r.width * 3 | 0, 0, 2); if (G.count > 0) return early(side); if (G.p.phase === 'tube') { canvas.setPointerCapture?.(e.pointerId); return bub.down(e); }
  if (sorting()) { canvas.setPointerCapture?.(e.pointerId); return void slide.down(e); }
  if (G.tb) { const b = G.tb, a = b.phase === 'aim' && onTable(e, V()); if (a) { canvas.setPointerCapture?.(e.pointerId); b.drag = a; b.tick = 0; } return; }
  if (zoo.on && !zoo.played) { const a = zoo.on, hit = tmp.copy(a.root.position).project(cam), size = a.size * 2.2 / (cam.position.distanceTo(a.root.position) * Math.tan(cam.fov * Math.PI / 360)), dx = ((e.clientX - r.left) / r.width * 2 - 1 - hit.x) * cam.aspect, dy = 1 - (e.clientY - r.top) / r.height * 2 - hit.y; if (hit.z < 1 && dx * dx + dy * dy < size * size) { zoo.poke(); fx.burst(a.root.position, 60, { power: 16, vz: 0, kind: -1, gold: true, size: 1.6, g: 6, life: 1.5 }); if (a.id === 'whale') { gain(FULL); egg('whale', '云鲸'); } else { gain(2); sfx.poke(); buzz(15); score(80, a.name); } return; } } // 点到天上的动物，它翻个跟头送你星星
  for (const m of neon.filter(m => m.userData.cat && m.parent.visible && m.position.distanceTo(cam.position) < 200)) { const a = tmp.copy(m.position).project(cam); if (!G.catDone && a.z < 1 && Math.abs((e.clientX - r.left) / r.width * 2 - 1 - a.x) < .2 && Math.abs(1 - (e.clientY - r.top) / r.height * 2 - a.y) < .14) { G.catDone = true; wear = 'cat'; dressMe(false); fx.colors(...TINTS[tintFor('cat')].slice(1)); fx.burst(me.g.position, 40, { power: 10, vz: -G.p.v, kind: -1 }); kick(.5, 2); egg('cat', '招财猫'); return; } } // 点亮路边的猫招牌
  down = [e.clientX, e.clientY]; if (gliding()) { canvas.setPointerCapture?.(e.pointerId); bub.down(e); }
};
canvas.onpointermove = e => { if (!G) return;
  if (G.tb) { const b = G.tb; if (b.drag && b.phase === 'aim') { const a = onTable(e, pull0); if (a) { const k = table.aim(a.x - b.drag.x, a.z - b.drag.z); if (Math.abs(k - b.tick) > .1) { b.tick = k; sfx.pull(k); buzz(4); } } } return; } // 往后拉
  slide.move(e); bub.move(e);
  if (down && down[1] - e.clientY > 40 && Math.abs(e.clientX - down[0]) < 60) { down = null; bub.hit = true; jump(); } };
canvas.onpointercancel = () => { slide.off(); bub.off(); down = null; if (G?.tb) { G.tb.drag = null; table.drop(); } };
canvas.onpointerup = e => { if (bub.up(e)) return void (down = null); if (G?.tb) { if (G.tb.drag) { G.tb.drag = null; if (G.tb.phase === 'aim') fling(); } return; } if (G?.sort?.id === e.pointerId) { down = null; return slide.up(e); } down = null; };
addEventListener('keydown', e => { if (e.repeat && !G?.tb) return; if (mode === 'home' && e.key.startsWith('Arrow')) return (shelf.on ? shelf.go : turnTo)(e.key === 'ArrowLeft' ? -1 : 1); if (mode === 'race' && G.count > 0 && e.key !== 'Escape') return early({ ArrowLeft: 0, ArrowRight: 2 }[e.key] ?? null); if (mode === 'race' && G.p.phase === 'tube' && e.key !== 'Escape') { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { G.steered = true; return bub.to(clamp(G.p.lane + d, 0, 2)); } return tapTube(); } if (mode === 'race' && G.tb && e.key !== 'Escape') { if (G.tb.phase !== 'aim') return; if (e.key.startsWith('Arrow') && e.key !== 'ArrowUp') { G.tb.touched = true; table.turn(e.key === 'ArrowLeft' ? -.08 : .08); } else if ('123'.includes(e.key)) { table.toward(+e.key - 1); fling(); } else if (table.pull) fling(); return; } if (e.key === 'ArrowUp') jump(); else if ('123'.includes(e.key)) G?.p.sel === +e.key - 1 ? bet() : choose(+e.key - 1); else if (e.key === 'ArrowLeft' && G) choose(clamp(G.p.lane - 1, 0, 2), true); else if (e.key === 'ArrowRight' && G) choose(clamp(G.p.lane + 1, 0, 2), true); else if (e.key === 'Escape') pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
document.addEventListener('contextmenu', e => e.preventDefault());

/* ---------- 影子赛：下战书、接战书 ---------- */
const dropRival = () => { rival = null; try { history.replaceState(null, '', location.pathname + location.search); } catch { /* 有的壳不让改地址 */ } };
const readDare = () => { const m = /duel-([0-9A-Za-z-]+)/.exec(location.hash), d = m && unpack(m[1], BANK); if (!d) return false; rival = d; return true; };
const siteOf = () => document.querySelector('meta[name=share-base]')?.content || location.href.split('#')[0];
let dareUrl = '';
const poster = url => { // 战书图片：这一刻的赛道、成绩、二维码
  const w = 1080, h = 1500, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), F = (n, t, x, y, col, al = 'center', line = 14) => { g.font = `900 ${n}px ${FS}`; g.textAlign = al; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; g.lineWidth = line; g.strokeStyle = '#ffffff'; g.strokeText(t, x, y); g.fillStyle = col; g.fillText(t, x, y); };
  const bg = g.createLinearGradient(0, 0, 0, h); [[0, '#ffd3e6'], [.55, '#fff3f8'], [1, '#e2d2ff']].forEach(a => bg.addColorStop(...a)); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  render(); const sw = canvas.width, sh = canvas.height, k = Math.max(w / sw, 960 / sh), dw = sw * k, dh = sh * k; g.save(); g.beginPath(); g.rect(0, 0, w, 960); g.clip(); g.drawImage(canvas, (w - dw) / 2, clamp(450 - dh * .52, 960 - dh, 0), dw, dh); g.restore();
  const fade = g.createLinearGradient(0, 560, 0, 962); fade.addColorStop(0, '#fff3f800'); fade.addColorStop(1, '#fff3f8'); g.fillStyle = fade; g.fillRect(0, 560, w, 402); const hi = g.createLinearGradient(0, 0, 0, 300); hi.addColorStop(0, '#fff3f8e0'); hi.addColorStop(1, '#fff3f800'); g.fillStyle = hi; g.fillRect(0, 0, w, 300);
  F(88, '极速过账', w / 2, 132, '#c92f70'); F(230, '来追我', w / 2, 830, '#c92f70', 'center', 34); const f = G.final, left = 72;
  F(188, fmt(f.time), left, 1130, '#e8641c', 'left', 26); F(50, `${nameOf(KEYS[f.sub])}　第${f.rank}名`, left + 6, 1222, '#5a2347', 'left'); F(50, `${f.log.length} 题对 ${f.log.filter(l => l[1]).length}`, left + 6, 1300, '#5a2347', 'left');
  f.log.forEach(([, ok], i) => { const x = left + 24 + i % 9 * 54, y = 1362 + (i / 9 | 0) * 54, r = g.createRadialGradient(x - 6, y - 7, 1, x, y, 20); r.addColorStop(0, '#fff'); r.addColorStop(.5, ok ? '#ffc45e' : '#b99cf5'); r.addColorStop(1, ok ? '#f29a4e' : '#8a63dc'); g.fillStyle = r; g.beginPath(); g.arc(x, y, 19, 0, 7); g.fill(); });
  const M = qrOf(url), n = M?.length, box = 452, x0 = w - box - 52, y0 = 998; if (M) { g.save(); g.shadowColor = '#c2407a50'; g.shadowBlur = 40; g.shadowOffsetY = 12; g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x0, y0, box, box, 44); g.fill(); g.restore(); const u = Math.floor((box - 44) / n), o = (box - u * n) / 2; g.fillStyle = '#4a1238'; M.forEach((row, y) => row.forEach((v, x) => { if (v) g.fillRect(x0 + o + x * u, y0 + o + y * u, u, u); })); }
  return c;
};
const dare = () => { // 把这一局变成战书
  if (!G?.final) return; sfx.pick(); buzz(10); dareUrl = siteOf() + '#duel-' + pack(G.final); $('dareImg').src = poster(dareUrl).toDataURL('image/jpeg', .9); $('dareLink').value = dareUrl; $('dareLink').hidden = true; $('copy').textContent = '复制链接'; $('send').hidden = !navigator.share; $('copy').className = navigator.share ? '' : 'go'; $('dareBox').hidden = false; $('copy').focus({ preventScroll: true });
};
$('dare').onclick = dare; $('dareX').onclick = () => { $('dareBox').hidden = true; };
$('send').onclick = () => navigator.share({ title: '极速过账', text: `我跑了 ${fmt(G.final.time)}，来追我`, url: dareUrl }).catch(() => { /* 对方点了取消 */ });
$('copy').onclick = async () => { try { await navigator.clipboard.writeText(dareUrl); $('copy').textContent = '已复制'; sfx.gold(); } catch { const e = $('dareLink'); e.hidden = false; e.focus(); e.select(); } }; // 不让自动复制，就把链接摆出来
$('vsX').onclick = () => { dropRival(); sfx.pick(); goHome(); };
addEventListener('hashchange', () => { if (readDare() && mode !== 'race') goHome(); });
readDare();

if (save.rule !== 5) { save.best = {}; save.rule = 5; } // 玩法和赛道长度变了，旧成绩没法比，清一次
for (const m of [save.wrong, save.seen, save.right]) for (const id in m) if (!BANK.some(q => q.id === id)) delete m[id]; // 换过题库，旧编号清掉
refreshHome(); paintSky(skyOf(subNow()));
await Promise.race([document.fonts.load('700 60px Race', '极速过账').catch(() => { }), new Promise(r => setTimeout(r, 3000))]);
makeNeon(); me = mkBall(); halo = makeHalo(me.g); dressMe(false); ghostBall = mkBall(true); dressGhost(rival);
rivalBalls = RIVALS.map(() => mkBall()); dressRivals(rival); signs.forEach((s, i) => paintSign(s, ['借方', '贷方', '平衡'][i]));
fit(); goHome(); { const off = []; scene.traverse(o => { if (!o.visible) { off.push(o); o.visible = true; } }); for (const s of signs) R.initTexture(s.t); render(); off.forEach(o => { o.visible = false; }); } // 先把所有着色器编译好，免得第一次出现时卡一下
 $('start').disabled = false; $('app').classList.add('ready'); requestAnimationFrame(t => { last = t; loop(t); });
if (location.hash.startsWith('#test')) window.game = { render, shelf, get halo() { return halo; }, get ghostBall() { return ghostBall; },  table, sorter, sendSide, fits, sorting, fling, dare, pack, unpack, findSpots, get rival() { return rival; }, get tableCam() { return tableCam; }, BANK, jobs, LEN, FIN, showQuestion, ask, nextUp, zoo, doors, pads, gate, chunks, me, get rivals() { return rivalBalls; }, get sideK() { return sideK; }, get tr() { return tr; }, get G() { return G; }, get mode() { return mode; }, fx, neon, kick, step, draw, choose, bet, jump, spend, tapTube, early, beatU, egg, get music() { return music; }, get ac() { return ac; }, sprinting, height, along, shout, get heat() { return heat; }, get slowK() { return slowK; }, move, cam, save, R, pickQuestions };
