import { describe, expect, it } from 'vitest';
import { hasWeakSubject, joinGenre, splitGenre, weakSubjectIds } from '../../src/core/genreSel';
import { bonusMultiplier } from '../../src/core/game';
import { buildQuestionSet } from '../../src/core/questions';
import { mulberry32 } from '../../src/core/rng';
import { MIX_GENRE } from '../../src/core/types';
import { QUESTION_BANK } from '../../src/data/index';

describe('弱点の複数選択（genre 文字列）', () => {
  it('split / join が往復し、ぜんぶ弱点は空配列', () => {
    expect(splitGenre(MIX_GENRE)).toEqual([]);
    expect(splitGenre('漢字+雑学')).toEqual(['漢字', '雑学']);
    expect(joinGenre([])).toBe(MIX_GENRE);
    expect(joinGenre(['漢字', '雑学'])).toBe('漢字+雑学');
  });
  it('お遊びは弱点に数えない（倍率は弱点を 1 つ以上選んだときだけ ×2）', () => {
    expect(weakSubjectIds('漢字+雑学')).toEqual(['漢字']);
    expect(hasWeakSubject('雑学')).toBe(false);
    expect(hasWeakSubject(MIX_GENRE)).toBe(false);
    expect(bonusMultiplier('雑学')).toBe(1.5);
    expect(bonusMultiplier(MIX_GENRE)).toBe(1.5);
    expect(bonusMultiplier('漢字')).toBe(2);
    expect(bonusMultiplier('漢字+雑学')).toBe(2);
  });
  it('無効な ID だけなら 未選択と同じ（クラッシュしない）', () => {
    expect(buildQuestionSet('elem4', 'ない+ぞ', QUESTION_BANK, mulberry32(1), true)).toHaveLength(10);
  });
});
