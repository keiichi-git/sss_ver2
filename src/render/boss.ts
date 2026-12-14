// ステージボス 5 体の個性派描画。人物は「足元原点・高さ 1.0 = H」の単位空間で描く。
import type { BossVisualKind } from '../core/types';
import { View, clamp, sparkle } from './view';

export type BossExpr = 'taunt' | 'smug' | 'hurt' | 'lose';

export interface BossDraw {
  kind: BossVisualKind;
  x: number;
  groundY: number;
  scale: number; // パース拡大率
  time: number;
  expr: BossExpr; // taunt=煽り / smug=ドヤ顔 / hurt=痛がり / lose=負け顔
  recoil: number; // 0〜1 仰け反り
  lunge: number; // 0〜1 反撃の踏み込み
  hit: number; // 0〜1 被弾の白フラッシュ
  flee: number; // 0〜1 逃亡ダッシュの進行（>0 で走り去る）
  fleeDir: 1 | -1;
  reform: number; // 0〜1 改心（王冠ポロリ・白旗）
  appear: number; // 0〜1 登場（1 で完全表示）
}

export const DEFAULT_BOSS_DRAW: Omit<BossDraw, 'kind' | 'x' | 'groundY' | 'scale' | 'time'> = {
  expr: 'taunt',
  recoil: 0,
  lunge: 0,
  hit: 0,
  flee: 0,
  fleeDir: 1,
  reform: 0,
  appear: 1,
};

const OUT = '#2A1B3D';
const SKIN = '#FDE2C4';
const LW = 0.014;

function circ(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string, stroke = true): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) ctx.stroke();
}
function ell(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string, stroke = true): void {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) ctx.stroke();
}
function poly(ctx: CanvasRenderingContext2D, pts: number[], fill: string, stroke = true): void {
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) ctx.stroke();
}
function line(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, w = LW): void {
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
  ctx.lineWidth = LW;
}
function grad(ctx: CanvasRenderingContext2D, y0: number, y1: number, c0: string, c1: string): CanvasGradient {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, c0);
  g.addColorStop(1, c1);
  return g;
}

// ---------------------------------------------------------------- 頭部（頭の中心が原点、半径 0.19）

