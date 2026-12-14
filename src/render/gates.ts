// 中世の関所アーチ風・左右 2 連ゲート。左右は固定の中立色（左=スカイブルー／右=コーラル）で、
// 通過前に正誤が分からない。⚡ボーナスゲートだけは左右ともゴールド。
import type { GateQuestion, Side } from '../core/types';
import { View, scaleAt, yAt, halfWAt, roundRect, outlinedText, fitSize, clamp, sparkle } from './view';

export const PASS_FADE = 0.3; // 通過後にゲートが消えるまでの秒数

export interface GatePass {
  side: Side;
  correct: boolean;
  t: number; // 通過からの経過秒
}

export interface GateDrawOpts {
  /** アーチ上部の共通報酬リボン文字（gateRewardLabel の値） */
  reward: string;
  /** ⚡ボーナスゲートか */
  bonus: boolean;
}

export const GATE_LEFT = '#0EA5E9';
export const GATE_RIGHT = '#F97316';

const COLORS = {
  left: ['#38BDF8', GATE_LEFT, '#0284C7'],
  right: ['#FB923C', GATE_RIGHT, '#EA580C'],
  gold: ['#FDE68A', '#FBBF24', '#D97706'],
} as const;

function archPath(ctx: CanvasRenderingContext2D, x0: number, x1: number, top: number, bottom: number): void {
  const r = Math.min((x1 - x0) * 0.3, (bottom - top) * 0.32);
  ctx.beginPath();
  ctx.moveTo(x0, bottom);
  ctx.lineTo(x0, top + r);
  ctx.quadraticCurveTo(x0, top, x0 + r, top);
  ctx.lineTo(x1 - r, top);
  ctx.quadraticCurveTo(x1, top, x1, top + r);
  ctx.lineTo(x1, bottom);
  ctx.closePath();
}

