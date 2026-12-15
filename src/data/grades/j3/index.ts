import { Question } from '../../../core/types';
import { JR3_ENGLISH } from './english';
import { JR3_KANJI } from './kanji';
import { JR3_SCIENCE } from './science';
import { JR3_SOCIAL } from './social';

/** 中学3年の問題バンク（算数/数学は自動生成のため含めない） */
export const J3_BANK: Record<string, Question[]> = {
  英語: JR3_ENGLISH,
  理科: JR3_SCIENCE,
  社会: JR3_SOCIAL,
  漢字: JR3_KANJI,
};

export default J3_BANK;
