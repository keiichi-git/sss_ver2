// 味方群衆（青い棒人間）と人数バッジの描画
import { View, roundRect, outlinedText, FONT } from './view';

export const MAX_DRAWN = 80;
const GOLDEN = 2.39996323;

interface Slot {
  idx: number;
  ox: number;
  oy: number;
}
// 単位空間での配置（フェーマスなひまわり配置）。奥(oy 小)から手前の順に並べ替え済み。
const SLOTS: Slot[] = (() => {
  const a: Slot[] = [];
  for (let i = 0; i < MAX_DRAWN; i++) {
    const r = Math.sqrt(i + 0.5);
    a.push({ idx: i, ox: Math.cos(i * GOLDEN) * r, oy: Math.sin(i * GOLDEN) * r * 0.5 });
  }
  return a.sort((p, q) => p.oy - q.oy);
})();

export const STICK_COLOR = '#2563EB';

/** 群衆の見た目の縦半径（バッジ位置の計算用） */
export function crowdRadiusY(v: View, scale: number, shown: number): number {
  return Math.sqrt(Math.max(1, shown)) * 0.85 * 15 * v.u * scale * 0.5;
}

export function drawCrowd(
  ctx: CanvasRenderingContext2D,
  v: View,
  x: number,
  y: number,
  scale: number,
  shown: number,
  time: number,
  runSpeed: number,
): void {
  const n = Math.min(MAX_DRAWN, Math.max(0, Math.floor(shown)));
  if (n <= 0) return;
  const sz = 15 * v.u * scale;
  const sp = sz * 0.85;
  // 影
  ctx.fillStyle = 'rgba(15,23,42,0.18)';
  ctx.beginPath();
  ctx.ellipse(x, y + sz * 0.1, sp * Math.sqrt(n) * 1.1 + sz, sp * Math.sqrt(n) * 0.5 + sz * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = STICK_COLOR;
  ctx.fillStyle = STICK_COLOR;
  ctx.lineWidth = sz * 0.26;
  ctx.lineCap = 'round';
  for (const s of SLOTS) {
    if (s.idx >= n) continue;
    const px = x + s.ox * sp;
    const py = y + s.oy * sp;
    const ph = time * 12 * runSpeed + s.idx * 1.7;
    const sw = Math.sin(ph) * 0.45 * sz;
    const bob = Math.abs(Math.sin(ph)) * 0.12 * sz * runSpeed;
    const hipY = py - 0.85 * sz - bob;
    const neckY = py - 1.6 * sz - bob;
    ctx.beginPath();
    ctx.moveTo(px, neckY);
    ctx.lineTo(px, hipY);
    ctx.moveTo(px, hipY);
    ctx.lineTo(px + sw, py);
    ctx.moveTo(px, hipY);
    ctx.lineTo(px - sw, py);
    ctx.moveTo(px, neckY + 0.2 * sz);
    ctx.lineTo(px - sw * 0.9 - 0.2 * sz, neckY + 0.75 * sz);
    ctx.moveTo(px, neckY + 0.2 * sz);
    ctx.lineTo(px + sw * 0.9 + 0.2 * sz, neckY + 0.75 * sz);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(px, neckY - 0.38 * sz, 0.42 * sz, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** 頭上の人数バッジ。count は正確な人数。pop は 0〜1 の弾み。 */
export function drawBadge(
  ctx: CanvasRenderingContext2D,
  v: View,
  x: number,
  y: number,
  scale: number,
  shown: number,
  count: number,
  pop: number,
): void {
  const text = String(Math.max(0, Math.round(count)));
  const k = (1 + 0.3 * pop) * Math.max(0.7, scale);
  const size = 30 * v.u * k;
  ctx.font = `900 ${size}px ${FONT}`;
  const tw = ctx.measureText(text).width;
  const bw = Math.max(size * 1.9, tw + size * 1.0);
  const bh = size * 1.45;
  const by = y - crowdRadiusY(v, scale, shown) - 2.4 * 15 * v.u * scale - bh;
  ctx.fillStyle = 'rgba(15,23,42,0.2)';
  roundRect(ctx, x - bw / 2 + 2, by + 4, bw, bh, bh / 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  roundRect(ctx, x - bw / 2, by, bw, bh, bh / 2);
  ctx.fill();
  ctx.lineWidth = Math.max(2, size * 0.12);
  ctx.strokeStyle = STICK_COLOR;
  ctx.stroke();
  outlinedText(ctx, text, x, by + bh / 2 + size * 0.03, size, STICK_COLOR, '#FFFFFF');
}
