import { describe, expect, it } from 'vitest';
import { COURSES, COURSE_ORDER } from '../../src/data/courses';
import { QUESTION_BANK } from '../../src/data/index';
import type { CourseId, Question } from '../../src/core/types';

const MIN: Record<CourseId, Record<string, { normal: number; hard: number }>> = {
  elem4: {
    漢字: { normal: 12, hard: 4 },
    理科: { normal: 12, hard: 4 },
    社会: { normal: 12, hard: 4 },
  },
  jr3: {
    英語: { normal: 15, hard: 5 },
    理科: { normal: 15, hard: 5 },
    社会: { normal: 15, hard: 5 },
    漢字: { normal: 12, hard: 4 },
  },
};

describe('COURSES', () => {
  it('コース定義', () => {
    expect(COURSE_ORDER).toEqual(expect.arrayContaining(['elem4', 'jr3']));
    expect(COURSES.elem4.label).toBe('みならい');
    expect(COURSES.elem4.hint).toBe('小4めやす');
    expect(COURSES.jr3.label).toBe('たつじん');
    expect(COURSES.jr3.hint).toBe('中学めやす');
    expect(COURSES.elem4.subjects.map((s) => s.id)).toEqual(['算数', '漢字', '理科', '社会']);
    expect(COURSES.jr3.subjects.map((s) => s.id)).toEqual(['数学', '英語', '理科', '社会', '漢字']);
    expect(COURSES.elem4.subjects.find((s) => s.id === '算数')?.generated).toBe(true);
    expect(COURSES.jr3.subjects.find((s) => s.id === '数学')?.generated).toBe(true);
    expect(COURSES.elem4.subjects.filter((s) => s.generated)).toHaveLength(1);
    expect(COURSES.jr3.subjects.filter((s) => s.generated)).toHaveLength(1);
  });
});

describe('QUESTION_BANK', () => {
  const entries: { course: CourseId; subject: string; list: Question[] }[] = [];
  for (const course of ['elem4', 'jr3'] as CourseId[])
    for (const subject of Object.keys(MIN[course]))
      entries.push({ course, subject, list: QUESTION_BANK[course]?.[subject] ?? [] });

  it('全問題で id が一意', () => {
    const ids = new Set<string>();
    for (const c of ['elem4', 'jr3'] as CourseId[])
      for (const list of Object.values(QUESTION_BANK[c]))
        for (const q of list) {
          expect(ids.has(q.id), `重複 id: ${q.id}`).toBe(false);
          ids.add(q.id);
        }
  });

  for (const { course, subject, list } of entries) {
    describe(`${course}/${subject}`, () => {
      it('通常・hard の最低数を満たす', () => {
        const normal = list.filter((q) => q.difficulty === 'normal').length;
        const hard = list.filter((q) => q.difficulty === 'hard').length;
        expect(normal).toBeGreaterThanOrEqual(MIN[course][subject].normal);
        expect(hard).toBeGreaterThanOrEqual(MIN[course][subject].hard);
        expect(normal + hard).toBe(list.length);
      });
      it('各問題の形式が正しい', () => {
        for (const q of list) {
          const label = `${q.id} ${q.prompt}`;
          expect(q.id, label).toBeTruthy();
          expect(q.subject, label).toBe(subject);
          expect(q.topic.length, label).toBeGreaterThan(0);
          expect(['normal', 'hard'], label).toContain(q.difficulty);
          expect(q.prompt.length, label).toBeGreaterThan(0);
          expect(q.prompt.length, label).toBeLessThanOrEqual(25);
          expect(q.correct.length, label).toBeGreaterThan(0);
          expect(q.correct.length, label).toBeLessThanOrEqual(15);
          expect(q.distractors.length, label).toBeGreaterThanOrEqual(2);
          expect(q.distractors.length, label).toBeLessThanOrEqual(4);
          expect(q.distractors, label).not.toContain(q.correct);
          expect(new Set(q.distractors).size, label).toBe(q.distractors.length);
          for (const d of q.distractors) {
            expect(d.length, label).toBeGreaterThan(0);
            expect(d.length, label).toBeLessThanOrEqual(15);
          }
        }
      });
    });
  }
});
