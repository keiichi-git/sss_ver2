import { describe, expect, it } from 'vitest';
import { compareResults, summarizeGame } from '../../src/core/history';
import type { GameState, GateRecord } from '../../src/core/types';
import { makeResult, normalGates } from './helpers';

const rec = (subject: string, isCorrect: boolean, i = 0): GateRecord => ({
  questionId: `q-${subject}-${i}`,
  subject,
  topic: 't',
  prompt: 'p',
  correct: 'a',
  chosen: isCorrect ? 'a' : 'b',
  isCorrect,
  difficulty: 'normal',
});

const state = (over: Partial<GameState>): GameState => ({
  course: 'elem4',
  stageId: 'medieval-2',
  weakness: 'ミックス',
  questions: normalGates(10),
  gateIndex: 10,
  crowd: 42,
  combo: 0,
  maxCombo: 4,
  correctCount: 4,
  wisdomLevel: 3,
  phase: 'cleared',
  records: [],
  bossHp: 0,
  bossMaxHp: 150,
  rank: 'A',
  shieldActive: false,
  ...over,
});

describe('summarizeGame', () => {
  const records = [
    rec('漢字', true, 1),
    rec('漢字', false, 2),
    rec('漢字', true, 3),
    rec('理科', true, 4),
    rec('理科', true, 5),
    rec('社会', false, 6),
  ];
  const r = summarizeGame(state({ records }), 'ミックス', 12345);

  it('基本項目', () => {
    expect(r.course).toBe('elem4');
    expect(r.genre).toBe('ミックス');
    expect(r.playedAt).toBe(12345);
    expect(r.cleared).toBe(true);
    expect(r.rank).toBe('A');
    expect(r.remaining).toBe(42);
    expect(r.maxCombo).toBe(4);
  });
  it('stageId と wisdomLevel が入る', () => {
    expect(r.stageId).toBe('medieval-2');
    expect(r.wisdomLevel).toBe(3);
    const r2 = summarizeGame(state({ stageId: 'medieval-5', wisdomLevel: 4 }), 'ミックス', 1);
    expect(r2.stageId).toBe('medieval-5');
    expect(r2.wisdomLevel).toBe(4);
  });
  it('全体の出題数・正解数・正答率', () => {
    expect(r.asked).toBe(6);
    expect(r.correct).toBe(4);
    expect(r.accuracy).toBeCloseTo(4 / 6, 6);
  });
  it('subject 別集計', () => {
    const by = Object.fromEntries(r.subjects.map((s) => [s.subject, s]));
    expect(r.subjects).toHaveLength(3);
    expect(by['漢字']).toMatchObject({ asked: 3, correct: 2 });
    expect(by['理科']).toMatchObject({ asked: 2, correct: 2 });
    expect(by['社会']).toMatchObject({ asked: 1, correct: 0 });
  });
  it('gameover では cleared=false', () => {
    const g = summarizeGame(
      state({ phase: 'gameover', crowd: 0, rank: 'C', records: [rec('漢字', false)] }),
      '漢字',
      1,
    );
    expect(g.cleared).toBe(false);
    expect(g.remaining).toBe(0);
    expect(g.rank).toBe('C');
    expect(g.accuracy).toBe(0);
  });
  it('jr3 コースでも course が反映される', () => {
    expect(summarizeGame(state({ course: 'jr3', records }), '英語', 1).course).toBe('jr3');
  });
  it('非破壊', () => {
    const s = state({ records });
    const snap = structuredClone(s);
    summarizeGame(s, 'ミックス', 1);
    expect(s).toEqual(snap);
  });
});

describe('compareResults', () => {
  const cur = makeResult({
    accuracy: 0.8,
    remaining: 30,
    subjects: [
      { subject: '漢字', asked: 4, correct: 3 }, // 0.75
      { subject: '理科', asked: 4, correct: 1 }, // 0.25
      { subject: '社会', asked: 2, correct: 1 }, // 0.5
      { subject: '算数', asked: 2, correct: 2 }, // 1.0 (前回なし)
    ],
  });
  const prev = makeResult({
    accuracy: 0.6,
    remaining: 20,
    subjects: [
      { subject: '漢字', asked: 4, correct: 1 }, // 0.25
      { subject: '理科', asked: 4, correct: 3 }, // 0.75
      { subject: '社会', asked: 2, correct: 1 }, // 0.5
    ],
  });

  it('改善・悪化・同じ・新規の判定と差分%', () => {
    const c = compareResults(cur, prev);
    expect(c.hasPrevious).toBe(true);
    const by = Object.fromEntries(c.subjects.map((s) => [s.subject, s]));
    expect(by['漢字']).toMatchObject({ kind: 'improved', current: 0.75, previous: 0.25, diffPercent: 50 });
    expect(by['理科']).toMatchObject({ kind: 'declined', current: 0.25, previous: 0.75, diffPercent: -50 });
    expect(by['社会']).toMatchObject({ kind: 'same', diffPercent: 0 });
    expect(by['算数']).toMatchObject({ kind: 'new', current: 1, previous: null, diffPercent: null });
  });
  it('全体正答率差と残存人数差', () => {
    const c = compareResults(cur, prev);
    expect(c.accuracyDiffPercent).toBe(20);
    expect(c.remainingDiff).toBe(10);
  });
  it('悪化側の全体差は負', () => {
    const c = compareResults(prev, cur);
    expect(c.accuracyDiffPercent).toBe(-20);
    expect(c.remainingDiff).toBe(-10);
  });
  it('diffPercent は round((cur-prev)*100)', () => {
    const a = makeResult({ subjects: [{ subject: '漢字', asked: 3, correct: 2 }] }); // .6667
    const b = makeResult({ subjects: [{ subject: '漢字', asked: 3, correct: 1 }] }); // .3333
    const c = compareResults(a, b);
    expect(c.subjects[0].diffPercent).toBe(Math.round((2 / 3 - 1 / 3) * 100));
    expect(c.subjects[0].kind).toBe('improved');
  });
  it('初回（previous=null）', () => {
    const c = compareResults(cur, null);
    expect(c.hasPrevious).toBe(false);
    expect(c.accuracyDiffPercent).toBeNull();
    expect(c.remainingDiff).toBeNull();
    expect(c.subjects).toHaveLength(4);
    for (const s of c.subjects) {
      expect(s.kind).toBe('new');
      expect(s.previous).toBeNull();
      expect(s.diffPercent).toBeNull();
    }
  });
  it('入力を破壊しない', () => {
    const a = structuredClone(cur);
    const b = structuredClone(prev);
    compareResults(cur, prev);
    expect(cur).toEqual(a);
    expect(prev).toEqual(b);
  });
});
