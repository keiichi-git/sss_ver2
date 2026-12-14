// 弱点突きボーナスゲート（SPEC §2.2 / §3.2 弱点）のテスト。
import { describe, expect, it } from 'vitest';
import {
  CROWD_CAP,
  FEVER_BONUS_WEAK,
  answerBossQuestion,
  answerGate,
  bonusMultiplier,
  createGame,
  gateRewardLabel,
} from '../../src/core/game';
import { buildQuestionSet } from '../../src/core/questions';
import { mulberry32 } from '../../src/core/rng';
import { GATE_COUNT, MIX_GENRE, ROAD_GATE_COUNT } from '../../src/core/types';
import type { CourseId, GameState, GateQuestion, Side } from '../../src/core/types';
import { QUESTION_BANK } from '../../src/data/index';
import { ALL_STAGES } from '../../src/data/worlds';
import { makeGate, makeStage, standardGates } from './helpers';

const SPECIFIC = '漢字';
const other = (s: Side): Side => (s === 'left' ? 'right' : 'left');

/** index 3（⚡ボーナスゲート）の直前状態を直接組み立てる */
function atBonus(weakness: string, crowd: number, idx = 3): GameState {
  return {
    ...createGame('elem4', standardGates(), makeStage(), weakness),
    gateIndex: idx,
    crowd,
  };
}

describe('bonusMultiplier', () => {
  it('特定弱点=2、ぜんぶ弱点=1.5', () => {
    expect(bonusMultiplier(SPECIFIC)).toBe(2);
    expect(bonusMultiplier('算数')).toBe(2);
    expect(bonusMultiplier(MIX_GENRE)).toBe(1.5);
  });
});

describe('特定弱点のボーナスゲート', () => {
  it.each([3, 6])('index %i 正解で ×2', (idx) => {
    const r = answerGate(atBonus(SPECIFIC, 40, idx), 'left');
    expect(r.state.crowd).toBe(80);
    expect(r.multiplier).toBe(2);
    expect(r.multiplied).toBe(true);
    expect(r.bonusLabel).toBe('×2!!');
  });

  it('正解 ×2 は上限500でクランプ', () => {
    expect(answerGate(atBonus(SPECIFIC, 300), 'left').state.crowd).toBe(CROWD_CAP);
    expect(answerGate(atBonus(SPECIFIC, 250), 'left').state.crowd).toBe(500);
    expect(answerGate(atBonus(SPECIFIC, 500), 'left').state.crowd).toBe(500);
  });

  it('不正解で floor(/2)・combo=0', () => {
    const s = { ...atBonus(SPECIFIC, 41), combo: 3 };
    const r = answerGate(s, 'right');
    expect(r.state.crowd).toBe(20);
    expect(r.state.combo).toBe(0);
    expect(r.multiplier).toBe(2);
    expect(r.multiplied).toBeFalsy();
    expect(r.bonusLabel).toBe('÷2...');
  });

  it('人数2で不正解 → 1、人数1で不正解 → gameover', () => {
    const a = answerGate(atBonus(SPECIFIC, 2), 'right').state;
    expect(a.crowd).toBe(1);
    expect(a.phase).not.toBe('gameover');
    const b = answerGate(atBonus(SPECIFIC, 1), 'right').state;
    expect(b.crowd).toBe(0);
    expect(b.phase).toBe('gameover');
  });
});

