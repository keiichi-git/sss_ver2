import { Question } from '../../../core/types';
import { JR2_ENGLISH } from './english';
import { JR2_SCIENCE } from './science';
import { JR2_SOCIAL } from './social';
import { JR2_KANJI } from './kanji';

export const J2_BANK: Record<string, Question[]> = {
  英語: JR2_ENGLISH,
  理科: JR2_SCIENCE,
  社会: JR2_SOCIAL,
  漢字: JR2_KANJI,
};

export default J2_BANK;
