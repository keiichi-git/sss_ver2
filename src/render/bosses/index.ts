// ステージボスの描画（時代ごとの個性は bosses/<era>.ts、ここは共通の骨格とレジストリ）。
import type { BossVisualKind } from '../../core/types';
import { View, clamp, sparkle } from '../view';
import { OUT, SKIN, LW, circ, ell, line, grad, type BossExpr, type BossEra, type Look } from './common';
import { medievalEra } from './medieval';
import { drawBossSprite } from './sprite';
import { getBossImage } from '../assets';

export { DEFAULT_BOSS_DRAW } from './common';
export type { BossExpr, BossDraw } from './common';
import type { BossDraw } from './common';

// ---------------------------------------------------------------- 時代レジストリ（新しい時代はここに 1 行足す）

const ERAS: readonly BossEra[] = [medievalEra];

const ERA_BY_KIND = new Map<BossVisualKind, BossEra>();
for (const era of ERAS) for (const k of era.kinds) ERA_BY_KIND.set(k, era);

function eraOf(kind: BossVisualKind): BossEra {
  const era = ERA_BY_KIND.get(kind);
  if (!era) throw new Error('unknown boss kind: ' + kind);
  return era;
}

// ---------------------------------------------------------------- 頭部（頭の中心が原点、半径 0.19）

function drawFace(ctx: CanvasRenderingContext2D, kind: BossVisualKind, expr: BossExpr, time: number): void {
  const era = eraOf(kind);
  const R = 0.19;
  ctx.fillStyle = SKIN;
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, Math.PI * 2);
  ctx.fill();
  // 2 トーン陰影（右下の三日月）
  ctx.beginPath();
  ctx.arc(0, 0, R, -0.5, 1.6);
  ctx.arc(-0.045, -0.04, R * 0.93, 1.5, -0.4, true);
  ctx.closePath();
  ctx.fillStyle = 'rgba(190,110,60,0.22)';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, Math.PI * 2);
  ctx.stroke();
  // 髪・ヒゲ（顔の下地）
  era.faceUnder(ctx, kind, R);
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
  era.faceOver(ctx, kind);
  // 口
  const my = era.mouthY(kind);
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

/** 頭部（頭の中心が原点・半径 0.19 の単位空間）。bossIcon からも使う */
export function drawBossHead(ctx: CanvasRenderingContext2D, kind: BossVisualKind, expr: BossExpr, time: number, withGear = true): void {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.lineWidth = LW;
  ctx.strokeStyle = OUT;
  eraOf(kind).hairBack(ctx, kind);
  drawFace(ctx, kind, expr, time);
  if (withGear) eraOf(kind).gear(ctx, kind);
}

// ---------------------------------------------------------------- 胴体・小道具

function torsoPath(ctx: CanvasRenderingContext2D, l: Look, flutter = 0): void {
  ctx.beginPath();
  ctx.moveTo(-l.bwTop, -0.5);
  ctx.lineTo(l.bwTop, -0.5);
  ctx.quadraticCurveTo(l.bwMid + flutter, -0.31, l.bwBot, -0.1);
  ctx.lineTo(-l.bwBot, -0.1);
  ctx.quadraticCurveTo(-l.bwMid - flutter, -0.31, -l.bwTop, -0.5);
  ctx.closePath();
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

// ---------------------------------------------------------------- 全身

export function drawBoss(ctx: CanvasRenderingContext2D, v: View, b: BossDraw): void {
  // 専用イラストが読み込めていればそちらを使う（未読み込み・失敗時は下のベクター描画にフォールバック）
  const img = getBossImage(b.kind);
  if (img) {
    drawBossSprite(ctx, v, b, img);
    return;
  }
  const H = 330 * v.u * b.scale * eraOf(b.kind).heightScale(b.kind);
  const kind = b.kind;
  const era = eraOf(kind);
  const l = era.look(kind);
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
  ctx.fillStyle = 'rgba(15,23,42,0.24)';
  ctx.beginPath();
  ctx.ellipse(H * 0.2, H * 0.015, H * 0.4, H * 0.06, 0.06, 0, Math.PI * 2);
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
    ctx.strokeStyle = era.legColor(kind);
    line(ctx, sg * 0.08, -0.12, sg * 0.08 + sw, -0.03 - lift, 0.034);
    ctx.strokeStyle = OUT;
    ell(ctx, sg * 0.09 + sw, -0.02 - lift, 0.06, 0.03, '#1F2937');
  }

  // 胴体
  torsoPath(ctx, l, kind === 'duchess' ? flutter : 0);
  ctx.fillStyle = grad(ctx, -0.5, -0.1, l.robe[0], l.robe[1]);
  ctx.fill();
  ctx.stroke();
  // 2 トーン陰影（右側を暗く・左上をほんのり明るく）
  ctx.save();
  torsoPath(ctx, l, kind === 'duchess' ? flutter : 0);
  ctx.clip();
  ctx.fillStyle = 'rgba(15,23,42,0.24)';
  ctx.beginPath();
  ctx.moveTo(0.05, -0.52);
  ctx.quadraticCurveTo(0.12, -0.3, 0.02, -0.08);
  ctx.lineTo(0.6, -0.08);
  ctx.lineTo(0.6, -0.52);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(-0.6, -0.52, 0.2, 0.44);
  ctx.restore();
  era.torsoDeco(ctx, kind, l);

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
    era.prop(ctx, kind, hands[0].x, hands[0].y, 'L', b.time);
    if (flagUp) drawWhiteFlag(ctx, hands[1].x, hands[1].y, b.time, clamp((b.reform - 0.25) * 4, 0, 1));
    else era.prop(ctx, kind, hands[1].x, hands[1].y, 'R', b.time);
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
  era.gear(ctx, kind);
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
