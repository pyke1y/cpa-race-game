// 配乐：和音效用同一种合成声，边跑边拼，没有音频文件。拍子由 game.js 的节拍钟给，这里只管往前排一小段音。
// 曲谱在 songs.js。旋律不自动奏，玩家接到星星才响，所以接得全就是一段完整的调子。
import { hz, place, setlist } from './songs.js';

const AHEAD = .13; // 提前多少秒把音排好

export const makeMusic = on => {
  let ac = null, fx = null, bus = null, org = 0, tick = 0, mood = '', fresh = false, quiet = true, list = setlist(0), now = 0;
  /* 一个音。soft：慢慢起来的长音 */
  const tone = (f, t, dur, type, vol, { to = f, soft = 0, out = bus } = {}) => {
    if (!on() || !ac) return; const o = ac.createOscillator(), g = ac.createGain(); t = Math.max(t, ac.currentTime); o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(soft ? .0001 : vol, t); if (soft) g.gain.exponentialRampToValueAtTime(vol, t + soft); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur + .01);
  };
  const kick = (t, hard, v = 1) => tone(hard ? 150 : 105, t, .13, 'sine', .2 * v, { to: 42 }), hat = (t, v = 1) => tone(6200, t, .025, 'square', .011 * v, { to: 5200 }), snare = t => { tone(2600, t, .06, 'square', .017, { to: 900 }); tone(330, t, .08, 'triangle', .05, { to: 160 }); };
  const slap = (f, t, k) => k === 'x' ? tone(95, t, .035, 'square', .022, { to: 55 }) : k === '8' || k === '7' ? (tone(f, t, .1, 'triangle', .1), tone(f * 2, t, .04, 'square', .016)) : (tone(f, t, .15, 'triangle', .13), tone(f * 2, t, .05, 'sawtooth', .014)); // funk 贝斯：低音弹得短而重，高音勾一下
  const pad = (c, t, dur, v = 1) => c.pad.map(hz).forEach(f => { tone(f, t, dur, 'triangle', .026 * v, { soft: dur * .35 }); tone(f * 2.006, t, dur, 'sine', .014 * v, { soft: dur * .45 }); });
  const play = (n, t, len, lv, ring, cue) => { // 第 n 个十六分音符。len 是一拍多少秒；lv 是乐器叠到第几层，4 是副歌
    now = n / 4; const q = n % 4, b = Math.floor(now), { song, chord: c, bar, last } = place(list, now), at = (n % 16 + 16) % 16, beat = b % 4, half = q === 2 ? 1 : 0, two = bar.chords[0] !== bar.chords[1], arp = i => hz(c.high[[0, 2, 1, c.high.length - 1][i % 4]]); if (n < 0) { if (half) hat(t); return; }
    if (fresh && !q) { fresh = false; if (beat && ['slow', 'air', 'hole'].includes(mood)) pad(c, t, ((two && beat < 2 ? 2 : 4) - beat) * len); }
    if (['slow', 'air', 'hole'].includes(mood) && !q && (!beat || two && beat === 2)) pad(c, t, (two ? 2 : 4) * len * 1.05);
    if (mood === 'slow') { if (!q && !(beat % 2)) { tone(95, t, .1, 'sine', .2, { to: 60 }); tone(85, t + .16, .12, 'sine', .14, { to: 50 }); } return; } // 心跳
    if (mood === 'air') { if (!(q % 2)) tone(arp(beat * 2 + half) * 2, t, .2, 'sine', .022); return; }
    if (mood === 'hole') { if (!(q % 2) && (half || beat % 2 === 0)) { const f = arp(beat * 2 + half) * 2; tone(f, t, .5, 'sine', .045); tone(f * 2, t, .16, 'triangle', .012); } return; } // 八音盒
    if (mood === 'tube') { if (!q) { ring?.(b) ? tone(150, t, .16, 'sine', .3, { to: 48 }) : tone(105, t, .1, 'sine', .08, { to: 48 }); tone(hz(c.root), t, .3, 'triangle', .05); } else if (half && ring?.(b + 1)) tone(2400, t, .03, 'square', .025, { to: 1800 }); return; } // 圈压到线上的那一拍最重
    const now16 = cue?.(b); if (now16 === 'rest') { if (q > 1) { snare(t); tone(q > 2 ? 190 : 240, t, .09, 'triangle', .07, { to: 120 }); } return; } // 变密之前空半拍，再敲两下带进去
    if (now16 === 'roll') { hat(t, q ? 1.3 : 2); if (!(q % 2)) snare(t); if (!q) kick(t, true); } // 变密的时候鼓也跟着滚
    if (lv > 3) { if (!(at % 8)) pad(c, t, 2.1 * len, 1.5); if (!at) { tone(6400, t, .5, 'square', .016, { to: 3200 }); kick(t, true, 1.2); } if (!(q % 2)) tone(arp(beat * 2 + half + (bar.notes.length & 1)) * 2, t, .16, 'triangle', .024); lv = 3; } // 副歌：铺上长和弦，小节头敲一记，分解和弦高八度跟着跑
    if (song.funk) { const k = song.bass[at], g = song.snare[at], h = song.hat[at], c4 = song.cut[at]; if (song.kick[at] === 'x' || last && at > 11 && !(q % 2)) kick(t, !(at % 8), at % 4 ? .75 : 1.05);
      if (k !== '.') slap(hz(c.root + (k === '8' ? 12 : k === '5' ? c.fifth : k === '7' ? 10 : 0)), t, k); if (g === 'x') snare(t); else if (g === 'g' && lv > 0) tone(2200, t, .025, 'square', .006, { to: 1200 });
      if (h === 'o') tone(7000, t, .1, 'square', .009, { to: 6000 }); else if (h === 'x' && (lv > 0 || !(q % 2))) hat(t, q ? .8 : 1.4); if (c4 === 'X') c.high.slice(0, 3).forEach((m, i) => { tone(hz(m), t + i * .003, .055, 'square', .011 + lv * .001); tone(hz(m) * 2, t, .03, 'sawtooth', .004); }); else if (c4 === 'x' && lv > 0) tone(hz(c.high[1]), t, .018, 'square', .006);
      return; } // funk：贝斯和吉他都踩在十六分的缝里
    if (song.kick[at] === 'x' || last && at > 11 && !(q % 2)) kick(t, !(beat % 2), q ? .7 : 1); if (half) hat(t, 1 + lv * .25); // 换曲子前一拍加花
    { const k = song.bass[at]; if (k !== '.') tone(hz(c.root + (k === '8' ? 12 : k === '5' ? c.fifth : 0)), t, k === '8' ? .11 : .18, 'triangle', (k === '8' ? .06 : .08) + lv * .006); }
    if (lv > 0 && song.cut[at] === 'x') c.high.slice(0, 3).forEach((m, i) => tone(hz(m), t + i * .004, .06, 'square', mood === 'chain' || mood === 'sort' ? .006 : .009 + lv * .001)); // 吉他式的短切音
    if (lv > 1) { if (song.snare[at] === 'x') snare(t); if (!(q % 2) && mood !== 'chain' && mood !== 'sort') tone(arp(beat * 2 + half), t, .14, 'triangle', .022 + lv * .003); }
    if (lv > 2) { if (q % 2) hat(t, .7); if (!(q % 2)) tone(arp(beat * 2 + half + 1) * 2, t, .09, 'sine', .018); }
  };
  const api = {
    wire(ctx) { // 音效和配乐都从这里出去，同时响也不破音
      ac = ctx; const c = ac.createDynamicsCompressor(), g = ac.createGain(); c.threshold.value = -14; c.ratio.value = 6; c.attack.value = .003; c.release.value = .16; g.gain.value = .92; c.connect(g).connect(ac.destination); fx = c; bus = ac.createGain(); bus.gain.value = 1; bus.connect(c); return c;
    },
    reset(mt, len, songs) { list = songs; tick = Math.ceil(mt / len * 4); org = ac ? ac.currentTime - mt : 0; mood = ''; },
    /* 每帧一次。mt：节拍钟走到第几秒；cue：第几拍该空一下、第几拍该滚起来 */
    step(mt, len, m, lv, ring, cue) {
      if (m !== mood) { mood = m; fresh = true; } if (!ac) return; if (quiet) { quiet = false; bus.gain.cancelScheduledValues(ac.currentTime); bus.gain.setTargetAtTime(1, ac.currentTime, .02); org = ac.currentTime - mt; }
      const d = ac.currentTime - mt - org; org += Math.abs(d) > .08 ? d : d * .06; tick = Math.max(tick, Math.ceil((mt - .03) / len * 4)); // 画面卡顿时跟着画面走，平时慢慢对齐，听不出抖
      for (; tick * len / 4 < mt + AHEAD; tick++) play(tick, org + tick * len / 4, len, lv, ring, cue);
    },
    hush(sec = .05) { if (!ac || quiet) return; quiet = true; bus.gain.cancelScheduledValues(ac.currentTime); bus.gain.setTargetAtTime(0, ac.currentTime, sec); },
    /* 接到一颗星星：在第 at 秒那一拍上，响起旋律里的这个音 */
    star(at, note, good) {
      if (!ac) return; const f = hz(note), t = org + at, o = { out: fx }; tone(f, t, .26, 'triangle', .16, o); tone(f * 2, t, good ? .2 : .1, 'triangle', good ? .07 : .03, o); if (good) tone(f * 3, t + .02, .12, 'sine', .025, o);
    },
    full(at, len) { if (!ac) return; const h = place(list, at / len).chord.high; [0, 1, 2, 3, 4].forEach(i => tone(hz(h[i % h.length] + 12 * (1 + Math.floor(i / h.length))), org + at + (i + 1) * len / 8, .2, 'triangle', .075, { out: fx })); }, // 一小节全接到
    chime(k, vol) { if (ac) { const h = place(list, now).chord.high; tone(hz(h[k % h.length] + 12), ac.currentTime, .3, 'sine', vol, { out: fx }); } }, // 圆台上碰到东西
  };
  return api;
};
