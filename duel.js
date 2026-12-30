// 影子赛：把一局压成一小段字，放在网址的 # 后面。不经过任何服务器，对方打开就能跑同一条赛道、同一套题。
// 里面只有：种子、科目、快慢档、球的样子和颜色、名次、用时、分数、每道题的对错、每秒跑到哪。没有名字，也没有任何个人信息。
import { hash } from './rand.js';

const ABC = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-', B = 63, VER = 2, STEP = 2.5; // 只用字母、数字和短横线，放进网址不会被改写。STEP：路程记到几米
const put = (n, w) => { let s = ''; for (n = Math.max(0, Math.min(B ** w - 1, Math.round(n))); w--; n = Math.floor(n / B)) s = ABC[n % B] + s; return s; };
export const codeOf = id => hash('q1' + id) % 125000; // 题目的短编号。换过编号规则，旧战书就认不出题了
const sum = s => put(hash(s) % (B * B), 2);

/* r: { seed, sub, slow, skin, tint, rank, time, score, hole, log: [[题号, 对没对]], path: 每秒的路程 } */
export const pack = r => {
  let s = put(VER, 1) + put(r.seed, 6) + put(r.sub, 1) + put(r.skin * 2 + (r.slow ? 1 : 0), 1) + put(r.tint, 1) + put(r.rank, 1) + put(r.time * 10, 3) + put(r.score / 10, 3) + put(r.hole + 1, 1) + put(r.log.length, 1);
  for (const [id, ok] of r.log) s += put(codeOf(id) * 2 + (ok ? 1 : 0), 3);
  let at = 0; for (const p of r.path) { const n = Math.max(0, Math.min(B - 1, Math.round((p - at) / STEP))); s += ABC[n]; at += n * STEP; } // 每秒走几格，余数留给下一秒，误差不会越攒越大
  return s + sum(s);
};
export const unpack = (s, bank) => { // 认不出来就当没有这封战书
  if (!/^[0-9A-Za-z-]{24,400}$/.test(s) || sum(s.slice(0, -2)) !== s.slice(-2)) return null; s = s.slice(0, -2); let i = 0; const get = w => { let n = 0; while (w--) n = n * B + ABC.indexOf(s[i++]); return n; };
  const ver = get(1); if (ver < 1 || ver > VER) return null; const r = { seed: get(6), sub: get(1) }, k = get(1); Object.assign(r, { slow: !!(k & 1), skin: k >> 1, tint: ver > 1 ? get(1) : -1, rank: get(1), time: get(3) / 10, score: get(3) * 10, hole: get(1) - 1 }); const n = get(1), ids = new Map(bank.map(q => [codeOf(q.id), q.id]));
  r.log = Array.from({ length: n }, () => { const v = get(3); return [ids.get(v >> 1), !!(v & 1)]; }); r.path = []; let at = 0; while (i < s.length) r.path.push(at += get(1) * STEP); // 题库里已经没有的题，编号是 undefined
  return r.path.length > 10 && r.time > 10 && r.path.every(Number.isFinite) ? r : null;
};

