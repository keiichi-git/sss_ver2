import { Question } from '../../../core/types';
import { ELEM3_KANJI } from './kanji';
import { ELEM3_SCIENCE } from './science';
import { ELEM3_SOCIAL } from './social';

export const E3_BANK: Record<string, Question[]> = {
  漢字: ELEM3_KANJI,
  理科: ELEM3_SCIENCE,
  社会: ELEM3_SOCIAL,
};

export default E3_BANK;