describe('ぜんぶ弱点のボーナスゲート', () => {
  it('正解 round(×1.5)', () => {
    const r = answerGate(atBonus(MIX_GENRE, 40), 'left');
    expect(r.state.crowd).toBe(60);
    expect(r.multiplier).toBe(1.5);
    expect(r.multiplied).toBe(true);
    expect(r.bonusLabel).toBe('×1.5!!');
    expect(answerGate(atBonus(MIX_GENRE, 11), 'left').state.crowd).toBe(17); // 16.5 -> 17
    expect(answerGate(atBonus(MIX_GENRE, 13), 'left').state.crowd).toBe(20); // 19.5 -> 20
  });

  it('正解は上限500', () => {
    expect(answerGate(atBonus(MIX_GENRE, 400), 'left').state.crowd).toBe(500);
  });

  it('不正解 floor(/1.5)', () => {
    const r = answerGate(atBonus(MIX_GENRE, 40), 'right');
    expect(r.state.crowd).toBe(26);
    expect(r.multiplier).toBe(1.5);
    expect(r.bonusLabel).toBe('÷1.5...');
    expect(answerGate(atBonus(MIX_GENRE, 10), 'right').state.crowd).toBe(6);
  });

  it('人数2 → 1、人数1 → gameover', () => {
    expect(answerGate(atBonus(MIX_GENRE, 2), 'right').state.crowd).toBe(1);
    const b = answerGate(atBonus(MIX_GENRE, 1), 'right').state;
    expect(b.crowd).toBe(0);
    expect(b.phase).toBe('gameover');
  });
});

describe('通常ゲートは弱点に関係なく従来どおり', () => {
  it.each([SPECIFIC, MIX_GENRE])('weakness=%s', (w) => {
    const ok = answerGate(atBonus(w, 40, 0), 'left');
    expect(ok.state.crowd).toBe(40 + 15 + 2); // combo=1 → +17
    expect(ok.multiplier ?? null).toBeNull();
    expect(ok.bonusLabel ?? null).toBeNull();
    const ng = answerGate(atBonus(w, 40, 4), 'right');
    expect(ng.state.crowd).toBe(32);
    expect(ng.multiplier ?? null).toBeNull();
    expect(ng.bonusLabel ?? null).toBeNull();
  });
});

describe('gateRewardLabel', () => {
  const q = makeGate(3, 'hard');
  it('特定弱点', () => {
    expect(gateRewardLabel(q, 3, SPECIFIC)).toBe('⚡弱点 ×2 / ÷2！');
    expect(gateRewardLabel(q, 6, SPECIFIC)).toBe('⚡弱点 ×2 / ÷2！');
  });
  it('ぜんぶ弱点（引数省略＝既定もミックス）', () => {
    expect(gateRewardLabel(q, 3, MIX_GENRE)).toBe('⚡弱点 ×1.5 / ÷1.5！');
    expect(gateRewardLabel(q, 3)).toBe('⚡弱点 ×1.5 / ÷1.5！');
  });
  it('通常ゲートは +15〜 で正誤情報なし', () => {
    const n = makeGate(0, 'normal');
    for (const w of [SPECIFIC, MIX_GENRE]) {
      const label = gateRewardLabel(n, 0, w);
      expect(label).toContain('+15');
      expect(label).not.toContain('⚡');
    }
  });
});

