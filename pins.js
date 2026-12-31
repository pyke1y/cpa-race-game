// 圆台上的布局和碰撞，只算数，不管样子。台面坐标：x 向右，z 朝向镜头。
export const BALL = 1.15, HOLE = 1.85, WALL = 11.6, START = [0, 8]; // 球、洞、台边的半径；球从哪里出发
const DRAG = .55, ROUGH = 5, MAXV = 38, TURN = Math.PI * 2 / (8 * 60 / 123); // TURN：八拍转一圈，和配乐一起走
export const speedOf = k => k <= 0 ? 0 : 7 + (MAXV - 7) * k;
const both = a => a.flatMap(([x, z, ...r]) => x ? [[x, z, ...r], [-x, z, ...r]] : [[x, z, ...r]]); // 左右对称地摆
/* 四张台面。posts：柱子 [x, z, 半径, 怎么动]；bars：挡板 [x, z, 角度, 半长, 转多快]。
   动法：ring 绕圈的半径，slide 左右滑多远，at 从哪里开始。不动的东西都不挡直路，会动的只是一阵一阵地挡，所以三个洞总打得进 */
export const LAYOUTS = [
  { // 花瓣阵：一圈柱子围着三个洞
    holes: [[-6.4, -2.4], [0, -7], [6.4, -2.4]], posts: both([[2.75, -.9, .8], [3.5, -5.5, .95], [6.9, 2.3, .85], [7.4, -6, .7], [0, -10.1, .75]]), bars: [] },
  { // 双风车：两块挡板对着转
    holes: [[-6.9, -1.6], [0, -6.6], [6.9, -1.6]], posts: both([[3.9, -6.1, .9], [7.9, -5.4, .7], [6.6, 3.3, .75], [0, -9.8, .75]]), bars: [[2.9, -1.5, 0, 1.55, TURN], [-2.9, -1.5, 0, 1.55, -TURN]] },
  { // 卫星：两颗柱子绕着中间的洞转
    holes: [[-6.9, -1.2], [0, -5.8], [6.9, -1.2]], posts: [[0, -5.8, .62, { ring: 3.1, w: TURN, at: 0 }], [0, -5.8, .62, { ring: 3.1, w: TURN, at: Math.PI }], ...both([[2.35, 1.2, .75], [7.2, 3, .8]])], bars: [[7.3, -5.4, 52, 1.2, 0], [-7.3, -5.4, -52, 1.2, 0]] },
  { // 守门员：一根柱子在前面来回跑
    holes: [[-6.4, -2.6], [0, -7.2], [6.4, -2.6]], posts: [[0, 2.2, .85, { slide: 4.4, w: TURN, at: 0 }], ...both([[2.9, -1.5, .7], [7.2, 2, .75], [6.3, -7, .8], [0, -10.2, .7]])], bars: [[3.1, -5.2, 66, 1.05, 0], [-3.1, -5.2, -66, 1.05, 0]] },
];
export const build = L => [ // 摊平成一串碰撞体
  ...L.posts.map(([x, z, r, go]) => ({ bar: false, x, z, r, x0: x, z0: z, go, vx: 0, vz: 0, half: 0, a: 0, w: 0 })),
  ...L.bars.map(([x, z, deg, half, w]) => ({ bar: true, x, z, r: .38, half, a: deg * Math.PI / 180, a0: deg * Math.PI / 180, w, vx: 0, vz: 0 })),
];
export const moveAll = (list, t) => { for (const p of list) { if (p.w) p.a = p.a0 + p.w * t; const g = p.go; if (!g) continue; const q = g.w * t + g.at; if (g.ring) { p.x = p.x0 + Math.cos(q) * g.ring; p.z = p.z0 + Math.sin(q) * g.ring; p.vx = -Math.sin(q) * g.ring * g.w; p.vz = Math.cos(q) * g.ring * g.w; } else { p.x = p.x0 + Math.sin(q) * g.slide; p.vx = Math.cos(q) * g.slide * g.w; } } };
/* 滚一小步。真打和画瞄准线用的是同一段，所以线指到哪，球就到哪 */
export const roll = (b, h, list, holes) => {
  let hit = null; const v = Math.hypot(b.vx, b.vz); if (v > 0) { const k = Math.max(0, v - (ROUGH + DRAG * v) * h) / v; b.vx *= k; b.vz *= k; } b.x += b.vx * h; b.z += b.vz * h;
  for (const p of list) {
    let x = p.x, z = p.z, vx = p.vx, vz = p.vz; if (p.bar) { const c = Math.cos(p.a), s = Math.sin(p.a), u = Math.max(-p.half, Math.min(p.half, (b.x - x) * c + (b.z - z) * s)); x += c * u; z += s * u; vx = -s * u * p.w; vz = c * u * p.w; } // 挡板：取离球最近的一点，当成柱子算
    const dx = b.x - x, dz = b.z - z, d = Math.hypot(dx, dz) || 1e-6, D = p.r + BALL; if (d >= D) continue; const nx = dx / d, nz = dz / d, vn = (b.vx - vx) * nx + (b.vz - vz) * nz; b.x = x + nx * D; b.z = z + nz * D;
    if (vn < 0) { const kick = vn < -3 && !p.bar ? 5 : 0, e = p.bar ? 1.8 : 1.9; b.vx += (-e * vn + kick) * nx; b.vz += (-e * vn + kick) * nz; hit = { k: 'post', p, v: -vn }; }
  }
  { const d = Math.hypot(b.x, b.z), lim = WALL - BALL; if (d > lim) { const nx = b.x / d, nz = b.z / d, vn = b.vx * nx + b.vz * nz; b.x = nx * lim; b.z = nz * lim; if (vn > 0) { b.vx -= 1.84 * vn * nx; b.vz -= 1.84 * vn * nz; hit = { k: 'wall', v: vn }; } } }
  for (let i = 0; i < 3; i++) { const o = holes[i], dx = o.x - b.x, dz = o.z - b.z, d = Math.hypot(dx, dz); if (d >= HOLE) continue; const s = Math.hypot(b.vx, b.vz); if (d < HOLE * .3 || d < HOLE * .58 && s < 27) return { k: 'in', i, v: s }; const a = (26 + 80 * (1 - d / HOLE)) * h / (d || 1); b.vx += dx * a; b.vz += dz * a; } // 洞沿会把球往里带；太快会从洞上飞过去
  return hit;
};
