// Web Audio 合成エンジン（オーケストラ風）。AudioContext が無い環境（node/Vitest）では全関数が no-op。
// ブラウザ API は ensureContext 内でのみ参照する。

interface BgmSession {
  bus: GainNode; // → dryBus（BGM ダッキング対象）
  rev: GainNode; // → reverbBus（BGM のリバーブセンド受け）
}

interface Graph {
  ctx: AudioContext;
  dryBus: GainNode;
  reverbBus: GainNode;
  noise: AudioBuffer;
  bgm: BgmSession;
}

const BGM_BASE_GAIN = 0.95;

let graph: Graph | null = null;
let failed = false;

export const mtof = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);

function makeReverbIR(ctx: AudioContext): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * 1.45);
  const ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const env = Math.pow(1 - i / len, 2.7);
      lp += ((Math.random() * 2 - 1) * env - lp) * 0.45; // 1-pole ローパスで高域を丸める
      d[i] = lp;
    }
  }
  return ir;
}

function makeSession(ctx: AudioContext, dryBus: GainNode, reverbBus: GainNode): BgmSession {
  const bus = ctx.createGain();
  bus.gain.value = BGM_BASE_GAIN;
  bus.connect(dryBus);
  const rev = ctx.createGain();
  rev.gain.value = 1;
  rev.connect(reverbBus);
  return { bus, rev };
}

/** AudioContext を（未作成なら）作る。非対応環境では null */
export function ensureContext(): AudioContext | null {
  if (graph) return graph.ctx;
  if (failed) return null;
  try {
    const g = globalThis as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
    const Ctor = g.AudioContext ?? g.webkitAudioContext;
    if (!Ctor) {
      failed = true;
      return null;
    }
    const ctx = new Ctor();
    const masterGain = ctx.createGain();
    masterGain.gain.value = 0.9;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.ratio.value = 4;
    masterGain.connect(comp);
    comp.connect(ctx.destination);

    const dryBus = ctx.createGain();
    dryBus.gain.value = 0.82;
    dryBus.connect(masterGain);

    const reverbBus = ctx.createGain();
    const convolver = ctx.createConvolver();
    convolver.buffer = makeReverbIR(ctx);
    const wetGain = ctx.createGain();
    wetGain.gain.value = 0.34;
    reverbBus.connect(convolver);
    convolver.connect(wetGain);
    wetGain.connect(masterGain);

    const nLen = ctx.sampleRate;
    const noise = ctx.createBuffer(1, nLen, ctx.sampleRate);
    const nd = noise.getChannelData(0);
    for (let i = 0; i < nLen; i++) nd[i] = Math.random() * 2 - 1;

    graph = { ctx, dryBus, reverbBus, noise, bgm: makeSession(ctx, dryBus, reverbBus) };
    return ctx;
  } catch {
    failed = true;
    graph = null;
    return null;
  }
}

/** 作成済みの AudioContext（無ければ null） */
export function getContext(): AudioContext | null {
  return graph ? graph.ctx : null;
}

export function now(): number {
  return graph ? graph.ctx.currentTime : 0;
}

export function resumeContext(): Promise<void> {
  try {
    if (graph && graph.ctx.state !== 'running') return graph.ctx.resume().catch(() => undefined);
  } catch {
    /* noop */
  }
  return Promise.resolve();
}

export function setContextSuspended(on: boolean): void {
  if (!graph) return;
  try {
    if (on) void graph.ctx.suspend().catch(() => undefined);
    else void graph.ctx.resume().catch(() => undefined);
  } catch {
    /* noop */
  }
}

