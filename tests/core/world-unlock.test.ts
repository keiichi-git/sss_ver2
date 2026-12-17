// ワールド解放・古代ステージ順次解放（step03.4 §2.2）
import { describe, expect, it } from 'vitest';
import { ALL_STAGES, WORLDS } from '../../src/data/worlds';
import { isStageUnlocked, isWorldUnlocked } from '../../src/core/progression';
import { emptySlot } from '../../src/core/save';
import type { CourseId } from '../../src/core/types';

const [MEDIEVAL, ANCIENT] = WORLDS;

function slotWith(cleared: Partial<Record<CourseId, string[]>> = {}, defeated: string[] = []) {
  const s = emptySlot();
  for (const [c, ids] of Object.entries(cleared)) s.clearedStages[c as CourseId] = ids as string[];
  for (const id of defeated) s.bossDex[id] = { defeats: 1, bestRank: 'B', bestRemaining: 10 };
  return s;
}

describe('isWorldUnlocked', () => {
  it('中世は常に解放', () => {
    expect(isWorldUnlocked(emptySlot(), MEDIEVAL, ALL_STAGES)).toBe(true);
  });
  it('新規データでは古代は未解放', () => {
    expect(isWorldUnlocked(emptySlot(), ANCIENT, ALL_STAGES)).toBe(false);
  });
  it('medieval-1〜4 クリアだけでは未解放', () => {
    const s = slotWith({ e4: ['medieval-1', 'medieval-2', 'medieval-3', 'medieval-4'] });
    expect(isWorldUnlocked(s, ANCIENT, ALL_STAGES)).toBe(false);
  });
  it('medieval-5 を（どのコースでも）クリアで解放', () => {
    expect(isWorldUnlocked(slotWith({ e4: ['medieval-5'] }), ANCIENT, ALL_STAGES)).toBe(true);
    expect(isWorldUnlocked(slotWith({ j3: ['medieval-5'] }), ANCIENT, ALL_STAGES)).toBe(true);
  });
  it('学年が別でも、図鑑で国王撃破済みなら解放', () => {
    expect(isWorldUnlocked(slotWith({}, ['king']), ANCIENT, ALL_STAGES)).toBe(true);
  });
  it('他ボスの撃破だけでは解放されない', () => {
    expect(isWorldUnlocked(slotWith({}, ['prince', 'noble']), ANCIENT, ALL_STAGES)).toBe(false);
  });
});

describe('古代ステージの順次解放', () => {
  it('Stage 1 は常に解放、2 以降は前ステージクリアで解放', () => {
    const s0 = emptySlot();
    expect(isStageUnlocked(s0, ANCIENT, 1)).toBe(true);
    for (let i = 2; i <= 5; i++) expect(isStageUnlocked(s0, ANCIENT, i)).toBe(false);
    for (let n = 1; n <= 4; n++) {
      const ids = Array.from({ length: n }, (_, k) => `ancient-${k + 1}`);
      const s = slotWith({ e4: ids });
      for (let i = 1; i <= 5; i++) expect(isStageUnlocked(s, ANCIENT, i), `cleared ${n}, stage ${i}`).toBe(i <= n + 1);
    }
  });
  it('学年横断・図鑑撃破でも順次解放される', () => {
    const s = slotWith({ j3: ['ancient-1'] }, ['ancient-charioteer']);
    expect(isStageUnlocked(s, ANCIENT, 3)).toBe(true);
    expect(isStageUnlocked(s, ANCIENT, 4)).toBe(false);
  });
  it('中世のクリアは古代の順次解放に影響しない', () => {
    const s = slotWith({ e4: ['medieval-1', 'medieval-2', 'medieval-5'] });
    expect(isStageUnlocked(s, ANCIENT, 2)).toBe(false);
  });
});
