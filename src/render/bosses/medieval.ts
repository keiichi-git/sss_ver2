// 中世ワールドのボス 5 体（student / baron / duchess / prince / king）の個性描画。
import type { BossVisualKind } from '../../core/types';
import { sparkle } from '../view';
import { OUT, LW, circ, ell, poly, line, grad, type BossEra, type Look } from './common';

const LOOKS: Record<BossVisualKind, Look> = {
  student: { robe: ['#4F46E5', '#3730A3'], cape: '#1E3A8A', bwTop: 0.16, bwMid: 0.19, bwBot: 0.19, trim: '#FBBF24' },
  baron: { robe: ['#C026D3', '#9D174D'], cape: null, bwTop: 0.2, bwMid: 0.34, bwBot: 0.24, trim: '#FBBF24' },
  duchess: { robe: ['#A855F7', '#7E22CE'], cape: '#581C87', bwTop: 0.15, bwMid: 0.2, bwBot: 0.34, trim: '#FBBF24' },
  prince: { robe: ['#F8FAFC', '#CBD5E1'], cape: '#DC2626', bwTop: 0.17, bwMid: 0.19, bwBot: 0.2, trim: '#FBBF24' },
  king: { robe: ['#DC2626', '#991B1B'], cape: '#7F1D1D', bwTop: 0.22, bwMid: 0.36, bwBot: 0.27, trim: '#FDE047' },
};

function hairBack(ctx: CanvasRenderingContext2D, kind: BossVisualKind): void {
  if (kind === 'duchess') {
    // 白い巻き髪
    const curls: [number, number, number][] = [
      [-0.24, -0.02, 0.1], [0.24, -0.02, 0.1], [-0.27, 0.1, 0.09], [0.27, 0.1, 0.09], [-0.2, 0.2, 0.08], [0.2, 0.2, 0.08],
      [-0.2, -0.14, 0.1], [0.2, -0.14, 0.1], [0, -0.2, 0.11],
    ];
    for (const [x, y, r] of curls) circ(ctx, x, y, r, '#F8FAFC');
  } else if (kind === 'king') {
    for (const sg of [-1, 1]) ell(ctx, sg * 0.2, 0.02, 0.09, 0.15, '#F1F5F9');
  } else if (kind === 'prince') {
    for (const sg of [-1, 1]) ell(ctx, sg * 0.19, 0.0, 0.07, 0.17, '#FACC15');
  }
}

function faceUnder(ctx: CanvasRenderingContext2D, kind: BossVisualKind, R: number): void {
  // 髪・ヒゲ（顔の下地）
  if (kind === 'king') {
    // 大きな白ヒゲ
    ctx.beginPath();
    ctx.moveTo(-0.19, 0.0);
    ctx.quadraticCurveTo(-0.24, 0.3, 0, 0.42);
    ctx.quadraticCurveTo(0.24, 0.3, 0.19, 0.0);
    ctx.quadraticCurveTo(0.1, 0.06, 0, 0.05);
    ctx.quadraticCurveTo(-0.1, 0.06, -0.19, 0.0);
    ctx.fillStyle = '#F8FAFC';
    ctx.fill();
    ctx.stroke();
  }
  if (kind === 'student') {
    ctx.beginPath();
    ctx.arc(0, -0.02, R + 0.005, Math.PI * 1.08, Math.PI * 1.92);
    ctx.quadraticCurveTo(0.05, -0.1, -0.1, -0.06);
    ctx.fillStyle = '#3B2A20';
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'prince') {
    ctx.beginPath();
    ctx.arc(0, -0.02, R + 0.005, Math.PI * 1.05, Math.PI * 1.95);
    ctx.quadraticCurveTo(0.1, -0.06, -0.02, -0.1);
    ctx.quadraticCurveTo(-0.1, -0.05, -0.19, -0.04);
    ctx.fillStyle = '#FACC15';
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'duchess') {
    for (const sg of [-1, 1]) circ(ctx, sg * 0.1, -0.15, 0.06, '#F8FAFC');
  }
}

