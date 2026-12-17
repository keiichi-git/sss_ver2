import { describe, expect, it } from 'vitest';
import {
  carryOverCrowd,
  createEndlessWave,
  endlessScaling,
  endlessStageFor,
  pushRecentIds,
  streakAtEnd,
} from '../../src/core/endless';
import { wisdomLevelFor, answerBossQuestion, answerGate, bossTimeLimitFor, roadGatesOf } from '../../src/core/game';
import { buildQuestionSet } from '../../src/core/questions';
import { buildRoadGimmicks } from '../../src/core/gimmicks';
import { mulberry32 } from '../../src/core/rng';
import { applyEndlessStreak, emptyStats } from '../../src/core/stats';
import { emptySave, getActiveSlot, recordEndlessStreak } from '../../src/core/save';
import { unlockedSkinIds } from '../../src/core/rewards';
import { ENDLESS_LAYOUT, MIX_GENRE } from '../../src/core/types';
import type { GameState } from '../../src/core/types';
import { QUESTION_BANK } from '../../src/data/allBanks';
import { makeGate, makeStage } from './helpers';

const stage = makeStage(200);
const qs8 = () =>
  Array.from({ length: 8 }, (_, i) => makeGate(i, i === 2 || i === 4 || i === 7 ? 'hard' : 'normal'));
const bestOf = (s: ReturnType<typeof emptySave>) => getActiveSlot(s).stats.endlessBestStreak;

describe('carryOverCrowd', () => {
  it.each([
    [0, 10],
    [9, 10],
    [10, 11],
    [50, 15],
    [200, 30],
    [201, 30],
    [500, 30],
  ])('remaining %i -> %i', (r, e) => expect(carryOverCrowd(r)).toBe(e));
});

describe('endlessScaling', () => {
  it('waves 1-5 are baseline', () => {
    for (let w = 1; w <= 5; w++)
      expect(endlessScaling(w)).toEqual({ hpMult: 1, bossTimeLimit: 5.0, ultimateTimeLimit: 4.5, gimmickBonus: 0 });
  });
  it('wave 6 onwards ramps', () => {
    const s = endlessScaling(6);
    expect(s.hpMult).toBeCloseTo(1.08);
    expect(s.bossTimeLimit).toBeCloseTo(4.9);
    expect(s.ultimateTimeLimit).toBeCloseTo(4.4);
    expect(s.gimmickBonus).toBe(1);
    expect(endlessScaling(10).gimmickBonus).toBe(3);
  });
  it('clamps at limits', () => {
    expect(endlessScaling(13).hpMult).toBeCloseTo(1.6);
    for (const w of [15, 20, 100]) {
      const s = endlessScaling(w);
      expect(s.hpMult).toBeCloseTo(1.6);
      expect(s.bossTimeLimit).toBeCloseTo(4.0);
      expect(s.ultimateTimeLimit).toBeCloseTo(3.6);
    }
    expect(endlessScaling(100).gimmickBonus).toBe(6);
    expect(endlessScaling(16).gimmickBonus).toBe(6);
  });
  it('hpMult and time are monotonic', () => {
    for (let w = 2; w < 40; w++) {
      expect(endlessScaling(w).hpMult).toBeGreaterThanOrEqual(endlessScaling(w - 1).hpMult);
      expect(endlessScaling(w).bossTimeLimit).toBeLessThanOrEqual(endlessScaling(w - 1).bossTimeLimit);
    }
  });
});

describe('endlessStageFor / pushRecentIds', () => {
  it('loops through stages', () => {
    const stages = [makeStage(1, 'a'), makeStage(1, 'b'), makeStage(1, 'c')];
    expect([1, 2, 3, 4, 5, 6].map((w) => endlessStageFor(stages, w).id)).toEqual(['a', 'b', 'c', 'a', 'b', 'c']);
  });
  it('keeps only the last 30 ids', () => {
    let recent: string[] = [];
    for (let k = 0; k < 3; k++) recent = pushRecentIds(recent, qs8().map((q, i) => ({ ...q, id: `w${k}-${i}` })));
    expect(recent.length).toBe(24);
    recent = pushRecentIds(recent, qs8().map((q, i) => ({ ...q, id: `w3-${i}` })));
    expect(recent.length).toBe(30);
    expect(recent[recent.length - 1]).toBe('w3-7');
    expect(recent).not.toContain('w0-0');
    expect(recent).toContain('w0-2');
  });
});

describe('createEndlessWave', () => {
  it('first wave: fresh state with endless layout', () => {
    const s = createEndlessWave('e4', qs8(), stage, 1, MIX_GENRE, null, []);
    expect(s.questions.length).toBe(8);
    expect(roadGatesOf(s)).toBe(5);
    expect(s.phase).toBe('running');
    expect(s.endless?.wave).toBe(1);
    expect(s.bossMaxHp).toBe(200);
  });
  it('scales boss HP by hpMult', () => {
    const s = createEndlessWave('e4', qs8(), stage, 13, MIX_GENRE, null, []);
    expect(s.bossMaxHp).toBe(Math.round(200 * 1.6));
    expect(s.bossHp).toBe(s.bossMaxHp);
  });
  it('carries over crowd, combo, wisdom, shield', () => {
    const prev = {
      ...createEndlessWave('e4', qs8(), stage, 1, MIX_GENRE, null, []),
      crowd: 250,
      combo: 7,
      maxCombo: 9,
      correctCount: 8,
      wisdomLevel: wisdomLevelFor(8),
      shieldActive: true,
    } as GameState;
    const s = createEndlessWave('e4', qs8(), stage, 2, MIX_GENRE, prev, []);
    expect(s.crowd).toBe(carryOverCrowd(250));
    expect(s.crowd).toBe(30);
    expect(s.combo).toBe(7);
    expect(s.maxCombo).toBe(9);
    expect(s.correctCount).toBe(8);
    expect(s.wisdomLevel).toBe(prev.wisdomLevel);
    expect(s.shieldActive).toBe(true);
    expect(s.phase).toBe('running');
    expect(s.gateIndex).toBe(0);
    expect(s.endless?.wave).toBe(2);
  });
  it('small crowd carries as 10', () => {
    const prev = { ...createEndlessWave('e4', qs8(), stage, 1, MIX_GENRE, null, []), crowd: 3 } as GameState;
    expect(createEndlessWave('e4', qs8(), stage, 2, MIX_GENRE, prev, []).crowd).toBe(10);
  });
});

