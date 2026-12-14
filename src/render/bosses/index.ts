// ステージボスの描画。通常は専用 WebP 立ち絵（sprite.ts）。未読み込み時のみ簡素な色付きシルエットを描く。
import type { BossVisualKind } from '../../core/types';
import { View, clamp } from '../view';
import { getBossImage } from '../assets';
import { drawBossSprite } from './sprite';
import type { BossDraw, BossExpr } from './common';

export { DEFAULT_BOSS_DRAW } from './common';
export type { BossExpr, BossDraw } from './common';

/** 未読み込み時のシルエット色（衣装色, 頭上の印の色） */
const SILHOUETTE: Record<BossVisualKind, [string, string]> = {
  student: ['#4F46E5', '#FBBF24'],
  baron: ['#C026D3', '#FBBF24'],
  duchess: ['#A855F7', '#F8FAFC'],
  prince: ['#CBD5E1', '#FACC15'],
  king: ['#DC2626', '#FDE047'],
};

/** 頭部（頭の中心が原点・半径 0.19 の単位空間）。bossIcon の未読み込み時フォールバック */
export function drawBossHead(ctx: CanvasRenderingContext2D, kind: BossVisualKind, expr: BossExpr, _time: number, withGear = true): void {
  ctx.fillStyle = '#FDE2C4';
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 0.02;
  ctx.beginPath();
  ctx.arc(0, 0, 0.19, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#1E293B';
  for (const sg of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(sg * 0.07, -0.02, 0.022, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(0, expr === 'lose' ? 0.12 : 0.06, 0.05, expr === 'lose' ? Math.PI : 0, expr === 'lose' ? Math.PI * 2 : Math.PI);
  ctx.stroke();
  if (withGear) {
    ctx.fillStyle = SILHOUETTE[kind][1];
    ctx.beginPath();
    ctx.moveTo(-0.14, -0.15);
    ctx.lineTo(-0.1, -0.3);
    ctx.lineTo(0, -0.2);
    ctx.lineTo(0.1, -0.3);
    ctx.lineTo(0.14, -0.15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

/** 全身。足元が (b.x, b.groundY)。WebP 未読み込み時は頭＋ローブの簡素シルエット */
export function drawBoss(ctx: CanvasRenderingContext2D, v: View, b: BossDraw): void {
  const img = getBossImage(b.kind);
  if (img) {
    drawBossSprite(ctx, v, b, img);
    return;
  }
  if (b.appear <= 0) return;
  const H = 330 * v.u * b.scale * (b.kind === 'king' ? 1.12 : 1);
  const fleeX = b.flee > 0 ? b.fleeDir * Math.pow(b.flee, 1.7) * (v.w * 0.95 + H * 0.6) : 0;
  const [robe] = SILHOUETTE[b.kind];
  ctx.save();
  ctx.globalAlpha = clamp(b.appear * 2, 0, 1);
  ctx.translate(b.x + fleeX, b.groundY);
  ctx.scale(H, H);
  ctx.lineWidth = 0.02;
  ctx.strokeStyle = '#1E293B';
  ctx.fillStyle = robe;
  ctx.beginPath();
  ctx.moveTo(-0.17, -0.5);
  ctx.lineTo(0.17, -0.5);
  ctx.lineTo(0.25, -0.03);
  ctx.lineTo(-0.25, -0.03);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.translate(0, -0.7);
  drawBossHead(ctx, b.kind, b.flee > 0 || b.reform > 0 ? 'lose' : b.expr, b.time, b.reform <= 0);
  ctx.restore();
}
