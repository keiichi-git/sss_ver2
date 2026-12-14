import { describe, expect, it } from 'vitest';
import { buildQuestionSet } from '../../src/core/questions';
import { mulberry32 } from '../../src/core/rng';
import { MIX_GENRE } from '../../src/core/types';
import type { CourseId } from '../../src/core/types';
import { COURSES } from '../../src/data/courses';
import { QUESTION_BANK } from '../../src/data/index';

const FUN = ['ネットミーム', '雑学'];
const seeds = Array.from({ length: 30 }, (_, i) => i + 1);
const SPECIAL = [3, 6, 7, 8, 9]; // ⚡ゲート＋ボス戦
const NORMAL = [0, 1, 2, 4, 5];
const run = (course: CourseId, genre: string, focus: boolean, seed: number) =>
  buildQuestionSet(course, genre, QUESTION_BANK, mulberry32(seed), focus);

for (const course of ['elem4', 'jr3'] as CourseId[]) {
  const subjects = COURSES[course].subjects.map((s) => s.id);
  const [a, b] = subjects.filter((s) => !COURSES[course].subjects.find((x) => x.id === s)?.generated);

  describe(`${course}: 未選択（ぜんぶ弱点・お遊びなし）`, () => {
    for (const focus of [false, true]) {
      it(`集中${focus ? 'ON' : 'OFF'}：全教科から出てお遊びは出ない`, () => {
        for (const s of seeds) for (const g of run(course, MIX_GENRE, focus, s)) {
          expect(subjects).toContain(g.subject);
          expect(FUN).not.toContain(g.subject);
        }
      });
    }
  });

  describe(`${course}: 弱点 2 つ＋お遊び 1 つ`, () => {
    const genre = `${a}+${b}+ネットミーム`;
    const sel = [a, b, 'ネットミーム'];
    it('集中OFF：⚡とボス戦は選択分野、通常ゲートは全教科＋選んだお遊び', () => {
      for (const s of seeds) {
        const set = run(course, genre, false, s);
        for (const i of SPECIAL) expect(sel).toContain(set[i].subject);
        for (const i of NORMAL) expect([...subjects, 'ネットミーム']).toContain(set[i].subject);
        for (const g of set) expect(g.subject).not.toBe('雑学');
      }
    });
    it('集中ON：通常ゲートも選択分野だけ', () => {
      for (const s of seeds) for (const g of run(course, genre, true, s)) expect(sel).toContain(g.subject);
    });
  });

  describe(`${course}: 弱点だけ選択`, () => {
    it('集中OFF：⚡とボス戦は選んだ弱点、通常ゲートは全教科（お遊びなし）', () => {
      for (const s of seeds) {
        const set = run(course, a, false, s);
        for (const i of SPECIAL) expect(set[i].subject).toBe(a);
        for (const i of NORMAL) {
          expect(subjects).toContain(set[i].subject);
        }
      }
    });
    it('集中ON：全問が選んだ弱点のみ', () => {
      for (const s of seeds) for (const g of run(course, a, true, s)) expect(g.subject).toBe(a);
    });
  });

  describe(`${course}: お遊びだけ選択`, () => {
    it('集中OFF：⚡とボス戦は選んだお遊びのみ、通常ゲートは全教科＋選んだお遊び', () => {
      for (const s of seeds) {
        const set = run(course, '雑学', false, s);
        for (const i of SPECIAL) expect(set[i].subject).toBe('雑学');
        for (const i of NORMAL) expect([...subjects, '雑学']).toContain(set[i].subject);
      }
    });
    it('集中ON：全問が選んだお遊びのみ', () => {
      for (const s of seeds) for (const g of run(course, '雑学', true, s)) expect(g.subject).toBe('雑学');
    });
  });
}
