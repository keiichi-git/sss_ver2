// 原始ワールドの楽譜データ。64 ステップ＝8 分音符 × 8 小節ループ。
// A マイナー・ペンタトニック（A C D E G）。ティンパニとタムの連打、金管＆ストリングスの勇壮なトライバル・オーケストラ。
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

// 小節ごとのルート（A / A / C / D / A / C / E / A）
const ROOTS = [45, 45, 48, 50, 45, 48, 52, 45];

const CHORDS = [
  [57,60,64],[57,60,64],[60,64,67],[62,67,69],
  [57,60,64],[60,64,67],[64,67,69],[57,60,64],
];

// ① 道中「恐竜の大地を駆ける」（八分の連打ベース）
const ROAD_LEAD: Note[] = [
  69,N,N,72, 74,N,72,N,  69,N,N,67, 69,N,N,N,
  72,N,N,74, 76,N,74,N,  72,N,N,69, 72,N,N,N,
  74,N,N,76, 79,N,76,N,  74,N,72,N, 69,N,N,N,
  76,N,N,74, 72,N,69,N,  67,N,69,N, 69,N,N,N,
];
const ROAD_BASS: Note[] = Array.from({ length: 64 }, (_, i) => {
  const r = ROOTS[i >> 3];
  const s = i % 8;
  return s === 0 || s === 1 || s === 3 || s === 4 || s === 6 ? r : s === 7 ? r + 7 : null;
});
const ROAD_TIMP: Note[] = [33, 33, 36, 38, 33, 36, 40, 33];

// ② ボス「火山の覇者」（切迫した短い連打）
const BOSS_LEAD: Note[] = [
  81,81,N,79, 81,N,84,N,  81,81,N,79, 76,N,N,N,
  84,84,N,81, 84,N,86,N,  84,84,N,81, 79,N,N,N,
  86,86,N,84, 86,N,88,N,  86,84,81,84, 86,N,N,N,
  88,N,86,N, 84,N,81,N,   79,81,84,81, 81,N,N,N,
];
const BOSS_BASS: Note[] = Array.from({ length: 64 }, (_, i) => {
  const r = ROOTS[i >> 3];
  return i % 8 === 6 ? r + 7 : r;
});
const BOSS_CHORDS = CHORDS;
const BOSS_TIMP: Note[] = [33, 33, 36, 38, 33, 36, 40, 33];

// ③ タイトル「たき火のまわりで」（ゆったりしたペンタトニックの旋律とドローン）
const TITLE_LEAD: Note[] = [
  69,N,N,N, 72,N,N,N,  74,N,N,N, 72,N,N,N,
  76,N,N,N, 74,N,72,N, 69,N,N,N, N,N,N,N,
  72,N,N,N, 74,N,76,N, 79,N,N,N, 76,N,N,N,
  74,N,72,N, 69,N,67,N, 69,N,N,N, N,N,N,N,
];
const TITLE_BASS: Note[] = Array.from({ length: 64 }, (_, i) => {
  const r = ROOTS[i >> 3];
  return i % 8 === 0 ? r : i % 8 === 4 ? r + 7 : null;
});
const TITLE_TIMP: Note[] = [33, N, N, 33, 33, N, 36, N];

// ④ 勝利ファンファーレ：ペンタトニックを駆け上がり、タムの連打と金管で締める
function winJingle(t0: number, rank: JingleRank): void {
  const u = 0.11;
  const run = [69, 72, 74, 76, 79, 81, 84];
  run.forEach((m, i) => {
    playBrassSection(t0 + i * u, m, u * 1.2, 0.18, false);
    playTimpani(t0 + i * u, i % 2 ? 36 : 33, 0.45, false);
  });
  const end = t0 + run.length * u;
  playBrassSection(end, 88, 1.3, 0.22, false);
  playStringsChord(end, [57, 64, 69, 72], 1.5, 0.14, false);
  playTimpani(end, 33, 0.95, false);
  if (rank !== 'C') playCymbal(end, 0.14, false);
  if (rank === 'S') {
    const e2 = end + 0.8;
    [69, 72, 76, 81].forEach((m, i) => playBrassSection(e2 + i * 0.13, m, i === 3 ? 1.2 : 0.2, 0.2, false));
    playStringsChord(e2 + 0.4, [60, 67, 72, 76], 1.3, 0.14, false);
    [0, 0.1, 0.2, 0.3].forEach((d) => playTimpani(e2 + 0.4 + d, 33 + (d > 0.15 ? 5 : 0), 0.7, false));
    playCymbal(e2 + 0.4, 0.18, false);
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
  playTimpani(t0 + 0.66, 33, 0.5, false);
  playSnare(t0 + 1.25, 0.1, false);
  playTimpani(t0 + 1.4, 36, 0.6, false);
  playBrassSection(t0 + 1.4, 69, 0.25, 0.14, false);
}

export const prehistoric: BgmTheme = {
  id: 'prehistoric',
  title: { bpm: 88, lead: TITLE_LEAD, bass: TITLE_BASS, chords: CHORDS, timp: TITLE_TIMP },
  road: {
    bpm: 136, lead: ROAD_LEAD, bass: ROAD_BASS, chords: CHORDS, timp: ROAD_TIMP,
    feverBpm: 150, feverShift: 2,
  },
  boss: {
    bpm: 156, lead: BOSS_LEAD, bass: BOSS_BASS, chords: BOSS_CHORDS, timp: BOSS_TIMP,
    ultimateBpm: 170,
  },
  winJingle,
  loseJingle,
};
