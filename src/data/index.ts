// 問題バンクの集約。
import type { Question, QuestionBank } from '../core/types';
import { ELEM4_KANJI } from './elem4/kanji';
import { ELEM4_SCIENCE } from './elem4/science';
import { ELEM4_SOCIAL } from './elem4/social';
import { JR3_ENGLISH } from './jr3/english';
import { JR3_KANJI } from './jr3/kanji';
import { JR3_SCIENCE } from './jr3/science';
import { JR3_SOCIAL } from './jr3/social';

const EMPTY: Question[] = [];

export const QUESTION_BANK: QuestionBank = {
  elem4: {
    算数: EMPTY, // 自動生成
    漢字: ELEM4_KANJI,
    理科: ELEM4_SCIENCE,
    社会: ELEM4_SOCIAL,
  },
  jr3: {
    数学: EMPTY, // 自動生成
    英語: JR3_ENGLISH,
    理科: JR3_SCIENCE,
    社会: JR3_SOCIAL,
    漢字: JR3_KANJI,
  },
};

export { COURSES, COURSE_ORDER } from './courses';
