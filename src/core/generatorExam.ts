// 受験対策モード（中学受験 junior／高校受験 high）の自動計算パターン（純粋 TS）。
import type { ExamMode, ExamTier, Rng } from './types';
import { pickOne } from './rng';
import {
  type Pat,
  frac,
  gcd,
  intDistractors,
  lcm,
  mk,
  numD,
  pickDistractors,
  polyStr,
  randInt,
  rootsStr,
} from './generatorUtil';
import { j2Prob, j2Prob2, simulPrompt, j3SqrtCalc } from './generatorJr';

const withUnit = (u: string) => (n: number) => `${n}${u}`;
const nz = (rng: Rng, lo: number, hi: number): number => {
  const v = randInt(rng, lo, hi);
  return v === 0 ? hi : v;
};
const divisorCount = (n: number): number => {
  let c = 0;
  for (let i = 1; i <= n; i++) if (n % i === 0) c++;
  return c;
};

// =============== 中学受験 ===============
const JT = '受験算数';

const jUekiStd: Pat = (rng) => {
  const d = pickOne([2, 3, 4, 5, 6, 8, 10], rng);
  const n = randInt(rng, 5, 15);
  if (rng() < 0.5) {
    const L = (n - 1) * d;
    return mk('植木算', `${d}mおきに木${n}本(両端あり)。道の長さは？`, `${L}m`, numD(L, [n * d, (n + 1) * d, (n - 2) * d, L + d], withUnit('m'), rng, { nonNeg: true, step: d }));
  }
  const L = (n - 1) * d;
  return mk('植木算', `長さ${L}mの道に ${d}mおき(両端あり)。何本？`, `${n}本`, numD(n, [n - 1, n + 1, L / d * 2, d], withUnit('本'), rng, { nonNeg: true }));
};
const jWaSa: Pat = (rng) => {
  const d = randInt(rng, 2, 15) * 2;
  const big = randInt(rng, d + 1, d + 30);
  const small = big - d;
  const s = big + small;
  return mk('和差算', `2数の和は${s} 差は${d}。大きい方は？`, String(big), intDistractors(big, [small, s / 2, big + d, s - d], rng, true));
};
const jSalt: Pat = (rng) => {
  const p = pickOne([4, 5, 6, 8, 10, 12, 15, 20], rng);
  const w = pickOne([100, 200, 300, 400, 500, 250, 150], rng);
  const v = (w * p) / 100;
  if (!Number.isInteger(v)) return jSalt(rng);
  return mk('食塩水', `${p}%の食塩水${w}gの 食塩は？`, `${v}g`, numD(v, [w - v, v * 10, v / 10, p, w / p], withUnit('g'), rng, { nonNeg: true }));
};
const jDivStd: Pat = (rng) => {
  const n = pickOne([12, 16, 18, 20, 24, 28, 30, 36], rng);
  const c = divisorCount(n);
  return mk('約数', `${n}の約数は何個？`, `${c}個`, numD(c, [c - 1, c + 1, c - 2, Math.floor(n / 2)], withUnit('個'), rng, { nonNeg: true }));
};
const jSeq: Pat = (rng) => {
  const a = randInt(rng, 1, 9);
  const d = randInt(rng, 2, 7);
  const n = randInt(rng, 8, 20);
  const ans = a + (n - 1) * d;
  return mk('規則性', `${a},${a + d},${a + 2 * d},${a + 3 * d}… の${n}番目は？`, String(ans), intDistractors(ans, [a + n * d, a + (n - 2) * d, a + n * d - d + 1, n * d], rng, true));
};
const jWeek: Pat = (rng) => {
  const days = ['月', '火', '水', '木', '金', '土', '日'];
  const s = randInt(rng, 0, 6);
  const n = randInt(rng, 10, 100);
  const ans = days[(s + n) % 7];
  return mk('日暦算', `今日は${days[s]}曜日。${n}日後は何曜日？`, `${ans}曜日`, pickDistractors(`${ans}曜日`, [`${days[(s + n + 1) % 7]}曜日`, `${days[(s + n - 1 + 7) % 7]}曜日`, `${days[(s + Math.floor(n / 7)) % 7]}曜日`], days.map((x) => `${x}曜日`), rng));
};
const jMeet: Pat = (rng) => {
  const a = randInt(rng, 4, 9) * 10;
  const b = randInt(rng, 2, 8) * 10;
  const t = randInt(rng, 2, 9);
  const D = (a + b) * t;
  return mk('旅人算', `${D}m離れ 分速${a},${b}mで向かう。何分後？`, `${t}分`, numD(t, [D / a, D / (a - b || 1), Math.round(D / (a * b / 10)), t + 1, t - 1], withUnit('分'), rng, { nonNeg: true }));
};
const jCrane: Pat = (rng) => {
  const n = randInt(rng, 6, 15);
  const k = randInt(rng, 1, n - 1);
  const f = 2 * (n - k) + 4 * k;
  return mk('つるかめ算', `つる(足2)かめ(足4)計${n}匹 足${f}本 かめ？`, `${k}匹`, numD(k, [n - k, f / 4 | 0, (f - 2 * n) / 4 + 1, k + 1], withUnit('匹'), rng, { nonNeg: true }));
};

