import { Question } from '../../../core/types';
import { JR1_ENGLISH } from './english';
import { JR1_SCIENCE } from './science';
import { JR1_SOCIAL } from './social';
import { JR1_KANJI } from './kanji';

export const J1_BANK: Record<string, Question[]> = {
  英語: JR1_ENGLISH,
  理科: JR1_SCIENCE,
  社会: JR1_SOCIAL,
  漢字: JR1_KANJI,
};

export default J1_BANK;
