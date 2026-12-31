// 曲谱：八首原创小曲，每首八小节，都是降 A 大调（1 = 降 A），互相接得上。每局抽三首接着放，先静后闹，每首放两遍。
// 旋律用简谱写，一小节八格，一格半拍：1' 高八度，1, 低八度，- 延长，. 休止，前面加 ^ 是要跳起来接的高星星。
// 和弦写在旋律前面，一小节一个或两个。bass、cut、kick、snare 都是一小节十六格：r 根音，8 高八度，5 五音，x 敲一下。
import { rng, mix } from './rand.js';

export const SONGS = [
  { kick: 'x...x...x...x...', snare: '....x.......x...', bass: 'r.8.r.8.r.8.r.5.', cut: '..x..x....x..x..', bars: [
    ['Fm7', '6 . 6 5 - 3 - 4'], ['Bbm7', '4 - 2 4 - 6 - 5'], ['Eb7', '5 - 4 2 - 7, - 2'], ['Abmaj7', '3 - - 5 - 3 - .'],
    ['Dbmaj7', '4 . 6 6 - 1\' - 6'], ['Gm7b5', '4 - 6 4 - 2 - .'], ['C7', '#5 - 7 7 - #5 - 3'], ['Fm7', '6 - . . ^3\' - . 6']] },
  { kick: 'x.....x...x.....', snare: '....x.......x...', bass: 'r..r..8.r..5..8.', cut: 'x..x..x...x.x...', bars: [
    ['Dbmaj7', '. 6 1\' - 6 5 - 6'], ['C7', '- . 3 5 - #5 - 7'], ['Fm7', '6 - 3 3 - 5 - 3'], ['Ebm7 Ab7', '2 - 4 - b7 - 5 -'],
    ['Dbmaj7', '. 4 6 - 1\' 6 - 7'], ['Eb7', '- . 5 7 - 5 - 4'], ['Fm7', '3 - 6 6 - 5 - 3'], ['Fm7', '5 - . . ^1\' - - .']] },
  { kick: 'x...x...x...x...', snare: '....x.......x..x', bass: 'r...r.r.8...5...', cut: '..x...x...x...x.', bars: [
    ['Abmaj7', '3 - 5 5 - 3 - 1'], ['Fm7', '- . 3 5 - 6 - 5'], ['Dbmaj7', '4 - 6 6 - 1\' - 6'], ['Ebsus', '5 - 4 - 2 - . 2'],
    ['Abmaj7', '3 - 5 - 1\' 1\' - 7'], ['Cm7', '- . 5 7 - 5 - 3'], ['Dbmaj7 Eb7', '4 - 6 - 5 - 7 -'], ['Abmaj7', '1\' - - . ^3\' - . .']] },
  { kick: 'x..x..x...x.....', snare: '....x.......x...', bass: 'r.....8.r.....5.', cut: '....x..x....x..x', bars: [
    ['Bbm7', '. 2 4 - 6 6 - 4'], ['Eb7', '5 - - 2 - 4 - 5'], ['Cm7', '. 3 5 - 7 7 - 5'], ['Fm7', '6 - - 3 - 1 - 3'],
    ['Bbm7', '. 4 6 - 1\' 1\' - 2\''], ['C7', '7 - #5 - 3 - #5 -'], ['Fm7', '6 - 1\' - . 1\' 1\' -'], ['Fm7', '6 - 5 3 - - . .']] },
  { kick: 'x.......x.x.....', snare: '....x.......x...', bass: 'r..5..8...r..5..', cut: 'x.....x.....x...', bars: [
    ['Dbmaj7', '1\' - - 6 - 4 - 3'], ['Dbmaj7', '- . 4 - 6 6 - 5'], ['Cm7', '- - 5 3 - 5 - 7'], ['Fm7', '6 - 3 - 1 - . 1'],
    ['Bbm7', '2 - 4 4 - 6 - 4'], ['Ebsus', '5 - - 1\' - 2\' - 1\''], ['Abmaj7', '7 - 5 - ^3\' - - .'], ['Abmaj7', '2\' - 1\' 5 - - . .']] },
  { kick: 'x.x...x...x..x..', snare: '....x.......x...', bass: 'r.r8..r..r.8.5..', cut: 'x.xx..x..xx..x..', bars: [
    ['Fm7', '6 6 - 3 - 5 - 6'], ['Fm7', '- . 3 5 - 5 - 3'], ['Dbmaj7', '4 4 - 6 - 1\' - 6'], ['Eb7', '5 - 7 7 - 5 - 4'],
    ['Fm7', '3 3 - 6 - 1\' - 1\''], ['Cm7', '- . 7 5 - 3 - 5'], ['Dbmaj7', '6 6 - 4 - 6 - 1\''], ['C7', '7 - #5 - ^2\' - . 7']] },
  { kick: 'x...x...x...x...', snare: '....x..x....x...', bass: 'r.r.8.r.r.r.8.5.', cut: '..xx..x...xx..x.', bars: [
    ['Dbmaj7', '. 4 1\' - 1\' 1\' - 7'], ['Eb7', '- 5 7 - 7 7 - 5'], ['Cm7', '. 3 7 - 5 5 - 3'], ['Fm7', '6 - 5 3 - 1 - .'],
    ['Bbm7', '4 - 6 6 - 4 - 6'], ['Eb7', '7 - 2\' 2\' - 7 - 1\''], ['Abmaj7', '- . 3 5 - - ^1\' -'], ['C7', '. 3 #5 - 7 7 - 5']] },
  { kick: 'x.....x.x.......', snare: '........x.......', bass: 'r.......5...8...', cut: '....x.......x...', bars: [
    ['Abmaj7', '5 - 1\' - - 7 - 5'], ['Gm7b5 C7', '6 - 4 - 3 - #5 -'], ['Fm7', '1\' - - 6 - 5 - 3'], ['Ebm7 Ab7', 'b7 - 5 - 4 - 3 -'],
    ['Dbmaj7', '6 - 1\' - . 4 6 -'], ['Dbm6', 'b6 - 4 - 1 - . 2'], ['Cm7 F7', '3 - 5 - #1\' - 6 -'], ['Bbm7 Eb7', '4 - 2 - 5 - ^7 -']] },
];

