import { Question } from '../../../core/types';
import { ELEM2_KANJI } from './kanji';
import { ELEM2_LIFE } from './life';

export const E2_BANK: Record<string, Question[]> = {
  漢字: ELEM2_KANJI,
  生活: ELEM2_LIFE,
};

export default E2_BANK;
