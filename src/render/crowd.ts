// 味方群衆（棒人間）と人数バッジの描画。知恵レベル Lv1〜4 で見た目が変わる。
import type { WisdomLevel } from '../core/types';
import { View, roundRect, outlinedText, FONT, sparkle, star5 } from './view';

export const MAX_DRAWN = 110;
const GOLDEN = 2.39996323;

interface Slot {
  idx: number;
  ox: number;
  oy: number;
}
// 単位空間での配置（ひまわり配置）。奥(oy 小)から手前の順に並べ替え済み。
const SLOTS: Slot[] = (() => {
  const a: Slot[] = [];
  for (let i = 0; i < MAX_DRAWN; i++) {
    const r = Math.sqrt(i + 0.5);
    a.push({ idx: i, ox: Math.cos(i * GOLDEN) * r, oy: Math.sin(i * GOLDEN) * r * 0.5 });
  }
  return a.sort((p, q) => p.oy - q.oy);
})();

/** レベル別の代表色（バッジの縁・パーティクル用） */
export function levelColor(level: WisdomLevel): string {
  switch (level) {
    case 1:
      return '#A16207';
    case 2:
      return '#2563EB';
    case 3:
      return '#1D4ED8';
    default:
      return '#F59E0B';
  }
}
export const STICK_COLOR = '#2563EB';

interface Layout {
  sz: number; // 棒人間 1 体の基準サイズ
  sp: number; // 配置間隔
}
function layout(v: View, scale: number, n: number): Layout {
  const k = n <= 30 ? 1 : Math.max(0.72, 1 - (n - 30) * 0.0035);
  const sz = 15 * v.u * scale * k;
  // 横幅がコース幅に収まるように間隔を詰める
  const maxR = v.halfW0 * scale * 0.62;
  const sp = Math.min(sz * 0.85, maxR / Math.sqrt(Math.max(1, n)));
  return { sz, sp };
}

/** 群衆の見た目の横半径（画面端で見切れないための可動範囲計算用） */
export function crowdRadiusX(v: View, scale: number, shown: number): number {
  const n = Math.min(MAX_DRAWN, Math.max(1, shown));
  const l = layout(v, scale, n);
  return Math.sqrt(n) * l.sp + l.sz;
}
/** 群衆の見た目の縦半径（バッジ位置の計算用） */
export function crowdRadiusY(v: View, scale: number, shown: number): number {
  const n = Math.min(MAX_DRAWN, Math.max(1, shown));
  const l = layout(v, scale, n);
  return Math.sqrt(n) * l.sp * 0.5;
}

export interface CrowdOpts {
  /** レベルアップ直後の輝き 0〜1 */
  glow?: number;
  /** 色味を落とす（全滅演出用）0〜1 */
  fade?: number;
}

