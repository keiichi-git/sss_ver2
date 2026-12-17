// 神話ワールドの楽譜データ。64 ステップ＝8 分音符 × 8 小節ループ。
// D メジャー（D E F# G A B C#）。ハープのアルペジオと金管ファンファーレで描く、荘厳で神々しい天空のオーケストラ。
import {
  playBrassSection,
  playCymbal,
  playHarp,
  playStringsChord,
  playTimpani,
  playTone,
} from '../synth';
import type { BgmTheme, JingleRank, Note } from './types';

const N = null;

// 小節ごとのルート（D / A / Bm / G / D / G / A / D）
const ROOTS = [50, 45, 47, 43, 50, 43, 45, 50];

const CHORDS = [
  [62,66,69],[61,64,69],[62,66,71],[59,62,67],
  [62,66,69],[59,62,67],[61,64,69],[62,66,69],
];

// ① 道中「雲海のかけ上がり」
const ROAD_LEAD: Note[] = [
  78,N,81,N, 86,N,81,N,  85,N,81,N, 76,N,N,N,
  78,N,83,N, 86,N,83,N,  79,N,83,N, 86,N,N,N,
  86,N,85,N, 81,N,78,N,  79,N,83,N, 86,N,83,N,
  79,N,85,N, 81,N,85,N,  86,N,81,N, 78,N,N,N,
];
const ROAD_BASS: Note[] = Array.from({ length: 64 }, (_, i) => {
  const r = ROOTS[i >> 3];
  const s = i % 8;
  return s === 0 || s === 3 ? r : s === 4 || s === 6 ? r + 7 : null;
});
const ROAD_TIMP: Note[] = [38, 33, 35, 31, 38, 31, 33, 38];

// ② ボス「オリンポスの雷鳴」
const BOSS_LEAD: Note[] = [
  86,86,85,86, 90,N,88,N,  85,85,83,85, 88,N,N,N,
  86,86,88,90, 91,N,90,N,  88,88,86,85, 86,N,N,N,
  91,N,90,N, 88,N,86,N,    83,N,86,N, 90,N,88,N,
  85,85,86,85, 83,81,85,88, 86,N,90,N, 86,N,N,N,
];
const BOSS_BASS: Note[] = Array.from({ length: 64 }, (_, i) => {
  const r = ROOTS[i >> 3];
  return i % 8 === 6 ? r + 7 : r;
});
const BOSS_CHORDS = CHORDS;
const BOSS_TIMP: Note[] = [38, 38, 35, 31, 38, 31, 33, 38];

// ③ タイトル「天空の神殿」（ゆったり荘厳・ハープの揺らぎ）
const TITLE_LEAD: Note[] = [
  78,N,N,N, 81,N,N,N,  85,N,N,N, 81,N,N,N,
  83,N,N,N, 86,N,N,N,  85,N,83,N, 79,N,N,N,
  78,N,81,N, 86,N,N,N, 85,N,N,N, 83,N,81,N,
  79,N,83,N, 85,N,81,N, 78,N,N,N, N,N,N,N,
];
const TITLE_BASS: Note[] = Array.from({ length: 64 }, (_, i) => {
  const r = ROOTS[i >> 3];
  return i % 8 === 0 ? r : i % 8 === 4 ? r + 7 : null;
});
const TITLE_TIMP: Note[] = [38, N, N, N, 33, N, 38, N];

// ④ 勝利ファンファーレ：D メジャーのアルペジオを駆け上がり、ハープのグリッサンドで締める
function winJingle(t0: number, rank: JingleRank): void {
  const u = 0.11;
  const run = [74, 78, 81, 83, 86, 88, 90];
  run.forEach((m, i) => playBrassSection(t0 + i * u, m, u * 1.2, 0.18, false));
  const end = t0 + run.length * u;
  playBrassSection(end, 93, 1.3, 0.22, false);
  playStringsChord(end, [62, 66, 69, 74], 1.5, 0.14, false);
  playTimpani(t0, 38, 0.8, false);
  playTimpani(end, 38, 0.9, false);
  [62, 66, 69, 74, 78, 81, 86, 90].forEach((m, i) => playHarp(end + i * 0.05, m + 12, 0.1, false));
  if (rank !== 'C') playCymbal(end, 0.14, false);
  if (rank === 'S') {
    const e2 = end + 0.8;
    [74, 78, 81, 86].forEach((m, i) => playBrassSection(e2 + i * 0.13, m, i === 3 ? 1.2 : 0.2, 0.2, false));
    playStringsChord(e2 + 0.4, [66, 69, 74, 78], 1.3, 0.14, false);
    playTimpani(e2 + 0.4, 38, 0.9, false);
    playCymbal(e2 + 0.4, 0.18, false);
    [74, 76, 78, 81, 83, 86, 88].forEach((m, i) => playHarp(e2 + 0.4 + i * 0.06, m + 12, 0.1, false));
  }
}

// 敗北ジングル：半音で下りるコミカルな音。最後は「もう 1 回！」と立ち直る
function loseJingle(t0: number): void {
  const seq: Array<[number, number, number]> = [
    [76, 0, 0.2], [75, 0.22, 0.2], [74, 0.44, 0.2], [71, 0.66, 0.45],
  ];
  for (const [m, dt, d] of seq) {
    const f = 440 * Math.pow(2, (m - 69) / 12);
    playTone(t0 + dt, { type: 'triangle', freq: f * 1.04, endFreq: f * 0.96, dur: d + 0.1, vol: 0.2, lp: 1500, reverb: 0.3 });
  }
  playTimpani(t0 + 0.66, 38, 0.5, false);
  playHarp(t0 + 1.25, 78, 0.14, false);
  playHarp(t0 + 1.4, 86, 0.16, false);
  playBrassSection(t0 + 1.4, 74, 0.25, 0.14, false);
}

export const myth: BgmTheme = {
  id: 'myth',
  title: { bpm: 84, lead: TITLE_LEAD, bass: TITLE_BASS, chords: CHORDS, timp: TITLE_TIMP },
  road: {
    bpm: 132, lead: ROAD_LEAD, bass: ROAD_BASS, chords: CHORDS, timp: ROAD_TIMP,
    feverBpm: 146, feverShift: 2,
  },
  boss: {
    bpm: 152, lead: BOSS_LEAD, bass: BOSS_BASS, chords: BOSS_CHORDS, timp: BOSS_TIMP,
    ultimateBpm: 166,
  },
  winJingle,
  loseJingle,
};
