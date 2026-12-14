import { describe, expect, it } from 'vitest';
import { buildQuestionSet } from '../../src/core/questions';
import { joinGenre, splitGenre } from '../../src/core/genreSel';
import { mulberry32 } from '../../src/core/rng';
import { MIX_GENRE } from '../../src/core/types';
import { QUESTION_BANK } from '../../src/data/index';

const seeds = Array.from({ length: 30 }, (_, i) => i + 1);

describe('弱点の複数選択（genre 文字列）', () => {
  it('split / join が往復し、ぜんぶ弱点は空配列', () => {
    expect(splitGenre(MIX_GENRE)).toEqual([]);
    expect(splitGenre('漢字+雑学')).toEqual(['漢字', '雑学']);
    expect(joinGenre([])).toBe(MIX_GENRE);
    expect(joinGenre(['漢字', '雑学'])).toBe('漢字+雑学');
  });

  it('通常モード：⚡ゲート(3,6)は選んだ分野のどれか（教科＋お遊びの併用可）', () => {
    for (const s of seeds) {
      const set = buildQuestionSet('elem4', '漢字+ネットミーム', QUESTION_BANK, mulberry32(s), false);
      expect(['漢字', 'ネットミーム']).toContain(set[3].subject);
      expect(['漢字', 'ネットミーム']).toContain(set[6].subject);
      expect(set[3].subject).not.toBe(set[6].subject);
    }
  });

  it('集中モード：10問すべてが選んだ分野のみ', () => {
    for (const s of seeds) {
      const set = buildQuestionSet('jr3', '英語+理科+雑学', QUESTION_BANK, mulberry32(s), true);
      expect(set).toHaveLength(10);
      for (const g of set) expect(['英語', '理科', '雑学']).toContain(g.subject);
    }
  });

  it('無効な ID だけなら ぜんぶ弱点 と同じ（クラッシュしない）', () => {
    expect(buildQuestionSet('elem4', 'ない+ぞ', QUESTION_BANK, mulberry32(1), true)).toHaveLength(10);
  });
});
