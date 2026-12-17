// ステップ 3.0：セーブ v6 とマイグレーション（SPEC のみを根拠）
import { describe, expect, it } from 'vitest';
import { applyPlayStats, createSlot, emptySave, emptySlot, getActiveSlot, parseSave } from '../../src/core/save';
import type { PlayResult } from '../../src/core/types';

const play = (o: Partial<PlayResult> = {}): PlayResult => ({
  course: 'e4',
  genre: 'ミックス',
  stageId: 'medieval-1',
  wisdomLevel: 3,
  playedAt: 1000,
  cleared: true,
  rank: 'A',
  remaining: 25,
  maxCombo: 6,
  asked: 10,
  correct: 8,
  accuracy: 0.8,
  subjects: [{ subject: '漢字', asked: 10, correct: 8 }],
  ...o,
});

const slotBase = (cleared: Record<string, string[]>) => ({
  name: 'たろう',
  lastSelection: null,
  clearedStages: cleared,
  history: {},
  revengePool: { e4: [], j3: [] },
});

describe('旧 v1〜v5 → v6 移行', () => {
  it('v5：クリア済みステージのボスが bossDex に初期化される', () => {
    const raw = JSON.stringify({
      schemaVersion: 5,
      activeSlot: 0,
      slots: [slotBase({ e4: ['medieval-1', 'medieval-2'], j3: ['medieval-1'] }), null, null, null, null],
    });
    const s = parseSave(raw);
    expect(s.schemaVersion).toBe(6);
    const a = getActiveSlot(s)!;
    expect(a.name).toBe('たろう');
    expect(a.clearedStages.e4).toEqual(['medieval-1', 'medieval-2']);
    expect(a.bossDex['elite-student']).toMatchObject({ defeats: 1, bestRank: null, bestRemaining: 0 });
    expect(a.bossDex['local-lord']).toMatchObject({ defeats: 1, bestRank: null, bestRemaining: 0 });
    expect(a.bossDex['noble']).toBeUndefined();
    expect(a.stats.plays).toBe(0);
    expect(a.stats.subjectStats).toEqual({});
    expect(a.rewards).toMatchObject({ equippedSkin: 'default', equippedTitle: null, seenUnlocks: [] });
    expect(a.items).toEqual({});
    expect(a.equippedItem).toBeNull();
    expect(a.activeDebuff).toBeNull();
  });
  it('v4（旧コース ID）でも壊れず v6 になる', () => {
    const raw = JSON.stringify({
      schemaVersion: 4,
      activeSlot: 0,
      slots: [slotBase({ elem4: ['medieval-3'] }), null, null, null, null],
    });
    const s = parseSave(raw);
    expect(s.schemaVersion).toBe(6);
    expect(getActiveSlot(s)!.bossDex['noble']).toMatchObject({ defeats: 1, bestRank: null, bestRemaining: 0 });
  });
  it('v1（単一履歴形式）でも壊れず v6 になる', () => {
    const raw = JSON.stringify({ schemaVersion: 1, latest: play(), previous: null });
    const s = parseSave(raw);
    expect(s.schemaVersion).toBe(6);
    expect(s.slots).toHaveLength(5);
    expect(getActiveSlot(s)).toBeTruthy();
  });
  it('v2/v3 形式でも v6 になる', () => {
    for (const v of [2, 3]) {
      const raw = JSON.stringify({
        schemaVersion: v,
        activeSlot: 0,
        slots: [slotBase({ elem4: ['medieval-1'] }), null, null, null, null],
      });
      const s = parseSave(raw);
      expect(s.schemaVersion).toBe(6);
      expect(s.slots).toHaveLength(5);
    }
  });
  it('null / 壊れた JSON は空セーブ', () => {
    for (const raw of [null, '', '{oops']) {
      const s = parseSave(raw);
      expect(s.schemaVersion).toBe(6);
      expect(s.slots).toHaveLength(5);
    }
  });
});

