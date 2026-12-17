import { describe, expect, it } from 'vitest';
import { answerBossQuestion, answerGate, bossTimeLimitFor, createGame } from '../../src/core/game';
import {
  MAX_ITEM_STOCK,
  OOPARTS_POOL,
  addItemToSave,
  addToStock,
  applyStartItem,
  awardStageItem,
  awardTreasureItem,
  consumeEquippedItem,
  equipItem,
  purifyDebuff,
  setActiveDebuff,
  takeFromStock,
  useTapItem,
} from '../../src/core/items';
import { emptySave, getActiveSlot } from '../../src/core/save';
import { ROAD_GATE_COUNT } from '../../src/core/types';
import type { GameState } from '../../src/core/types';
import { ITEMS, ITEM_IDS } from '../../src/data/items';
import { makeStage, standardGates } from './helpers';

const fixed = (v: number) => () => v;

function road(over: Partial<GameState> = {}): GameState {
  return { ...createGame('e4', standardGates(), makeStage(200)), crowd: 30, ...over };
}
function boss(over: Partial<GameState> = {}): GameState {
  return {
    ...createGame('e4', standardGates(), makeStage(2000)),
    phase: 'bossBattle',
    gateIndex: ROAD_GATE_COUNT,
    crowd: 40,
    ...over,
  };
}

describe('定義', () => {
  it('全 10 種', () => {
    expect(ITEM_IDS.length).toBe(10);
    expect(ITEMS.filter((i) => i.mode === 'auto').map((i) => i.id).sort()).toEqual(['hourglass', 'purify', 'reviveOrb', 'shield']);
  });
});

describe('ストック', () => {
  it('追加・消費', () => {
    let s: Record<string, number> = {};
    s = addToStock(s, 'horn');
    s = addToStock(s, 'horn', 2);
    expect(s.horn).toBe(3);
    s = takeFromStock(s, 'horn');
    expect(s.horn).toBe(2);
  });
  it('上限 5 個', () => {
    expect(MAX_ITEM_STOCK).toBe(5);
    expect(addToStock({ horn: 4 }, 'horn', 10).horn).toBe(5);
    expect(addToStock({ horn: 5 }, 'horn').horn).toBe(5);
  });
  it('持っていなければ消費しても負にならない', () => {
    expect(takeFromStock({}, 'horn').horn ?? 0).toBe(0);
  });
  it('元オブジェクトを変更しない', () => {
    const a = { horn: 1 };
    addToStock(a, 'horn');
    expect(a.horn).toBe(1);
  });
});

describe('入手抽選（rng 注入）', () => {
  it('同じ rng 列なら同じ結果・有効な ID', () => {
    for (const v of [0, 0.1, 0.5, 0.9, 0.999]) {
      const a = awardStageItem(fixed(v), 'B');
      expect(ITEM_IDS).toContain(a);
      expect(awardStageItem(fixed(v), 'B')).toBe(a);
      expect(ITEM_IDS).toContain(awardTreasureItem(fixed(v)));
    }
  });
  it('S ランクの方がレア（reviveOrb/ooparts）が出やすい', () => {
    const rare = (rank: 'S' | 'B') => {
      let n = 0;
      for (let i = 0; i < 200; i++) {
        const id = awardStageItem(fixed(i / 200), rank);
        if (id === 'reviveOrb' || id === 'ooparts') n++;
      }
      return n;
    };
    expect(rare('S')).toBeGreaterThan(rare('B'));
  });
});

describe('出陣時の自動アイテム', () => {
  it('shield → まもりの盾', () => {
    expect(applyStartItem(road(), 'shield').shieldActive).toBe(true);
  });
  it('purify → デバフ解除', () => {
    expect(applyStartItem(road({ debuff: 'curse' }), 'purify').debuff).toBeUndefined();
  });
  it('hourglass → 制限時間 +1.5 秒', () => {
    const s = applyStartItem(boss(), 'hourglass');
    expect(s.itemFx?.hourglass).toBe(true);
    expect(bossTimeLimitFor(s)).toBeCloseTo(6.5, 5);
  });
  it('hourglass は重圧の後に加算（4.3+1.5）', () => {
    expect(bossTimeLimitFor(applyStartItem(boss({ debuff: 'pressure' }), 'hourglass'))).toBeCloseTo(5.8, 5);
  });
  it('reviveOrb → itemFx.revive', () => {
    expect(applyStartItem(road(), 'reviveOrb').itemFx?.revive).toBe(true);
  });
  it('null は何もしない', () => {
    expect(applyStartItem(road(), null)).toEqual(road());
  });
});

