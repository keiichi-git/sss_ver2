// エンドレス連戦（純粋 TS）。1 ウェーブ＝道中 5 問＋ボス知恵比べ 3 問。ボスを倒すたびに凱旋 or 続行を選ぶ。
import type { CourseId, GameState, GateQuestion, StageDef } from './types';
import { ENDLESS_LAYOUT } from './types';
import { createGame, wisdomLevelFor } from './game';
import type { CreateGameOptions } from './game';

/** 直近ウェーブの重複回避に覚える問題 ID の数 */
export const ENDLESS_RECENT_LIMIT = 30;
/** 精鋭引き継ぎの人数の範囲 */
export const ENDLESS_CARRY_MIN = 10;
export const ENDLESS_CARRY_MAX = 30;

/** 次ウェーブの開始人数：10 + 残存人数/10（最大 +20）。人数インフレによるカンスト作業ゲーを防ぐ */
export function carryOverCrowd(remaining: number): number {
  return ENDLESS_CARRY_MIN + Math.min(ENDLESS_CARRY_MAX - ENDLESS_CARRY_MIN, Math.floor(Math.max(0, remaining) / 10));
}

export interface EndlessScaling {
  /** ボスプライド HP 倍率 */
  hpMult: number;
  /** ボス問題の制限時間（秒）／本気モード */
  bossTimeLimit: number;
  ultimateTimeLimit: number;
  /** 衛兵・木柵・大樽のパワー加算 */
  gimmickBonus: number;
}

/** 連戦数（1 始まり）に応じた緩やかな手応えアップ。6 戦目から段階的に */
export function endlessScaling(wave: number): EndlessScaling {
  const w = Math.max(1, Math.floor(wave));
  if (w <= 5) return { hpMult: 1, bossTimeLimit: 5.0, ultimateTimeLimit: 4.5, gimmickBonus: 0 };
  const round1 = (n: number): number => Math.round(n * 10) / 10;
  return {
    hpMult: 1 + Math.min(0.6, (w - 5) * 0.08),
    bossTimeLimit: Math.max(4.0, round1(5.0 - 0.1 * (w - 5))),
    ultimateTimeLimit: Math.max(3.6, round1(4.5 - 0.1 * (w - 5))),
    gimmickBonus: Math.min(6, Math.floor((w - 4) / 2)),
  };
}

/** wave 戦目のボスのステージ（ステージ順にループ） */
export function endlessStageFor(stages: readonly StageDef[], wave: number): StageDef {
  return stages[(Math.max(1, wave) - 1) % stages.length];
}

/** 直近 ID に今回の出題を足して上限で切る */
export function pushRecentIds(recent: readonly string[], questions: readonly GateQuestion[]): string[] {
  return [...recent, ...questions.map((q) => q.id)].slice(-ENDLESS_RECENT_LIMIT);
}

/**
 * ウェーブの GameState を作る。prev があれば精鋭引き継ぎ：人数は carryOverCrowd、
 * 知恵レベル（＝正解数）・コンボ・まもりの盾はそのまま。
 */
export function createEndlessWave(
  course: CourseId,
  questions: GateQuestion[],
  stage: StageDef,
  wave: number,
  weakness: string,
  prev: GameState | null,
  recentIds: string[] = [],
  extra: Pick<CreateGameOptions, 'debuff' | 'partner' | 'allies' | 'itemFx' | 'layout'> = {},
): GameState {
  const sc = endlessScaling(wave);
  const base = createGame(course, questions, stage, weakness, {
    layout: ENDLESS_LAYOUT,
    hpScale: sc.hpMult,
    endless: { wave, recentIds: pushRecentIds(recentIds, questions) },
    ...extra,
  });
  if (!prev) return base;
  return {
    ...base,
    crowd: carryOverCrowd(prev.crowd),
    combo: prev.combo,
    maxCombo: prev.maxCombo,
    correctCount: prev.correctCount,
    wisdomLevel: wisdomLevelFor(prev.correctCount),
    shieldActive: prev.shieldActive,
  };
}

/** 終了時点の連覇数。勝利で終わったウェーブは含む（凱旋）、敗北・撤退は直前まで */
export function streakAtEnd(wave: number, wonThisWave: boolean): number {
  return Math.max(0, wave - 1 + (wonThisWave ? 1 : 0));
}
