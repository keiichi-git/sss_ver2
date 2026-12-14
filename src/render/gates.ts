// 石造りの重厚な関所・左右 2 連ゲート（胸壁・旗・松明＋内側から発光するポータル）。
// 左右は固定の左右識別色（左=シアンブルー／右=ウォームオレンジ）で、正解側で変えないため通過前に正誤が分からない。
// ⚡ボーナスゲートだけは左右ともゴールド発光。
import type { GateQuestion, Side } from '../core/types';
import { getGateImage } from './assets';
import { wrapChoice } from '../core/textWrap';
import { View, FONT, scaleAt, roundRect, yAt, halfWAt, outlinedText, fitSize, clamp, sparkle } from './view';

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
  /** 次に来る遠いゲート（小さく薄く表示し、報酬リボンは出さない） */
  far?: boolean;
  /** 選択肢文字の不透明度 0〜1（アクティブになった瞬間にフワッと出す）。省略時 1 */
  textAlpha?: number;
}

export const GATE_LEFT = '#0EA5E9';
export const GATE_RIGHT = '#F97316';

const COLORS = {
  left: { edge: '#0369A1', mid: '#0EA5E9', core: '#BFF3FF', glow: '56,189,248' },
  right: { edge: '#C2410C', mid: '#F97316', core: '#FFE2B8', glow: '251,146,60' },
  gold: { edge: '#B45309', mid: '#FBBF24', core: '#FFF7CC', glow: '253,224,71' },
} as const;

function archPath(ctx: CanvasRenderingContext2D, x0: number, x1: number, top: number, bottom: number): void {
  const r = Math.min((x1 - x0) / 2, (bottom - top) * 0.5);
  ctx.beginPath();
  ctx.moveTo(x0, bottom);
  ctx.lineTo(x0, top + r);
  ctx.arc((x0 + x1) / 2, top + r, r, Math.PI, 0);
  ctx.lineTo(x1, bottom);
  ctx.closePath();
}

/** 石積みの面（段ごとの目地つき） */
function stoneRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, rows: number, k: number, lit: boolean): void {
  ctx.fillStyle = lit ? '#C3BAA5' : '#B0A690';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(70,58,44,0.32)';
  const lw = Math.max(1, 1.5 * k);
  for (let i = 1; i < rows; i++) {
    const yy = y + (h * i) / rows;
    ctx.fillRect(x, yy, w, lw);
    const bw = w / 3.2;
    for (let xx = x + (i % 2 ? bw * 0.5 : bw); xx < x + w - 1; xx += bw) ctx.fillRect(xx, yy - h / rows, lw, h / rows);
  }
}

function crenel(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, k: number): void {
  const n = Math.max(3, Math.round(w / (20 * k)) | 1);
  const cw = w / n;
  ctx.fillStyle = '#B7AD98';
  for (let i = 0; i < n; i += 2) ctx.fillRect(x + cw * i, y - 10 * k, cw, 10.5 * k);
  ctx.fillStyle = 'rgba(70,58,44,0.3)';
  for (let i = 0; i < n; i += 2) ctx.fillRect(x + cw * i, y - 10 * k, cw, Math.max(1, 1.4 * k));
}

