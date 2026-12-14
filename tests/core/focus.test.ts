import { describe, expect, it } from 'vitest';
import { buildQuestionSet } from '../../src/core/questions';
import { mulberry32 } from '../../src/core/rng';
import { GATE_COUNT, MIX_GENRE } from '../../src/core/types';
import type { CourseId } from '../../src/core/types';
import { COURSES } from '../../src/data/courses';
import { QUESTION_BANK } from '../../src/data/index';

const FUN = ['ネットミーム', '雑学'];
const seeds = Array.from({ length: 30 }, (_, i) => i + 1);
const isHard = (i: number) => i === 3 || i === 6 || i === 9;

describe('集中モード OFF', () => {
  for (const course of ['elem4', 'jr3'] as CourseId[]) {
    const subjects = COURSES[course].subjects.map((s) => s.id);
    it(`${course}: ミックスにはお遊び分野が混ざらない`, () => {
      for (const s of seeds) {
        const set = buildQuestionSet(course, MIX_GENRE, QUESTION_BANK, mulberry32(s), false);
        expect(set).toHaveLength(GATE_COUNT);
        for (const g of set) {
          expect(FUN).not.toContain(g.subject);
          expect(subjects).toContain(g.subject);
        }
      }
    });
    for (const fun of FUN) {
      it(`${course}: ${fun} 選択で index 3,6 のみがその分野、他は通常教科`, () => {
        for (const s of seeds) {
          const set = buildQuestionSet(course, fun, QUESTION_BANK, mulberry32(s), false);
          set.forEach((g, i) => {
            if (i === 3 || i === 6) expect(g.subject).toBe(fun);
            else expect(subjects).toContain(g.subject);
          });
        }
      });
    }
  }
});

describe('集中モード ON', () => {
  const cases: [CourseId, string][] = [
    ['elem4', '漢字'],
    ['elem4', '算数'],
    ['jr3', '英語'],
    ['jr3', '数学'],
    ['elem4', 'ネットミーム'],
    ['jr3', '雑学'],
  ];
  for (const [course, genre] of cases) {
    it(`${course}/${genre}: 10問すべてその分野・難度配置は従来どおり・ID重複なし`, () => {
      for (const s of seeds) {
        const set = buildQuestionSet(course, genre, QUESTION_BANK, mulberry32(s), true);
        expect(set).toHaveLength(GATE_COUNT);
        set.forEach((g, i) => {
          expect(g.subject).toBe(genre);
          expect(g.difficulty).toBe(isHard(i) ? 'hard' : 'normal');
        });
        if (FUN.includes(genre)) expect(new Set(set.map((g) => g.id)).size).toBe(GATE_COUNT);
      }
    });
  }
  for (const course of ['elem4', 'jr3'] as CourseId[]) {
    it(`${course}: ミックスは全教科ミックスのままでお遊びは混ざらない`, () => {
      const subjects = COURSES[course].subjects.map((s) => s.id);
      const seen = new Set<string>();
      for (const s of seeds) {
        const set = buildQuestionSet(course, MIX_GENRE, QUESTION_BANK, mulberry32(s), true);
        expect(set).toHaveLength(GATE_COUNT);
        for (const g of set) {
          expect(FUN).not.toContain(g.subject);
          expect(subjects).toContain(g.subject);
          seen.add(g.subject);
        }
      }
      expect(seen.size).toBeGreaterThan(1);
    });
  }
  it('同じ種なら決定的', () => {
    for (const s of seeds) {
      const a = buildQuestionSet('elem4', 'ネットミーム', QUESTION_BANK, mulberry32(s), true);
      const b = buildQuestionSet('elem4', 'ネットミーム', QUESTION_BANK, mulberry32(s), true);
      expect(a).toEqual(b);
    }
  });
});
