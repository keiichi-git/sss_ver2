// ステップ 3.1：ステージ順次解放・ボス図鑑・NEW 判定（SPEC のみを根拠）
import { describe, expect, it } from 'vitest';
import {
  allClearedStageIds,
  bestSubjects,
  hasNewRecords,
  isBossLoreUnlocked,
  isStageUnlocked,
  markBossesSeen,
  markLoreSeen,
  nextChallengeStage,
  unseenBossIds,
  unseenLoreBossIds,
} from '../../src/core/progression';
import { emptySlot } from '../../src/core/save';
import { MEDIEVAL } from '../../src/data/worlds/medieval';
import type { BossDexEntry, SaveSlot } from '../../src/core/types';

const stages = MEDIEVAL.stages;
const dex = (o: Partial<BossDexEntry> = {}): BossDexEntry => ({ defeats: 1, bestRank: 'B', bestRemaining: 10, ...o });
const withCleared = (course: 'e4' | 'j1', ids: string[]): SaveSlot => {
  const s = emptySlot();
  return { ...s, clearedStages: { ...s.clearedStages, [course]: ids } };
};
const withDex = (d: Record<string, BossDexEntry>): SaveSlot => ({ ...emptySlot(), bossDex: d });

describe('isStageUnlocked / 順次解放', () => {
  it('初期状態は Stage 1 のみ解放', () => {
    const s = emptySlot();
    expect(isStageUnlocked(s, MEDIEVAL, 1)).toBe(true);
    for (const i of [2, 3, 4, 5]) expect(isStageUnlocked(s, MEDIEVAL, i)).toBe(false);
  });

  it('前ステージクリアで順次解放', () => {
    const ids: string[] = [];
    for (let i = 1; i <= 4; i++) {
      ids.push(`medieval-${i}`);
      const s = withCleared('e4', ids);
      expect(isStageUnlocked(s, MEDIEVAL, i + 1)).toBe(true);
      if (i + 2 <= 5) expect(isStageUnlocked(s, MEDIEVAL, i + 2)).toBe(false);
    }
  });

  it('飛ばし解放はしない（Stage 3 だけクリアでも Stage 2 は未解放）', () => {
    const s = withCleared('e4', ['medieval-3']);
    expect(isStageUnlocked(s, MEDIEVAL, 2)).toBe(false);
    expect(isStageUnlocked(s, MEDIEVAL, 4)).toBe(true);
  });

  it('別の学年でクリアしても解放が維持される', () => {
    const s = withCleared('j1', ['medieval-1', 'medieval-2']);
    expect(isStageUnlocked(s, MEDIEVAL, 3)).toBe(true);
    expect(isStageUnlocked(s, MEDIEVAL, 4)).toBe(false);
    const both = { ...s, clearedStages: { ...s.clearedStages, e4: ['medieval-3'] } };
    expect(isStageUnlocked(both, MEDIEVAL, 4)).toBe(true);
  });

  it('bossDex の撃破のみでも解放される', () => {
    const s = withDex({ 'elite-student': dex() });
    expect(isStageUnlocked(s, MEDIEVAL, 2)).toBe(true);
    expect(isStageUnlocked(s, MEDIEVAL, 3)).toBe(false);
  });

  it('defeats 0 の bossDex は解放に寄与しない', () => {
    const s = withDex({ 'elite-student': dex({ defeats: 0, bestRank: null }) });
    expect(isStageUnlocked(s, MEDIEVAL, 2)).toBe(false);
  });
});

describe('allClearedStageIds', () => {
  it('全学年の和集合＋bossDex 撃破ステージ', () => {
    const base = withCleared('e4', ['medieval-1']);
    const s: SaveSlot = {
      ...base,
      clearedStages: { ...base.clearedStages, j1: ['medieval-2'] },
      bossDex: { noble: dex() },
    };
    expect([...allClearedStageIds(s, stages)].sort()).toEqual(['medieval-1', 'medieval-2', 'medieval-3']);
  });

  it('初期状態は空', () => {
    expect(allClearedStageIds(emptySlot(), stages).size).toBe(0);
  });
});

describe('nextChallengeStage', () => {
  it('初期は Stage 1', () => {
    expect(nextChallengeStage(emptySlot(), MEDIEVAL).id).toBe('medieval-1');
  });
  it('解放済みの最新の未クリア', () => {
    expect(nextChallengeStage(withCleared('e4', ['medieval-1', 'medieval-2']), MEDIEVAL).id).toBe('medieval-3');
  });
  it('全クリアなら Stage 5', () => {
    const all = stages.map((s) => s.id);
    expect(nextChallengeStage(withCleared('j1', all), MEDIEVAL).id).toBe('medieval-5');
  });
});

describe('isBossLoreUnlocked', () => {
  it('撃破 2 回 B ランクは未解放', () => {
    expect(isBossLoreUnlocked(dex({ defeats: 2, bestRank: 'B' }))).toBe(false);
  });
  it('撃破 3 回 B ランクは解放', () => {
    expect(isBossLoreUnlocked(dex({ defeats: 3, bestRank: 'B' }))).toBe(true);
  });
  it('撃破 1 回 S ランクは解放', () => {
    expect(isBossLoreUnlocked(dex({ defeats: 1, bestRank: 'S' }))).toBe(true);
  });
  it('undefined / null は未解放', () => {
    expect(isBossLoreUnlocked(undefined)).toBe(false);
    expect(isBossLoreUnlocked(null)).toBe(false);
  });
});

