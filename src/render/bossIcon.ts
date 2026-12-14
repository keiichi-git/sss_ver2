// DOM（HUD・タイトル・ステージ選択）から使うボスの顔アイコン。オフスクリーン canvas で描き dataURL をキャッシュする。
import type { BossVisualKind } from '../core/types';
import { drawBossHead } from './boss';
import { getBossImage } from './assets';

const cache = new Map<string, string>();

/** 立ち絵（512x512）から顔〜上半身を切り出す正方形（中心 x,y と一辺） */
const CROP: Record<BossVisualKind, [number, number, number]> = {
  student: [255, 125, 250],
  baron: [278, 120, 290],
  duchess: [232, 125, 290],
  prince: [264, 105, 250],
  king: [275, 95, 260],
};

const BG: Record<BossVisualKind, [string, string]> = {
  student: ['#C7D2FE', '#818CF8'],
  baron: ['#F5D0FE', '#C026D3'],
  duchess: ['#E9D5FF', '#A855F7'],
  prince: ['#FECACA', '#F87171'],
  king: ['#FDE68A', '#F59E0B'],
};

/** ボスの顔アップの dataURL（同じ kind/size はキャッシュ）。DOM 非対応環境では空文字 */
export function bossIconDataUrl(kind: BossVisualKind, size: number): string {
  const px = Math.max(16, Math.round(size));
  const key = `${kind}:${px}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  if (typeof document === 'undefined') return '';
  const c = document.createElement('canvas');
  c.width = px;
  c.height = px;
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  const g = ctx.createRadialGradient(px / 2, px * 0.4, px * 0.1, px / 2, px / 2, px * 0.75);
  g.addColorStop(0, BG[kind][0]);
  g.addColorStop(1, BG[kind][1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, px, px);
  const img = getBossImage(kind);
  if (img) {
    const [cx, cy, sz] = CROP[kind];
    ctx.drawImage(img, cx - sz / 2, cy - sz / 2, sz, sz, 0, 0, px, px);
  } else {
    ctx.save();
    ctx.translate(px / 2, px * 0.62);
    ctx.scale(px * 1.3, px * 1.3);
    drawBossHead(ctx, kind, 'taunt', 0, true);
    ctx.restore();
  }
  const url = c.toDataURL('image/png');
  // 専用イラスト未読み込みのフォールバック版はキャッシュしない（読み込み後に作り直す）
  if (img) cache.set(key, url);
  return url;
}
