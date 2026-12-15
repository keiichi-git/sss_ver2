// ステップ 2.4a：学年別の遅延読み込み loadQuestionBank（SPEC のみを根拠）
import { describe, expect, it } from 'vitest';
import type { BankKey, CourseId } from '../../src/core/types';
import { loadQuestionBank } from '../../src/data/loader';

const GRADES: CourseId[] = ['e1', 'e2', 'e3', 'e4', 'e5', 'e6', 'j1', 'j2', 'j3'];
const keys = (b: object) => Object.keys(b).sort();
const nonEmpty = (b: Partial<Record<BankKey, Record<string, unknown[]>>>, k: BankKey) => {
  const subjects = Object.values(b[k] ?? {});
  expect(subjects.length, k).toBeGreaterThan(0);
  for (const list of subjects) expect(list.length, k).toBeGreaterThan(0);
};

describe('loadQuestionBank', () => {
  it('現在学年のみ（opts なし／空）', async () => {
    for (const c of GRADES) {
      const a = await loadQuestionBank(c);
      expect(keys(a), c).toEqual([c]);
      nonEmpty(a, c);
      expect(keys(await loadQuestionBank(c, {})), c).toEqual([c]);
      expect(keys(await loadQuestionBank(c, { examMode: 'none', stretchMode: false })), c).toEqual([c]);
    }
  });

  it('背伸び ON で次の学年が加わる', async () => {
    for (let i = 0; i < GRADES.length - 1; i++) {
      const b = await loadQuestionBank(GRADES[i], { stretchMode: true });
      expect(keys(b), GRADES[i]).toEqual([GRADES[i], GRADES[i + 1]].sort());
      nonEmpty(b, GRADES[i]);
      nonEmpty(b, GRADES[i + 1]);
    }
  });

  it('j3 の背伸び ON は exam-high が加わる', async () => {
    const b = await loadQuestionBank('j3', { stretchMode: true });
    expect(keys(b)).toEqual(['exam-high', 'j3']);
    nonEmpty(b, 'exam-high');
  });

  it('受験 ON：junior は exam-junior、high は exam-high が加わる', async () => {
    for (const c of ['e4', 'e5', 'e6'] as CourseId[]) {
      const b = await loadQuestionBank(c, { examMode: 'junior' });
      expect(keys(b), c).toEqual([c, 'exam-junior'].sort());
      nonEmpty(b, 'exam-junior');
    }
    for (const c of ['j1', 'j2', 'j3'] as CourseId[]) {
      const b = await loadQuestionBank(c, { examMode: 'high' });
      expect(keys(b), c).toEqual([c, 'exam-high'].sort());
      nonEmpty(b, 'exam-high');
    }
  });

  it('受験＋背伸び：必要なキーだけ（e6 junior＋背伸び → e6, j1, exam-junior）', async () => {
    const b = await loadQuestionBank('e6', { examMode: 'junior', stretchMode: true });
    expect(keys(b)).toEqual(['e6', 'exam-junior', 'j1']);
    const j = await loadQuestionBank('j3', { examMode: 'high', stretchMode: true });
    expect(keys(j)).toEqual(['exam-high', 'j3']);
  });

  it('その学年で使えない受験モードは無視される（余計なパックを読まない）', async () => {
    expect(keys(await loadQuestionBank('e2', { examMode: 'junior' }))).toEqual(['e2']);
    expect(keys(await loadQuestionBank('j1', { examMode: 'junior' }))).toEqual(['j1']);
  });

  it('2 回呼んでも同じ内容（キャッシュ。問題オブジェクトの中身が一致）', async () => {
    const a = await loadQuestionBank('e5', { examMode: 'junior', stretchMode: true });
    const b = await loadQuestionBank('e5', { examMode: 'junior', stretchMode: true });
    expect(b).toEqual(a);
    for (const k of Object.keys(a) as BankKey[])
      for (const [s, list] of Object.entries(a[k] ?? {})) expect(b[k]?.[s]?.[0]).toBe(list[0]);
  });

  it('各学年が非空で、各 Question の subject が教科キーと一致', async () => {
    for (const c of GRADES) {
      const b = await loadQuestionBank(c);
      nonEmpty(b, c);
      for (const [s, list] of Object.entries(b[c] ?? {})) for (const q of list) expect(q.subject).toBe(s);
    }
  });

  it('受験パックの問題は tier を持つ', async () => {
    const b = await loadQuestionBank('j2', { examMode: 'high' });
    for (const list of Object.values(b['exam-high'] ?? {})) for (const q of list) expect(['std', 'mid', 'top']).toContain(q.tier);
  });
});
