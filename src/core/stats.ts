// 累計戦績・ボス図鑑の更新（純粋 TS・イミュータブル）。
import type { BossDexEntry, PlayCounters, PlayerStats, PlayResult, Rank } from './types';

export const RANK_ORDER: Record<Rank, number> = { S: 4, A: 3, B: 2, C: 1 };

export function emptyStats(): PlayerStats {
  return {
    plays: 0,
    wins: 0,
    totalCorrect: 0,
    totalAsked: 0,
    maxCrowd: 0,
    maxCombo: 0,
    feverCount: 0,
    weaknessWins: 0,
    revengeWins: 0,
    criticalWins: 0,
    endlessBestStreak: 0,
    subjectStats: {},
  };
}

/** 高い方のランクを返す（null は最低扱い） */
export function betterRank(a: Rank | null, b: Rank | null): Rank | null {
  if (a === null) return b;
  if (b === null) return a;
  return RANK_ORDER[a] >= RANK_ORDER[b] ? a : b;
}

export interface PlayExtras {
  counters?: PlayCounters;
  /** リベンジ問題に正解した数 */
  revengeWins?: number;
  /** 対戦したボスの ID（勝利時に図鑑へ記録） */
  bossId?: string | null;
}

/** 1 プレイ終了時に累計戦績とボス図鑑を更新する。敗北では defeats を増やさない。 */
export function applyPlayToStats(
  stats: PlayerStats,
  dex: Record<string, BossDexEntry>,
  result: PlayResult,
  extras: PlayExtras = {},
): { stats: PlayerStats; bossDex: Record<string, BossDexEntry> } {
  const c = extras.counters;
  const subjectStats = { ...stats.subjectStats };
  for (const s of result.subjects) {
    const cur = subjectStats[s.subject] ?? { asked: 0, correct: 0 };
    subjectStats[s.subject] = { asked: cur.asked + s.asked, correct: cur.correct + s.correct };
  }
  const nextStats: PlayerStats = {
    ...stats,
    plays: stats.plays + 1,
    wins: stats.wins + (result.cleared ? 1 : 0),
    totalCorrect: stats.totalCorrect + result.correct,
    totalAsked: stats.totalAsked + result.asked,
    maxCrowd: Math.max(stats.maxCrowd, result.remaining),
    maxCombo: Math.max(stats.maxCombo, result.maxCombo),
    feverCount: stats.feverCount + (c?.feverCount ?? 0),
    weaknessWins: stats.weaknessWins + (c?.weaknessWins ?? 0),
    revengeWins: stats.revengeWins + (extras.revengeWins ?? 0),
    criticalWins: stats.criticalWins + (c?.criticalWins ?? 0),
    subjectStats,
  };
  let bossDex = dex;
  if (result.cleared && extras.bossId) {
    const cur = dex[extras.bossId];
    bossDex = {
      ...dex,
      [extras.bossId]: {
        ...cur,
        defeats: (cur?.defeats ?? 0) + 1,
        bestRank: betterRank(cur?.bestRank ?? null, result.rank),
        bestRemaining: Math.max(cur?.bestRemaining ?? 0, result.remaining),
      },
    };
  }
  return { stats: nextStats, bossDex };
}

/** エンドレスの連覇数を最高記録へ反映（敗北・撤退・凱旋いずれでも呼ぶ） */
export function applyEndlessStreak(stats: PlayerStats, streak: number): PlayerStats {
  const n = Math.max(0, Math.floor(streak));
  return n > stats.endlessBestStreak ? { ...stats, endlessBestStreak: n } : stats;
}
