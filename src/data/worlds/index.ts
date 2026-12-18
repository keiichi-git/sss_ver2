// 時代（ワールド）定義の集約。新しい時代はここに追加するだけで拡張できる。
import type { StageDef, WorldDef } from '../../core/types';
import { MEDIEVAL } from './medieval';
import { ANCIENT } from './ancient';
import { MYTH } from './myth';
import { PREHISTORIC } from './prehistoric';
import { UNDERGROUND } from './underground';
import { FUTURE } from './future';
import { SPACE } from './space';
import { CHAOS } from './chaos';

export const WORLDS: WorldDef[] = [MEDIEVAL, ANCIENT, MYTH, PREHISTORIC, UNDERGROUND, FUTURE, SPACE, CHAOS];
export const DEFAULT_WORLD: WorldDef = MEDIEVAL;

/** 全ワールドのステージを並び順に平坦化したもの */
export const ALL_STAGES: StageDef[] = WORLDS.flatMap((w) => w.stages);

export function getStage(id: string): StageDef | undefined {
  return ALL_STAGES.find((s) => s.id === id);
}

/** 次のステージ。最終なら null */
export function nextStage(id: string): StageDef | null {
  const i = ALL_STAGES.findIndex((s) => s.id === id);
  return i >= 0 && i + 1 < ALL_STAGES.length ? ALL_STAGES[i + 1] : null;
}

/** ステージ ID が属するワールド（見つからなければ既定ワールド） */
export function worldOfStage(stageId: string): WorldDef {
  return WORLDS.find((w) => w.stages.some((s) => s.id === stageId)) ?? DEFAULT_WORLD;
}