describe('NEW 判定', () => {
  it('初期状態は NEW なし', () => {
    const s = emptySlot();
    expect(unseenBossIds(s)).toEqual([]);
    expect(unseenLoreBossIds(s)).toEqual([]);
    expect(hasNewRecords(s)).toBe(false);
  });

  it('撃破済みで未確認なら NEW', () => {
    const s = withDex({ 'local-lord': dex() });
    expect(unseenBossIds(s)).toEqual(['local-lord']);
    expect(hasNewRecords(s)).toBe(true);
  });

  it('defeats 0 は NEW にならない', () => {
    expect(unseenBossIds(withDex({ king: dex({ defeats: 0, bestRank: null }) }))).toEqual([]);
  });

  it('裏話解放かつ未確認なら NEW、確認済みなら対象外', () => {
    const s = withDex({ noble: dex({ defeats: 3 }), prince: dex({ defeats: 2 }), king: dex({ bestRank: 'S', seenLore: true }) });
    expect(unseenLoreBossIds(s)).toEqual(['noble']);
  });

  it('markBossesSeen は seenUnlocks に boss:<id> を追加し NEW が消える（非破壊・冪等）', () => {
    const s = withDex({ 'elite-student': dex(), king: dex() });
    const before = JSON.stringify(s);
    const m = markBossesSeen(s);
    expect(JSON.stringify(s)).toBe(before);
    expect(m).not.toBe(s);
    expect(m.rewards.seenUnlocks).toContain('boss:elite-student');
    expect(m.rewards.seenUnlocks).toContain('boss:king');
    expect(unseenBossIds(m)).toEqual([]);
    const m2 = markBossesSeen(m);
    expect(m2.rewards.seenUnlocks.filter((x) => x === 'boss:king')).toHaveLength(1);
    expect(m2.rewards.seenUnlocks.length).toBe(m.rewards.seenUnlocks.length);
  });

  it('既存の seenUnlocks は保持される', () => {
    const s = { ...withDex({ king: dex() }) };
    s.rewards = { ...s.rewards, seenUnlocks: ['skin:x'] };
    expect(markBossesSeen(s).rewards.seenUnlocks).toContain('skin:x');
  });

  it('markLoreSeen は対象ボスの seenLore を立てる（非破壊・冪等）', () => {
    const s = withDex({ noble: dex({ defeats: 3 }), king: dex({ bestRank: 'S' }) });
    const before = JSON.stringify(s);
    const m = markLoreSeen(s, 'noble');
    expect(JSON.stringify(s)).toBe(before);
    expect(m.bossDex.noble.seenLore).toBe(true);
    expect(m.bossDex.king.seenLore).not.toBe(true);
    expect(unseenLoreBossIds(m)).toEqual(['king']);
    expect(markLoreSeen(m, 'noble').bossDex.noble.seenLore).toBe(true);
  });

  it('hasNewRecords は両方確認済みで false', () => {
    let s = withDex({ noble: dex({ defeats: 3 }) });
    expect(hasNewRecords(s)).toBe(true);
    s = markLoreSeen(markBossesSeen(s), 'noble');
    expect(hasNewRecords(s)).toBe(false);
  });

  it('裏話だけ未確認でも hasNewRecords は true', () => {
    const s = markBossesSeen(withDex({ noble: dex({ defeats: 3 }) }));
    expect(unseenBossIds(s)).toEqual([]);
    expect(hasNewRecords(s)).toBe(true);
  });
});

describe('bestSubjects', () => {
  const stats = (subjectStats: Record<string, { asked: number; correct: number }>) => ({ ...emptySlot().stats, subjectStats });

  it('出題 5 問未満は除外し、正答率上位 2 分野', () => {
    const r = bestSubjects(stats({ 算数: { asked: 10, correct: 9 }, 国語: { asked: 10, correct: 5 }, 理科: { asked: 4, correct: 4 }, 社会: { asked: 5, correct: 4 } }));
    expect(r).toEqual(['算数', '社会']);
  });
  it('該当なしは空', () => {
    expect(bestSubjects(stats({ 算数: { asked: 4, correct: 4 } }))).toEqual([]);
    expect(bestSubjects(emptySlot().stats)).toEqual([]);
  });
  it('minAsked / limit を指定できる', () => {
    const s = stats({ a: { asked: 2, correct: 2 }, b: { asked: 3, correct: 1 }, c: { asked: 3, correct: 2 } });
    expect(bestSubjects(s, 2, 1)).toEqual(['a']);
    expect(bestSubjects(s, 3, 5)).toEqual(['c', 'b']);
  });
});

describe('中世ボスの秘密の裏話データ', () => {
  it('5 体すべて secretLore が非空', () => {
    expect(stages.map((s) => s.boss.id)).toEqual(['elite-student', 'local-lord', 'noble', 'prince', 'king']);
    for (const s of stages) {
      expect(typeof s.boss.secretLore).toBe('string');
      expect(s.boss.secretLore.trim().length).toBeGreaterThan(0);
    }
  });
});
