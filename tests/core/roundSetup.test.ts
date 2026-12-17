import { describe, it, expect } from 'vitest';
import { roundSetupFor } from '../../src/core/roundSetup';
import { emptySlot } from '../../src/core/save';
import { WORLDS } from '../../src/data/worlds';

const stage = WORLDS[0]!.stages[0]!;

describe('roundSetupFor', () => {
  it('装備なし・デバフなしなら何も持ち込まない', () => {
    const r = roundSetupFor(emptySlot(), stage, WORLDS);
    expect(r.itemId).toBeNull();
    expect(r.debuff).toBeUndefined();
  });
  it('在庫のある装備アイテムを持ち込む', () => {
    const s = { ...emptySlot(), equippedItem: 'shield', items: { shield: 1 } };
    expect(roundSetupFor(s, stage, WORLDS).itemId).toBe('shield');
  });
  it('在庫ゼロの装備は持ち込まない', () => {
    const s = { ...emptySlot(), equippedItem: 'shield', items: {} };
    expect(roundSetupFor(s, stage, WORLDS).itemId).toBeNull();
  });
  it('デバフが無いときはきよめの水を消費しない', () => {
    const s = { ...emptySlot(), equippedItem: 'purify', items: { purify: 1 } };
    expect(roundSetupFor(s, stage, WORLDS).itemId).toBeNull();
  });
  it('デバフ中にきよめの水を持つとデバフが外れ、水を持ち込む', () => {
    const s = { ...emptySlot(), equippedItem: 'purify', items: { purify: 1 }, activeDebuff: { kind: 'pressure', sourceBossId: 'king' } };
    const r = roundSetupFor(s as never, stage, WORLDS);
    expect(r.itemId).toBe('purify');
    expect(r.debuff).toBeUndefined();
  });
  it('デバフはそのまま持ち込まれる', () => {
    const s = { ...emptySlot(), activeDebuff: { kind: 'curse', sourceBossId: 'x' } };
    expect(roundSetupFor(s as never, stage, WORLDS).debuff).toBe('curse');
  });
  it('chaosDream は過去 7 種のいずれかに展開され chaosExpanded が立つ', () => {
    const PAST7 = ['pressure', 'curse', 'divinePunishment', 'wildRoar', 'darkness', 'hacking', 'highGravity'];
    const s = { ...emptySlot(), activeDebuff: { kind: 'chaosDream', sourceBossId: 'x' } };
    for (let i = 0; i < 30; i++) {
      const r = roundSetupFor(s as never, stage, WORLDS);
      expect(PAST7).toContain(r.debuff);
      expect(r.chaosExpanded).toBe(true);
    }
  });
  it('通常のデバフでは chaosExpanded は立たない', () => {
    const s = { ...emptySlot(), activeDebuff: { kind: 'curse', sourceBossId: 'x' } };
    expect(roundSetupFor(s as never, stage, WORLDS).chaosExpanded).toBeFalsy();
  });
  it('きよめの水を持つと chaosDream ごと浄化される', () => {
    const s = { ...emptySlot(), equippedItem: 'purify', items: { purify: 1 }, activeDebuff: { kind: 'chaosDream', sourceBossId: 'x' } };
    const r = roundSetupFor(s as never, stage, WORLDS);
    expect(r.itemId).toBe('purify');
    expect(r.debuff).toBeUndefined();
    expect(r.chaosExpanded).toBeFalsy();
  });
});
