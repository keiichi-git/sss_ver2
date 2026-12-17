// ステージ順次解放・ボス図鑑の解放／NEW 判定（純粋 TS）。
import type { BossDexEntry, SaveSlot, StageDef, WorldDef } from './types';
import { COURSE_IDS } from './grades';

/** 秘密の裏話の解放条件：3 回撃破 または ランク S 達成 */
export const LORE_UNLOCK_DEFEATS = 3;

export function isBossLoreUnlocked(entry: BossDexEntry | undefined | null): boolean {
  if (!entry) return false;
  return entry.defeats >= LORE_UNLOCK_DEFEATS || entry.bestRank === 'S';
}

/** 全学年横断のクリア済みステージ ID（clearedStages の和集合＋図鑑で撃破済みのボスのステージ） */
export function allClearedStageIds(slot: SaveSlot, stages: readonly StageDef[]): Set<string> {
  const out = new Set<string>();
  for (const c of COURSE_IDS) for (const id of slot.clearedStages[c] ?? []) out.add(id);
  for (const st of stages) if ((slot.bossDex[st.boss.id]?.defeats ?? 0) > 0) out.add(st.id);
  return out;
}

/** ワールドが解放済みか。unlock 未指定は初期解放、指定ありは条件ステージを（全学年横断で）クリア済みなら解放 */
export function isWorldUnlocked(slot: SaveSlot, world: WorldDef, allStages: readonly StageDef[]): boolean {
  if (!world.unlock) return true;
  return allClearedStageIds(slot, allStages).has(world.unlock.requiresStageId);
}

/** ワールドの stageIndex（1 始まり）が解放済みか。Stage 1 は常に解放、以降は前ステージのクリアで解放。ワールド自体の解放は isWorldUnlocked で別に見る */
export function isStageUnlocked(slot: SaveSlot, world: WorldDef, stageIndex: number): boolean {
  if (stageIndex <= 1) return true;
  const prev = world.stages.find((s) => s.index === stageIndex - 1);
  if (!prev) return false;
  return allClearedStageIds(slot, world.stages).has(prev.id);
}

/** 次の挑戦先：解放済みの中で最初の未クリアステージ。全クリアなら最終ステージ */
export function nextChallengeStage(slot: SaveSlot, world: WorldDef): StageDef {
  const cleared = allClearedStageIds(slot, world.stages);
  return world.stages.find((s) => !cleared.has(s.id)) ?? world.stages[world.stages.length - 1];
}

const bossSeenKey = (bossId: string): string => `boss:${bossId}`;

/** 図鑑を未確認（NEW）の撃破済みボス ID */
export function unseenBossIds(slot: SaveSlot): string[] {
  const seen = new Set(slot.rewards.seenUnlocks);
  return Object.entries(slot.bossDex)
    .filter(([id, e]) => e.defeats > 0 && !seen.has(bossSeenKey(id)))
    .map(([id]) => id);
}

/** 解放済みだが未読の裏話があるボス ID */
export function unseenLoreBossIds(slot: SaveSlot): string[] {
  return Object.entries(slot.bossDex)
    .filter(([, e]) => isBossLoreUnlocked(e) && e.seenLore !== true)
    .map(([id]) => id);
}

/** 「📜 きろく」の NEW バッジを出すか */
export function hasNewRecords(slot: SaveSlot): boolean {
  return unseenBossIds(slot).length > 0 || unseenLoreBossIds(slot).length > 0;
}

/** 撃破済みボスを確認済みにした slot（イミュータブル） */
export function markBossesSeen(slot: SaveSlot): SaveSlot {
  const ids = unseenBossIds(slot);
  if (ids.length === 0) return slot;
  return { ...slot, rewards: { ...slot.rewards, seenUnlocks: [...slot.rewards.seenUnlocks, ...ids.map(bossSeenKey)] } };
}

/** 裏話を既読にした slot */
export function markLoreSeen(slot: SaveSlot, bossId: string): SaveSlot {
  const e = slot.bossDex[bossId];
  if (!e || e.seenLore === true) return slot;
  return { ...slot, bossDex: { ...slot.bossDex, [bossId]: { ...e, seenLore: true } } };
}

/** 得意分野：出題 minAsked 問以上のうち正答率が高い順に最大 limit 件 */
export function bestSubjects(stats: SaveSlot['stats'], minAsked = 5, limit = 2): string[] {
  return Object.entries(stats.subjectStats)
    .filter(([, s]) => s.asked >= minAsked)
    .map(([k, s]) => ({ k, r: s.correct / s.asked, n: s.asked }))
    .sort((a, b) => b.r - a.r || b.n - a.n)
    .slice(0, limit)
    .filter((x) => x.r > 0)
    .map((x) => x.k);
}
