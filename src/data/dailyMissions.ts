// 今日のミッションの定義（データ）。ロジックは core/dailyMissions.ts。
import type { ItemId } from './items';

/** 1 プレイの結果から取り出す事実（ミッション判定の入力） */
export interface PlayFacts {
  cleared: boolean;
  /** エンドレスのウェーブか */
  endless: boolean;
  rank: 'S' | 'A' | 'B' | 'C';
  correct: number;
  remaining: number;
  maxCombo: number;
  feverCount: number;
  weaknessWins: number;
  revengeWins: number;
  criticalWins: number;
}

export interface DailyMissionDef {
  id: string;
  tier: 1 | 2 | 3;
  icon: string;
  text: string;
  goal: number;
  /** 1 プレイで進む量 */
  measure: (f: PlayFacts) => number;
}

export const TIER_LABELS = ['やさしい', 'ふつう', 'ちょうせん'] as const;
/** 枠ごとの報酬候補（日付シードで 1 つ決まる） */
export const TIER_REWARDS: Record<1 | 2 | 3, readonly ItemId[]> = {
  1: ['horn', 'torch', 'magnifier'],
  2: ['purify', 'hourglass', 'shield'],
  3: ['scroll', 'weakMemo', 'ooparts', 'reviveOrb'],
};
export const ALL_CLEAR_REWARDS: readonly ItemId[] = ['reviveOrb', 'ooparts', 'scroll', 'weakMemo'];

export const DAILY_MISSIONS: readonly DailyMissionDef[] = [
  { id: 'play1', tier: 1, icon: '🎮', text: '1かい あそぶ', goal: 1, measure: () => 1 },
  { id: 'correct5', tier: 1, icon: '✅', text: 'あわせて 5もん せいかい', goal: 5, measure: (f) => f.correct },
  { id: 'bossWin1', tier: 1, icon: '👑', text: 'ボスに 1かい かつ', goal: 1, measure: (f) => (f.cleared ? 1 : 0) },
  { id: 'crowd50', tier: 1, icon: '👥', text: '仲間を 50にん いじょうに ふやす', goal: 1, measure: (f) => (f.remaining >= 50 ? 1 : 0) },
  { id: 'fever1', tier: 2, icon: '🎺', text: '革命フィーバーを 1かい おこす', goal: 1, measure: (f) => f.feverCount },
  { id: 'weak1', tier: 2, icon: '⚡', text: '弱点突きを 1かい せいかい', goal: 1, measure: (f) => f.weaknessWins },
  { id: 'revenge1', tier: 2, icon: '🔥', text: 'リベンジを 1かい せいこう', goal: 1, measure: (f) => f.revengeWins },
  { id: 'critical1', tier: 2, icon: '💥', text: '会心の論破を 1かい きめる', goal: 1, measure: (f) => f.criticalWins },
  { id: 'rankA', tier: 3, icon: '🏅', text: 'ランク A いじょうで かつ', goal: 1, measure: (f) => (f.cleared && (f.rank === 'S' || f.rank === 'A') ? 1 : 0) },
  { id: 'combo8', tier: 3, icon: '🔥', text: '8れんぞく せいかいする', goal: 1, measure: (f) => (f.maxCombo >= 8 ? 1 : 0) },
  { id: 'bossWin2', tier: 3, icon: '👑', text: 'ボスに 2かい かつ', goal: 2, measure: (f) => (f.cleared ? 1 : 0) },
  { id: 'endless2', tier: 3, icon: '♾️', text: 'エンドレスで 2れんぱ する', goal: 2, measure: (f) => (f.endless && f.cleared ? 1 : 0) },
];
