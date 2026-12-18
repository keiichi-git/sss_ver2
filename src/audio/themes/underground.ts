// 地底ワールドの楽譜データ。64 ステップ＝8 分音符 × 8 小節ループ。
// D マイナー系。クリスタルベル風の高音アルペジオと、重厚な低音ベース＆ティンパニの神秘的な地底洞窟。
import {
  playCymbal,
  playHarp,
  playSnare,
  playStringsChord,
  playTimpani,
  playTone,
} from '../synth';
import type { BgmTheme, JingleRank, Note } from './types';

const N = null;

// 小節ごとのルート（D / D / B♭ / C / D / F / A / D）
const ROOTS = [38, 38, 46, 48, 38, 41, 45, 38];

const CHORDS = [
  [62,65,69],[62,65,69],[58,62,65],[60,64,67],
  [62,65,69],[60,65,69],[57,61,64],[62,65,69],
];

// ① 道中「きらめく地底の洞窟」（クリスタルのアルペジオ＋ずしんと響く低音）
const ROAD_LEAD: Note[] = [
  74,77,81,77, 86,81,77,81,  74,77,81,77, 86,81,77,N,
  70,74,77,74, 82,77,74,77,  72,76,79,76, 84,79,76,N,
  74,77,81,77, 86,81,77,81,  72,77,81,77, 84,81,77,N,
  69,73,76,73, 81,76,73,76,  74,77,81,86, 81,77,74,N,
];
const ROAD_BASS: Note[] = Array.from({ length: 64 }, (_, i) => {
  const r = ROOTS[i >> 3];
  const s = i % 8;
  return s === 0 || s === 3 || s === 4 ? r : s === 6 ? r + 7 : null;
});
const ROAD_TIMP: Note[] = [33, 33, 31, 33, 33, 36, 33, 33];

// ② ボス「地底の主」（低く重い連打と、切迫した高音の刻み）
const BOSS_LEAD: Note[] = [
  81,81,N,77, 81,N,86,N,  81,81,N,77, 74,N,N,N,
  82,82,N,77, 82,N,86,N,  84,84,N,79, 76,N,N,N,
  86,86,N,81, 86,N,89,N,  84,81,77,81, 84,N,N,N,
  85,N,88,N, 85,N,81,N,   86,84,81,77, 74,N,N,N,
];
const BOSS_BASS: Note[] = Array.from({ length: 64 }, (_, i) => {
  const r = ROOTS[i >> 3];
  return i % 8 === 6 ? r + 7 : r;
});
const BOSS_TIMP: Note[] = [33, 33, 31, 33, 33, 36, 33, 33];

// ③ タイトル「ひみつの洞窟」（ゆったりしたベルの旋律とドローン）
const TITLE_LEAD: Note[] = [
  74,N,N,N, 77,N,N,N,  81,N,N,N, 77,N,N,N,
  82,N,N,N, 81,N,77,N, 74,N,N,N, N,N,N,N,
  84,N,N,N, 81,N,77,N, 72,N,N,N, 76,N,N,N,
  81,N,N,N, 77,N,76,N, 74,N,N,N, N,N,N,N,
];
const TITLE_BASS: Note[] = Array.from({ length: 64 }, (_, i) => {
  const r = ROOTS[i >> 3];
  return i % 8 === 0 ? r : i % 8 === 4 ? r + 7 : null;
});
const TITLE_TIMP: Note[] = [33, N, N, N, 33, N, 36, N];

const midiFreq = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);

// クリスタルベル風の一音（高音の三角波＋倍音）
function bell(t: number, m: number, vol = 0.14, dur = 0.7): void {
  playTone(t, { type: 'sine', freq: midiFreq(m), dur, vol, attack: 0.003, reverb: 0.45 });
  playTone(t, { type: 'sine', freq: midiFreq(m) * 2.76, dur: dur * 0.5, vol: vol * 0.3, attack: 0.003, reverb: 0.4 });
}

// ④ 勝利ファンファーレ：クリスタルが駆け上がり、きらめく和音とティンパニで締める
function winJingle(t0: number, rank: JingleRank): void {
  const u = 0.1;
  const run = [74, 77, 81, 84, 86, 89, 93];
  run.forEach((m, i) => {
    bell(t0 + i * u, m, 0.15, 0.5);
    playTimpani(t0 + i * u, i % 2 ? 36 : 33, 0.4, false);
  });
  const end = t0 + run.length * u;
  bell(end, 98, 0.18, 1.5);
  bell(end, 86, 0.16, 1.5);
  playStringsChord(end, [50, 57, 62, 65], 1.5, 0.14, false);
  playTimpani(end, 33, 0.95, false);
  if (rank !== 'C') playCymbal(end, 0.14, false);
  if (rank === 'S') {
    const e2 = end + 0.8;
    [74, 77, 81, 86].forEach((m, i) => bell(e2 + i * 0.13, m + 12, 0.17, i === 3 ? 1.3 : 0.4));
    playStringsChord(e2 + 0.4, [53, 60, 65, 69], 1.3, 0.14, false);
    [0, 0.1, 0.2, 0.3].forEach((d) => playTimpani(e2 + 0.4 + d, 33 + (d > 0.15 ? 5 : 0), 0.7, false));
    playCymbal(e2 + 0.4, 0.18, false);
    playHarp(e2 + 0.5, 86, 0.14, false);
  }
}

// 敗北ジングル：ぽろんと下りるベル。最後は「もう 1 回！」と立ち直る
function loseJingle(t0: number): void {
  const seq: Array<[number, number]> = [
    [81, 0], [79, 0.22], [77, 0.44], [74, 0.66],
  ];
  for (const [m, dt] of seq) {
    const f = midiFreq(m);
    playTone(t0 + dt, { type: 'triangle', freq: f * 1.03, endFreq: f * 0.97, dur: 0.3, vol: 0.18, lp: 2000, reverb: 0.4 });
  }
  playTimpani(t0 + 0.66, 33, 0.5, false);
  playSnare(t0 + 1.25, 0.1, false);
  playTimpani(t0 + 1.4, 38, 0.6, false);
  bell(t0 + 1.4, 86, 0.14, 0.6);
}

export const underground: BgmTheme = {
  id: 'underground',
  title: { bpm: 84, lead: TITLE_LEAD, bass: TITLE_BASS, chords: CHORDS, timp: TITLE_TIMP },
  road: {
    bpm: 132, lead: ROAD_LEAD, bass: ROAD_BASS, chords: CHORDS, timp: ROAD_TIMP,
    feverBpm: 148, feverShift: 3,
  },
  boss: {
    bpm: 152, lead: BOSS_LEAD, bass: BOSS_BASS, chords: CHORDS, timp: BOSS_TIMP,
    ultimateBpm: 168,
  },
  winJingle,
  loseJingle,
};