describe('gameplay on endless layout', () => {
  it('switches to bossBattle after 5 road gates and uses endless timers', () => {
    let s = createEndlessWave('e4', qs8(), stage, 7, MIX_GENRE, null, []);
    for (let i = 0; i < 5; i++) {
      expect(s.phase).toBe('running');
      s = answerGate(s, 'left').state;
    }
    expect(s.phase).toBe('bossBattle');
    expect(s.gateIndex).toBe(5);
    expect(bossTimeLimitFor(s)).toBeCloseTo(endlessScaling(7).bossTimeLimit);
    const r = answerBossQuestion(s, 'left', 3);
    expect(r.isCorrect).toBe(true);
  });
  it('wave 1 time limit is 5.0 (or 4.5 on ultimate)', () => {
    let s = createEndlessWave('e4', qs8(), stage, 1, MIX_GENRE, null, []);
    for (let i = 0; i < 5; i++) s = answerGate(s, 'left').state;
    expect([5.0, 4.5]).toContain(bossTimeLimitFor(s));
  });
});

describe('question set / gimmicks for ENDLESS_LAYOUT', () => {
  it('builds 8 questions with hard at 2,4,7', () => {
    for (const seed of [1, 2, 3]) {
      const set = buildQuestionSet('e4', MIX_GENRE, QUESTION_BANK, mulberry32(seed), false, [], true, {
        layout: ENDLESS_LAYOUT,
      });
      expect(set.length).toBe(8);
      set.forEach((q, i) => expect(q.difficulty === 'hard').toBe([2, 4, 7].includes(i)));
    }
  });
  it('avoids recent ids when alternatives exist', () => {
    const first = buildQuestionSet('e4', MIX_GENRE, QUESTION_BANK, mulberry32(5), false, [], true, {
      layout: ENDLESS_LAYOUT,
    });
    const avoid = first.map((q) => q.id);
    const second = buildQuestionSet('e4', MIX_GENRE, QUESTION_BANK, mulberry32(5), false, [], true, {
      layout: ENDLESS_LAYOUT,
      avoidIds: avoid,
    });
    expect(second.length).toBe(8);
    // 自動生成問題（gen-*）は ID が枠番号ベースで重複しうるため、固定バンク問題のみ検証
    expect(second.filter((q) => !q.id.startsWith('gen-') && avoid.includes(q.id))).toEqual([]);
  });
  it('gimmicks only after gates 1 and 3', () => {
    for (const seed of [1, 2, 3, 4]) {
      const g = buildRoadGimmicks(1, mulberry32(seed), ENDLESS_LAYOUT, 3);
      expect(g.length).toBeGreaterThan(0);
      for (const x of g) expect([1, 3]).toContain(x.afterGateIndex);
    }
  });
});

describe('streak recording', () => {
  it('streakAtEnd: loss/retreat = wave-1, triumph = wave', () => {
    expect(streakAtEnd(1, false)).toBe(0);
    expect(streakAtEnd(4, false)).toBe(3);
    expect(streakAtEnd(4, true)).toBe(4);
  });
  it('applyEndlessStreak is max-only', () => {
    const st = emptyStats();
    expect(st.endlessBestStreak).toBe(0);
    const a = applyEndlessStreak(st, 4);
    expect(a.endlessBestStreak).toBe(4);
    expect(applyEndlessStreak(a, 2).endlessBestStreak).toBe(4);
    expect(applyEndlessStreak(a, 6).endlessBestStreak).toBe(6);
  });
  it('loss, retreat and triumph are recorded without ever decreasing', () => {
    let save = emptySave();
    save = recordEndlessStreak(save, streakAtEnd(4, false)); // defeat at wave 4
    expect(bestOf(save)).toBe(3);
    save = recordEndlessStreak(save, streakAtEnd(3, false)); // retreat at wave 3 -> 2
    expect(bestOf(save)).toBe(3);
    save = recordEndlessStreak(save, streakAtEnd(6, true)); // triumph
    expect(bestOf(save)).toBe(6);
    save = recordEndlessStreak(save, streakAtEnd(1, false)); // 0
    expect(bestOf(save)).toBe(6);
  });
});

describe('5-streak reward', () => {
  it('unlocks medieval-general at 5, not at 4', () => {
    const s4 = recordEndlessStreak(emptySave(), 4);
    expect(unlockedSkinIds(getActiveSlot(s4))).not.toContain('medieval-general');
    const s5 = recordEndlessStreak(s4, streakAtEnd(5, true));
    expect(unlockedSkinIds(getActiveSlot(s5))).toContain('medieval-general');
    const s5b = recordEndlessStreak(s5, 1);
    expect(unlockedSkinIds(getActiveSlot(s5b))).toContain('medieval-general');
  });
});