export function drawGate(
  ctx: CanvasRenderingContext2D,
  v: View,
  q: GateQuestion,
  d: number,
  pass: GatePass | null,
  time: number,
  opts: GateDrawOpts,
): void {
  const s = scaleAt(d);
  const k = s * v.u;
  const y = yAt(v, d);
  const hw = halfWAt(v, d);
  const ph = 150 * k;
  const bottom = y - 6 * k;
  const top = bottom - ph;
  const gap = 3 * k;
  const bonus = opts.bonus;
  const baseAlpha = clamp((44 - d) / 8, 0, 1) * (pass ? clamp(1 - pass.t / PASS_FADE, 0, 1) : 1);

  ctx.save();
  ctx.globalAlpha = baseAlpha;

  // 石の支柱（3 本）
  const pw = 12 * k;
  for (const x of [v.cx - hw, v.cx, v.cx + hw]) {
    ctx.fillStyle = '#B8AF9E';
    ctx.fillRect(x - pw / 2, top - 8 * k, pw, ph + 14 * k);
    ctx.fillStyle = 'rgba(80,70,55,0.35)';
    for (let i = 1; i < 6; i++) ctx.fillRect(x - pw / 2, top - 8 * k + (i * (ph + 14 * k)) / 6, pw, Math.max(1, 1.5 * k));
  }

  const panels: { side: Side; x0: number; x1: number; text: string }[] = [
    { side: 'left', x0: v.cx - hw + pw / 2, x1: v.cx - gap - pw / 2, text: q.left },
    { side: 'right', x0: v.cx + gap + pw / 2, x1: v.cx + hw - pw / 2, text: q.right },
  ];
  for (const p of panels) {
    const pal = bonus ? COLORS.gold : COLORS[p.side];
    const panelW = p.x1 - p.x0;
    const g = ctx.createLinearGradient(0, top, 0, bottom);
    g.addColorStop(0, pal[0]);
    g.addColorStop(0.5, pal[1]);
    g.addColorStop(1, pal[2]);
    archPath(ctx, p.x0, p.x1, top, bottom);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = Math.max(1.5, 4 * k);
    ctx.strokeStyle = bonus ? '#FEF3C7' : '#FFFFFF';
    ctx.stroke();
    // 布のハイライト
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    roundRect(ctx, p.x0 + 8 * k, top + 10 * k, panelW - 16 * k, ph * 0.22, 8 * k);
    ctx.fill();
    // 通過後フラッシュ（通過した瞬間に正誤を伝える）
    if (pass && pass.side === p.side) {
      ctx.globalAlpha = baseAlpha * (0.55 + 0.35 * clamp(1 - pass.t / PASS_FADE, 0, 1));
      archPath(ctx, p.x0, p.x1, top, bottom);
      ctx.fillStyle = pass.correct ? '#10B981' : '#EF4444';
      ctx.fill();
      ctx.globalAlpha = baseAlpha;
    }
    const size = fitSize(ctx, p.text, panelW * 0.86, Math.min(ph * 0.5, 96 * v.u * s));
    outlinedText(ctx, p.text, (p.x0 + p.x1) / 2, top + ph * 0.58, size, '#FFFFFF', 'rgba(15,23,42,0.88)');
  }

  // 関所の梁（胸壁つき）
  const bx0 = v.cx - hw - pw;
  const bw = hw * 2 + pw * 2;
  const bh = 14 * k;
  ctx.fillStyle = '#A69C88';
  ctx.fillRect(bx0, top - bh - 4 * k, bw, bh);
  ctx.fillStyle = '#948A76';
  const cren = Math.max(4, Math.round(bw / (22 * k)));
  for (let i = 0; i < cren; i += 2) ctx.fillRect(bx0 + (bw * i) / cren, top - bh - 4 * k - 9 * k, bw / cren, 9 * k);

  // 共通の報酬リボン
  const rh = 30 * k;
  const ry = top - bh - 4 * k - 9 * k - rh * 0.55;
  const label = opts.reward;
  const size = fitSize(ctx, label, hw * 1.3, rh * 0.72);
  ctx.font = `900 ${size}px sans-serif`;
  const rw = Math.min(hw * 1.7, Math.max(hw * 0.7, ctx.measureText(label).width * 1.25 + 30 * k));
  const rg = ctx.createLinearGradient(0, ry - rh / 2, 0, ry + rh / 2);
  if (bonus) {
    rg.addColorStop(0, '#FDE047');
    rg.addColorStop(1, '#D97706');
  } else {
    rg.addColorStop(0, '#F87171');
    rg.addColorStop(1, '#B91C1C');
  }
  ctx.fillStyle = rg;
  ctx.beginPath();
  const nx = rh * 0.35;
  ctx.moveTo(v.cx - rw / 2, ry - rh / 2);
  ctx.lineTo(v.cx + rw / 2, ry - rh / 2);
  ctx.lineTo(v.cx + rw / 2 - nx, ry);
  ctx.lineTo(v.cx + rw / 2, ry + rh / 2);
  ctx.lineTo(v.cx - rw / 2, ry + rh / 2);
  ctx.lineTo(v.cx - rw / 2 + nx, ry);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, 3 * k);
  ctx.strokeStyle = '#FFFFFF';
  ctx.stroke();
  outlinedText(ctx, label, v.cx, ry + size * 0.03, size, '#FFFFFF', bonus ? '#92400E' : '#7F1D1D');

  if (bonus) {
    // キラキラ
    ctx.fillStyle = '#FFFBEB';
    for (let i = 0; i < 10; i++) {
      const f = (time * 0.35 + i / 10) % 1;
      const x = v.cx - hw + f * hw * 2;
      const yy = i % 2 ? top + ph * 0.1 : bottom - ph * 0.1;
      sparkle(ctx, x, yy, 9 * k * (0.5 + 0.5 * Math.sin(time * 7 + i * 2)));
    }
  }
  ctx.restore();
}
