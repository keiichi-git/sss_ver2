import { Question } from '../../../core/types';
import { ELEM6_KANJI } from './kanji';
import { ELEM6_SCIENCE } from './science';
import { ELEM6_SOCIAL } from './social';
import { ELEM6_ENGLISH } from './english';

export const E6_BANK: Record<string, Question[]> = {
  漢字: ELEM6_KANJI,
  理科: ELEM6_SCIENCE,
  社会: ELEM6_SOCIAL,
  英語: ELEM6_ENGLISH,
};

export default E6_BANK;