describe('v6 の往復と部分フォールバック', () => {
  it('往復で内容が維持される', () => {
    let s = createSlot(emptySave(), 3, 'あいう');
    s = applyPlayStats(s, play(), { bossId: 'elite-student' });
    const back = parseSave(JSON.stringify(s));
    expect(back).toEqual(s);
  });
  const v6With = (patch: Record<string, unknown>) => {
    const base = JSON.parse(JSON.stringify(createSlot(emptySave(), 1, 'はなこ')));
    base.slots[1] = { ...base.slots[1], ...patch };
    return parseSave(JSON.stringify(base));
  };
  it('壊れた stats だけ既定値、他は維持', () => {
    const s = v6With({
      stats: 'broken',
      bossDex: { 'elite-student': { defeats: 3, bestRank: 'S', bestRemaining: 12 } },
      items: { potion: 2 },
    });
    const a = getActiveSlot(s)!;
    expect(a.name).toBe('はなこ');
    expect(a.stats.plays).toBe(0);
    expect(a.bossDex['elite-student']).toMatchObject({ defeats: 3, bestRank: 'S', bestRemaining: 12 });
    expect(a.items).toEqual({ potion: 2 });
  });
  it('壊れた bossDex・rewards・items・equippedItem・activeDebuff は個別に既定値', () => {
    const s = v6With({
      stats: { ...emptySlot().stats, plays: 7, wins: 3 },
      bossDex: 42,
      rewards: 'x',
      items: [1, 2],
      equippedItem: 123,
      activeDebuff: 'bad',
    });
    const a = getActiveSlot(s)!;
    expect(a.name).toBe('はなこ');
    expect(a.stats.plays).toBe(7);
    expect(a.stats.wins).toBe(3);
    expect(a.bossDex).toEqual({});
    expect(a.rewards).toMatchObject({ equippedSkin: 'default', equippedTitle: null, seenUnlocks: [] });
    expect(a.items).toEqual({});
    expect(a.equippedItem).toBeNull();
    expect(a.activeDebuff).toBeNull();
  });
  it('stats 内の不正な数値フィールドだけ 0 に戻る', () => {
    const s = v6With({ stats: { ...emptySlot().stats, plays: 'many', wins: 5, maxCombo: -3, totalAsked: NaN } });
    const st = getActiveSlot(s)!.stats;
    expect(st.plays).toBe(0);
    expect(st.wins).toBe(5);
    expect(st.maxCombo).toBe(0);
    expect(st.totalAsked).toBe(0);
  });
  it('不正な bestRank は null になりエントリは残る', () => {
    const s = v6With({ bossDex: { king: { defeats: 2, bestRank: 'Z', bestRemaining: 5 } } });
    const e = getActiveSlot(s)!.bossDex['king'];
    expect(e).toBeTruthy();
    expect(e.defeats).toBe(2);
    expect(e.bestRank).toBeNull();
  });
});

describe('5 枠独立', () => {
  it('枠ごとに stats / bossDex が独立し、往復後も維持', () => {
    let s = createSlot(emptySave(), 2, 'B'); // 作成した枠がアクティブになる
    expect(s.activeSlot).toBe(2);
    s = applyPlayStats(s, play({ remaining: 40 }), { bossId: 'elite-student' });
    expect(s.slots[2]!.stats.plays).toBe(1);
    expect(s.slots[0]!.stats.plays).toBe(0);
    expect(s.slots[0]!.bossDex).toEqual({});
    const back = parseSave(JSON.stringify(s));
    expect(back.slots[2]!.stats.plays).toBe(1);
    expect(back.slots[0]!.stats.plays).toBe(0);
    expect(back.slots[1]).toBeNull();
  });
});

describe('applyPlayStats（アクティブ枠）', () => {
  it('勝利で stats と bossDex が更新され、元の save は不変', () => {
    const s0 = createSlot(emptySave(), 3, 'A');
    const snap = JSON.stringify(s0);
    const s1 = applyPlayStats(s0, play(), { bossId: 'elite-student', revengeWins: 2 });
    expect(JSON.stringify(s0)).toBe(snap);
    const a = getActiveSlot(s1)!;
    expect(a.stats.plays).toBe(1);
    expect(a.stats.revengeWins).toBe(2);
    expect(a.bossDex['elite-student']).toMatchObject({ defeats: 1, bestRank: 'A', bestRemaining: 25 });
  });
  it('敗北では defeats が増えない', () => {
    const s0 = createSlot(emptySave(), 3, 'A');
    const s1 = applyPlayStats(s0, play({ cleared: false }), { bossId: 'elite-student' });
    const a = getActiveSlot(s1)!;
    expect(a.stats.plays).toBe(1);
    expect(a.stats.wins).toBe(0);
    expect(a.bossDex['elite-student']?.defeats ?? 0).toBe(0);
  });
});
