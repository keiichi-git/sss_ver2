// 宇宙ワールドの楽譜データ。64 ステップ＝8 分音符 × 8 小節ループ。
// G マイナー系。宇宙を駆けるブラスファンファーレ＋キラキラ星屑シンセ＋ティンパニの、壮大なスペースオペラ。
import {
  playBrassSection,
  playCymbal,
  playSnare,
  playStringsChord,
  playTimpani,
  playTone,
} from '../synth';
import type { BgmTheme, JingleRank, Note } from './types';

const N = null;

// 小節ごとのルート（Gm / Gm / E♭ / F / Gm / E♭ / D / Gm）
const ROOTS = [43, 43, 39, 41, 43, 39, 38, 43];

const CHORDS = [
  [67,70,74],[67,70,74],[63,67,70],[65,69,72],
  [67,70,74],[63,67,70],[62,66,69],[67,70,74],
];

// ① 道中「ギャラクシー・クルーズ」（星屑のアルペジオで駆け抜ける疾走感）
const ROAD_LEAD: Note[] = [
  79,82,86,82, 91,86,82,86,  79,82,86,91, 94,91,86,N,
  75,79,82,79, 87,82,79,82,  77,81,84,81, 89,84,81,N,
  79,82,86,82, 91,86,82,86,  75,79,82,87, 82,79,75,79,
  74,78,81,78, 86,81,78,81,  79,82,86,91, 94,N,91,N,
];
const ROAD_BASS: Note[] = Array.from({ length: 64 }, (_, i) => {
  const r = ROOTS[i >> 3];
  return i % 2 === 0 ? r : r + 12;
});
const ROAD_TIMP: Note[] = [31, 31, 27, 29, 31, 27, 26, 31];

// ② ボス「銀河決戦」（ブラスが叩きつける切迫したオーケストラ）
const BOSS_LEAD: Note[] = [
  79,79,N,82, 79,N,86,N,  79,79,N,82, 86,N,N,N,
  75,75,N,79, 75,N,82,N,  77,77,N,81, 77,N,84,N,
  86,N,91,N, 86,N,82,N,   87,N,82,N, 87,91,87,82,
  81,N,86,N, 90,N,86,81,  91,89,86,82, 79,N,N,N,
];
const BOSS_BASS: Note[] = Array.from({ length: 64 }, (_, i) => {
  const r = ROOTS[i >> 3];
  return i % 8 === 7 ? r + 7 : i % 2 === 1 ? r + 12 : r;
});
const BOSS_TIMP: Note[] = [31, 31, 27, 29, 31, 27, 26, 31];

// ③ タイトル「星海のはじまり」（雄大で神秘的に広がる高音とパッド）
const TITLE_LEAD: Note[] = [
  74,N,N,N, 79,N,N,N,  82,N,N,N, 79,N,74,N,
  75,N,N,N, 79,N,82,N,  81,N,N,N, 77,N,N,N,
  86,N,N,N, 82,N,79,N,  87,N,N,N, 82,N,79,N,
  78,N,N,N, 81,N,86,N,  79,N,N,N, N,N,N,N,
];
const TITLE_BASS: Note[] = Array.from({ length: 64 }, (_, i) => {
  const r = ROOTS[i >> 3];
  return i % 8 === 0 ? r : i % 8 === 4 ? r + 7 : null;
});
const TITLE_TIMP: Note[] = [31, N, N, N, 31, N, 34, N];

const midiFreq = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);

// キラキラ星屑シンセの一音（サイン波＋高域の倍音）
function star(t: number, m: number, vol = 0.12, dur = 0.5): void {
  const f = midiFreq(m);
  playTone(t, { type: 'sine', freq: f, dur, vol, attack: 0.003, reverb: 0.4 });
  playTone(t, { type: 'sine', freq: f * 2, dur: dur * 0.5, vol: vol * 0.4, attack: 0.003, reverb: 0.4 });
  playTone(t, { type: 'triangle', freq: f * 3, dur: dur * 0.3, vol: vol * 0.15, reverb: 0.4 });
}

// ④ 勝利ファンファーレ：ブラスが宇宙へ駆け上がり、星屑がきらめく和音で締める
function winJingle(t0: number, rank: JingleRank): void {
  const u = 0.1;
  const run = [55, 62, 67, 70, 74, 79, 82];
  run.forEach((m, i) => {
    playBrassSection(t0 + i * u, m, u * 1.2, 0.17, false);
    star(t0 + i * u, m + 24, 0.08, 0.3);
    playTimpani(t0 + i * u, i % 2 ? 36 : 31, 0.35, false);
  });
  const end = t0 + run.length * u;
  playBrassSection(end, 86, 1.4, 0.22, false);
  playBrassSection(end, 74, 1.4, 0.17, false);
  star(end, 98, 0.12, 1.4);
  playStringsChord(end, [55, 62, 67, 70], 1.4, 0.14, false);
  playTimpani(end, 31, 0.9, false);
  if (rank !== 'C') playCymbal(end, 0.14, false);
  if (rank === 'S') {
    const e2 = end + 0.8;
    [79, 82, 86, 91].forEach((m, i) => {
      playBrassSection(e2 + i * 0.13, m, i === 3 ? 1.3 : 0.2, 0.2, false);
      star(e2 + i * 0.13, m + 12, 0.12, i === 3 ? 1.3 : 0.35);
    });
    playStringsChord(e2 + 0.5, [55, 62, 67, 74], 1.3, 0.14, false);
    [0, 0.1, 0.2, 0.3].forEach((d) => playTimpani(e2 + 0.5 + d, 31 + (d > 0.15 ? 5 : 0), 0.7, false));
    playCymbal(e2 + 0.5, 0.18, false);
    playSnare(e2 + 0.5, 0.12, false);
  }
}

// 敗北ジングル：ブラスが沈む。最後は「もう 1 回！」と星が瞬く
function loseJingle(t0: number): void {
  const seq: Array<[number, number]> = [
    [79, 0], [75, 0.22], [72, 0.44], [67, 0.66],
  ];
  for (const [m, dt] of seq) playBrassSection(t0 + dt, m, 0.26, 0.15, false);
  playTimpani(t0 + 0.66, 31, 0.5, false);
  playSnare(t0 + 1.3, 0.1, false);
  playTimpani(t0 + 1.45, 43, 0.6, false);
  star(t0 + 1.45, 86, 0.13, 0.6);
}

export const space: BgmTheme = {
  id: 'space',
  title: { bpm: 84, lead: TITLE_LEAD, bass: TITLE_BASS, chords: CHORDS, timp: TITLE_TIMP },
  road: {
    bpm: 144, lead: ROAD_LEAD, bass: ROAD_BASS, chords: CHORDS, timp: ROAD_TIMP,
    feverBpm: 160, feverShift: 2,
  },
  boss: {
    bpm: 156, lead: BOSS_LEAD, bass: BOSS_BASS, chords: CHORDS, timp: BOSS_TIMP,
    ultimateBpm: 172,
  },
  winJingle,
  loseJingle,
};