const jUekiMid: Pat = (rng) => {
  const d = pickOne([2, 3, 4, 5, 6, 8, 10], rng);
  const n = randInt(rng, 6, 16);
  const kind = randInt(rng, 0, 2);
  if (kind === 0) {
    const L = n * d;
    return mk('植木算', `周${L}mの池に ${d}mおきに木。何本？`, `${n}本`, numD(n, [n + 1, n - 1, L / d + 2, L], withUnit('本'), rng, { nonNeg: true }));
  }
  if (kind === 1) {
    const L = (n - 1) * d;
    return mk('植木算', `${L}mの道の両側に ${d}mおき(両端)。計何本？`, `${2 * n}本`, numD(2 * n, [n, 2 * n - 1, 2 * n - 2, 2 * n + 2], withUnit('本'), rng, { nonNeg: true }));
  }
  const L = (n + 1) * d;
  return mk('植木算', `${L}mの道に ${d}mおき(両端なし)。何本？`, `${n}本`, numD(n, [n + 1, n + 2, n - 1, L / d], withUnit('本'), rng, { nonNeg: true }));
};
const jCraneMoney: Pat = (rng) => {
  const a = pickOne([50, 60, 80], rng);
  const b = pickOne([100, 120, 150], rng);
  const n = randInt(rng, 8, 16);
  const k = randInt(rng, 2, n - 2);
  const S = a * (n - k) + b * k;
  return mk('つるかめ算', `${a}円と${b}円 計${n}個 ${S}円。高い方は？`, `${k}個`, numD(k, [n - k, (S - a * n) / a | 0, (b * n - S) / (b - a) | 0, k + 1], withUnit('個'), rng, { nonNeg: true }));
};
const jChase: Pat = (rng) => {
  const b = randInt(rng, 3, 8) * 10;
  const diff = randInt(rng, 1, 4) * 10;
  const a = b + diff;
  const t = randInt(rng, 3, 15);
  const D = diff * t;
  return mk('旅人算', `${D}m先を分速${b}m。分速${a}mで追う。何分？`, `${t}分`, numD(t, [D / (a + b) | 0, D / a | 0, t + 1, t - 1, D / b | 0], withUnit('分'), rng, { nonNeg: true }));
};
const jSaltWater: Pat = (rng) => {
  for (let i = 0; i < 200; i++) {
    const p = pickOne([5, 8, 10, 12, 15, 20], rng);
    const w = pickOne([100, 200, 300, 400, 500], rng);
    const x = pickOne([50, 100, 200, 300, 400, 500], rng);
    const salt = (w * p) / 100;
    const q = (salt * 100) / (w + x);
    if (!Number.isInteger(q) || q < 1) continue;
    return mk('食塩水', `${p}%の食塩水${w}gに水${x}g。濃度は？`, `${q}%`, numD(q, [p, p - x / 100, p / 2, q + 1, Math.round(salt / x * 100)], withUnit('%'), rng, { nonNeg: true }));
  }
  return jSalt(rng);
};
const jDivMid: Pat = (rng) => {
  const n = pickOne([48, 60, 72, 80, 96, 100, 108, 120], rng);
  const c = divisorCount(n);
  if (rng() < 0.6) return mk('約数', `${n}の約数は何個？`, `${c}個`, numD(c, [c - 1, c + 1, c - 2, c + 2], withUnit('個'), rng, { nonNeg: true }));
  const m = pickOne([12, 18, 24, 30, 36, 48], rng);
  const g = divisorCount(gcd(n, m));
  return mk('約数', `${n}と${m}の公約数は何個？`, `${g}個`, numD(g, [divisorCount(n), divisorCount(m), g + 1, g - 1], withUnit('個'), rng, { nonNeg: true }));
};
const jSum: Pat = (rng) => {
  const n = randInt(rng, 12, 60);
  const kind = randInt(rng, 0, 1);
  if (kind === 0) {
    const ans = (n * (n + 1)) / 2;
    return mk('規則性', `1+2+3+…+${n} = ？`, String(ans), intDistractors(ans, [n * (n + 1), (n * (n - 1)) / 2, ans + n, ans - n, n * n], rng, true));
  }
  const m = randInt(rng, 5, 20);
  const ans = m * m;
  return mk('規則性', `1+3+5+…+${2 * m - 1} = ？`, String(ans), intDistractors(ans, [m * (m + 1), m * 2, ans + m, ans - m, (m - 1) * (m - 1)], rng, true));
};
const jLcm: Pat = (rng) => {
  const a = pickOne([4, 6, 8, 9, 10, 12, 15], rng);
  const b = pickOne([5, 6, 8, 10, 12, 14, 18], rng);
  if (a === b) return jLcm(rng);
  const l = lcm(a, b);
  return mk('倍数', `${a}分おきと${b}分おき。次に同時は何分後？`, `${l}分`, numD(l, [a * b, a + b, l * 2, Math.max(a, b), l / gcd(a, b)], withUnit('分'), rng, { nonNeg: true }));
};
const jSurplus: Pat = (rng) => {
  const n = randInt(rng, 5, 14);
  const a = randInt(rng, 3, 8);
  const b = a + randInt(rng, 1, 3);
  const r1 = randInt(rng, 1, b - 1);
  const total = a * n + r1;
  const lack = b * n - total;
  if (lack <= 0) return jSurplus(rng);
  return mk('差集め算', `${a}個ずつで${r1}余り ${b}個ずつで${lack}不足 人数？`, `${n}人`, numD(n, [n + 1, n - 1, total, r1 + lack, Math.round((r1 + lack) / (b - a)) + 1], withUnit('人'), rng, { nonNeg: true }));
};
const jProfit: Pat = (rng) => {
  const x = pickOne([400, 500, 600, 800, 1000, 1200, 2000], rng);
  const p = pickOne([10, 20, 25, 30, 40, 50], rng);
  const v = (x * (100 + p)) / 100;
  if (!Number.isInteger(v)) return jProfit(rng);
  return mk('割合', `原価${x}円に ${p}%の利益。定価は？`, `${v}円`, numD(v, [(x * p) / 100, x + p, (x * (100 - p)) / 100, v + x], withUnit('円'), rng, { nonNeg: true, step: 10 }));
};

