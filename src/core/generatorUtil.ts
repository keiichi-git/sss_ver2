// 算数・数学の自動問題生成に共通するヘルパー（純粋 TS）。
import type { Question, Rng } from './types';
import { shuffle } from './rng';

export type Draft = Pick<Question, 'topic' | 'prompt' | 'correct' | 'distractors'>;
export type Pat = (rng: Rng) => Draft;

export const randInt = (rng: Rng, min: number, max: number): number =>
  min + Math.floor(rng() * (max - min + 1));

export const gcd = (a: number, b: number): number => {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
};
export const lcm = (a: number, b: number): number => (a / gcd(a, b)) * b;

/** 候補から正解と異なる・重複しない誘導解答を count 個選ぶ。extras を優先し、足りなければ fallback で補う。 */
export function pickDistractors(
  correct: string,
  extras: string[],
  fallback: string[],
  rng: Rng,
  count = 3,
): string[] {
  const out: string[] = [];
  for (const c of [...shuffle(extras, rng), ...shuffle(fallback, rng)]) {
    if (c !== correct && !out.includes(c)) out.push(c);
    if (out.length >= count) break;
  }
  return out;
}

/** 整数用: 近い値を fallback とする */
export function intDistractors(
  correct: number,
  extras: number[],
  rng: Rng,
  nonNegative: boolean,
): string[] {
  return numD(correct, extras, String, rng, { nonNeg: nonNegative });
}

/**
 * 数値系の誤答。correct/extras は「fmt に渡す内部値」（小数ならスケール済み整数など）。
 * strs は整形済みの追加候補。
 */
export function numD(
  correct: number,
  extras: number[],
  fmt: (n: number) => string,
  rng: Rng,
  o: { nonNeg?: boolean; step?: number; strs?: string[] } = {},
): string[] {
  const step = o.step ?? 1;
  const ok = (n: number) => Number.isInteger(n) && (!o.nonNeg || n >= 0);
  const near = [1, -1, 2, -2, 3, -3, 10, -10, 4, -4, 5, -5].map((d) => correct + d * step);
  return pickDistractors(
    fmt(correct),
    [...extras.filter(ok).map(fmt), ...(o.strs ?? [])],
    near.filter(ok).map(fmt),
    rng,
  );
}

/** スケール済み整数 n（実際の値は n / 10^p）を小数文字列へ。末尾の 0 は落とす。 */
export function fmtDec(n: number, p: number): string {
  const neg = n < 0;
  let s = (Math.abs(n) / 10 ** p).toFixed(p);
  if (p > 0) s = s.replace(/0+$/, '').replace(/\.$/, '');
  return (neg ? '-' : '') + s;
}

/** 既約分数の文字列（分母 1 なら整数）。 */
export function frac(n: number, d: number): string {
  if (d < 0) {
    n = -n;
    d = -d;
  }
  const g = gcd(n, d) || 1;
  n /= g;
  d /= g;
  return d === 1 ? String(n) : `${n}/${d}`;
}

/** 互いに素で n<d の真分数 */
export function properFrac(rng: Rng, dmin: number, dmax: number): [number, number] {
  for (let i = 0; i < 100; i++) {
    const d = randInt(rng, dmin, dmax);
    const n = randInt(rng, 1, d - 1);
    if (gcd(n, d) === 1) return [n, d];
  }
  return [1, dmax];
}

export const sgn = (n: number): string => (n < 0 ? `-${-n}` : `+${n}`);
export const paren = (n: number): string => (n < 0 ? `(${n})` : String(n));

/** 係数付き項。first なら先頭の符号を省略。1 / -1 の係数は省く（定数項は removeOne=false）。 */
export function term(c: number, v: string, first: boolean): string {
  if (c === 0) return '';
  const a = Math.abs(c);
  const body = v === '' ? String(a) : (a === 1 ? '' : String(a)) + v;
  if (first) return (c < 0 ? '-' : '') + body;
  return (c < 0 ? '-' : '+') + body;
}
/** ax+b 形式（a=0 なら定数のみ） */
export function lin(a: number, b: number, v = 'x'): string {
  const s = term(a, v, true) + term(b, '', a === 0);
  return s === '' ? '0' : s;
}
/** a x + b y 形式 */
export function lin2(a: number, b: number, x = 'x', y = 'y'): string {
  const s = term(a, x, true) + term(b, y, a === 0);
  return s === '' ? '0' : s;
}

/** x²+px+q 形式の文字列 */
export function polyStr(p: number, q: number): string {
  let s = 'x²';
  if (p !== 0) s += (p < 0 ? '-' : '+') + (Math.abs(p) === 1 ? '' : Math.abs(p)) + 'x';
  if (q !== 0) s += (q < 0 ? '-' : '+') + Math.abs(q);
  return s;
}
export const factorStr = (a: number): string => `(x${a < 0 ? '-' : '+'}${Math.abs(a)})`;
/** 順序に依らない正規形（昇順） */
export const factorsStr = (a: number, b: number): string => {
  const [s, t] = a <= b ? [a, b] : [b, a];
  return factorStr(s) + factorStr(t);
};
export const rootsStr = (a: number, b: number): string => `x=${Math.min(a, b)},${Math.max(a, b)}`;

export const mk = (topic: string, prompt: string, correct: string, distractors: string[]): Draft => ({
  topic,
  prompt,
  correct,
  distractors,
});
