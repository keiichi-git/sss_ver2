// ステップ 2.6.1：全問題データの自動品質ガード（横断 ID 一意・重複・文字数・健全性 NG ワード）
import { describe, expect, it } from 'vitest';
import type { Question } from '../../src/core/types';
import { QUESTION_BANK } from '../../src/data/allBanks';
import { FUN_BANK } from '../../src/data/fun/index';

const all: [string, Question][] = [];
for (const [k, subj] of Object.entries(QUESTION_BANK))
  for (const [s, list] of Object.entries(subj)) for (const q of list) all.push([`${k}/${s}`, q]);
for (const [g, list] of Object.entries(FUN_BANK)) for (const q of list) all.push([`fun/${g}`, q]);

/** 健全性ブロックリスト（子ども向け。暴力・性・差別・不適切スラングの基本語） */
const NG_WORDS = [
  '殺す', '殺し', '殺人', '死ね', '死んで', 'しね', 'ころす', '自殺', '殴', '暴力', '虐待', '血まみれ', '拷問', '爆破',
  'エロ', 'セックス', 'ちんこ', 'うんこ', 'おっぱい', '裸体', '全裸', '性行為', '下ネタ', 'ポルノ', '風俗',
  'バカ野郎', 'バカだ', 'バカ！', '馬鹿', 'アホ！', 'アホだ', 'クズ野郎', 'デブ！', 'デブだ', 'ハゲ頭', 'キモい', 'うざい', 'ウザい', 'くたばれ', 'ガイジ', 'ジャップ', 'チョン',
  '障害者', 'きちがい', 'めくら', 'つんぼ', '乞食', 'オカマ', 'ニガー',
];
/** 英語の NG 語（単語境界で判定。skill・Essex などの誤検出を避ける） */
const NG_EN = /\b(fuck\w*|shit\w*|bitch\w*|damn|sex|sexy|kill|killer|porn)\b/i;

describe('全問題の品質ガード', () => {
  it('id が全バンク横断で一意', () => {
    const seen = new Set<string>();
    for (const [w, q] of all) {
      expect(seen.has(q.id), `重複 id ${q.id}（${w}）`).toBe(false);
      seen.add(q.id);
    }
  });
  it('同一バンク・教科内で prompt が重複しない', () => {
    const seen = new Set<string>();
    for (const [w, q] of all) {
      const key = `${w}|${q.prompt}`;
      expect(seen.has(key), `重複 prompt ${w}: ${q.prompt}`).toBe(false);
      seen.add(key);
    }
  });
  it('選択肢は重複せず、誤答は 2 個以上', () => {
    for (const [w, q] of all) {
      const label = `${w} ${q.id} ${q.prompt}`;
      expect(q.distractors.length, label).toBeGreaterThanOrEqual(2);
      expect(q.distractors, label).not.toContain(q.correct);
      expect(new Set(q.distractors).size, label).toBe(q.distractors.length);
    }
  });
  it('文字数：prompt ≤ 28 / 選択肢 ≤ 16', () => {
    for (const [w, q] of all) {
      const label = `${w} ${q.id} ${q.prompt}`;
      expect(q.prompt.length, label).toBeLessThanOrEqual(28);
      expect(q.correct.length, label).toBeLessThanOrEqual(16);
      for (const d of q.distractors) expect(d.length, `${label} / ${d}`).toBeLessThanOrEqual(16);
    }
  });
  it('健全性 NG ワードを含まない', () => {
    for (const [w, q] of all) {
      const text = [q.prompt, q.correct, ...q.distractors].join(' ').toLowerCase();
      expect(NG_EN.test(text), `NG(英語): ${w} ${q.id} ${q.prompt}`).toBe(false);
      for (const ng of NG_WORDS) expect(text.includes(ng.toLowerCase()), `NG「${ng}」: ${w} ${q.id} ${q.prompt}`).toBe(false);
    }
  });
});
