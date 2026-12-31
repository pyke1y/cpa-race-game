// 左右分拣的画面：光环、字牌、光环排成一行，都在屏幕正中，眼睛不用挪。分类名写在光环里，字牌按拍子落进判定框，跟着手指左右滑。字牌的底色就是它该去的那一边：粉的往左，紫的往右。
// 都摆在镜头正前方，路怎么翻滚都不晃。
// 对错和节奏由 game.js 决定。
import * as T from './vendor/three.module.min.js';
import { candy, crisp, swirl } from './kit.js';

const SIDE = [['#ff5f9a', '#ffd0e2'], ['#7c56ea', '#d5c6ff']], TILE = [['#ffb3d0', '#f0357f'], ['#c3aeff', '#6236dc']].map(a => a.map(c => new T.Color(c))), W = 6, H = 2, MAX = 8, DROP = .95;
const smooth = k => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };

/* 铺在路面上的两种颜色，从球脚下往前漫开 */
export const splitMat = () => new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, uniforms: { s0: { value: 0 }, far: { value: 0 }, k: { value: 0 }, t: { value: 0 } },
  vertexShader: 'varying vec2 q; varying float z; void main(){ q = uv; vec4 m = modelViewMatrix * vec4(position, 1.); z = -m.z; gl_Position = projectionMatrix * m; }',
  fragmentShader: `uniform float s0, far, k, t; varying vec2 q; varying float z;
void main(){ float x = q.x * 2. - 1., d = q.y * 60. - s0, ax = abs(x), on = smoothstep(far, far - 14., d) * smoothstep(-30., -20., d); if (on * k < .01) discard;
  vec3 a = vec3(1., .16, .4), b = vec3(.3, .13, .88), c = x < 0. ? a : b; float line = exp(-ax * 60.), wave = fract(ax * 2.6 + d * .055 - t * 1.5), ch = smoothstep(0., .12, wave) * smoothstep(.55, .3, wave), front = smoothstep(far - 14., far - 5., d);
  c = mix(c, vec3(1.), clamp(line * 1.2 + ch * .45 + front * .7, 0., 1.)); float al = (.3 + .2 * ax + ch * .16) + line * .7 + front * .4; gl_FragColor = vec4(c, clamp(al, 0., .95) * on * k * exp(-z * .006));
  #include <colorspace_fragment>
}` });

