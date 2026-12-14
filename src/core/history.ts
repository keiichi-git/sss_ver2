// 1 プレイの集計と前回比較（純粋 TS）。
import type {
  ComparisonResult,
  GameState,
  PlayResult,
  SubjectChange,
  SubjectStat,
} from './types';

export function summarizeGame(state: GameState, genre: string, playedAt: number): PlayResult {
  const map = new Map<string, SubjectStat>();
  let correct = 0;
  for (const r of state.records) {
    let s = map.get(r.subject);
    if (!s) {
      s = { subject: r.subject, asked: 0, correct: 0 };
      map.set(r.subject, s);
    }
    s.asked += 1;
    if (r.isCorrect) {
      s.correct += 1;
      correct += 1;
    }
  }
  const asked = state.records.length;
  return {
    course: state.course,
    genre,
    stageId: state.stageId,
    wisdomLevel: state.wisdomLevel,
    playedAt,
    cleared: state.phase === 'cleared',
    rank: state.rank ?? 'C',
    remaining: state.crowd,
    maxCombo: state.maxCombo,
    asked,
    correct,
    accuracy: asked > 0 ? correct / asked : 0,
    subjects: [...map.values()],
  };
}

const pct = (cur: number, prev: number): number => {
  const d = Math.round((cur - prev) * 100);
  return d === 0 ? 0 : d; // -0 を避ける
};

export function compareResults(current: PlayResult, previous: PlayResult | null): ComparisonResult {
  const subjects: SubjectChange[] = current.subjects.map((s) => {
    const cur = s.asked > 0 ? s.correct / s.asked : 0;
    const prevStat = previous?.subjects.find((p) => p.subject === s.subject && p.asked > 0);
    if (!previous || !prevStat) {
      return { subject: s.subject, kind: 'new', current: cur, previous: null, diffPercent: null };
    }
    const prev = prevStat.correct / prevStat.asked;
    const diff = pct(cur, prev);
    return {
      subject: s.subject,
      kind: diff > 0 ? 'improved' : diff < 0 ? 'declined' : 'same',
      current: cur,
      previous: prev,
      diffPercent: diff,
    };
  });
  return {
    hasPrevious: previous !== null,
    subjects,
    accuracyDiffPercent: previous ? pct(current.accuracy, previous.accuracy) : null,
    remainingDiff: previous ? current.remaining - previous.remaining : null,
  };
}
