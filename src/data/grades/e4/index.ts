import { Question } from '../../../core/types';
import { ELEM4_KANJI } from './kanji';
import { ELEM4_SCIENCE } from './science';
import { ELEM4_SOCIAL } from './social';

export const E4_BANK: Record<string, Question[]> = {
  漢字: ELEM4_KANJI,
  理科: ELEM4_SCIENCE,
  社会: ELEM4_SOCIAL,
};

export default E4_BANK;
