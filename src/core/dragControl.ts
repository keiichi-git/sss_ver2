// ドラッグ操作の変換（純粋ロジック）。押した位置からの相対移動で目標横位置を決める。
import {
  DRAG_DEAD_ZONE_PX,
  DRAG_FULL_SPAN_RATIO,
  FLICK_MAX_MS,
  FLICK_MIN_UP_PX,
  FLICK_RATIO,
} from '../data/controls';

const clamp1 = (v: number): number => Math.max(-1, Math.min(1, v));

/** 押した瞬間の axis（startAxis）から、横移動量 dxPx に応じた目標 axis を返す。デッドゾーン付き */
export function dragToAxis(startAxis: number, dxPx: number, widthPx: number): number {
  if (widthPx <= 0) return clamp1(startAxis);
  const mag = Math.max(0, Math.abs(dxPx) - DRAG_DEAD_ZONE_PX);
  const eff = Math.sign(dxPx) * mag;
  return clamp1(startAxis + (eff / (widthPx * DRAG_FULL_SPAN_RATIO)) * 2);
}

/** 縦方向の動きが支配的か（このとき横操作は無視して誤動作を防ぐ） */
export function isVerticalDominant(dxPx: number, upPx: number): boolean {
  return upPx >= DRAG_DEAD_ZONE_PX * 2 && upPx >= Math.abs(dxPx) * FLICK_RATIO;
}

/** 上フリック（ダッシュ）か */
export function isUpFlick(dxPx: number, upPx: number, elapsedMs: number): boolean {
  return upPx >= FLICK_MIN_UP_PX && upPx >= Math.abs(dxPx) * FLICK_RATIO && elapsedMs <= FLICK_MAX_MS;
}

/** 追従：目標へ指数追従しつつ 1 フレームの移動量を最大速度で制限 */
export function followAxis(current: number, target: number, dt: number, rate: number, maxSpeed: number): number {
  const want = (target - current) * (1 - Math.exp(-rate * dt));
  const lim = maxSpeed * dt;
  return current + Math.max(-lim, Math.min(lim, want));
}
