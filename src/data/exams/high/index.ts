import { Question } from '../../../core/types';
import { HIGH_ENGLISH } from './english';
import { HIGH_KANJI } from './kanji';
import { HIGH_SCIENCE } from './science';
import { HIGH_SOCIAL } from './social';

/** 高校受験パックの問題バンク（数学は自動生成のため含めない） */
export const HIGH_BANK: Record<string, Question[]> = {
  英語: HIGH_ENGLISH,
  理科: HIGH_SCIENCE,
  社会: HIGH_SOCIAL,
  漢字: HIGH_KANJI,
};

export default HIGH_BANK;
