// サウンド公開窓口。AudioSettings に従って BGM/SE を制御する。
// 先読みスケジューラ（setInterval ＋ currentTime 先読み）で 64 ステップをループ再生。
import { heartbeatInterval, isBgmAudible, isSeAudible, type AudioSettings } from '../core/audioSettings';
import { loadAudioSettings, saveAudioSettings } from '../storage/audioStore';
import { playSe, throttleOk } from './se';
import {
  ensureContext,
  getContext,
  now,
  playBrassSection,
  playCelloBass,
  playClockTick,
  playCymbal,
  playHarp,
  playHeartbeat,
  playSnare,
  playStaccatoString,
  playStringsChord,
  playTimpani,
  resetBgmBus,
  resumeContext,
  setContextSuspended,
} from './synth';
import { DEFAULT_THEME_ID, getBgmTheme, type BgmTheme, type Score } from './themes';
import type { BgmMode, BgmTrack, SeName, SoundApi } from './types';

const STEPS = 64;
const LOOKAHEAD = 0.15;
const TIMER_MS = 25;
const TICK_INTERVAL = 0.25;
const TICK_MIN_URGENCY = 0.12; // 残り 2.2 秒以下

let settings: AudioSettings | null = null;
const listeners = new Set<(s: AudioSettings) => void>();

let want: { track: BgmTrack; themeId: string } | null = null;
let playing: { track: BgmTrack; themeId: string } | null = null;
let lastThemeId = DEFAULT_THEME_ID;
let mode: BgmMode = { fever: false, ultimate: false };
let urgency = 0;
let suspended = false;

let timer: ReturnType<typeof setInterval> | null = null;
let stepIndex = 0;
let nextStepTime = 0;
let nextBeat = 0;
let nextTick = 0;

const S = (): AudioSettings => (settings ??= loadAudioSettings());

function scoreOf(theme: BgmTheme, track: BgmTrack): Score {
  return theme[track];
}

function currentBpm(theme: BgmTheme, track: BgmTrack): number {
  let bpm: number;
  if (track === 'road') bpm = mode.fever ? theme.road.feverBpm : theme.road.bpm;
  else if (track === 'boss') bpm = mode.ultimate ? theme.boss.ultimateBpm : theme.boss.bpm;
  else bpm = theme.title.bpm;
  return bpm + 32 * urgency;
}

function currentShift(track: BgmTrack, theme: BgmTheme): number {
  return (track === 'road' && mode.fever ? theme.road.feverShift : 0) + (urgency > 0.6 ? 1 : 0);
}

function scheduleStep(theme: BgmTheme, track: BgmTrack, i: number, t: number, sd: number, shift: number): void {
  const sc = scoreOf(theme, track);
  const bar = i >> 3;
  const lead = sc.lead[i];
  const bass = sc.bass[i];
  const chord = sc.chords[bar];
  const timp = sc.timp[bar];
  const quiet = track === 'title';

  if (lead != null) {
    playBrassSection(t, lead + shift, sd * 1.9, quiet ? 0.09 : 0.15);
    if (track === 'road' && mode.fever) playHarp(t, lead + shift + 12, 0.1);
  }
  if (bass != null) playCelloBass(t, bass + shift, track === 'boss' ? sd * 1.05 : sd * 1.7, quiet ? 0.14 : 0.21);

  if (i % 8 === 0) {
    playStringsChord(t, chord.map((m) => m + shift), sd * 8 * 0.97, quiet ? 0.07 : 0.1);
    if (timp != null) playTimpani(t, timp + shift, quiet ? 0.4 : 0.7);
  }

  if (track === 'title') {
    // ハープのアルペジオ（コードの構成音を上へ・下へ）
    const order = [0, 1, 2, 3, 2, 1, 2, 1];
    const notes = [chord[0], chord[1], chord[2], chord[0] + 12];
    playHarp(t, notes[order[i % 8]] + 12, 0.11);
  } else if (track === 'road') {
    if (i % 4 === 2) playSnare(t, 0.09);
    if (mode.fever) {
      if (i % 2 === 1) playSnare(t, 0.05);
      if (i % 16 === 0) playCymbal(t, 0.08);
    }
  } else {
    if (i % 8 === 4 && timp != null) playTimpani(t, timp + shift, 0.5);
    if (i % 4 === 2) playSnare(t, 0.09);
    if (i % 32 === 0) playCymbal(t, 0.1);
    if (mode.ultimate) {
      if (i % 2 === 0 && i % 8 !== 0 && timp != null) playTimpani(t, timp + shift, 0.4);
      playStaccatoString(t, chord[i % 3] + 12 + shift, sd * 0.45, 0.08);
      playStaccatoString(t + sd / 2, chord[(i + 1) % 3] + 12 + shift, sd * 0.45, 0.07);
    }
  }
  if (urgency > 0.05) {
    // 高音弦トレモロ
    const v = 0.04 + 0.07 * urgency;
    playStaccatoString(t, chord[2] + 12 + shift, sd * 0.4, v);
    playStaccatoString(t + sd / 2, chord[2] + 12 + shift, sd * 0.4, v);
  }
}

