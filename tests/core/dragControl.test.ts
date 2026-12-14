import { describe, expect, it } from 'vitest';
import { dragToAxis, followAxis, isUpFlick, isVerticalDominant } from '../../src/core/dragControl';

describe('dragToAxis', () => {
  it('デッドゾーン内は動かない', () => {
    expect(dragToAxis(0, 8, 390)).toBe(0);
    expect(dragToAxis(0.3, -8, 390)).toBe(0.3);
  });
  it('押した位置からの相対移動（飛ばない）', () => {
    expect(dragToAxis(-0.5, 0, 390)).toBe(-0.5);
    expect(dragToAxis(0, 30, 390)).toBeGreaterThan(0);
    expect(dragToAxis(0, -30, 390)).toBeLessThan(0);
  });
  it('約 0.35 画面幅で axis が 1 動く・範囲は ±1', () => {
    const w = 400;
    expect(dragToAxis(0, 8 + w * 0.35, w)).toBeCloseTo(1, 5);
    expect(dragToAxis(0.9, 300, w)).toBe(1);
    expect(dragToAxis(-0.9, -300, w)).toBe(-1);
  });
  it('幅 0 でも壊れない', () => {
    expect(dragToAxis(0.4, 50, 0)).toBe(0.4);
  });
});

describe('フリック判定', () => {
  it('縦が支配的なら横操作は無視', () => {
    expect(isVerticalDominant(5, 40)).toBe(true);
    expect(isVerticalDominant(30, 40)).toBe(false);
    expect(isVerticalDominant(0, 10)).toBe(false);
  });
  it('60px 以上・縦横比 2 以上・300ms 以内で上フリック', () => {
    expect(isUpFlick(10, 70, 200)).toBe(true);
    expect(isUpFlick(10, 50, 200)).toBe(false);
    expect(isUpFlick(40, 70, 200)).toBe(false);
    expect(isUpFlick(10, 70, 400)).toBe(false);
  });
});

describe('followAxis', () => {
  it('目標へ近づき、最大速度を超えない', () => {
    const a = followAxis(0, 1, 0.05, 9, 3);
    expect(a).toBeGreaterThan(0);
    expect(a).toBeLessThanOrEqual(0.15 + 1e-9);
  });
  it('目標を行き過ぎない', () => {
    expect(followAxis(0.99, 1, 0.05, 9, 3)).toBeLessThanOrEqual(1);
  });
});