function drawHairBack(ctx: CanvasRenderingContext2D, kind: BossVisualKind): void {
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

function drawFace(ctx: CanvasRenderingContext2D, kind: BossVisualKind, expr: BossExpr, time: number): void {
  const R = 0.19;
  ctx.fillStyle = SKIN;
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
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
  // ほっぺ
  ctx.fillStyle = 'rgba(244,114,182,0.45)';
  for (const sg of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(sg * 0.12, 0.05, 0.035, 0, Math.PI * 2);
    ctx.fill();
  }
  // 目
  const blink = expr === 'taunt' && time % 3.6 < 0.1;
  for (const sg of [-1, 1]) {
    const ex = sg * 0.07;
    if (expr === 'hurt') {
      ctx.beginPath();
      ctx.moveTo(ex - sg * 0.04, -0.06);
      ctx.lineTo(ex + sg * 0.03, -0.02);
      ctx.lineTo(ex - sg * 0.04, 0.02);
      ctx.stroke();
    } else if (expr === 'lose') {
      circ(ctx, ex, -0.02, 0.045, '#FFFFFF');
      ctx.beginPath();
      ctx.arc(ex, -0.02, 0.022, 0, Math.PI * 1.6);
      ctx.stroke();
      // 涙
      ctx.fillStyle = '#7DD3FC';
      ctx.beginPath();
      ctx.ellipse(ex + sg * 0.01, 0.06 + ((time * 0.4) % 0.12), 0.014, 0.025, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (blink) {
      line(ctx, ex - 0.04, -0.02, ex + 0.04, -0.02);
    } else {
      ell(ctx, ex, -0.02, 0.045, 0.05, '#FFFFFF');
      circ(ctx, ex + (expr === 'smug' ? 0.012 * sg : 0.008), -0.012, 0.022, '#1F2937', false);
      circ(ctx, ex + 0.008, -0.022, 0.007, '#FFFFFF', false);
      // まぶた（ドヤ顔は半目）
      if (expr === 'smug') {
        ctx.fillStyle = SKIN;
        ctx.fillRect(ex - 0.05, -0.075, 0.1, 0.05);
        line(ctx, ex - 0.047, -0.026, ex + 0.047, -0.026);
      }
    }
  }
  // 眉
  for (const sg of [-1, 1]) {
    const bx = sg * 0.07;
    if (expr === 'taunt') line(ctx, bx + sg * 0.05, -0.115 - (sg > 0 ? 0.02 : 0), bx - sg * 0.04, -0.085, LW * 1.4);
    else if (expr === 'smug') line(ctx, bx + sg * 0.05, -0.1, bx - sg * 0.04, -0.12, LW * 1.4);
    else line(ctx, bx + sg * 0.05, -0.085, bx - sg * 0.04, -0.12, LW * 1.4);
  }
  // 種類別のヒゲ・メガネ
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
  // 口
  const my = kind === 'king' ? 0.115 : 0.1;
  if (expr === 'taunt') {
    ctx.beginPath();
    ctx.moveTo(-0.055, my);
    ctx.quadraticCurveTo(0.0, my + 0.03, 0.065, my - 0.025);
    ctx.stroke();
  } else if (expr === 'smug') {
    ctx.beginPath();
    ctx.moveTo(-0.07, my - 0.015);
    ctx.quadraticCurveTo(0, my + 0.07, 0.07, my - 0.015);
    ctx.closePath();
    ctx.fillStyle = '#7F1D1D';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-0.05, my - 0.012, 0.1, 0.02);
  } else if (expr === 'hurt') {
    ell(ctx, 0, my + 0.01, 0.035, 0.045, '#7F1D1D');
    ctx.fillStyle = '#7DD3FC';
    ctx.beginPath();
    ctx.ellipse(0.17, -0.1, 0.017, 0.028, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ell(ctx, 0, my + 0.025, 0.06, 0.04, '#7F1D1D');
    ell(ctx, 0, my + 0.04, 0.03, 0.018, '#F87171', false);
  }
}

function drawGear(ctx: CanvasRenderingContext2D, kind: BossVisualKind): void {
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

/** 頭部（頭の中心が原点・半径 0.19 の単位空間）。bossIcon からも使う */
export function drawBossHead(ctx: CanvasRenderingContext2D, kind: BossVisualKind, expr: BossExpr, time: number, withGear = true): void {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.lineWidth = LW;
  ctx.strokeStyle = OUT;
  drawHairBack(ctx, kind);
  drawFace(ctx, kind, expr, time);
  if (withGear) drawGear(ctx, kind);
}

// ---------------------------------------------------------------- 胴体・小道具

interface Look {
  robe: [string, string];
  cape: string | null;
  bwTop: number;
  bwMid: number;
  bwBot: number;
  trim: string;
}
const LOOKS: Record<BossVisualKind, Look> = {
  student: { robe: ['#4F46E5', '#3730A3'], cape: '#1E3A8A', bwTop: 0.16, bwMid: 0.19, bwBot: 0.19, trim: '#FBBF24' },
  baron: { robe: ['#C026D3', '#9D174D'], cape: null, bwTop: 0.2, bwMid: 0.34, bwBot: 0.24, trim: '#FBBF24' },
  duchess: { robe: ['#A855F7', '#7E22CE'], cape: '#581C87', bwTop: 0.15, bwMid: 0.2, bwBot: 0.34, trim: '#FBBF24' },
  prince: { robe: ['#F8FAFC', '#CBD5E1'], cape: '#DC2626', bwTop: 0.17, bwMid: 0.19, bwBot: 0.2, trim: '#FBBF24' },
  king: { robe: ['#DC2626', '#991B1B'], cape: '#7F1D1D', bwTop: 0.22, bwMid: 0.36, bwBot: 0.27, trim: '#FDE047' },
};

function torsoPath(ctx: CanvasRenderingContext2D, l: Look, flutter = 0): void {
  ctx.beginPath();
  ctx.moveTo(-l.bwTop, -0.5);
  ctx.lineTo(l.bwTop, -0.5);
  ctx.quadraticCurveTo(l.bwMid + flutter, -0.31, l.bwBot, -0.1);
  ctx.lineTo(-l.bwBot, -0.1);
  ctx.quadraticCurveTo(-l.bwMid - flutter, -0.31, -l.bwTop, -0.5);
  ctx.closePath();
}

function drawProp(ctx: CanvasRenderingContext2D, kind: BossVisualKind, hx: number, hy: number, side: 'L' | 'R', time: number): void {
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

function drawWhiteFlag(ctx: CanvasRenderingContext2D, hx: number, hy: number, time: number, k: number): void {
  ctx.save();
  ctx.globalAlpha = k;
  line(ctx, hx, hy + 0.05, hx, hy - 0.42, 0.016);
  const w = Math.sin(time * 6) * 0.025;
  ctx.beginPath();
  ctx.moveTo(hx, hy - 0.42);
  ctx.quadraticCurveTo(hx + 0.12, hy - 0.46 + w, hx + 0.22, hy - 0.4);
  ctx.quadraticCurveTo(hx + 0.14, hy - 0.34 + w, hx + 0.22, hy - 0.28);
  ctx.quadraticCurveTo(hx + 0.12, hy - 0.3 + w, hx, hy - 0.27);
  ctx.closePath();
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawTorsoDeco(ctx: CanvasRenderingContext2D, kind: BossVisualKind, l: Look): void {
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

// ---------------------------------------------------------------- 全身

export function drawBoss(ctx: CanvasRenderingContext2D, v: View, b: BossDraw): void {
  const H = 330 * v.u * b.scale * (b.kind === 'king' ? 1.12 : 1);
  const kind = b.kind;
  const l = LOOKS[kind];
  const running = b.flee > 0;
  const fleeX = running ? b.fleeDir * Math.pow(b.flee, 1.7) * (v.w * 0.95 + H * 0.6) : 0;
  const hop = running ? Math.abs(Math.sin(b.time * 20)) * 0.05 : 0;
  const idle = Math.sin(b.time * 3) * 0.008;
  const appearE = 1 - Math.pow(1 - clamp(b.appear, 0, 1), 3);
  if (b.appear <= 0) return;

  ctx.save();
  ctx.globalAlpha = clamp(b.appear * 2, 0, 1);
  ctx.translate(b.x + fleeX, b.groundY - (1 - appearE) * H * 0.5);
  // 影
  ctx.fillStyle = 'rgba(15,23,42,0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 0, H * 0.34, H * 0.05, 0, 0, Math.PI * 2);
  ctx.fill();

  // 姿勢変換（足元を支点に）
  const sc = (0.75 + 0.25 * appearE) * (1 + 0.12 * b.lunge);
  ctx.scale(sc, sc);
  ctx.rotate(-b.recoil * 0.2 + (running ? b.fleeDir * 0.22 : 0) + b.reform * 0.04);
  ctx.translate(0, -hop * H + b.lunge * H * 0.03);
  ctx.scale(H, H * (1 - 0.05 * b.recoil - 0.05 * b.reform));
  ctx.lineWidth = LW;
  ctx.strokeStyle = OUT;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const flutter = Math.sin(b.time * 4) * 0.012 + (running ? 0.06 : 0);

  // マント（背面）
  if (l.cape) {
    ctx.beginPath();
    ctx.moveTo(-l.bwTop - 0.02, -0.52);
    ctx.lineTo(l.bwTop + 0.02, -0.52);
    ctx.quadraticCurveTo(l.bwBot + 0.2 + flutter * 3, -0.28, l.bwBot + 0.14 + flutter * 2, -0.03);
    ctx.lineTo(-l.bwBot - 0.14 - flutter * 2, -0.03);
    ctx.quadraticCurveTo(-l.bwBot - 0.2 - flutter * 3, -0.28, -l.bwTop - 0.02, -0.52);
    ctx.closePath();
    ctx.fillStyle = grad(ctx, -0.52, -0.03, l.cape, '#0F172A');
    ctx.fill();
    ctx.stroke();
  }

  // 足
  const legPh = running ? b.time * 20 : 0;
  for (const sg of [-1, 1]) {
    const sw = running ? Math.sin(legPh + (sg > 0 ? Math.PI : 0)) * 0.08 : 0;
    const lift = running ? Math.max(0, Math.sin(legPh + (sg > 0 ? Math.PI : 0))) * 0.05 : 0;
    line(ctx, sg * 0.08, -0.12, sg * 0.08 + sw, -0.03 - lift, 0.05);
    ctx.strokeStyle = kind === 'prince' ? '#1E3A8A' : '#312E81';
    line(ctx, sg * 0.08, -0.12, sg * 0.08 + sw, -0.03 - lift, 0.034);
    ctx.strokeStyle = OUT;
    ell(ctx, sg * 0.09 + sw, -0.02 - lift, 0.06, 0.03, '#1F2937');
  }

  // 胴体
  torsoPath(ctx, l, kind === 'duchess' ? flutter : 0);
  ctx.fillStyle = grad(ctx, -0.5, -0.1, l.robe[0], l.robe[1]);
  ctx.fill();
  ctx.stroke();
  drawTorsoDeco(ctx, kind, l);

  // 腕
  const hurt = b.expr === 'hurt';
  const armSw = running ? Math.sin(b.time * 20) * 0.1 : Math.sin(b.time * 3.4) * 0.025;
  const sx = l.bwTop + 0.02;
  const hands: { side: 'L' | 'R'; x: number; y: number }[] = [
    { side: 'L', x: -(sx + 0.1) - (running ? armSw : 0), y: hurt ? -0.66 : -0.33 + (running ? 0 : armSw) - b.lunge * 0.1 },
    { side: 'R', x: sx + 0.1 + (running ? armSw : 0), y: hurt ? -0.66 : -0.36 - (running ? 0 : armSw) - b.lunge * 0.1 },
  ];
  const flagUp = b.reform > 0.25;
  if (flagUp) hands[1] = { side: 'R', x: sx + 0.12, y: -0.5 };
  for (const hnd of hands) {
    const sg = hnd.side === 'L' ? -1 : 1;
    ctx.strokeStyle = OUT;
    line(ctx, sg * sx, -0.46, hnd.x, hnd.y, 0.058);
    ctx.strokeStyle = l.robe[1];
    line(ctx, sg * sx, -0.46, hnd.x, hnd.y, 0.04);
    ctx.strokeStyle = OUT;
    circ(ctx, hnd.x, hnd.y, 0.036, SKIN);
  }
  // 小道具
  if (!hurt || b.reform > 0) {
    drawProp(ctx, kind, hands[0].x, hands[0].y, 'L', b.time);
    if (flagUp) drawWhiteFlag(ctx, hands[1].x, hands[1].y, b.time, clamp((b.reform - 0.25) * 4, 0, 1));
    else drawProp(ctx, kind, hands[1].x, hands[1].y, 'R', b.time);
  }

  // 頭
  ctx.save();
  ctx.translate(0, -0.7 + idle);
  const dropT = clamp(b.reform * 2.2, 0, 1);
  const expr: BossExpr = b.reform > 0 || b.flee > 0 ? 'lose' : b.expr;
  drawBossHead(ctx, kind, expr, b.time, false);
  ctx.save();
  if (dropT > 0) {
    const fall = dropT * dropT;
    const bounce = dropT >= 1 ? Math.abs(Math.sin((b.reform - 0.45) * 12)) * 0.05 * Math.max(0, 1 - (b.reform - 0.45) * 1.8) : 0;
    ctx.translate(0.26 * dropT, 0.66 * fall - bounce);
    ctx.rotate(dropT * 1.3);
  }
  drawGear(ctx, kind);
  ctx.restore();
  ctx.restore();

  // 逃亡: 汗としぶき・スピード線
  if (running) {
    ctx.fillStyle = '#7DD3FC';
    for (let i = 0; i < 3; i++) {
      const t = (b.time * 3 + i / 3) % 1;
      ctx.beginPath();
      ctx.ellipse(-b.fleeDir * (0.2 + t * 0.35), -0.85 - t * 0.12 + t * t * 0.25, 0.018, 0.03, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 4; i++) {
      const y = -0.2 - i * 0.2;
      line(ctx, -b.fleeDir * 0.35, y, -b.fleeDir * (0.7 + (i % 2) * 0.2), y, 0.012);
    }
    ctx.fillStyle = 'rgba(214,200,170,0.7)';
    for (let i = 0; i < 3; i++) circ(ctx, -b.fleeDir * (0.15 + i * 0.12), -0.02 - i * 0.015, 0.04 + i * 0.012, 'rgba(214,200,170,0.7)', false);
  }
  // 改心: きらめき
  if (b.reform > 0.2) {
    ctx.fillStyle = '#FDE047';
    for (let i = 0; i < 6; i++) {
      const a = b.time * 1.5 + i * 1.05;
      sparkle(ctx, Math.cos(a) * 0.42, -0.55 + Math.sin(a * 1.3) * 0.4, 0.04 + 0.025 * Math.sin(b.time * 8 + i));
    }
  }
  // 被弾の白フラッシュ
  if (b.hit > 0) {
    ctx.globalAlpha = 0.5 * b.hit;
    torsoPath(ctx, l);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -0.7, 0.19, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
