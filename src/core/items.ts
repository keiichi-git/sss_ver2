// ストックアイテム（純粋 TS）。在庫の増減・入手抽選・効果の発動。
import type { GameState, Rng, SaveData, SaveSlot } from './types';
import { CROWD_CAP } from './game';
import { ITEM_IDS, ITEMS, getItemDef, type ItemId } from '../data/items';
import { getActiveSlot } from './save';

export const MAX_ITEM_STOCK = 5;
export const HORN_BONUS = 25;
export const HOURGLASS_BONUS_SEC = 1.5;
/** ooparts が引く先（ランダムで 1 つ発動） */
export const OOPARTS_POOL: readonly ItemId[] = ['horn', 'torch', 'magnifier', 'scroll', 'weakMemo', 'shield', 'purify'];

export const isItemId = (v: unknown): v is ItemId => typeof v === 'string' && (ITEM_IDS as readonly string[]).includes(v);

/** 在庫を増やす（上限 MAX_ITEM_STOCK）。増えなかったら同じ参照を返す */
export function addToStock(items: Record<string, number>, id: ItemId, n = 1): Record<string, number> {
  const cur = items[id] ?? 0;
  const next = Math.min(MAX_ITEM_STOCK, cur + n);
  return next === cur ? items : { ...items, [id]: next };
}

/** 在庫を 1 個減らす。持っていなければ同じ参照 */
export function takeFromStock(items: Record<string, number>, id: ItemId): Record<string, number> {
  const cur = items[id] ?? 0;
  if (cur <= 0) return items;
  const out = { ...items };
  if (cur - 1 <= 0) delete out[id];
  else out[id] = cur - 1;
  return out;
}

/** ステージクリア報酬 1 個（S ランクはレア枠の確率アップ）。rng 注入で決定論 */
export function awardStageItem(rng: Rng, rank: 'S' | 'A' | 'B' | 'C'): ItemId {
  const rareChance = rank === 'S' ? 0.25 : rank === 'A' ? 0.08 : 0.03;
  const rares = ITEMS.filter((i) => i.rare).map((i) => i.id);
  const commons = ITEMS.filter((i) => !i.rare).map((i) => i.id);
  const pool = rng() < rareChance ? rares : commons;
  return pool[Math.floor(rng() * pool.length) % pool.length];
}

/** お宝袋からの入手（レアは出ない） */
export function awardTreasureItem(rng: Rng): ItemId {
  const commons = ITEMS.filter((i) => !i.rare).map((i) => i.id);
  return commons[Math.floor(rng() * commons.length) % commons.length];
}

// ---- 持ち込み（SaveData 操作） ----
function withActive(save: SaveData, fn: (s: SaveSlot) => SaveSlot): SaveData {
  const slots = [...save.slots];
  slots[save.activeSlot] = fn(getActiveSlot(save));
  return { ...save, slots };
}

export function addItemToSave(save: SaveData, id: ItemId, n = 1): SaveData {
  return withActive(save, (s) => {
    const items = addToStock(s.items, id, n);
    return items === s.items ? s : { ...s, items };
  });
}

/** 持ち込みを選ぶ（null で解除）。所持していない ID は無視 */
export function equipItem(save: SaveData, id: ItemId | null): SaveData {
  if (id !== null && (getActiveSlot(save).items[id] ?? 0) <= 0) return save;
  return withActive(save, (s) => ({ ...s, equippedItem: id }));
}

/** 持ち込みアイテムを 1 個消費（0 個になったら持ち込みも外す） */
export function consumeEquippedItem(save: SaveData): SaveData {
  return withActive(save, (s) => {
    const id = s.equippedItem;
    if (!isItemId(id)) return s.equippedItem === null ? s : { ...s, equippedItem: null };
    const items = takeFromStock(s.items, id);
    return { ...s, items, equippedItem: (items[id] ?? 0) > 0 ? id : null };
  });
}

/** ステージ跨ぎデバフを解除（きよめの水を 1 個消費） */
export function purifyDebuff(save: SaveData): SaveData {
  const s = getActiveSlot(save);
  if (!s.activeDebuff || (s.items.purify ?? 0) <= 0) return save;
  return withActive(save, (x) => ({ ...x, items: takeFromStock(x.items, 'purify'), activeDebuff: null }));
}

// ---- 効果（GameState 操作） ----
/** 出陣時に自動で効くアイテム（purify / shield / hourglass / reviveOrb）を適用 */
export function applyStartItem(state: GameState, id: ItemId | null): GameState {
  if (!id) return state;
  const fx = { ...state.itemFx };
  switch (id) {
    case 'shield':
      return { ...state, shieldActive: true };
    case 'purify': {
      const { debuff: _d, ...rest } = state;
      void _d;
      return rest;
    }
    case 'hourglass':
      return { ...state, itemFx: { ...fx, hourglass: true } };
    case 'reviveOrb':
      return { ...state, itemFx: { ...fx, revive: true } };
    default:
      return state;
  }
}

export interface UseItemResult {
  state: GameState;
  /** 実際に発動した効果（ooparts は引いた先） */
  effect: ItemId;
}

/** プレイ中の任意発動アイテム（1 タップ）を使う。auto 系の ID は発動しない（null） */
export function useTapItem(state: GameState, id: ItemId, rng: Rng): UseItemResult | null {
  if (getItemDef(id)?.mode !== 'tap') return null;
  const effect: ItemId = id === 'ooparts' ? OOPARTS_POOL[Math.floor(rng() * OOPARTS_POOL.length) % OOPARTS_POOL.length] : id;
  const fx = state.itemFx ?? {};
  switch (effect) {
    case 'horn':
      return { state: { ...state, crowd: Math.min(CROWD_CAP, state.crowd + HORN_BONUS) }, effect };
    case 'torch':
      return { state: { ...state, itemFx: { ...fx, torch: true } }, effect };
    case 'magnifier':
      return { state: { ...state, itemFx: { ...fx, magnify: true } }, effect };
    case 'scroll':
      return { state: { ...state, itemFx: { ...fx, scroll: true } }, effect };
    case 'weakMemo':
      return { state: { ...state, itemFx: { ...fx, weakMemo: true } }, effect };
    case 'shield':
      return { state: { ...state, shieldActive: true }, effect };
    case 'purify': {
      const { debuff: _d, ...rest } = state;
      void _d;
      return { state: rest, effect };
    }
    default:
      return null;
  }
}

/** ステージ跨ぎデバフを保存（null で消す。最大 1 個・上書き） */
export function setActiveDebuff(save: SaveData, debuff: { kind: string; sourceBossId?: string } | null): SaveData {
  return withActive(save, (s) => (s.activeDebuff === debuff || (s.activeDebuff === null && debuff === null) ? s : { ...s, activeDebuff: debuff }));
}
