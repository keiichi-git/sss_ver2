// コース定義（ロジックへベタ書きしない）。
import type { CourseDef, CourseId } from '../core/types';

export const COURSES: Record<CourseId, CourseDef> = {
  elem4: {
    id: 'elem4',
    label: 'みならい',
    hint: '小4めやす',
    subjects: [
      { id: '算数', generated: true },
      { id: '漢字', generated: false },
      { id: '理科', generated: false },
      { id: '社会', generated: false },
    ],
  },
  jr3: {
    id: 'jr3',
    label: 'たつじん',
    hint: '中学めやす',
    subjects: [
      { id: '数学', generated: true },
      { id: '英語', generated: false },
      { id: '理科', generated: false },
      { id: '社会', generated: false },
      { id: '漢字', generated: false },
    ],
  },
};

export const COURSE_ORDER: CourseId[] = ['elem4', 'jr3'];