const STEP = { 1: 0, 2: 2, 3: 4, 4: 5, 5: 7, 6: 9, 7: 11 }, DO = 68; // 简谱的 1 是降 A
const NAME = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, KIND = { maj7: [4, 7, 11, 14], m7: [3, 7, 10, 14], 7: [4, 7, 10], m7b5: [3, 6, 10], sus: [5, 7, 10, 14], m6: [3, 7, 9] };
const put = (pc, low) => low + ((pc - low) % 12 + 12) % 12; // 放到 low 往上的一个八度里
const chord = text => { const [, a, b, k] = /^([A-G])(b?)(.*)$/.exec(text), pc = NAME[a] - (b ? 1 : 0), t = KIND[k], up = t.map(i => pc + i); return { root: put(pc, 41), fifth: k === 'm7b5' ? 6 : 7, pad: up.slice(0, 3).map(n => put(n, 56)), high: up.map(n => put(n, 63)).sort((x, y) => x - y) }; };
const line = text => { // 一小节简谱变成 [{ d: 第几拍, n: 音高, high }]
  const out = []; text.split(' ').forEach((s, i) => { const m = /^(\^?)([#b]?)([1-7])([',]?)$/.exec(s); if (m) out.push({ d: i / 2, n: DO + STEP[m[3]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (m[4] === "'" ? 12 : m[4] ? -12 : 0), high: !!m[1] }); }); return out;
};
const BOOK = SONGS.map(s => ({ ...s, bars: s.bars.map(([c, m]) => { const h = c.split(' ').map(chord); return { chords: [h[0], h[1] || h[0]], notes: line(m) }; }) }));
const TWICE = 16; // 每首放几小节再换下一首

const CALM = [7, 4, 3, 1, 0, 2, 5, 6]; // 从安静到热闹
export const setlist = seed => mix(CALM, rng(seed, 'songs')).slice(0, 3).sort((a, b) => CALM.indexOf(a) - CALM.indexOf(b)); // 这一局放哪三首：先收着，越往后越放得开
export const place = (list, beat) => { const b = Math.max(0, Math.floor(beat / 4 + 1e-6)), song = BOOK[list[Math.floor(b / TWICE) % list.length]], bar = song.bars[b % 8], at = Math.max(0, beat) - b * 4; return { song, bar, chord: bar.chords[at >= 2 - 1e-6 ? 1 : 0], last: b % TWICE === TWICE - 1 }; };
export const tune = (list, from, to) => { const out = []; for (let b = Math.floor(from / 4); b * 4 < to; b++) for (const n of place(list, b * 4).bar.notes) { const t = b * 4 + n.d; if (t >= from && t < to) out.push({ b: t, n: n.n, high: n.high }); } return out; }; // 这几拍里的旋律
export const pitchAt = (list, beat) => { const c = place(list, beat).chord.high, near = tune(list, Math.max(0, beat - 2), beat + .1).at(-1)?.n ?? 72; return c.map(n => [n, n + 12]).flat().reduce((a, n) => Math.abs(n - near) < Math.abs(a - near) ? n : a); }; // 离旋律最近的和弦音
export const hz = n => 440 * 2 ** ((n - 69) / 12);
