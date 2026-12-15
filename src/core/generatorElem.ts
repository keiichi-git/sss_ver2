// 算数（小 1〜小 6）の自動問題パターン（純粋 TS）。
import type { Rng } from './types';
import { pickOne } from './rng';
import {
  type Draft,
  type Pat,
  fmtDec,
  frac,
  gcd,
  intDistractors,
  lcm,
  mk,
  numD,
  pickDistractors,
  properFrac,
  randInt,
} from './generatorUtil';

const T = '計算';
const plain = (n: number): string => String(n);
const withUnit = (u: string) => (n: number) => `${n}${u}`;

// ---------- e1 ----------
const e1Add: Pat = (rng) => {
  const a = randInt(rng, 1, 8);
  const b = randInt(rng, 1, 9 - a + 1);
  const ans = a + b;
  return mk(T, `${a} + ${b} = ？`, plain(ans), intDistractors(ans, [a, b, Math.abs(a - b) ], rng, true));
};
const e1Sub: Pat = (rng) => {
  const a = randInt(rng, 3, 10);
  const b = randInt(rng, 1, a - 1);
  const ans = a - b;
  return mk(T, `${a} − ${b} = ？`, plain(ans), intDistractors(ans, [a + b, ans + 1, ans - 1], rng, true));
};
const e1Ten: Pat = (rng) => {
  const a = randInt(rng, 1, 9);
  if (rng() < 0.5) {
    return mk('10のまとまり', `${a} + ？ = 10`, plain(10 - a), intDistractors(10 - a, [a, 10 + a, 9 - a], rng, true));
  }
  return mk('10のまとまり', `10 + ${a} = ？`, plain(10 + a), intDistractors(10 + a, [a, 10 - a, 10 + a + 10], rng, true));
};
const e1Carry: Pat = (rng) => {
  const a = randInt(rng, 2, 9);
  const b = randInt(rng, 11 - a > 2 ? 11 - a : 2, 9);
  const ans = a + b;
  return mk('くり上がり', `${a} + ${b} = ？`, plain(ans), intDistractors(ans, [ans + 10, ans - 10, ans - 1, ans + 1], rng, true));
};
const e1Borrow: Pat = (rng) => {
  const a = randInt(rng, 11, 18);
  const b = randInt(rng, a - 9, 9);
  const ans = a - b;
  return mk('くり下がり', `${a} − ${b} = ？`, plain(ans), intDistractors(ans, [b - (a - 10), ans + 10, ans + 1, ans - 1], rng, true));
};
const e1Three: Pat = (rng) => {
  const a = randInt(rng, 1, 9);
  const b = randInt(rng, 1, 9);
  const c = randInt(rng, 1, Math.min(9, 20 - a - b));
  const ans = a + b + c;
  return mk(T, `${a} + ${b} + ${c} = ？`, plain(ans), intDistractors(ans, [ans + 1, ans - 1, ans + 10], rng, true));
};
const e1Ten2: Pat = (rng) => {
  const a = randInt(rng, 11, 19);
  const b = a - 10;
  return mk('10のまとまり', `${a} は 10 と いくつ？`, plain(b), intDistractors(b, [a, b + 1, b - 1, 10], rng, true));
};

