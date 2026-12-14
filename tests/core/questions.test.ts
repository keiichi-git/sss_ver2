import { describe, expect, it } from 'vitest';
import { buildQuestionSet, toGateQuestion } from '../../src/core/questions';
import { mulberry32 } from '../../src/core/rng';
import { GATE_COUNT, HARD_GATE_INDEXES, MIX_GENRE } from '../../src/core/types';
import type { CourseId, Question, QuestionBank } from '../../src/core/types';
import { COURSES } from '../../src/data/courses';
import { QUESTION_BANK } from '../../src/data/index';

const sample: Question = {
  id: 'x-1',
  subject: '漢字',
  topic: '読み',
  prompt: '「山」の読みは？',
  correct: 'やま',
  distractors: ['かわ', 'うみ', 'もり'],
  difficulty: 'normal',
};

const allQuestions = (bank: QuestionBank): Map<string, Question> => {
  const m = new Map<string, Question>();
  for (const c of Object.keys(bank) as CourseId[])
    for (const list of Object.values(bank[c])) for (const q of list) m.set(q.id, q);
  return m;
};

describe('toGateQuestion', () => {
  it('メタ情報を引き継ぎ、正解と誤答1つを左右に置く', () => {
    for (let s = 0; s < 100; s++) {
      const g = toGateQuestion(sample, mulberry32(s));
      expect(g.id).toBe(sample.id);
      expect(g.subject).toBe(sample.subject);
      expect(g.topic).toBe(sample.topic);
      expect(g.prompt).toBe(sample.prompt);
      expect(g.difficulty).toBe(sample.difficulty);
      expect(g.correct).toBe('やま');
      const correctText = g.correctSide === 'left' ? g.left : g.right;
      const otherText = g.correctSide === 'left' ? g.right : g.left;
      expect(correctText).toBe('やま');
      expect(sample.distractors).toContain(otherText);
    }
  });
  it('seed を変えると正解が左にも右にも出る', () => {
    const sides = new Set<string>();
    for (let s = 0; s < 100; s++) sides.add(toGateQuestion(sample, mulberry32(s)).correctSide);
    expect(sides).toEqual(new Set(['left', 'right']));
  });
  it('distractors がすべて抽選される', () => {
    const used = new Set<string>();
    for (let s = 0; s < 300; s++) {
      const g = toGateQuestion(sample, mulberry32(s));
      used.add(g.correctSide === 'left' ? g.right : g.left);
    }
    expect(used).toEqual(new Set(sample.distractors));
  });
  it('入力 Question を破壊しない', () => {
    const snap = structuredClone(sample);
    toGateQuestion(sample, mulberry32(1));
    expect(sample).toEqual(snap);
  });
});

