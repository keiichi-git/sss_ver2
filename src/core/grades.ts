// 学年・受験・背伸びの共通ルール（純粋 TS。データ側 src/data/courses.ts に依存しない）。
import type { BankKey, BossLevel, CourseId, ExamMode, ExamTier } from './types';

/** 学年の並び順（小1→中3） */
export const COURSE_IDS: readonly CourseId[] = ['e1', 'e2', 'e3', 'e4', 'e5', 'e6', 'j1', 'j2', 'j3'];
export const EXAM_TIERS: readonly ExamTier[] = ['std', 'mid', 'top'];

export const isCourseId = (v: unknown): v is CourseId => typeof v === 'string' && (COURSE_IDS as readonly string[]).includes(v);

/** 旧セーブの学年 ID（'elem4' / 'jr3'）を新 ID へ。新 ID はそのまま。不正は null */
export function migrateCourseId(v: unknown): CourseId | null {
  if (v === 'elem4') return 'e4';
  if (v === 'jr3') return 'j3';
  return isCourseId(v) ? v : null;
}

export const isElementary = (c: CourseId): boolean => c.startsWith('e');

/** ボスプライド（HP）の区分。小学生＝elem／中学生＝jr */
export const bossLevel = (c: CourseId): BossLevel => (isElementary(c) ? 'elem' : 'jr');

/** その学年で選べる受験対策。小4〜6＝junior／中1〜3＝high／小1〜3＝なし */
export function availableExamMode(c: CourseId): ExamMode {
  if (c === 'e4' || c === 'e5' || c === 'e6') return 'junior';
  if (c === 'j1' || c === 'j2' || c === 'j3') return 'high';
  return 'none';
}

/** 受験パックのバンクキー（none は null） */
export const examBankKey = (m: ExamMode): BankKey | null => (m === 'junior' ? 'exam-junior' : m === 'high' ? 'exam-high' : null);

/** 保存値などを実際に有効な受験モードへ（その学年で使えないなら 'none'） */
export function effectiveExamMode(c: CourseId, m: ExamMode | undefined): ExamMode {
  return m !== undefined && m !== 'none' && m === availableExamMode(c) ? m : 'none';
}

/** 1 学年上。j3 は null */
export function nextGrade(c: CourseId): CourseId | null {
  const i = COURSE_IDS.indexOf(c);
  return i >= 0 && i + 1 < COURSE_IDS.length ? COURSE_IDS[i + 1] : null;
}

/**
 * 背伸びの出題元。j3 以外は 1 学年上の学年。
 * j3 は「高校受験・難関」（学年は j3 のまま、受験パック top を使う）。
 */
export function stretchTarget(c: CourseId): { course: CourseId; exam?: { mode: ExamMode; tier: ExamTier } } {
  const n = nextGrade(c);
  return n ? { course: n } : { course: c, exam: { mode: 'high', tier: 'top' } };
}

/** 教科 ID を別学年の教科 ID へ読み替える（算数↔数学・生活→理科）。同名があればそのまま。無ければ null */
export function mapSubject(subject: string, toSubjects: readonly string[]): string | null {
  if (toSubjects.includes(subject)) return subject;
  const alt = subject === '算数' ? '数学' : subject === '数学' ? '算数' : subject === '生活' ? '理科' : null;
  return alt !== null && toSubjects.includes(alt) ? alt : null;
}