// ---------- e2 ----------
const e2Add: Pat = (rng) => {
  const a = randInt(rng, 10, 60);
  const b = randInt(rng, 3, 38);
  const ans = a + b;
  return mk(T, `${a} + ${b} = ？`, plain(ans), intDistractors(ans, [ans + 10, ans - 10, a - b], rng, true));
};
const e2Sub: Pat = (rng) => {
  const a = randInt(rng, 20, 99);
  const b = randInt(rng, 3, a - 1);
  const ans = a - b;
  return mk(T, `${a} − ${b} = ？`, plain(ans), intDistractors(ans, [ans + 10, ans - 10, a + b], rng, true));
};
const kuku: Pat = (rng) => {
  const a = randInt(rng, 2, 9);
  const b = randInt(rng, 2, 9);
  const ans = a * b;
  return mk('九九', `${a} × ${b} = ？`, plain(ans), intDistractors(ans, [ans + a, ans - a, ans + b, ans - b, a + b], rng, true));
};
const e2Kuku2: Pat = (rng) => {
  const a = randInt(rng, 2, 9);
  const b = randInt(rng, 2, 9);
  return mk('九九', `？ × ${b} = ${a * b}`, plain(a), intDistractors(a, [a + 1, a - 1, b, a * b - b], rng, true));
};
const e2Carry: Pat = (rng) => {
  for (;;) {
    const a = randInt(rng, 15, 89);
    const b = randInt(rng, 15, 89);
    if ((a % 10) + (b % 10) >= 10) {
      const ans = a + b;
      return mk(T, `${a} + ${b} = ？`, plain(ans), intDistractors(ans, [ans - 10, ans + 10, ans - 100 > 0 ? ans - 100 : ans + 20], rng, true));
    }
  }
};
const e2Borrow: Pat = (rng) => {
  for (;;) {
    const a = randInt(rng, 31, 99);
    const b = randInt(rng, 12, a - 1);
    if (a % 10 < b % 10) {
      const ans = a - b;
      return mk(T, `${a} − ${b} = ？`, plain(ans), intDistractors(ans, [ans + 10, ans - 10, a - b + 2], rng, true));
    }
  }
};
const e2Hundred: Pat = (rng) => {
  const b = randInt(rng, 11, 89);
  const ans = 100 - b;
  return mk(T, `100 − ${b} = ？`, plain(ans), intDistractors(ans, [ans + 10, ans - 10, b], rng, true));
};
const e2Unit: Pat = (rng) => {
  const n = randInt(rng, 2, 9);
  const kind = randInt(rng, 0, 7);
  const t = '単位';
  switch (kind) {
    case 0: return mk(t, '1m = ？cm', '100', intDistractors(100, [10, 1000, 60], rng, true));
    case 1: return mk(t, `${n}m = ？cm`, plain(n * 100), intDistractors(n * 100, [n * 10, n * 1000, n + 100], rng, true));
    case 2: return mk(t, '1時間 = ？分', '60', intDistractors(60, [100, 30, 24, 10], rng, true));
    case 3: return mk(t, `${n}cm = ？mm`, plain(n * 10), intDistractors(n * 10, [n * 100, n, n + 10], rng, true));
    case 4: return mk(t, `${n}L = ？dL`, plain(n * 10), intDistractors(n * 10, [n * 100, n, n + 10], rng, true));
    case 5: return mk(t, '1日 = ？時間', '24', intDistractors(24, [12, 60, 10, 100], rng, true));
    case 6: return mk(t, `${n}00cm = ？m`, plain(n), intDistractors(n, [n * 10, n * 100, n + 1], rng, true));
    default: return mk(t, `${n}0mm = ？cm`, plain(n), intDistractors(n, [n * 10, n * 100, n + 1], rng, true));
  }
};

