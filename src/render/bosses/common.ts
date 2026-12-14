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
