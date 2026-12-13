// 巨大レッドボスとHPバーの描画
import { View, roundRect, outlinedText, clamp } from './view';

export interface BossDraw {
  x: number;
  groundY: number;
  scale: number; // パース拡大率
  hp: number;
  maxHp: number;
  time: number;
  hit: number; // 0〜1 被弾フラッシュ
  defeat: number; // 0〜1 撃破演出の進行
  laugh: boolean; // 勝利（群衆が全滅）時の揺れ
}

export function drawBoss(ctx: CanvasRenderingContext2D, v: View, b: BossDraw): void {
  const H = 440 * v.u * b.scale;
  const W = H * 0.95;
  const bob = Math.sin(b.time * (b.laugh ? 14 : 3)) * H * (b.laugh ? 0.015 : 0.02);
  const fade = 1 - b.defeat;
  ctx.save();
  ctx.globalAlpha = clamp(fade, 0, 1);
  ctx.translate(b.x, b.groundY);
  if (b.defeat > 0) {
    ctx.rotate(b.defeat * 0.5);
    ctx.scale(1 + b.defeat * 0.3, 1 - b.defeat * 0.4);
  }
  // 影
  ctx.fillStyle = 'rgba(15,23,42,0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 0, W * 0.6, H * 0.07, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(0, bob);
  const lw = Math.max(3, H * 0.025);
  ctx.lineWidth = lw;
  ctx.strokeStyle = '#7F1D1D';
  // 足
  ctx.fillStyle = '#B91C1C';
  for (const sg of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(sg * W * 0.2, -H * 0.04, W * 0.14, H * 0.05, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  // 角
  ctx.fillStyle = '#FDE68A';
  for (const sg of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sg * W * 0.22, -H * 0.86);
    ctx.lineTo(sg * W * 0.4, -H * 1.04);
    ctx.lineTo(sg * W * 0.4, -H * 0.76);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // 腕・こぶし
  const arm = Math.sin(b.time * 4) * H * 0.02;
  ctx.fillStyle = '#EF4444';
  for (const sg of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(sg * W * 0.52, -H * 0.42 + arm * sg, H * 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  // 体
  const g = ctx.createLinearGradient(0, -H, 0, 0);
  g.addColorStop(0, '#F87171');
  g.addColorStop(1, '#DC2626');
  ctx.fillStyle = g;
  roundRect(ctx, -W * 0.42, -H * 0.92, W * 0.84, H * 0.88, W * 0.3);
  ctx.fill();
  ctx.stroke();
  // 目
  for (const sg of [-1, 1]) {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(sg * W * 0.17, -H * 0.62, W * 0.1, H * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.arc(sg * W * 0.15, -H * 0.6, H * 0.04, 0, Math.PI * 2);
    ctx.fill();
    // 怒り眉
    ctx.beginPath();
    ctx.moveTo(sg * W * 0.3, -H * 0.8);
    ctx.lineTo(sg * W * 0.06, -H * 0.72);
    ctx.lineWidth = lw * 1.6;
    ctx.stroke();
    ctx.lineWidth = lw;
  }
  // 口
  ctx.fillStyle = '#450A0A';
  roundRect(ctx, -W * 0.24, -H * 0.42, W * 0.48, H * 0.17, H * 0.04);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  for (let i = 0; i < 5; i++) {
    const tx = -W * 0.22 + (i * W * 0.44) / 5;
    ctx.beginPath();
    ctx.moveTo(tx, -H * 0.42);
    ctx.lineTo(tx + W * 0.04, -H * 0.34);
    ctx.lineTo(tx + W * 0.088, -H * 0.42);
    ctx.fill();
  }
  if (b.hit > 0) {
    ctx.globalAlpha = clamp(fade, 0, 1) * 0.5 * b.hit;
    ctx.fillStyle = '#FFFFFF';
    roundRect(ctx, -W * 0.42, -H * 0.92, W * 0.84, H * 0.88, W * 0.3);
    ctx.fill();
  }
  ctx.restore();

  // HP バー
  if (b.defeat < 0.6) {
    const bw = Math.min(W * 0.95, v.w * 0.8);
    const bh = 20 * v.u;
    const bx = b.x - bw / 2;
    const by = Math.max(6 * v.u, b.groundY + bob - H * 1.12 - bh - 6 * v.u);
    ctx.globalAlpha = 1 - b.defeat / 0.6;
    ctx.fillStyle = '#1F2937';
    roundRect(ctx, bx, by, bw, bh, bh / 2);
    ctx.fill();
    const r = clamp(b.hp / b.maxHp, 0, 1);
    if (r > 0) {
      const gg = ctx.createLinearGradient(0, by, 0, by + bh);
      gg.addColorStop(0, '#FCA5A5');
      gg.addColorStop(1, '#EF4444');
      ctx.fillStyle = gg;
      roundRect(ctx, bx + 2, by + 2, Math.max(bh - 4, (bw - 4) * r), bh - 4, (bh - 4) / 2);
      ctx.fill();
    }
    ctx.lineWidth = 2.5 * v.u;
    ctx.strokeStyle = '#FFFFFF';
    roundRect(ctx, bx, by, bw, bh, bh / 2);
    ctx.stroke();
    outlinedText(ctx, `HP ${Math.max(0, Math.ceil(b.hp))}`, b.x, by + bh / 2, bh * 0.72, '#FFFFFF', '#7F1D1D');
    ctx.globalAlpha = 1;
  }
}