// ---------- e3 ----------
const e3Add: Pat = (rng) => {
  const a = randInt(rng, 120, 899);
  const b = randInt(rng, 120, 599);
  const ans = a + b;
  return mk(T, `${a} + ${b} = ？`, plain(ans), intDistractors(ans, [ans + 10, ans - 10, ans + 100, ans - 100], rng, true));
};
const e3Sub: Pat = (rng) => {
  const b = randInt(rng, 120, 480);
  const a = randInt(rng, b + 50, 999);
  const ans = a - b;
  return mk(T, `${a} − ${b} = ？`, plain(ans), intDistractors(ans, [ans + 10, ans - 10, ans + 100, ans - 100], rng, true));
};
const e3Mul: Pat = (rng) => {
  const a = randInt(rng, 12, 49);
  const b = randInt(rng, 3, 9);
  const ans = a * b;
  return mk(T, `${a} × ${b} = ？`, plain(ans), intDistractors(ans, [ans + 10, ans - 10, ans + b, ans - b], rng, true));
};
const e3Mul3: Pat = (rng) => {
  const a = randInt(rng, 102, 399);
  const b = randInt(rng, 2, 5);
  const ans = a * b;
  return mk(T, `${a} × ${b} = ？`, plain(ans), intDistractors(ans, [ans + 10, ans - 10, ans + 100, ans - 100], rng, true));
};
const e3Div: Pat = (rng) => {
  const d = randInt(rng, 2, 9);
  const q = randInt(rng, 2, 9);
  return mk('わり算', `${d * q} ÷ ${d} = ？`, plain(q), intDistractors(q, [q + 1, q - 1, d], rng, true));
};
const e3Div2: Pat = (rng) => {
  const d = randInt(rng, 2, 9);
  const q = randInt(rng, 11, 30);
  return mk('わり算', `${d * q} ÷ ${d} = ？`, plain(q), intDistractors(q, [q + 10, q - 10, q + 1, q - 1], rng, true));
};
function remPair(rng: Rng): { a: number; d: number; q: number; r: number } {
  const d = randInt(rng, 3, 9);
  const q = randInt(rng, 2, 9);
  const r = randInt(rng, 1, d - 1);
  return { a: d * q + r, d, q, r };
}
const e3Rem: Pat = (rng) => {
  const { a, d, q, r } = remPair(rng);
  return mk('あまり', `${a} ÷ ${d} のあまりは？`, plain(r), intDistractors(r, [q, d - r, r + 1, r - 1], rng, true));
};
const e3RemFull: Pat = (rng) => {
  const { a, d, q, r } = remPair(rng);
  const correct = `${q}あまり${r}`;
  return mk('あまり', `${a} ÷ ${d} = ？(あまり形式)`, correct, pickDistractors(
    correct,
    [`${q}あまり${d - r}`, `${r}あまり${q}`, `${q + 1}あまり${r}`, `${q}あまり${r + 1 < d ? r + 1 : r - 1}`],
    [`${q - 1}あまり${r}`, `${q}あまり${r + 2}`],
    rng,
  ));
};
const e3Time: Pat = (rng) => {
  const kind = randInt(rng, 0, 3);
  const t = '時間';
  if (kind === 0) {
    const h = randInt(rng, 1, 9);
    const m = randInt(rng, 2, 11) * 5;
    const k = randInt(rng, 2, 8) * 5;
    let nh = h;
    let nm = m + k;
    if (nm >= 60) {
      nm -= 60;
      nh += 1;
    }
    const fm = (hh: number, mm: number) => `${hh}時${mm}分`;
    const c = fm(nh, nm);
    return mk(t, `${fm(h, m)}の ${k}分後は？`, c, pickDistractors(c, [fm(h, m + k >= 60 ? m + k : m + k), fm(nh + 1, nm), fm(h, nm), fm(nh, (nm + 10) % 60)], [fm(nh, (nm + 5) % 60), fm(nh - 1, nm)], rng));
  }
  if (kind === 1) {
    const h = randInt(rng, 1, 3);
    const m = randInt(rng, 5, 55);
    const total = h * 60 + m;
    const c = `${h}時間${m}分`;
    return mk(t, `${total}分 = ？`, c, pickDistractors(c, [`${h}時間${total - h * 100 > 0 ? total - h * 100 : m + 5}分`, `${h + 1}時間${m}分`, `${h}時間${60 - m}分`, `${h * 10}時間${m}分`], [`${h}時間${m + 5}分`, `${h + 2}時間${m}分`], rng));
  }
  if (kind === 2) {
    const a = randInt(rng, 5, 40);
    const b = a + randInt(rng, 5, 59 - a);
    const c = `${b - a}分`;
    return mk(t, `9時${a}分から 9時${b}分まで？`, c, pickDistractors(c, [`${b + a}分`, `${60 - a + b}分`, `${b - a + 10}分`], [`${b - a + 5}分`, `${Math.max(1, b - a - 5)}分`], rng));
  }
  const m = randInt(rng, 2, 9);
  return mk(t, `${m}分 = ？秒`, plain(m * 60), intDistractors(m * 60, [m * 100, m * 10, m + 60, m * 30], rng, true));
};
const e3Unit: Pat = (rng) => {
  const n = randInt(rng, 2, 9);
  const kind = randInt(rng, 0, 3);
  const t = '単位';
  if (kind === 0) return mk(t, `1km = ？m`, '1000', intDistractors(1000, [100, 10000, 60], rng, true));
  if (kind === 1) return mk(t, `${n}km = ？m`, plain(n * 1000), intDistractors(n * 1000, [n * 100, n * 10000, n + 1000], rng, true));
  if (kind === 2) return mk(t, `${n}kg = ？g`, plain(n * 1000), intDistractors(n * 1000, [n * 100, n * 10000, n + 1000], rng, true));
  return mk(t, `${n}L = ？mL`, plain(n * 1000), intDistractors(n * 1000, [n * 100, n * 10000, n + 1000], rng, true));
};