export function drawCrowd(
  ctx: CanvasRenderingContext2D,
  v: View,
  x: number,
  y: number,
  scale: number,
  shown: number,
  time: number,
  runSpeed: number,
  level: WisdomLevel = 1,
  opts: CrowdOpts = {},
): void {
  const n = Math.min(MAX_DRAWN, Math.max(0, Math.floor(shown)));
  if (n <= 0) return;
  const { sz, sp } = layout(v, scale, n);
  const rx = Math.sqrt(n) * sp;
  // 影
  ctx.fillStyle = 'rgba(15,23,42,0.18)';
  ctx.beginPath();
  ctx.ellipse(x, y + sz * 0.1, rx * 1.1 + sz, rx * 0.5 + sz * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Lv4: 金のオーラ / レベルアップの輝き
  if (level >= 4 || (opts.glow ?? 0) > 0) {
    const a = level >= 4 ? 0.55 + 0.15 * Math.sin(time * 5) : 0;
    const g = Math.max(a, (opts.glow ?? 0) * 0.8);
    const rr = rx * 1.3 + sz * 2;
    const grad = ctx.createRadialGradient(x, y - sz * 0.8, rr * 0.1, x, y - sz * 0.8, rr);
    grad.addColorStop(0, `rgba(253,224,71,${g})`);
    grad.addColorStop(1, 'rgba(253,224,71,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(x, y - sz * 0.8, rr, rr * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = sz * 0.26;
  const skin = level === 1 ? '#D6B88A' : '#FDE2C4';
  for (const s of SLOTS) {
    if (s.idx >= n) continue;
    const px = x + s.ox * sp;
    const py = y + s.oy * sp;
    const ph = time * 12 * runSpeed + s.idx * 1.7;
    const sw = Math.sin(ph) * 0.45 * sz;
    const bob = Math.abs(Math.sin(ph)) * 0.12 * sz * runSpeed;
    const hipY = py - 0.85 * sz - bob;
    const neckY = py - 1.6 * sz - bob;
    const headY = neckY - 0.38 * sz;
    const body =
      level === 1 ? (s.idx % 2 ? '#78716C' : '#A16207') : level === 2 ? '#2563EB' : level === 3 ? '#1D4ED8' : '#2548D8';

    // マント（Lv3〜）
    if (level >= 3) {
      ctx.fillStyle = level === 4 ? '#FBBF24' : '#EAB308';
      ctx.beginPath();
      ctx.moveTo(px - 0.3 * sz, neckY + 0.1 * sz);
      ctx.lineTo(px + 0.3 * sz, neckY + 0.1 * sz);
      ctx.lineTo(px + 0.6 * sz + sw * 0.2, hipY + 0.3 * sz);
      ctx.lineTo(px - 0.6 * sz + sw * 0.2, hipY + 0.3 * sz);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = body;
    ctx.beginPath();
    ctx.moveTo(px, neckY);
    ctx.lineTo(px, hipY);
    ctx.moveTo(px, hipY);
    ctx.lineTo(px + sw, py);
    ctx.moveTo(px, hipY);
    ctx.lineTo(px - sw, py);
    ctx.moveTo(px, neckY + 0.2 * sz);
    ctx.lineTo(px - sw * 0.9 - 0.2 * sz, neckY + 0.75 * sz);
    ctx.moveTo(px, neckY + 0.2 * sz);
    ctx.lineTo(px + sw * 0.9 + 0.2 * sz, neckY + 0.75 * sz);
    ctx.stroke();
    // 頭
    ctx.fillStyle = level === 1 ? skin : body;
    ctx.beginPath();
    ctx.arc(px, headY, 0.42 * sz, 0, Math.PI * 2);
    ctx.fill();
    if (level >= 2) {
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.arc(px, headY + 0.04 * sz, 0.3 * sz, 0, Math.PI * 2);
      ctx.fill();
    }

    // 装備
    const hx = px + sw * 0.9 + 0.2 * sz;
    const hy = neckY + 0.75 * sz;
    if (level === 2) {
      const kind = s.idx % 3;
      if (kind === 0) {
        // ハチマキ
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(px - 0.44 * sz, headY - 0.2 * sz, 0.88 * sz, 0.18 * sz);
        ctx.fillRect(px - 0.62 * sz, headY - 0.14 * sz + Math.sin(ph) * 0.05 * sz, 0.26 * sz, 0.1 * sz);
      } else if (kind === 1) {
        // 本
        ctx.fillStyle = '#FDE68A';
        ctx.fillRect(hx - 0.28 * sz, hy - 0.45 * sz, 0.56 * sz, 0.46 * sz);
        ctx.fillStyle = '#B45309';
        ctx.fillRect(hx - 0.28 * sz, hy - 0.45 * sz, 0.12 * sz, 0.46 * sz);
      } else {
        // たいまつ
        ctx.fillStyle = '#92400E';
        ctx.fillRect(hx - 0.05 * sz, hy - 0.7 * sz, 0.1 * sz, 0.75 * sz);
        ctx.fillStyle = Math.sin(time * 18 + s.idx) > 0 ? '#FB923C' : '#FDE047';
        ctx.beginPath();
        ctx.arc(hx, hy - 0.8 * sz, 0.2 * sz, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (level >= 3) {
      // 賢者帽
      ctx.fillStyle = level === 4 ? '#FBBF24' : '#1E3A8A';
      ctx.beginPath();
      ctx.moveTo(px - 0.5 * sz, headY - 0.18 * sz);
      ctx.lineTo(px, headY - 1.05 * sz);
      ctx.lineTo(px + 0.5 * sz, headY - 0.18 * sz);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FDE047';
      ctx.fillRect(px - 0.52 * sz, headY - 0.26 * sz, 1.04 * sz, 0.12 * sz);
      if (level === 4) {
        // 王冠のきらめき
        ctx.fillStyle = '#FFFFFF';
        sparkle(ctx, px, headY - 1.05 * sz, 0.32 * sz * (0.6 + 0.4 * Math.sin(time * 8 + s.idx)));
        if (s.idx % 6 === 0) {
          ctx.fillStyle = '#FDE047';
          star5(ctx, px, headY - 1.5 * sz, 0.3 * sz);
        }
      } else if (s.idx % 4 === 0) {
        ctx.fillStyle = '#FDE047';
        star5(ctx, px, headY - 1.05 * sz, 0.2 * sz);
      }
    }
  }
  if ((opts.fade ?? 0) > 0) {
    ctx.fillStyle = `rgba(15,23,42,${0.4 * (opts.fade ?? 0)})`;
    ctx.beginPath();
    ctx.ellipse(x, y - sz, rx + sz * 2, rx * 0.5 + sz * 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** 頭上の人数バッジ。count は正確な人数。pop は 0〜1 の弾み。 */
export function drawBadge(
  ctx: CanvasRenderingContext2D,
  v: View,
  x: number,
  y: number,
  scale: number,
  shown: number,
  count: number,
  pop: number,
  level: WisdomLevel = 1,
): void {
  const text = String(Math.max(0, Math.round(count)));
  const k = (1 + 0.3 * pop) * Math.max(0.7, scale);
  const size = 30 * v.u * k;
  ctx.font = `900 ${size}px ${FONT}`;
  const tw = ctx.measureText(text).width;
  const bw = Math.max(size * 1.9, tw + size * 1.0);
  const bh = size * 1.45;
  const n = Math.min(MAX_DRAWN, Math.max(1, shown));
  const sz = layout(v, scale, n).sz;
  const by = y - crowdRadiusY(v, scale, shown) - 2.8 * sz - bh;
  const col = level === 1 ? '#2563EB' : levelColor(level);
  ctx.fillStyle = 'rgba(15,23,42,0.2)';
  roundRect(ctx, x - bw / 2 + 2, by + 4, bw, bh, bh / 2);
  ctx.fill();
  ctx.fillStyle = level === 4 ? '#FEF3C7' : '#FFFFFF';
  roundRect(ctx, x - bw / 2, by, bw, bh, bh / 2);
  ctx.fill();
  ctx.lineWidth = Math.max(2, size * 0.12);
  ctx.strokeStyle = level === 4 ? '#F59E0B' : '#2563EB';
  ctx.stroke();
  outlinedText(ctx, text, x, by + bh / 2 + size * 0.03, size, col === '#A16207' ? '#2563EB' : col, '#FFFFFF');
}
