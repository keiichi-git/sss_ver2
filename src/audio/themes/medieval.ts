// 中世ワールドの楽譜データ（オーナー試聴承認済み）。64 ステップ＝8 分音符 × 8 小節ループ。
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

// ① 道中行進曲「王都への大行進」（D メジャー）
const ROAD_LEAD: Note[] = [
  74,N,78,N, 81,N,81,83,  81,N,78,N, 74,N,N,N,
  79,N,78,N, 76,N,74,N, 76,N,78,N, 81,N,N,N,
  83,N,86,N, 85,N,83,N, 81,N,78,N, 79,N,78,N,
  76,N,78,N, 79,N,81,N, 83,N,85,N, 86,N,N,N,
];
const ROAD_BASS: Note[] = [
  50,N,57,N, 50,N,57,N, 50,N,57,N, 50,N,54,N,
  55,N,50,N, 55,N,50,N, 57,N,52,N, 57,N,55,N,
  59,N,54,N, 59,N,54,N, 55,N,50,N, 55,N,54,N,
  52,N,55,N, 57,N,52,N, 57,N,57,N, 50,N,N,N,
];
const ROAD_CHORDS = [
  [62,66,69],[62,66,69],[67,71,74],[69,73,76],
  [71,74,78],[67,71,74],[64,67,71],[69,73,76],
];
const ROAD_TIMP: Note[] = [38, 38, 43, 45, 47, 43, 40, 45];

// ② ボス交響曲「王座の決戦」（D マイナー）
const BOSS_LEAD: Note[] = [
  74,N,74,77, 81,N,79,N, 77,N,76,N, 74,N,72,N,
  70,N,74,N, 77,N,76,N, 72,N,76,N, 79,N,N,N,
  81,N,81,82, 81,N,79,N, 77,N,79,N, 81,N,84,N,
  82,N,81,N, 79,N,77,N, 76,N,79,N, 81,N,N,N,
];
const BOSS_BASS: Note[] = [
  50,50,50,50, 50,50,53,50, 50,50,50,50, 50,50,48,50,
  46,46,46,46, 46,46,50,46, 48,48,48,48, 48,48,52,48,
  50,50,50,50, 50,50,57,50, 53,53,53,53, 53,53,57,53,
  55,55,55,55, 55,55,58,55, 57,57,57,57, 57,57,55,52,
];
const BOSS_CHORDS = [
  [57,62,65],[57,62,65],[58,62,65],[60,64,67],
  [57,62,65],[60,65,69],[58,62,67],[57,61,64],
];
const BOSS_TIMP: Note[] = [38, 38, 34, 36, 38, 41, 43, 45];

// ③ タイトル曲（D メジャー・ゆったり勇ましい序曲。ハープ＆ストリングス＆ホルン中心）
const TITLE_LEAD: Note[] = [
  74,N,N,N, 73,N,74,N,  76,N,N,N, 73,N,N,N,
  74,N,71,N, 74,N,78,N,  78,N,N,N, 76,N,73,N,
  71,N,74,N, 79,N,N,N,  78,N,74,N, 69,N,74,N,
  76,N,74,N, 71,N,74,N,  73,N,N,N, 69,N,N,N,
];
const TITLE_ROOTS = [50, 45, 47, 42, 43, 50, 43, 45];
const TITLE_BASS: Note[] = Array.from({ length: 64 }, (_, i) =>
  i % 4 === 0 ? TITLE_ROOTS[i >> 3] : null,
);
const TITLE_CHORDS = [
  [62,66,69],[61,64,69],[62,66,71],[61,66,69],
  [62,67,71],[62,66,69],[62,67,71],[61,64,69],
];
const TITLE_TIMP: Note[] = [38, N, N, N, 43, N, N, 45];

// ④ 勝利ファンファーレ D5-D5-D5-F#5-A5-D6（S ランクはさらに華やかに）
function winJingle(t0: number, rank: JingleRank): void {
  const u = 0.13;
  const seq: Array<[number, number, number]> = [
    [74, 0, u], [74, u, u], [74, u * 2, u], [78, u * 3, u * 1.6], [81, u * 4.6, u * 1.6], [86, u * 6.2, 1.3],
  ];
  for (const [m, dt, d] of seq) playBrassSection(t0 + dt, m, d, 0.2, false);
  const end = t0 + u * 6.2;
  playStringsChord(end, [62, 66, 69, 74], 1.5, 0.14, false);
  playTimpani(t0, 38, 0.8, false);
  playTimpani(end, 38, 0.9, false);
  // ハープ・グリッサンド（D メジャー音階）
  const scale = [62, 64, 66, 67, 69, 71, 73, 74, 76, 78, 79, 81, 83, 85, 86];
  scale.forEach((m, i) => playHarp(end + i * 0.04, m + 12, 0.1, false));
  if (rank !== 'C') playCymbal(end, 0.14, false);
  if (rank === 'S') {
    const e2 = end + 0.75;
    playBrassSection(e2, 74, 0.2, 0.2, false);
    playBrassSection(e2 + 0.14, 78, 0.2, 0.2, false);
    playBrassSection(e2 + 0.28, 81, 0.2, 0.2, false);
    playBrassSection(e2 + 0.42, 86, 1.2, 0.22, false);
    playStringsChord(e2 + 0.42, [66, 69, 74, 78], 1.3, 0.14, false);
    playTimpani(e2 + 0.42, 38, 0.9, false);
    playCymbal(e2 + 0.42, 0.18, false);
    [74, 78, 81, 86, 90, 93, 98].forEach((m, i) => playHarp(e2 + 0.42 + i * 0.06, m, 0.1, false));
  }
}

// 敗北ジングル：悔しくもコミカル。最後は「もう 1 回！」と上向きに終わる
function loseJingle(t0: number): void {
  const seq: Array<[number, number, number]> = [
    [67, 0, 0.2], [65, 0.22, 0.2], [64, 0.44, 0.2], [62, 0.66, 0.45],
  ];
  for (const [m, dt, d] of seq) {
    const f = 440 * Math.pow(2, (m - 69) / 12);
    playTone(t0 + dt, { type: 'triangle', freq: f * 1.04, endFreq: f * 0.96, dur: d + 0.1, vol: 0.2, lp: 1500, reverb: 0.3 });
  }
  playTimpani(t0 + 0.66, 38, 0.5, false);
  // ぴょこっと立ち直る「もう 1 回！」
  playHarp(t0 + 1.25, 74, 0.14, false);
  playHarp(t0 + 1.4, 81, 0.16, false);
  playBrassSection(t0 + 1.4, 74, 0.25, 0.14, false);
}

export const medieval: BgmTheme = {
  id: 'medieval',
  title: { bpm: 108, lead: TITLE_LEAD, bass: TITLE_BASS, chords: TITLE_CHORDS, timp: TITLE_TIMP },
  road: {
    bpm: 136, lead: ROAD_LEAD, bass: ROAD_BASS, chords: ROAD_CHORDS, timp: ROAD_TIMP,
    feverBpm: 150, feverShift: 2,
  },
  boss: {
    bpm: 146, lead: BOSS_LEAD, bass: BOSS_BASS, chords: BOSS_CHORDS, timp: BOSS_TIMP,
    ultimateBpm: 158,
  },
  winJingle,
  loseJingle,
};