// ---------- e4（旧 elem4 を取り込み） ----------
const e4Add: Pat = (rng) => {
  const a = randInt(rng, 25, 99);
  const b = randInt(rng, 13, 89);
  const ans = a + b;
  return mk(T, `${a} + ${b} = ？`, plain(ans), intDistractors(ans, [ans + 10, ans - 10, a - b], rng, true));
};
const e4Sub: Pat = (rng) => {
  const a = randInt(rng, 50, 199);
  const b = randInt(rng, 13, a - 5);
  const ans = a - b;
  return mk(T, `${a} − ${b} = ？`, plain(ans), intDistractors(ans, [ans + 10, ans - 10, a + b], rng, true));
};
const e4Div: Pat = (rng) => {
  const d = randInt(rng, 2, 9);
  const q = randInt(rng, 12, 99);
  return mk('わり算', `${d * q} ÷ ${d} = ？`, plain(q), intDistractors(q, [q + 10, q - 10, q + 1, q - 1], rng, true));
};
const e4Mul2: Pat = (rng) => {
  const a = randInt(rng, 12, 49);
  const b = randInt(rng, 11, 39);
  const ans = a * b;
  return mk(T, `${a} × ${b} = ？`, plain(ans), intDistractors(ans, [ans + 10, ans - 10, ans + a, ans - b, ans + 100], rng, true));
};
const e4Mul1: Pat = (rng) => {
  const a = randInt(rng, 12, 49);
  const b = randInt(rng, 3, 9);
  const ans = a * b;
  return mk(T, `${a} × ${b} = ？`, plain(ans), intDistractors(ans, [ans + 10, ans - 10, ans + b, ans - b], rng, true));
};
const e4Add3: Pat = (rng) => {
  const a = randInt(rng, 120, 899);
  const b = randInt(rng, 120, 599);
  const ans = a + b;
  return mk(T, `${a} + ${b} = ？`, plain(ans), intDistractors(ans, [ans + 10, ans - 10, ans + 100, ans - 100], rng, true));
};
const e4Sub3: Pat = (rng) => {
  const b = randInt(rng, 120, 480);
  const a = randInt(rng, b + 50, 999);
  const ans = a - b;
  return mk(T, `${a} − ${b} = ？`, plain(ans), intDistractors(ans, [ans + 10, ans - 10, ans + 100, ans - 100], rng, true));
};
const e4DecAddSub: Pat = (rng) => {
  const add = rng() < 0.5;
  const a10 = add ? randInt(rng, 11, 79) : randInt(rng, 31, 79);
  const b10 = randInt(rng, 3, 29);
  const x10 = add ? a10 + b10 : a10 - b10;
  const f = (n: number) => fmtDec(n, 1);
  return mk('小数', `${f(a10)} ${add ? '+' : '−'} ${f(b10)} = ？`, f(x10), numD(x10, [x10 + 1, x10 - 1, x10 + 10, x10 - 10], f, rng, { nonNeg: true }));
};
const e4Frac: Pat = (rng) => {
  for (;;) {
    const d = randInt(rng, 4, 12);
    const a = randInt(rng, 1, d - 2);
    const b = randInt(rng, 1, d - 1 - a);
    if (gcd(a, d) !== 1 || gcd(b, d) !== 1) continue;
    const n = a + b;
    const correct = frac(n, d);
    return mk('分数', `${a}/${d} + ${b}/${d} = ？`, correct, pickDistractors(
      correct,
      [frac(n, d * 2), frac(n + 1, d), frac(n - 1, d), frac(a * b, d), frac(n, d + d - 1)],
      [frac(n + 2, d), frac(n, d + 1)],
      rng,
    ));
  }
};
const e4Round: Pat = (rng) => {
  const place = pickOne([10, 100, 1000], rng);
  const n = randInt(rng, 1200, 98999);
  if (n % place === 0) return e4Round(rng);
  const r = Math.round(n / place) * place;
  const fl = Math.floor(n / place) * place;
  const ce = Math.ceil(n / place) * place;
  const name = place === 10 ? '十' : place === 100 ? '百' : '千';
  return mk('がい数', `${n}を${name}の位で四捨五入`, plain(r), numD(r, [fl, ce, Math.round(n / (place * 10)) * place * 10], plain, rng, { step: place, nonNeg: true }));
};
const e4Angle: Pat = (rng) => {
  const kind = randInt(rng, 0, 2);
  if (kind === 0) {
    const a = randInt(rng, 3, 12) * 5;
    const b = randInt(rng, 3, 12) * 5;
    const ans = 180 - a - b;
    return mk('角度', `三角形の2角 ${a}°と${b}°。のこりは？`, `${ans}°`, numD(ans, [180 - a, a + b, 360 - a - b, 90 - a], withUnit('°'), rng, { nonNeg: true, step: 5 }));
  }
  if (kind === 1) {
    const a = randInt(rng, 5, 30) * 5;
    const ans = 180 - a;
    return mk('角度', `まっすぐな線上で ${a}°のとなりは？`, `${ans}°`, numD(ans, [90 - a > 0 ? 90 - a : a + 10, 360 - a, a, 180 + a], withUnit('°'), rng, { nonNeg: true, step: 5 }));
  }
  const a = randInt(rng, 6, 20) * 5;
  const b = randInt(rng, 6, 20) * 5;
  const c = randInt(rng, 6, 20) * 5;
  const ans = 360 - a - b - c;
  return mk('角度', `四角形の3角 ${a},${b},${c}。残りは？`, `${ans}°`, numD(ans, [180 - a - b - c, 360 - a - b, ans + 10, ans - 10], withUnit('°'), rng, { nonNeg: true, step: 5 }));
};
const e4Area: Pat = (rng) => {
  const kind = randInt(rng, 0, 2);
  if (kind === 0) {
    const a = randInt(rng, 3, 12);
    const b = randInt(rng, 3, 12);
    const ans = a * b;
    return mk('面積', `たて${a}cm よこ${b}cm の面積は？`, `${ans}cm²`, numD(ans, [2 * (a + b), a + b, ans + a, ans - b], withUnit('cm²'), rng, { nonNeg: true }));
  }
  if (kind === 1) {
    const a = randInt(rng, 3, 15);
    const ans = a * a;
    return mk('面積', `一辺${a}cm の正方形の面積は？`, `${ans}cm²`, numD(ans, [4 * a, 2 * a, a + a + 2, ans + a], withUnit('cm²'), rng, { nonNeg: true }));
  }
  const a = randInt(rng, 3, 12);
  const b = randInt(rng, 3, 12);
  return mk('面積', `面積${a * b}cm² たて${a}cm。よこは？`, `${b}cm`, numD(b, [a, a * b - a, b + 1, b - 1], withUnit('cm'), rng, { nonNeg: true }));
};
const e4Unit: Pat = (rng) => {
  const n = randInt(rng, 2, 9);
  const kind = randInt(rng, 0, 5);
  const t = '単位';
  if (kind === 0) return mk(t, `${n}km = ？m`, plain(n * 1000), intDistractors(n * 1000, [n * 100, n * 10000, n + 1000], rng, true));
  if (kind === 1) return mk(t, `${n}L = ？mL`, plain(n * 1000), intDistractors(n * 1000, [n * 100, n * 10000, n + 1000], rng, true));
  if (kind === 2) return mk(t, `${n}kg = ？g`, plain(n * 1000), intDistractors(n * 1000, [n * 100, n * 10000, n + 1000], rng, true));
  if (kind === 3) { const m = randInt(rng, 1, 9) * 100; return mk(t, `${n}km${m}m = ？m`, plain(n * 1000 + m), intDistractors(n * 1000 + m, [n * 100 + m, n * 10000 + m, n * 1000 + m * 10, n + m], rng, true)); }
  if (kind === 4) return mk(t, `${n * 1000}m = ？km`, plain(n), intDistractors(n, [n * 10, n * 100, n + 1], rng, true));
  const g = randInt(rng, 1, 9) * 100;
  return mk(t, `${n}kg${g}g = ？g`, plain(n * 1000 + g), intDistractors(n * 1000 + g, [n * 100 + g, n * 10000 + g, n + g], rng, true));
};

