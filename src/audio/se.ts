// 効果音レシピ。すべて SE（isBgm=false）として dryBus へ直接送る。ブザーっぽくない、コミカルで気持ちよい音。
import type { SeName } from './types';
import {
  mtof,
  now,
  playBrassSection,
  playCelloBass,
  playCymbal,
  playHarp,
  playSnare,
  playStaccatoString,
  playStringsChord,
  playTimpani,
  playTone,
} from './synth';

export const D_MAJOR_SCALE = [62, 64, 66, 67, 69, 71, 73, 74];

/** 同名 SE の最小間隔（秒）。連打で鳴りすぎない */
const MIN_INTERVAL: Partial<Record<SeName, number>> = {
  click: 0.04,
  gateCorrect: 0.05,
  villager: 0.06,
  barricadeHit: 0.08,
  barricadeSmash: 0.08,
  guardSmash: 0.1,
  bossHit: 0.08,
};
const DEFAULT_INTERVAL = 0.12;

const last = new Map<SeName, number>();

/** 鳴らして良いか（最小間隔の判定）。鳴らす場合は記録も更新する */
export function throttleOk(name: SeName, t: number): boolean {
  const prev = last.get(name);
  if (prev !== undefined && t >= prev && t - prev < (MIN_INTERVAL[name] ?? DEFAULT_INTERVAL)) return false;
  last.set(name, t);
  return true;
}

