// ステップ 2.4a：学年・受験・背伸びの純粋ヘルパーと学年定義（SPEC「ステップ 2.4a 追加仕様」のみを根拠）
import { describe, expect, it } from 'vitest';
import {
  COURSE_IDS,
  availableExamMode,
  bossLevel,
  effectiveExamMode,
  examBankKey,
  mapSubject,
  migrateCourseId,
  nextGrade,
  stretchTarget,
} from '../../src/core/grades';
import type { CourseId, ExamMode } from '../../src/core/types';
import { COURSES, COURSE_ORDER } from '../../src/data/courses';

const ALL: CourseId[] = ['e1', 'e2', 'e3', 'e4', 'e5', 'e6', 'j1', 'j2', 'j3'];

describe('migrateCourseId', () => {
  it('旧 ID を新 ID へ', () => {
    expect(migrateCourseId('elem4')).toBe('e4');
    expect(migrateCourseId('jr3')).toBe('j3');
  });
  it('新 ID はそのまま', () => {
    for (const c of ALL) expect(migrateCourseId(c)).toBe(c);
  });
  it('不正値は null', () => {
    for (const v of ['', 'e0', 'e7', 'j4', 'elem5', 'E4', null, undefined, 4, {}, [], true])
      expect(migrateCourseId(v)).toBeNull();
  });
});

describe('COURSE_IDS', () => {
  it('小1→中3 の 9 学年', () => {
    expect([...COURSE_IDS]).toEqual(ALL);
  });
});

describe('bossLevel', () => {
  it('小学生＝elem／中学生＝jr', () => {
    for (const c of ['e1', 'e2', 'e3', 'e4', 'e5', 'e6'] as CourseId[]) expect(bossLevel(c)).toBe('elem');
    for (const c of ['j1', 'j2', 'j3'] as CourseId[]) expect(bossLevel(c)).toBe('jr');
  });
});

describe('availableExamMode', () => {
  it('小1〜3＝none／小4〜6＝junior／中1〜3＝high', () => {
    for (const c of ['e1', 'e2', 'e3'] as CourseId[]) expect(availableExamMode(c)).toBe('none');
    for (const c of ['e4', 'e5', 'e6'] as CourseId[]) expect(availableExamMode(c)).toBe('junior');
    for (const c of ['j1', 'j2', 'j3'] as CourseId[]) expect(availableExamMode(c)).toBe('high');
  });
});

describe('effectiveExamMode', () => {
  it('その学年で使える受験モードだけ有効', () => {
    expect(effectiveExamMode('e4', 'junior')).toBe('junior');
    expect(effectiveExamMode('e6', 'junior')).toBe('junior');
    expect(effectiveExamMode('j1', 'high')).toBe('high');
    expect(effectiveExamMode('j3', 'high')).toBe('high');
  });
  it('使えない組み合わせ・none・未指定は none', () => {
    expect(effectiveExamMode('e1', 'junior')).toBe('none');
    expect(effectiveExamMode('e3', 'high')).toBe('none');
    expect(effectiveExamMode('e5', 'high')).toBe('none');
    expect(effectiveExamMode('j2', 'junior')).toBe('none');
    expect(effectiveExamMode('e4', 'none')).toBe('none');
    expect(effectiveExamMode('j3', undefined)).toBe('none');
  });
  it('全学年×全モードの総当たりで availableExamMode と一致したときだけ有効', () => {
    for (const c of ALL)
      for (const m of ['none', 'junior', 'high'] as ExamMode[]) {
        const expected = m !== 'none' && m === availableExamMode(c) ? m : 'none';
        expect(effectiveExamMode(c, m)).toBe(expected);
      }
  });
});

describe('examBankKey', () => {
  it('モード→バンクキー', () => {
    expect(examBankKey('junior')).toBe('exam-junior');
    expect(examBankKey('high')).toBe('exam-high');
    expect(examBankKey('none')).toBeNull();
  });
});

