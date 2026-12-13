// 左右 2 連ゲートの描画。左右は固定の中立色で、通過前に正誤が分からない。
import type { GateQuestion, Side } from '../core/types';
import { View, scaleAt, yAt, halfWAt, roundRect, outlinedText, fitSize, clamp } from './view';

export const PASS_FADE = 0.3; // 通過後にゲートが消えるまでの秒数

export interface GatePass {
  side: Side;
  correct: boolean;
  t: number; // 通過からの経過秒
}

const COLORS = {
  normal: { left: ['#38BDF8', '#0284C7'], right: ['#FB923C', '#EA580C'] },
  hard: { left: ['#FCD34D', '#D97706'], right: ['#FDE68A', '#F59E0B'] },
} as const;

function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fill();
}

export function drawGate(
  ctx: CanvasRenderingContext2D,
  v: View,
  q: GateQuestion,
  d: number,
  pass: GatePass | null,
  time: number,
): void {
  const s = scaleAt(d);
  const k = s * v.u;
  const y = yAt(v, d);
  const hw = halfWAt(v, d);
  const ph = 150 * k;
  const bottom = y - 6 * k;
  const top = bottom - ph;
  const gap = 3 * k;
  const hard = q.difficulty === 'hard';
  const pal = hard ? COLORS.hard : COLORS.normal;

  ctx.save();
  ctx.globalAlpha = clamp((44 - d) / 8, 0, 1) * (pass ? clamp(1 - pass.t / PASS_FADE, 0, 1) : 1);

  // 支柱
  ctx.fillStyle = '#CBD5E1';
  for (const x of [v.cx - hw, v.cx, v.cx + hw]) ctx.fillRect(x - 4 * k, top - 6 * k, 8 * k, ph + 12 * k);

  const panels: { side: Side; x0: number; x1: number; text: string }[] = [
    { side: 'left', x0: v.cx - hw, x1: v.cx - gap, text: q.left },
    { side: 'right', x0: v.cx + gap, x1: v.cx + hw, text: q.right },
  ];
  for (const p of panels) {
    const [c0, c1] = pal[p.side];
    const pw = p.x1 - p.x0;
    const g = ctx.createLinearGradient(0, top, 0, bottom);
    g.addColorStop(0, c0);
    g.addColorStop(1, c1);
    ctx.globalAlpha *= 0.95;
    ctx.fillStyle = g;
    roundRect(ctx, p.x0, top, pw, ph, 14 * k);
    ctx.fill();
    ctx.globalAlpha /= 0.95;
    ctx.lineWidth = Math.max(1.5, 4 * k);
    ctx.strokeStyle = hard ? '#FEF3C7' : '#FFFFFF';
    ctx.stroke();
    // ハイライト
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    roundRect(ctx, p.x0 + 6 * k, top + 6 * k, pw - 12 * k, ph * 0.28, 8 * k);
    ctx.fill();
    // 通過後フラッシュ
    if (pass && pass.side === p.side) {
      ctx.globalAlpha = (0.55 + 0.35 * clamp(1 - pass.t / PASS_FADE, 0, 1)) * (pass ? 1 : 0);
      ctx.fillStyle = pass.correct ? '#10B981' : '#EF4444';
      roundRect(ctx, p.x0, top, pw, ph, 14 * k);
      ctx.fill();
      ctx.globalAlpha = clamp((44 - d) / 8, 0, 1) * clamp(1 - pass.t / PASS_FADE, 0, 1);
    }
    // 選択肢の文字
    const size = fitSize(ctx, p.text, pw * 0.86, Math.min(ph * 0.52, 96 * v.u * s));
    outlinedText(ctx, p.text, (p.x0 + p.x1) / 2, top + ph * 0.55, size, '#FFFFFF', 'rgba(15,23,42,0.85)');
  }

  if (hard) {
    // キラキラ
    ctx.fillStyle = '#FFFBEB';
    for (let i = 0; i < 8; i++) {
      const f = (time * 0.35 + i / 8) % 1;
      const x = v.cx - hw + f * hw * 2;
      const yy = i % 2 ? top : bottom;
      star(ctx, x, yy, 8 * k * (0.5 + 0.5 * Math.sin(time * 7 + i * 2)));
    }
    // リボン
    const rw = Math.min(hw * 1.5, 300 * k);
    const rh = 28 * k;
    const g = ctx.createLinearGradient(0, top - rh - 8 * k, 0, top - 8 * k);
    g.addColorStop(0, '#FBBF24');
    g.addColorStop(1, '#D97706');
    ctx.fillStyle = g;
    roundRect(ctx, v.cx - rw / 2, top - rh - 8 * k, rw, rh, rh / 2);
    ctx.fill();
    ctx.lineWidth = Math.max(1.5, 3 * k);
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();
    outlinedText(ctx, '⚡チャレンジ ×2！', v.cx, top - rh / 2 - 8 * k, rh * 0.68, '#FFFFFF', '#92400E');
  }
  ctx.restore();
}
