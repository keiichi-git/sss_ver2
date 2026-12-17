// 今日のミッション（デイリー目標）。純粋 TS：日付文字列を引数で受け取り、決定的に 3 枠を生成する。
import type { DailyMissionState } from './types';
import { mulberry32, pickOne } from './rng';
import { ALL_CLEAR_REWARDS, DAILY_MISSIONS, TIER_REWARDS, type DailyMissionDef, type PlayFacts } from '../data/dailyMissions';
import type { ItemId } from '../data/items';

export type { PlayFacts } from '../data/dailyMissions';

export interface DailyMission {
  def: DailyMissionDef;
  reward: ItemId;
}
export interface DailyPlan {
  date: string;
  missions: DailyMission[]; // 3 件（やさしい／ふつう／ちょうせん）
  allClearReward: ItemId;
}

/** 端末ローカル日付 'YYYY-MM-DD' */
export function todayKey(d: Date): string {
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function seedOf(date: string): number {
  let h = 2166136261;
  for (let i = 0; i < date.length; i++) h = Math.imul(h ^ date.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** 日付から決まる 3 枠＋全クリボーナス（同じ日付なら常に同じ） */
export function dailyPlanFor(date: string): DailyPlan {
  const rng = mulberry32(seedOf(date));
  const missions = ([1, 2, 3] as const).map((tier) => {
    const def = pickOne(DAILY_MISSIONS.filter((m) => m.tier === tier), rng);
    return { def, reward: pickOne(TIER_REWARDS[tier], rng) };
  });
  return { date, missions, allClearReward: pickOne(ALL_CLEAR_REWARDS, rng) };
}

export function freshDaily(date: string): DailyMissionState {
  return { date, seenBanner: false, progress: [0, 0, 0], completed: [false, false, false], allClearClaimed: false };
}

/** 保存値を当日の状態へ整える。欠落・破損・別の日付は当日の初期状態にする */
export function normalizeDaily(raw: unknown, date: string): DailyMissionState {
  if (typeof raw !== 'object' || raw === null) return freshDaily(date);
  const r = raw as Record<string, unknown>;
  if (r.date !== date || !DATE_RE.test(date)) return freshDaily(date);
  const progress = Array.isArray(r.progress) && r.progress.length === 3 && r.progress.every((n) => typeof n === 'number' && Number.isFinite(n) && n >= 0) ? (r.progress as number[]).map(Math.floor) : null;
  const completed = Array.isArray(r.completed) && r.completed.length === 3 && r.completed.every((b) => typeof b === 'boolean') ? (r.completed as boolean[]) : null;
  if (!progress || !completed) return freshDaily(date);
  return { date, seenBanner: r.seenBanner === true, progress, completed, allClearClaimed: r.allClearClaimed === true };
}

export interface DailyUpdate {
  state: DailyMissionState;
  /** 今回新しく達成したミッションの番号（0〜2） */
  newlyCompleted: number[];
  /** 今回ちょうど全クリ（ボーナス付与）か */
  allClearNow: boolean;
  /** 今回付与するアイテム（達成ぶん＋全クリボーナス） */
  rewards: ItemId[];
}

/** 1 プレイの結果でミッション進捗を進める。同じミッションの二重付与・全クリボーナスの二重付与はしない */
export function applyPlayToDaily(prev: DailyMissionState | undefined, date: string, facts: PlayFacts): DailyUpdate {
  const base = normalizeDaily(prev, date);
  const plan = dailyPlanFor(date);
  const progress = [...base.progress];
  const completed = [...base.completed];
  const newlyCompleted: number[] = [];
  const rewards: ItemId[] = [];
  plan.missions.forEach((m, i) => {
    if (completed[i]) return;
    progress[i] = Math.min(m.def.goal, progress[i] + Math.max(0, m.def.measure(facts)));
    if (progress[i] >= m.def.goal) {
      completed[i] = true;
      newlyCompleted.push(i);
      rewards.push(m.reward);
    }
  });
  let allClearClaimed = base.allClearClaimed;
  let allClearNow = false;
  if (!allClearClaimed && completed.every(Boolean)) {
    allClearClaimed = true;
    allClearNow = true;
    rewards.push(plan.allClearReward);
  }
  return { state: { ...base, progress, completed, allClearClaimed }, newlyCompleted, allClearNow, rewards };
}
