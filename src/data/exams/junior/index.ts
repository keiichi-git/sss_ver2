import { Question } from '../../../core/types';
import { JUNIOR_KANJI } from './kanji';
import { JUNIOR_SCIENCE } from './science';
import { JUNIOR_SOCIAL } from './social';

/** 中学受験パックの問題バンク（算数は自動生成のため含めない） */
export const JUNIOR_BANK: Record<string, Question[]> = {
  漢字: JUNIOR_KANJI,
  理科: JUNIOR_SCIENCE,
  社会: JUNIOR_SOCIAL,
};

export default JUNIOR_BANK;
