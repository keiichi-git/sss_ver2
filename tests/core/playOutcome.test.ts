import { describe, expect, it } from 'vitest';
import { createGame } from '../../src/core/game';
import { applyPlayOutcome, hasNewRewards, rewardIdSet, stageOf } from '../../src/core/playOutcome';
import { emptySave as baseEmptySave, getActiveSlot, setDaily } from '../../src/core/save';
import { todayKey } from '../../src/core/dailyMissions';
import { worldFinalBossId } from '../../src/core/debuffs';
import { ALL_STAGES, WORLDS } from '../../src/data/worlds';
import { ITEM_IDS } from '../../src/data/items';
import type { GameState } from '../../src/core/types';
import { standardGates } from './helpers';

const fixed = (v: number) => () => v;
const firstStage = ALL_STAGES[0];
const finalStage = ALL_STAGES.find((s) => s.boss.id === worldFinalBossId(WORLDS[0]))!;

function played(stage = firstStage, over: Partial<GameState> = {}): GameState {
  return { ...createGame('e4', standardGates(), stage), crowd: 30, ...over };
}
/** 今日のミッションを全部達成済みにした save（既存テストのアイテム数を乱さないため） */
const emptySave = () => setDaily(baseEmptySave(), { date: todayKey(new Date(12345)), seenBanner: true, progress: [9, 9, 9], completed: [true, true, true], allClearClaimed: true });
const ctx = (over = {}) => ({ genre: 'ミックス', bank: {}, now: 12345, rng: fixed(0), ...over });

describe('stageOf', () => {
  it('知らない ID は先頭ステージへフォールバック', () => {
    expect(stageOf('no-such-stage')).toBe(ALL_STAGES[0]);
    expect(stageOf(ALL_STAGES[1].id)).toBe(ALL_STAGES[1]);
  });
});

describe('rewardIdSet / hasNewRewards', () => {
  it('変化がなければ新規なし。before に無い ID があれば新規あり', () => {
    const slot = getActiveSlot(emptySave());
    const ids = rewardIdSet(slot);
    expect(hasNewRewards(slot, ids)).toBe(false);
    expect(hasNewRewards(slot, new Set())).toBe(ids.size > 0);
  });
});

describe('applyPlayOutcome', () => {
  it('勝利：履歴・クリア王冠・ごほうび 1 個を保存へ反映し、元の save は変えない', () => {
    const save = emptySave();
    const o = applyPlayOutcome(save, played(), 'win', true, ctx());
    expect(o.stage.id).toBe(firstStage.id);
    expect(o.playResult.playedAt).toBe(12345);
    expect(o.playResult.genre).toBe('ミックス');
    const slot = getActiveSlot(o.save);
    expect(slot.history.e4?.latest).toEqual(o.playResult);
    expect(slot.clearedStages.e4).toContain(firstStage.id);
    expect(o.gotItems).toHaveLength(1);
    expect(Object.values(slot.items).reduce((a, b) => a + b, 0)).toBe(1);
    expect(getActiveSlot(save).history.e4).toBeUndefined();
  });

  it('markCleared=false（エンドレス）ではステージ王冠を付けないが履歴・ごほうびは入る', () => {
    const o = applyPlayOutcome(emptySave(), played(), 'win', false, ctx());
    const slot = getActiveSlot(o.save);
    expect(slot.clearedStages.e4 ?? []).not.toContain(firstStage.id);
    expect(slot.history.e4?.latest).toBeDefined();
    expect(o.gotItems).toHaveLength(1);
  });

  it('敗北：ごほうびなし・王冠なし・デバフなし', () => {
    const o = applyPlayOutcome(emptySave(), played(), 'lose', true, ctx());
    const slot = getActiveSlot(o.save);
    expect(o.gotItems).toEqual([]);
    expect(slot.items).toEqual({});
    expect(slot.clearedStages.e4 ?? []).toEqual([]);
    expect(slot.activeDebuff).toBeNull();
  });

  it('お宝袋 1 個につき追加で 1 個もらえる（クリア報酬 1 + 袋ぶん）', () => {
    const o = applyPlayOutcome(emptySave(), played(firstStage, { treasures: 2 }), 'win', true, ctx());
    expect(o.gotItems).toHaveLength(3);
  });

  it('rank 未設定は B 扱い（rng 固定で決定論的）', () => {
    const a = applyPlayOutcome(emptySave(), played(), 'win', true, ctx());
    const b = applyPlayOutcome(emptySave(), played(firstStage, { rank: 'B' }), 'win', true, ctx());
    expect(a.gotItems).toEqual(b.gotItems);
    expect(ITEM_IDS.length).toBeGreaterThan(0);
  });

  it('ごほうび表示文字列は「アイコン 名前」', () => {
    const o = applyPlayOutcome(emptySave(), played(), 'win', true, ctx());
    expect(o.gotItems[0]).toMatch(/^\S+ \S+/);
  });

  it('大将を倒すと次の挑戦にその時代のデバフが付く（エンドレスでも同じ）', () => {
    for (const markCleared of [true, false]) {
      const o = applyPlayOutcome(emptySave(), played(finalStage), 'win', markCleared, ctx());
      expect(getActiveSlot(o.save).activeDebuff).toEqual({ kind: WORLDS[0].bossDebuff, sourceBossId: finalStage.boss.id });
    }
  });

  it('大将に負けるとデバフは付かず、既存のデバフは消える', () => {
    const first = applyPlayOutcome(emptySave(), played(finalStage), 'win', true, ctx());
    const o = applyPlayOutcome(first.save, played(), 'lose', true, ctx());
    expect(getActiveSlot(o.save).activeDebuff).toBeNull();
  });

  it('前回結果との比較は recordPlay の前の履歴を使う', () => {
    const first = applyPlayOutcome(emptySave(), played(), 'win', true, ctx());
    const second = applyPlayOutcome(first.save, played(), 'win', true, ctx({ now: 99999 }));
    expect(getActiveSlot(second.save).history.e4?.previous).toEqual(first.playResult);
    expect(second.comparison).toBeDefined();
  });

  it('rewardIdsBefore は更新前の解放済み集合', () => {
    const save = emptySave();
    const o = applyPlayOutcome(save, played(), 'win', true, ctx());
    expect([...o.rewardIdsBefore].sort()).toEqual([...rewardIdSet(getActiveSlot(save))].sort());
  });

  it('時代が新しく解放されなければ worldUnlocked は undefined', () => {
    const o = applyPlayOutcome(emptySave(), played(), 'win', true, ctx());
    expect(o.worldUnlocked).toBeUndefined();
  });
});

describe('applyPlayOutcome × 今日のミッション', () => {
  it('1 プレイで達成したミッションのアイテムが付き、報告に入る。二度目は付かない', () => {
    const o = applyPlayOutcome(baseEmptySave(), played(), 'lose', true, ctx());
    expect(o.daily.missions.length).toBeGreaterThan(0);
    const total = (o2: typeof o) => Object.values(getActiveSlot(o2.save).items).reduce((a, b) => a + b, 0);
    expect(total(o)).toBeGreaterThanOrEqual(1);
    const o2 = applyPlayOutcome(o.save, played(), 'lose', true, ctx());
    expect(o2.daily.missions.filter((m) => m.text === o.daily.missions[0].text)).toHaveLength(0);
  });
});