const jUekiTop: Pat = (rng) => {
  const d = pickOne([3, 4, 5, 6, 8, 12], rng);
  const n = randInt(rng, 8, 25);
  const kind = randInt(rng, 0, 2);
  if (kind === 0) return mk('植木算', `${n}本の木を ${d}mおき(両端なし)。道の長さは？`, `${(n + 1) * d}m`, numD((n + 1) * d, [n * d, (n - 1) * d, (n + 2) * d, (n + 1) * d + d], withUnit('m'), rng, { nonNeg: true, step: d }));
  if (kind === 1) return mk('植木算', `片端だけに木。${n}本を ${d}mおき。道の長さは？`, `${n * d}m`, numD(n * d, [(n - 1) * d, (n + 1) * d, (n - 2) * d, n * d + d], withUnit('m'), rng, { nonNeg: true, step: d }));
  const k = randInt(rng, 2, 4);
  const L = (n - 1) * d * k;
  return mk('植木算', `${L}mの道に ${d * k}mおき(両端)。木の本数は？`, `${n}本`, numD(n, [n - 1, n + 1, L / d + 1, L / d - 1], withUnit('本'), rng, { nonNeg: true }));
};
const jCranePenalty: Pat = (rng) => {
  const a = pickOne([4, 5, 6, 8], rng);
  const b = randInt(rng, 1, 3);
  const n = pickOne([10, 12, 15, 20, 25], rng);
  const k = randInt(rng, Math.floor(n / 3), n - 2);
  const S = a * k - b * (n - k);
  if (S <= 0) return jCranePenalty(rng);
  return mk('つるかめ算', `正解${a}点 不正解-${b}点。${n}問で${S}点。正解は？`, `${k}問`, numD(k, [(S + b * n) / a | 0, n - k, (S + b * n) / (a + b) + 1 | 0, k + 1, k - 1], withUnit('問'), rng, { nonNeg: true }));
};
const jTraveler: Pat = (rng) => {
  for (let i = 0; i < 200; i++) {
    const a = randInt(rng, 4, 10) * 10;
    const b = randInt(rng, 2, 8) * 10;
    if (a === b) continue;
    const t = randInt(rng, 3, 20);
    const kind = randInt(rng, 0, 2);
    if (kind === 0) {
      const L = (a + b) * t;
      return mk('旅人算', `周${L}mを分速${a},${b}mで逆向き。何分後？`, `${t}分`, numD(t, [L / a | 0, L / Math.abs(a - b) | 0, t + 1, t - 1, (L / (a * b / 10)) | 0], withUnit('分'), rng, { nonNeg: true }));
    }
    if (kind === 1) {
      const L = Math.abs(a - b) * t;
      return mk('旅人算', `周${L}mを分速${a},${b}mで同向き。何分後？`, `${t}分`, numD(t, [L / (a + b) | 0, L / Math.max(a, b) | 0, t + 1, t - 1], withUnit('分'), rng, { nonNeg: true }));
    }
    const v = randInt(rng, 4, 20);
    const len = randInt(rng, 2, 20) * 10;
    const bridge = randInt(rng, 3, 30) * 10;
    if ((len + bridge) % v !== 0) continue;
    const s = (len + bridge) / v;
    return mk('通過算', `${len}mの電車 秒速${v}m。${bridge}mの橋を渡る秒数`, `${s}秒`, numD(s, [bridge / v | 0, len / v | 0, (bridge - len) / v | 0, s + 1], withUnit('秒'), rng, { nonNeg: true }));
  }
  return jChase(rng);
};
const jMix: Pat = (rng) => {
  for (let i = 0; i < 500; i++) {
    const p1 = pickOne([3, 4, 5, 6, 8, 10], rng);
    const p2 = pickOne([8, 10, 12, 15, 18, 20], rng);
    if (p1 >= p2) continue;
    const w1 = pickOne([100, 200, 300, 400], rng);
    const w2 = pickOne([100, 200, 300, 400, 500], rng);
    const salt = (w1 * p1 + w2 * p2) / 100;
    const q = (salt * 100) / (w1 + w2);
    if (!Number.isInteger(q)) continue;
    return mk('食塩水', `${p1}%${w1}gと${p2}%${w2}gを混ぜる。濃度は？`, `${q}%`, numD(q, [(p1 + p2) / 2 | 0, p1 + p2, Math.round((p1 * w2 + p2 * w1) / (w1 + w2)), q + 1, q - 1], withUnit('%'), rng, { nonNeg: true }));
  }
  return jSaltWater(rng);
};
const jDivTop: Pat = (rng) => {
  const kind = randInt(rng, 0, 2);
  if (kind === 0) {
    const a = randInt(rng, 1, 4);
    const b = randInt(rng, 1, 4);
    const c = randInt(rng, 0, 2);
    const ans = (a + 1) * (b + 1) * (c + 1);
    const s = `2${a === 1 ? '' : sup(a)}×3${b === 1 ? '' : sup(b)}${c > 0 ? `×5${c === 1 ? '' : sup(c)}` : ''}`;
    return mk('約数', `${s} の約数は何個？`, `${ans}個`, numD(ans, [a * b * (c || 1), (a + b + c), ans + (b + 1), ans - (a + 1), (a + 1) * (b + 1) * (c + 1) + (c + 1)], withUnit('個'), rng, { nonNeg: true }));
  }
  const n = pickOne([120, 144, 180, 210, 240, 360, 420, 504], rng);
  const c = divisorCount(n);
  if (kind === 1) return mk('約数', `${n}の約数は何個？`, `${c}個`, numD(c, [c - 1, c + 1, c - 2, c + 2, c / 2], withUnit('個'), rng, { nonNeg: true }));
  const odd = divisorCount(n / 2 ** (function (m: number) { let e = 0; while (m % 2 === 0) { m /= 2; e++; } return e; })(n));
  return mk('約数', `${n}の約数のうち奇数は何個？`, `${odd}個`, numD(odd, [c, c / 2, odd + 1, odd - 1, c - odd], withUnit('個'), rng, { nonNeg: true }));
};
function sup(n: number): string {
  return ['⁰', '¹', '²', '³', '⁴'][n] ?? String(n);
}
const jSeqTop: Pat = (rng) => {
  const kind = randInt(rng, 0, 3);
  if (kind === 0) {
    const fib = [1, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144];
    const n = randInt(rng, 8, 12);
    const ans = fib[n - 1];
    return mk('規則性', `1,1,2,3,5,8… の${n}番目は？`, String(ans), intDistractors(ans, [fib[n - 2], fib[n], ans + 1, ans * 2 - 1, ans - 2], rng, true));
  }
  if (kind === 1) {
    const N = pickOne([30, 60, 90, 100, 120], rng);
    const ans = N - Math.floor(N / 2) - Math.floor(N / 3) + Math.floor(N / 6);
    return mk('規則性', `1〜${N}で2でも3でも割れない数は？`, `${ans}個`, numD(ans, [N - Math.floor(N / 2) - Math.floor(N / 3), N / 3 | 0, ans + Math.floor(N / 6), N - Math.floor(N / 6)], withUnit('個'), rng, { nonNeg: true }));
  }
  if (kind === 2) {
    const a = randInt(rng, 2, 9);
    const d = randInt(rng, 2, 6);
    const n = randInt(rng, 10, 30);
    const ans = (n * (2 * a + (n - 1) * d)) / 2;
    if (!Number.isInteger(ans)) return jSeqTop(rng);
    return mk('規則性', `${a},${a + d},${a + 2 * d}… の最初の${n}個の和は？`, String(ans), intDistractors(ans, [n * (a + (n - 1) * d), ans + n, ans - d, n * (2 * a + (n - 1) * d)], rng, true));
  }
  const pairs: [number, number][] = [[40, 60], [30, 60], [60, 90], [20, 30], [30, 45], [50, 75], [60, 120], [45, 90]];
  const [a, b] = pickOne(pairs, rng);
  const ans = (2 * a * b) / (a + b);
  return mk('速さ', `時速${a}kmで行き ${b}kmで帰る。往復平均は？`, `${ans}km`, numD(ans, [(a + b) / 2, a + b, Math.abs(a - b), ans + 2, ans - 2], withUnit('km'), rng, { nonNeg: true }));
};