describe('buildQuestionSet', () => {
  const courses: CourseId[] = ['elem4', 'jr3'];
  const lookup = allQuestions(QUESTION_BANK);

  for (const course of courses) {
    const subjects = COURSES[course].subjects.map((s) => s.id);
    for (const genre of [MIX_GENRE, ...subjects]) {
      it(`${course}/${genre}: 10問・hard位置・重複なし`, () => {
        for (let seed = 1; seed <= 25; seed++) {
          const set = buildQuestionSet(course, genre, QUESTION_BANK, mulberry32(seed));
          expect(set).toHaveLength(GATE_COUNT);
          set.forEach((g, i) => {
            expect(g.difficulty).toBe(HARD_GATE_INDEXES.includes(i) ? 'hard' : 'normal');
            expect(g.left).not.toBe(g.right);
            expect(g.correct).toBe(g.correctSide === 'left' ? g.left : g.right);
            expect(g.prompt.length).toBeGreaterThan(0);
            if (genre !== MIX_GENRE && (i === 3 || i === 6)) expect(g.subject).toBe(genre);
            else expect(subjects).toContain(g.subject);
          });
          expect(new Set(set.map((g) => g.id)).size).toBe(GATE_COUNT);
        }
      });
    }

    it(`${course}: ミックスは複数教科から出題され、全教科が出うる`, () => {
      const seen = new Set<string>();
      for (let seed = 1; seed <= 60; seed++) {
        const set = buildQuestionSet(course, MIX_GENRE, QUESTION_BANK, mulberry32(seed));
        const inSet = new Set(set.map((g) => g.subject));
        expect(inSet.size).toBeGreaterThanOrEqual(3);
        inSet.forEach((s) => seen.add(s));
      }
      expect(seen).toEqual(new Set(subjects));
    });
  }

  it('index 3,6,9 が hard、それ以外は normal（SPEC §8.1）', () => {
    for (const course of courses) {
      for (let seed = 1; seed <= 20; seed++) {
        const set = buildQuestionSet(course, MIX_GENRE, QUESTION_BANK, mulberry32(seed));
        expect(set).toHaveLength(10);
        expect(set.map((g, i) => (g.difficulty === 'hard' ? i : -1)).filter((i) => i >= 0)).toEqual([3, 6, 9]);
      }
    }
  });

  it('知識系: 正解は元問題の correct、もう一方は元問題の distractors の1つ', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const set = buildQuestionSet('jr3', '英語', QUESTION_BANK, mulberry32(seed));
      for (const g of set) {
        if (g.id.startsWith('gen-')) continue; // 全教科ミックスで混ざる自動生成問題は対象外
        const q = lookup.get(g.id)!;
        expect(q).toBeDefined();
        expect(g.correct).toBe(q.correct);
        expect(g.prompt).toBe(q.prompt);
        const other = g.correctSide === 'left' ? g.right : g.left;
        expect(q.distractors).toContain(other);
      }
    }
  });

  it('seed を変えると正解位置が左右両方に出る', () => {
    const sides = new Set<string>();
    for (let seed = 1; seed <= 30; seed++)
      buildQuestionSet('elem4', '漢字', QUESTION_BANK, mulberry32(seed)).forEach((g) =>
        sides.add(g.correctSide),
      );
    expect(sides).toEqual(new Set(['left', 'right']));
  });

  it('seed を変えると出題内容が変わる', () => {
    const sigs = new Set<string>();
    for (let seed = 1; seed <= 20; seed++)
      sigs.add(
        buildQuestionSet('elem4', '理科', QUESTION_BANK, mulberry32(seed))
          .map((g) => g.id)
          .join(','),
      );
    expect(sigs.size).toBeGreaterThan(5);
  });

  it('同じ seed なら同じ結果', () => {
    const a = buildQuestionSet('jr3', MIX_GENRE, QUESTION_BANK, mulberry32(42));
    const b = buildQuestionSet('jr3', MIX_GENRE, QUESTION_BANK, mulberry32(42));
    expect(a).toEqual(b);
  });

  it('算数/数学が弱点なら ⚡ゲート（3,6）は自動生成問題（id が gen-<course>-）', () => {
    const e = buildQuestionSet('elem4', '算数', QUESTION_BANK, mulberry32(3));
    for (const i of [3, 6]) expect(e[i].id.startsWith('gen-elem4-')).toBe(true);
    const j = buildQuestionSet('jr3', '数学', QUESTION_BANK, mulberry32(3));
    for (const i of [3, 6]) expect(j[i].id.startsWith('gen-jr3-')).toBe(true);
  });

  it('バンクを破壊しない', () => {
    const snap = structuredClone(QUESTION_BANK);
    buildQuestionSet('elem4', MIX_GENRE, QUESTION_BANK, mulberry32(8));
    buildQuestionSet('jr3', MIX_GENRE, QUESTION_BANK, mulberry32(8));
    expect(QUESTION_BANK).toEqual(snap);
  });

  it('hard 問題が少ないバンクでも 10 問・重複なしで埋める', () => {
    const bank = structuredClone(QUESTION_BANK);
    bank.elem4['漢字'] = bank.elem4['漢字'].filter((q) => q.difficulty === 'normal');
    expect(bank.elem4['漢字'].length).toBeGreaterThanOrEqual(12);
    const set = buildQuestionSet('elem4', '漢字', bank, mulberry32(5));
    expect(set).toHaveLength(GATE_COUNT);
    expect(new Set(set.map((g) => g.id)).size).toBe(GATE_COUNT);
  });
});
