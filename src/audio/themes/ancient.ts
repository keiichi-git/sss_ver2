// 古代ワールドの楽譜データ。64 ステップ＝8 分音符 × 8 小節ループ。
// D フリジアン・ドミナント（D E♭ F# G A B♭ C#）の砂漠の行進曲。E♭→F# の増 2 度がオリエンタルな香り。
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

// 小節ごとのルート（D / E♭ / G / A の行き来）。ドローン風に根音と 5 度を刻む
const ROOTS = [50, 50, 55, 51, 55, 57, 51, 50];

const CHORDS = [
  [62,66,69],[62,66,69],[67,70,74],[63,67,70],
  [67,70,74],[69,73,76],[63,67,70],[62,66,69],
];

// ① 道中「砂漠のキャラバン」
const ROAD_LEAD: Note[] = [
  74,N,75,N, 78,N,75,N,  74,N,N,N, 81,N,N,N,
  82,N,81,N, 79,N,78,N,  75,N,78,N, 74,N,N,N,
  79,N,81,N, 82,N,81,N,  79,N,78,N, 75,N,74,N,
  75,N,78,N, 81,N,85,N,  86,N,85,N, 81,N,74,N,
];
const ROAD_BASS: Note[] = Array.from({ length: 64 }, (_, i) => {
  const r = ROOTS[i >> 3];
  const s = i % 8;
  return s === 0 || s === 2 ? r : s === 4 || s === 6 ? r + 7 : null;
});
const ROAD_TIMP: Note[] = [38, 38, 43, 39, 43, 45, 39, 38];

// ② ボス「ファラオの玉座」
const BOSS_LEAD: Note[] = [
  74,74,75,74, 78,N,75,N,  74,N,75,78, 81,N,N,N,
  82,82,81,79, 78,N,75,N,  74,N,N,N, 75,78,81,N,
  86,N,85,N, 82,N,81,N,    79,N,78,N, 75,N,78,N,
  81,81,82,81, 79,78,75,78, 74,N,75,N, 74,N,N,N,
];
const BOSS_BASS: Note[] = Array.from({ length: 64 }, (_, i) => {
  const r = ROOTS[i >> 3];
  return i % 8 === 6 ? r + 7 : r;
});
const BOSS_CHORDS = [
  [62,66,69],[62,66,69],[67,70,74],[63,67,70],
  [62,66,69],[67,70,74],[63,67,70],[69,73,76],
];
const BOSS_TIMP: Note[] = [38, 38, 38, 43, 38, 38, 39, 45];

// ③ タイトル「ゆらめく砂の王国」（ゆったり神秘的）
const TITLE_LEAD: Note[] = [
  74,N,N,N, 75,N,78,N,  75,N,N,N, 74,N,N,N,
  81,N,N,N, 82,N,81,N,  79,N,N,N, 78,N,N,N,
  75,N,78,N, 81,N,N,N,  82,N,N,N, 81,N,79,N,
  78,N,75,N, 74,N,75,N, 74,N,N,N, N,N,N,N,
];
const TITLE_BASS: Note[] = Array.from({ length: 64 }, (_, i) => {
  const r = ROOTS[i >> 3];
  return i % 8 === 0 ? r : i % 8 === 4 ? r + 7 : null;
});
const TITLE_TIMP: Note[] = [38, N, N, N, 45, N, 38, N];

// ④ 勝利ファンファーレ：D 音階を駆け上がり、主和音でビシッと決める
function winJingle(t0: number, rank: JingleRank): void {
  const u = 0.11;
  const run = [74, 75, 78, 79, 81, 82, 85];
  run.forEach((m, i) => playBrassSection(t0 + i * u, m, u * 1.2, 0.18, false));
  const end = t0 + run.length * u;
  playBrassSection(end, 86, 1.3, 0.22, false);
  playStringsChord(end, [62, 66, 69, 74], 1.5, 0.14, false);
  playTimpani(t0, 38, 0.8, false);
  playTimpani(end, 38, 0.9, false);
  [62, 63, 66, 67, 69, 70, 73, 74].forEach((m, i) => playHarp(end + i * 0.05, m + 12, 0.1, false));
  if (rank !== 'C') playCymbal(end, 0.14, false);
  if (rank === 'S') {
    const e2 = end + 0.8;
    [74, 78, 81, 86].forEach((m, i) => playBrassSection(e2 + i * 0.13, m, i === 3 ? 1.2 : 0.2, 0.2, false));
    playStringsChord(e2 + 0.4, [66, 69, 74, 78], 1.3, 0.14, false);
    playTimpani(e2 + 0.4, 38, 0.9, false);
    playCymbal(e2 + 0.4, 0.18, false);
    [74, 75, 78, 81, 82, 85, 86].forEach((m, i) => playHarp(e2 + 0.4 + i * 0.06, m + 12, 0.1, false));
  }
}

// 敗北ジングル：半音で下りるコミカルな音。最後は「もう 1 回！」と立ち直る
function loseJingle(t0: number): void {
  const seq: Array<[number, number, number]> = [
    [74, 0, 0.2], [73, 0.22, 0.2], [72, 0.44, 0.2], [70, 0.66, 0.45],
  ];
  for (const [m, dt, d] of seq) {
    const f = 440 * Math.pow(2, (m - 69) / 12);
    playTone(t0 + dt, { type: 'triangle', freq: f * 1.04, endFreq: f * 0.96, dur: d + 0.1, vol: 0.2, lp: 1500, reverb: 0.3 });
  }
  playTimpani(t0 + 0.66, 38, 0.5, false);
  playHarp(t0 + 1.25, 75, 0.14, false);
  playHarp(t0 + 1.4, 81, 0.16, false);
  playBrassSection(t0 + 1.4, 74, 0.25, 0.14, false);
}

export const ancient: BgmTheme = {
  id: 'ancient',
  title: { bpm: 92, lead: TITLE_LEAD, bass: TITLE_BASS, chords: CHORDS, timp: TITLE_TIMP },
  road: {
    bpm: 128, lead: ROAD_LEAD, bass: ROAD_BASS, chords: CHORDS, timp: ROAD_TIMP,
    feverBpm: 142, feverShift: 2,
  },
  boss: {
    bpm: 148, lead: BOSS_LEAD, bass: BOSS_BASS, chords: BOSS_CHORDS, timp: BOSS_TIMP,
    ultimateBpm: 160,
  },
  winJingle,
  loseJingle,
};
