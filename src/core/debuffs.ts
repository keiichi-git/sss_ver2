// 時代大将のステージ跨ぎデバフ（純粋 TS）。重圧＝ボス戦時間 −0.7 秒／呪い＝時間 ×0.9／神の試練＝全問背伸び。
import type { Rng, RoundLayout, StageDebuffKind, WorldDef } from './types';
import { pickOne } from './rng';

export const DEBUFF_KINDS: readonly StageDebuffKind[] = [
  'pressure',
  'curse',
  'divinePunishment',
  'wildRoar',
  'darkness',
  'hacking',
  'highGravity',
  'chaosDream',
];
/** ゆめうつつ（chaosDream）が展開する先＝過去 7 時代のデバフ */
export const CHAOS_POOL: readonly StageDebuffKind[] = ['pressure', 'curse', 'divinePunishment', 'wildRoar', 'darkness', 'hacking', 'highGravity'];
export const WILD_ROAR_EXTRA_POWER = 3;
export const GRAVITY_MOVE_MULT = 0.62;
/** 暗闇：ゲートまでの距離（道のり単位）がこれ以下で文字が見え始め、FULL 以下で 100% はっきり読める（調整用） */
export const DARKNESS_REVEAL_START = 10;
export const DARKNESS_REVEAL_FULL = 5;
export const PRESSURE_TIME_DELTA = 0.7;
export const CURSE_TIME_MULT = 0.9;
/** 打ち砕き（革命フィーバー）の逆転ボーナス人数 */
export const DEBUFF_SHATTER_BONUS = 10;
/** デバフを受けてもこれより短くはしない（ボス戦制限時間の下限・秒） */
export const MIN_BOSS_TIME = 2.5;

export function isDebuffKind(v: unknown): v is StageDebuffKind {
  return typeof v === 'string' && (DEBUFF_KINDS as readonly string[]).includes(v);
}

/** ボス戦の制限時間にデバフを適用（下限 MIN_BOSS_TIME） */
export function applyBossTimeDebuff(limitSec: number, kind: StageDebuffKind | undefined | null): number {
  if (kind === 'pressure') return Math.max(MIN_BOSS_TIME, Math.round((limitSec - PRESSURE_TIME_DELTA) * 10) / 10);
  if (kind === 'curse') return Math.max(MIN_BOSS_TIME, Math.round(limitSec * CURSE_TIME_MULT * 100) / 100);
  return limitSec;
}

/** 道中ゲートに迫る速さの倍率（呪い＝制限時間 0.9 倍＝速度 1/0.9 倍） */
export function roadSpeedMultiplier(kind: StageDebuffKind | undefined | null): number {
  return kind === 'curse' ? 1 / CURSE_TIME_MULT : 1;
}

/** 神の試練：全問を背伸び扱いにするか */
export function forcesStretch(kind: StageDebuffKind | undefined | null): boolean {
  return kind === 'divinePunishment';
}

/** ワールドの大将（最終ステージのボス）ID */
export function worldFinalBossId(world: WorldDef): string | null {
  return world.stages.length > 0 ? world.stages[world.stages.length - 1].boss.id : null;
}

/**
 * 1 プレイ完了後の新しい activeDebuff。今回のデバフは勝敗問わず消え（1 プレイで自動消滅）、
 * 大将を倒した場合のみ、その時代の bossDebuff が次の挑戦へ付く（最大 1 個・上書き）。
 */
export function debuffAfterPlay(
  worlds: readonly WorldDef[],
  bossId: string,
  won: boolean,
): { kind: string; sourceBossId?: string } | null {
  if (!won) return null;
  const w = worlds.find((x) => worldFinalBossId(x) === bossId);
  return w?.bossDebuff ? { kind: w.bossDebuff, sourceBossId: bossId } : null;
}

/** 野生の咆哮：道中の衛兵・障害物に足す追加パワー */
export function gimmickExtraPower(kind: StageDebuffKind | undefined | null): number {
  return kind === 'wildRoar' ? WILD_ROAR_EXTRA_POWER : 0;
}

/** 暗闇：道中の周囲を暗くするか */
export function isDarknessDebuff(kind: StageDebuffKind | undefined | null): boolean {
  return kind === 'darkness';
}

/** 暗闇：ゲートの選択肢文字の見えやすさ 0〜1。遠いうちは 0（読めない）、START で見え始め、FULL 以下で 1。暗闇でないときは常に 1 */
export function darknessTextVisibility(kind: StageDebuffKind | undefined | null, distance: number): number {
  if (!isDarknessDebuff(kind)) return 1;
  const t = (DARKNESS_REVEAL_START - distance) / (DARKNESS_REVEAL_START - DARKNESS_REVEAL_FULL);
  return Math.min(1, Math.max(0, t));
}

/** ハッキング：サイバー演出＆⚡ゲート追加か */
export function isHackingDebuff(kind: StageDebuffKind | undefined | null): boolean {
  return kind === 'hacking';
}

/** 高重力：左右移動の追従速度倍率 */
export function gravityMoveMultiplier(kind: StageDebuffKind | undefined | null): number {
  return kind === 'highGravity' ? GRAVITY_MOVE_MULT : 1;
}

/** デバフがレイアウトを変える場合の新しい RoundLayout（非破壊）。ハッキング＝通常は index 1／エンドレス（道中 5 問以下）は index 0 を⚡化。既に⚡なら空きの先頭へ */
export function applyDebuffToLayout(layout: RoundLayout, kind: StageDebuffKind | undefined | null): RoundLayout {
  if (kind !== 'hacking') return layout;
  const preferred = layout.roadGates <= 5 ? 0 : 1;
  let idx = preferred;
  if (layout.bonusIndexes.includes(idx)) {
    idx = -1;
    for (let i = 0; i < layout.roadGates; i++) {
      if (!layout.bonusIndexes.includes(i)) {
        idx = i;
        break;
      }
    }
  }
  if (idx < 0) return layout;
  const add = (a: readonly number[]) => (a.includes(idx) ? [...a] : [...a, idx].sort((x, y) => x - y));
  return { ...layout, hardIndexes: add(layout.hardIndexes), bonusIndexes: add(layout.bonusIndexes) };
}

/** ゆめうつつを過去 7 種のどれかへ展開（他はそのまま） */
export function resolveEffectiveDebuff(kind: StageDebuffKind | undefined, rng: Rng): StageDebuffKind | undefined {
  return kind === 'chaosDream' ? pickOne(CHAOS_POOL, rng) : kind;
}
