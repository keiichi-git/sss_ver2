// 1 プレイ終了時の永続化・報酬/解放の集計（純粋 TS。DOM・localStorage 非依存）。
// main.ts の persistPlay を切り出したもの。保存の書き込み（writeSave）は呼び出し側で行う。
import type { ComparisonResult, GameState, PlayResult, QuestionBank, Rng, SaveData, SaveSlot, StageDef } from './types';
import { ALL_STAGES, WORLDS, getStage } from '../data/worlds';
import { getItemDef, type ItemId } from '../data/items';
import { debuffAfterPlay } from './debuffs';
import { compareResults, summarizeGame } from './history';
import { addItemToSave, awardStageItem, awardTreasureItem, setActiveDebuff } from './items';
import { isWorldUnlocked } from './progression';
import { allBankQuestions } from './questions';
import { unlockedSkinIds, unlockedTitleIds } from './rewards';
import { applyPlayToDaily, dailyPlanFor, todayKey } from './dailyMissions';
import { withStats, applyPlayStats, getDaily, setDaily, applyRevengeRecords, getActiveSlot, getPrevious, markStageCleared, recordPlay } from './save';

/** ステージ ID → 定義（未知の ID は先頭ステージへフォールバック） */
export function stageOf(id: string): StageDef {
  return getStage(id) ?? ALL_STAGES[0];
}

/** 解放済みのスキン・称号 ID の集合（「新しいごほうび」判定の比較元） */
export function rewardIdSet(slot: SaveSlot): Set<string> {
  return new Set([...unlockedSkinIds(slot), ...unlockedTitleIds(slot)]);
}

/** before 以降に新しく解放されたスキン／称号があるか */
export function hasNewRewards(slot: SaveSlot, before: ReadonlySet<string>): boolean {
  return [...unlockedSkinIds(slot), ...unlockedTitleIds(slot)].some((id) => !before.has(id));
}

export interface PlayOutcome {
  save: SaveData;
  stage: StageDef;
  playResult: PlayResult;
  comparison: ComparisonResult;
  rewardIdsBefore: Set<string>;
  /** 「アイコン 名前」形式のごほうびアイテム表示 */
  gotItems: string[];
  /** 今回新しく解放された時代（先頭 1 件）。なければ undefined */
  worldUnlocked: string | undefined;
  /** 今回新しく達成した今日のミッション（なければ空） */
  daily: { missions: { icon: string; text: string; reward: string }[]; allClear: boolean; allClearReward: string };
}

export interface PlayOutcomeContext {
  /** 選択中ジャンル（未選択は ''） */
  genre: string;
  bank: QuestionBank;
  now: number;
  rng: Rng;
}

/**
 * 1 戦ぶんの戦績・図鑑・リベンジ記録・ごほうびを保存へ反映して返す。
 * markCleared=false のとき（エンドレス）はステージ解放の王冠を付けない。
 */
export function applyPlayOutcome(
  save: SaveData,
  state: GameState,
  outcome: 'win' | 'lose',
  markCleared: boolean,
  ctx: PlayOutcomeContext,
): PlayOutcome {
  const stage = stageOf(state.stageId);
  const playResult = summarizeGame(state, ctx.genre, ctx.now);
  const comparison = compareResults(playResult, getPrevious(save, state.course));
  const rewardIdsBefore = rewardIdSet(getActiveSlot(save));
  const worldsBefore = WORLDS.filter((w) => isWorldUnlocked(getActiveSlot(save), w, ALL_STAGES)).map((w) => w.id);
  let next = recordPlay(save, playResult);
  // リベンジ記録は出題 OFF でも常に更新（間違いを追加・リベンジ正解で卒業）
  next = applyRevengeRecords(next, state.course, state.records, allBankQuestions(state.course, ctx.bank));
  next = applyPlayStats(next, playResult, {
    counters: state.counters,
    revengeWins: state.records.filter((r) => r.isRevenge && r.isCorrect).length,
    bossId: stage.boss.id,
  });
  if (outcome === 'win' && markCleared) next = markStageCleared(next, state.course, stage.id);
  // ステージ跨ぎデバフは 1 プレイで消え、大将を倒したときだけ次の挑戦に付く
  // 【仕様】エンドレスの途中でも同じ：時代の大将を倒すと次の 1 戦にデバフが付く（エンドレスの緊張感のため。K1 承認済み）
  next = setActiveDebuff(next, debuffAfterPlay(WORLDS, stage.boss.id, outcome === 'win'));
  // ごほうびアイテム：クリア報酬 1 個＋拾ったお宝袋ぶん
  const got: ItemId[] = [];
  if (outcome === 'win') {
    got.push(awardStageItem(ctx.rng, state.rank ?? 'B'));
    for (let i = 0; i < (state.treasures ?? 0); i++) got.push(awardTreasureItem(ctx.rng));
    for (const id of got) next = addItemToSave(next, id);
  }
  // 今日のミッション：達成したぶんのアイテムを即付与（所持上限は addItemToSave が丸める）
  const dateKey = todayKey(new Date(ctx.now));
  const du = applyPlayToDaily(getDaily(next, dateKey), dateKey, {
    cleared: outcome === 'win',
    endless: !!state.endless,
    rank: playResult.rank,
    correct: playResult.correct,
    remaining: playResult.remaining,
    maxCombo: playResult.maxCombo,
    feverCount: state.counters?.feverCount ?? 0,
    weaknessWins: state.counters?.weaknessWins ?? 0,
    revengeWins: state.records.filter((r) => r.isRevenge && r.isCorrect).length,
    criticalWins: state.counters?.criticalWins ?? 0,
  });
  next = setDaily(next, du.state);
  if (du.allClearNow) next = withStats(next, (st) => ({ ...st, dailyAllClears: (st.dailyAllClears ?? 0) + 1 }));
  for (const id of du.rewards) next = addItemToSave(next, id);
  const plan = dailyPlanFor(dateKey);
  const itemLabel = (id: ItemId): string => `${getItemDef(id)?.icon ?? ''} ${getItemDef(id)?.name ?? id}`;
  const daily = {
    missions: du.newlyCompleted.map((i) => ({ icon: plan.missions[i].def.icon, text: plan.missions[i].def.text, reward: itemLabel(plan.missions[i].reward) })),
    allClear: du.allClearNow,
    allClearReward: itemLabel(plan.allClearReward),
  };
  const gotItems = got.map((id) => `${getItemDef(id)?.icon ?? ''} ${getItemDef(id)?.name ?? id}`);
  const worldUnlocked = WORLDS.filter((w) => isWorldUnlocked(getActiveSlot(next), w, ALL_STAGES) && !worldsBefore.includes(w.id)).map((w) => `${w.name}：${w.subtitle}`)[0];
  return { save: next, stage, playResult, comparison, rewardIdsBefore, gotItems, worldUnlocked, daily };
}
