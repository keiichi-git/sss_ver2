// 未来ワールドの楽譜データ。64 ステップ＝8 分音符 × 8 小節ループ。
// E マイナー系。疾走するアルペジオシンセ＋キラキラ FM リード＋タイトな電子ビートの、シンセウェーブ＆エレクトロ。
import {
  playCymbal,
  playSnare,
  playStringsChord,
  playTimpani,
  playTone,
} from '../synth';
import type { BgmTheme, JingleRank, Note } from './types';

const N = null;

// 小節ごとのルート（Em / Em / C / D / Em / C / Bm / Em）
const ROOTS = [40, 40, 48, 50, 40, 48, 47, 40];

const CHORDS = [
  [64,67,71],[64,67,71],[60,64,67],[62,66,69],
  [64,67,71],[60,64,67],[59,62,66],[64,67,71],
];

// ① 道中「ネオンの高速レーン」（疾走するアルペジオ＋うねるオクターブベース）
const ROAD_LEAD: Note[] = [
  76,79,83,79, 88,83,79,83,  76,79,83,79, 88,91,88,N,
  72,76,79,76, 84,79,76,79,  74,78,81,78, 86,81,78,N,
  76,79,83,79, 88,83,79,83,  72,76,79,84, 79,76,72,76,
  71,74,78,74, 83,78,74,78,  76,79,83,88, 91,88,83,N,
];
const ROAD_BASS: Note[] = Array.from({ length: 64 }, (_, i) => {
  const r = ROOTS[i >> 3];
  return i % 2 === 0 ? r : r + 12;
});
const ROAD_TIMP: Note[] = [31, 31, 33, 31, 31, 33, 31, 36];

// ② ボス「暴走するメインフレーム」（ハイテンションな刻みと突き刺さるリード）
const BOSS_LEAD: Note[] = [
  88,88,N,83, 88,N,91,N,  88,88,N,83, 79,N,N,N,
  84,84,N,79, 84,N,88,N,  86,86,N,81, 86,N,90,N,
  88,N,91,N, 88,N,83,N,   84,88,91,88, 84,79,76,N,
  83,N,86,N, 90,N,86,83,  88,86,83,79, 76,N,N,N,
];
const BOSS_BASS: Note[] = Array.from({ length: 64 }, (_, i) => {
  const r = ROOTS[i >> 3];
  return i % 8 === 7 ? r + 7 : i % 2 === 1 ? r + 12 : r;
});
const BOSS_TIMP: Note[] = [33, 33, 36, 33, 33, 36, 38, 33];

// ③ タイトル「さいはての未来都市」（ふわりと浮かぶ高音とゆったりしたパッド）
const TITLE_LEAD: Note[] = [
  76,N,N,N, 79,N,N,N,  83,N,N,N, 79,N,76,N,
  84,N,N,N, 79,N,76,N, 78,N,N,N, 81,N,N,N,
  83,N,N,N, 79,N,N,N,  84,N,N,N, 88,N,84,N,
  83,N,N,N, 78,N,74,N, 76,N,N,N, N,N,N,N,
];
const TITLE_BASS: Note[] = Array.from({ length: 64 }, (_, i) => {
  const r = ROOTS[i >> 3];
  return i % 8 === 0 ? r : i % 8 === 4 ? r + 7 : null;
});
const TITLE_TIMP: Note[] = [31, N, N, N, 31, N, 33, N];

const midiFreq = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);

// キラキラ FM リード風の一音（サイン波＋非整数倍の倍音）
function fm(t: number, m: number, vol = 0.14, dur = 0.5): void {
  const f = midiFreq(m);
  playTone(t, { type: 'sine', freq: f, dur, vol, attack: 0.003, reverb: 0.35 });
  playTone(t, { type: 'sine', freq: f * 3.5, dur: dur * 0.4, vol: vol * 0.35, attack: 0.003, reverb: 0.3 });
  playTone(t, { type: 'square', freq: f * 2, dur: dur * 0.6, vol: vol * 0.1, lp: 3000, reverb: 0.3 });
}

// ④ 勝利ファンファーレ：電子ビートとともにシンセが駆け上がり、きらめく和音で締める
function winJingle(t0: number, rank: JingleRank): void {
  const u = 0.09;
  const run = [64, 67, 71, 76, 79, 83, 88];
  run.forEach((m, i) => {
    fm(t0 + i * u, m, 0.15, 0.4);
    playTimpani(t0 + i * u, i % 2 ? 36 : 31, 0.35, false);
    if (i % 2 === 1) playSnare(t0 + i * u, 0.07, false);
  });
  const end = t0 + run.length * u;
  fm(end, 95, 0.17, 1.4);
  fm(end, 83, 0.15, 1.4);
  playStringsChord(end, [52, 59, 64, 67], 1.4, 0.14, false);
  playTimpani(end, 28, 0.9, false);
  if (rank !== 'C') playCymbal(end, 0.14, false);
  if (rank === 'S') {
    const e2 = end + 0.8;
    [76, 79, 83, 88].forEach((m, i) => fm(e2 + i * 0.12, m + 12, 0.16, i === 3 ? 1.3 : 0.35));
    playStringsChord(e2 + 0.4, [55, 59, 64, 71], 1.3, 0.14, false);
    [0, 0.1, 0.2, 0.3].forEach((d) => playTimpani(e2 + 0.4 + d, 31 + (d > 0.15 ? 5 : 0), 0.7, false));
    playCymbal(e2 + 0.4, 0.18, false);
    playSnare(e2 + 0.4, 0.12, false);
  }
}

// 敗北ジングル：ピュンと下るシンセ。最後は「もう 1 回！」と再起動
function loseJingle(t0: number): void {
  const seq: Array<[number, number]> = [
    [83, 0], [79, 0.2], [76, 0.4], [71, 0.6],
  ];
  for (const [m, dt] of seq) {
    const f = midiFreq(m);
    playTone(t0 + dt, { type: 'sawtooth', freq: f * 1.03, endFreq: f * 0.9, dur: 0.28, vol: 0.14, lp: 2200, reverb: 0.35 });
  }
  playTimpani(t0 + 0.6, 31, 0.5, false);
  playSnare(t0 + 1.2, 0.1, false);
  playTimpani(t0 + 1.35, 40, 0.6, false);
  fm(t0 + 1.35, 88, 0.14, 0.6);
}

export const future: BgmTheme = {
  id: 'future',
  title: { bpm: 90, lead: TITLE_LEAD, bass: TITLE_BASS, chords: CHORDS, timp: TITLE_TIMP },
  road: {
    bpm: 140, lead: ROAD_LEAD, bass: ROAD_BASS, chords: CHORDS, timp: ROAD_TIMP,
    feverBpm: 156, feverShift: 2,
  },
  boss: {
    bpm: 160, lead: BOSS_LEAD, bass: BOSS_BASS, chords: CHORDS, timp: BOSS_TIMP,
    ultimateBpm: 176,
  },
  winJingle,
  loseJingle,
};
