// 長い選択肢の 2 行折り返し（純粋ロジック）。ゲート・ボス戦ボタンの両方で使う。
export const WRAP_MIN_LENGTH = 5;

const BREAK_AFTER = new Set(['、', '・', '/', '／', ' ', '　', 'の', 'を', 'に', 'が', 'は', 'で', 'と', 'も', 'へ', 'や', 'か']);

/**
 * 選択肢を最大 2 行に分ける。WRAP_MIN_LENGTH 未満は 1 行のまま。
 * 区切り（助詞・記号・空白）が中央付近にあればそこで、なければ中央で割る。
 */
export function wrapChoice(text: string): string[] {
  const chars = Array.from(text.trim());
  const n = chars.length;
  if (n < WRAP_MIN_LENGTH) return [chars.join('')];
  const mid = n / 2;
  let best = -1;
  let bestDist = Infinity;
  // 切れ目 i = 「chars[i-1] の後ろ」。両行が最低 2 文字になる範囲だけ候補
  for (let i = 2; i <= n - 2; i++) {
    const c = chars[i - 1];
    if (!BREAK_AFTER.has(c)) continue;
    const d = Math.abs(i - mid);
    if (d <= n * 0.25 && d < bestDist) {
      best = i;
      bestDist = d;
    }
  }
  if (best < 0) best = Math.ceil(mid);
  const a = chars.slice(0, best).join('').trimEnd();
  const b = chars.slice(best).join('').trimStart();
  return b ? [a, b] : [a];
}