// ---------- e5 ----------
const decf = (p: number) => (n: number) => fmtDec(n, p);
const e5DecMul: Pat = (rng) => {
  const a10 = randInt(rng, 12, 59);
  const b = randInt(rng, 2, 9);
  const ans = a10 * b;
  return mk('小数', `${fmtDec(a10, 1)} × ${b} = ？`, fmtDec(ans, 1), numD(ans, [ans + 10, ans - 10], decf(1), rng, { nonNeg: true, strs: [fmtDec(ans, 2), fmtDec(ans, 0)] }));
};
const e5DecDiv: Pat = (rng) => {
  const q10 = randInt(rng, 12, 99);
  const b = randInt(rng, 2, 9);
  return mk('小数', `${fmtDec(q10 * b, 1)} ÷ ${b} = ？`, fmtDec(q10, 1), numD(q10, [q10 + 10, q10 - 10], decf(1), rng, { nonNeg: true, strs: [fmtDec(q10, 2), fmtDec(q10, 0)] }));
};
const e5DecMul2: Pat = (rng) => {
  const a10 = randInt(rng, 12, 59);
  const b10 = randInt(rng, 3, 9);
  const ans = a10 * b10;
  return mk('小数', `${fmtDec(a10, 1)} × ${fmtDec(b10, 1)} = ？`, fmtDec(ans, 2), numD(ans, [ans + 10, ans - 10, ans * 10], decf(2), rng, { nonNeg: true, strs: [fmtDec(ans, 1), fmtDec(ans, 3)] }));
};
const e5DecDiv2: Pat = (rng) => {
  const b10 = randInt(rng, 2, 9);
  const q = randInt(rng, 2, 19);
  return mk('小数', `${fmtDec(b10 * q, 1)} ÷ ${fmtDec(b10, 1)} = ？`, plain(q), intDistractors(q, [q * 10, Math.round(q / 10) || q + 2, q + 1, q - 1], rng, true));
};
const e5Ratio: Pat = (rng) => {
  const base = pickOne([40, 60, 80, 120, 200, 300, 400, 500, 800, 1000, 1200, 2000], rng);
  const p = pickOne([10, 20, 25, 30, 40, 50, 60, 75, 80], rng);
  const v = (base * p) / 100;
  return mk('割合', `${base}円の ${p}% は？`, `${v}円`, numD(v, [v * 10, v / 10, base - v, base + v, base / p], withUnit('円'), rng, { nonNeg: true }).map((s) => s));
};
const e5RatioFind: Pat = (rng) => {
  const base = pickOne([20, 25, 40, 50, 80, 100, 200], rng);
  const p = pickOne([10, 20, 25, 30, 40, 50, 60, 75, 80], rng);
  const v = (base * p) / 100;
  if (!Number.isInteger(v)) return e5RatioFind(rng);
  return mk('割合', `${v}は ${base}の何%？`, `${p}%`, numD(p, [100 - p, p * 10, p / 10, Math.round((base / v) * 100)], withUnit('%'), rng, { nonNeg: true, step: 5 }));
};
const e5Percent: Pat = (rng) => {
  const base = pickOne([200, 400, 500, 800, 1000, 1500, 2000], rng);
  const p = pickOne([10, 20, 30, 40, 50], rng);
  if (rng() < 0.5) {
    const v = (base * (100 + p)) / 100;
    return mk('割合', `${base}円の ${p}%増しは？`, `${v}円`, numD(v, [(base * p) / 100, base + p, (base * (100 - p)) / 100], withUnit('円'), rng, { nonNeg: true, step: 10 }));
  }
  const v = (base * (100 - p)) / 100;
  return mk('割合', `${base}円の ${p}%引きは？`, `${v}円`, numD(v, [(base * p) / 100, base - p, (base * (100 + p)) / 100], withUnit('円'), rng, { nonNeg: true, step: 10 }));
};
const e5Avg: Pat = (rng) => {
  const n = randInt(rng, 3, 5);
  const m = randInt(rng, 5, 20);
  const nums: number[] = [];
  let sum = 0;
  for (let i = 0; i < n - 1; i++) {
    const v = randInt(rng, Math.max(1, m - 4), m + 4);
    nums.push(v);
    sum += v;
  }
  nums.push(m * n - sum);
  if (nums[n - 1] < 1) return e5Avg(rng);
  return mk('平均', `${nums.join(', ')} の平均は？`, plain(m), intDistractors(m, [m * n, m + 1, m - 1, Math.max(...nums)], rng, true));
};
const e5AvgTotal: Pat = (rng) => {
  const n = randInt(rng, 3, 8);
  const m = randInt(rng, 40, 95);
  return mk('平均', `${n}回の平均が${m}点。合計は？`, `${n * m}点`, numD(n * m, [m + n, m * (n - 1), m * (n + 1), m / n], withUnit('点'), rng, { nonNeg: true, step: 10 }));
};
const e5Volume: Pat = (rng) => {
  const a = randInt(rng, 2, 9);
  const b = randInt(rng, 2, 9);
  const c = randInt(rng, 2, 9);
  const v = a * b * c;
  return mk('体積', `たて${a} よこ${b} 高さ${c}cm の体積は？`, `${v}cm³`, numD(v, [a + b + c, a * b, 2 * (a * b + b * c + c * a), v + a], withUnit('cm³'), rng, { nonNeg: true }));
};
const e5VolumeRev: Pat = (rng) => {
  const a = randInt(rng, 2, 9);
  const b = randInt(rng, 2, 9);
  const c = randInt(rng, 2, 9);
  return mk('体積', `体積${a * b * c}cm³ たて${a} よこ${b}。高さは？`, `${c}cm`, numD(c, [a * b, a + b, c + 1, c - 1], withUnit('cm'), rng, { nonNeg: true }));
};
const e5Cube: Pat = (rng) => {
  const a = randInt(rng, 2, 9);
  const v = a ** 3;
  return mk('体積', `一辺${a}cm の立方体の体積は？`, `${v}cm³`, numD(v, [a * a, 3 * a, 6 * a * a, a ** 2 * 3], withUnit('cm³'), rng, { nonNeg: true }));
};
const e5Gcd: Pat = (rng) => {
  for (;;) {
    const g = randInt(rng, 2, 6);
    const x = randInt(rng, 2, 6);
    const y = randInt(rng, 2, 6);
    if (x === y || gcd(x, y) !== 1) continue;
    const a = g * x;
    const b = g * y;
    if (rng() < 0.5) return mk('約数', `${a}と${b}の 最大公約数は？`, plain(g), intDistractors(g, [lcm(a, b), 1, Math.min(a, b), g * 2], rng, true));
    return mk('倍数', `${a}と${b}の 最小公倍数は？`, plain(lcm(a, b), ), intDistractors(lcm(a, b), [g, a * b, Math.max(a, b), lcm(a, b) * 2], rng, true));
  }
};
const e5Multiple: Pat = (rng) => {
  const k = randInt(rng, 3, 9);
  const N = randInt(rng, 30, 100);
  const ans = Math.floor(N / k);
  return mk('倍数', `1〜${N}に ${k}の倍数は何個？`, `${ans}個`, numD(ans, [ans + 1, ans - 1, Math.ceil(N / k) + 1, k], withUnit('個'), rng, { nonNeg: true }));
};
const e5FracAdd: Pat = (rng) => {
  for (;;) {
    const [a, b] = properFrac(rng, 2, 9);
    const [c, d] = properFrac(rng, 2, 9);
    const sub = rng() < 0.4;
    const num = sub ? a * d - c * b : a * d + c * b;
    if (num <= 0) continue;
    const den = b * d;
    const ans = frac(num, den);
    const f = (x: number, y: number) => frac(x, y);
    return mk('分数', `${a}/${b} ${sub ? '−' : '+'} ${c}/${d} = ？`, ans, pickDistractors(
      ans,
      [f(sub ? a - c : a + c, sub ? b - d || b : b + d), f(sub ? a - c : a + c, den), f(num, den * 2), f(num + 1, den), f(num - 1, den)].filter((s) => !s.startsWith('-') && !s.startsWith('0')),
      [f(num + 2, den), f(num, den + 1)],
      rng,
    ));
  }
};

