// ボス立ち絵（透過 WebP）の描画とアニメーション。足元基準で描き、被弾・踏ん張り・逃亡・改心・ドヤ顔を
// Canvas のトランスフォーム＋エフェクトで付ける。画像が未読み込みのときは呼び出し側がベクター描画へフォールバックする。
import type { View } from '../view';
import { clamp, sparkle, star5 } from '../view';
import type { BossDraw } from './common';
import { getBossAttackImage } from '../assets';

let scratch: HTMLCanvasElement | null = null;

/** 画像のシルエットだけを color で塗った色フラッシュを描く（被弾の白／赤フラッシュ用） */
function drawTinted(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, S: number, color: string, alpha: number): void {
  if (alpha <= 0.01 || typeof document === 'undefined') return;
  if (!scratch) {
    scratch = document.createElement('canvas');
    scratch.width = 256;
    scratch.height = 256;
  }
  const g = scratch.getContext('2d');
  if (!g) return;
  g.globalCompositeOperation = 'source-over';
  g.clearRect(0, 0, 256, 256);
  g.drawImage(img, 0, 0, 256, 256);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = color;
  g.fillRect(0, 0, 256, 256);
  ctx.globalAlpha *= alpha;
  ctx.drawImage(scratch, x, y, S, S);
  ctx.globalAlpha /= alpha;
}

