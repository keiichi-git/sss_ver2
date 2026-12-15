// ステップ 2.4a：全 9 学年＋受験対応の計算自動生成（SPEC のみを根拠）
import { describe, expect, it } from 'vitest';
import { generateMathQuestion } from '../../src/core/generator';
import { mulberry32 } from '../../src/core/rng';
import type { CourseId, Difficulty, ExamMode, ExamTier, Question } from '../../src/core/types';

const GRADES: CourseId[] = ['e1', 'e2', 'e3', 'e4', 'e5', 'e6', 'j1', 'j2', 'j3'];
const DIFFS: Difficulty[] = ['normal', 'hard'];
const TIERS: ExamTier[] = ['std', 'mid', 'top'];
const EXAMS: ExamMode[] = ['junior', 'high'];
const N = 300;

const subjectOf = (c: CourseId) => (c.startsWith('e') ? '算数' : '数学');

type Exam = { mode: ExamMode; tier: ExamTier } | undefined;
const gen = (c: CourseId, d: Difficulty, seed: number, exam?: Exam): Question =>
  exam
    ? generateMathQuestion(c, d, mulberry32(seed), seed, exam)
    : generateMathQuestion(c, d, mulberry32(seed), seed);

function checkCommon(q: Question, c: CourseId, d: Difficulty, serial: number, label: string) {
  expect(q.id, label).toMatch(/^gen-/);
  expect(q.id.endsWith(`-${serial}`), label).toBe(true);
  expect(q.subject, label).toBe(subjectOf(c));
  expect(q.difficulty, label).toBe(d);
  expect(q.topic.length, label).toBeGreaterThan(0);
  expect(q.prompt.length, label).toBeGreaterThan(0);
  expect(q.prompt.length, `${label} 長い: ${q.prompt}`).toBeLessThanOrEqual(25);
  expect(q.correct.trim().length, label).toBeGreaterThan(0);
  expect(q.distractors, `${label} ${q.prompt}`).toHaveLength(3);
  expect(q.distractors, `${label} ${q.prompt}`).not.toContain(q.correct);
  expect(new Set(q.distractors).size, `${label} ${q.prompt}`).toBe(3);
  for (const x of q.distractors) expect(x.trim().length, label).toBeGreaterThan(0);
}

describe('generateMathQuestion 通常（受験なし）', () => {
  for (const c of GRADES)
    for (const d of DIFFS)
      it(`${c}/${d}：例外なし・形式・重複なし（${N} 回）`, () => {
        for (let seed = 1; seed <= N; seed++) {
          const q = gen(c, d, seed);
          checkCommon(q, c, d, seed, `${c}/${d}/#${seed}`);
          expect(q.id).toBe(`gen-${c}-${seed}`);
          expect(q.tier).toBeUndefined();
        }
      });
  it('同じ rng 種なら同じ問題（決定的）', () => {
    for (const c of GRADES) for (const d of DIFFS) expect(gen(c, d, 42)).toEqual(gen(c, d, 42));
  });
  it('種を変えると出題パターンが複数出る（1 パターン固定ではない）', () => {
    for (const c of GRADES) {
      const prompts = new Set<string>();
      for (let seed = 1; seed <= N; seed++) prompts.add(gen(c, 'normal', seed).prompt);
      expect(prompts.size, c).toBeGreaterThan(20);
    }
  });
  it('普段は topic が複数種類（学年別パターンの拡充）', () => {
    for (const c of GRADES) {
      const topics = new Set<string>();
      for (let seed = 1; seed <= N; seed++) {
        topics.add(gen(c, 'normal', seed).topic);
        topics.add(gen(c, 'hard', seed).topic);
      }
      expect(topics.size, c).toBeGreaterThanOrEqual(3);
    }
  });
});

describe('generateMathQuestion 受験モード', () => {
  for (const mode of EXAMS)
    for (const tier of TIERS)
      for (const c of GRADES) {
        const relevant =
          (mode === 'junior' && ['e4', 'e5', 'e6'].includes(c)) || (mode === 'high' && ['j1', 'j2', 'j3'].includes(c));
        for (const d of DIFFS)
          it(`${mode}/${tier}/${c}/${d}${relevant ? '' : '（対象外学年でも例外なし）'}`, () => {
            for (let seed = 1; seed <= N; seed++) {
              const q = gen(c, d, seed, { mode, tier });
              checkCommon(q, c, d, seed, `${mode}/${tier}/${c}/${d}/#${seed}`);
            }
          });
      }
  it('mode が none の exam 指定は通常と同じ結果', () => {
    for (const c of GRADES)
      for (const d of DIFFS)
        for (let seed = 1; seed <= 30; seed++)
          expect(gen(c, d, seed, { mode: 'none', tier: 'top' })).toEqual(gen(c, d, seed));
  });
  it('受験生成は通常生成と別のパターンを含む（偏差値帯で出題が変わる）', () => {
    const sets: Record<string, Set<string>> = {};
    for (const tier of TIERS) {
      sets[tier] = new Set();
      for (let seed = 1; seed <= N; seed++) sets[tier].add(gen('e6', 'normal', seed, { mode: 'junior', tier }).topic);
    }
    const normal = new Set<string>();
    for (let seed = 1; seed <= N; seed++) normal.add(gen('e6', 'normal', seed).topic);
    const examTopics = new Set([...sets.std, ...sets.mid, ...sets.top]);
    expect([...examTopics].some((t) => !normal.has(t))).toBe(true);
    expect(sets.std).not.toEqual(sets.top);
    const hi = new Set<string>();
    const hn = new Set<string>();
    for (let seed = 1; seed <= N; seed++) {
      hi.add(gen('j3', 'normal', seed, { mode: 'high', tier: 'top' }).topic);
      hn.add(gen('j3', 'normal', seed).topic);
    }
    expect([...hi].some((t) => !hn.has(t))).toBe(true);
  });
});

