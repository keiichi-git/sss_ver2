import { describe, expect, it } from 'vitest';
import {
  FUN_BANK,
  FUN_GENRES,
  MEME_GENRE,
  TRIVIA_GENRE,
  isFunGenre,
} from '../../src/data/fun/index';

describe('お遊び分野の定義', () => {
  it('ジャンル名と判定', () => {
    expect(MEME_GENRE).toBe('ネットミーム');
    expect(TRIVIA_GENRE).toBe('雑学');
    expect(FUN_GENRES).toContain(MEME_GENRE);
    expect(FUN_GENRES).toContain(TRIVIA_GENRE);
    expect(isFunGenre('ネットミーム')).toBe(true);
    expect(isFunGenre('雑学')).toBe(true);
    expect(isFunGenre('漢字')).toBe(false);
    expect(isFunGenre('ミックス')).toBe(false);
  });
});

for (const genre of [MEME_GENRE, TRIVIA_GENRE]) {
  describe(`FUN_BANK[${genre}]`, () => {
    const qs = FUN_BANK[genre] ?? [];
    it('20問以上（normal 14以上・hard 6以上）', () => {
      expect(qs.length).toBeGreaterThanOrEqual(20);
      expect(qs.filter((q) => q.difficulty === 'normal').length).toBeGreaterThanOrEqual(14);
      expect(qs.filter((q) => q.difficulty === 'hard').length).toBeGreaterThanOrEqual(6);
    });
    it('id が一意', () => {
      expect(new Set(qs.map((q) => q.id)).size).toBe(qs.length);
    });
    it('subject がジャンル名と一致', () => {
      for (const q of qs) expect(q.subject).toBe(genre);
    });
    it('誤答は 2〜3 個で正解を含まず、重複なし', () => {
      for (const q of qs) {
        expect(q.distractors.length).toBeGreaterThanOrEqual(2);
        expect(q.distractors.length).toBeLessThanOrEqual(3);
        expect(q.distractors).not.toContain(q.correct);
        expect(new Set(q.distractors).size).toBe(q.distractors.length);
        expect(q.prompt.length).toBeGreaterThan(0);
        expect(q.correct.length).toBeGreaterThan(0);
      }
    });
  });
}

describe('ネットミーム必須収録', () => {
  const qs = FUN_BANK[MEME_GENRE] ?? [];
  it('俺の名前を言ってみろ！ → ジャギ', () => {
    const q = qs.find((x) => x.prompt.includes('俺の名前を言ってみろ！'));
    expect(q?.correct).toBe('ジャギ');
  });
  it('ACの新作 → アーマードコア', () => {
    const q = qs.find((x) => x.prompt.includes('AC'));
    expect(q?.correct).toBe('アーマードコア');
  });
});
