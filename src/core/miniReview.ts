/**
 * リザルト「おしかった知恵メモ」のミニ復習：かくす／めくる状態管理（純粋ロジック）。
 * 初期状態は「答えが見える」。かくすON中は 1 問ずつタップでめくり／再び隠せる。
 */
export interface MiniReviewState {
  /** 問題数 */
  readonly count: number;
  /** 「答えをかくす」がON */
  readonly hidden: boolean;
  /** いま答えがめくれて見えている問題（かくすON時のみ意味を持つ） */
  readonly flipped: readonly boolean[];
  /** かくすON中に一度でもめくった問題 */
  readonly seen: readonly boolean[];
}

export function createMiniReview(count: number): MiniReviewState {
  const n = Math.max(0, Math.floor(count));
  return { count: n, hidden: false, flipped: Array(n).fill(false), seen: Array(n).fill(false) };
}

/** 「答えをかくす」⇄「答えをぜんぶ見る」の切替。ONにするたび復習をやり直す。 */
export function toggleHidden(s: MiniReviewState): MiniReviewState {
  if (s.hidden) return { ...s, hidden: false };
  return { ...s, hidden: true, flipped: Array(s.count).fill(false), seen: Array(s.count).fill(false) };
}

/** 1問だけめくる／隠す。かくすOFF中や範囲外は何もしない。 */
export function toggleFlip(s: MiniReviewState, index: number): MiniReviewState {
  if (!s.hidden || !Number.isInteger(index) || index < 0 || index >= s.count) return s;
  const flipped = s.flipped.slice();
  const seen = s.seen.slice();
  flipped[index] = !flipped[index];
  if (flipped[index]) seen[index] = true;
  return { ...s, flipped, seen };
}

/** その問題の答えを表示するか */
export function isAnswerShown(s: MiniReviewState, index: number): boolean {
  return !s.hidden || !!s.flipped[index];
}

/** かくすON中に全問を一度はめくったか（0問ならfalse） */
export function isAllReviewed(s: MiniReviewState): boolean {
  return s.hidden && s.count > 0 && s.seen.every(Boolean);
}

/** トグルボタンを出すか（おしかった問題が0件なら出さない） */
export function showToggle(s: MiniReviewState): boolean {
  return s.count > 0;
}