describe('nextGrade', () => {
  it('1 学年上。小6の次は中1', () => {
    expect(nextGrade('e1')).toBe('e2');
    expect(nextGrade('e6')).toBe('j1');
    expect(nextGrade('j1')).toBe('j2');
    expect(nextGrade('j2')).toBe('j3');
  });
  it('j3 は null', () => {
    expect(nextGrade('j3')).toBeNull();
  });
  it('並び順どおりに連鎖する', () => {
    for (let i = 0; i < ALL.length - 1; i++) expect(nextGrade(ALL[i])).toBe(ALL[i + 1]);
  });
});

describe('stretchTarget', () => {
  it('j3 以外は 1 学年上（受験指定なし）', () => {
    for (const c of ALL.filter((x) => x !== 'j3')) {
      const t = stretchTarget(c);
      expect(t.course).toBe(nextGrade(c));
      expect(t.exam).toBeUndefined();
    }
  });
  it('j3 は j3 のまま高校受験・難関', () => {
    expect(stretchTarget('j3')).toEqual({ course: 'j3', exam: { mode: 'high', tier: 'top' } });
  });
});

describe('mapSubject', () => {
  it('同名があればそのまま', () => {
    expect(mapSubject('漢字', ['算数', '漢字', '理科'])).toBe('漢字');
    expect(mapSubject('算数', ['算数', '漢字'])).toBe('算数');
    expect(mapSubject('生活', ['算数', '漢字', '生活'])).toBe('生活');
  });
  it('算数↔数学', () => {
    expect(mapSubject('算数', ['数学', '英語', '理科'])).toBe('数学');
    expect(mapSubject('数学', ['算数', '漢字', '理科'])).toBe('算数');
  });
  it('生活→理科', () => {
    expect(mapSubject('生活', ['算数', '漢字', '理科', '社会'])).toBe('理科');
  });
  it('読み替え不可は null', () => {
    expect(mapSubject('英語', ['算数', '漢字', '理科', '社会'])).toBeNull();
    expect(mapSubject('漢字', ['数学', '英語'])).toBeNull();
    expect(mapSubject('生活', ['算数', '漢字'])).toBeNull();
    expect(mapSubject('ネットミーム', ['算数', '漢字'])).toBeNull();
    expect(mapSubject('理科', ['算数', '漢字', '生活'])).toBeNull();
  });
});

describe('COURSES / COURSE_ORDER（9 学年・教科構成）', () => {
  const ids = (c: CourseId) => COURSES[c].subjects.map((s) => s.id);
  it('COURSE_ORDER は小1→中3', () => {
    expect([...COURSE_ORDER]).toEqual(ALL);
  });
  it('各学年の id・label が揃う', () => {
    const labels = ['小1', '小2', '小3', '小4', '小5', '小6', '中1', '中2', '中3'];
    ALL.forEach((c, i) => {
      expect(COURSES[c].id).toBe(c);
      expect(COURSES[c].label).toBe(labels[i]);
      expect(typeof COURSES[c].hint).toBe('string');
    });
  });
  it('小1〜2：算数・漢字・生活', () => {
    for (const c of ['e1', 'e2'] as CourseId[]) expect(ids(c)).toEqual(['算数', '漢字', '生活']);
  });
  it('小3〜4：算数・漢字・理科・社会', () => {
    for (const c of ['e3', 'e4'] as CourseId[]) expect(ids(c)).toEqual(['算数', '漢字', '理科', '社会']);
  });
  it('小5〜6：算数・漢字・理科・社会・英語', () => {
    for (const c of ['e5', 'e6'] as CourseId[]) expect(ids(c)).toEqual(['算数', '漢字', '理科', '社会', '英語']);
  });
  it('中1〜3：数学・英語・理科・社会・漢字', () => {
    for (const c of ['j1', 'j2', 'j3'] as CourseId[]) expect(ids(c)).toEqual(['数学', '英語', '理科', '社会', '漢字']);
  });
  it('自動生成教科は算数／数学の 1 つだけ', () => {
    for (const c of ALL) {
      const gen = COURSES[c].subjects.filter((s) => s.generated).map((s) => s.id);
      expect(gen).toEqual([bossLevel(c) === 'elem' ? '算数' : '数学']);
    }
  });
});
