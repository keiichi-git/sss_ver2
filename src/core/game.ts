// ゲーム状態の遷移ルール（純粋 TS・非破壊）。仕様は docs/SPEC.md §8。
import type {
  PlayCounters,
  BossAnswerResult,
  CourseId,
  GamePhase,
  GameState,
  GateQuestion,
  GateRecord,
  GateResult,
  Rank,
  Side,
  StageDef,
  WisdomLevel,
} from './types';
import { BOSS_QUESTION_COUNT, MIX_GENRE, REVENGE_BONUS, ROAD_GATE_COUNT } from './types';
import type { EndlessWaveInfo, RoundLayout } from './types';
import { endlessScaling } from './endless';
import { hasSelection } from './genreSel';
import { bossLevel } from './grades';

export const INITIAL_CROWD = 10;
export const CROWD_CAP = 500;

const GATE_BASE_GAIN = 15;
const GATE_MISS_LOSS = 8;
const BOSS_MIN_LOSS = 5;
const BOSS_LOSS_RATE = 0.3;
/** ボス 1 撃の上限（ボス最大 HP の割合）。必ず 2 問以上の攻防になる */
export const BOSS_SINGLE_HIT_CAP_RATIO = 0.5;
const CLASH_MIN_LOSS = 3;

/** 革命フィーバー：この連続正解数以上で発動（誤答・時間切れで combo=0 になり解除） */
export const FEVER_COMBO_THRESHOLD = 3;
export const FEVER_BONUS = 5;
export const FEVER_BONUS_WEAK = 10;
/** 会心の論破：回答所要時間（秒）がこの値以下の正解 */
export const BOSS_CRITICAL_ELAPSED = 1.5;
export const BOSS_CRITICAL_DAMAGE_MULT = 1.25;
export const BOSS_CRITICAL_HIT_CAP_RATIO = 0.6;
/** ボス本気必殺技モードの制限時間と反撃（50%・最低 10 人） */
export const BOSS_ULTIMATE_TIME_LIMIT = 4.5;
const BOSS_ULTIMATE_LOSS_RATE = 0.5;
const BOSS_ULTIMATE_MIN_LOSS = 10;

/** ボス戦 1 問あたりの制限時間（秒）。通常ゲート間隔と同じ約 5 秒テンポ */
export const BOSS_TIME_LIMIT = 5.0;
/** 回答スピード倍率の範囲（残り時間が多いほど速答＝高倍率） */
export const BOSS_SPEED_MAX = 1.2;
export const BOSS_SPEED_MIN = 0.8;
/** 道中ダッシュ（早送り）の速度倍率と報酬／ペナルティ */
export const DASH_SPEED = 2.8;
export const DASH_BONUS = 5;
export const DASH_BONUS_WEAK = 10;
const DASH_MISS_LOSS = 12;

/** 革命フィーバー中か（combo >= 3） */
export function isFeverActive(combo: number): boolean {
  return combo >= FEVER_COMBO_THRESHOLD;
}

/** 会心の論破か：正解までの所要時間が 1.5 秒以内（残り時間が残っていること） */
export function isCriticalAnswer(remainingSec: number, limitSec: number): boolean {
  return remainingSec > 0 && limitSec - remainingSec <= BOSS_CRITICAL_ELAPSED;
}

/** ボス本気必殺技モードか：ボス戦中で HP が半分以下、または最終 3 問目 */
export function isBossUltimate(state: GameState): boolean {
  if (state.phase !== 'bossBattle') return false;
  return (
    state.bossHp <= state.bossMaxHp * 0.5 || state.gateIndex === roadGatesOf(state) + BOSS_QUESTION_COUNT - 1
  );
}

/** 今のボス問題の制限時間（秒） */
export function bossTimeLimitFor(state: GameState): number {
  const ult = isBossUltimate(state);
  if (state.endless) {
    const sc = endlessScaling(state.endless.wave);
    return ult ? sc.ultimateTimeLimit : sc.bossTimeLimit;
  }
  return ult ? BOSS_ULTIMATE_TIME_LIMIT : BOSS_TIME_LIMIT;
}

/** この状態の道中ゲート数（エンドレスは 5、通常は 7） */
export function roadGatesOf(state: Pick<GameState, 'layout'>): number {
  return state.layout?.roadGates ?? ROAD_GATE_COUNT;
}

/** 残り時間 → 回答スピード倍率（0.80〜1.20・0.05 刻み）。残り満タンで 1.20、半分で 1.00、0 で 0.80 */
export function bossSpeedMultiplier(remainingSec: number, limitSec: number = BOSS_TIME_LIMIT): number {
  const r = Math.min(1, Math.max(0, limitSec > 0 ? remainingSec / limitSec : 0));
  const m = BOSS_SPEED_MIN + (BOSS_SPEED_MAX - BOSS_SPEED_MIN) * r;
  return Math.round(m * 20) / 20;
}

