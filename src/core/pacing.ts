// 道中のテンポ・視認性に関する純粋ロジック（描画・DOM 非依存）。
// 数値は world 単位（通常速度 2.5 / 秒）。

/** ギミック区間 1 つぶんのゲート間隔の延長（＝ 1.5 秒 × 速度 2.5） */
export const ACTION_EXTRA_DIST = 3.75;
/** ゲート通過点からギミックまでの距離（約 2.48 秒） */
export const GIMMICK_LEAD = 6.2;

/** この距離より遠いゲートでは群衆は完全不透明 */
export const CROWD_FADE_START = 6.0;
/** この距離以下で最小透明度に到達（文字と被る範囲） */
export const CROWD_FADE_FULL = 3.5;
/** 群衆・リーダーの最小不透明度 */
export const CROWD_MIN_ALPHA = 0.4;
/** ゲート通過後に不透明へ戻る時間（秒） */
export const CROWD_RECOVER_SEC = 0.15;

/**
 * i 番目のゲートを奥へずらす量。ギミック区間（afterGateIndex）が i より手前にある数 × ACTION_EXTRA_DIST。
 * 次のゲートの問題を読む時間（ゲート間隔 11.25）は削らない。
 */
export function gateExtraOffset(i: number, zoneGates: readonly number[]): number {
  let n = 0;
  for (const z of new Set(zoneGates)) if (z < i) n++;
  return n * ACTION_EXTRA_DIST;
}

/** 手前のアクティブゲートまでの距離 d に対する群衆の目標不透明度。通過後（d<=0）は 1 */
export function crowdAlphaTarget(d: number): number {
  if (d <= 0 || d >= CROWD_FADE_START) return 1;
  if (d <= CROWD_FADE_FULL) return CROWD_MIN_ALPHA;
  const t = (CROWD_FADE_START - d) / (CROWD_FADE_START - CROWD_FADE_FULL); // 0..1
  const e = t * t * (3 - 2 * t);
  return 1 - (1 - CROWD_MIN_ALPHA) * e;
}

/** 現在値を目標へ寄せる。薄くなる方向は目標に追従、戻る方向は CROWD_RECOVER_SEC で素早く 1 へ */
export function stepCrowdAlpha(cur: number, target: number, dt: number): number {
  if (target <= cur) return target;
  const step = ((1 - CROWD_MIN_ALPHA) / CROWD_RECOVER_SEC) * dt;
  return Math.min(target, cur + step);
}