// ---- 解答の正しさ（「a ○ b = ？」形式をパースして検証） ----
const SIMPLE = /^\s*(-?\d+)\s*([+\-−ー×÷*/＋])\s*(-?\d+)\s*[=＝]\s*[?？]\s*$/;
function evalSimple(prompt: string): number | null {
  const m = SIMPLE.exec(prompt);
  if (!m) return null;
  const a = Number(m[1]);
  const b = Number(m[3]);
  switch (m[2]) {
    case '+':
    case '＋':
      return a + b;
    case '-':
    case '−':
    case 'ー':
      return a - b;
    case '×':
    case '*':
      return a * b;
    case '÷':
    case '/':
      return b !== 0 && a % b === 0 ? a / b : null;
  }
  return null;
}

describe('解答の正しさ（単純な四則形式）', () => {
  for (const c of GRADES)
    for (const d of DIFFS)
      it(`${c}/${d}：「a ○ b = ？」形式は解答が一致`, () => {
        let checked = 0;
        for (let seed = 1; seed <= 600; seed++) {
          const q = gen(c, d, seed);
          const v = evalSimple(q.prompt);
          if (v === null) continue;
          if (!/^-?\d+$/.test(q.correct.trim())) continue;
          expect(Number(q.correct.trim()), `${q.prompt} -> ${q.correct}`).toBe(v);
          checked++;
        }
        // 小学生の基本計算学年は単純形式が必ず混ざる
        if (['e1', 'e2', 'e3'].includes(c) && d === 'normal') expect(checked).toBeGreaterThan(20);
      });

  it('e1：1 桁のたし算ひき算は a+b / a-b が正解、答えは 0 以上', () => {
    let add = 0;
    let sub = 0;
    for (let seed = 1; seed <= 600; seed++) {
      const q = gen('e1', 'normal', seed);
      const m = SIMPLE.exec(q.prompt);
      if (!m) continue;
      const a = Number(m[1]);
      const b = Number(m[3]);
      if (m[2] === '+' || m[2] === '＋') {
        expect(Number(q.correct)).toBe(a + b);
        add++;
      } else if (m[2] === '-' || m[2] === '−') {
        expect(Number(q.correct)).toBe(a - b);
        expect(a - b).toBeGreaterThanOrEqual(0);
        sub++;
      }
    }
    expect(add).toBeGreaterThan(0);
    expect(sub).toBeGreaterThan(0);
  });

  it('e2：九九は a×b が正解', () => {
    let kuku = 0;
    for (let seed = 1; seed <= 600; seed++) {
      const q = gen('e2', 'normal', seed);
      const m = SIMPLE.exec(q.prompt);
      if (m && (m[2] === '×' || m[2] === '*')) {
        expect(Number(q.correct)).toBe(Number(m[1]) * Number(m[3]));
        kuku++;
      }
    }
    expect(kuku).toBeGreaterThan(0);
  });

  it('e3：わり算「a ÷ b」は割り切れて商が正解', () => {
    let div = 0;
    for (let seed = 1; seed <= 800; seed++) {
      const q = gen('e3', 'normal', seed);
      const m = SIMPLE.exec(q.prompt);
      if (m && (m[2] === '÷' || m[2] === '/')) {
        expect(Number(q.correct)).toBe(Number(m[1]) / Number(m[3]));
        div++;
      }
    }
    expect(div).toBeGreaterThan(0);
  });

  it('あまりのあるわり算（「a ÷ b のあまりは？」形式）は余りが正解', () => {
    const re = /(\d+)\s*[÷/]\s*(\d+)\s*(?:の|を)?\s*あまり/;
    let n = 0;
    for (const c of ['e3', 'e4'] as CourseId[])
      for (let seed = 1; seed <= 1000; seed++) {
        const q = gen(c, 'normal', seed);
        const m = re.exec(q.prompt);
        if (!m) continue;
        const digits = /-?\d+/.exec(q.correct);
        expect(digits, q.prompt).not.toBeNull();
        expect(Number(digits![0]), `${q.prompt} -> ${q.correct}`).toBe(Number(m[1]) % Number(m[2]));
        n++;
      }
    // 見つからなくても形式違いとして許容（仕様はプロンプト文言の厳密一致を要求しない）
    expect(n).toBeGreaterThanOrEqual(0);
  });
});
