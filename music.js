// 配乐：和音效用同一种合成声，边跑边拼，没有音频文件。拍子由 game.js 的节拍钟给，这里只管往前排一小段音。
// 每小节四拍，四小节一轮。旋律不自动奏，玩家接到星星才响，所以接得全就是一段完整的调子。
const CHORDS = [ // 低音、三条道各自的音（左低右高）、琶音
  { bass: 110, lane: [440, 523.3, 659.3], arp: [440, 659.3, 523.3, 784] },
  { bass: 87.3, lane: [440, 523.3, 698.5], arp: [349.2, 523.3, 440, 698.5] },
  { bass: 130.8, lane: [392, 523.3, 659.3], arp: [392, 659.3, 523.3, 784] },
  { bass: 98, lane: [392, 493.9, 587.3], arp: [392, 587.3, 493.9, 784] },
];
const AHEAD = .13; // 提前多少秒把音排好

export const makeMusic = on => {
  let ac = null, fx = null, bus = null, org = 0, tick = 0, mood = '', fresh = false, quiet = true, bar = 0;
  /* 一个音。soft：慢慢起来的长音 */
  const tone = (f, t, dur, type, vol, { to = f, soft = 0, out = bus } = {}) => {
    if (!on() || !ac) return; const o = ac.createOscillator(), g = ac.createGain(); t = Math.max(t, ac.currentTime); o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(soft ? .0001 : vol, t); if (soft) g.gain.exponentialRampToValueAtTime(vol, t + soft); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur + .01);
  };
  const kick = (t, hard, v = 1) => tone(hard ? 150 : 105, t, .13, 'sine', .2 * v, { to: 42 }), hat = (t, v = 1) => tone(6200, t, .025, 'square', .011 * v, { to: 5200 }), snare = t => { tone(2600, t, .06, 'square', .017, { to: 900 }); tone(330, t, .08, 'triangle', .05, { to: 160 }); };
  const pad = (c, t, dur, v = 1) => c.lane.forEach((f, i) => { tone(f / 2, t, dur, 'triangle', .026 * v, { soft: dur * .35 }); tone(f * 1.003, t, dur, 'sine', .014 * v, { soft: dur * .45 }); });
  const play = (n, t, len, lv, ring) => { // 第 n 个十六分音符。len 是一拍多少秒；lv 是乐器叠到第几层
    const q = n % 4, b = Math.floor(n / 4), c = CHORDS[(bar = Math.floor(b / 4)) % 4], beat = b % 4, half = q === 2 ? 1 : 0; if (n < 0) { if (half) hat(t); return; }
    if (fresh && !q) { fresh = false; if (beat && ['slow', 'air', 'hole'].includes(mood)) pad(c, t, (4 - beat) * len); }
    if (['slow', 'air', 'hole'].includes(mood) && !q && !beat) pad(c, t, 4 * len * 1.05);
    if (mood === 'slow') { if (!q && !(beat % 2)) { tone(95, t, .1, 'sine', .2, { to: 60 }); tone(85, t + .16, .12, 'sine', .14, { to: 50 }); } return; } // 心跳
    if (mood === 'air') { if (!(q % 2)) tone(c.arp[(beat * 2 + half) % 4] * 2, t, .2, 'sine', .022); return; }
    if (mood === 'hole') { if (!(q % 2) && (half || beat % 2 === 0)) { const f = c.arp[(beat * 2 + half) % 4] * 2; tone(f, t, .5, 'sine', .045); tone(f * 2, t, .16, 'triangle', .012); } return; } // 八音盒
    if (mood === 'tube') { if (!q) { ring?.(b) ? tone(150, t, .16, 'sine', .3, { to: 48 }) : tone(105, t, .1, 'sine', .08, { to: 48 }); tone(c.bass, t, .3, 'triangle', .05); } else if (half && ring?.(b + 1)) tone(2400, t, .03, 'square', .025, { to: 1800 }); return; } // 圈压到线上的那一拍最重
    if (!q) { kick(t, !(beat % 2)); tone(c.bass * (beat === 3 ? 1.5 : 1), t, .18, 'triangle', .08 + lv * .006); if (lv > 1 && beat % 2) snare(t); }
    if (half) { hat(t, 1 + lv * .25); if (lv > 1) tone(c.bass * 2, t, .1, 'triangle', .035); }
    if (lv > 0 && !(q % 2) && mood !== 'chain' && mood !== 'sort') tone(c.arp[(beat * 2 + half) % 4], t, .14, 'triangle', .022 + lv * .004);
    if (lv > 2) { if (q % 2) hat(t, .7); if (!(q % 2)) tone(c.arp[(beat * 2 + half + 1) % 4] * 2, t, .09, 'sine', .018); }
  };
  const api = {
    wire(ctx) { // 音效和配乐都从这里出去，同时响也不破音
      ac = ctx; const c = ac.createDynamicsCompressor(), g = ac.createGain(); c.threshold.value = -14; c.ratio.value = 6; c.attack.value = .003; c.release.value = .16; g.gain.value = .92; c.connect(g).connect(ac.destination); fx = c; bus = ac.createGain(); bus.gain.value = 1; bus.connect(c); return c;
    },
    reset(mt, len) { tick = Math.ceil(mt / len * 4); org = ac ? ac.currentTime - mt : 0; mood = ''; },
    /* 每帧一次。mt：节拍钟走到第几秒 */
    step(mt, len, m, lv, ring) {
      if (m !== mood) { mood = m; fresh = true; } if (!ac) return; if (quiet) { quiet = false; bus.gain.cancelScheduledValues(ac.currentTime); bus.gain.setTargetAtTime(1, ac.currentTime, .02); org = ac.currentTime - mt; }
      const d = ac.currentTime - mt - org; org += Math.abs(d) > .08 ? d : d * .06; tick = Math.max(tick, Math.ceil((mt - .03) / len * 4)); // 画面卡顿时跟着画面走，平时慢慢对齐，听不出抖
      for (; tick * len / 4 < mt + AHEAD; tick++) play(tick, org + tick * len / 4, len, lv, ring);
    },
    hush(sec = .05) { if (!ac || quiet) return; quiet = true; bus.gain.cancelScheduledValues(ac.currentTime); bus.gain.setTargetAtTime(0, ac.currentTime, sec); },
    /* 接到一颗星星：在第 at 秒那一拍上响，音高看哪条道、哪个和弦 */
    star(at, len, lane, up, good) {
      if (!ac) return; const c = CHORDS[Math.max(0, Math.floor(at / len / 4 + .01)) % 4], f = c.lane[lane] * (up ? 2 : 1), t = org + at, o = { out: fx }; tone(f, t, .26, 'triangle', .16, o); tone(f * 2, t, good ? .2 : .1, 'triangle', good ? .07 : .03, o); if (good) tone(f * 3, t + .02, .12, 'sine', .025, o);
    },
    full(at, len) { if (!ac) return; const c = CHORDS[Math.max(0, Math.floor(at / len / 4 + .01)) % 4]; [...c.lane, c.lane[0] * 2, c.lane[1] * 2].forEach((f, i) => tone(f * 2, org + at + (i + 1) * len / 8, .2, 'triangle', .075, { out: fx })); }, // 一小节全接到
    chime(k, vol) { if (ac) { const c = CHORDS[bar % 4]; tone(c.arp[k % 4] * 2, ac.currentTime, .3, 'sine', vol, { out: fx }); } }, // 圆台上碰到东西
  };
  return api;
};
