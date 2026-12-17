import { describe, expect, it } from 'vitest';
import { createMiniReview, isAllReviewed, isAnswerShown, showToggle, toggleFlip, toggleHidden } from '../../src/core/miniReview';

describe('miniReview', () => {
  it('初期は答えが見える・トグルは問題がある時だけ', () => {
    const s = createMiniReview(2);
    expect(s.hidden).toBe(false);
    expect(isAnswerShown(s, 0)).toBe(true);
    expect(showToggle(s)).toBe(true);
    expect(showToggle(createMiniReview(0))).toBe(false);
    expect(isAllReviewed(createMiniReview(0))).toBe(false);
  });
  it('かくすONで全部隠れ、OFFで戻る', () => {
    let s = toggleHidden(createMiniReview(3));
    expect([0, 1, 2].map((i) => isAnswerShown(s, i))).toEqual([false, false, false]);
    s = toggleHidden(s);
    expect([0, 1, 2].map((i) => isAnswerShown(s, i))).toEqual([true, true, true]);
  });
  it('個別めくり／再タップで隠せる', () => {
    let s = toggleHidden(createMiniReview(2));
    s = toggleFlip(s, 1);
    expect(isAnswerShown(s, 1)).toBe(true);
    expect(isAnswerShown(s, 0)).toBe(false);
    s = toggleFlip(s, 1);
    expect(isAnswerShown(s, 1)).toBe(false);
  });
  it('かくすOFFや範囲外のタップは無視', () => {
    const s = createMiniReview(2);
    expect(toggleFlip(s, 0)).toBe(s);
    const h = toggleHidden(s);
    expect(toggleFlip(h, 5)).toBe(h);
    expect(toggleFlip(h, -1)).toBe(h);
  });
  it('全問を一度でもめくると完了（隠し直しても維持）', () => {
    let s = toggleHidden(createMiniReview(2));
    s = toggleFlip(s, 0);
    expect(isAllReviewed(s)).toBe(false);
    s = toggleFlip(s, 0);
    s = toggleFlip(s, 1);
    expect(isAllReviewed(s)).toBe(true);
    s = toggleFlip(s, 1);
    expect(isAllReviewed(s)).toBe(true);
  });
  it('かくすを入れ直すと復習をやり直す', () => {
    let s = toggleHidden(createMiniReview(1));
    s = toggleFlip(s, 0);
    expect(isAllReviewed(s)).toBe(true);
    s = toggleHidden(toggleHidden(s));
    expect(isAllReviewed(s)).toBe(false);
  });
});
