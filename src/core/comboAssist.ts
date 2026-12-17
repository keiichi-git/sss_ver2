// 時代を超えたボス相関の合体／変わり身援軍と、改心ボスの味方援護（純粋 TS）。
import type { GameState, Rng, TurnAssistKind, WorldDef } from './types';
import { BOSS_RELATIONS, type BossRelation } from '../data/bossRelations';

export const ENEMY_ASSIST_CHANCE = 0.45;
export const ALLY_ASSIST_CHANCE = 0.4;
export const COMBO_ATTACK_MULT = 1.2; // 合体攻撃：不正解時の損耗
export const SUBSTITUTE_MULT = 0.8; // 変わり身：正解時の突撃ダメージ
export const ALLY_COMBO_MULT = 1.2; // 合体突撃：正解時のダメージ
export const ALLY_GUARD_MULT = 0.8; // 身代わりガード：不正解時の損耗

/** そのボスと相関のある相棒の ID 一覧（定義の a/b どちら側でも） */
export function relationsOf(bossId: string, relations: readonly BossRelation[] = BOSS_RELATIONS): { partnerId: string; rel: BossRelation }[] {
  return relations.flatMap((r) => (r.a === bossId ? [{ partnerId: r.b, rel: r }] : r.b === bossId ? [{ partnerId: r.a, rel: r }] : []));
}

/** バトル開始時に持たせる相棒情報（相関候補が複数なら rng で 1 人。rng 省略時は先頭＝従来互換。無ければ null） */
export function pickPartner(
  bossId: string,
  worlds: readonly WorldDef[],
  relations: readonly BossRelation[] = BOSS_RELATIONS,
  rng?: Rng,
): GameState['partner'] {
  const cands = relationsOf(bossId, relations).flatMap((found) => {
    for (const w of worlds) {
      const boss = w.stages.find((s) => s.boss.id === found.partnerId)?.boss;
      if (boss) return [{ found, boss, assetWorld: w.ui.assetDir }];
    }
    return [];
  });
  if (cands.length === 0) return null;
  const c = cands[rng ? Math.min(cands.length - 1, Math.floor(rng() * cands.length)) : 0];
  return { id: c.boss.id, name: c.boss.name, tag: c.found.rel.tag, line: c.found.rel.enemyLine, visualKind: c.boss.visualKind, assetWorld: c.assetWorld };
}

/** 改心ボス（winType==='reform'）で、すでに撃破済み（defeats>=1）のもの。いま戦っているボス自身は除く */
export function reformedAllies(
  worlds: readonly WorldDef[],
  dex: Record<string, { defeats: number }>,
  currentBossId: string,
): NonNullable<GameState['allies']> {
  return worlds.flatMap((w) =>
    w.stages
      .map((s) => s.boss)
      .filter((b) => b.winType === 'reform' && b.id !== currentBossId && (dex[b.id]?.defeats ?? 0) >= 1)
      .map((b) => ({ id: b.id, name: b.name, visualKind: b.visualKind, assetWorld: w.ui.assetDir })),
  );
}

/**
 * ボス戦の各ターン開始時：このターンの合体／援護を決める（1 バトル 敵側・味方側 各最大 1 回）。
 * 敵側と味方側が同じターンに両方出る場合は敵側を優先（上書きせず、味方は次のターンへ持ち越し）。
 */
export function rollTurnAssist(state: GameState, rng: Rng): GameState {
  const used = state.assistUsed ?? { enemy: false, ally: false };
  let assist: TurnAssistKind | undefined;
  let activeAlly: GameState['activeAlly'];
  const nextUsed = { ...used };
  if (!used.enemy && state.partner && rng() < ENEMY_ASSIST_CHANCE) {
    assist = rng() < 0.5 ? 'comboAttack' : 'substitute';
    nextUsed.enemy = true;
  } else if (!used.ally && (state.allies?.length ?? 0) > 0 && rng() < ALLY_ASSIST_CHANCE) {
    assist = rng() < 0.5 ? 'allyCombo' : 'allyGuard';
    nextUsed.ally = true;
    const allies = state.allies ?? [];
    activeAlly = allies[Math.min(allies.length - 1, Math.floor(rng() * allies.length))];
  }
  const { turnAssist: _t, activeAlly: _a, ...rest } = state;
  void _t;
  void _a;
  return { ...rest, assistUsed: nextUsed, ...(assist ? { turnAssist: assist } : {}), ...(activeAlly ? { activeAlly } : {}) };
}

export const isEnemyAssist = (a: TurnAssistKind | undefined): boolean => a === 'comboAttack' || a === 'substitute';