/* ---------- 二维码：字节模式，纠错 L 档，按 ISO/IEC 18004 ---------- */
const EC = [0, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28], NB = [0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8]; // 各版本每块几个纠错字、分几块
const EXP = [], LOG = []; for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x = x << 1 ^ (x & 128 ? 285 : 0); } const mul = (a, b) => a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0;
const rawBits = v => { let n = (16 * v + 128) * v + 64; if (v > 1) { const k = Math.floor(v / 7) + 2; n -= (25 * k - 10) * k - 55; if (v > 6) n -= 36; } return n; };
const ecc = (data, n) => { const g = Array(n).fill(0); g[n - 1] = 1; for (let i = 0, r = 1; i < n; i++, r = mul(r, 2)) for (let j = 0; j < n; j++) { g[j] = mul(g[j], r); if (j + 1 < n) g[j] ^= g[j + 1]; } const out = Array(n).fill(0); for (const b of data) { const f = b ^ out.shift(); out.push(0); g.forEach((c, i) => out[i] ^= mul(c, f)); } return out; };
export const qr = text => {
  const bytes = [...new TextEncoder().encode(text)]; let v = 1, cap; for (; v <= 20; v++) { cap = (rawBits(v) >> 3) - EC[v] * NB[v]; if (bytes.length * 8 + (v < 10 ? 12 : 20) <= cap * 8) break; } if (v > 20) return null;
  const bits = []; const push = (n, w) => { for (let i = w - 1; i >= 0; i--) bits.push(n >> i & 1); }; push(4, 4); push(bytes.length, v < 10 ? 8 : 16); bytes.forEach(b => push(b, 8)); push(0, Math.min(4, cap * 8 - bits.length)); while (bits.length % 8) bits.push(0); for (let p = 236; bits.length < cap * 8; p ^= 253) push(p, 8);
  const words = []; for (let i = 0; i < bits.length; i += 8) words.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  const total = rawBits(v) >> 3, nb = NB[v], short = nb - total % nb, len = Math.floor(total / nb) - EC[v], blocks = []; for (let i = 0, k = 0; i < nb; i++) { const d = words.slice(k, k += len + (i < short ? 0 : 1)); blocks.push([d, ecc(d, EC[v])]); }
  const all = []; for (let i = 0; i <= len; i++) blocks.forEach(([d]) => { if (i < d.length) all.push(d[i]); }); for (let i = 0; i < EC[v]; i++) blocks.forEach(b => all.push(b[1][i]));
  const N = v * 4 + 17, M = Array.from({ length: N }, () => Array(N).fill(0)), F = M.map(r => r.map(() => false)), set = (x, y, d) => { if (x >= 0 && y >= 0 && x < N && y < N) { M[y][x] = d ? 1 : 0; F[y][x] = true; } };
  for (let i = 0; i < N; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [N - 4, 3], [3, N - 4]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const d = Math.max(Math.abs(x), Math.abs(y)); set(cx + x, cy + y, d !== 2 && d !== 4); }
  if (v > 1) { const k = Math.floor(v / 7) + 2, st = v === 32 ? 26 : Math.ceil((v * 4 + 4) / (k * 2 - 2)) * 2, pos = [6]; for (let p = N - 7; pos.length < k; p -= st) pos.splice(1, 0, p); pos.forEach((x, i) => pos.forEach((y, j) => { if (i === 0 && j === 0 || i === 0 && j === k - 1 || i === k - 1 && j === 0) return; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) set(x + a, y + b, Math.max(Math.abs(a), Math.abs(b)) !== 1); })); }
  const format = m => { let r = 1 << 3 | m, d = r; for (let i = 0; i < 10; i++) r = r << 1 ^ (r >> 9) * 1335; const f = (d << 10 | r) ^ 21522, b = i => f >> i & 1; for (let i = 0; i <= 5; i++) set(8, i, b(i)); set(8, 7, b(6)); set(8, 8, b(7)); set(7, 8, b(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, b(i)); for (let i = 0; i < 8; i++) set(N - 1 - i, 8, b(i)); for (let i = 8; i < 15; i++) set(8, N - 15 + i, b(i)); set(8, N - 8, 1); };
  format(0); if (v > 6) { let r = v; for (let i = 0; i < 12; i++) r = r << 1 ^ (r >> 11) * 7973; const f = v << 12 | r; for (let i = 0; i < 18; i++) { const a = N - 11 + i % 3, b = Math.floor(i / 3); set(a, b, f >> i & 1); set(b, a, f >> i & 1); } }
  let k = 0; for (let right = N - 1; right >= 1; right -= 2) { if (right === 6) right = 5; for (let t = 0; t < N; t++) for (let j = 0; j < 2; j++) { const x = right - j, y = (right + 1 & 2) === 0 ? N - 1 - t : t; if (!F[y][x] && k < all.length * 8) { M[y][x] = all[k >> 3] >> 7 - (k & 7) & 1; k++; } } }
  const MASK = [(x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2], flip = m => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!F[y][x] && MASK[m](x, y) === 0) M[y][x] ^= 1; };
  const cost = () => { let n = 0, dark = 0; for (let y = 0; y < N; y++) { for (const at of [i => M[y][i], i => M[i][y]]) { let run = 0, was = -1; for (let i = 0; i < N; i++) { const c = at(i); if (c === was) { if (++run === 5) n += 3; else if (run > 5) n++; } else { was = c; run = 1; } } } for (let x = 0; x < N; x++) { dark += M[y][x]; if (x && y && M[y][x] === M[y][x - 1] && M[y][x] === M[y - 1][x] && M[y][x] === M[y - 1][x - 1]) n += 3; } } return n + Math.floor(Math.abs(dark / N / N * 20 - 10)) * 10; };
  let best = 0, low = Infinity; for (let m = 0; m < 8; m++) { flip(m); format(m); const c = cost(); if (c < low) { low = c; best = m; } flip(m); } flip(best); format(best); return M;
};