describe('タップ式アイテム', () => {
  it('horn は +25 人', () => {
    const r = useTapItem(road(), 'horn', fixed(0))!;
    expect(r.effect).toBe('horn');
    expect(r.state.crowd).toBe(55);
  });
  it('torch / magnifier / scroll / weakMemo は itemFx フラグを立てる', () => {
    expect(useTapItem(road(), 'torch', fixed(0))!.state.itemFx?.torch).toBe(true);
    expect(useTapItem(road(), 'magnifier', fixed(0))!.state.itemFx?.magnify).toBe(true);
    expect(useTapItem(road(), 'scroll', fixed(0))!.state.itemFx?.scroll).toBe(true);
    expect(useTapItem(road(), 'weakMemo', fixed(0))!.state.itemFx?.weakMemo).toBe(true);
  });
  it('auto 系は null', () => {
    for (const id of ['purify', 'shield', 'hourglass', 'reviveOrb'] as const) {
      expect(useTapItem(road(), id, fixed(0))).toBeNull();
    }
  });
  it('ooparts は rng で決定論的に OOPARTS_POOL から選ぶ', () => {
    expect(OOPARTS_POOL.length).toBe(7);
    OOPARTS_POOL.forEach((expected, i) => {
      const r = useTapItem(road(), 'ooparts', fixed((i + 0.5) / OOPARTS_POOL.length))!;
      expect(r.effect).toBe(expected);
    });
    const a = useTapItem(road(), 'ooparts', fixed(0.3))!;
    const b = useTapItem(road(), 'ooparts', fixed(0.3))!;
    expect(a.effect).toBe(b.effect);
    expect(a.state).toEqual(b.state);
  });
  it('ooparts → horn の効果が実際に反映される', () => {
    const idx = OOPARTS_POOL.indexOf('horn');
    const r = useTapItem(road(), 'ooparts', fixed((idx + 0.5) / OOPARTS_POOL.length))!;
    expect(r.state.crowd).toBe(55);
  });
});

describe('道中の効果', () => {
  it('torch は次の正解の増加を 2 倍にして消費', () => {
    const base = answerGate(road(), 'left');
    const r = answerGate(road({ itemFx: { torch: true } }), 'left');
    expect(base.delta).toBeGreaterThan(0);
    expect(r.delta).toBe(base.delta * 2);
    expect(r.state.crowd - 30).toBe((base.state.crowd - 30) * 2);
    expect(r.state.itemFx?.torch).toBeFalsy();
  });
  it('magnify は解答後に消費（正解でも不正解でも）', () => {
    expect(answerGate(road({ itemFx: { magnify: true } }), 'left').state.itemFx?.magnify).toBeFalsy();
    expect(answerGate(road({ itemFx: { magnify: true } }), 'right').state.itemFx?.magnify).toBeFalsy();
  });
});

describe('ボス戦の効果', () => {
  it('scroll でダメージ 2 倍（バトル中継続）', () => {
    const base = answerBossQuestion(boss(), 'left');
    const r = answerBossQuestion(boss({ itemFx: { scroll: true } }), 'left');
    expect(r.damage).toBe(base.damage * 2);
    expect(r.state.itemFx?.scroll).toBe(true);
  });
  it('weakMemo：時間が遅くても正解は確定会心、消費', () => {
    const slow = answerBossQuestion(boss(), 'left', 0.1);
    expect(slow.critical).toBe(false);
    const r = answerBossQuestion(boss({ itemFx: { weakMemo: true } }), 'left', 0.1);
    expect(r.critical).toBe(true);
    expect(r.state.itemFx?.weakMemo).toBeFalsy();
  });
  it('weakMemo：不正解は不発で消費', () => {
    const r = answerBossQuestion(boss({ itemFx: { weakMemo: true } }), 'right', 4);
    expect(r.isCorrect).toBe(false);
    expect(r.critical).toBe(false);
    expect(r.state.itemFx?.weakMemo).toBeFalsy();
  });
  it('weakMemo：時間切れも消費', () => {
    const r = answerBossQuestion(boss({ itemFx: { weakMemo: true } }), 'timeout');
    expect(r.state.itemFx?.weakMemo).toBeFalsy();
  });
  it('reviveOrb フラグは state に保持される（巻き戻しは main 側）', () => {
    const s = applyStartItem(boss(), 'reviveOrb');
    expect(answerBossQuestion(s, 'left').state.itemFx?.revive).toBe(true);
  });
});

describe('セーブ操作', () => {
  it('addItemToSave は上限 5', () => {
    let sv = emptySave();
    sv = addItemToSave(sv, 'horn', 3);
    sv = addItemToSave(sv, 'horn', 10);
    expect(getActiveSlot(sv).items.horn).toBe(5);
  });
  it('equipItem：所持していれば装備、未所持は無視、null で解除', () => {
    let sv = addItemToSave(emptySave(), 'horn', 1);
    sv = equipItem(sv, 'horn');
    expect(getActiveSlot(sv).equippedItem).toBe('horn');
    expect(getActiveSlot(equipItem(sv, 'scroll')).equippedItem).toBe('horn');
    expect(getActiveSlot(equipItem(sv, null)).equippedItem).toBeNull();
  });
  it('consumeEquippedItem で 1 個減る', () => {
    let sv = addItemToSave(emptySave(), 'horn', 2);
    sv = consumeEquippedItem(equipItem(sv, 'horn'));
    expect(getActiveSlot(sv).items.horn).toBe(1);
  });
  it('setActiveDebuff / purifyDebuff', () => {
    let sv = setActiveDebuff(emptySave(), { kind: 'pressure', sourceBossId: 'king' });
    expect(getActiveSlot(sv).activeDebuff?.kind).toBe('pressure');
    sv = setActiveDebuff(sv, { kind: 'curse' }); // 上書き（最大 1 個）
    expect(getActiveSlot(sv).activeDebuff?.kind).toBe('curse');
    // きよめの水が無ければ解除できない
    expect(getActiveSlot(purifyDebuff(sv)).activeDebuff?.kind).toBe('curse');
    sv = addItemToSave(sv, 'purify', 2);
    const cleaned = getActiveSlot(purifyDebuff(sv));
    expect(cleaned.activeDebuff).toBeNull();
    expect(cleaned.items.purify).toBe(1);
  });
});
