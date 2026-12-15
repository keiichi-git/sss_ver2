// マスター辞書展開ヘルパー（ステップ 2.6.1）。
// 「正しい対応表（辞書）」から問題行を作る。誤答を明示指定するか、同カテゴリの正解プールから決定的に選べる。
// 学年／受験ファイル側から必要な辞書だけを import すること（動的 import のチャンク分割を壊さない）。

/** 辞書 1 件：prompt と正解。wrong を省略するとプールから自動で誤答を選ぶ */
export interface DictEntry {
  prompt: string;
  correct: string;
  /** 明示的な誤答（指定時は自動選択しない） */
  wrong?: string[];
  /** 自動選択のとき、この語だけは誤答に混ぜない（実は正解になり得る言い換えなど） */
  avoid?: string[];
}

/** プールから、正解・avoid を除いた誤答を n 個、決定的に（再現性のある順で）選ぶ */
export function pickDistractors(correct: string, pool: readonly string[], n: number, seed: number, avoid: readonly string[] = []): string[] {
  const cands = [...new Set(pool)].filter((p) => p !== correct && !avoid.includes(p));
  if (cands.length < n) throw new Error(`誤答の候補が足りません: ${correct}`);
  const out: string[] = [];
  const step = Math.max(1, Math.floor(cands.length / n)) | 1; // 奇数ステップで巡回
  let i = (seed * 7 + 3) % cands.length;
  while (out.length < n) {
    const c = cands[i % cands.length];
    if (!out.includes(c)) out.push(c);
    i += step;
    if (out.length < n && i > cands.length * (n + 2) + seed + 50) {
      for (const x of cands) if (out.length < n && !out.includes(x)) out.push(x);
    }
  }
  return out;
}

/** 辞書 → [prompt, correct, distractors] の行配列。プールは省略時は辞書内の正解全体 */
export function expandDict(
  entries: readonly DictEntry[],
  opts: { pool?: readonly string[]; count?: number } = {},
): [prompt: string, correct: string, distractors: string[]][] {
  const count = opts.count ?? 3;
  const pool = opts.pool ?? entries.map((e) => e.correct);
  return entries.map((e, i) => [
    e.prompt,
    e.correct,
    e.wrong ? [...e.wrong] : pickDistractors(e.correct, pool, count, i, e.avoid),
  ]);
}
