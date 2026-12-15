// 数学（中 1〜中 3）の自動問題パターン（純粋 TS）。旧 jr3（→j3）のパターンを学年ごとに再配置して拡張。
import type { Rng } from './types';
import { pickOne } from './rng';
import {
  type Pat,
  factorStr,
  factorsStr,
  frac,
  gcd,
  intDistractors,
  lin,
  lin2,
  mk,
  numD,
  paren,
  pickDistractors,
  polyStr,
  randInt,
  rootsStr,
  sgn,
  term,
} from './generatorUtil';

const withUnit = (u: string) => (n: number) => `${n}${u}`;
const nz = (rng: Rng, lo: number, hi: number): number => {
  const v = randInt(rng, lo, hi);
  return v === 0 ? (hi > 0 ? hi : lo) : v;
};

// ---------- j1 ----------
const j1Add: Pat = (rng) => {
  const a = nz(rng, -12, 12);
  const b = nz(rng, -12, 12);
  const sub = rng() < 0.4;
  const ans = sub ? a - b : a + b;
  return mk('正負の数', `${paren(a)} ${sub ? '−' : '+'} ${paren(b)} = ？`, String(ans), intDistractors(ans, sub ? [a + b, -ans, b - a, Math.abs(a) + Math.abs(b)] : [a - b, -ans, b - a, Math.abs(a) + Math.abs(b)], rng, false));
};
const j1Mul: Pat = (rng) => {
  const a = nz(rng, -9, 9);
  const b = nz(rng, -9, 9);
  if (rng() < 0.6) {
    const ans = a * b;
    return mk('正負の数', `${paren(a)} × ${paren(b)} = ？`, String(ans), intDistractors(ans, [-ans, a + b, ans + a, ans - b], rng, false));
  }
  const ans = b;
  return mk('正負の数', `${paren(a * b)} ÷ ${paren(a)} = ？`, String(ans), intDistractors(ans, [-ans, a, a * b, ans + 1], rng, false));
};
const j1Power: Pat = (rng) => {
  const a = randInt(rng, 2, 6);
  const kind = randInt(rng, 0, 2);
  if (kind === 0) {
    const ans = a * a;
    return mk('累乗', `(-${a})² = ？`, String(ans), intDistractors(ans, [-ans, -2 * a, 2 * a, a * a + a], rng, false));
  }
  if (kind === 1) {
    const ans = -(a * a);
    return mk('累乗', `-${a}² = ？`, String(ans), intDistractors(ans, [a * a, 2 * a, -2 * a, ans - a], rng, false));
  }
  const c = randInt(rng, 2, 3);
  const ans = (-c) ** 3;
  return mk('累乗', `(-${c})³ = ？`, String(ans), intDistractors(ans, [-ans, -3 * c, 3 * c, ans + c], rng, false));
};
const j1Mixed: Pat = (rng) => {
  const a = nz(rng, -9, 9);
  const b = nz(rng, 2, 6);
  const c = nz(rng, -6, 6);
  const ans = a + b * c;
  return mk('正負の数', `${a} + ${b} × ${paren(c)} = ？`, String(ans), intDistractors(ans, [(a + b) * c, a - b * c, -ans, a + b + c], rng, false));
};
const j1EqSimple: Pat = (rng) => {
  const a = randInt(rng, 2, 9);
  const x = randInt(rng, -8, 9);
  const b = nz(rng, -9, 9);
  const c = a * x + b;
  return mk('一次方程式', `${a}x${sgn(b)}=${c} → x = ？`, String(x), intDistractors(x, [-x, x + 1, x - 1, c - b], rng, false));
};
const j1Eval: Pat = (rng) => {
  const a = randInt(rng, 2, 7);
  const b = randInt(rng, 1, 9);
  const x = randInt(rng, -5, 6);
  const ans = a * x + b;
  return mk('文字式', `x=${x} のとき ${a}x+${b} = ？`, String(ans), intDistractors(ans, [a * x - b, a + x + b, -a * x + b], rng, false));
};
const j1Simplify: Pat = (rng) => {
  const a = randInt(rng, 2, 5);
  const b = nz(rng, -6, 6);
  const c = nz(rng, -5, 5);
  // a(x + b) + c x = (a+c)x + ab
  const A = a + c;
  const B = a * b;
  const ans = lin(A, B);
  return mk('文字式', `${a}(x${sgn(b)}) ${c < 0 ? '−' : '+'} ${Math.abs(c) === 1 ? '' : Math.abs(c)}x を整理`, ans, pickDistractors(
    ans,
    [lin(A, b), lin(a - c, B), lin(A, -B), lin(a * c, B), lin(A, B + a)],
    [lin(A + 1, B), lin(A, B + 1)],
    rng,
  ));
};
const j1EqBoth: Pat = (rng) => {
  const x = randInt(rng, -6, 8);
  const a = randInt(rng, 3, 8);
  const c = randInt(rng, 1, a - 1);
  const e = nz(rng, -8, 8);
  const L = e - (a - c) * x; // ax + L = cx + e
  return mk('一次方程式', `${lin(a, L)}=${lin(c, e)} → x = ？`, String(x), intDistractors(x, [-x, x + 1, x - 1, Math.trunc((e - L) / (a + c))], rng, false));
};
const j1Prop: Pat = (rng) => {
  const x1 = randInt(rng, 1, 6);
  const x2 = randInt(rng, 2, 9);
  if (x1 === x2) return j1Prop(rng);
  if (rng() < 0.5) {
    const a = randInt(rng, 2, 6);
    return mk('比例', `比例 x=${x1}でy=${a * x1} x=${x2}なら y=？`, String(a * x2), intDistractors(a * x2, [a + x2, x2 + a * x1 - x1, a * x1 * x2, a * x2 + a], rng, true));
  }
  const k = (x1 * x2 / gcd(x1, x2)) * randInt(rng, 1, 4);
  const y1 = k / x1;
  const ans = k / x2;
  return mk('反比例', `反比例 x=${x1}でy=${y1} x=${x2}なら y=？`, String(ans), intDistractors(ans, [y1 * x2, y1 + x2 - x1, k, ans + 1], rng, true));
};
const j1Sector: Pat = (rng) => {
  for (let i = 0; i < 200; i++) {
    const r = pickOne([3, 4, 5, 6, 8, 9, 10, 12], rng);
    const a = pickOne([30, 45, 60, 90, 120, 180, 270], rng);
    const arcN = (2 * r * a) / 360;
    const areaN = (r * r * a) / 360;
    const isArc = rng() < 0.5;
    const n = isArc ? arcN : areaN;
    const other = isArc ? areaN : arcN;
    if (!Number.isInteger(n) || n < 1) continue;
    const f = (k: number) => (k === 1 ? 'π' : `${k}π`);
    return mk('おうぎ形', `半径${r} 中心角${a}° の${isArc ? '弧の長さ' : '面積'}は？`, f(n), numD(n, [Number.isInteger(other) ? other : 0, n * 2, n + r, Math.max(1, n - 1)], f, rng, { nonNeg: true }).filter(() => true));
  }
  return j1EqSimple(rng);
};

