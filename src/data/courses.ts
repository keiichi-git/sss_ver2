// コース定義（ロジックへベタ書きしない）。
import type { CourseDef, CourseId } from '../core/types';

export const COURSES: Record<CourseId, CourseDef> = {
  elem4: {
    id: 'elem4',
    label: '小学4年',
    subjects: [
      { id: '算数', generated: true },
      { id: '漢字', generated: false },
      { id: '理科', generated: false },
      { id: '社会', generated: false },
    ],
    bossHp: 35,
  },
  jr3: {
    id: 'jr3',
    label: '中学総まとめ',
    subjects: [
      { id: '数学', generated: true },
      { id: '英語', generated: false },
      { id: '理科', generated: false },
      { id: '社会', generated: false },
      { id: '漢字', generated: false },
    ],
    bossHp: 40,
  },
};

export const COURSE_ORDER: CourseId[] = ['elem4', 'jr3'];