/** BGM セッションを即座にフェードアウトして破棄し、新しいセッション（クリーンなバス）に替える */
export function resetBgmBus(): void {
  if (!graph) return;
  const g = graph;
  const old = g.bgm;
  const t = g.ctx.currentTime;
  try {
    old.bus.gain.cancelScheduledValues(t);
    old.bus.gain.setValueAtTime(old.bus.gain.value, t);
    old.bus.gain.linearRampToValueAtTime(0, t + 0.04);
    old.rev.gain.cancelScheduledValues(t);
    old.rev.gain.setValueAtTime(old.rev.gain.value, t);
    old.rev.gain.linearRampToValueAtTime(0, t + 0.04);
    setTimeout(() => {
      try {
        old.bus.disconnect();
        old.rev.disconnect();
      } catch {
        /* noop */
      }
    }, 200);
  } catch {
    /* noop */
  }
  g.bgm = makeSession(g.ctx, g.dryBus, g.reverbBus);
}

// ---------------------------------------------------------------- 内部ヘルパー

function route(g: Graph, node: AudioNode, reverbSend: number, isBgm: boolean): void {
  node.connect(isBgm ? g.bgm.bus : g.dryBus);
  if (reverbSend > 0) {
    const s = g.ctx.createGain();
    s.gain.value = reverbSend;
    node.connect(s);
    s.connect(isBgm ? g.bgm.rev : g.reverbBus);
  }
}

function osc(g: Graph, type: OscillatorType, freq: number, t: number, stop: number, dest: AudioNode, level = 1): OscillatorNode {
  const o = g.ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (level === 1) {
    o.connect(dest);
  } else {
    const gn = g.ctx.createGain();
    gn.gain.value = level;
    o.connect(gn);
    gn.connect(dest);
  }
  o.start(t);
  o.stop(stop);
  return o;
}

/** 立ち上がり→維持→減衰のエンベロープ付きゲインを作る */
function envGain(g: Graph, t: number, attack: number, peak: number, dur: number, release: number): GainNode {
  const e = g.ctx.createGain();
  const end = t + Math.max(dur, attack + 0.02);
  e.gain.setValueAtTime(0.0001, t);
  e.gain.linearRampToValueAtTime(peak, t + attack);
  e.gain.setValueAtTime(peak, end);
  e.gain.exponentialRampToValueAtTime(0.0001, end + release);
  return e;
}

function noiseSrc(g: Graph, t: number, dur: number, dest: AudioNode): void {
  const s = g.ctx.createBufferSource();
  s.buffer = g.noise;
  s.connect(dest);
  s.start(t, Math.random() * 0.5, dur);
}

// ---------------------------------------------------------------- 楽器

/** 金管セクション：デチューン 2 音 + 1 オクターブ下のホルン → ローパス */
export function playBrassSection(time: number, midi: number, dur: number, vol = 0.16, bgm = true): void {
  const g = graph;
  if (!g) return;
  const f = mtof(midi);
  const end = time + dur + 0.2;
  const lp = g.ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = 1.1;
  lp.frequency.setValueAtTime(380, time);
  lp.frequency.linearRampToValueAtTime(3200, time + 0.055);
  lp.frequency.linearRampToValueAtTime(1700, time + dur);
  const e = envGain(g, time, 0.035, vol, dur, 0.18);
  osc(g, 'sawtooth', f, time, end, lp, 0.5);
  osc(g, 'sawtooth', f * 1.0035, time, end, lp, 0.5);
  osc(g, 'triangle', f * 0.5, time, end, lp, 0.6);
  lp.connect(e);
  route(g, e, 0.55, bgm);
}

/** ストリングス合奏：和音各音を ±0.4% デチューン、やわらかいアタック */
export function playStringsChord(time: number, midis: number[], dur: number, vol = 0.09, bgm = true): void {
  const g = graph;
  if (!g || midis.length === 0) return;
  const end = time + dur + 0.4;
  const lp = g.ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = 0.4;
  lp.frequency.value = 1800;
  const e = envGain(g, time, 0.14, vol / Math.sqrt(midis.length), dur, 0.35);
  for (const m of midis) {
    const f = mtof(m);
    osc(g, 'sawtooth', f * 1.004, time, end, lp, 0.5);
    osc(g, 'sawtooth', f * 0.996, time, end, lp, 0.5);
  }
  lp.connect(e);
  route(g, e, 0.75, bgm);
}

