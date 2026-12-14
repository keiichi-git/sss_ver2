// 描画共通: ビュー情報・奥行きパース投影・テキスト補助

export interface View {
  w: number;
  h: number;
  cx: number;
  horizon: number;
  playerY: number;
  halfW0: number; // 群衆位置(playerY)でのコース半幅
  u: number; // 画面サイズに応じた基準スケール
}

export const FONT = '"Hiragino Sans","Yu Gothic","Noto Sans JP","Meiryo",sans-serif';

export function makeView(w: number, h: number): View {
  const horizon = h * 0.235; // 背景イラストの王城の門の高さ（消失点）に合わせる
  return {
    w,
    h,
    cx: w / 2,
    horizon,
    playerY: h * 0.74,
    halfW0: Math.min(w * 0.5, h * 0.52),
    u: Math.max(0.6, Math.min(h / 700, w / 360)),
  };
}

/** 距離 d(0=群衆位置, 大きいほど奥) → 拡大率 */
export function scaleAt(d: number): number {
  return 1 / (1 + Math.max(d, -4) * 0.11);
}
export function yAt(v: View, d: number): number {
  return v.horizon + (v.playerY - v.horizon) * scaleAt(d);
}
export function halfWAt(v: View, d: number): number {
  return v.halfW0 * scaleAt(d);
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/** 太字・縁取り付きの中央揃えテキスト */
export function outlinedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  fill: string,
  stroke: string,
): void {
  ctx.font = `900 ${size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(2, size * 0.2);
  ctx.strokeStyle = stroke;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

/** maxW に収まる文字サイズ */
export function fitSize(ctx: CanvasRenderingContext2D, text: string, maxW: number, size: number): number {
  ctx.font = `900 ${size}px ${FONT}`;
  const m = ctx.measureText(text).width;
  return m > maxW ? Math.max(6, (size * maxW) / m) : size;
}

export const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const easeOut = (t: number): number => 1 - (1 - t) * (1 - t);
export const easeIn = (t: number): number => t * t;

/** 4 つ角のきらめき星を塗りつぶしパスで描く（fillStyle は呼び出し側で設定） */
export function sparkle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  if (r <= 0.3) return;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fill();
}

/** 5 つ角の星 */
export function star5(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}