// ---------- j2 ----------
const j2Poly: Pat = (rng) => {
  const a = nz(rng, -6, 6);
  const b = nz(rng, -6, 6);
  const c = nz(rng, -6, 6);
  const d = nz(rng, -6, 6);
  const sub = rng() < 0.5;
  const A = a + c;
  const B = sub ? b - d : b + d;
  const A2 = sub ? a - c : a + c;
  const ans = lin2(A2, B);
  const wrong1 = lin2(A2, sub ? b + d : b - d);
  const wrong2 = lin2(sub ? a + c : a - c, B);
  const wrong3 = lin2(A2, -B);
  void A;
  return mk('多項式', `(${lin2(a, b)}) ${sub ? '−' : '+'} (${lin2(c, d)}) を整理`, ans, pickDistractors(ans, [wrong1, wrong2, wrong3, lin2(-A2, B)], [lin2(A2 + 1, B), lin2(A2, B + 1)], rng));
};
const j2Mono: Pat = (rng) => {
  const a = randInt(rng, 2, 6);
  const b = randInt(rng, 2, 6);
  const kind = randInt(rng, 0, 2);
  if (kind === 0) {
    const ans = `${a * b}x²`;
    return mk('単項式', `${a}x × ${b}x = ？`, ans, pickDistractors(ans, [`${a * b}x`, `${a + b}x²`, `${a * b}x³`, `${a + b}x`], [`${a * b + 1}x²`, `${a * b}x⁴`], rng));
  }
  if (kind === 1) {
    const k = randInt(rng, 2, 6);
    const ans = `${a}y`;
    return mk('単項式', `${a * k}xy ÷ ${k}x = ？`, ans, pickDistractors(ans, [`${a}x`, `${a * k}y`, `${a}xy`, `${a + k}y`], [`${a + 1}y`, `${a * k}`], rng));
  }
  const ans = `${a * b}x³`;
  return mk('単項式', `${a}x² × ${b}x = ？`, ans, pickDistractors(ans, [`${a * b}x²`, `${a + b}x³`, `${a * b}x⁵`, `${a * b}x`], [`${a * b + 1}x³`, `${a * b}x⁴`], rng));
};
const j2SimulEasy: Pat = (rng) => {
  const x = randInt(rng, 1, 9);
  const y = randInt(rng, 1, 9);
  const askX = rng() < 0.5;
  const ans = askX ? x : y;
  return mk('連立方程式', `x+y=${x + y}, x−y=${x - y} → ${askX ? 'x' : 'y'} = ？`, String(ans), intDistractors(ans, [askX ? y : x, x + y, Math.abs(x - y), ans + 1, ans - 1], rng, false));
};
export function simulPrompt(rng: Rng): { prompt: string; x: number; y: number } {
  for (;;) {
    const x = nz(rng, -5, 6);
    const y = nz(rng, -5, 6);
    const a1 = randInt(rng, 1, 4);
    const b1 = nz(rng, -3, 4);
    const a2 = nz(rng, -4, 4);
    const b2 = nz(rng, -3, 4);
    if (a1 * b2 - a2 * b1 === 0 || Math.abs(a2) === 1 && b2 === 0) continue;
    const c1 = a1 * x + b1 * y;
    const c2 = a2 * x + b2 * y;
    return { prompt: `${lin2(a1, b1)}=${c1},${lin2(a2, b2)}=${c2}`, x, y };
  }
}
const j2Simul: Pat = (rng) => {
  const { prompt, x, y } = simulPrompt(rng);
  const askX = rng() < 0.5;
  const ans = askX ? x : y;
  return mk('連立方程式', `${prompt}→${askX ? 'x' : 'y'}=？`, String(ans), intDistractors(ans, [askX ? y : x, -ans, x + y, ans + 1, ans - 1], rng, false));
};
const j2Slope: Pat = (rng) => {
  const a = nz(rng, -6, 6);
  const b = nz(rng, -9, 9);
  const eq = `y=${lin(a, b)}`;
  if (rng() < 0.5) return mk('一次関数', `${eq} の傾きは？`, String(a), intDistractors(a, [b, -a, a + b, a * b], rng, false));
  return mk('一次関数', `${eq} の切片は？`, String(b), intDistractors(b, [a, -b, a + b, a * b], rng, false));
};
const j2Value: Pat = (rng) => {
  const a = pickOne([-3, -2, 2, 3, 4], rng);
  const b = nz(rng, -6, 6);
  const x = nz(rng, -4, 5);
  const ans = a * x + b;
  return mk('一次関数', `y=${lin(a, b)} で x=${x} なら y = ？`, String(ans), intDistractors(ans, [a * x - b, -ans, a + x + b], rng, false));
};
const j2TwoPoint: Pat = (rng) => {
  const a = nz(rng, -4, 5);
  const b = nz(rng, -5, 5);
  const x1 = randInt(rng, -3, 2);
  const x2 = x1 + randInt(rng, 1, 4);
  const y1 = a * x1 + b;
  const y2 = a * x2 + b;
  if (rng() < 0.5) {
    return mk('一次関数', `(${x1},${y1})と(${x2},${y2})の直線の傾きは？`, String(a), intDistractors(a, [-a, (x2 - x1) / (y2 - y1) | 0, y2 - y1, a + 1], rng, false));
  }
  return mk('一次関数', `y=${lin(a, 0)}+b が (${x1},${y1}) を通る。b=？`, String(b), intDistractors(b, [-b, y1, y1 + a * x1, a * x1], rng, false));
};
const j2Change: Pat = (rng) => {
  const a = nz(rng, -5, 5);
  const b = nz(rng, -5, 5);
  const x1 = randInt(rng, -3, 2);
  const dx = randInt(rng, 2, 5);
  const ans = a * dx;
  return mk('一次関数', `y=${lin(a, b)} で xが${x1}→${x1 + dx}。yの増加量は？`, String(ans), intDistractors(ans, [a, dx, -ans, a + dx], rng, false));
};
export const j2Prob: Pat = (rng) => {
  const kind = randInt(rng, 0, 3);
  const t = '確率';
  if (kind === 0) {
    const k = pickOne([['偶数の目', 3], ['3の倍数の目', 2], ['5以上の目', 2], ['1の目', 1], ['奇数の目', 3]] as const, rng);
    const c = frac(k[1], 6);
    return mk(t, `サイコロ1個で${k[0]}の確率は？`, c, pickDistractors(c, [frac(k[1], 3), frac(k[1] + 1, 6), frac(1, k[1]), frac(6 - k[1], 6), frac(k[1], 12)], [frac(5, 6), frac(1, 12)], rng));
  }
  if (kind === 1) {
    const r = randInt(rng, 1, 5);
    const w = randInt(rng, 1, 5);
    const c = frac(r, r + w);
    return mk(t, `赤${r}個 白${w}個。1個とって赤の確率`, c, pickDistractors(c, [frac(r, w), frac(w, r + w), frac(1, r + w), frac(r, r * w + 1)], [frac(r + 1, r + w), frac(r, r + w + 1), frac(1, 3), frac(2, 3), frac(3, 4)], rng));
  }
  if (kind === 2) {
    const n = randInt(rng, 2, 3);
    const c = frac(1, 2 ** n);
    return mk(t, `コイン${n}枚 すべて表の確率は？`, c, pickDistractors(c, [frac(1, 2 * n), frac(1, 2 ** (n + 1)), frac(1, n), frac(n, 2 ** n)], [frac(1, 3), frac(1, 5)], rng));
  }
  const k = randInt(rng, 3, 8);
  const c = frac(k, 10);
  return mk(t, `1〜10の札から1枚。${k}以下の確率`, c, pickDistractors(c, [frac(k - 1, 10), frac(k + 1, 10), frac(1, k), frac(k, 9)], [frac(1, 10), frac(9, 10)], rng));
};
export const j2Prob2: Pat = (rng) => {
  const t = '確率';
  const preds: { label: string; f: (a: number, b: number) => boolean }[] = [
    { label: '和が7', f: (a, b) => a + b === 7 },
    { label: '和が8', f: (a, b) => a + b === 8 },
    { label: '和が5', f: (a, b) => a + b === 5 },
    { label: '同じ目', f: (a, b) => a === b },
    { label: '積が偶数', f: (a, b) => (a * b) % 2 === 0 },
    { label: '和が偶数', f: (a, b) => (a + b) % 2 === 0 },
    { label: '和が10以上', f: (a, b) => a + b >= 10 },
  ];
  const p = pickOne(preds, rng);
  let cnt = 0;
  for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) if (p.f(a, b)) cnt++;
  const c = frac(cnt, 36);
  return mk(t, `サイコロ2個。${p.label}になる確率は？`, c, pickDistractors(
    c,
    [frac(cnt, 12), frac(cnt, 6), frac(cnt + 1, 36), frac(cnt - 1, 36), frac(cnt, 21)],
    [frac(1, 36), frac(1, 3), frac(1, 4)],
    rng,
  ));
};
const j2Angle: Pat = (rng) => {
  const kind = randInt(rng, 0, 4);
  const t = '角度';
  const u = withUnit('°');
  if (kind === 0) {
    const n = randInt(rng, 4, 10);
    const ans = (n - 2) * 180;
    return mk(t, `${n}角形の内角の和は？`, `${ans}°`, numD(ans, [n * 180, (n - 1) * 180, 360, (n - 3) * 180], u, rng, { nonNeg: true, step: 180 }));
  }
  if (kind === 1) {
    const n = pickOne([3, 4, 5, 6, 8, 9, 10, 12], rng);
    const ans = 360 / n;
    return mk(t, `正${n}角形の1つの外角は？`, `${ans}°`, numD(ans, [180 - ans, 180 / n, (n - 2) * 180, 360 / (n + 1) | 0], u, rng, { nonNeg: true, step: 5 }));
  }
  if (kind === 2) {
    const n = pickOne([5, 6, 8, 9, 10, 12], rng);
    const ans = 180 - 360 / n;
    return mk(t, `正${n}角形の1つの内角は？`, `${ans}°`, numD(ans, [360 / n, ((n - 2) * 180), 180 - 360 / (n + 1) | 0, ans - 10], u, rng, { nonNeg: true, step: 5 }));
  }
  if (kind === 3) {
    const a = randInt(rng, 3, 14) * 5;
    const b = randInt(rng, 3, 14) * 5;
    return mk(t, `内角${a}°,${b}°。第3の角の外角は？`, `${a + b}°`, numD(a + b, [180 - a - b, 180 - a, 360 - a - b, a + b + 10], u, rng, { nonNeg: true, step: 5 }));
  }
  const a = randInt(rng, 5, 17) * 5;
  const ans = 180 - a;
  return mk(t, `平行線で 同側内角の一方が ${a}°。他方は？`, `${ans}°`, numD(ans, [a, 90 - a > 0 ? 90 - a : a + 20, 360 - a, 180 + a], u, rng, { nonNeg: true, step: 5 }));
};

