// 出題セットの組み立て（純粋 TS）。
import type { CourseId, Difficulty, GateQuestion, Question, QuestionBank, Rng, SubjectDef } from './types';
import { GATE_COUNT, HARD_GATE_INDEXES } from './types';

/** ⚡弱点突きゲートの位置（道中の hard） */
const BONUS_GATE_INDEXES: readonly number[] = [3, 6];
import { pickOne, shuffle } from './rng';
import { splitGenre } from './genreSel';
import { generateMathQuestion } from './generator';
import { COURSES } from '../data/courses';
import { FUN_BANK, isFunGenre } from '../data/fun';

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
 * コース＋弱点（genre。MIX_GENRE＝ぜんぶ弱点）から GATE_COUNT 問のゲート問題を組み立てる。
 * HARD_GATE_INDEXES の位置は hard、それ以外は normal。足りない場合は難度・教科を緩めて 10 問埋める。
 * focusMode が true で特定分野（お遊び分野を含む）が選ばれているときは、全問をその分野だけで出題する。
 * お遊び分野（ネットミーム／雑学）は ぜんぶ弱点 のミックスには混ざらない。
 */
export function buildQuestionSet(
  course: CourseId,
  genre: string,
  bank: QuestionBank,
  rng: Rng,
  focusMode: boolean = false,
): GateQuestion[] {
  const def = COURSES[course];
  const allSubjects = def.subjects;
  // 弱点は複数選択可（'a+b'）。お遊び分野も同じ並びで混ぜられる。無効な ID は無視（全部無効＝ぜんぶ弱点）
  const weakList: SubjectDef[] = shuffle(
    splitGenre(genre).flatMap((id): SubjectDef[] => {
      const s = allSubjects.find((x) => x.id === id) ?? (isFunGenre(id) ? { id, generated: false } : undefined);
      return s ? [s] : [];
    }),
    rng,
  );
  const focus = focusMode && weakList.length > 0;
  const subjects = allSubjects;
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
    const pool = (FUN_BANK[subject] ?? bank[course][subject] ?? []).filter(
      (q) => !used.has(q.id) && q.distractors.length > 0 && (diff === null || q.difficulty === diff),
    );
    return pool.length > 0 ? pickOne(pool, rng) : null;
  };

  const result: GateQuestion[] = [];
  for (let i = 0; i < GATE_COUNT; i++) {
    const diff: Difficulty = HARD_GATE_INDEXES.includes(i) ? 'hard' : 'normal';
    // ⚡弱点突きゲート（index 3, 6）だけは弱点教科を狙い撃ち。他は全教科ミックス
    const bonusSlot = BONUS_GATE_INDEXES.indexOf(i);
    const subject =
      weakList.length > 0 && (focus || bonusSlot >= 0)
        ? weakList[(focus ? i : bonusSlot) % weakList.length]
        : order[i];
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
