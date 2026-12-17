import type { SaveSlot, StageDebuffKind, StageDef, WorldDef } from './types';
import { isDebuffKind } from './debuffs';
import { isItemId } from './items';
import { pickPartner, reformedAllies } from './comboAssist';
import type { ItemId } from '../data/items';

export interface RoundSetup {
  debuff: StageDebuffKind | undefined;
  itemId: ItemId | null;
  partner: ReturnType<typeof pickPartner>;
  allies: ReturnType<typeof reformedAllies>;
}

/** その 1 戦に持ち込むもの（デバフ・持ち込みアイテム・相関ボス・参戦できる改心ボス）。純粋関数 */
export function roundSetupFor(slot: SaveSlot, stage: StageDef, worlds: readonly WorldDef[]): RoundSetup {
  const eq = slot.equippedItem;
  let itemId = isItemId(eq) && (slot.items[eq] ?? 0) > 0 ? eq : null;
  if (itemId === 'purify' && !slot.activeDebuff) itemId = null; // デバフが無いときはきよめの水を消費しない
  const kind = slot.activeDebuff?.kind;
  const debuff = itemId === 'purify' ? undefined : isDebuffKind(kind) ? kind : undefined;
  return { debuff, itemId, partner: pickPartner(stage.boss.id, worlds), allies: reformedAllies(worlds, slot.bossDex, stage.boss.id) };
}
