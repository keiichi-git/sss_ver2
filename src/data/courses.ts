// 学年定義（ロジックへベタ書きしない）。学習指導要領（平成29・30年告示）に沿った教科構成。
import type { CourseDef, CourseId, SubjectDef } from '../core/types';

const s = (id: string, generated = false): SubjectDef => ({ id, generated });

const E12 = [s('算数', true), s('漢字'), s('生活')];
const E34 = [s('算数', true), s('漢字'), s('理科'), s('社会')];
const E56 = [s('算数', true), s('漢字'), s('理科'), s('社会'), s('英語')];
const J = [s('数学', true), s('英語'), s('理科'), s('社会'), s('漢字')];

const def = (id: CourseId, label: string, subjects: SubjectDef[], hint = ''): CourseDef => ({ id, label, hint, subjects });

export const COURSES: Record<CourseId, CourseDef> = {
  e1: def('e1', '小1', E12),
  e2: def('e2', '小2', E12),
  e3: def('e3', '小3', E34),
  e4: def('e4', '小4', E34),
  e5: def('e5', '小5', E56),
  e6: def('e6', '小6', E56),
  j1: def('j1', '中1', J),
  j2: def('j2', '中2', J),
  j3: def('j3', '中3', J),
};

export const COURSE_ORDER: CourseId[] = ['e1', 'e2', 'e3', 'e4', 'e5', 'e6', 'j1', 'j2', 'j3'];
