// ボス描画の共通部品（型・色・キャンバス補助）。人物は「足元原点・高さ 1.0 = H」の単位空間で描く。
import type { BossVisualKind } from '../../core/types';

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
  brace: number; // 0〜1 踏ん張り（グッと身構える）
  attack: number; // 0〜1 攻撃モーション絵（boss-*-atk.webp）の表示度。>0 で差し替え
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
  brace: 0,
  attack: 0,
};

export const OUT = '#1E293B';
export const SKIN = '#FDE2C4';
export const LW = 0.02;

export function circ(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string, stroke = true): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) ctx.stroke();
}
export function ell(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string, stroke = true): void {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) ctx.stroke();
}
export function poly(ctx: CanvasRenderingContext2D, pts: number[], fill: string, stroke = true): void {
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) ctx.stroke();
}
export function line(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, w = LW): void {
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
  ctx.lineWidth = LW;
}
export function grad(ctx: CanvasRenderingContext2D, y0: number, y1: number, c0: string, c1: string): CanvasGradient {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, c0);
  g.addColorStop(1, c1);
  return g;
}

export interface Look {
  robe: [string, string];
  cape: string | null;
  bwTop: number;
  bwMid: number;
  bwBot: number;
  trim: string;
}

/** 時代ごとのボス描画セット。新しい時代は 1 ファイルでこれを実装し、index.ts のレジストリに 1 行足す */
export interface BossEra {
  /** この時代が担当するボス種別 */
  kinds: readonly BossVisualKind[];
  /** 全身の高さ倍率（王様だけ大きい等） */
  heightScale(kind: BossVisualKind): number;
  look(kind: BossVisualKind): Look;
  /** 頭部（中心が原点・半径 0.19） */
  hairBack(ctx: CanvasRenderingContext2D, kind: BossVisualKind): void;
  /** 顔の下地の上に重ねる髪・ヒゲ（輪郭描画直後） */
  faceUnder(ctx: CanvasRenderingContext2D, kind: BossVisualKind, R: number): void;
  /** 眉の後に描く種類別のヒゲ・メガネ等 */
  faceOver(ctx: CanvasRenderingContext2D, kind: BossVisualKind): void;
  mouthY(kind: BossVisualKind): number;
  gear(ctx: CanvasRenderingContext2D, kind: BossVisualKind): void;
  prop(ctx: CanvasRenderingContext2D, kind: BossVisualKind, hx: number, hy: number, side: 'L' | 'R', time: number): void;
  torsoDeco(ctx: CanvasRenderingContext2D, kind: BossVisualKind, l: Look): void;
  /** 靴下（脚）の色 */
  legColor(kind: BossVisualKind): string;
}
