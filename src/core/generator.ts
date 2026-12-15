// 算数（小 1〜小 6）・数学（中 1〜中 3）の自動問題生成（純粋 TS）。
// 学年別パターンは generatorElem.ts / generatorJr.ts、受験対策は generatorExam.ts。
import type { CourseId, Difficulty, ExamMode, ExamTier, Question, Rng } from './types';
import { pickOne } from './rng';
import { type Draft, type Pat, mk, intDistractors } from './generatorUtil';
import { ELEM_PATTERNS } from './generatorElem';
import { JR_PATTERNS } from './generatorJr';
import { EXAM_PATTERNS } from './generatorExam';

export const MAX_PROMPT_LENGTH = 25;

const isValid = (d: Draft): boolean => {
  if (d.prompt.length === 0 || d.prompt.length > MAX_PROMPT_LENGTH) return false;
  if (d.correct === '' || d.distractors.length !== 3) return false;
  const set = new Set(d.distractors);
  return set.size === 3 && !set.has(d.correct) && d.distractors.every((s) => s !== '');
};

const patternsFor = (
  course: CourseId,
  difficulty: Difficulty,
  exam?: { mode: ExamMode; tier: ExamTier },
): Pat[] => {
  if (exam && exam.mode !== 'none') return EXAM_PATTERNS[exam.mode][exam.tier];
  const table = course.startsWith('e')
    ? ELEM_PATTERNS[course as keyof typeof ELEM_PATTERNS]
    : JR_PATTERNS[course as keyof typeof JR_PATTERNS];
  return difficulty === 'hard' ? table.hard : table.normal;
};

/** どうしても検証を通らなかった場合の安全弁（実運用ではほぼ到達しない） */
const fallbackDraft = (rng: Rng): Draft => {
  const a = 12 + Math.floor(rng() * 40);
  const b = 3 + Math.floor(rng() * 9);
  return mk('計算', `${a} + ${b} = ？`, String(a + b), intDistractors(a + b, [a + b + 10, a + b - 10, a - b], rng, true));
};

/**
 * 計算系の問題を 1 問自動生成する。
 * @param serial id 用の連番（`gen-${course}-${serial}`）
 * @param exam 受験対策（mode が none 以外なら偏差値帯の受験向けパターンで生成）
 */
export function generateMathQuestion(
  course: CourseId,
  difficulty: Difficulty,
  rng: Rng,
  serial: number,
  exam?: { mode: ExamMode; tier: ExamTier },
): Question {
  const pats = patternsFor(course, difficulty, exam);
  let draft: Draft | null = null;
  for (let i = 0; i < 40 && !draft; i++) {
    const d = pickOne(pats, rng)(rng);
    if (isValid(d)) draft = d;
  }
  return {
    id: `gen-${course}-${serial}`,
    subject: course.startsWith('e') ? '算数' : '数学',
    difficulty,
    ...(draft ?? fallbackDraft(rng)),
  };
}
