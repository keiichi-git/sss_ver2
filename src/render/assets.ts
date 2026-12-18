// 専用イラスト素材（WebP）の非同期プリロード＆キャッシュ。
// 未読み込み・読み込み失敗でも例外を出さず getImage が null を返す（呼び出し側が Canvas 描画へフォールバックする）。
// 配置規約: public/assets/<worldId>/<name>.webp（相対パス配信なので GitHub Pages のサブパスでも壊れない）。
import type { BossVisualKind, WorldDef } from '../core/types';
import { getRenderTheme } from './theme';
import { WORLDS } from '../data/worlds';

export const ASSET_ROOT = './assets';

/** ボス素材名の規約: 立ち絵 boss-<visualKind> / 攻撃モーション boss-<visualKind>-atk（ワールド追加は WebP を置くだけ） */
export const bossFile = (kind: BossVisualKind): string => `boss-${kind}`;
export const bossAttackFile = (kind: BossVisualKind): string => `boss-${kind}-atk`;

const MOB_FILES = ['mob-lv1', 'mob-lv2', 'mob-lv3', 'mob-lv4'] as const;
const GATE_FILES = { blue: 'gate-blue', orange: 'gate-orange', gold: 'gate-gold' } as const;
const LEADER_FILE = 'leader-hero'; // 先頭の別格勇者リーダー（読込前・失敗時は Canvas 仮ビジュアル）
const GIMMICK_KINDS = ['guard', 'barricade', 'barrel', 'shield', 'treasure'] as const;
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
  getImage(world, bossFile(kind));

/**
 * 他ワールドのボス立ち絵のオンデマンド先読み（合体攻撃の相棒・改心ボスの助っ人用）。
 * (assetWorld, visualKind) をキーにキャッシュ。失敗しても例外にしない。
 */
export function preloadBossSprite(assetWorld: string, kind: BossVisualKind): Promise<void> {
  if (!assetWorld) return Promise.resolve();
  return load(assetWorld, bossFile(kind));
}
/** 他ワールド対応のボス立ち絵（未読込・失敗は null） */
export const getBossSprite = (assetWorld: string, kind: BossVisualKind): HTMLImageElement | null =>
  assetWorld ? getImage(assetWorld, bossFile(kind)) : null;

/** ボスの攻撃モーション絵（未読込は null → 通常立ち絵のまま） */
export const getBossAttackImage = (kind: BossVisualKind, world = getRenderTheme().assetDir): HTMLImageElement | null =>
  getImage(world, bossAttackFile(kind));

/** 群衆スプライト（level 1〜4） */
export const getMobImage = (level: number, world = getRenderTheme().assetDir): HTMLImageElement | null =>
  getImage(world, MOB_FILES[Math.min(4, Math.max(1, Math.floor(level))) - 1]);
/** 石造りアーチ門スプライト */
export const getGateImage = (kind: GateSpriteKind, world = getRenderTheme().assetDir): HTMLImageElement | null =>
  getImage(world, GATE_FILES[kind]);

/** 道中ギミック素材（barrel / shield / treasure は未配置のワールドでも null → Canvas 描画） */
export const getGimmickImage = (kind: GimmickSpriteKind, world = getRenderTheme().assetDir): HTMLImageElement | null =>
  getImage(world, `gimmick-${kind}`);

/**
 * 先頭リーダースプライト。skinFile（例: 'leader-skin-wizard'）が読み込み済みならそれ、
 * 未指定・未読込・失敗時は標準 leader-hero、それも無ければ null（Canvas 仮描画）。
 */
export const getLeaderImage = (world = getRenderTheme().assetDir, skinFile?: string | null): HTMLImageElement | null => {
  // 装備中スキンは時代をまたいで着る（スキン自身の素材ディレクトリから読む）
  const skin = skinFile ? getImage(world, skinFile) : activeSkin ? getImage(activeSkin.world, activeSkin.file) : null;
  return skin ?? getImage(world, LEADER_FILE);
};

/** 装備中スキン（描画側が getLeaderImage() で自動参照する）。null＝標準リーダー */
export interface ActiveSkin {
  world: string;
  file: string;
  /** 足元のほのかなオーラ色（標準スキンは null） */
  aura: string | null;
}
let activeSkin: ActiveSkin | null = null;
export function setActiveLeaderSkin(skin: ActiveSkin | null): void {
  activeSkin = skin;
  if (skin) void load(skin.world, skin.file).then(() => listeners.forEach((f) => f()));
}
export const getLeaderAura = (): string | null => activeSkin?.aura ?? null;

/** 装備中スキンを非同期プリロード（失敗しても例外にせず、標準リーダーへフォールバックされる） */
export function preloadLeaderSkin(world: string | WorldDef, skinFile: string): Promise<void> {
  return load(typeof world === 'string' ? world : world.ui.assetDir, skinFile);
}

/**
 * ワールドの全素材を読み込む（全部終わる or timeoutMs 経過で解決。失敗してもエラーにしない）。
 * worldOrDir に WorldDef を渡すと stages のボス一覧から boss-<kind>(-atk) を動的に読み込む。
 * 文字列（ディレクトリ名）のみ渡した場合は、その assetDir を持つ登録済みワールドのボス一覧を使う。
 */
export function preloadAssets(
  worldOrDir: string | WorldDef = getRenderTheme().assetDir,
  timeoutMs = 4000,
  extraFiles: readonly string[] = [],
): Promise<void> {
  const world = typeof worldOrDir === 'string' ? worldOrDir : worldOrDir.ui.assetDir;
  const defs = typeof worldOrDir === 'string' ? WORLDS.filter((w) => w.ui.assetDir === worldOrDir) : [worldOrDir];
  const kinds = new Set<BossVisualKind>(defs.flatMap((w) => w.stages.map((s) => s.boss.visualKind)));
  const all = Promise.all([
    load(world, 'bg-road'),
    ...[...kinds].flatMap((k) => [load(world, bossFile(k)), load(world, bossAttackFile(k))]),
    load(world, LEADER_FILE),
    ...MOB_FILES.map((n) => load(world, n)),
    ...Object.values(GATE_FILES).map((n) => load(world, n)),
    ...GIMMICK_KINDS.map((k) => load(world, `gimmick-${k}`)),
    ...extraFiles.map((n) => load(world, n)),
  ]).then(() => undefined);
  const timeout = new Promise<void>((r) => setTimeout(r, timeoutMs));
  return Promise.race([all, timeout]);
}

/** 画像が 1 枚読み込めるたびに呼ばれる（キャッシュ無効化用） */
export function onAssetLoaded(f: () => void): () => void {
  listeners.add(f);
  return () => listeners.delete(f);
}