function loop(): void {
  const ctx = getContext();
  if (!ctx) return;
  const t = ctx.currentTime;
  const st = S();
  if (nextStepTime < t) nextStepTime = t + 0.02; // 停止/遅延後の一斉発音を防ぐ
  if (playing) {
    const theme = getBgmTheme(playing.themeId);
    while (nextStepTime < t + LOOKAHEAD) {
      const sd = 60 / currentBpm(theme, playing.track) / 2;
      scheduleStep(theme, playing.track, stepIndex, nextStepTime, sd, currentShift(playing.track, theme));
      nextStepTime += sd;
      stepIndex = (stepIndex + 1) % STEPS;
    }
  }
  if (urgency > 0 && isSeAudible(st) && !suspended) {
    if (nextBeat < t) nextBeat = t + 0.02;
    while (nextBeat < t + LOOKAHEAD) {
      playHeartbeat(nextBeat, 0.85 + urgency * 0.5);
      nextBeat += heartbeatInterval(urgency);
    }
    if (urgency >= TICK_MIN_URGENCY) {
      if (nextTick < t) nextTick = t + 0.02;
      while (nextTick < t + LOOKAHEAD) {
        playClockTick(nextTick, 0.05 + urgency * 0.05);
        nextTick += TICK_INTERVAL;
      }
    }
  }
}

/** 設定・要求・状態から、鳴らすべき状態へ合わせる */
function refresh(): void {
  const ctx = getContext();
  if (!ctx) return;
  const st = S();
  const bgmRun = want !== null && isBgmAudible(st) && !suspended;
  if (bgmRun && want) {
    if (!playing || playing.track !== want.track || playing.themeId !== want.themeId) {
      resetBgmBus();
      playing = { ...want };
      stepIndex = 0;
      nextStepTime = ctx.currentTime + 0.08;
    }
  } else if (playing) {
    resetBgmBus();
    playing = null;
  }
  const beatRun = urgency > 0 && isSeAudible(st) && !suspended;
  if (!beatRun) {
    nextBeat = 0;
    nextTick = 0;
  }
  if (playing || beatRun) {
    if (!timer) timer = setInterval(loop, TIMER_MS);
  } else if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

function emit(): void {
  const s = { ...S() };
  listeners.forEach((fn) => fn(s));
}

export const sound: SoundApi = {
  unlock() {
    const ctx = ensureContext();
    if (!ctx) return;
    void resumeContext().then(refresh);
    refresh();
  },
  isRunning() {
    return getContext()?.state === 'running';
  },
  getSettings() {
    return { ...S() };
  },
  update(patch) {
    settings = { ...S(), ...patch };
    saveAudioSettings(settings);
    refresh();
    emit();
  },
  onChange(fn) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
  playBgm(track, themeId) {
    const id = themeId ?? lastThemeId;
    lastThemeId = id;
    want = { track, themeId: getBgmTheme(id).id };
    refresh();
  },
  stopBgm() {
    want = null;
    refresh();
  },
  setBgmMode(m) {
    mode = { ...mode, ...m };
  },
  setUrgency(u) {
    const next = Number.isFinite(u) ? Math.min(1, Math.max(0, u)) : 0;
    const edge = next > 0 !== urgency > 0;
    urgency = next;
    if (edge) refresh();
  },
  se(name: SeName, arg?: number) {
    const ctx = getContext();
    if (!ctx || ctx.state !== 'running' || suspended || !isSeAudible(S())) return;
    if (!throttleOk(name, now())) return;
    playSe(name, arg);
  },
  jingle(kind, rank = 'B') {
    const ctx = getContext();
    want = null; // ジングルの邪魔にならないよう BGM は止める
    refresh();
    if (!ctx || suspended || !isSeAudible(S())) return;
    const theme = getBgmTheme(lastThemeId);
    const t0 = ctx.currentTime + 0.05;
    if (kind === 'win') theme.winJingle(t0, rank);
    else theme.loseJingle(t0);
  },
  setSuspended(on) {
    suspended = on;
    refresh();
    setContextSuspended(on);
  },
};
