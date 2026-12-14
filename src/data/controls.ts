// 操作の感度・判定のバランス調整値（実機で調整しやすいようロジックから分離）。
/** 押した位置からこの距離（px）までの動きは無視（軽く触れただけで動かない） */
export const DRAG_DEAD_ZONE_PX = 8;
/** 画面幅のこの割合ぶん指を動かすと、端から端（axis -1〜1 の幅 2）まで動く */
export const DRAG_FULL_SPAN_RATIO = 0.7; // = 0.35 画面幅で axis が 1 動く（2 × 0.35）
/** 群衆の横追従：時定数（大きいほどキビキビ）と最大速度（axis/秒） */
export const FOLLOW_RATE = 9;
export const FOLLOW_MAX_SPEED = 3.0;
/** 上フリック（ダッシュ）判定 */
export const FLICK_MIN_UP_PX = 60;
export const FLICK_RATIO = 2.0;
export const FLICK_MAX_MS = 300;