function bumpCounters(cur: PlayCounters | undefined, add: Partial<PlayCounters>): PlayCounters {
  const c = cur ?? { feverCount: 0, weaknessWins: 0, criticalWins: 0 };
  return {
    feverCount: c.feverCount + (add.feverCount ?? 0),
    weaknessWins: c.weaknessWins + (add.weaknessWins ?? 0),
    criticalWins: c.criticalWins + (add.criticalWins ?? 0),
  };
}

export interface CreateGameOptions {
  layout?: RoundLayout;
  endless?: EndlessWaveInfo;
  /** ボスプライド倍率（エンドレスの手応えアップ） */
  hpScale?: number;
}

export function createGame(
  course: CourseId,
  questions: GateQuestion[],
  stage: StageDef,
  weakness: string = MIX_GENRE,
  opts: CreateGameOptions = {},
): GameState {
  const hp = Math.round(stage.boss.prideHp[bossLevel(course)] * (opts.hpScale ?? 1));
  return {
    course,
    stageId: stage.id,
    weakness,
    questions,
    gateIndex: 0,
    crowd: INITIAL_CROWD,
    combo: 0,
    maxCombo: 0,
    correctCount: 0,
    wisdomLevel: 1,
    phase: 'running',
    records: [],
    bossHp: hp,
    bossMaxHp: hp,
    rank: null,
    shieldActive: false,
    counters: { feverCount: 0, weaknessWins: 0, criticalWins: 0 },
    ...(opts.layout ? { layout: opts.layout } : {}),
    ...(opts.endless ? { endless: opts.endless } : {}),
  };
}

/** コンボボーナス（最大 +10。combo は今回の正解を含む連続数） */
export function calcComboBonus(combo: number): number {
  return Math.min(Math.max(combo, 0), 5) * 2;
}

export function calcRank(remaining: number): Rank {
  if (remaining >= 150) return 'S';
  if (remaining >= 70) return 'A';
  if (remaining >= 1) return 'B';
  return 'C';
}

/** 累計正解数 → 知恵レベル（不正解で下がらない） */
export function wisdomLevelFor(correctCount: number): WisdomLevel {
  if (correctCount >= 6) return 4;
  if (correctCount >= 4) return 3;
  if (correctCount >= 2) return 2;
  return 1;
}

/** 相打ち（ぶつかり合い）で弾き飛ばされる味方の割合。知恵レベルが高いほど守りが固い */
export function clashLossRate(level: WisdomLevel): number {
  return [0.3, 0.3, 0.24, 0.18, 0.12][level];
}

/** ボス 1 撃の上限ダメージ */
export function bossHitCap(bossMaxHp: number, critical: boolean = false): number {
  return Math.ceil(bossMaxHp * (critical ? BOSS_CRITICAL_HIT_CAP_RATIO : BOSS_SINGLE_HIT_CAP_RATIO));
}

/** 道中ゲート index が ⚡ボーナスゲート（道中の hard）か */
export function isBonusGate(index: number, q: GateQuestion, roadGates?: number): boolean;
export function isBonusGate(state: GameState, q?: GateQuestion): boolean;
export function isBonusGate(a: number | GameState, q?: GateQuestion, roadGates?: number): boolean {
  if (typeof a === 'number') return !!q && a < (roadGates ?? ROAD_GATE_COUNT) && q.difficulty === 'hard';
  const question = q ?? a.questions[a.gateIndex];
  return !!question && a.gateIndex < roadGatesOf(a) && question.difficulty === 'hard';
}

/** ⚡弱点突きゲートの倍率：特定の弱点＝2、ぜんぶ弱点＝1.5 */
export function bonusMultiplier(weakness: string): number {
  return hasSelection(weakness) ? 2 : 1.5;
}

/** 倍率の表示用文字列（2 → '2'、1.5 → '1.5'） */
export function multiplierText(weakness: string): string {
  return String(bonusMultiplier(weakness));
}

/** ゲート上部に出す左右共通の報酬ラベル（正誤情報は含めない） */
export function gateRewardLabel(q: GateQuestion, roadIndex: number = 0, weakness: string = MIX_GENRE): string {
  if (!isBonusGate(roadIndex, q)) return `+${GATE_BASE_GAIN}〜`;
  const m = multiplierText(weakness);
  return `⚡弱点 ×${m} / ÷${m}！`;
}

function makeRecord(q: GateQuestion, side: Side): GateRecord {
  return {
    questionId: q.id,
    subject: q.subject,
    topic: q.topic,
    prompt: q.prompt,
    correct: q.correct,
    chosen: side === 'left' ? q.left : q.right,
    isCorrect: side === q.correctSide,
    difficulty: q.difficulty,
    ...(q.isRevenge ? { isRevenge: true } : {}),
  };
}

