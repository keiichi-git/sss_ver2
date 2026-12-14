// 算数（elem4）・数学（jr3）の自動問題生成（純粋 TS）。
import type { CourseId, Difficulty, Question, Rng } from './types';
import { pickOne, shuffle } from './rng';

const randInt = (rng: Rng, min: number, max: number): number =>
  min + Math.floor(rng() * (max - min + 1));

/** 候補から正解と異なる・重複しない誘導解答を count 個選ぶ。extras を優先し、足りなければ fallback で補う。 */
function pickDistractors(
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
function intDistractors(correct: number, extras: number[], rng: Rng, nonNegative: boolean): string[] {
  const near = [1, -1, 2, -2, 3, -3, 10, -10, 4, -4, 5, -5].map((d) => correct + d);
  const f = (n: number) => (nonNegative ? n >= 0 : true);
  return pickDistractors(
    String(correct),
    extras.filter(f).map(String),
    near.filter(f).map(String),
    rng,
  );
}

type Draft = Pick<Question, 'topic' | 'prompt' | 'correct' | 'distractors'>;

// ---------- elem4 ----------

function elem4Normal(rng: Rng): Draft {
  const kind = randInt(rng, 0, 3);
  if (kind === 0) {
    const a = randInt(rng, 5, 60);
    const b = randInt(rng, 3, 39);
    const ans = a + b;
    return {
      topic: '計算',
      prompt: `${a} + ${b} = ？`,
      correct: String(ans),
      distractors: intDistractors(ans, [ans + 10, ans - 10, a - b], rng, true),
    };
  }
  if (kind === 1) {
    const a = randInt(rng, 20, 99);
    const b = randInt(rng, 3, a - 1);
    const ans = a - b;
    return {
      topic: '計算',
      prompt: `${a} − ${b} = ？`,
      correct: String(ans),
      distractors: intDistractors(ans, [ans + 10, ans - 10, a + b], rng, true),
    };
  }
  if (kind === 2) {
    const a = randInt(rng, 2, 9);
    const b = randInt(rng, 2, 9);
    const ans = a * b;
    return {
      topic: '計算',
      prompt: `${a} × ${b} = ？`,
      correct: String(ans),
      distractors: intDistractors(ans, [ans + a, ans - a, ans + b, ans - b, a + b], rng, true),
    };
  }
  const d = randInt(rng, 2, 9);
  const q = randInt(rng, 2, 9);
  return {
    topic: '計算',
    prompt: `${d * q} ÷ ${d} = ？`,
    correct: String(q),
    distractors: intDistractors(q, [q + 1, q - 1, d], rng, true),
  };
}

function elem4Hard(rng: Rng): Draft {
  const kind = randInt(rng, 0, 4);
  if (kind === 0) {
    const a = randInt(rng, 120, 899);
    const b = randInt(rng, 120, 599);
    const ans = a + b;
    return {
      topic: '計算',
      prompt: `${a} + ${b} = ？`,
      correct: String(ans),
      distractors: intDistractors(ans, [ans + 10, ans - 10, ans + 100, ans - 100], rng, true),
    };
  }
  if (kind === 1) {
    const b = randInt(rng, 120, 480);
    const a = randInt(rng, b + 50, 999);
    const ans = a - b;
    return {
      topic: '計算',
      prompt: `${a} − ${b} = ？`,
      correct: String(ans),
      distractors: intDistractors(ans, [ans + 10, ans - 10, ans + 100, ans - 100], rng, true),
    };
  }
  if (kind === 2) {
    const a = randInt(rng, 12, 49);
    const b = randInt(rng, 3, 9);
    const ans = a * b;
    return {
      topic: '計算',
      prompt: `${a} × ${b} = ？`,
      correct: String(ans),
      distractors: intDistractors(ans, [ans + 10, ans - 10, ans + b, ans - b], rng, true),
    };
  }
  if (kind === 3) {
    // 小数（0.1 刻み）
    const a10 = randInt(rng, 11, 79);
    const b10 = randInt(rng, 3, 29);
    const add = rng() < 0.5;
    const x10 = add ? a10 + b10 : a10 - b10;
    const fmt = (n10: number) => (n10 / 10).toFixed(1);
    return {
      topic: '小数',
      prompt: `${fmt(a10)} ${add ? '+' : '−'} ${fmt(b10)} = ？`,
      correct: fmt(x10),
      distractors: pickDistractors(
        fmt(x10),
        [fmt(x10 + 1), fmt(x10 - 1), fmt(x10 + 10), fmt(x10 - 10)].filter((s) => parseFloat(s) >= 0),
        [fmt(x10 + 2), fmt(x10 + 3), fmt(x10 + 20)],
        rng,
      ),
    };
  }
  // 同分母分数のたし算
  const d = randInt(rng, 4, 12);
  const a = randInt(rng, 1, d - 2);
  const b = randInt(rng, 1, d - 1 - a);
  const n = a + b;
  const correct = `${n}/${d}`;
  return {
    topic: '分数',
    prompt: `${a}/${d} + ${b}/${d} = ？`,
    correct,
    distractors: pickDistractors(
      correct,
      [`${n}/${d * 2}`, `${n + 1}/${d}`, `${n - 1}/${d}`, `${a * b}/${d}`],
      [`${n + 2}/${d}`, `${n}/${d + 1}`],
      rng,
    ),
  };
}

// ---------- jr3 ----------

const sgn = (n: number): string => (n < 0 ? `-${-n}` : `+${n}`);
const paren = (n: number): string => (n < 0 ? `(${n})` : String(n));

function jr3Normal(rng: Rng): Draft {
  const kind = randInt(rng, 0, 3);
  if (kind === 0) {
    // 正負の数の加減
    const a = randInt(rng, -12, 12) || 5;
    const b = randInt(rng, -12, 12) || -4;
    const ans = a + b;
    return {
      topic: '正負の数',
      prompt: `${paren(a)} + ${paren(b)} = ？`,
      correct: String(ans),
      distractors: intDistractors(ans, [a - b, -ans, b - a, Math.abs(a) + Math.abs(b)], rng, false),
    };
  }
  if (kind === 1) {
    // 正負の数の乗法
    const a = randInt(rng, -9, 9) || 6;
    const b = randInt(rng, -9, 9) || -7;
    const ans = a * b;
    return {
      topic: '正負の数',
      prompt: `${paren(a)} × ${paren(b)} = ？`,
      correct: String(ans),
      distractors: intDistractors(ans, [-ans, a + b, ans + a, ans - b], rng, false),
    };
  }
  if (kind === 2) {
    // 一次方程式 ax+b=c
    const a = randInt(rng, 2, 9);
    const x = randInt(rng, -8, 9);
    const b = randInt(rng, -9, 9) || 3;
    const c = a * x + b;
    return {
      topic: '一次方程式',
      prompt: `${a}x${sgn(b)}=${c} → x = ？`,
      correct: String(x),
      distractors: intDistractors(x, [-x, x + 1, x - 1, c - b], rng, false),
    };
  }
  // 文字式の値
  const a = randInt(rng, 2, 7);
  const b = randInt(rng, 1, 9);
  const x = randInt(rng, -5, 6);
  const ans = a * x + b;
  return {
    topic: '文字式',
    prompt: `x=${x} のとき ${a}x+${b} = ？`,
    correct: String(ans),
    distractors: intDistractors(ans, [a * x - b, a + x + b, -a * x + b], rng, false),
  };
}

/** x²+px+q 形式の文字列 */
function polyStr(p: number, q: number): string {
  let s = 'x²';
  if (p !== 0) s += (p < 0 ? '-' : '+') + (Math.abs(p) === 1 ? '' : Math.abs(p)) + 'x';
  if (q !== 0) s += (q < 0 ? '-' : '+') + Math.abs(q);
  return s;
}
const factorStr = (a: number): string => `(x${a < 0 ? '-' : '+'}${Math.abs(a)})`;
/** 順序に依らない正規形（昇順） */
const factorsStr = (a: number, b: number): string => {
  const [s, t] = a <= b ? [a, b] : [b, a];
  return factorStr(s) + factorStr(t);
};
const rootsStr = (a: number, b: number): string => `x=${Math.min(a, b)},${Math.max(a, b)}`;

function jr3Hard(rng: Rng): Draft {
  const kind = randInt(rng, 0, 5);
  if (kind === 0) {
    // 平方根の簡単化
    const m = pickOne([2, 3, 5, 6, 7], rng);
    const k = randInt(rng, 2, 6);
    const correct = `${k}√${m}`;
    return {
      topic: '平方根',
      prompt: `√${k * k * m} = ？`,
      correct,
      distractors: pickDistractors(
        correct,
        [`${m}√${k}`, `${k + 1}√${m}`, `${k}√${m + 1}`, `${k * m}√${k}`],
        [`${k - 1 || k + 2}√${m}`, `${k}√${m + 2}`],
        rng,
      ),
    };
  }
  if (kind === 1 || kind === 2) {
    // 展開 / 因数分解
    let a = randInt(rng, -6, 6) || 2;
    let b = randInt(rng, -6, 6) || -3;
    if (kind === 2 && a === b) b = a === 1 ? 2 : a - 1 || 1;
    if (b === 0) b = 1;
    const p = a + b;
    const q = a * b;
    if (kind === 1) {
      const correct = polyStr(p, q);
      return {
        topic: '展開',
        prompt: `${factorStr(a)}${factorStr(b)} を展開！`,
        correct,
        distractors: pickDistractors(
          correct,
          [polyStr(p, -q), polyStr(-p, q), polyStr(p, a + b + q), polyStr(a - b, q)],
          [polyStr(p + 1, q), polyStr(p, q + 1), polyStr(p, q - 1)],
          rng,
        ),
      };
    }
    const correct = factorsStr(a, b);
    return {
      topic: '因数分解',
      prompt: `${polyStr(p, q)} を分解！`,
      correct,
      distractors: pickDistractors(
        correct,
        [factorsStr(-a, -b), factorsStr(a, -b), factorsStr(-a, b)].filter(
          (s) => s !== correct,
        ),
        [factorsStr(a + 1, b), factorsStr(a, b + 1), factorsStr(a - 1, b)],
        rng,
      ),
    };
  }
  if (kind === 3) {
    // 二次方程式の解
    const a = randInt(rng, -6, 6) || 1;
    let b = randInt(rng, -6, 6) || 4;
    if (a === b) b = a + 2 || 3;
    const correct = rootsStr(a, b);
    return {
      topic: '二次方程式',
      prompt: `${polyStr(a + b, a * b)}=0 → x = ？`,
      correct,
      distractors: pickDistractors(
        correct,
        [rootsStr(-a, -b), rootsStr(a, -b), rootsStr(-a, b)].filter((s) => s !== correct),
        [rootsStr(a + 1, b), rootsStr(a, b + 1), rootsStr(a - 1, b)],
        rng,
      ),
    };
  }
  // 一次関数の値
  const a = pickOne([-3, -2, 2, 3, 4], rng);
  const b = randInt(rng, -6, 6) || 1;
  const x = randInt(rng, -4, 5) || 2;
  const ans = a * x + b;
  const bs = b < 0 ? `-${-b}` : `+${b}`;
  return {
    topic: '一次関数',
    prompt: `y=${a}x${bs} で x=${x} なら y = ？`,
    correct: String(ans),
    distractors: intDistractors(ans, [a * x - b, -ans, a + x + b], rng, false),
  };
}

/**
 * 計算系の問題を 1 問自動生成する。
 * @param serial id 用の連番（`gen-${course}-${serial}`）
 */
export function generateMathQuestion(
  course: CourseId,
  difficulty: Difficulty,
  rng: Rng,
  serial: number,
): Question {
  const subject = course === 'elem4' ? '算数' : '数学';
  const draft =
    course === 'elem4'
      ? difficulty === 'hard'
        ? elem4Hard(rng)
        : elem4Normal(rng)
      : difficulty === 'hard'
        ? jr3Hard(rng)
        : jr3Normal(rng);
  return {
    id: `gen-${course}-${serial}`,
    subject,
    difficulty,
    ...draft,
  };
}