describe('buildQuestionSet の弱点割り当て', () => {
  const cases: [CourseId, string][] = [
    ['elem4', '算数'],
    ['elem4', '理科'],
    ['elem4', '漢字'],
    ['elem4', '社会'],
    ['jr3', '英語'],
    ['jr3', '数学'],
    ['jr3', '理科'],
    ['jr3', '社会'],
  ];

  it.each(cases)('%s / %s: index 3,6 は必ずその教科', (course, subj) => {
    const sets: GateQuestion[][] = [];
    for (let seed = 1; seed <= 30; seed++) {
      const qs = buildQuestionSet(course, subj, QUESTION_BANK, mulberry32(seed));
      sets.push(qs);
      expect(qs).toHaveLength(GATE_COUNT);
      expect(qs[3].subject).toBe(subj);
      expect(qs[6].subject).toBe(subj);
      expect(new Set(qs.map((q) => q.id)).size).toBe(GATE_COUNT);
    }
    // 他の index は複数教科が混ざる（弱点教科だけで埋まらない）
    const others = new Set<string>();
    for (const qs of sets)
      for (const i of [0, 1, 2, 4, 5, 7, 8, 9]) others.add(qs[i].subject);
    expect(others.size).toBeGreaterThanOrEqual(3);
    for (const qs of sets) {
      const non = [0, 1, 2, 4, 5, 7, 8, 9].filter((i) => qs[i].subject !== subj);
      expect(non.length).toBeGreaterThan(0);
    }
  });

  it('hard 優先：弱点教科に hard があるなら index 3,6 は hard（静的教科）', () => {
    const hasHard = (c: CourseId, s: string) =>
      (QUESTION_BANK[c][s] ?? []).some((q) => q.difficulty === 'hard');
    for (const [course, subj] of cases) {
      if (!hasHard(course, subj)) continue; // 自動生成教科等は対象外
      for (let seed = 1; seed <= 15; seed++) {
        const qs = buildQuestionSet(course, subj, QUESTION_BANK, mulberry32(seed));
        expect(qs[3].difficulty).toBe('hard');
        expect(qs[6].difficulty).toBe('hard');
      }
    }
  });

  it.each(['elem4', 'jr3'] as CourseId[])('%s ミックス：全教科が出る・重複なし', (course) => {
    const expected = Object.keys(QUESTION_BANK[course]);
    const seen = new Set<string>();
    for (let seed = 1; seed <= 30; seed++) {
      const qs = buildQuestionSet(course, MIX_GENRE, QUESTION_BANK, mulberry32(seed));
      expect(qs).toHaveLength(GATE_COUNT);
      expect(new Set(qs.map((q) => q.id)).size).toBe(GATE_COUNT);
      for (const q of qs) seen.add(q.subject);
    }
    for (const s of expected) expect(seen.has(s)).toBe(true);
  });
});

describe('バランス：全ステージ × 両コース × 弱点種別', () => {
  const weaknesses: Record<CourseId, string[]> = {
    elem4: [MIX_GENRE, '算数'],
    jr3: [MIX_GENRE, '英語'],
  };
  for (const course of ['elem4', 'jr3'] as CourseId[]) {
    for (const w of weaknesses[course]) {
      ALL_STAGES.forEach((stage) => {
        it(`${course} ${stage.id} weakness=${w}: 道中全問正解でボス戦到達・人数が倍率どおり増加`, () => {
          const qs = buildQuestionSet(course, w, QUESTION_BANK, mulberry32(7));
          let st = createGame(course, qs, stage, w);
          let crowdBefore = st.crowd;
          for (let i = 0; i < ROAD_GATE_COUNT; i++) {
            const side = qs[i].correctSide;
            const r = answerGate(st, side);
            if (i === 3 || i === 6) {
              const m = w === MIX_GENRE ? 1.5 : 2;
              // 3連続目以降の正解はフィーバーボーナス（⚡ +10）が倍率適用後に加算される
              expect(r.state.crowd).toBe(
                Math.min(CROWD_CAP, Math.round(crowdBefore * m) + FEVER_BONUS_WEAK),
              );
              expect(r.multiplier).toBe(m);
              expect(r.state.crowd).toBeGreaterThan(crowdBefore);
            } else {
              expect(r.state.crowd).toBeGreaterThan(crowdBefore);
            }
            st = r.state;
            crowdBefore = st.crowd;
          }
          expect(st.phase).toBe('bossBattle');
          // ボス戦序盤2問正解で撃破できる（SPEC §2.3 バランス目標）
          let b = answerBossQuestion(st, qs[7].correctSide).state;
          if (b.phase === 'bossBattle') b = answerBossQuestion(b, qs[8].correctSide).state;
          expect(b.phase).toBe('cleared');
        });
      });
    }
  }

  it('ぜんぶ弱点は特定弱点より倍率が低い（同条件で人数が少ない）', () => {
    const run = (w: string) => {
      const qs = standardGates();
      let st = createGame('elem4', qs, ALL_STAGES[0], w);
      for (let i = 0; i < ROAD_GATE_COUNT; i++) st = answerGate(st, 'left').state;
      return st.crowd;
    };
    expect(run(MIX_GENRE)).toBeLessThan(run(SPECIFIC));
  });

  it('間違い側選択は other() で不正解になる（テスト自体の健全性）', () => {
    expect(other('left')).toBe('right');
  });
});