// =============== 高校受験 ===============
const hCalcStd: Pat = (rng) => {
  const t = '計算の工夫';
  const kind = randInt(rng, 0, 4);
  if (kind === 0) {
    const c = pickOne([20, 30, 40, 50, 60, 100], rng);
    const d = randInt(rng, 1, 4);
    const ans = c * c - d * d;
    return mk(t, `${c - d} × ${c + d} = ？`, String(ans), intDistractors(ans, [c * c, c * c + d * d, c * c - d, ans + 2 * d], rng, true));
  }
  if (kind === 1) {
    const b = randInt(rng, 1, 9);
    const a = 50 + b;
    const c = 50 - b;
    const ans = (a + c) * (a - c);
    return mk(t, `${a}² − ${c}² = ？`, String(ans), intDistractors(ans, [a * a + c * c, (a - c) * (a - c), ans + 100, ans - 100], rng, true));
  }
  if (kind === 2) {
    const k = randInt(rng, 12, 48);
    const ans = 25 * k;
    return mk(t, `25 × ${k} = ？`, String(ans), intDistractors(ans, [ans + 25, ans - 25, ans + 100, ans - 100], rng, true));
  }
  if (kind === 3) {
    const m = randInt(rng, 2, 9);
    const n = m * 10 + 5;
    const ans = m * (m + 1) * 100 + 25;
    return mk(t, `${n}² = ？`, String(ans), intDistractors(ans, [m * m * 100 + 25, m * (m + 1) * 100, ans + 100, ans - 100], rng, true));
  }
  const d = randInt(rng, 1, 4);
  const ans = 10000 - 200 * d + d * d;
  return mk(t, `${100 - d}² = ？`, String(ans), intDistractors(ans, [10000 - d * d, 10000 - 100 * d + d * d, 10000 - 200 * d, ans + 2 * d], rng, true));
};
const hSimulStd: Pat = (rng) => {
  const { prompt, x, y } = simulPrompt(rng);
  const askX = rng() < 0.5;
  const ans = askX ? x : y;
  return mk('連立方程式', `${prompt}→${askX ? 'x' : 'y'}=？`, String(ans), intDistractors(ans, [askX ? y : x, -ans, x + y, ans + 1, ans - 1], rng, false));
};
const hQuadStd: Pat = (rng) => {
  const a = randInt(rng, 1, 7);
  const b = randInt(rng, 1, 7);
  if (a === b) return hQuadStd(rng);
  const c = rootsStr(-a, -b);
  return mk('二次方程式', `${polyStr(a + b, a * b)}=0 → x = ？`, c, pickDistractors(c, [rootsStr(a, b), rootsStr(a, -b), rootsStr(-a, b)], [rootsStr(-a + 1, -b), rootsStr(-a, -b + 1), rootsStr(-a - 1, -b)], rng));
};
const hAngleStd: Pat = (rng) => {
  const t = '図形の角';
  const kind = randInt(rng, 0, 2);
  const u = withUnit('°');
  if (kind === 0) {
    const a = randInt(rng, 10, 70);
    return mk(t, `円で 円周角${a}°。中心角は？`, `${2 * a}°`, numD(2 * a, [a, a / 2 | 0, 180 - a, 360 - 2 * a], u, rng, { nonNeg: true, step: 5 }));
  }
  if (kind === 1) {
    const v = randInt(rng, 5, 17) * 4;
    return mk(t, `二等辺三角形の頂角${v}°。底角は？`, `${(180 - v) / 2}°`, numD((180 - v) / 2, [180 - v, v / 2, 90 - v, (180 - v) / 2 + 10], u, rng, { nonNeg: true, step: 5 }));
  }
  const a = randInt(rng, 4, 16) * 5;
  const b = randInt(rng, 4, 16) * 5;
  return mk(t, `△ABC ∠A=${a}° ∠B=${b}°。∠Cの外角`, `${a + b}°`, numD(a + b, [180 - a - b, 180 - a, 360 - a - b, a + b + 10], u, rng, { nonNeg: true, step: 5 }));
};

