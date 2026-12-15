// リベンジ記録（間違えた問題）の更新ロジック（純粋 TS）。仕様は docs/SPEC.md（リベンジ出題）。
import type { GateRecord, Question, RevengeEntry } from './types';
import { MAX_REVENGE_PER_COURSE } from './types';

/**
 * 記録の重複キー。知識系（バンクにある問題）は Question.id、
 * 自動生成問題（算数・数学。毎回 id が変わる）は教科＋問題文から作る正規化キー。
 */
export function revengeKey(
  rec: Pick<GateRecord, 'questionId' | 'subject' | 'prompt'>,
  bankIds?: ReadonlySet<string>,
): string {
  const fromBank = bankIds ? bankIds.has(rec.questionId) : !rec.questionId.startsWith('gen-');
  return fromBank ? rec.questionId : `calc:${rec.subject}:${rec.prompt.replace(/\s+/g, '')}`;
}

/**
 * 今回のプレイ結果でリベンジ記録を更新する（非破壊）。
 * - 不正解：追加（同じキーがあれば missedAt を最新に）。自動生成問題は snapshot を保持。
 * - 正解：同じキーの記録があれば卒業（削除）。
 * - 上限 MAX_REVENGE_PER_COURSE 件を超えたら missedAt の古いものから削除。
 */
export function updateRevengePool(
  pool: readonly RevengeEntry[],
  records: readonly GateRecord[],
  bankQuestions?: readonly Question[],
  now: number = Date.now(),
): RevengeEntry[] {
  const bankIds = bankQuestions ? new Set(bankQuestions.map((q) => q.id)) : undefined;
  let next: RevengeEntry[] = [...pool];
  for (const rec of records) {
    const key = revengeKey(rec, bankIds);
    next = next.filter((e) => e.id !== key);
    if (rec.isCorrect) continue; // 1 回正解で卒業
    const entry: RevengeEntry = {
      id: key,
      subject: rec.subject,
      topic: rec.topic,
      difficulty: rec.difficulty,
      missedAt: now,
    };
    if (key.startsWith('calc:')) {
      entry.snapshot = { prompt: rec.prompt, correct: rec.correct, distractors: rec.chosen ? [rec.chosen] : [] };
    }
    next.push(entry);
  }
  if (next.length > MAX_REVENGE_PER_COURSE) {
    next = [...next].sort((a, b) => a.missedAt - b.missedAt).slice(-MAX_REVENGE_PER_COURSE);
  }
  return next;
}