/** スタッカート／トレモロ弦：±0.3% デチューン + bandpass(freq*2.2) */
export function playStaccatoString(time: number, midi: number, dur: number, vol = 0.08, bgm = true): void {
  const g = graph;
  if (!g) return;
  const f = mtof(midi);
  const end = time + dur + 0.1;
  const bp = g.ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = f * 2.2;
  bp.Q.value = 0.9;
  const e = envGain(g, time, 0.008, vol, Math.max(0.03, dur * 0.5), Math.max(0.04, dur * 0.5));
  osc(g, 'sawtooth', f * 1.003, time, end, bp, 0.5);
  osc(g, 'sawtooth', f * 0.997, time, end, bp, 0.5);
  bp.connect(e);
  route(g, e, 0.4, bgm);
}

/** コンサートハープ：triangle + 速いローパス減衰 */
export function playHarp(time: number, midi: number, vol = 0.14, bgm = true): void {
  const g = graph;
  if (!g) return;
  const f = mtof(midi);
  const lp = g.ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(4200, time);
  lp.frequency.exponentialRampToValueAtTime(950, time + 0.35);
  const e = g.ctx.createGain();
  e.gain.setValueAtTime(0.0001, time);
  e.gain.linearRampToValueAtTime(vol, time + 0.004);
  e.gain.exponentialRampToValueAtTime(0.0001, time + 1.1);
  osc(g, 'triangle', f, time, time + 1.2, lp);
  lp.connect(e);
  route(g, e, 0.65, bgm);
}

/** チェロ／コントラバス：saw + 1 オクターブ下 triangle + ローパス */
export function playCelloBass(time: number, midi: number, dur: number, vol = 0.2, bgm = true): void {
  const g = graph;
  if (!g) return;
  const f = mtof(midi);
  const end = time + dur + 0.15;
  const lp = g.ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(520, time);
  lp.frequency.linearRampToValueAtTime(220, time + dur);
  const e = envGain(g, time, 0.02, vol, dur, 0.12);
  osc(g, 'sawtooth', f, time, end, lp, 0.6);
  osc(g, 'triangle', f * 0.5, time, end, lp, 0.8);
  lp.connect(e);
  route(g, e, 0.2, bgm);
}

/** 音程つきティンパニ：base*1.45 → base へ 0.065s でピッチドロップ */
export function playTimpani(time: number, midi: number, vol = 0.7, bgm = true): void {
  const g = graph;
  if (!g) return;
  const base = mtof(midi);
  const e = g.ctx.createGain();
  e.gain.setValueAtTime(0.0001, time);
  e.gain.linearRampToValueAtTime(vol, time + 0.005);
  e.gain.exponentialRampToValueAtTime(0.0001, time + 0.34);
  const o = osc(g, 'sine', base * 1.45, time, time + 0.4, e);
  o.frequency.exponentialRampToValueAtTime(base, time + 0.065);
  route(g, e, 0.4, bgm);
}

/** マーチングスネア：ノイズ + bandpass(1700Hz) */
export function playSnare(time: number, vol = 0.1, bgm = true): void {
  const g = graph;
  if (!g) return;
  const bp = g.ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 1700;
  bp.Q.value = 0.8;
  const e = g.ctx.createGain();
  e.gain.setValueAtTime(0.0001, time);
  e.gain.linearRampToValueAtTime(vol, time + 0.003);
  e.gain.exponentialRampToValueAtTime(0.0001, time + 0.12);
  noiseSrc(g, time, 0.14, bp);
  bp.connect(e);
  route(g, e, 0.25, bgm);
}

