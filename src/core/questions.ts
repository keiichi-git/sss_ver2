// 出題セットの組み立て（純粋 TS）。
import type { CourseId, Difficulty, GateQuestion, Question, QuestionBank, RevengeEntry, Rng, SubjectDef } from './types';
import { GATE_COUNT, HARD_GATE_INDEXES, REVENGE_MAX_BOSS, REVENGE_MAX_ROAD, ROAD_GATE_COUNT } from './types';

/** ⚡弱点突きゲートの位置（道中の hard） */
const BONUS_GATE_INDEXES: readonly number[] = [3, 6];
import { pickOne, shuffle } from './rng';
import { splitGenre } from './genreSel';
import { generateMathQuestion } from './generator';
import { COURSES } from '../data/courses';
import { FUN_BANK, FUN_GENRES } from '../data/fun';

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

/** そのコースで使える知識系の全問題（バンク＋お遊び）。リベンジ記録の「知識系／計算系」判定に使う */
export function allBankQuestions(course: CourseId, bank: QuestionBank): Question[] {
  return [...Object.values(bank[course] ?? {}).flat(), ...Object.values(FUN_BANK).flat()];
}

/**
 * コース＋弱点（genre。MIX_GENRE＝ぜんぶ弱点）から GATE_COUNT 問のゲート問題を組み立てる。
 * HARD_GATE_INDEXES の位置は hard、それ以外は normal。足りない場合は難度・教科を緩めて 10 問埋める。
 * 「選択分野」＝選んだ弱点（複数可）＋選んだお遊び（ネットミーム／雑学。複数可）。何も選んでいないときだけ全教科。
 * - ⚡弱点突きゲート（3・6）とボス戦（7〜9）：常に選択分野から。
 * - 通常の道中ゲート（0,1,2,4,5）：集中モード OFF＝全教科＋選んだお遊び／ON＝選択分野だけ。
 */
export function buildQuestionSet(
  course: CourseId,
  genre: string,
  bank: QuestionBank,
  rng: Rng,
  focusMode: boolean = false,
  revengePool: readonly RevengeEntry[] = [],
  revengeEnabled: boolean = true,
): GateQuestion[] {
  const def = COURSES[course];
  const allSubjects = def.subjects;
  // 弱点は複数選択可（'a+b'）。お遊び分野も同じ並びで混ぜられる。無効な ID は無視（全部無効＝ぜんぶ弱点）
  const ids = splitGenre(genre);
  const weakSel = allSubjects.filter((s) => ids.includes(s.id));
  const funSel: SubjectDef[] = FUN_GENRES.filter((g) => ids.includes(g)).map((id) => ({ id, generated: false }));
  // 選んだもの（弱点＋お遊び）から出す。何も選んでいないときだけ全教科
  const picked = [...weakSel, ...funSel];
  const selectedPool = shuffle(picked.length > 0 ? picked : allSubjects, rng);
  let specialCount = 0;
  const subjects = focusMode ? selectedPool : [...allSubjects, ...funSel];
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

  // スロットごとの教科・難度を先に確定（リベンジ割り当てと本抽選で共有）
  const slotSubject: SubjectDef[] = [];
  const slotDiff: Difficulty[] = [];
  for (let i = 0; i < GATE_COUNT; i++) {
    slotDiff.push(HARD_GATE_INDEXES.includes(i) ? 'hard' : 'normal');
    // ⚡弱点突きゲート（3, 6）とボス戦（7〜9）は選択分野から。通常ゲートは集中モードで変わる
    const special = BONUS_GATE_INDEXES.includes(i) || i >= ROAD_GATE_COUNT;
    slotSubject.push(special ? selectedPool[specialCount++ % selectedPool.length] : order[i]);
  }

  // リベンジ出題：スロットの教科に一致する記録だけを、道中最大 2＋ボス最大 1 まで差し込む（難度一致を優先）
  const revengeAt = new Map<number, Question>();
  if (revengeEnabled && revengePool.length > 0) {
    const bankPool = (subject: string): Question[] => FUN_BANK[subject] ?? bank[course][subject] ?? [];
    const toQuestion = (e: RevengeEntry): Question | null => {
      if (e.snapshot) {
        if (e.snapshot.distractors.length === 0) return null;
        return { id: e.id, subject: e.subject, topic: e.topic, difficulty: e.difficulty, ...e.snapshot };
      }
      const found = bankPool(e.subject).find((q) => q.id === e.id);
      return found && found.distractors.length > 0 ? found : null; // バンクから消えた問題は安全にスキップ
    };
    const slots = shuffle(Array.from({ length: GATE_COUNT }, (_, i) => i), rng);
    let road = 0;
    let boss = 0;
    const takenIds = new Set<string>();
    for (const i of slots) {
      const isBoss = i >= ROAD_GATE_COUNT;
      if (isBoss ? boss >= REVENGE_MAX_BOSS : road >= REVENGE_MAX_ROAD) continue;
      const cands = revengePool.filter((e) => e.subject === slotSubject[i].id && !takenIds.has(e.id));
      const sameDiff = cands.filter((e) => e.difficulty === slotDiff[i]);
      for (const e of shuffle(sameDiff.length > 0 ? sameDiff : cands, rng)) {
        const q = toQuestion(e);
        if (!q || [...revengeAt.values()].some((x) => x.prompt === q.prompt)) continue;
        revengeAt.set(i, q);
        takenIds.add(e.id);
        if (isBoss) boss++;
        else road++;
        break;
      }
      if (road >= REVENGE_MAX_ROAD && boss >= REVENGE_MAX_BOSS) break;
    }
    for (const q of revengeAt.values()) {
      used.add(q.id);
      usedPrompts.add(q.prompt);
    }
  }

  const result: GateQuestion[] = [];
  for (let i = 0; i < GATE_COUNT; i++) {
    const diff = slotDiff[i];
    const subject = slotSubject[i];
    const rev = revengeAt.get(i);
    if (rev) {
      result.push({ ...toGateQuestion(rev, rng), isRevenge: true });
      continue;
    }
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