const hCalcMid: Pat = (rng) => {
  const t = '計算の工夫';
  const kind = randInt(rng, 0, 3);
  if (kind === 0) {
    const n = pickOne([101, 201, 301, 501, 1001, 2001, 2023], rng);
    return mk(t, `${n}² − ${n - 1} × ${n + 1} = ？`, '1', pickDistractors('1', [String(n), '0', '2', String(2 * n), String(n - 1)], ['-1', '3'], rng));
  }
  if (kind === 1) {
    const a = randInt(rng, 20, 90);
    const d = randInt(rng, 1, 5) * 2;
    const ans = (2 * a + d) * d;
    return mk(t, `${a + d}² − ${a}² = ？`, String(ans), intDistractors(ans, [d * d, (a + d) * 2 * d, a * d * 2, ans + d], rng, true));
  }
  if (kind === 2) {
    const n = pickOne([99, 199, 999, 49, 99, 499], rng);
    const ans = n * (n + 1);
    return mk(t, `${n}×${n} + ${n} = ？`, String(ans), intDistractors(ans, [n * n, ans + n, ans - n, n * n + 1], rng, true));
  }
  const a = randInt(rng, 3, 9);
  const b = randInt(rng, 3, 9);
  const c = randInt(rng, 2, 6);
  const ans = (a + b + 1) * c * 2;
  return mk(t, `${a}.5 × ${c * 2} + ${b}.5 × ${c * 2} = ？`, String(ans), intDistractors(ans, [(a + b) * c * 2, ans + c, (a + b + 1) * c, ans + 10], rng, true));
};
const hSimulMid: Pat = (rng) => {
  const { prompt, x, y } = simulPrompt(rng);
  const ans = x + y;
  return mk('連立方程式', `${prompt}→x+y`, String(ans), intDistractors(ans, [x - y, x, y, x * y, -ans], rng, false));
};
const hQuadMid: Pat = (rng) => {
  const a = nz(rng, -6, 6);
  const b = nz(rng, -6, 6);
  if (a === b) return hQuadMid(rng);
  const k = pickOne([1, 2, 3], rng);
  const c = rootsStr(a, b);
  const p = -(a + b) * k;
  const q = a * b * k;
  const lead = k === 1 ? '' : String(k);
  const mid = p === 0 ? '' : `${p < 0 ? '-' : '+'}${Math.abs(p) === 1 ? '' : Math.abs(p)}x`;
  const last = q === 0 ? '' : `${q < 0 ? '-' : '+'}${Math.abs(q)}`;
  return mk('二次方程式', `${lead}x²${mid}${last}=0 → x = ？`, c, pickDistractors(c, [rootsStr(-a, -b), rootsStr(a, -b), rootsStr(-a, b)], [rootsStr(a + 1, b), rootsStr(a, b + 1), rootsStr(a - 1, b)], rng));
};
const hCount: Pat = (rng) => {
  const kind = randInt(rng, 0, 3);
  const t = '場合の数';
  if (kind === 0) {
    const n = randInt(rng, 4, 8);
    const ans = (n * (n - 1)) / 2;
    return mk(t, `${n}人から2人を選ぶ。選び方は？`, `${ans}通り`, numD(ans, [n * (n - 1), n * 2, n * n, ans + n], withUnit('通り'), rng, { nonNeg: true }));
  }
  if (kind === 1) {
    const n = randInt(rng, 3, 6);
    let f = 1;
    for (let i = 2; i <= n; i++) f *= i;
    return mk(t, `${n}人が1列に並ぶ。並び方は？`, `${f}通り`, numD(f, [n * n, n * 2, f * n, f / n, f + n], withUnit('通り'), rng, { nonNeg: true }));
  }
  if (kind === 2) {
    const n = randInt(rng, 4, 7);
    const ans = n * (n - 1);
    return mk(t, `1〜${n}の数字で 2けたの整数(重複なし)`, `${ans}個`, numD(ans, [n * n, ans / 2, n * (n + 1), ans - n], withUnit('個'), rng, { nonNeg: true }));
  }
  const n = randInt(rng, 4, 7);
  const ans = (n * (n - 1) * (n - 2)) / 6;
  return mk(t, `${n}人から3人を選ぶ。選び方は？`, `${ans}通り`, numD(ans, [n * (n - 1) * (n - 2), (n * (n - 1)) / 2, n * 3, ans + n], withUnit('通り'), rng, { nonNeg: true }));
};
const hAngleMid: Pat = (rng) => {
  const t = '図形の角';
  const kind = randInt(rng, 0, 3);
  const u = withUnit('°');
  if (kind === 0) {
    const a = randInt(rng, 5, 17) * 5;
    return mk(t, `円に内接する四角形で ∠A=${a}°。向かう∠Cは？`, `${180 - a}°`, numD(180 - a, [a, 360 - a, 90 - a > 0 ? 90 - a : a + 10, 180 + a], u, rng, { nonNeg: true, step: 5 }));
  }
  if (kind === 1) {
    const n = randInt(rng, 5, 12);
    return mk(t, `内角の和が${(n - 2) * 180}°。何角形？`, `${n}角形`, numD(n, [n - 1, n + 1, n - 2, n + 2], withUnit('角形'), rng, { nonNeg: true }));
  }
  if (kind === 2) {
    const n = pickOne([5, 6, 8, 9, 10, 12], rng);
    const a = 180 - 360 / n;
    return mk(t, `1つの内角が${a}°の正多角形は？`, `正${n}角形`, numD(n, [n - 1, n + 1, n - 2, n + 2], (m) => `正${m}角形`, rng, { nonNeg: true }));
  }
  const a = randInt(rng, 5, 17) * 5;
  return mk(t, `弧ABの中心角${2 * a}°。円周角は？`, `${a}°`, numD(a, [2 * a, 180 - a, 2 * a - 10, a + 10], u, rng, { nonNeg: true, step: 5 }));
};

