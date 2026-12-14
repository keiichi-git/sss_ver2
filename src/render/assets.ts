// 専用イラスト素材（WebP）の非同期プリロード＆キャッシュ。
// 未読み込み・読み込み失敗でも例外を出さず getImage が null を返す（呼び出し側が Canvas 描画へフォールバックする）。
// 配置規約: public/assets/<worldId>/<name>.webp（相対パス配信なので GitHub Pages のサブパスでも壊れない）。
import type { BossVisualKind } from '../core/types';
import { getRenderTheme } from './theme';

export const ASSET_ROOT = './assets';

/** ワールドごとの素材名（将来の時代追加では世界 ID を増やすだけ） */
const BOSS_FILES: Record<BossVisualKind, string> = {
  student: 'boss-student',
  baron: 'boss-baron',
  duchess: 'boss-duchess',
  prince: 'boss-prince',
  king: 'boss-king',
};

/** ボス固有攻撃モーション（誤答・時間切れで立ち絵から切り替える） */
const BOSS_ATK_FILES: Record<BossVisualKind, string> = {
  student: 'boss-student-atk',
  baron: 'boss-baron-atk',
  duchess: 'boss-duchess-atk',
  prince: 'boss-prince-atk',
  king: 'boss-king-atk',
};

const MOB_FILES = ['mob-lv1', 'mob-lv2', 'mob-lv3', 'mob-lv4'] as const;
const GATE_FILES = { blue: 'gate-blue', orange: 'gate-orange', gold: 'gate-gold' } as const;
const LEADER_FILE = 'leader-hero'; // 先頭の別格勇者リーダー（読込前・失敗時は Canvas 仮ビジュアル）
const GIMMICK_KINDS = ['guard', 'barricade', 'barrel', 'shield'] as const;
export type GimmickSpriteKind = (typeof GIMMICK_KINDS)[number];
export type GateSpriteKind = keyof typeof GATE_FILES;

const images = new Map<string, HTMLImageElement | 'loading' | 'failed'>();
const listeners = new Set<() => void>();

export function assetUrl(world: string, name: string): string {
  return `${ASSET_ROOT}/${world}/${name}.webp`;
}

function load(world: string, name: string): Promise<void> {
  const key = `${world}/${name}`;
  if (images.has(key) || typeof Image === 'undefined') return Promise.resolve();
  images.set(key, 'loading');
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      images.set(key, img);
      listeners.forEach((f) => f());
      resolve();
    };
    img.onerror = () => {
      images.set(key, 'failed');
      resolve();
    };
    img.src = assetUrl(world, name);
  });
}

/** 読み込み済みの画像（未完了・失敗は null） */
export function getImage(world: string, name: string): HTMLImageElement | null {
  const v = images.get(`${world}/${name}`);
  return v && typeof v !== 'string' && v.naturalWidth > 0 ? v : null;
}

export const getBackground = (world = getRenderTheme().assetDir): HTMLImageElement | null => getImage(world, 'bg-road');
export const getBossImage = (kind: BossVisualKind, world = getRenderTheme().assetDir): HTMLImageElement | null =>
  getImage(world, BOSS_FILES[kind]);

/** ボスの攻撃モーション絵（未読込は null → 通常立ち絵のまま） */
export const getBossAttackImage = (kind: BossVisualKind, world = getRenderTheme().assetDir): HTMLImageElement | null =>
  getImage(world, BOSS_ATK_FILES[kind]);

/** 群衆スプライト（level 1〜4） */
export const getMobImage = (level: number, world = getRenderTheme().assetDir): HTMLImageElement | null =>
  getImage(world, MOB_FILES[Math.min(4, Math.max(1, Math.floor(level))) - 1]);
/** 石造りアーチ門スプライト */
export const getGateImage = (kind: GateSpriteKind, world = getRenderTheme().assetDir): HTMLImageElement | null =>
  getImage(world, GATE_FILES[kind]);

/** 道中ギミック素材（barrel / shield は未配置でも null → Canvas 描画） */
export const getGimmickImage = (kind: GimmickSpriteKind, world = getRenderTheme().assetDir): HTMLImageElement | null =>
  getImage(world, `gimmick-${kind}`);

/** 先頭リーダースプライト（未読込・未配置は null → Canvas 仮描画） */
export const getLeaderImage = (world = getRenderTheme().assetDir): HTMLImageElement | null => getImage(world, LEADER_FILE);

/** ワールドの全素材を読み込む（全部終わる or timeoutMs 経過で解決。失敗してもエラーにしない） */
export function preloadAssets(world = getRenderTheme().assetDir, timeoutMs = 4000): Promise<void> {
  const all = Promise.all([
    load(world, 'bg-road'),
    ...Object.values(BOSS_FILES).map((n) => load(world, n)),
    ...Object.values(BOSS_ATK_FILES).map((n) => load(world, n)),
    load(world, LEADER_FILE),
    ...MOB_FILES.map((n) => load(world, n)),
    ...Object.values(GATE_FILES).map((n) => load(world, n)),
    ...GIMMICK_KINDS.map((k) => load(world, `gimmick-${k}`)),
  ]).then(() => undefined);
  const timeout = new Promise<void>((r) => setTimeout(r, timeoutMs));
  return Promise.race([all, timeout]);
}

/** 画像が 1 枚読み込めるたびに呼ばれる（キャッシュ無効化用） */
export function onAssetLoaded(f: () => void): () => void {
  listeners.add(f);
  return () => listeners.delete(f);
}
