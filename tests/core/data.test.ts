// ステップ 2.4a：全問題データの品質自動検証（全学年＋受験パック＋お遊び）
import { describe, expect, it } from 'vitest';
import type { BankKey, CourseId, Question } from '../../src/core/types';
import { QUESTION_BANK } from '../../src/data/allBanks';
import { COURSES, COURSE_ORDER } from '../../src/data/courses';
import { FUN_BANK, FUN_GENRES } from '../../src/data/fun/index';

const GRADES: CourseId[] = ['e1', 'e2', 'e3', 'e4', 'e5', 'e6', 'j1', 'j2', 'j3'];
const EXAM_KEYS: BankKey[] = ['exam-junior', 'exam-high'];
const ALL_KEYS: BankKey[] = [...GRADES, ...EXAM_KEYS];

const subjectsOf = (c: CourseId) => COURSES[c].subjects.map((s) => s.id);
const knowledgeSubjectsOf = (c: CourseId) => COURSES[c].subjects.filter((s) => !s.generated).map((s) => s.id);
/** 受験パックの教科として許される集合（対応学年の教科の和集合） */
const examSubjects = (k: BankKey): string[] => {
  const grades: CourseId[] = k === 'exam-junior' ? ['e4', 'e5', 'e6'] : ['j1', 'j2', 'j3'];
  return [...new Set(grades.flatMap(subjectsOf))];
};
const entries = (k: BankKey): [string, Question[]][] => Object.entries(QUESTION_BANK[k] ?? {});
const minFor = (c: CourseId) => (c === 'e4' || c === 'j3' ? 35 : 20);

describe('学年バンクの存在', () => {
  it('全 9 学年＋受験 2 パックが読み込まれている', () => {
    for (const k of ALL_KEYS) expect(Object.keys(QUESTION_BANK[k] ?? {}).length, k).toBeGreaterThan(0);
    expect(COURSE_ORDER).toEqual(GRADES);
  });
  it('各学年の知識系教科がすべて存在し空でない', () => {
    for (const c of GRADES)
      for (const s of knowledgeSubjectsOf(c)) expect(QUESTION_BANK[c]?.[s]?.length ?? 0, `${c}/${s}`).toBeGreaterThan(0);
  });
});

describe('ID 一意（全バンク横断）', () => {
  it('全問の id が重複しない（学年・受験・お遊び）', () => {
    const seen = new Map<string, string>();
    const all: [string, Question][] = [];
    for (const k of ALL_KEYS) for (const [s, qs] of entries(k)) for (const q of qs) all.push([`${k}/${s}`, q]);
    for (const g of FUN_GENRES) for (const q of FUN_BANK[g] ?? []) all.push([`fun/${g}`, q]);
    for (const [where, q] of all) {
      expect(seen.has(q.id), `重複 id: ${q.id}（${where} と ${seen.get(q.id)}）`).toBe(false);
      seen.set(q.id, where);
    }
    expect(seen.size).toBeGreaterThan(300);
  });
});

describe('既存 ID の互換（リベンジ履歴を壊さない）', () => {
  it("'e4-kanji-001' が e4 漢字に存在", () => {
    expect(QUESTION_BANK.e4?.['漢字']?.some((q) => q.id === 'e4-kanji-001')).toBe(true);
  });
  it("'j3-eng-001' が j3 英語に存在", () => {
    expect(QUESTION_BANK.j3?.['英語']?.some((q) => q.id === 'j3-eng-001')).toBe(true);
  });
  it('お遊び既存 ID（meme-01 / trivia-01）が存在', () => {
    expect(FUN_BANK['ネットミーム']?.some((q) => q.id === 'meme-01')).toBe(true);
    expect(FUN_BANK['雑学']?.some((q) => q.id === 'trivia-01')).toBe(true);
  });
  it('e4・j3 の既存 ID は連番が欠けずに先頭から並ぶ', () => {
    for (const [c, s, pre] of [['e4', '漢字', 'e4-kanji-'], ['j3', '英語', 'j3-eng-']] as const) {
      const ids = new Set(QUESTION_BANK[c]?.[s]?.map((q) => q.id));
      for (let i = 1; i <= 10; i++) expect(ids.has(`${pre}${String(i).padStart(3, '0')}`), `${pre}${i}`).toBe(true);
    }
  });
});

