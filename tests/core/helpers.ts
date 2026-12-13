import type { Difficulty, GateQuestion, PlayResult, Side, SubjectStat } from '../../src/core/types';

/** テスト用ゲート。correctSide を指定、correct/誤答は固定文字列。 */
export function makeGate(
  i: number,
  difficulty: Difficulty = 'normal',
  correctSide: Side = 'left',
  subject = '漢字',
): GateQuestion {
  const correct = `正${i}`;
  const wrong = `誤${i}`;
  return {
    id: `t-${i}`,
    subject,
    topic: 'テスト用',
    prompt: `問題${i}`,
    difficulty,
    left: correctSide === 'left' ? correct : wrong,
    right: correctSide === 'left' ? wrong : correct,
    correctSide,
    correct,
  };
}

/** 10問（index 4, 8 が hard）。 */
export function standardGates(subject = '漢字'): GateQuestion[] {
  return Array.from({ length: 10 }, (_, i) =>
    makeGate(i, i === 4 || i === 8 ? 'hard' : 'normal', 'left', subject),
  );
}

/** 全部 hard の n 問。 */
export function hardGates(n: number): GateQuestion[] {
  return Array.from({ length: n }, (_, i) => makeGate(i, 'hard'));
}

/** 全部 normal の n 問。 */
export function normalGates(n: number): GateQuestion[] {
  return Array.from({ length: n }, (_, i) => makeGate(i, 'normal'));
}

export function makeResult(over: Partial<PlayResult> = {}): PlayResult {
  const subjects: SubjectStat[] = over.subjects ?? [{ subject: '漢字', asked: 10, correct: 5 }];
  return {
    course: 'elem4',
    genre: 'ミックス',
    playedAt: 1000,
    cleared: true,
    rank: 'B',
    remaining: 20,
    maxCombo: 3,
    asked: 10,
    correct: 5,
    accuracy: 0.5,
    ...over,
    subjects,
  };
}