// ---------- j3 ----------
const j3Expand: Pat = (rng) => {
  const a = nz(rng, -6, 6);
  const b = nz(rng, -6, 6);
  const p = a + b;
  const q = a * b;
  const correct = polyStr(p, q);
  return mk('展開', `${factorStr(a)}${factorStr(b)} を展開！`, correct, pickDistractors(
    correct,
    [polyStr(p, -q), polyStr(-p, q), polyStr(p, a + b + q), polyStr(a - b, q)],
    [polyStr(p + 1, q), polyStr(p, q + 1), polyStr(p, q - 1)],
    rng,
  ));
};
const j3ExpandSq: Pat = (rng) => {
  const a = nz(rng, -7, 7);
  const kind = randInt(rng, 0, 1);
  if (kind === 0) {
    const c = polyStr(2 * a, a * a);
    return mk('展開', `${factorStr(a)}² を展開！`, c, pickDistractors(c, [polyStr(0, a * a), polyStr(a, a * a), polyStr(2 * a, a), polyStr(2 * a, -a * a), polyStr(-2 * a, a * a)], [polyStr(2 * a + 1, a * a), polyStr(2 * a, a * a + 1)], rng));
  }
  const m = Math.abs(a);
  const c = polyStr(0, -m * m);
  return mk('展開', `(x+${m})(x-${m}) を展開！`, c, pickDistractors(c, [polyStr(0, m * m), polyStr(2 * m, -m * m), polyStr(m, -m * m), polyStr(-2 * m, m * m)], [polyStr(0, -m), polyStr(1, -m * m)], rng));
};
const j3Factor: Pat = (rng) => {
  let a = nz(rng, -6, 6);
  let b = nz(rng, -6, 6);
  if (a === b) b = a === 1 ? 2 : a - 1 || 1;
  if (b === 0) b = 1;
  const correct = factorsStr(a, b);
  return mk('因数分解', `${polyStr(a + b, a * b)} を分解！`, correct, pickDistractors(
    correct,
    [factorsStr(-a, -b), factorsStr(a, -b), factorsStr(-a, b)],
    [factorsStr(a + 1, b), factorsStr(a, b + 1), factorsStr(a - 1, b)],
    rng,
  ));
};
const j3Sqrt: Pat = (rng) => {
  const m = pickOne([2, 3, 5, 6, 7], rng);
  const k = randInt(rng, 2, 6);
  const correct = `${k}√${m}`;
  return mk('平方根', `√${k * k * m} = ？`, correct, pickDistractors(
    correct,
    [`${m}√${k}`, `${k + 1}√${m}`, `${k}√${m + 1}`, `${k * m}√${k}`],
    [`${k - 1 || k + 2}√${m}`, `${k}√${m + 2}`],
    rng,
  ));
};
export const j3SqrtCalc: Pat = (rng) => {
  const kind = randInt(rng, 0, 3);
  const t = '平方根';
  if (kind === 0) {
    const a = pickOne([2, 3, 5, 6, 7], rng);
    const k = randInt(rng, 2, 5);
    const ans = k * a;
    return mk(t, `√${a} × √${a * k * k} = ？`, String(ans), intDistractors(ans, [a * k * k, a + k, ans + a, k], rng, true));
  }
  if (kind === 1) {
    const m = pickOne([2, 3, 5], rng);
    const a = randInt(rng, 2, 6);
    const b = randInt(rng, 1, 6);
    const c = `${a + b}√${m}`;
    return mk(t, `${a}√${m} + ${b}√${m} = ？`, c, pickDistractors(c, [`${a * b}√${m}`, `${a + b}√${m * 2}`, `√${(a + b) * m}`, `${a + b}√${m + m}`], [`${a + b + 1}√${m}`, `${a + b - 1 || a + b + 2}√${m}`], rng));
  }
  if (kind === 2) {
    const k = randInt(rng, 2, 9);
    return mk(t, `(√${k})² = ？`, String(k), intDistractors(k, [2 * k, k * k, k + 1, k - 1], rng, true));
  }
  const k = randInt(rng, 2, 6);
  const m = pickOne([2, 3, 5], rng);
  const c = `${k}√${m}`;
  return mk(t, `${k * m}/√${m} を有理化`, c, pickDistractors(c, [`${k}√${m * m}`, `${k * m}√${m}`, `${k}/√${m}`, `√${k * m}`], [`${k + 1}√${m}`, `${k}√${m + 1}`], rng));
};
const j3Quad: Pat = (rng) => {
  const a = nz(rng, -6, 6);
  let b = nz(rng, -6, 6);
  if (a === b) b = a + 2 || 3;
  if (b === 0) b = 1;
  const correct = rootsStr(-a, -b);
  return mk('二次方程式', `${polyStr(a + b, a * b)}=0 → x = ？`, correct, pickDistractors(
    correct,
    [rootsStr(a, b), rootsStr(a, -b), rootsStr(-a, b)],
    [rootsStr(-a + 1, -b), rootsStr(-a, -b + 1), rootsStr(-a - 1, -b)],
    rng,
  ));
};
const j3QuadSq: Pat = (rng) => {
  const k = randInt(rng, 2, 12);
  if (rng() < 0.5) {
    const c = `x=±${k}`;
    return mk('二次方程式', `x² = ${k * k} → x = ？`, c, pickDistractors(c, [`x=${k}`, `x=${k * k}`, `x=±${k * k}`, `x=${k * 2}`], [`x=±${k + 1}`, `x=±${k - 1}`, `x=${-k}`], rng));
  }
  const a = randInt(rng, 2, 5);
  const c = `x=±${k}`;
  return mk('二次方程式', `${a}x² = ${a * k * k} → x = ？`, c, pickDistractors(c, [`x=${k}`, `x=±${a * k}`, `x=±${k * k}`, `x=${-k}`], [`x=±${k + 1}`, `x=±${k - 1}`], rng));
};
const j3QuadFac: Pat = (rng) => {
  const a = randInt(rng, 2, 9);
  const c = `x=0,${a}`;
  return mk('二次方程式', `x² = ${a}x → x = ？`, c, pickDistractors(c, [`x=${a}`, `x=${-a},0`, `x=±${a}`, `x=1,${a}`], [`x=0,${a + 1}`, `x=0,${a - 1}`], rng));
};
const j3Rate: Pat = (rng) => {
  const a = nz(rng, -4, 4);
  const p = randInt(rng, -3, 3);
  const q = p + randInt(rng, 1, 4);
  const ans = a * (p + q);
  return mk('二次関数', `y=${a === 1 ? '' : a === -1 ? '-' : a}x² で xが${p}→${q}の変化の割合`, String(ans), intDistractors(ans, [a * (q - p), a * (q * q - p * p), a * q * q, a * (q + p) + a], rng, false));
};
const j3Value: Pat = (rng) => {
  const a = nz(rng, -4, 4);
  const x = nz(rng, -5, 5);
  const ans = a * x * x;
  return mk('二次関数', `y=${a === 1 ? '' : a === -1 ? '-' : a}x² で x=${x} のとき y=？`, String(ans), intDistractors(ans, [a * 2 * x, (a * x) ** 2, -ans, a * x], rng, false));
};
const TRIPLES: [number, number, number][] = [[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25], [20, 21, 29], [9, 40, 41]];
const j3Pythag: Pat = (rng) => {
  const [a0, b0, c0] = pickOne(TRIPLES.slice(0, 4), rng);
  const k = randInt(rng, 1, 3);
  const [a, b, c] = [a0 * k, b0 * k, c0 * k];
  const kind = randInt(rng, 0, 2);
  const t = '三平方の定理';
  if (kind === 0) return mk(t, `直角をはさむ辺 ${a}, ${b}。斜辺は？`, String(c), intDistractors(c, [a + b, b - a, c + 1, c - 1, c * 2], rng, true));
  if (kind === 1) return mk(t, `斜辺${c} 他の1辺${a}。残る辺は？`, String(b), intDistractors(b, [c - a, c + a, b + 1, b - 1], rng, true));
  const s = randInt(rng, 2, 9);
  const ans = `${s}√2`;
  return mk(t, `一辺${s}の正方形の対角線は？`, ans, pickDistractors(ans, [`${s}√3`, `${2 * s}`, `${s * 2}√2`, `√${s}`, `${s * s}`], [`${s + 1}√2`, `${s}√5`], rng));
};
const j3Similar: Pat = (rng) => {
  const a = randInt(rng, 1, 4);
  const b = randInt(rng, a + 1, 6);
  if (gcd(a, b) !== 1) return j3Similar(rng);
  const kind = randInt(rng, 0, 2);
  const t = '相似';
  if (kind === 0) {
    const ans = `${a * a}:${b * b}`;
    return mk(t, `相似比${a}:${b} の面積比は？`, ans, pickDistractors(ans, [`${a}:${b}`, `${a * 2}:${b * 2}`, `${a ** 3}:${b ** 3}`, `${a * a}:${b}`], [`${a + 1}:${b}`, `${a * a}:${b * b + 1}`], rng));
  }
  if (kind === 1) {
    const ans = `${a ** 3}:${b ** 3}`;
    return mk(t, `相似比${a}:${b} の体積比は？`, ans, pickDistractors(ans, [`${a}:${b}`, `${a * a}:${b * b}`, `${a * 3}:${b * 3}`, `${a ** 3}:${b * b}`], [`${a ** 3}:${b ** 3 + 1}`, `${a + 1}:${b}`], rng));
  }
  const k = randInt(rng, 2, 6);
  const x = k * b;
  return mk(t, `相似比${a}:${b}。小さい辺${k * a}なら 大きい辺は？`, String(x), intDistractors(x, [k * a + (b - a), k + b, x + k, x - k], rng, true));
};

export const JR_PATTERNS: Record<'j1' | 'j2' | 'j3', { normal: Pat[]; hard: Pat[] }> = {
  j1: {
    normal: [j1Add, j1Mul, j1Eval, j1EqSimple, j1Power, j1Mixed],
    hard: [j1Simplify, j1EqBoth, j1Prop, j1Sector, j1Mixed, j1Power, j1EqSimple],
  },
  j2: {
    normal: [j2Poly, j2Mono, j2SimulEasy, j2Slope, j2Value, j2Prob, j2Angle],
    hard: [j2Simul, j2TwoPoint, j2Change, j2Prob2, j2Angle, j2Poly, j2Simul, j2Mono],
  },
  j3: {
    normal: [j3Expand, j3Sqrt, j3SqrtCalc, j3QuadSq, j3Pythag, j3Value, j3Similar],
    hard: [j3Factor, j3Quad, j3ExpandSq, j3Rate, j3Pythag, j3Similar, j3SqrtCalc, j3QuadFac, j3Expand, j3Sqrt, j3Factor, j3Quad],
  },
};
void term;
