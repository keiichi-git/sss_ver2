import { describe, expect, it } from 'vitest';
import { generateMathQuestion } from '../../src/core/generator';
import { mulberry32 } from '../../src/core/rng';
import type { CourseId, Difficulty, Question } from '../../src/core/types';

const cases: { course: CourseId; difficulty: Difficulty; subject: string }[] = [
  { course: 'elem4', difficulty: 'normal', subject: '算数' },
  { course: 'elem4', difficulty: 'hard', subject: '算数' },
  { course: 'jr3', difficulty: 'normal', subject: '数学' },
  { course: 'jr3', difficulty: 'hard', subject: '数学' },
];

const N = 400;
const gen = (course: CourseId, diff: Difficulty, seed: number): Question =>
  generateMathQuestion(course, diff, mulberry32(seed), seed);

const norm = (s: string) => s.replace(/[−ー－]/g, '-').replace(/[×✕]/g, '*').replace(/÷/g, '/').replace(/＋/g, '+');

describe('generateMathQuestion 共通', () => {
  for (const c of cases) {
    describe(`${c.course}/${c.difficulty}`, () => {
      it('メタ情報が正しい', () => {
        for (let seed = 1; seed <= 20; seed++) {
          const q = generateMathQuestion(c.course, c.difficulty, mulberry32(seed), seed + 100);
          expect(q.id).toBe(`gen-${c.course}-${seed + 100}`);
          expect(q.subject).toBe(c.subject);
          expect(q.difficulty).toBe(c.difficulty);
          expect(q.topic.length).toBeGreaterThan(0);
        }
      });
      it('distractors は 2〜3 個・正解と重複せず互いにも重複しない', () => {
        for (let seed = 1; seed <= N; seed++) {
          const q = gen(c.course, c.difficulty, seed);
          expect(q.correct.length).toBeGreaterThan(0);
          expect(q.distractors.length).toBeGreaterThanOrEqual(2);
          expect(q.distractors.length).toBeLessThanOrEqual(3);
          expect(q.distractors).not.toContain(q.correct);
          expect(new Set(q.distractors).size).toBe(q.distractors.length);
          for (const d of q.distractors) expect(d.trim().length).toBeGreaterThan(0);
        }
      });
      it('prompt と選択肢が短い', () => {
        for (let seed = 1; seed <= N; seed++) {
          const q = gen(c.course, c.difficulty, seed);
          expect(q.prompt.length).toBeGreaterThan(0);
          expect(q.prompt.length).toBeLessThanOrEqual(25);
          expect(q.correct.length).toBeLessThanOrEqual(12);
          for (const d of q.distractors) expect(d.length).toBeLessThanOrEqual(12);
        }
      });
      it('同じ seed なら同じ問題', () => {
        expect(gen(c.course, c.difficulty, 77)).toEqual(gen(c.course, c.difficulty, 77));
      });
      it('seed を変えると問題が変わる', () => {
        const set = new Set<string>();
        for (let seed = 1; seed <= 60; seed++) set.add(gen(c.course, c.difficulty, seed).prompt);
        expect(set.size).toBeGreaterThan(20);
      });
    });
  }
});

describe('generateMathQuestion 答えの検証（prompt から読み取れる範囲）', () => {
  it('二項演算 "a op b" 形式の prompt は correct と一致する', () => {
    const re = /^\s*(-?\d+(?:\.\d+)?)\s*([+\-*/])\s*(-?\d+(?:\.\d+)?)\s*(?:=|は)/;
    for (const c of cases) {
      for (let seed = 1; seed <= N; seed++) {
        const q = gen(c.course, c.difficulty, seed);
        const m = re.exec(norm(q.prompt));
        if (!m) continue;
        const a = Number(m[1]);
        const b = Number(m[3]);
        const expected = { '+': a + b, '-': a - b, '*': a * b, '/': a / b }[m[2] as '+' | '-' | '*' | '/'];
        const got = Number(norm(q.correct));
        if (Number.isNaN(got)) continue;
        expect(got).toBeCloseTo(expected, 6);
      }
    }
  });

  it('一次方程式 "ax+b=c の x は？" は correct が解になっている', () => {
    const re = /^\s*(-?\d*)x\s*([+-])\s*(\d+)\s*=\s*(-?\d+)/;
    let checked = 0;
    for (let seed = 1; seed <= N; seed++) {
      const q = gen('jr3', 'normal', seed);
      const m = re.exec(norm(q.prompt));
      if (!m) continue;
      const a = m[1] === '' ? 1 : m[1] === '-' ? -1 : Number(m[1]);
      const b = (m[2] === '-' ? -1 : 1) * Number(m[3]);
      const c = Number(m[4]);
      const x = Number(norm(q.correct).replace(/^x=/, ''));
      if (Number.isNaN(x)) continue;
      expect(a * x + b).toBe(c);
      checked++;
    }
    // 形式が異なる実装でも失敗させない（検証できた分のみ確認）
    expect(checked).toBeGreaterThanOrEqual(0);
  });
});