describe('各バンクの品質（学年・受験パック共通）', () => {
  for (const k of ALL_KEYS)
    for (const [subject, list] of entries(k)) {
      describe(`${k}/${subject}`, () => {
        it('prompt が同一バンク・教科内で一意', () => {
          const seen = new Set<string>();
          for (const q of list) {
            expect(seen.has(q.prompt), `重複 prompt: ${q.prompt}`).toBe(false);
            seen.add(q.prompt);
          }
        });
        it('各問題の形式', () => {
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

describe('学年バンク：教科構成と最小問題数', () => {
  for (const c of GRADES) {
    it(`${c}：教科キーは COURSES の教科に存在`, () => {
      for (const [subject] of entries(c)) expect(subjectsOf(c), `${c}/${subject}`).toContain(subject);
    });
    it(`${c}：各知識教科が ${minFor(c)} 問以上`, () => {
      for (const s of knowledgeSubjectsOf(c))
        expect(QUESTION_BANK[c]?.[s]?.length ?? 0, `${c}/${s}`).toBeGreaterThanOrEqual(minFor(c));
    });
    it(`${c}：normal・hard の両方がある`, () => {
      for (const s of knowledgeSubjectsOf(c)) {
        const list = QUESTION_BANK[c]?.[s] ?? [];
        expect(list.some((q) => q.difficulty === 'normal'), `${c}/${s} normal`).toBe(true);
        expect(list.some((q) => q.difficulty === 'hard'), `${c}/${s} hard`).toBe(true);
      }
    });
    it(`${c}：学年バンクの問題には tier を付けない`, () => {
      for (const [, list] of entries(c)) for (const q of list) expect(q.tier, q.id).toBeUndefined();
    });
  }
});

describe('受験パック', () => {
  for (const k of EXAM_KEYS) {
    describe(k, () => {
      it('教科キーは対応学年の教科に存在し、3 教科以上ある', () => {
        const ents = entries(k);
        expect(ents.length).toBeGreaterThanOrEqual(3);
        for (const [s] of ents) expect(examSubjects(k), `${k}/${s}`).toContain(s);
      });
      it('全問が tier（std/mid/top）を持つ', () => {
        for (const [, list] of entries(k)) for (const q of list) expect(['std', 'mid', 'top'], q.id).toContain(q.tier);
      });
      it('各教科 20 問以上で、std/mid/top がそれぞれ存在', () => {
        for (const [s, list] of entries(k)) {
          expect(list.length, `${k}/${s}`).toBeGreaterThanOrEqual(20);
          for (const t of ['std', 'mid', 'top'])
            expect(list.some((q) => q.tier === t), `${k}/${s} に ${t}`).toBe(true);
        }
      });
    });
  }
});

describe('小1・小2 の prompt は漢字を使いすぎない（漢字率 40% 以下）', () => {
  const KANJI = /[一-鿿々]/g;
  for (const c of ['e1', 'e2'] as CourseId[])
    it(`${c}`, () => {
      for (const [subject, list] of entries(c))
        for (const q of list) {
          const n = (q.prompt.match(KANJI) ?? []).length;
          expect(n / q.prompt.length, `${c}/${subject} ${q.id} ${q.prompt}`).toBeLessThanOrEqual(0.4);
        }
    });
});

describe('お遊び分野の最小問題数', () => {
  for (const g of FUN_GENRES)
    it(`${g} は 30 問以上`, () => {
      expect(FUN_BANK[g]?.length ?? 0).toBeGreaterThanOrEqual(30);
    });
});