export function answerGate(state: GameState, side: Side, opts: { dashed?: boolean } = {}): GateResult {
  const dashed = !!opts.dashed;
  const q = state.questions[state.gateIndex];
  if (state.phase !== 'running' || !q) {
    return {
      state,
      isCorrect: false,
      delta: 0,
      multiplied: false,
      comboBonus: 0,
      leveledUp: false,
      multiplier: null,
      bonusLabel: null,
      dashed,
      dashBonus: 0,
      shieldBlocked: false,
      feverActive: isFeverActive(state.combo),
      feverStarted: false,
      feverBonus: 0,
      revengeCleared: false,
      revengeBonus: 0,
    };
  }
  const isCorrect = side === q.correctSide;
  const bonus = isBonusGate(state.gateIndex, q, roadGatesOf(state));
  let crowd = state.crowd;
  let combo = state.combo;
  let multiplied = false;
  let comboBonus = 0;
  const mult = bonus ? bonusMultiplier(state.weakness) : null;
  const mText = multiplierText(state.weakness);
  let bonusLabel: string | null = null;
  let dashBonus = 0;
  let shieldActive = state.shieldActive;
  let shieldBlocked = false;
  let feverBonus = 0;
  let revengeBonus = 0;
  const revengeCleared = isCorrect && q.isRevenge === true;

  if (isCorrect) {
    combo += 1;
    const feverNow = isFeverActive(combo);
    if (bonus) {
      crowd = Math.min(CROWD_CAP, mult === 2 ? crowd * 2 : Math.round(crowd * (mult as number)));
      multiplied = true;
      bonusLabel = `×${mText}!!`;
      if (dashed) {
        const before = crowd;
        crowd = Math.min(CROWD_CAP, crowd + DASH_BONUS_WEAK);
        dashBonus = crowd - before;
      }
      if (feverNow) {
        const before = crowd;
        crowd = Math.min(CROWD_CAP, crowd + FEVER_BONUS_WEAK);
        feverBonus = crowd - before;
      }
    } else {
      comboBonus = calcComboBonus(combo);
      crowd = Math.min(CROWD_CAP, crowd + GATE_BASE_GAIN + comboBonus);
      if (dashed) {
        const before = crowd;
        crowd = Math.min(CROWD_CAP, crowd + DASH_BONUS);
        dashBonus = crowd - before;
      }
      if (feverNow) {
        const before = crowd;
        crowd = Math.min(CROWD_CAP, crowd + FEVER_BONUS);
        feverBonus = crowd - before;
      }
    }
    if (revengeCleared) {
      // 雪辱ボーナス：リベンジ問題に正解すると人数 +REVENGE_BONUS
      const before = crowd;
      crowd = Math.min(CROWD_CAP, crowd + REVENGE_BONUS);
      revengeBonus = crowd - before;
    }
  } else if (shieldActive) {
    // まもりの盾：誤答のダメージを 1 回だけ完全ガード（コンボは途切れる）
    combo = 0;
    shieldActive = false;
    shieldBlocked = true;
  } else {
    combo = 0;
    if (bonus) {
      crowd = Math.floor(crowd / (mult as number));
      bonusLabel = `÷${mText}...`;
    } else if (dashed) {
      crowd -= DASH_MISS_LOSS; // 早とちりペナルティ
      dashBonus = -(DASH_MISS_LOSS - GATE_MISS_LOSS);
    } else {
      crowd -= GATE_MISS_LOSS;
    }
  }

  const delta = Math.max(crowd, 0) - state.crowd;
  const correctCount = state.correctCount + (isCorrect ? 1 : 0);
  const wisdomLevel = wisdomLevelFor(correctCount);
  const gateIndex = state.gateIndex + 1;
  let phase: GamePhase = state.phase;
  let rank = state.rank;
  if (crowd <= 0) {
    crowd = 0;
    phase = 'gameover';
    rank = 'C';
  } else if (gateIndex >= roadGatesOf(state)) {
    phase = 'bossBattle';
  }

  return {
    state: {
      ...state,
      gateIndex,
      crowd,
      combo,
      maxCombo: Math.max(state.maxCombo, combo),
      correctCount,
      wisdomLevel,
      phase,
      records: [...state.records, makeRecord(q, side)],
      rank,
      shieldActive,
      counters: bumpCounters(state.counters, {
        feverCount: !isFeverActive(state.combo) && isFeverActive(combo) ? 1 : 0,
        weaknessWins: isCorrect && bonus ? 1 : 0,
      }),
    },
    isCorrect,
    delta,
    multiplied,
    comboBonus,
    leveledUp: wisdomLevel > state.wisdomLevel,
    multiplier: mult,
    bonusLabel,
    dashed,
    dashBonus,
    shieldBlocked,
    feverActive: isFeverActive(combo),
    feverStarted: !isFeverActive(state.combo) && isFeverActive(combo),
    feverBonus,
    revengeCleared,
    revengeBonus,
  };
}

