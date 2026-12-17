// 左右 2 連ゲート（スプライト描画）。左右は固定の識別色（左=青／右=オレンジ）で、正解側で変えないため通過前に正誤が分からない。
// ⚡ボーナスゲートだけは左右ともゴールド。画像未読み込み時は簡易の角丸ゲートで代替する。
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
  /** 🔍虫眼鏡：正解側のポータルを光らせる（このアイテム使用時だけ正誤が見える） */
  magnify?: Side;
}
const FALLBACK = { left: '#0EA5E9', right: '#F97316', gold: '#FBBF24' } as const;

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
  const gap = 3 * k;
  const bonus = opts.bonus;
  const baseAlpha = clamp((44 - d) / 8, 0, 1) * (opts.far ? 0.5 : 1) * (pass ? clamp(1 - pass.t / PASS_FADE, 0, 1) : 1);
  const imgs = (['left', 'right'] as const).map((side) => getGateImage(bonus ? 'gold' : side === 'left' ? 'blue' : 'orange'));

  ctx.save();
  ctx.globalAlpha = baseAlpha;
  drawGatePair(ctx, v, q, pass, opts, imgs[0] && imgs[1] ? [imgs[0], imgs[1]] : null, { s, k, y, hw, gap, baseAlpha }, time);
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
const SPR = { sx: 16, sy: 52, sw: 480, sh: 444, portalCx: 0.5, portalCy: 0.60, portalW: 0.33, portalH: 0.55 };

interface SpriteGateCtx {
  s: number;
  k: number;
  y: number;
  hw: number;
  gap: number;
  baseAlpha: number;
}


/** 左右ゲート 1 組の描画。imgs が無い（未読み込み）ときは簡易の角丸ゲート。文字は発光ポータル内に収める */
function drawGatePair(
  ctx: CanvasRenderingContext2D,
  v: View,
  q: GateQuestion,
  pass: GatePass | null,
  opts: GateDrawOpts,
  imgs: [HTMLImageElement, HTMLImageElement] | null,
  g: SpriteGateCtx,
  time: number,
): void {
  const { s, k, y, hw, gap, baseAlpha } = g;
  const panelW = hw - gap;
  const dh = panelW * (SPR.sh / SPR.sw);
  const bottom = y + 2 * k;
  const top = bottom - dh;
  const sides: { side: Side; cx: number; text: string; img: HTMLImageElement | null }[] = [
    { side: 'left', cx: v.cx - gap - panelW / 2, text: q.left, img: imgs ? imgs[0] : null },
    { side: 'right', cx: v.cx + gap + panelW / 2, text: q.right, img: imgs ? imgs[1] : null },
  ];
  // 足元の斜め落ち影
  ctx.fillStyle = 'rgba(15,23,42,0.22)';
  for (const p of sides) {
    ctx.beginPath();
    ctx.ellipse(p.cx + panelW * 0.08, bottom, panelW * 0.5, panelW * 0.06, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const p of sides) {
    if (p.img) {
      ctx.drawImage(p.img, SPR.sx, SPR.sy, SPR.sw, SPR.sh, p.cx - panelW / 2, top, panelW, dh);
    } else {
      ctx.fillStyle = opts.bonus ? FALLBACK.gold : FALLBACK[p.side];
      roundRect(ctx, p.cx - panelW / 2, top + dh * 0.1, panelW, dh * 0.9, panelW * 0.12);
      ctx.fill();
      ctx.lineWidth = Math.max(2, 4 * k);
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();
    }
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
    if (opts.magnify === p.side && !opts.far) {
      const pulse = 0.55 + 0.35 * Math.sin(time * 8);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const gr = ctx.createRadialGradient(pcx, pcy, pw * 0.1, pcx, pcy, pw * 1.05);
      gr.addColorStop(0, `rgba(253,224,71,${pulse})`);
      gr.addColorStop(1, 'rgba(253,224,71,0)');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.ellipse(pcx, pcy, pw * 1.05, ph * 0.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // 選択肢（ポータル内側に大きく・高コントラスト）
    drawChoiceText(ctx, p.text, pcx, pcy, pw * 1.5, Math.min(ph * 0.55, 96 * v.u * s), v.u * s, opts, baseAlpha);
  }
  drawReward(ctx, v, opts, k, hw, top, dh, bottom, time);
}

/** ハッキング：ゲート枠まわりのシアン＆マゼンタ走査線（軽いサイバーノイズ。文字は読めるよう線は細く薄く） */
export function drawCyberNoise(ctx: CanvasRenderingContext2D, v: View, d: number, time: number): void {
  const s = scaleAt(d);
  const k = s * v.u;
  const hw = halfWAt(v, d);
  const y = yAt(v, d);
  const panelW = hw - 3 * k;
  const bottom = y + 2 * k;
  const top = bottom - panelW * (SPR.sh / SPR.sw);
  const a = clamp((40 - d) / 12, 0, 1);
  if (a <= 0) return;
  ctx.save();
  const jx = Math.sin(time * 37) * 2 * k * (Math.sin(time * 5) > 0.7 ? 2 : 0.5); // たまに横ぶれ
  ctx.lineWidth = Math.max(1, 2 * k);
  ctx.globalAlpha = 0.75 * a;
  ctx.strokeStyle = '#22D3EE';
  ctx.strokeRect(v.cx - hw + jx, top, hw * 2, bottom - top);
  ctx.strokeStyle = '#E879F9';
  ctx.strokeRect(v.cx - hw - jx, top + 1.5 * k, hw * 2, bottom - top);
  // 流れる走査線（細く薄い）
  ctx.lineWidth = Math.max(1, 1.2 * k);
  const n = 5;
  for (let i = 0; i < n; i++) {
    const f = (time * 0.7 + i / n) % 1;
    const yy = top + f * (bottom - top);
    ctx.globalAlpha = 0.28 * a * Math.sin(f * Math.PI);
    ctx.strokeStyle = i % 2 ? '#22D3EE' : '#E879F9';
    ctx.beginPath();
    ctx.moveTo(v.cx - hw, yy);
    ctx.lineTo(v.cx + hw, yy);
    ctx.stroke();
  }
  ctx.restore();
}
