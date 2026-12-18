// 混沌ワールドの楽譜データ。64 ステップ＝8 分音符 × 8 小節ループ。
// C メジャー系。おもちゃのピアノ・鉄琴・リコーダーが跳ねる、ハチャメチャで可愛いおもちゃ箱ファンタジー。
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

// 小節ごとのルート（C / Am / F / G / C / F / G / C）
const ROOTS = [36, 33, 29, 31, 36, 29, 31, 36];

const CHORDS = [
  [60,64,67],[57,60,64],[57,60,65],[59,62,67],
  [60,64,67],[57,60,65],[59,62,67],[60,64,67],
];

// ① 道中「おもちゃのこうしん」（跳ねるおもちゃピアノの軽快な行進）
const ROAD_LEAD: Note[] = [
  76,79,84,79, 76,79,84,N,  76,81,84,81, 76,81,88,N,
  77,81,84,81, 77,81,84,N,  79,83,86,83, 79,83,86,N,
  84,N,79,N, 76,79,84,N,    81,N,77,N, 81,84,89,N,
  83,N,79,N, 83,86,91,N,    84,79,76,79, 84,N,N,N,
];
const ROAD_BASS: Note[] = Array.from({ length: 64 }, (_, i) => {
  const r = ROOTS[i >> 3];
  return i % 2 === 0 ? r : r + 12;
});
const ROAD_TIMP: Note[] = [...ROOTS];

// ② ボス「おもちゃ箱ひっくり返し」（みんなで大合奏のハチャメチャ行進）
const BOSS_LEAD: Note[] = [
  84,84,79,84, 88,84,79,N,  81,81,76,81, 84,81,88,N,
  84,84,81,84, 89,84,81,N,  86,86,83,86, 91,86,83,N,
  88,84,88,91, 88,84,79,N,  89,84,89,93, 89,84,81,N,
  91,86,91,86, 83,86,91,N,  84,88,91,88, 84,N,N,N,
];
const BOSS_BASS: Note[] = Array.from({ length: 64 }, (_, i) => {
  const r = ROOTS[i >> 3];
  return i % 8 === 7 ? r + 7 : i % 2 === 1 ? r + 12 : r;
});
const BOSS_TIMP: Note[] = [...ROOTS];

// ③ タイトル「ふしぎなおもちゃ箱」（のんびり、ふんわり不思議）
const TITLE_LEAD: Note[] = [
  76,N,N,N, 79,N,84,N,  81,N,N,N, 79,N,76,N,
  77,N,N,N, 81,N,84,N,  83,N,N,N, 79,N,74,N,
  76,N,79,N, 84,N,88,N, 89,N,N,N, 84,N,81,N,
  83,N,86,N, 83,N,79,N, 84,N,N,N, N,N,N,N,
];
const TITLE_BASS: Note[] = Array.from({ length: 64 }, (_, i) => {
  const r = ROOTS[i >> 3];
  return i % 8 === 0 ? r : i % 8 === 4 ? r + 7 : null;
});
const TITLE_TIMP: Note[] = [36, N, N, N, 36, N, 31, N];

const midiFreq = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);

// 鉄琴（グロッケン）の一音：高いサイン波＋金属っぽい倍音
function glock(t: number, m: number, vol = 0.1, dur = 0.5): void {
  const f = midiFreq(m);
  playTone(t, { type: 'sine', freq: f, dur, vol, attack: 0.002, reverb: 0.4 });
  playTone(t, { type: 'sine', freq: f * 4, dur: dur * 0.3, vol: vol * 0.25, attack: 0.002, reverb: 0.4 });
}

// おもちゃのピアノ風の一音：三角波＋短い倍音
function toy(t: number, m: number, vol = 0.12, dur = 0.25): void {
  const f = midiFreq(m);
  playTone(t, { type: 'triangle', freq: f, dur, vol, attack: 0.002, reverb: 0.2 });
  playTone(t, { type: 'sine', freq: f * 2, dur: dur * 0.5, vol: vol * 0.35, attack: 0.002, reverb: 0.2 });
}

// ④ 勝利ジングル：おもちゃのピアノと鉄琴がぴょんぴょん駆け上がり、ポンと弾けて締める
function winJingle(t0: number, rank: JingleRank): void {
  const u = 0.1;
  const run = [72, 76, 79, 84, 88, 91];
  run.forEach((m, i) => {
    toy(t0 + i * u, m, 0.14, 0.2);
    glock(t0 + i * u, m + 12, 0.08, 0.3);
    playTimpani(t0 + i * u, i % 2 ? 31 : 36, 0.3, false);
  });
  const end = t0 + run.length * u;
  playBrassSection(end, 84, 1.3, 0.16, false);
  playBrassSection(end, 76, 1.3, 0.12, false);
  glock(end, 96, 0.12, 1.3);
  playStringsChord(end, [60, 64, 67, 72], 1.3, 0.12, false);
  playTimpani(end, 36, 0.8, false);
  if (rank !== 'C') playCymbal(end, 0.12, false);
  if (rank === 'S') {
    const e2 = end + 0.8;
    [79, 84, 88, 91].forEach((m, i) => {
      toy(e2 + i * 0.12, m, 0.16, i === 3 ? 1.0 : 0.2);
      glock(e2 + i * 0.12, m + 12, 0.12, i === 3 ? 1.2 : 0.3);
    });
    playStringsChord(e2 + 0.48, [60, 64, 67, 72], 1.2, 0.13, false);
    playBrassSection(e2 + 0.48, 88, 1.2, 0.16, false);
    playCymbal(e2 + 0.48, 0.16, false);
    playSnare(e2 + 0.48, 0.1, false);
  }
}

// 敗北ジングル：ぽよんと転んで、最後は「もう 1 回！」と鉄琴が鳴る
function loseJingle(t0: number): void {
  const seq: Array<[number, number]> = [
    [79, 0], [76, 0.2], [72, 0.4], [67, 0.6],
  ];
  for (const [m, dt] of seq) toy(t0 + dt, m, 0.14, 0.25);
  playTimpani(t0 + 0.6, 31, 0.4, false);
  glock(t0 + 1.2, 84, 0.1, 0.4);
  glock(t0 + 1.35, 88, 0.12, 0.6);
}

export const chaos: BgmTheme = {
  id: 'chaos',
  title: { bpm: 88, lead: TITLE_LEAD, bass: TITLE_BASS, chords: CHORDS, timp: TITLE_TIMP },
  road: {
    bpm: 140, lead: ROAD_LEAD, bass: ROAD_BASS, chords: CHORDS, timp: ROAD_TIMP,
    feverBpm: 156, feverShift: 2,
  },
  boss: {
    bpm: 152, lead: BOSS_LEAD, bass: BOSS_BASS, chords: CHORDS, timp: BOSS_TIMP,
    ultimateBpm: 168,
  },
  winJingle,
  loseJingle,
};