function wallTorch(ctx: CanvasRenderingContext2D, x: number, y: number, k: number, time: number, ph: number): void {
  const fl = 0.85 + 0.15 * Math.sin(time * 13 + ph);
  ctx.fillStyle = '#3A2F28';
  ctx.fillRect(x - 1.8 * k, y, 3.6 * k, 8 * k);
  ctx.fillStyle = 'rgba(255,170,40,0.25)';
  ctx.beginPath();
  ctx.arc(x, y - 4 * k, 13 * k * fl, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FF8A1F';
  ctx.beginPath();
  ctx.moveTo(x - 4 * k, y);
  ctx.quadraticCurveTo(x - 5 * k, y - 7 * k * fl, x, y - 12 * k * fl);
  ctx.quadraticCurveTo(x + 5 * k, y - 7 * k * fl, x + 4 * k, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#FFE27A';
  ctx.beginPath();
  ctx.ellipse(x, y - 3 * k, 2.2 * k, 4.4 * k * fl, 0, 0, Math.PI * 2);
  ctx.fill();
}

function banner(ctx: CanvasRenderingContext2D, x: number, y: number, k: number, color: string, time: number, ph: number): void {
  ctx.fillStyle = '#5A3C22';
  ctx.fillRect(x - 1.6 * k, y - 44 * k, 3.2 * k, 44 * k);
  const wv = Math.sin(time * 4 + ph) * 3 * k;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x + 1.6 * k, y - 44 * k);
  ctx.lineTo(x + 24 * k, y - 40 * k + wv * 0.5);
  ctx.lineTo(x + 18 * k, y - 34 * k + wv);
  ctx.lineTo(x + 24 * k, y - 28 * k + wv * 0.5);
  ctx.lineTo(x + 1.6 * k, y - 24 * k);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#FBBF24';
  ctx.beginPath();
  ctx.arc(x, y - 46 * k, 3 * k, 0, Math.PI * 2);
  ctx.fill();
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
  const baseAlpha = clamp((44 - d) / 8, 0, 1) * (opts.far ? 0.5 : 1) * (pass ? clamp(1 - pass.t / PASS_FADE, 0, 1) : 1);

  ctx.save();
  ctx.globalAlpha = baseAlpha;

  const sprites = (['left', 'right'] as const).map((side) => getGateImage(bonus ? 'gold' : side === 'left' ? 'blue' : 'orange'));
  if (sprites[0] && sprites[1]) {
    drawSpriteGate(ctx, v, q, pass, opts, sprites as HTMLImageElement[], { s, k, y, hw, gap, baseAlpha });
    ctx.restore();
    return;
  }

  const pw = 12 * k;
  const panels: { side: Side; x0: number; x1: number; text: string }[] = [
    { side: 'left', x0: v.cx - hw + pw / 2, x1: v.cx - gap - pw / 2, text: q.left },
    { side: 'right', x0: v.cx + gap + pw / 2, x1: v.cx + hw - pw / 2, text: q.right },
  ];
  // 石の門塔（左右の塔と中央の支柱）
  for (const p of panels) {
    stoneRect(ctx, p.x0 - pw / 2, top, p.x1 - p.x0 + pw, ph + 4 * k, 8, k, p.side === 'right');
    crenel(ctx, p.x0 - pw / 2, top, p.x1 - p.x0 + pw, k);
  }
  const midW = gap * 2 + pw;
  stoneRect(ctx, v.cx - midW / 2, top - 4 * k, midW, ph + 8 * k, 8, k, false);

  for (const p of panels) {
    const pal = bonus ? COLORS.gold : COLORS[p.side];
    const panelW = p.x1 - p.x0;
    const fr = panelW * 0.08; // 石枠の太さ
    const ax0 = p.x0 + fr;
    const ax1 = p.x1 - fr;
    const aTop = top + ph * 0.14;
    const aw = ax1 - ax0;
    // アーチ外周の光のにじみ
    ctx.fillStyle = `rgba(${pal.glow},0.16)`;
    for (let i = 3; i >= 1; i--) {
      archPath(ctx, ax0 - i * 3.5 * k, ax1 + i * 3.5 * k, aTop - i * 3.5 * k, bottom);
      ctx.fill();
    }
    // 石のアーチ枠
    archPath(ctx, ax0 - 5 * k, ax1 + 5 * k, aTop - 5 * k, bottom);
    ctx.fillStyle = '#8C826E';
    ctx.fill();
    // ポータル（内側から発光）
    const g = ctx.createLinearGradient(0, aTop, 0, bottom);
    g.addColorStop(0, pal.mid);
    g.addColorStop(0.55, pal.core);
    g.addColorStop(1, pal.mid);
    archPath(ctx, ax0, ax1, aTop, bottom);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.save();
    ctx.clip();
    // 縁へ向かって深い色（中央ほど明るい）
    ctx.fillStyle = pal.edge;
    ctx.globalAlpha = baseAlpha * 0.45;
    ctx.fillRect(ax0, aTop, aw * 0.14, ph);
    ctx.fillRect(ax1 - aw * 0.14, aTop, aw * 0.14, ph);
    // 立ちのぼる光の筋
    ctx.fillStyle = '#FFFFFF';
    for (let i = 0; i < 4; i++) {
      const f = (time * 0.35 + i * 0.25 + (p.side === 'left' ? 0 : 0.12)) % 1;
      ctx.globalAlpha = baseAlpha * 0.22 * Math.sin(f * Math.PI);
      ctx.fillRect(ax0 + aw * (0.15 + 0.2 * i), bottom - f * ph * 0.95, aw * 0.06, ph * 0.28);
    }
    ctx.restore();
    ctx.globalAlpha = baseAlpha;
    // 通過後フラッシュ（通過した瞬間に正誤を伝える）
    if (pass && pass.side === p.side) {
      ctx.globalAlpha = baseAlpha * (0.6 + 0.35 * clamp(1 - pass.t / PASS_FADE, 0, 1));
      archPath(ctx, ax0, ax1, aTop, bottom);
      ctx.fillStyle = pass.correct ? '#10B981' : '#EF4444';
      ctx.fill();
      ctx.globalAlpha = baseAlpha;
    }
    // 松明
    wallTorch(ctx, p.x0 + fr * 0.5, top + ph * 0.5, k, time, p.side === 'left' ? 1 : 2);
    wallTorch(ctx, p.x1 - fr * 0.5, top + ph * 0.5, k, time, p.side === 'left' ? 3 : 4);
    // 旗（外側の塔の上）
    const bx = p.side === 'left' ? p.x0 + fr : p.x1 - fr - 24 * k;
    banner(ctx, bx, top - 10 * k, k, p.side === 'left' ? '#1D6FD6' : '#C2410C', time, p.side === 'left' ? 0 : 2);
    // 選択肢（大きく・高コントラスト）
    drawChoiceText(ctx, p.text, (ax0 + ax1) / 2, top + ph * 0.56, panelW * 0.78, Math.min(ph * 0.46, 96 * v.u * s), v.u * s, opts, baseAlpha);
  }

  drawReward(ctx, v, opts, k, hw, top, ph, bottom, time);
  ctx.restore();
}

/**
 * 選択肢文字。5 文字以上は 2 行に折り返し、文字の後ろに暗い半透明の角丸帯を敷く。
 * 奥の 2 問目ゲート（far）は石門のシルエットだけで文字は描かない。
 */
function drawChoiceText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  maxW: number,
  maxSize: number,
  k: number,
  opts: GateDrawOpts,
  baseAlpha: number,
): void {
  if (opts.far) return;
  const fade = clamp(opts.textAlpha ?? 1, 0, 1);
  if (fade <= 0.01) return;
  const lines = wrapChoice(text);
  const two = lines.length > 1;
  const longest = lines.reduce((a, b) => (b.length > a.length ? b : a), '');
  // 2 行でも大きく：1 行ぶんの高さを少しだけ絞って 2 行ぶん確保
  const size = fitSize(ctx, longest, maxW, maxSize * (two ? 0.78 : 1));
  const lh = size * 1.08;
  const totalH = lh * lines.length;
  ctx.font = `900 ${size}px ${FONT}`;
  let tw = 0;
  for (const l of lines) tw = Math.max(tw, ctx.measureText(l).width);
  const padX = size * 0.4;
  const padY = size * 0.18;
  ctx.save();
  ctx.globalAlpha = baseAlpha * fade;
  ctx.fillStyle = 'rgba(8,15,35,0.42)';
  roundRect(ctx, cx - tw / 2 - padX, cy - totalH / 2 - padY, tw + padX * 2, totalH + padY * 2, Math.max(4 * k, size * 0.3));
  ctx.fill();
  lines.forEach((l, i) => {
    outlinedText(ctx, l, cx, cy - totalH / 2 + lh * (i + 0.5), size, '#FFFFFF', 'rgba(8,15,35,0.92)');
  });
  ctx.restore();
}