export const makeSort = (scene, FS) => {
  const add = (geo, m, to) => { const o = new T.Mesh(geo, m); o.frustumCulled = false; to.add(o); return o; };
  /* 光环：釉面的圈，中间是转动的漩涡，外面一道细金线 */
  const ringG = new T.TorusGeometry(2, .3, 18, 64), thinG = new T.TorusGeometry(2.42, .07, 8, 64), discG = new T.CircleGeometry(1.95, 48), beadG = new T.SphereGeometry(.19, 12, 8);
  const gates = SIDE.map(([a, b], i) => { const g = new T.Group(), m = candy(i ? '#a98cff' : '#ff8fba', i ? '#5a34cf' : '#e8306f'), s = swirl(i ? '#5b2fd6' : '#f0357a', b), gold = candy('#fff3cf', '#ffb545'); scene.add(g); g.visible = false; add(ringG, m, g); const thin = add(thinG, gold, g); for (let k = 0; k < 6; k++) { const an = k * Math.PI / 3; add(beadG, gold, thin).position.set(Math.cos(an) * 2.42, Math.sin(an) * 2.42, 0); } add(discG, s, g).renderOrder = 2; return { g, m, s, thin, pop: 0, bad: 0, i }; });
  /* 字牌：圆角的珍珠牌子，有厚度，背后垫一团柔光，压在什么景上都看得清 */
  const sh = new T.Shape(), R = H / 2, x = W / 2 - R; sh.moveTo(-x, -R); sh.lineTo(x, -R); sh.absarc(x, 0, R, -Math.PI / 2, Math.PI / 2); sh.lineTo(-x, R); sh.absarc(-x, 0, R, Math.PI / 2, Math.PI * 1.5);
  const slabG = new T.ExtrudeGeometry(sh, { depth: .34, bevelEnabled: true, bevelSize: .2, bevelThickness: .2, bevelSegments: 5, curveSegments: 20 }).translate(0, 0, -.17), wordG = new T.PlaneGeometry(W, H), haloG = new T.PlaneGeometry(W * 2, H * 3.4);
  const haloC = document.createElement('canvas'); haloC.width = haloC.height = 64; { const q = haloC.getContext('2d'), r = q.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(.45, '#fffa'); r.addColorStop(1, '#fff0'); q.fillStyle = r; q.fillRect(0, 0, 64, 64); } const haloT = new T.CanvasTexture(haloC);
  const tiles = [...Array(MAX)].map((_, i) => {
    const g = new T.Group(), c = document.createElement('canvas'); c.width = 768; c.height = 256; const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; scene.add(g); g.visible = false; const o = 30 - i * 3;
    const halo = add(haloG, new T.MeshBasicMaterial({ map: haloT, transparent: true, depthTest: false, depthWrite: false, fog: false }), g), m = crisp(candy('#ffffff', '#f7a8c9', { clear: true, depthTest: false, depthWrite: false })), slab = add(slabG, m, g), word = add(wordG, crisp(new T.MeshBasicMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, fog: false })), g); word.position.z = .4; halo.position.z = -.5; halo.renderOrder = o; slab.renderOrder = o + 1; word.renderOrder = o + 2;
    return { g, c, t, m, halo, word, text: '', state: 'off', p: new T.Vector3(), s: 0, al: 0, a: 0, from: new T.Vector3(), side: 0, ok: true };
  });
  const write = (o, text) => { if (o.text === text) return; o.text = text; const q = o.c.getContext('2d'), n = text.length, f = Math.min(172, 720 / n); q.clearRect(0, 0, 768, 256); q.font = `900 ${f}px ${FS}`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.lineJoin = 'round'; q.lineWidth = 12; q.strokeStyle = '#ffffff'; q.strokeText(text, 384, 134); q.fillStyle = '#4a0f35'; q.fillText(text, 384, 134); o.t.needsUpdate = true; };
  /* 判定框：和字牌一个形状的亮边，字牌正好落进来的那一拍最亮 */
  const pill = (o, g) => { const r = R + g; o.moveTo(-x, -r); o.lineTo(x, -r); o.absarc(x, 0, r, -Math.PI / 2, Math.PI / 2); o.lineTo(-x, r); o.absarc(-x, 0, r, Math.PI / 2, Math.PI * 1.5); return o; }, hoop = pill(new T.Shape(), .46); hoop.holes.push(pill(new T.Path(), .28));
  const frame = new T.Group(), hoopG = new T.ShapeGeometry(hoop, 20), flat = c => crisp(new T.MeshBasicMaterial({ color: c, transparent: true, depthTest: false, depthWrite: false, fog: false })), hoopM = flat('#ff9a2e'), echoM = flat('#ffb845'); scene.add(frame); frame.visible = false; add(hoopG, hoopM, frame).renderOrder = 4; const echo = add(hoopG, echoM, frame); echo.renderOrder = 3;
  /* 光环里的分类名：白字深边，三个字以内一行，再长分两行 */
  const nameG = new T.PlaneGeometry(2, 2), names = ['#b3154f', '#4322a8'].map(a => { const c = document.createElement('canvas'); c.width = c.height = 288; const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; const m = add(nameG, crisp(new T.MeshBasicMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, fog: false })), scene); m.renderOrder = 9; m.visible = false; return { c, t, m, a, text: '' }; });
  const name = (o, text) => { o.text = text; const q = o.c.getContext('2d'), n = text.length, cut = n > 3 ? Math.ceil(n / 2) : n, rows = [text.slice(0, cut), text.slice(cut)].filter(Boolean), f = Math.min(104, 262 / cut); q.clearRect(0, 0, 288, 288); q.font = `900 ${f}px ${FS}`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.lineJoin = 'round'; q.lineWidth = 26; q.strokeStyle = o.a; const y = i => 150 + (i - (rows.length - 1) / 2) * f * 1.06; rows.forEach((r, i) => q.strokeText(r, 144, y(i))); q.fillStyle = '#ffffff'; rows.forEach((r, i) => q.fillText(r, 144, y(i))); o.t.needsUpdate = true; };
  const v = new T.Vector3(), b = new T.Vector3(), q = new T.Quaternion(), e = new T.Euler(), put = (o, tx, ty, z, cam) => o.position.set(tx * z, ty * z, -z).applyMatrix4(cam.matrixWorld), Z = 20, GZ = 9; let show = 0, live = false, y0 = .1, glow = 0, lean = 0;
  return {
    gates, tiles, low: 0, base: 0, // 光环下沿、判定框下沿在屏幕上的高度，-1 到 1
    start(texts, sides, to, rush) { live = true; glow = lean = 0; sides.forEach((t, i) => { if (names[i].text !== t) name(names[i], t); }); tiles.forEach((o, i) => { o.state = i < texts.length ? 'wait' : 'off'; o.s = o.al = o.a = o.x = 0; o.d = 9; o.fast = i >= rush; o.to = to[i]; if (texts[i]) { write(o, texts[i]); const [a, b] = TILE[to[i]]; o.m.uniforms.a.value.copy(a); o.m.uniforms.b.value.copy(b); } }); },
    stop() { live = false; tiles.forEach(o => { if (o.state === 'wait') o.state = 'fade'; }); },
    clear() { live = false; show = 0; frame.visible = false; gates.forEach((g, i) => { g.g.visible = names[i].m.visible = false; }); tiles.forEach(o => { o.state = 'off'; o.g.visible = false; }); },
    send(i, side, ok, hot) { const o = tiles[i]; Object.assign(o, { state: 'fly', a: 0, side, ok, back: false, x0: o.x, y0: o.y, s0: o.s }); glow = hot; },
    miss(i) { const o = tiles[i]; o.state = 'miss'; o.a = 0; },
    /* cur：轮到第几张；at：每张还差几秒落进框里；pull：手指把它拖出去多少，-1 到 1；beat：离上一拍多久，0 到 1；head：字牌和球之间留给题目的高度；tight：变密之前收一下，0 到 1。最后几张是连甩：落得快，左右错开 */
    draw(dt, now, cam, ball, { cur, at, pull, beat, head, tight = 0 }, onHit) {
      show += ((live ? 1 : 0) - show) * (1 - Math.exp(-8 * dt)); const k0 = smooth(show); if (show < .01 && !live) { if (frame.visible) this.clear(); return; }
      cam.updateMatrixWorld(); const tv = Math.tan(cam.fov * Math.PI / 360), th = tv * cam.aspect, wide = Math.min(1.02 * th, (cam.aspect > 1 ? .58 : .68) * tv), high = wide * H / W, inv = cam.matrixWorldInverse; b.copy(ball).applyMatrix4(inv);
      const want = Math.min(tv * (cam.aspect > 1 ? .5 : .44), Math.max(.08 * tv, (b.y + 1.3) / -b.z + head * tv + high * .72)); y0 += (want - y0) * (1 - Math.exp(-6 * dt)); const thump = Math.exp(-beat * 5), size = wide / W * Z; lean += (pull - lean) * (1 - Math.exp(-40 * dt)); glow = Math.max(0, glow - dt * 3);
      frame.visible = true; put(frame, 0, y0, Z, cam); frame.quaternion.copy(cam.quaternion); frame.scale.setScalar(size * k0 * (1 + thump * .035 + glow * .06 - tight * .1)); hoopM.opacity = k0 * (.55 + thump * .45); hoopM.color.set(glow > .05 ? '#ff7a00' : '#ff9a2e'); echo.scale.setScalar(1 + (1 - glow) * .5); echoM.opacity = glow * .9;
      const rt = wide * .225, gx = Math.min(th - rt * 1.03, wide / 2 + rt * 1.18), gs = rt * GZ / 2.5; const seen = ty => v.set(0, ty * Z, -Z).applyMatrix4(cam.projectionMatrix).y; this.base = seen(y0 - high * .74); this.low = seen(y0 - rt);
      gates.forEach((g, i) => {
        g.pop = Math.max(0, g.pop - dt * 3.4); g.bad = Math.max(0, g.bad - dt * 2.4); const sd = i ? 1 : -1, near = Math.max(0, lean * sd), s = k0 * (1 + Math.sin(g.pop * Math.PI) * .34 + thump * .04 + near * .22); g.g.visible = true; put(g.g, sd * (gx + (1 - k0) * .3), y0, GZ, cam); g.g.quaternion.copy(cam.quaternion).multiply(q.setFromEuler(e.set(0, sd * -.38, 0))); g.g.scale.setScalar(Math.max(.001, gs * s)); if (g.bad) g.g.rotateZ(Math.sin(g.bad * 40) * .12 * g.bad);
        g.s.uniforms.t.value = now * .001 * -sd * (1 + near); g.s.uniforms.hot.value = Math.max(g.pop, near * .35); g.m.uniforms.hc.value.set(g.bad ? '#5a2fc0' : '#ffd36a'); g.m.uniforms.hot.value = g.bad || Math.max(g.pop * .7, near * .55); g.thin.rotation.z = now * .0012 * -sd;
        const n = names[i].m; n.visible = true; n.material.opacity = k0; put(n, sd * gx, y0, GZ - 1, cam); n.quaternion.copy(cam.quaternion); n.scale.setScalar(Math.max(.001, rt * .9 * (GZ - 1) * s));
      });
      let next = Math.max(0, cur); while (next < at.length - 1 && at[next] <= 0) next++; const gap = next ? at[next] - at[next - 1] : 9, fall = Math.min(DROP, gap > 0 ? gap : 9), wait = at[next] === undefined ? 0 : 1 - Math.max(0, 1 - Math.max(0, at[next]) / fall) ** (fall < DROP ? 1 + fall * .6 : 1.6); // 最前面那张还差几格进框
      tiles.forEach((o, i) => {
        if (o.state === 'off') { o.g.visible = false; return; } let spin = 0, want = 1, z = Z;
        if (o.state === 'wait') { // 后面的字牌停在上方排队，看得清写的什么；轮到的那张先慢后快落下来，到点正好进框。挨得近的几张一张推一张
          const j = i - cur, d = at[i] ?? 9, n = i < next ? 0 : wait + i - next, k = 1 / (1 + n * .09), ty = y0 + (d > 0 || i >= next ? high * 1.24 * n * (1 - n * .04) : Math.max(-.3, d) * high * .5), top = tv * (cam.aspect > 1 ? 1 : .84); const go = 1 - Math.exp(-(o.al < .05 ? 60 : o.fast ? 45 : 22) * dt), tx = (j === 0 ? lean * wide * .62 : 0) + (o.fast ? (o.to ? 1 : -1) * wide * .13 * smooth(n) : 0); o.x += (tx - o.x) * (j === 0 ? 1 : go); o.y = o.s ? o.y + (ty - o.y) * go : ty + high * .8; o.s += (k - o.s) * go; want = ty > top || n > 4.3 ? 0 : 1 - n * .06; spin = -o.x / wide * .5; o.m.uniforms.hot.value = Math.min(.42, Math.abs(o.x / wide) * .7); o.m.uniforms.hc.value.set(o.x < 0 ? '#ff6fa6' : '#9672f0');
        } else if (o.state === 'fly') { // 甩进光环；放错了会被弹出来，飞去该去的那一边
          o.a += dt; const T1 = .15, T2 = .4, first = o.a < T1, side = first || o.ok ? o.side : 1 - o.side, k = first ? o.a / T1 : (o.a - T1) / T2, gate = gates[side];
          if (o.ok && !first || k >= 1) { o.state = 'off'; o.g.visible = false; gate.pop = 1; onHit?.(gate.g.position, side, o.ok ? 'in' : 'back'); return; }
          if (!first && !o.back) { o.back = true; gates[o.side].bad = 1; o.x0 = o.x; o.y0 = o.y; onHit?.(gates[o.side].g.position, o.side, 'no'); }
          const tx = side ? gx : -gx, f = first ? k * (.4 + .6 * k) : k * (2 - k); o.x = o.x0 + (tx - o.x0) * f; o.y = o.y0 + (y0 - o.y0) * f + Math.sin(k * Math.PI) * high * (first ? .12 : 1.5); o.s = first ? o.s0 * (1 - k * .5) : .5 - k * .22; spin = (side ? -1 : 1) * k * (first ? .7 : 6.28); if (!first) { o.m.uniforms.hot.value = .85; o.m.uniforms.hc.value.set('#8a5cf0'); }
        } else { o.a += dt; o.y -= dt * .3; o.s *= Math.exp(-5 * dt); want = 0; spin = o.a * 4; if (o.a > .4) { o.state = 'off'; o.g.visible = false; return; } }
        o.al += (want - o.al) * (1 - Math.exp(-14 * dt)); o.g.visible = o.al > .02; put(o.g, o.x, o.y, z, cam); o.g.quaternion.copy(cam.quaternion).multiply(q.setFromEuler(e.set(-.08, o.x / wide * .7, spin))); o.g.scale.setScalar(Math.max(.01, o.s * size * (i === cur && o.state === 'wait' ? 1 + thump * .02 : 1))); o.m.uniforms.al.value = o.word.material.opacity = o.al; o.halo.material.opacity = 0;
      });
    },
  };
};
