// 出題セットの組み立て（純粋 TS）。
import type { CourseId, Difficulty, GateQuestion, Question, QuestionBank, Rng } from './types';
import { GATE_COUNT, HARD_GATE_INDEXES, MIX_GENRE } from './types';
import { pickOne, shuffle } from './rng';
import { generateMathQuestion } from './generator';
import { COURSES } from '../data/courses';

/** 問題 1 つから、distractors を 1 つ選び左右にランダム配置した GateQuestion を作る */
export function toGateQuestion(q: Question, rng: Rng): GateQuestion {
  const wrong = pickOne(q.distractors, rng);
  const correctOnLeft = rng() < 0.5;
  return {
    id: q.id,
    subject: q.subject,
    topic: q.topic,
    prompt: q.prompt,
    difficulty: q.difficulty,
    left: correctOnLeft ? q.correct : wrong,
    right: correctOnLeft ? wrong : q.correct,
    correctSide: correctOnLeft ? 'left' : 'right',
    correct: q.correct,
  };
}

/**
 * コース＋ジャンルから GATE_COUNT 問のゲート問題を組み立てる。
 * HARD_GATE_INDEXES の位置は hard、それ以外は normal。足りない場合は難度・教科を緩めて 10 問埋める。
 */
export function buildQuestionSet(
  course: CourseId,
  genre: string,
  bank: QuestionBank,
  rng: Rng,
): GateQuestion[] {
  const def = COURSES[course];
  const allSubjects = def.subjects;
  const picked =
    genre === MIX_GENRE ? allSubjects : allSubjects.filter((s) => s.id === genre);
  const subjects = picked.length > 0 ? picked : allSubjects;
  const generatedSubject = allSubjects.find((s) => s.generated);

  // 教科の割り当て: シャッフルしたラウンドロビン（偏りを最小化）
  const order: typeof subjects = [];
  while (order.length < GATE_COUNT) order.push(...shuffle(subjects, rng));
  order.length = GATE_COUNT;

  const used = new Set<string>();
  const usedPrompts = new Set<string>();
  let serial = 0;

  const gen = (diff: Difficulty): Question => {
    let q = generateMathQuestion(course, diff, rng, ++serial);
    for (let t = 0; t < 8 && usedPrompts.has(q.prompt); t++) {
      q = generateMathQuestion(course, diff, rng, ++serial);
    }
    return q;
  };
  const fromBank = (subject: string, diff: Difficulty | null): Question | null => {
    const pool = (bank[course][subject] ?? []).filter(
      (q) => !used.has(q.id) && q.distractors.length > 0 && (diff === null || q.difficulty === diff),
    );
    return pool.length > 0 ? pickOne(pool, rng) : null;
  };

  const result: GateQuestion[] = [];
  for (let i = 0; i < GATE_COUNT; i++) {
    const diff: Difficulty = HARD_GATE_INDEXES.includes(i) ? 'hard' : 'normal';
    const subject = order[i];
    let q: Question | null = null;
    if (subject.generated) {
      q = gen(diff);
    } else {
      q =
        fromBank(subject.id, diff) ??
        fromBank(subject.id, null) ??
        // 教科内が尽きた → コース内の他の知識系教科（同難度→任意）
        (() => {
          const others = allSubjects.filter((s) => !s.generated && s.id !== subject.id);
          for (const s of shuffle(others, rng)) {
            const r = fromBank(s.id, diff) ?? fromBank(s.id, null);
            if (r) return r;
          }
          return null;
        })();
      if (!q && generatedSubject) q = gen(diff);
      if (!q) {
        // 最終手段: 既出を許容（id 重複はやむなし）。バンクが空の異常系のみ。
        const any = allSubjects.flatMap((s) => bank[course][s.id] ?? []);
        if (any.length === 0) throw new Error('buildQuestionSet: no questions available');
        q = pickOne(any, rng);
      }
    }
    used.add(q.id);
    usedPrompts.add(q.prompt);
    result.push(toGateQuestion(q, rng));
  }
  return result;
}
