// ゲーム状態の遷移ルール（純粋 TS・非破壊）。
import type { CourseId, GamePhase, GameState, GateQuestion, GateRecord, GateResult, Rank, Side } from './types';

export const INITIAL_CROWD = 10;
export const CROWD_CAP = 300;

export function createGame(course: CourseId, questions: GateQuestion[], bossHp: number): GameState {
  return {
    course,
    questions,
    gateIndex: 0,
    crowd: INITIAL_CROWD,
    combo: 0,
    maxCombo: 0,
    phase: 'running',
    records: [],
    bossHp,
    rank: null,
  };
}

/** コンボボーナス（最大 5） */
export function calcComboBonus(combo: number): number {
  return Math.min(Math.max(combo, 0), 5);
}

export function calcRank(remaining: number): Rank {
  if (remaining >= 50) return 'S';
  if (remaining >= 25) return 'A';
  if (remaining >= 1) return 'B';
  return 'C';
}

export function answerGate(state: GameState, side: Side): GateResult {
  const q = state.questions[state.gateIndex];
  if (state.phase !== 'running' || !q) {
    return { state, isCorrect: false, delta: 0, multiplied: false, comboBonus: 0 };
  }
  const isCorrect = side === q.correctSide;
  const hard = q.difficulty === 'hard';
  let crowd = state.crowd;
  let combo = state.combo;
  let multiplied = false;
  let comboBonus = 0;

  if (isCorrect) {
    combo += 1;
    if (hard) {
      crowd = Math.min(CROWD_CAP, crowd * 2);
      multiplied = true;
    } else {
      comboBonus = calcComboBonus(combo);
      crowd = Math.min(CROWD_CAP, crowd + 5 + comboBonus);
    }
  } else {
    combo = 0;
    crowd -= hard ? 5 : 4;
  }

  const delta = Math.max(crowd, 0) - state.crowd;
  const record: GateRecord = {
    questionId: q.id,
    subject: q.subject,
    topic: q.topic,
    prompt: q.prompt,
    correct: q.correct,
    chosen: side === 'left' ? q.left : q.right,
    isCorrect,
    difficulty: q.difficulty,
  };
  const gateIndex = state.gateIndex + 1;
  let phase: GamePhase = state.phase;
  let rank = state.rank;
  if (crowd <= 0) {
    crowd = 0;
    phase = 'gameover';
    rank = 'C';
  } else if (gateIndex >= state.questions.length) {
    phase = 'boss';
  }

  return {
    state: {
      ...state,
      gateIndex,
      crowd,
      combo,
      maxCombo: Math.max(state.maxCombo, combo),
      phase,
      records: [...state.records, record],
      rank,
    },
    isCorrect,
    delta,
    multiplied,
    comboBonus,
  };
}

/** ボス戦の決着。phase が 'boss' のときのみ作用する。 */
export function resolveBoss(state: GameState): GameState {
  if (state.phase !== 'boss') return state;
  const remaining = state.crowd - state.bossHp;
  if (remaining > 0) {
    return { ...state, phase: 'cleared', crowd: remaining, rank: calcRank(remaining) };
  }
  return { ...state, phase: 'gameover', crowd: 0, rank: 'C' };
}