// ---------- e6 ----------
const e6FracMul: Pat = (rng) => {
  const [a, b] = properFrac(rng, 2, 9);
  const [c, d] = properFrac(rng, 2, 9);
  const ans = frac(a * c, b * d);
  return mk('分数', `${a}/${b} × ${c}/${d} = ？`, ans, pickDistractors(
    ans,
    [frac(a * c, b + d), frac(a + c, b * d), frac(a * d, b * c), frac(a + c, b + d), frac(a * c + 1, b * d)],
    [frac(a * c, b * d + 1), frac(a * c + 2, b * d)],
    rng,
  ));
};
const e6FracDiv: Pat = (rng) => {
  const [a, b] = properFrac(rng, 2, 9);
  const [c, d] = properFrac(rng, 2, 9);
  const ans = frac(a * d, b * c);
  return mk('分数', `${a}/${b} ÷ ${c}/${d} = ？`, ans, pickDistractors(
    ans,
    [frac(a * c, b * d), frac(b * c, a * d), frac(a * d, b * d), frac(a * d + 1, b * c)],
    [frac(a * d, b * c + 1), frac(a * d + 2, b * c)],
    rng,
  ));
};
const e6FracMix: Pat = (rng) => {
  const [a, b] = properFrac(rng, 2, 8);
  const [c, d] = properFrac(rng, 2, 8);
  const [e, f] = properFrac(rng, 2, 8);
  // a/b × c/d ÷ e/f
  const ans = frac(a * c * f, b * d * e);
  return mk('分数', `${a}/${b} × ${c}/${d} ÷ ${e}/${f} = ？`, ans, pickDistractors(
    ans,
    [frac(a * c * e, b * d * f), frac(a * c, b * d * f * e), frac(a * d * f, b * c * e), frac(a * c * f + 1, b * d * e)],
    [frac(a * c * f, b * d * e + 1), frac(a * c * f + 2, b * d * e)],
    rng,
  ));
};
const e6Ratio: Pat = (rng) => {
  const a = randInt(rng, 1, 7);
  const b = randInt(rng, a + 1, 9);
  const k = randInt(rng, 2, 6);
  if (gcd(a, b) !== 1) return e6Ratio(rng);
  return mk('比', `${a}:${b} = ${a * k}:？`, plain(b * k), intDistractors(b * k, [b + k, b + a * k - a, b * k + a, a * k + b - a], rng, true));
};
const e6RatioSplit: Pat = (rng) => {
  const a = randInt(rng, 1, 6);
  const b = randInt(rng, a + 1, 8);
  if (gcd(a, b) !== 1) return e6RatioSplit(rng);
  const k = randInt(rng, 2, 9);
  const n = (a + b) * k;
  return mk('比', `${n}を ${a}:${b} に分ける。大きい方は？`, plain(b * k), intDistractors(b * k, [a * k, n / 2, b * k + k, b * k - k, n - b], rng, true));
};
const e6RatioPeople: Pat = (rng) => {
  const a = randInt(rng, 2, 7);
  const b = randInt(rng, 2, 8);
  if (a === b || gcd(a, b) !== 1) return e6RatioPeople(rng);
  const k = randInt(rng, 2, 7);
  return mk('比', `男:女=${a}:${b}。男${a * k}人なら女は？`, `${b * k}人`, numD(b * k, [a * k + (b - a), b + k, b * k + k, a + b], withUnit('人'), rng, { nonNeg: true }));
};
const e6Speed: Pat = (rng) => {
  const kind = randInt(rng, 0, 2);
  const v = pickOne([30, 40, 50, 60, 70, 80], rng);
  const t = randInt(rng, 2, 6);
  const t2 = '速さ';
  if (kind === 0) return mk(t2, `時速${v}kmで ${t}時間。道のりは？`, `${v * t}km`, numD(v * t, [v + t, v / t, v * t * 10], withUnit('km'), rng, { nonNeg: true, step: 10 }));
  if (kind === 1) return mk(t2, `${v * t}kmを ${t}時間。時速は？`, `${v}km`, numD(v, [v * t, v * t * t, t, v + t], withUnit('km'), rng, { nonNeg: true, step: 5 }));
  return mk(t2, `${v * t}kmを 時速${v}kmで。時間は？`, `${t}時間`, numD(t, [v * t * v, v, t + 1, t - 1], withUnit('時間'), rng, { nonNeg: true }));
};
const e6SpeedUnit: Pat = (rng) => {
  const m = randInt(rng, 2, 12) * 50;
  const kmh = (m * 60) / 1000;
  const f = (n: number) => fmtDec(n, 1);
  const s10 = Math.round(kmh * 10);
  if (rng() < 0.5) return mk('速さ', `分速${m}m は 時速何km？`, `${f(s10)}km`, numD(s10, [Math.round(m * 6), Math.round(m / 6), m, Math.round(m / 60 * 10)], (n) => `${f(n)}km`, rng, { nonNeg: true, step: 5 }));
  const sec = randInt(rng, 2, 9) * 5;
  return mk('速さ', `秒速${sec}m で 1分。道のりは？`, `${sec * 60}m`, numD(sec * 60, [sec * 100, sec * 10, sec + 60, sec * 30], withUnit('m'), rng, { nonNeg: true, step: 10 }));
};
const e6Circle: Pat = (rng) => {
  const kind = randInt(rng, 0, 2);
  const r = randInt(rng, 2, 12);
  const f2 = (n: number) => fmtDec(n, 2);
  if (kind === 0) {
    const ans = 314 * r * r;
    return mk('円', `半径${r}cm の円の面積は？(3.14)`, `${f2(ans)}cm²`, numD(ans, [314 * r * 2, 314 * r, 314 * 2 * r * r, 314 * r * r / 2], (n) => `${f2(Math.round(n))}cm²`, rng, { nonNeg: true, step: 314 }));
  }
  if (kind === 1) {
    const ans = 314 * 2 * r;
    return mk('円', `半径${r}cm の円周は？(3.14)`, `${f2(ans)}cm`, numD(ans, [314 * r * r, 314 * r, 314 * 2 * r * 2], (n) => `${f2(Math.round(n))}cm`, rng, { nonNeg: true, step: 314 }));
  }
  const ans = 314 * r * r;
  return mk('円', `直径${2 * r}cm の円の面積は？(3.14)`, `${f2(ans)}cm²`, numD(ans, [314 * 4 * r * r, 314 * 2 * r, 314 * r * 4, 314 * r], (n) => `${f2(Math.round(n))}cm²`, rng, { nonNeg: true, step: 314 }));
};
const e6Letter: Pat = (rng) => {
  const kind = randInt(rng, 0, 3);
  const t = '文字と式';
  if (kind === 0) {
    const a = randInt(rng, 2, 9);
    const b = randInt(rng, 1, 9);
    const x = randInt(rng, 2, 9);
    const ans = a * x + b;
    return mk(t, `x=${x} のとき ${a}x+${b} は？`, plain(ans), intDistractors(ans, [a + x + b, a * (x + b), a * x - b, a * x * b], rng, true));
  }
  if (kind === 1) {
    const a = randInt(rng, 2, 9);
    const x = randInt(rng, 2, 12);
    return mk(t, `x × ${a} = ${a * x} のとき x は？`, plain(x), intDistractors(x, [a * x * a, a * x - a, a, x + 1], rng, true));
  }
  if (kind === 2) {
    const a = randInt(rng, 3, 9);
    const x = randInt(rng, 4, 30);
    return mk(t, `x + ${a} = ${x + a} のとき x は？`, plain(x), intDistractors(x, [x + 2 * a, x + a + a, a, x + 1], rng, true));
  }
  const a = randInt(rng, 2, 9);
  const k = randInt(rng, 2, 9);
  return mk(t, `x ÷ ${a} = ${k} のとき x は？`, plain(a * k), intDistractors(a * k, [k, a + k, a * k + a, a * k - a], rng, true));
};

