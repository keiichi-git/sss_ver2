import { describe, expect, it } from 'vitest';
import { FUN_BANK, FUN_GENRES, MEME_GENRE, TRIVIA_GENRE, isFunGenre } from '../../src/data/fun/index';

/** 子ども向け健全コンテンツ原則の health-check 用 NG ワード（暴力・性・差別・不適切スラングの代表例） */
const NG_WORDS = [
  '殺す', '殺せ', 'ぶっ殺', '死ね', '自殺', '虐殺', 'おっぱい',
  'レイプ', 'セックス', 'エロ', 'ちんこ', 'チンコ', '淫乱',
  'キチガイ', 'ガイジ', 'ニガー', '死んじまえ', 'バカ野郎', 'クタバレ', 'ファック', 'ビッチ', 'ちんぽ',
];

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
    it('30問以上（normal 20以上・hard 8以上）', () => {
      expect(qs.length).toBeGreaterThanOrEqual(30);
      expect(qs.filter((q) => q.difficulty === 'normal').length).toBeGreaterThanOrEqual(20);
      expect(qs.filter((q) => q.difficulty === 'hard').length).toBeGreaterThanOrEqual(8);
    });
    it('id が一意・prompt も一意', () => {
      expect(new Set(qs.map((q) => q.id)).size).toBe(qs.length);
      expect(new Set(qs.map((q) => q.prompt)).size).toBe(qs.length);
    });
    it('subject がジャンル名と一致', () => {
      for (const q of qs) expect(q.subject).toBe(genre);
    });
    it('誤答は 2〜4 個で正解を含まず、重複なし。長さ上限内', () => {
      for (const q of qs) {
        const label = `${q.id} ${q.prompt}`;
        expect(q.distractors.length, label).toBeGreaterThanOrEqual(2);
        expect(q.distractors.length, label).toBeLessThanOrEqual(4);
        expect(q.distractors, label).not.toContain(q.correct);
        expect(new Set(q.distractors).size, label).toBe(q.distractors.length);
        expect(q.prompt.length, label).toBeGreaterThan(0);
        expect(q.prompt.length, label).toBeLessThanOrEqual(25);
        expect(q.correct.length, label).toBeGreaterThan(0);
        expect(q.correct.length, label).toBeLessThanOrEqual(15);
        for (const d of q.distractors) expect(d.length, label).toBeLessThanOrEqual(15);
      }
    });
    it('健全性 health-check：問題文・選択肢・topic に NG ワードを含まない', () => {
      expect(NG_WORDS.length).toBeGreaterThanOrEqual(15);
      for (const q of qs) {
        const text = [q.prompt, q.correct, q.topic, ...q.distractors].join('\n');
        for (const w of NG_WORDS) expect(text.includes(w), `NG ワード「${w}」: ${q.id} ${q.prompt}`).toBe(false);
      }
    });
  });
}

describe('既存 ID の維持', () => {
  it('meme-01 / trivia-01 が残っている', () => {
    expect(FUN_BANK[MEME_GENRE]?.[0]?.id).toBe('meme-01');
    expect(FUN_BANK[TRIVIA_GENRE]?.[0]?.id).toBe('trivia-01');
  });
});

describe('ネットミーム必須収録', () => {
  const qs = FUN_BANK[MEME_GENRE] ?? [];
  // 健全化（暴力的な作品ネタの差し替え）で削除されうるため、残っている場合のみ正解を検証
  it('俺の名前を言ってみろ！ が残っていれば → ジャギ', () => {
    const q = qs.find((x) => x.prompt.includes('俺の名前を言ってみろ！'));
    if (q) expect(q.correct).toBe('ジャギ');
  });
  it('ACの新作 → アーマードコア', () => {
    const q = qs.find((x) => x.prompt.includes('AC'));
    expect(q?.correct).toBe('アーマードコア');
  });
});
