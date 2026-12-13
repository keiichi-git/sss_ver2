import { describe, expect, it } from 'vitest';
import { mulberry32, pickOne, shuffle } from '../../src/core/rng';

describe('mulberry32', () => {
  it('同じ seed なら同じ列を返す', () => {
    const a = mulberry32(123);
    const b = mulberry32(123);
    for (let i = 0; i < 50; i++) expect(a()).toBe(b());
  });
  it('seed が違えば列が違う', () => {
    const a = mulberry32(1);
    const b = mulberry32(2);
    const sa = Array.from({ length: 10 }, () => a());
    const sb = Array.from({ length: 10 }, () => b());
    expect(sa).not.toEqual(sb);
  });
  it('0以上1未満', () => {
    const r = mulberry32(99);
    for (let i = 0; i < 2000; i++) {
      const v = r();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
  it('分布が極端に偏らない', () => {
    const r = mulberry32(7);
    let low = 0;
    for (let i = 0; i < 2000; i++) if (r() < 0.5) low++;
    expect(low).toBeGreaterThan(800);
    expect(low).toBeLessThan(1200);
  });
});

describe('pickOne', () => {
  it('配列の要素を返し、いずれ全要素が選ばれる', () => {
    const arr = ['a', 'b', 'c', 'd'];
    const seen = new Set<string>();
    for (let s = 0; s < 200; s++) {
      const v = pickOne(arr, mulberry32(s));
      expect(arr).toContain(v);
      seen.add(v);
    }
    expect(seen.size).toBe(arr.length);
  });
});

describe('shuffle', () => {
  it('非破壊で、要素の集合が同じ', () => {
    const arr = [1, 2, 3, 4, 5, 6, 7, 8];
    const copy = [...arr];
    const out = shuffle(arr, mulberry32(5));
    expect(arr).toEqual(copy);
    expect(out).not.toBe(arr);
    expect([...out].sort((a, b) => a - b)).toEqual(copy);
  });
  it('seed を変えると異なる並びが出る', () => {
    const arr = [1, 2, 3, 4, 5, 6, 7, 8];
    const set = new Set<string>();
    for (let s = 0; s < 30; s++) set.add(shuffle(arr, mulberry32(s)).join(','));
    expect(set.size).toBeGreaterThan(10);
  });
  it('空配列・1要素でも動く', () => {
    expect(shuffle([], mulberry32(1))).toEqual([]);
    expect(shuffle([9], mulberry32(1))).toEqual([9]);
  });
});
