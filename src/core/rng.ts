// 種付き乱数と配列ユーティリティ（純粋 TS）。
import type { Rng } from './types';

/** mulberry32: 同じ seed なら同じ列を返す軽量 PRNG。0 以上 1 未満。 */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 配列から 1 つ選ぶ。空配列は例外。 */
export function pickOne<T>(arr: readonly T[], rng: Rng): T {
  if (arr.length === 0) throw new Error('pickOne: empty array');
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

/** Fisher-Yates。元の配列は変更せず新しい配列を返す。 */
export function shuffle<T>(arr: readonly T[], rng: Rng): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