/** クラッシュシンバル：ノイズ + highpass(4600Hz) */
export function playCymbal(time: number, vol = 0.1, bgm = true): void {
  const g = graph;
  if (!g) return;
  const hp = g.ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 4600;
  const e = g.ctx.createGain();
  e.gain.setValueAtTime(0.0001, time);
  e.gain.linearRampToValueAtTime(vol, time + 0.004);
  e.gain.exponentialRampToValueAtTime(0.0001, time + 1.1);
  noiseSrc(g, time, 1.0, hp);
  hp.connect(e);
  route(g, e, 0.3, bgm);
}

/** 強化版・鼓動「ドッ・クン！」。BGM を一瞬ダッキングして前面に出す */
export function playHeartbeat(time: number, intensity = 1): void {
  const g = graph;
  if (!g) return;
  const vol = Math.min(1.0, 0.72 * intensity);
  const bus = g.bgm.bus.gain;
  try {
    bus.cancelScheduledValues(time);
    bus.setValueAtTime(BGM_BASE_GAIN, time);
    bus.linearRampToValueAtTime(0.62, time + 0.025);
    bus.linearRampToValueAtTime(0.95, time + 0.305);
  } catch {
    /* noop */
  }
  const beat = (t: number, v: number, f1: number, f2: number, body: number) => {
    const e = g.ctx.createGain();
    e.gain.setValueAtTime(0.0001, t);
    e.gain.linearRampToValueAtTime(v, t + 0.008);
    e.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    const sub = osc(g, 'sine', f1, t, t + 0.25, e);
    sub.frequency.exponentialRampToValueAtTime(f2, t + 0.12);
    // スマホスピーカーでも胸に響く中低域ボディパンチ
    const lp = g.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 340;
    const be = g.ctx.createGain();
    be.gain.setValueAtTime(0.0001, t);
    be.gain.linearRampToValueAtTime(v * 0.7, t + 0.006);
    be.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    osc(g, 'triangle', body, t, t + 0.2, lp);
    lp.connect(be);
    route(g, e, 0, false);
    route(g, be, 0, false);
  };
  beat(time, vol, 118, 42, 175);
  beat(time + 0.125, vol * 0.8, 96, 36, 145);
}

/** 時計のチック音（切迫演出） */
export function playClockTick(time: number, vol = 0.08): void {
  const g = graph;
  if (!g) return;
  const e = g.ctx.createGain();
  e.gain.setValueAtTime(0.0001, time);
  e.gain.linearRampToValueAtTime(vol, time + 0.002);
  e.gain.exponentialRampToValueAtTime(0.0001, time + 0.04);
  osc(g, 'square', 1900, time, time + 0.05, e, 0.5);
  route(g, e, 0.1, false);
}

export interface ToneOpts {
  type?: OscillatorType;
  freq: number;
  endFreq?: number;
  dur: number;
  vol?: number;
  attack?: number;
  lp?: number; // ローパスのカットオフ（省略で無し）
  reverb?: number;
  bgm?: boolean;
}

/** SE 用の汎用トーン（ピッチスイープ対応・指数減衰） */
export function playTone(time: number, o: ToneOpts): void {
  const g = graph;
  if (!g) return;
  const vol = o.vol ?? 0.15;
  const att = o.attack ?? 0.005;
  const e = g.ctx.createGain();
  e.gain.setValueAtTime(0.0001, time);
  e.gain.linearRampToValueAtTime(vol, time + att);
  e.gain.exponentialRampToValueAtTime(0.0001, time + o.dur);
  const src = g.ctx.createOscillator();
  src.type = o.type ?? 'sine';
  src.frequency.setValueAtTime(o.freq, time);
  if (o.endFreq) src.frequency.exponentialRampToValueAtTime(Math.max(1, o.endFreq), time + o.dur * 0.9);
  if (o.lp) {
    const f = g.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = o.lp;
    src.connect(f);
    f.connect(e);
  } else {
    src.connect(e);
  }
  src.start(time);
  src.stop(time + o.dur + 0.05);
  route(g, e, o.reverb ?? 0.2, o.bgm ?? false);
}