const hSimulTop: Pat = (rng) => {
  const x = randInt(rng, 2, 9);
  const k = pickOne([[2, 3], [3, 4], [1, 2], [2, 5], [3, 5], [1, 3]] as const, rng);
  const m = randInt(rng, 2, 8);
  const X = k[0] * m;
  const Y = k[1] * m;
  void x;
  if (rng() < 0.5) {
    return mk('連立方程式', `x:y=${k[0]}:${k[1]}、x+y=${X + Y}。x=？`, String(X), intDistractors(X, [Y, X + Y, m, (X + Y) / 2 | 0, Y - X], rng, true));
  }
  return mk('連立方程式', `x:y=${k[0]}:${k[1]}、y−x=${Y - X}。y=？`, String(Y), intDistractors(Y, [X, Y - X, m, X + Y, Y + 1], rng, true));
};
const hQuadTop: Pat = (rng) => {
  const kind = randInt(rng, 0, 1);
  if (kind === 0) {
    const k = randInt(rng, 3, 14);
    return mk('二次方程式', `連続する2つの正の整数の積が${k * (k + 1)}。小さい方は？`, String(k), intDistractors(k, [k + 1, k * (k + 1), k - 1, k * 2], rng, true));
  }
  const r = nz(rng, -6, 6);
  const s = nz(rng, -6, 6);
  if (r === s) return hQuadTop(rng);
  return mk('二次方程式', `${polyStr(-(r + s), r * s)}=0 の1解が ${r}。他方は？`, String(s), intDistractors(s, [-s, r + s, -r, r * s, s + 1], rng, false));
};
const hProbTop: Pat = (rng) => {
  const kind = randInt(rng, 0, 2);
  const t = '確率';
  if (kind === 0) {
    const preds: { label: string; f: (a: number, b: number) => boolean }[] = [
      { label: '少なくとも1つ偶数', f: (a, b) => a % 2 === 0 || b % 2 === 0 },
      { label: 'どちらかが1の目', f: (a, b) => a === 1 || b === 1 },
      { label: '和が3の倍数', f: (a, b) => (a + b) % 3 === 0 },
      { label: '積が12以上', f: (a, b) => a * b >= 12 },
      { label: '2つの目の差が2', f: (a, b) => Math.abs(a - b) === 2 },
      { label: '和が素数', f: (a, b) => [2, 3, 5, 7, 11].includes(a + b) },
    ];
    const p = pickOne(preds, rng);
    let cnt = 0;
    for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) if (p.f(a, b)) cnt++;
    const c = frac(cnt, 36);
    return mk(t, `サイコロ2個。${p.label}の確率は？`, c, pickDistractors(c, [frac(cnt, 12), frac(cnt, 6), frac(cnt + 1, 36), frac(cnt - 1, 36), frac(36 - cnt, 36)], [frac(1, 36), frac(1, 4), frac(1, 3)], rng));
  }
  if (kind === 1) {
    const r = randInt(rng, 2, 5);
    const w = randInt(rng, 2, 5);
    const n = r + w;
    const same = (r * (r - 1)) / 2 + (w * (w - 1)) / 2;
    const tot = (n * (n - 1)) / 2;
    const c = frac(same, tot);
    return mk(t, `赤${r}白${w}から同時に2個。同色の確率`, c, pickDistractors(c, [frac(tot - same, tot), frac(same, tot * 2), frac(r * r + w * w, n * n), frac(same + 1, tot), frac(r * w, tot)], [frac(1, tot), frac(1, 2)], rng));
  }
  const c = pickOne([[2, '3/8'], [1, '3/8'], [3, '1/8'], [0, '1/8']] as const, rng);
  return mk(t, `コイン3枚。表が${c[0]}枚になる確率は？`, c[1], pickDistractors(c[1], ['1/4', '1/2', '1/3', '3/4', '5/8'], ['1/6', '2/3'], rng));
};
const hAngleTop: Pat = (rng) => {
  const t = '図形の角';
  const kind = randInt(rng, 0, 3);
  const u = withUnit('°');
  if (kind === 0) {
    const a = randInt(rng, 10, 40) * 2;
    const ans = 90 - a / 2;
    return mk(t, `中心O ∠AOB=${a}° OA=OB。∠OABは？`, `${180 / 2 - a / 2}°`, numD(ans, [a / 2, 180 - a, 90 - a, ans + 10], u, rng, { nonNeg: true, step: 5 }));
  }
  if (kind === 1) {
    return mk(t, '星形五角形の5つの先の角の和は？', '180°', pickDistractors('180°', ['360°', '540°', '720°', '900°', '90°'], ['270°'], rng));
  }
  if (kind === 2) {
    const a = randInt(rng, 5, 15) * 5;
    return mk(t, `円の接線と弦のつくる角${a}°。弧の円周角は？`, `${a}°`, numD(a, [2 * a, 90 - a > 0 ? 90 - a : a + 20, 180 - a, a / 2 | 0], u, rng, { nonNeg: true, step: 5 }));
  }
  const n = randInt(rng, 5, 12);
  return mk(t, `${n}角形の対角線は 1頂点から何本？`, `${n - 3}本`, numD(n - 3, [n - 2, n - 1, n, n - 4], withUnit('本'), rng, { nonNeg: true }));
};
const hCalcTop: Pat = (rng) => {
  const t = '計算の工夫';
  const kind = randInt(rng, 0, 3);
  if (kind === 0) {
    const n = randInt(rng, 3, 12);
    const c = frac(n, n + 1);
    return mk(t, `1/(1×2)+…+1/(${n}×${n + 1}) = ？`, c, pickDistractors(c, [frac(n + 1, n + 2), frac(1, n + 1), frac(n - 1, n), frac(n, n + 2), frac(n, 2 * n)], [frac(1, 2), frac(n + 1, n)], rng));
  }
  if (kind === 1) {
    const a = pickOne([2, 3, 5, 6, 7], rng);
    const b = pickOne([2, 3, 5, 6, 7], rng);
    if (a === b) return hCalcTop(rng);
    return mk(t, `(√${a}+√${b})(√${a}−√${b}) = ？`, String(a - b), intDistractors(a - b, [a + b, b - a, a * b, a - b + 2], rng, false));
  }
  if (kind === 2) {
    const n = pickOne([99, 999, 9999, 199], rng);
    return mk(t, `${n}² + 2×${n} + 1 = ？`, String((n + 1) ** 2), intDistractors((n + 1) ** 2, [n * n + 1, n * n + 2 * n, (n + 1) * n, (n + 1) ** 2 + (n + 1)], rng, true));
  }
  return j3SqrtCalc(rng);
};

// ---------- 偏差値帯ごとのパターン表 ----------
export const EXAM_PATTERNS: Record<Exclude<ExamMode, 'none'>, Record<ExamTier, Pat[]>> = {
  junior: {
    std: [jUekiStd, jWaSa, jSalt, jDivStd, jSeq, jWeek, jMeet, jCrane],
    mid: [jUekiMid, jCraneMoney, jChase, jSaltWater, jDivMid, jSum, jLcm, jSurplus, jProfit, jCrane, jMeet],
    top: [jUekiTop, jCranePenalty, jTraveler, jMix, jDivTop, jSeqTop, jSurplus, jSaltWater, jCraneMoney],
  },
  high: {
    std: [hCalcStd, hSimulStd, hQuadStd, hAngleStd, j2Prob, j2Prob2],
    mid: [hCalcMid, hSimulMid, hQuadMid, hCount, hAngleMid, j2Prob2, hQuadStd],
    top: [hSimulTop, hQuadTop, hProbTop, hAngleTop, hCalcTop, hCount, hQuadMid, hCalcMid],
  },
};
void JT;