export function playSe(name: SeName, arg = 0): void {
  const t = now();
  switch (name) {
    case 'click':
      playHarp(t, 88, 0.16, false);
      playTone(t, { type: 'triangle', freq: 1500, endFreq: 1100, dur: 0.05, vol: 0.08, reverb: 0.1 });
      break;
    case 'bossIntro':
      playTimpani(t, 38, 1.0, false);
      playTimpani(t + 0.02, 31, 0.8, false);
      playCelloBass(t, 38, 0.9, 0.25, false);
      playCymbal(t, 0.08, false);
      break;
    case 'crowdRally':
      playBrassSection(t, 62, 0.14, 0.18, false);
      playBrassSection(t + 0.12, 69, 0.14, 0.18, false);
      playBrassSection(t + 0.24, 74, 0.45, 0.2, false);
      break;
    case 'gateCorrect': {
      const idx = Math.max(0, Math.min(7, Math.floor(Number.isFinite(arg) ? (arg as number) : 0)));
      const m = D_MAJOR_SCALE[idx] + 12;
      playHarp(t, m, 0.2, false);
      playBrassSection(t, m, 0.12, 0.09, false); // チャイム的な金管
      if (idx >= 7) playHarp(t + 0.06, m + 12, 0.14, false);
      break;
    }
    case 'gateWeak':
      [62, 66, 69, 74, 78, 81, 86].forEach((m, i) => playHarp(t + i * 0.05, m + 12, 0.15, false));
      playBrassSection(t + 0.32, 74, 0.35, 0.16, false);
      playStringsChord(t + 0.32, [66, 69, 74, 78], 0.7, 0.1, false);
      playCymbal(t + 0.32, 0.12, false);
      break;
    case 'gateWrong': // ぼよん！とコミカルに弾ける低音
      playTone(t, { type: 'sine', freq: 260, endFreq: 90, dur: 0.24, vol: 0.28 });
      playTone(t, { type: 'triangle', freq: 190, endFreq: 75, dur: 0.2, vol: 0.14, lp: 600 });
      playTone(t + 0.1, { type: 'sine', freq: 180, endFreq: 300, dur: 0.12, vol: 0.1 });
      break;
    case 'dash':
      [74, 78, 81, 86].forEach((m, i) => playBrassSection(t + i * 0.085, m, i === 3 ? 0.5 : 0.1, 0.17, false));
      playTimpani(t, 38, 0.8, false);
      playCymbal(t + 0.26, 0.1, false);
      break;
    case 'evolve':
      D_MAJOR_SCALE.concat([76, 78, 79, 81, 83, 85, 86]).forEach((m, i) => playHarp(t + i * 0.045, m + 12, 0.13, false));
      playStringsChord(t + 0.3, [69, 74, 78], 0.8, 0.1, false);
      break;
    case 'fever':
      playBrassSection(t, 62, 0.5, 0.18, false);
      playBrassSection(t, 66, 0.5, 0.15, false);
      playBrassSection(t, 69, 0.5, 0.15, false);
      playBrassSection(t + 0.12, 74, 0.7, 0.2, false);
      playTimpani(t, 38, 0.9, false);
      playCymbal(t, 0.16, false);
      [74, 78, 81, 86, 90].forEach((m, i) => playHarp(t + 0.1 + i * 0.05, m, 0.12, false));
      break;
    case 'revenge': // スカッと雪辱キメ
      playBrassSection(t, 69, 0.12, 0.17, false);
      playBrassSection(t + 0.12, 74, 0.5, 0.2, false);
      playStringsChord(t + 0.12, [66, 69, 74, 78], 0.7, 0.12, false);
      playTimpani(t + 0.12, 38, 0.85, false);
      playCymbal(t + 0.12, 0.14, false);
      [74, 78, 81, 86].forEach((m, i) => playHarp(t + 0.16 + i * 0.05, m + 12, 0.11, false));
      break;
    case 'guardWin':
      playTimpani(t, 38, 0.8, false);
      playBrassSection(t, 62, 0.12, 0.17, false);
      playBrassSection(t + 0.1, 74, 0.28, 0.17, false);
      break;
    case 'guardSmash': // 吹き飛ばし！
      playTimpani(t, 40, 0.9, false);
      playSnare(t, 0.2, false);
      playTone(t, { type: 'sawtooth', freq: 300, endFreq: 1400, dur: 0.22, vol: 0.07, lp: 2500 });
      playCymbal(t + 0.04, 0.12, false);
      break;
    case 'barricadeHit': // コン！
      playTone(t, { type: 'triangle', freq: 240, endFreq: 130, dur: 0.1, vol: 0.2, lp: 900 });
      playSnare(t, 0.12, false);
      break;
    case 'barricadeSmash':
      playSnare(t, 0.22, false);
      playTone(t, { type: 'triangle', freq: 320, endFreq: 90, dur: 0.18, vol: 0.2, lp: 1000 });
      playCymbal(t + 0.02, 0.08, false);
      playHarp(t + 0.05, 86, 0.12, false);
      break;
    case 'villager': // ポンポンポン！
      [600, 760, 960].forEach((f, i) => {
        playTone(t + i * 0.07, { type: 'sine', freq: f, endFreq: f * 1.25, dur: 0.09, vol: 0.18 });
        playHarp(t + i * 0.07, 79 + i * 4, 0.08, false);
      });
      break;
    case 'shieldGet': // シャキーン！
      playTone(t, { type: 'sine', freq: 2400, endFreq: 3600, dur: 0.3, vol: 0.09, reverb: 0.5 });
      playHarp(t, 91, 0.15, false);
      playHarp(t + 0.07, 98, 0.15, false);
      playCymbal(t, 0.05, false);
      break;
    case 'shieldGuard': // パリン！とクリスタル
      [2600, 3300, 4100].forEach((f, i) =>
        playTone(t + i * 0.025, { type: 'sine', freq: f, endFreq: f * 0.9, dur: 0.25, vol: 0.08, reverb: 0.6 }),
      );
      playSnare(t, 0.07, false);
      playHarp(t, 93, 0.12, false);
      break;
    case 'bossHit':
      playTimpani(t, 38, 0.9, false);
      playBrassSection(t, 50, 0.15, 0.18, false);
      playSnare(t, 0.12, false);
      break;
    case 'bossCritical': // ⚡会心の論破！！
      playTone(t, { type: 'sawtooth', freq: 2600, endFreq: 260, dur: 0.28, vol: 0.1, lp: 3500, reverb: 0.4 });
      playCymbal(t, 0.2, false);
      playTimpani(t + 0.05, 38, 1.0, false);
      [62, 66, 69, 74].forEach((m) => playBrassSection(t + 0.06, m, 0.6, 0.15, false));
      playBrassSection(t + 0.2, 78, 0.6, 0.16, false);
      playBrassSection(t + 0.2, 86, 0.6, 0.16, false);
      playStringsChord(t + 0.2, [66, 69, 74, 78], 0.8, 0.14, false);
      playCymbal(t + 0.2, 0.18, false);
      break;
    case 'bossStand':
      playTimpani(t, 38, 0.9, false);
      playCelloBass(t, 38, 0.5, 0.25, false);
      playTone(t, { type: 'triangle', freq: 110, endFreq: 150, dur: 0.35, vol: 0.12, lp: 500 });
      break;
    case 'bossCharge':
      [38, 38, 41, 43, 45].forEach((m, i) => playTimpani(t + i * 0.1, m, 0.55 + i * 0.08, false));
      [62, 65, 69, 74].forEach((m, i) => {
        playStaccatoString(t + i * 0.1, m, 0.1, 0.09, false);
        playStaccatoString(t + i * 0.1 + 0.05, m + 12, 0.08, 0.06, false);
      });
      playCelloBass(t, 38, 0.5, 0.22, false);
      break;
    case 'bossCounter':
      playTimpani(t, 34, 1.0, false);
      playSnare(t, 0.2, false);
      playCymbal(t, 0.1, false);
      playTone(t, { type: 'sine', freq: mtof(52), endFreq: 70, dur: 0.3, vol: 0.2 });
      break;
  }
}