export function drawBossSprite(ctx: CanvasRenderingContext2D, v: View, b: BossDraw, baseImg: HTMLImageElement): void {
  let img = baseImg;
  if (b.appear <= 0) return;
  const t = b.time;
  const H = 330 * v.u * b.scale * (b.kind === 'king' ? 1.06 : 1);
  const S = H * 1.1; // 立ち絵 1 枚の描画サイズ（キャラは画像の高さの約 9 割）
  const running = b.flee > 0;
  const hurting = b.expr === 'hurt' || b.recoil > 0.05;
  // 攻撃モーション絵（未読込なら通常立ち絵のまま）
  const atkImg = b.attack > 0 ? getBossAttackImage(b.kind) : null;
  if (atkImg) img = atkImg;
  const appearE = 1 - Math.pow(1 - clamp(b.appear, 0, 1), 3);
  const fleeX = running ? b.fleeDir * Math.pow(b.flee, 1.7) * (v.w * 0.95 + H * 0.6) : 0;
  const hop = running ? Math.abs(Math.sin(t * 20)) * 0.06 * H : 0;

  ctx.save();
  ctx.globalAlpha = clamp(b.appear * 2, 0, 1);
  const shake = Math.sin(t * 62) * b.recoil * H * 0.02;
  const knock = b.recoil * H * 0.1;
  ctx.translate(b.x + fleeX + shake + knock, b.groundY - (1 - appearE) * H * 0.5);

  // 光源と逆（右下）へ落ちる斜めの影
  ctx.save();
  ctx.fillStyle = 'rgba(15,23,42,0.26)';
  ctx.translate(H * 0.12, H * 0.01);
  ctx.transform(1, 0, -0.55, 1, 0, 0);
  ctx.beginPath();
  ctx.ellipse(H * 0.2, 0, H * 0.34, H * 0.055, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 姿勢（足元を支点にした伸縮・傾き）
  const breath = Math.sin(t * 3);
  const bounce = -Math.abs(Math.sin(t * 2.2)) * 0.012 * H;
  let sx = 1 + 0.012 * breath;
  let sy = 1 - 0.02 * breath;
  let rot = Math.sin(t * 1.6) * 0.02;
  let dy = bounce - hop;
  const sc = (0.75 + 0.25 * appearE) * (1 + 0.12 * b.lunge);
  if (hurting) {
    rot = -b.recoil * 0.3;
    sy *= 1 - 0.06 * b.recoil;
    sx *= 1 + 0.04 * b.recoil;
  }
  if (b.brace > 0) {
    sy *= 1 - 0.08 * b.brace;
    sx *= 1 + 0.05 * b.brace;
    dy += 0.015 * H * b.brace;
    rot *= 0.3;
  }
  if (b.expr === 'smug' && !hurting && b.brace <= 0 && !running) {
    rot = Math.sin(t * 5) * 0.05;
    sx *= 1.02 + 0.015 * Math.sin(t * 9);
    sy *= 1.02 + 0.015 * Math.sin(t * 9);
  }
  if (running) rot = b.fleeDir * 0.18 + Math.sin(t * 20) * 0.05;
  if (b.reform > 0) {
    rot = Math.sin(t * 2.2) * 0.03 * b.reform + 0.06 * b.reform;
    sy *= 1 - 0.05 * b.reform;
    dy = 0;
  }
  dy += b.lunge * H * 0.03;

  // 踏ん張りの衝撃波リング（足元）
  if (b.brace > 0.02) {
    const r = H * (0.32 + 0.75 * (1 - b.brace));
    ctx.save();
    ctx.globalAlpha *= b.brace * 0.8;
    ctx.strokeStyle = '#FDE68A';
    ctx.lineWidth = Math.max(2, H * 0.025 * b.brace);
    ctx.beginPath();
    ctx.ellipse(0, -H * 0.01, r, r * 0.22, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.scale(sc, sc);
  ctx.translate(0, dy);
  ctx.rotate(rot);
  ctx.scale(sx, sy);
  const ix = -S / 2;
  const iy = -S * 0.97;
  ctx.drawImage(img, ix, iy, S, S);
  if (b.hit > 0) {
    drawTinted(ctx, img, ix, iy, S, '#FFFFFF', 0.65 * b.hit);
    drawTinted(ctx, img, ix, iy, S, '#EF4444', 0.25 * b.hit);
  }
  // 改心: 白旗（右手のあたりに掲げる）
  if (b.reform > 0.25) {
    const k = clamp((b.reform - 0.25) * 3, 0, 1);
    const hx = S * 0.28;
    const hy = -S * 0.5;
    ctx.save();
    ctx.globalAlpha *= k;
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = Math.max(2, S * 0.014);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hx, hy + S * 0.18);
    ctx.lineTo(hx, hy - S * 0.3);
    ctx.stroke();
    const w = Math.sin(t * 6) * S * 0.02;
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = Math.max(1.5, S * 0.008);
    ctx.beginPath();
    ctx.moveTo(hx, hy - S * 0.3);
    ctx.quadraticCurveTo(hx + S * 0.12, hy - S * 0.3 + w, hx + S * 0.24, hy - S * 0.26);
    ctx.quadraticCurveTo(hx + S * 0.14, hy - S * 0.2 - w, hx + S * 0.24, hy - S * 0.14);
    ctx.lineTo(hx, hy - S * 0.16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  // 被弾: 星と汗
  if (hurting && b.recoil > 0.15) {
    ctx.fillStyle = '#FDE047';
    for (let i = 0; i < 3; i++) {
      const a = t * 7 + (i * Math.PI * 2) / 3;
      star5(ctx, Math.cos(a) * H * 0.22, -H * 0.98 + Math.sin(a) * H * 0.05, H * 0.035);
    }
    ctx.fillStyle = '#7DD3FC';
    for (let i = 0; i < 3; i++) {
      const f = (t * 2.2 + i / 3) % 1;
      ctx.beginPath();
      ctx.ellipse((i - 1) * H * 0.2, -H * (0.9 - f * 0.1) + f * f * H * 0.1, H * 0.012, H * 0.022, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // 逃亡: 大汗・土埃・スピード線
  if (running) {
    ctx.fillStyle = '#7DD3FC';
    for (let i = 0; i < 5; i++) {
      const f = (t * 3 + i / 5) % 1;
      ctx.beginPath();
      ctx.ellipse(-b.fleeDir * (H * 0.15 + f * H * 0.35), -H * 0.95 - f * H * 0.1 + f * f * H * 0.25, H * 0.016, H * 0.03, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(214,200,170,0.7)';
    for (let i = 0; i < 4; i++) {
      const f = (t * 4 + i / 4) % 1;
      ctx.globalAlpha = 0.7 * (1 - f);
      ctx.beginPath();
      ctx.arc(-b.fleeDir * (H * 0.1 + f * H * 0.5), -H * 0.03 - f * H * 0.05, H * (0.04 + 0.05 * f), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = Math.max(1.5, H * 0.012);
    for (let i = 0; i < 4; i++) {
      const y = -H * (0.2 + i * 0.22);
      ctx.beginPath();
      ctx.moveTo(-b.fleeDir * H * 0.4, y);
      ctx.lineTo(-b.fleeDir * H * (0.75 + (i % 2) * 0.2), y);
      ctx.stroke();
    }
  }
  // 改心: キラキラ星
  if (b.reform > 0.2) {
    ctx.fillStyle = '#FDE047';
    for (let i = 0; i < 6; i++) {
      const a = t * 1.5 + i * 1.05;
      sparkle(ctx, Math.cos(a) * H * 0.42, -H * 0.55 + Math.sin(a * 1.3) * H * 0.4, H * (0.04 + 0.025 * Math.sin(t * 8 + i)));
    }
  }
  // ドヤ顔: 勝ち誇りのきらめき
  if (b.expr === 'smug' && !hurting && !running && b.reform <= 0) {
    ctx.fillStyle = '#FFFBEB';
    for (let i = 0; i < 3; i++) {
      sparkle(ctx, H * (0.2 + i * 0.1), -H * (0.95 - i * 0.12), H * 0.04 * (0.5 + 0.5 * Math.sin(t * 9 + i * 2)));
    }
  }
  ctx.restore();
}