/** 共通の報酬リボン（遠いゲートでは出さない）＋⚡ボーナスのキラキラ */
function drawReward(
  ctx: CanvasRenderingContext2D,
  v: View,
  opts: GateDrawOpts,
  k: number,
  hw: number,
  top: number,
  ph: number,
  bottom: number,
  time: number,
): void {
  const bonus = opts.bonus;
  if (opts.far) return;
  const rh = 30 * k;
  const ry = top - 10 * k - rh * 0.6;
  const label = opts.reward;
  const size = fitSize(ctx, label, hw * 1.1, rh * 0.72);
  ctx.font = `900 ${size}px sans-serif`;
  const rw = Math.min(hw * 1.3, Math.max(hw * 0.7, ctx.measureText(label).width * 1.25 + 30 * k));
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
}

// スプライト画像（512px）の切り出し範囲と発光ポータルの位置（切り出し内の比率）
const SPR = { sx: 16, sy: 52, sw: 480, sh: 444, portalCx: 0.5, portalCy: 0.66, portalW: 0.33, portalH: 0.55 };

interface SpriteGateCtx {
  s: number;
  k: number;
  y: number;
  hw: number;
  gap: number;
  baseAlpha: number;
}

/** 石造りアーチ門スプライト版（左=青／右=オレンジ／⚡=左右とも金）。文字は発光ポータル内に収める */
function drawSpriteGate(
  ctx: CanvasRenderingContext2D,
  v: View,
  q: GateQuestion,
  pass: GatePass | null,
  opts: GateDrawOpts,
  imgs: HTMLImageElement[],
  g: SpriteGateCtx,
): void {
  const { s, k, y, hw, gap, baseAlpha } = g;
  const panelW = hw - gap;
  const dh = panelW * (SPR.sh / SPR.sw);
  const bottom = y + 2 * k;
  const top = bottom - dh;
  const sides: { side: Side; cx: number; text: string; img: HTMLImageElement }[] = [
    { side: 'left', cx: v.cx - gap - panelW / 2, text: q.left, img: imgs[0] },
    { side: 'right', cx: v.cx + gap + panelW / 2, text: q.right, img: imgs[1] },
  ];
  // 足元の斜め落ち影
  ctx.fillStyle = 'rgba(15,23,42,0.22)';
  for (const p of sides) {
    ctx.beginPath();
    ctx.ellipse(p.cx + panelW * 0.08, bottom, panelW * 0.5, panelW * 0.06, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const p of sides) {
    ctx.drawImage(p.img, SPR.sx, SPR.sy, SPR.sw, SPR.sh, p.cx - panelW / 2, top, panelW, dh);
    const pcx = p.cx - panelW / 2 + SPR.portalCx * panelW;
    const pcy = top + SPR.portalCy * dh;
    const pw = SPR.portalW * panelW;
    const ph = SPR.portalH * dh;
    // 通過後フラッシュ（通過した瞬間に正誤を伝える）
    if (pass && pass.side === p.side) {
      ctx.globalAlpha = baseAlpha * (0.6 + 0.35 * clamp(1 - pass.t / PASS_FADE, 0, 1));
      ctx.fillStyle = pass.correct ? '#10B981' : '#EF4444';
      ctx.beginPath();
      ctx.ellipse(pcx, pcy, pw * 0.62, ph * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = baseAlpha;
    }
    // 選択肢（ポータル内側に大きく・高コントラスト）
    drawChoiceText(ctx, p.text, pcx, pcy, pw * 1.5, Math.min(ph * 0.55, 96 * v.u * s), v.u * s, opts, baseAlpha);
  }
  drawReward(ctx, v, opts, k, hw, top, dh, bottom, 0);
}