function faceOver(ctx: CanvasRenderingContext2D, kind: BossVisualKind): void {
  if (kind === 'student') {
    ctx.lineWidth = LW * 0.9;
    for (const sg of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(sg * 0.07, -0.02, 0.064, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(186,230,253,0.35)';
      ctx.fill();
    }
    line(ctx, -0.006, -0.025, 0.006, -0.025, LW * 0.9);
    ctx.lineWidth = LW;
  } else if (kind === 'baron') {
    // くるんとしたちょびヒゲ
    ctx.fillStyle = '#4A2C17';
    ctx.beginPath();
    ctx.moveTo(0, 0.055);
    ctx.quadraticCurveTo(-0.07, 0.04, -0.12, 0.08);
    ctx.quadraticCurveTo(-0.15, 0.04, -0.12, 0.03);
    ctx.quadraticCurveTo(-0.06, 0.08, 0, 0.075);
    ctx.quadraticCurveTo(0.06, 0.08, 0.12, 0.03);
    ctx.quadraticCurveTo(0.15, 0.04, 0.12, 0.08);
    ctx.quadraticCurveTo(0.07, 0.04, 0, 0.055);
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'king') {
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.moveTo(0, 0.045);
    ctx.quadraticCurveTo(-0.1, 0.03, -0.14, 0.09);
    ctx.quadraticCurveTo(-0.07, 0.1, 0, 0.075);
    ctx.quadraticCurveTo(0.07, 0.1, 0.14, 0.09);
    ctx.quadraticCurveTo(0.1, 0.03, 0, 0.045);
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'duchess') {
    // まつ毛
    for (const sg of [-1, 1]) line(ctx, sg * 0.07 + sg * 0.04, -0.045, sg * 0.07 + sg * 0.075, -0.07, LW * 0.9);
  }
}

function gear(ctx: CanvasRenderingContext2D, kind: BossVisualKind): void {
  switch (kind) {
    case 'student': {
      // 角帽
      poly(ctx, [-0.14, -0.14, 0.14, -0.14, 0.12, -0.22, -0.12, -0.22], '#1F2937');
      poly(ctx, [-0.31, -0.24, 0, -0.34, 0.31, -0.24, 0, -0.15], '#111827');
      line(ctx, 0.24, -0.245, 0.29, -0.1, LW * 0.9);
      circ(ctx, 0.29, -0.09, 0.022, '#FBBF24');
      break;
    }
    case 'baron': {
      // 羽根つき帽子
      ctx.beginPath();
      ctx.moveTo(-0.16, -0.15);
      ctx.quadraticCurveTo(-0.14, -0.37, 0, -0.36);
      ctx.quadraticCurveTo(0.14, -0.37, 0.16, -0.15);
      ctx.closePath();
      ctx.fillStyle = '#7E22CE';
      ctx.fill();
      ctx.stroke();
      ell(ctx, 0, -0.16, 0.3, 0.06, '#6B21A8');
      ctx.fillStyle = '#FBBF24';
      ctx.fillRect(-0.16, -0.225, 0.32, 0.03);
      ctx.beginPath();
      ctx.moveTo(0.1, -0.3);
      ctx.quadraticCurveTo(0.22, -0.55, 0.38, -0.46);
      ctx.quadraticCurveTo(0.26, -0.44, 0.14, -0.27);
      ctx.fillStyle = '#F8FAFC';
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'duchess': {
      ctx.beginPath();
      ctx.moveTo(-0.14, -0.15);
      ctx.lineTo(-0.15, -0.28);
      ctx.lineTo(-0.07, -0.21);
      ctx.lineTo(0, -0.32);
      ctx.lineTo(0.07, -0.21);
      ctx.lineTo(0.15, -0.28);
      ctx.lineTo(0.14, -0.15);
      ctx.closePath();
      ctx.fillStyle = '#FBBF24';
      ctx.fill();
      ctx.stroke();
      circ(ctx, 0, -0.2, 0.025, '#EC4899');
      break;
    }
    case 'prince': {
      // 銀のサークレット
      ctx.beginPath();
      ctx.moveTo(-0.185, -0.07);
      ctx.quadraticCurveTo(0, -0.2, 0.185, -0.07);
      ctx.lineWidth = 0.04;
      ctx.strokeStyle = OUT;
      ctx.stroke();
      ctx.lineWidth = 0.024;
      ctx.strokeStyle = '#E2E8F0';
      ctx.stroke();
      ctx.lineWidth = LW;
      ctx.strokeStyle = OUT;
      circ(ctx, 0, -0.135, 0.03, '#38BDF8');
      break;
    }
    case 'king': {
      // 巨大な金の王冠
      const g = grad(ctx, -0.5, -0.15, '#FDE047', '#D97706');
      ctx.beginPath();
      ctx.moveTo(-0.27, -0.14);
      ctx.lineTo(-0.3, -0.42);
      ctx.lineTo(-0.15, -0.3);
      ctx.lineTo(-0.08, -0.5);
      ctx.lineTo(0, -0.33);
      ctx.lineTo(0.08, -0.5);
      ctx.lineTo(0.15, -0.3);
      ctx.lineTo(0.3, -0.42);
      ctx.lineTo(0.27, -0.14);
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#B91C1C';
      ctx.fillRect(-0.27, -0.2, 0.54, 0.05);
      circ(ctx, 0, -0.175, 0.03, '#38BDF8');
      circ(ctx, -0.16, -0.175, 0.022, '#EF4444');
      circ(ctx, 0.16, -0.175, 0.022, '#EF4444');
      for (const [x, y] of [[-0.3, -0.43], [-0.08, -0.51], [0.08, -0.51], [0.3, -0.43]]) circ(ctx, x, y, 0.025, '#FFFFFF');
      break;
    }
  }
}

function prop(ctx: CanvasRenderingContext2D, kind: BossVisualKind, hx: number, hy: number, side: 'L' | 'R', time: number): void {
  switch (kind) {
    case 'student':
      if (side === 'L') {
        ctx.save();
        ctx.translate(hx, hy - 0.04);
        ctx.rotate(-0.15);
        ctx.fillStyle = '#DC2626';
        ctx.fillRect(-0.075, -0.1, 0.15, 0.2);
        ctx.strokeRect(-0.075, -0.1, 0.15, 0.2);
        ctx.fillStyle = '#FDE68A';
        ctx.fillRect(-0.045, -0.07, 0.1, 0.03);
        ctx.fillRect(-0.045, -0.02, 0.1, 0.03);
        ctx.restore();
      }
      break;
    case 'baron':
      if (side === 'L') {
        // 金の袋
        ctx.beginPath();
        ctx.moveTo(hx - 0.04, hy - 0.12);
        ctx.quadraticCurveTo(hx - 0.16, hy + 0.06, hx, hy + 0.08);
        ctx.quadraticCurveTo(hx + 0.16, hy + 0.06, hx + 0.04, hy - 0.12);
        ctx.closePath();
        ctx.fillStyle = '#EAB308';
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#92400E';
        ctx.fillRect(hx - 0.05, hy - 0.13, 0.1, 0.03);
        ctx.fillStyle = '#FFF7CC';
        sparkle(ctx, hx + 0.02, hy - 0.01 + Math.sin(time * 5) * 0.005, 0.045);
      }
      break;
    case 'duchess':
      if (side === 'R') {
        // 金の扇子
        ctx.save();
        ctx.translate(hx, hy);
        for (let i = 0; i < 6; i++) {
          const a0 = -Math.PI * (0.95 - i * 0.15);
          const a1 = a0 + Math.PI * 0.15;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, 0.22, a0, a1);
          ctx.closePath();
          ctx.fillStyle = i % 2 ? '#F43F5E' : '#FBBF24';
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }
      break;
    case 'prince':
      if (side === 'R') {
        // 剣
        ctx.save();
        ctx.translate(hx, hy);
        ctx.rotate(0.35);
        ctx.fillStyle = '#E2E8F0';
        ctx.beginPath();
        ctx.moveTo(-0.022, -0.05);
        ctx.lineTo(0, -0.46);
        ctx.lineTo(0.022, -0.05);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FBBF24';
        ctx.fillRect(-0.07, -0.06, 0.14, 0.03);
        ctx.strokeRect(-0.07, -0.06, 0.14, 0.03);
        ctx.fillStyle = '#7F1D1D';
        ctx.fillRect(-0.016, -0.03, 0.032, 0.09);
        ctx.restore();
      }
      break;
    case 'king':
      if (side === 'R') {
        // 王笏
        line(ctx, hx, hy + 0.12, hx, hy - 0.34, 0.022);
        line(ctx, hx, hy + 0.12, hx, hy - 0.34, 0.012);
        ctx.strokeStyle = '#FDE047';
        line(ctx, hx, hy + 0.12, hx, hy - 0.34, 0.012);
        ctx.strokeStyle = OUT;
        circ(ctx, hx, hy - 0.4, 0.06, '#FBBF24');
        circ(ctx, hx, hy - 0.4, 0.028, '#EF4444');
      }
      break;
  }
}

function torsoDeco(ctx: CanvasRenderingContext2D, kind: BossVisualKind, l: Look): void {
  switch (kind) {
    case 'student':
      poly(ctx, [-0.07, -0.5, 0.07, -0.5, 0, -0.4], '#F8FAFC');
      poly(ctx, [-0.02, -0.42, 0.02, -0.42, 0.03, -0.25, 0, -0.2, -0.03, -0.25], '#DC2626');
      break;
    case 'baron':
      ctx.fillStyle = '#FBBF24';
      ctx.fillRect(-0.3, -0.27, 0.6, 0.05);
      ctx.strokeRect(-0.3, -0.27, 0.6, 0.05);
      ctx.fillStyle = '#FDE047';
      ctx.fillRect(-0.04, -0.28, 0.08, 0.07);
      for (const y of [-0.42, -0.35]) circ(ctx, 0, y, 0.015, '#FBBF24');
      break;
    case 'duchess':
      ctx.fillStyle = l.trim;
      ctx.fillRect(-0.17, -0.34, 0.34, 0.035);
      for (const x of [-0.08, 0, 0.08]) circ(ctx, x, -0.47, 0.016, '#F472B6');
      break;
    case 'prince':
      ctx.fillStyle = l.trim;
      ctx.fillRect(-0.025, -0.5, 0.05, 0.4);
      ctx.strokeRect(-0.025, -0.5, 0.05, 0.4);
      ctx.fillStyle = '#DC2626';
      sparkle(ctx, 0.1, -0.38, 0.045);
      break;
    case 'king':
      // 白毛皮の襟
      ctx.beginPath();
      ctx.ellipse(0, -0.49, 0.27, 0.07, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#F8FAFC';
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#111827';
      for (const x of [-0.18, -0.09, 0, 0.09, 0.18]) ctx.fillRect(x - 0.01, -0.5, 0.02, 0.03);
      ctx.fillStyle = l.trim;
      ctx.fillRect(-0.27, -0.27, 0.54, 0.04);
      break;
  }
}

export const medievalEra: BossEra = {
  kinds: ['student', 'baron', 'duchess', 'prince', 'king'],
  heightScale: (kind) => (kind === 'king' ? 1.12 : 1),
  look: (kind) => LOOKS[kind],
  hairBack,
  faceUnder,
  faceOver,
  mouthY: (kind) => (kind === 'king' ? 0.115 : 0.1),
  gear,
  prop,
  torsoDeco,
  legColor: (kind) => (kind === 'prince' ? '#1E3A8A' : '#312E81'),
};