// ---------- 学年別パターン表 ----------
export const ELEM_PATTERNS: Record<'e1' | 'e2' | 'e3' | 'e4' | 'e5' | 'e6', { normal: Pat[]; hard: Pat[] }> = {
  e1: { normal: [e1Add, e1Sub, e1Ten, e1Ten2], hard: [e1Carry, e1Borrow, e1Three, e1Ten, e1Carry, e1Borrow] },
  e2: { normal: [e2Add, e2Sub, kuku, e2Unit], hard: [e2Carry, e2Borrow, e2Hundred, e2Kuku2, kuku, e2Unit] },
  e3: { normal: [e3Add, e3Sub, e3Mul, e3Div, e3Time], hard: [e3Mul3, e3Div2, e3Rem, e3RemFull, e3Time, e3Unit, e3Add] },
  e4: {
    normal: [e4Add, e4Sub, e4Div, e4Mul1, e4DecAddSub, e4Area, e4Unit, e4Angle],
    hard: [e4Mul2, e4Add3, e4Sub3, e4DecAddSub, e4Frac, e4Round, e4Angle, e4Area, e4Unit, e4Div],
  },
  e5: {
    normal: [e5DecMul, e5DecDiv, e5Ratio, e5RatioFind, e5Avg, e5Volume, e5Gcd],
    hard: [e5DecMul2, e5DecDiv2, e5FracAdd, e5Percent, e5AvgTotal, e5VolumeRev, e5Cube, e5Multiple, e5Gcd, e5RatioFind],
  },
  e6: {
    normal: [e6FracMul, e6FracDiv, e6Ratio, e6Speed, e6Circle, e6Letter],
    hard: [e6FracMix, e6FracDiv, e6RatioSplit, e6RatioPeople, e6SpeedUnit, e6Circle, e6Letter, e6Speed],
  },
};

export type { Draft };
