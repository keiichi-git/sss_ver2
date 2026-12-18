// 道中ギミック（衛兵・バリケード・樽・村人・盾）の描画。スプライト優先、未読込・未配置は Canvas 簡易描画へフォールバック。
import type { RoadGimmick } from '../core/types';
import { getGimmickImage, getMobImage } from './assets';
import { View, FONT, scaleAt, yAt, halfWAt, outlinedText, roundRect, sparkle, clamp } from './view';

export interface GimmickOpts {
  time: number;
  alpha: number;
  /** 樽の回転角（rad）。省略時は time から算出 */
  roll?: number;
}

/** レーン(-1/0/1)の画面 x。crowdPos の可動範囲（hw*0.8）に対し 0.58 の位置に置く */
export function gimmickScreenX(v: View, lane: number, d: number): number {
  return v.cx + lane * 0.58 * halfWAt(v, d) * 0.8;
}

function shadow(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number): void {
  ctx.fillStyle = 'rgba(15,23,42,0.3)';
  ctx.beginPath();
  ctx.ellipse(x + rx * 0.15, y, rx, rx * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** 足元基準でスプライトを描く（h は描画高） */
function sprite(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, footY: number, h: number, footRatio = 0.97, flip = false): void {
  const w = (img.naturalWidth / img.naturalHeight) * h;
  ctx.save();
  ctx.translate(x, footY);
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(img, -w / 2, -h * footRatio, w, h);
  ctx.restore();
}

function badge(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, fill: string, stroke: string): void {
  ctx.font = `900 ${size}px ${FONT}`;
  const w = Math.max(size * 2, ctx.measureText(text).width + size * 0.9);
  const h = size * 1.4;
  roundRect(ctx, x - w / 2, y - h / 2, w, h, h / 2);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = Math.max(2, size * 0.14);
  ctx.strokeStyle = stroke;
  ctx.stroke();
  outlinedText(ctx, text, x, y + size * 0.03, size, '#FFFFFF', stroke);
}

function canvasGuard(ctx: CanvasRenderingContext2D, x: number, y: number, h: number): void {
  const w = h * 0.5;
  ctx.lineWidth = Math.max(2, h * 0.05);
  ctx.strokeStyle = '#1E293B';
  ctx.fillStyle = '#B91C1C';
  roundRect(ctx, x - w / 2, y - h * 0.62, w, h * 0.5, w * 0.25);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#94A3B8';
  ctx.beginPath();
  ctx.arc(x, y - h * 0.78, h * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#DC2626';
  ctx.fillRect(x - h * 0.03, y - h * 1.02, h * 0.06, h * 0.16);
  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = Math.max(2, h * 0.06);
  ctx.beginPath();
  ctx.moveTo(x + w * 0.7, y - h * 0.05);
  ctx.lineTo(x + w * 0.7, y - h * 1.05);
  ctx.stroke();
}

function canvasBarricade(ctx: CanvasRenderingContext2D, x: number, y: number, h: number): void {
  const w = h * 1.4;
  ctx.lineCap = 'round';
  for (const [c, lw] of [['#1E293B', 0.2], ['#B7791F', 0.13]] as const) {
    ctx.strokeStyle = c;
    ctx.lineWidth = h * lw;
    ctx.beginPath();
    ctx.moveTo(x - w * 0.4, y);
    ctx.lineTo(x + w * 0.1, y - h);
    ctx.moveTo(x + w * 0.4, y);
    ctx.lineTo(x - w * 0.1, y - h);
    ctx.moveTo(x - w * 0.5, y - h * 0.42);
    ctx.lineTo(x + w * 0.5, y - h * 0.42);
    ctx.stroke();
  }
}

function canvasBarrel(ctx: CanvasRenderingContext2D, x: number, cy: number, r: number, roll: number): void {
  ctx.save();
  ctx.translate(x, cy);
  ctx.rotate(roll);
  ctx.lineWidth = Math.max(2, r * 0.14);
  ctx.strokeStyle = '#3B1F0B';
  ctx.fillStyle = '#B45309';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // 木目
  ctx.strokeStyle = 'rgba(69,26,3,0.55)';
  ctx.lineWidth = Math.max(1, r * 0.07);
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(i * r * 0.36, -r * 0.95 * Math.cos(Math.asin(clamp(i * 0.36, -1, 1))));
    ctx.lineTo(i * r * 0.36, r * 0.95 * Math.cos(Math.asin(clamp(i * 0.36, -1, 1))));
    ctx.stroke();
  }
  // 鉄のたが
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = Math.max(2, r * 0.16);
  for (const k of [0.62, 0.3]) {
    ctx.beginPath();
    ctx.arc(0, 0, r * k, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#475569';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // ハイライト（回転しない）
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.beginPath();
  ctx.ellipse(x - r * 0.35, cy - r * 0.4, r * 0.22, r * 0.12, -0.6, 0, Math.PI * 2);
  ctx.fill();
}

function canvasShield(ctx: CanvasRenderingContext2D, x: number, cy: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x - r * 0.8, cy - r);
  ctx.lineTo(x + r * 0.8, cy - r);
  ctx.quadraticCurveTo(x + r * 0.9, cy + r * 0.3, x, cy + r * 1.1);
  ctx.quadraticCurveTo(x - r * 0.9, cy + r * 0.3, x - r * 0.8, cy - r);
  ctx.closePath();
  ctx.fillStyle = '#38BDF8';
  ctx.fill();
  ctx.lineJoin = 'round';
  ctx.lineWidth = r * 0.2;
  ctx.strokeStyle = '#1E3A8A';
  ctx.stroke();
  ctx.lineWidth = r * 0.1;
  ctx.strokeStyle = '#FBBF24';
  ctx.stroke();
  ctx.fillStyle = '#FDE68A';
  ctx.beginPath();
  ctx.moveTo(x, cy - r * 0.42);
  ctx.lineTo(x + r * 0.32, cy + r * 0.05);
  ctx.lineTo(x, cy + r * 0.5);
  ctx.lineTo(x - r * 0.32, cy + r * 0.05);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = r * 0.07;
  ctx.strokeStyle = '#92400E';
  ctx.stroke();
}

function canvasVillager(ctx: CanvasRenderingContext2D, x: number, y: number, h: number, wave: number): void {
  ctx.lineWidth = Math.max(2, h * 0.06);
  ctx.strokeStyle = '#1E293B';
  ctx.fillStyle = '#C9A271';
  roundRect(ctx, x - h * 0.2, y - h * 0.55, h * 0.4, h * 0.5, h * 0.12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FCD9B0';
  ctx.beginPath();
  ctx.arc(x, y - h * 0.72, h * 0.19, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + h * 0.2, y - h * 0.45);
  ctx.lineTo(x + h * 0.38, y - h * (0.8 + 0.12 * wave));
  ctx.stroke();
}

/** 衛兵を吹き飛ばす用の共通：スプライトまたは Canvas 衛兵 */
function oneGuard(ctx: CanvasRenderingContext2D, x: number, y: number, h: number): void {
  const img = getGimmickImage('guard');
  if (img) sprite(ctx, img, x, y, h, 0.95);
  else canvasGuard(ctx, x, y, h);
}

export function drawGimmick(ctx: CanvasRenderingContext2D, v: View, g: RoadGimmick, d: number, opts: GimmickOpts): void {
  const s = scaleAt(d);
  const k = s * v.u;
  const x = gimmickScreenX(v, g.lane, d);
  const y = yAt(v, d);
  const a = clamp(opts.alpha, 0, 1);
  if (a <= 0.01 || k <= 0) return;
  const t = opts.time;
  ctx.save();
  ctx.globalAlpha = a;
  switch (g.kind) {
    case 'guard': {
      const h = 105 * k;
      const n = g.power >= 10 ? 3 : 2;
      const offs = n === 3 ? [-0.55, 0.55, 0] : [-0.4, 0.4];
      shadow(ctx, x, y, h * 0.9);
      for (const o of offs) {
        const back = o === 0;
        oneGuard(ctx, x + o * h * 0.9, y - (back ? h * 0.12 : 0), h * (back ? 0.92 : 1));
      }
      badge(ctx, `⚔ ${g.power}`, x, y - h * 1.3, 20 * k + 4, '#DC2626', '#7F1D1D');
      break;
    }
    case 'barricade': {
      const h = 84 * k;
      shadow(ctx, x, y, h * 0.95);
      const img = getGimmickImage('barricade');
      if (img) sprite(ctx, img, x, y + h * 0.05, h * 1.3, 0.9);
      else canvasBarricade(ctx, x, y, h);
      break;
    }
    case 'barrel': {
      const r = 34 * k;
      const roll = opts.roll ?? t * 6;
      shadow(ctx, x, y, r * 1.1);
      const cy = y - r;
      const img = getGimmickImage('barrel');
      if (img) {
        ctx.save();
        ctx.translate(x, cy);
        ctx.rotate(roll);
        ctx.drawImage(img, -r, -r, r * 2, r * 2);
        ctx.restore();
      } else canvasBarrel(ctx, x, cy, r, roll);
      if (g.rolling) {
        ctx.fillStyle = '#D9B98A';
        for (let i = 0; i < 3; i++) {
          const p = (t * 2 + i / 3) % 1;
          ctx.globalAlpha = a * 0.45 * (1 - p);
          ctx.beginPath();
          ctx.arc(x + (i - 1) * r * 0.6 + r * p * 0.6, y - r * 0.1 - p * r * 0.5, r * (0.18 + 0.3 * p), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = a;
      }
      break;
    }
    case 'villager': {
      const h = 72 * k;
      const offs = g.power >= 5 ? [-0.7, 0.7, 0] : [-0.45, 0.45];
      const mob = getMobImage(1);
      shadow(ctx, x, y, h * 0.95);
      offs.forEach((o, i) => {
        const hop = Math.abs(Math.sin(t * 6 + i * 1.7)) * h * 0.25;
        const px = x + o * h;
        if (mob) sprite(ctx, mob, px, y - hop - (o === 0 ? h * 0.1 : 0), h * 1.5, 249 / 256, i % 2 === 1);
        else canvasVillager(ctx, px, y - hop, h * 1.3, Math.sin(t * 9 + i));
      });
      badge(ctx, `+${g.power}`, x, y - h * 1.8, 20 * k + 4, '#16A34A', '#14532D');
      break;
    }
    case 'treasure': {
      // 🎁 お宝袋：ふわふわ浮かぶ金色の袋＋きらめき
      const r = 36 * k;
      const bob = Math.sin(t * 3) * r * 0.25;
      shadow(ctx, x, y, r * 0.9);
      const cy = y - r * 1.5 + bob;
      const img = getGimmickImage('treasure'); // ワールド別の専用宝箱（未配置のワールドは従来のお宝袋）
      if (img) sprite(ctx, img, x, cy + r * 1.2, r * 2.6, 0.9);
      else {
        ctx.fillStyle = '#B45309';
        ctx.strokeStyle = '#78350F';
        ctx.lineWidth = Math.max(2, r * 0.08);
        ctx.beginPath();
        ctx.ellipse(x, cy, r * 0.9, r * 0.95, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FBBF24';
        ctx.fillRect(x - r * 0.45, cy - r * 1.05, r * 0.9, r * 0.28);
        ctx.fillStyle = '#FDE047';
        ctx.font = `900 ${Math.round(r * 1.1)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🎁', x, cy + r * 0.05);
      }
      ctx.fillStyle = '#FEF9C3';
      for (let i = 0; i < 4; i++) {
        const p = (t * 0.9 + i / 4) % 1;
        ctx.globalAlpha = a * Math.sin(p * Math.PI);
        sparkle(ctx, x + Math.cos(i * 2.1 + t) * r * 1.2, cy - p * r * 1.6, r * 0.28);
      }
      ctx.globalAlpha = a;
      break;
    }
    case 'shield': {
      const r = 38 * k;
      const bob = Math.sin(t * 3.2) * r * 0.3;
      shadow(ctx, x, y, r * (0.9 - 0.1 * Math.sin(t * 3.2)));
      const cy = y - r * 1.8 + bob;
      const img = getGimmickImage('shield');
      if (img) sprite(ctx, img, x, cy + r, r * 2.2, 0.5);
      else canvasShield(ctx, x, cy, r);
      ctx.fillStyle = '#E0F2FE';
      for (let i = 0; i < 5; i++) {
        const p = (t * 0.9 + i / 5) % 1;
        ctx.globalAlpha = a * Math.sin(p * Math.PI);
        sparkle(ctx, x + Math.cos(i * 2.4 + t) * r * 1.3, cy + r * 0.6 - p * r * 2.2, r * 0.3);
      }
      ctx.globalAlpha = a;
      break;
    }
  }
  ctx.restore();
}

/** ダッシュ粉砕で吹き飛ぶ衛兵（t=粉砕からの秒数。放物線＋回転しながら奥へ。約 0.8 秒で消える） */
export function drawSmashedGuard(ctx: CanvasRenderingContext2D, v: View, g: RoadGimmick, d: number, t: number, alpha: number): void {
  const k = scaleAt(d) * v.u;
  const h = 105 * k;
  const dir = g.lane === 0 ? 1 : -g.lane;
  const x = gimmickScreenX(v, g.lane, d) + dir * t * 260 * k;
  const y = yAt(v, d) - (t * 380 - t * t * 700) * k;
  ctx.save();
  ctx.globalAlpha = clamp(alpha * (1 - t / 0.8), 0, 1);
  ctx.translate(x, y - h * 0.5);
  ctx.rotate(dir * t * 14);
  ctx.translate(0, h * 0.5);
  oneGuard(ctx, 0, 0, h);
  ctx.restore();
}
