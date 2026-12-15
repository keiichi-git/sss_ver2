import { describe, expect, it } from 'vitest';
import { expandDict, pickDistractors } from '../../src/data/dict/helpers';

describe('辞書展開ヘルパー', () => {
  const pool = ['H2O', 'CO2', 'NaCl', 'O2', 'H2', 'NH3'];
  it('誤答は正解・重複を含まず指定数', () => {
    for (let s = 0; s < 20; s++) {
      const d = pickDistractors('H2O', pool, 3, s);
      expect(d).toHaveLength(3);
      expect(d).not.toContain('H2O');
      expect(new Set(d).size).toBe(3);
    }
  });
  it('avoid を除外する', () => {
    const d = pickDistractors('H2O', pool, 3, 1, ['CO2', 'NaCl']);
    expect(d).not.toContain('CO2');
    expect(d).not.toContain('NaCl');
  });
  it('決定的（同じ入力で同じ結果）', () => {
    expect(pickDistractors('O2', pool, 2, 4)).toEqual(pickDistractors('O2', pool, 2, 4));
  });
  it('候補不足はエラー', () => {
    expect(() => pickDistractors('a', ['a', 'b'], 2, 0)).toThrow();
  });
  it('expandDict：明示 wrong を優先、なければプールから', () => {
    const rows = expandDict(
      [
        { prompt: '水の化学式は？', correct: 'H2O', wrong: ['HO2', 'H2O2'] },
        { prompt: '食塩の化学式は？', correct: 'NaCl' },
      ],
      { pool },
    );
    expect(rows[0][2]).toEqual(['HO2', 'H2O2']);
    expect(rows[1][2]).toHaveLength(3);
    expect(rows[1][2]).not.toContain('NaCl');
  });
});
