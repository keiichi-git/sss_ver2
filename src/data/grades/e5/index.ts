import { Question } from '../../../core/types';
import { ELEM5_KANJI } from './kanji';
import { ELEM5_SCIENCE } from './science';
import { ELEM5_SOCIAL } from './social';
import { ELEM5_ENGLISH } from './english';

export const E5_BANK: Record<string, Question[]> = {
  漢字: ELEM5_KANJI,
  理科: ELEM5_SCIENCE,
  社会: ELEM5_SOCIAL,
  英語: ELEM5_ENGLISH,
};

export default E5_BANK;
