// 学年別・受験パックの遅延読み込み（動的 import() でチャンク分割＋モジュール単位キャッシュ）。
import type { BankKey, CourseId, ExamMode, Question, QuestionBank } from '../core/types';
import { effectiveExamMode, examBankKey, stretchTarget } from '../core/grades';

type Bank = Record<string, Question[]>;
type Loader = () => Promise<{ default: Bank }>;

const LOADERS: Record<BankKey, Loader> = {
  e1: () => import('./grades/e1'),
  e2: () => import('./grades/e2'),
  e3: () => import('./grades/e3'),
  e4: () => import('./grades/e4'),
  e5: () => import('./grades/e5'),
  e6: () => import('./grades/e6'),
  j1: () => import('./grades/j1'),
  j2: () => import('./grades/j2'),
  j3: () => import('./grades/j3'),
  'exam-junior': () => import('./exams/junior'),
  'exam-high': () => import('./exams/high'),
};

const cache = new Map<BankKey, Promise<Bank>>();

/** 1 つのバンクを読み込む（キャッシュ付き。失敗時はキャッシュを捨てて再試行可能に） */
export function loadBank(key: BankKey): Promise<Bank> {
  let p = cache.get(key);
  if (!p) {
    p = LOADERS[key]().then((m) => m.default);
    p.catch(() => cache.delete(key));
    cache.set(key, p);
  }
  return p;
}

export interface LoadOptions {
  examMode?: ExamMode;
  stretchMode?: boolean;
}

/** バンクキーの一覧（現在学年＋背伸び先＋受験パック。重複なし） */
export function requiredBankKeys(course: CourseId, opts: LoadOptions = {}): BankKey[] {
  const keys = new Set<BankKey>([course]);
  const addExam = (m: ExamMode | undefined): void => {
    const k = m ? examBankKey(m) : null;
    if (k) keys.add(k);
  };
  if (opts.stretchMode) {
    const t = stretchTarget(course);
    keys.add(t.course);
    addExam(t.exam?.mode);
  }
  addExam(effectiveExamMode(course, opts.examMode));
  return [...keys];
}

/** 現在学年＋（背伸び ON なら背伸び先）＋（受験 ON なら受験パック）だけを読み込む */
export async function loadQuestionBank(course: CourseId, opts: LoadOptions = {}): Promise<QuestionBank> {
  const keys = requiredBankKeys(course, opts);
  const banks = await Promise.all(keys.map((k) => loadBank(k)));
  const out: QuestionBank = {};
  keys.forEach((k, i) => {
    out[k] = banks[i];
  });
  return out;
}
