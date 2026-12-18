// DOM（HUD・タイトル・ステージ選択）から使うボスの顔アイコン。オフスクリーン canvas で描き dataURL をキャッシュする。
import type { BossVisualKind } from '../core/types';
import { getBossImage, getBossSprite } from './assets';

const cache = new Map<string, string>();

/** 立ち絵（512x512）から顔〜上半身を切り出す正方形（中心 x,y と一辺） */
const DEFAULT_CROP: [number, number, number] = [256, 150, 280];
const DEFAULT_BG: [string, string] = ['#FDE68A', '#F59E0B'];
/** 登録外の種別（新ワールド）は DEFAULT_* で顔切り出し・背景色を代用 */
const CROP: Record<string, [number, number, number]> = {
  student: [255, 125, 250],
  baron: [278, 120, 290],
  duchess: [232, 125, 290],
  prince: [264, 105, 250],
  king: [275, 95, 260],
  scribe: [256, 120, 260],
  charioteer: [256, 120, 270],
  dancer: [256, 115, 260],
  queen: [256, 110, 260],
  pharaoh: [256, 100, 260],
  hermes: [256, 115, 260],
  anubis: [256, 105, 260],
  athena: [256, 115, 260],
  cthulhu: [256, 110, 270],
  zeus: [256, 100, 260],
  hunter: [256, 115, 260],
  tamer: [256, 115, 260],
  shaman: [256, 110, 260],
  mammoth: [256, 115, 270],
  tyranno: [256, 110, 270],
  mole: [256, 115, 260],
  mushroom: [256, 110, 260],
  crystal: [256, 110, 265],
  magma: [256, 115, 270],
  emperor: [256, 105, 270],
  elite: [256, 110, 260],
  secbot: [256, 115, 265],
  hacker: [256, 110, 260],
  ceo: [256, 105, 265],
  ai: [256, 110, 270],
  pirate: [256, 110, 265],
  alien: [256, 110, 260],
  admiral: [256, 110, 265],
  princess: [256, 105, 265],
  catfish: [256, 110, 265],
  blocks: [256, 105, 265],
  rabbit: [256, 105, 265],
  monster: [256, 110, 265],
  dreamking: [256, 105, 265],
};

const BG: Record<string, [string, string]> = {
  student: ['#C7D2FE', '#818CF8'],
  baron: ['#F5D0FE', '#C026D3'],
  duchess: ['#E9D5FF', '#A855F7'],
  prince: ['#FECACA', '#F87171'],
  king: ['#FDE68A', '#F59E0B'],
  scribe: ['#FEF3C7', '#D97706'],
  charioteer: ['#FDE68A', '#B45309'],
  dancer: ['#FBCFE8', '#F59E0B'],
  queen: ['#BFDBFE', '#2563EB'],
  pharaoh: ['#FEF08A', '#CA8A04'],
  hermes: ['#BAE6FD', '#0EA5E9'],
  anubis: ['#FDE68A', '#78350F'],
  athena: ['#A7F3D0', '#059669'],
  cthulhu: ['#DDD6FE', '#6D28D9'],
  zeus: ['#FEF9C3', '#38BDF8'],
  hunter: ['#FED7AA', '#C2410C'],
  tamer: ['#BBF7D0', '#16A34A'],
  shaman: ['#FECACA', '#DC2626'],
  mammoth: ['#BAE6FD', '#0369A1'],
  tyranno: ['#FDBA74', '#B91C1C'],
  mole: ['#FDE68A', '#92400E'],
  mushroom: ['#FBCFE8', '#0E7490'],
  crystal: ['#BAE6FD', '#4338CA'],
  magma: ['#FDBA74', '#9A3412'],
  emperor: ['#DDD6FE', '#581C87'],
  elite: ['#BAE6FD', '#0369A1'],
  secbot: ['#FCA5A5', '#1D4ED8'],
  hacker: ['#FBCFE8', '#7E22CE'],
  ceo: ['#FEF08A', '#B45309'],
  ai: ['#A5F3FC', '#0E7490'],
  pirate: ['#FECACA', '#991B1B'],
  alien: ['#A5F3FC', '#0F766E'],
  admiral: ['#E0E7FF', '#1E3A8A'],
  princess: ['#FBCFE8', '#6D28D9'],
  catfish: ['#FEF3C7', '#EC4899'],
  blocks: ['#FDE68A', '#2563EB'],
  rabbit: ['#FBCFE8', '#DB2777'],
  monster: ['#BBF7D0', '#7C3AED'],
  dreamking: ['#FEF08A', '#EC4899'],
  'space/emperor': ['#C4B5FD', '#0F172A'],
};

/** ボスの顔アップの dataURL（同じ kind/size はキャッシュ）。DOM 非対応環境では空文字 */
export function bossIconDataUrl(kind: BossVisualKind, size: number, assetWorld?: string): string {
  const px = Math.max(16, Math.round(size));
  const key = `${assetWorld ?? ''}:${kind}:${px}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  if (typeof document === 'undefined') return '';
  const c = document.createElement('canvas');
  c.width = px;
  c.height = px;
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  const g = ctx.createRadialGradient(px / 2, px * 0.4, px * 0.1, px / 2, px / 2, px * 0.75);
  const bg = BG[`${assetWorld}/${kind}`] ?? BG[kind] ?? DEFAULT_BG; // 同じ visualKind でもワールド別に色を変えられる
  g.addColorStop(0, bg[0]);
  g.addColorStop(1, bg[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, px, px);
  const img = assetWorld ? getBossSprite(assetWorld, kind) : getBossImage(kind);
  if (img) {
    const [cx, cy, sz] = (CROP[kind] ?? DEFAULT_CROP);
    ctx.drawImage(img, cx - sz / 2, cy - sz / 2, sz, sz, 0, 0, px, px);
  }
  // 専用イラスト未読み込み中は背景グラデーションだけ（簡素な描画アイコンを一瞬見せない）。
  const url = c.toDataURL('image/png');
  // 専用イラスト未読み込みの背景だけの版はキャッシュしない（読み込み後に作り直す）
  if (img) cache.set(key, url);
  return url;
}