/** ボス知恵比べ 1 問。phase==='bossBattle' のときのみ作用する。 */
export function answerBossQuestion(state: GameState, side: Side | 'timeout', remainingSec?: number): BossAnswerResult {
  const q = state.questions[state.gateIndex];
  if (state.phase !== 'bossBattle' || !q) {
    return {
      state,
      isCorrect: false,
      damage: 0,
      crowdLost: 0,
      capped: false,
      leveledUp: false,
      outcome: null,
      speedMult: 1,
      rawDamage: 0,
      timedOut: false,
      shieldBlocked: false,
      critical: false,
      ultimate: false,
      revengeCleared: false,
    };
  }
  const ultimate = isBossUltimate(state);
  const limitSec = bossTimeLimitFor(state);
  const timedOut = side === 'timeout';
  const isCorrect = !timedOut && side === q.correctSide;
  const speedMult = isCorrect && remainingSec !== undefined ? bossSpeedMultiplier(remainingSec, limitSec) : 1;
  const critical = isCorrect && remainingSec !== undefined && isCriticalAnswer(remainingSec, limitSec);
  let rawDamage = 0;
  const gateIndex = state.gateIndex + 1;
  let { crowd, combo, bossHp, correctCount, rank } = state;
  let phase: GamePhase = state.phase;
  let damage = 0;
  let crowdLost = 0;
  let capped = false;
  let outcome: 'win' | 'lose' | null = null;
  let shieldActive = state.shieldActive;
  let shieldBlocked = false;

  if (isCorrect) {
    combo += 1;
    correctCount += 1;
  }
  const wisdomLevel = wisdomLevelFor(correctCount);

  if (isCorrect) {
    // 人数＝攻撃力。ただし 1 撃はボス最大 HP の 50% まで（踏ん張り）
    rawDamage = Math.round(crowd * speedMult * (critical ? BOSS_CRITICAL_DAMAGE_MULT : 1));
    const cap = bossHitCap(state.bossMaxHp, critical);
    damage = Math.min(rawDamage, cap);
    capped = rawDamage > cap && state.bossHp > cap;
    bossHp = Math.max(0, bossHp - damage);
    // 相打ち：突撃の反動で味方も弾き飛ぶ（知恵レベルで軽減。最低 1 人は残る）
    const baseLoss = Math.max(CLASH_MIN_LOSS, Math.floor(crowd * clashLossRate(wisdomLevel)));
    const clash = critical ? Math.max(1, Math.floor(baseLoss * 0.5)) : baseLoss;
    crowdLost = Math.min(crowd - 1, clash);
    crowd = Math.max(1, crowd - crowdLost);
    if (bossHp <= 0) {
      phase = 'cleared';
      outcome = 'win';
      rank = calcRank(crowd);
    }
  } else if (shieldActive) {
    // まもりの盾：ボスの反撃を 1 回だけ完全ガード（正解時の相打ち損耗では消費しない）
    combo = 0;
    shieldActive = false;
    shieldBlocked = true;
  } else {
    combo = 0;
    crowdLost = ultimate
      ? Math.min(crowd, Math.max(BOSS_ULTIMATE_MIN_LOSS, Math.floor(crowd * BOSS_ULTIMATE_LOSS_RATE)))
      : Math.min(crowd, Math.max(BOSS_MIN_LOSS, Math.floor(crowd * BOSS_LOSS_RATE)));
    crowd -= crowdLost;
    if (crowd <= 0) {
      crowd = 0;
      phase = 'gameover';
      outcome = 'lose';
      rank = 'C';
    }
  }

  if (outcome === null && gateIndex >= state.questions.length) {
    phase = 'gameover';
    outcome = 'lose';
    rank = 'C';
  }

  return {
    state: {
      ...state,
      gateIndex,
      crowd,
      combo,
      maxCombo: Math.max(state.maxCombo, combo),
      correctCount,
      wisdomLevel,
      bossHp,
      phase,
      rank,
      records: [...state.records, makeRecord(q, timedOut ? (q.correctSide === 'left' ? 'right' : 'left') : side)],
      shieldActive,
      counters: bumpCounters(state.counters, { criticalWins: critical ? 1 : 0 }),
    },
    isCorrect,
    damage,
    crowdLost,
    capped,
    leveledUp: wisdomLevel > state.wisdomLevel,
    outcome,
    speedMult,
    rawDamage,
    timedOut,
    shieldBlocked,
    critical,
    ultimate,
    revengeCleared: isCorrect && q.isRevenge === true,
  };
}
