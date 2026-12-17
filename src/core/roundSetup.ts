import type { SaveSlot, StageDebuffKind, StageDef, WorldDef } from './types';
import { isDebuffKind, resolveEffectiveDebuff } from './debuffs';
import { isItemId } from './items';
import type { Rng } from './types';
import { pickPartner, reformedAllies } from './comboAssist';
import type { ItemId } from '../data/items';

export interface RoundSetup {
  debuff: StageDebuffKind | undefined;
  /** ゆめうつつから展開されたときだけ true（出陣トースト用） */
  chaosExpanded: boolean;
  itemId: ItemId | null;
  partner: ReturnType<typeof pickPartner>;
  allies: ReturnType<typeof reformedAllies>;
}

/** その 1 戦に持ち込むもの（デバフ・持ち込みアイテム・相関ボス・参戦できる改心ボス）。純粋関数 */
export function roundSetupFor(slot: SaveSlot, stage: StageDef, worlds: readonly WorldDef[], rng: Rng = Math.random): RoundSetup {
  const eq = slot.equippedItem;
  let itemId = isItemId(eq) && (slot.items[eq] ?? 0) > 0 ? eq : null;
  if (itemId === 'purify' && !slot.activeDebuff) itemId = null; // デバフが無いときはきよめの水を消費しない
  const kind = slot.activeDebuff?.kind;
  const stored = itemId === 'purify' ? undefined : isDebuffKind(kind) ? kind : undefined;
  const debuff = resolveEffectiveDebuff(stored, rng);
  return { debuff, chaosExpanded: stored === 'chaosDream', itemId, partner: pickPartner(stage.boss.id, worlds, undefined, rng), allies: reformedAllies(worlds, slot.bossDex, stage.boss.id) };
}
