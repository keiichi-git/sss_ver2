// 時代大将のステージ跨ぎデバフ（純粋 TS）。重圧＝ボス戦時間 −0.7 秒／呪い＝時間 ×0.9／神罰＝全問背伸び。
import type { StageDebuffKind, WorldDef } from './types';

export const DEBUFF_KINDS: readonly StageDebuffKind[] = ['pressure', 'curse', 'divinePunishment'];
export const PRESSURE_TIME_DELTA = 0.7;
export const CURSE_TIME_MULT = 0.9;
/** 打ち砕き（革命フィーバー）の逆転ボーナス人数 */
export const DEBUFF_SHATTER_BONUS = 10;
/** デバフを受けてもこれより短くはしない（ボス戦制限時間の下限・秒） */
export const MIN_BOSS_TIME = 2.5;

export const DEBUFF_INFO: Record<StageDebuffKind, { icon: string; label: string; desc: string }> = {
  pressure: { icon: '⚠️', label: '重圧', desc: 'ボス戦の せいげん時間が 0.7びょう みじかい' },
  curse: { icon: '☠️', label: '呪い', desc: 'ぜんぶの 制限時間が 0.9ばいに！' },
  divinePunishment: { icon: '⚡', label: '神罰', desc: 'もんだいが ぜんぶ せのび もんだいに！' },
};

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

/** 神罰：全問を背伸び扱いにするか */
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
