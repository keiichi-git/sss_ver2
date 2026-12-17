// 出題セットの組み立て（純粋 TS）。
import type { CourseId, Difficulty, ExamMode, ExamTier, GateQuestion, Question, QuestionBank, RevengeEntry, Rng, SubjectDef } from './types';
import { BOSS_QUESTION_COUNT, REVENGE_MAX_BOSS, REVENGE_MAX_ROAD, STANDARD_LAYOUT } from './types';
import type { RoundLayout } from './types';
import { pickOne, shuffle } from './rng';
import { splitGenre } from './genreSel';
import { effectiveExamMode, examBankKey, mapSubject, stretchTarget } from './grades';
import { generateMathQuestion } from './generator';
import { COURSES } from '../data/courses';
import { FUN_BANK, FUN_GENRES } from '../data/fun';

/** 問題 1 つから、distractors を 1 つ選び左右にランダム配置した GateQuestion を作る */
export function toGateQuestion(q: Question, rng: Rng, isStretch: boolean = false): GateQuestion {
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
    ...(isStretch ? { isStretch: true } : {}),
  };
}

/** 受験パックを優先して混ぜる確率（知識／計算スロットごと） */
const EXAM_MIX_RATE = 0.5;

export interface BuildOptions {
  examMode?: ExamMode;
  examTier?: ExamTier;
  stretchMode?: boolean;
  /** 神の試練：全問を背伸び扱いにする */
  allStretch?: boolean;
  /** 問題配置（省略時は通常ステージ） */
  layout?: RoundLayout;
  /** 出題を避けたい問題 ID（エンドレスの直近ウェーブ分。尽きたら重複を許容） */
  avoidIds?: readonly string[];
}

/** 読み込み済みの全バンク（学年・背伸び先・受験パック）の知識系全問題＋お遊び。リベンジ記録の「知識系／計算系」判定に使う */
export function allBankQuestions(_course: CourseId, bank: QuestionBank): Question[] {
  return [...Object.values(bank).flatMap((b) => Object.values(b ?? {}).flat()), ...Object.values(FUN_BANK).flat()];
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
  opts?: BuildOptions,
): GateQuestion[] {
  const examMode: ExamMode = opts ? effectiveExamMode(course, opts.examMode) : 'none';
  const examTier: ExamTier = opts?.examTier ?? 'std';
  const stretchOn = opts?.stretchMode === true || opts?.allStretch === true;
  const layout = opts?.layout ?? STANDARD_LAYOUT;
  const ROAD = layout.roadGates;
  const GATE_COUNT = ROAD + BOSS_QUESTION_COUNT;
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

  const used = new Set<string>(opts?.avoidIds ?? []);
  const usedPrompts = new Set<string>();
  let serial = 0;

  const gen = (diff: Difficulty, genCourse: CourseId = course, exam?: { mode: ExamMode; tier: ExamTier }): Question => {
    let q = generateMathQuestion(genCourse, diff, rng, ++serial, exam);
    for (let t = 0; t < 8 && usedPrompts.has(q.prompt); t++) {
      q = generateMathQuestion(genCourse, diff, rng, ++serial, exam);
    }
    return q;
  };
  const fromBank = (subject: string, diff: Difficulty | null): Question | null => {
    const pool = (FUN_BANK[subject] ?? bank[course]?.[subject] ?? []).filter(
      (q) => !used.has(q.id) && !usedPrompts.has(q.prompt) && q.distractors.length > 0 && (diff === null || q.difficulty === diff),
    );
    return pool.length > 0 ? pickOne(pool, rng) : null;
  };

  /** バンク（キー指定）から未使用問題を 1 つ。tier 指定時は一致優先（無ければ他の帯）。diff は優先条件 */
  const fromKeyed = (key: CourseId | 'exam-junior' | 'exam-high', subject: string, diff: Difficulty, tier?: ExamTier): Question | null => {
    const all = (bank[key]?.[subject] ?? []).filter((q) => !used.has(q.id) && !usedPrompts.has(q.prompt) && q.distractors.length > 0);
    if (all.length === 0) return null;
    const byTier = tier ? all.filter((q) => q.tier === tier) : [];
    const base = byTier.length > 0 ? byTier : all;
    const sameDiff = base.filter((q) => q.difficulty === diff);
    return pickOne(sameDiff.length > 0 ? sameDiff : base, rng);
  };
  /** 背伸び問題（stretchTarget の学年。j3 は高校受験・難関）。作れなければ null（通常問題へ） */
  const stretchQuestion = (subject: SubjectDef, diff: Difficulty): Question | null => {
    if (FUN_BANK[subject.id]) return null; // お遊びは背伸びなし
    const target = stretchTarget(course);
    const mapped = mapSubject(subject.id, COURSES[target.course].subjects.map((x) => x.id));
    if (mapped === null) return null;
    const tDef = COURSES[target.course].subjects.find((x) => x.id === mapped);
    if (tDef?.generated) return gen(diff, target.course, target.exam);
    if (target.exam) {
      const key = examBankKey(target.exam.mode);
      return key ? fromKeyed(key, mapped, diff, target.exam.tier) : null;
    }
    return fromKeyed(target.course, mapped, diff);
  };

  // スロットごとの教科・難度を先に確定（リベンジ割り当てと本抽選で共有）
  const slotSubject: SubjectDef[] = [];
  const slotDiff: Difficulty[] = [];
  for (let i = 0; i < GATE_COUNT; i++) {
    slotDiff.push(layout.hardIndexes.includes(i) ? 'hard' : 'normal');
    // ⚡弱点突きゲート（3, 6）とボス戦（7〜9）は選択分野から。通常ゲートは集中モードで変わる
    const special = layout.bonusIndexes.includes(i) || i >= ROAD;
    slotSubject.push(special ? selectedPool[specialCount++ % selectedPool.length] : order[i]);
  }

  // リベンジ出題：スロットの教科に一致する記録だけを、道中最大 2＋ボス最大 1 まで差し込む（難度一致を優先）
  const revengeAt = new Map<number, Question>();
  if (revengeEnabled && revengePool.length > 0) {
    const bankPool = (subject: string): Question[] =>
      FUN_BANK[subject] ?? Object.values(bank).flatMap((b) => b?.[subject] ?? []); // 読み込み済みの全バンクから探す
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
      const isBoss = i >= ROAD;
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
    if (stretchOn && (opts?.allStretch || layout.stretchIndexes.includes(i))) {
      q = stretchQuestion(subject, diff);
      if (q) {
        used.add(q.id);
        usedPrompts.add(q.prompt);
        result.push(toGateQuestion(q, rng, true));
        continue;
      }
    }
    // 受験対策：知識／計算スロットで約 50%（exam ON のときだけ rng を消費）
    if (examMode !== 'none' && !FUN_BANK[subject.id] && rng() < EXAM_MIX_RATE) {
      const key = examBankKey(examMode);
      q = subject.generated ? gen(diff, course, { mode: examMode, tier: examTier }) : key ? fromKeyed(key, subject.id, diff, examTier) : null;
    }
    if (q) {
      // 受験問題を採用済み
    } else if (subject.generated) {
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
        const any = allSubjects.flatMap((s) => bank[course]?.[s.id] ?? []);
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
