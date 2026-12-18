// ごほうび（着せ替え・称号）の解放判定と装備（純粋 TS）。
import type { SaveData, SaveSlot } from './types';
import { DEFAULT_SKIN_ID, SKINS, TITLES, type SkinDef, type UnlockCondition } from '../data/rewards';
import { WORLDS } from '../data/worlds';
import { getActiveSlot } from './save';
import { isBossLoreUnlocked } from './progression';

/** 解放条件を満たしているか */
export function isConditionMet(slot: SaveSlot, c: UnlockCondition): boolean {
  const s = slot.stats;
  const dex = slot.bossDex;
  switch (c.type) {
    case 'always':
      return true;
    case 'wins':
      return s.wins >= c.n;
    case 'totalCorrect':
      return s.totalCorrect >= c.n;
    case 'feverCount':
      return s.feverCount >= c.n;
    case 'maxCrowd':
      return s.maxCrowd >= c.n;
    case 'criticalWins':
      return s.criticalWins >= c.n;
    case 'revengeWins':
      return s.revengeWins >= c.n;
    case 'endlessBestStreak':
      return s.endlessBestStreak >= c.n;
    case 'anyRankS':
      return Object.values(dex).some((e) => e.bestRank === 'S');
    case 'bossDefeated':
      return (dex[c.bossId]?.defeats ?? 0) >= 1;
    case 'allWorldsCleared':
      return WORLDS.length > 0 && WORLDS.filter((w) => !(c.mainOnly && w.extra)).every((w) => w.stages.length > 0 && w.stages.every((st) => (dex[st.boss.id]?.defeats ?? 0) >= 1));
    case 'sRankBossCount':
      return Object.values(dex).filter((e) => e.bestRank === 'S').length >= c.n;
    case 'maxCombo':
      return s.maxCombo >= c.n;
    case 'weaknessWins':
      return s.weaknessWins >= c.n;
    case 'unlockedLoreCount':
      return Object.values(dex).filter((e) => isBossLoreUnlocked(e)).length >= c.n;
    case 'dailyAllClears':
      return (s.dailyAllClears ?? 0) >= c.n;
    case 'worldCleared': {
      const w = WORLDS.find((x) => x.id === c.worldId);
      return !!w && w.stages.length > 0 && w.stages.every((st) => (dex[st.boss.id]?.defeats ?? 0) >= 1);
    }
  }
}

export function unlockedSkinIds(slot: SaveSlot): string[] {
  return SKINS.filter((d) => isConditionMet(slot, d.condition)).map((d) => d.id);
}

export function unlockedTitleIds(slot: SaveSlot): string[] {
  return TITLES.filter((d) => isConditionMet(slot, d.condition)).map((d) => d.id);
}

/** 解放済みのうち、まだ確認（seenUnlocks）していない ID。初期スキンは通知しない */
export function newlyUnlockedRewardIds(slot: SaveSlot): string[] {
  const seen = new Set(slot.rewards.seenUnlocks);
  return [...unlockedSkinIds(slot), ...unlockedTitleIds(slot)].filter((id) => id !== DEFAULT_SKIN_ID && !seen.has(id));
}

/** 確認済みにする（ごほうびタブを開いたとき） */
export function markRewardsSeen(slot: SaveSlot): SaveSlot {
  const ids = newlyUnlockedRewardIds(slot);
  if (ids.length === 0) return slot;
  return { ...slot, rewards: { ...slot.rewards, seenUnlocks: [...slot.rewards.seenUnlocks, ...ids] } };
}

/** 装備中スキンの定義（未解放・不明 ID は標準スキンへ） */
export function equippedSkinDef(slot: SaveSlot): SkinDef {
  const id = slot.rewards.equippedSkin;
  const def = SKINS.find((d) => d.id === id);
  if (def && unlockedSkinIds(slot).includes(def.id)) return def;
  return SKINS[0];
}

export function equippedTitleLabel(slot: SaveSlot): string | null {
  const id = slot.rewards.equippedTitle;
  if (!id) return null;
  const def = TITLES.find((d) => d.id === id);
  return def && unlockedTitleIds(slot).includes(id) ? def.label : null;
}

function withActive(save: SaveData, fn: (s: SaveSlot) => SaveSlot): SaveData {
  const slots = [...save.slots];
  slots[save.activeSlot] = fn(getActiveSlot(save));
  return { ...save, slots };
}

/** スキンを装備。未解放・存在しない ID は無視 */
export function equipSkin(save: SaveData, skinId: string): SaveData {
  const slot = getActiveSlot(save);
  if (!unlockedSkinIds(slot).includes(skinId)) return save;
  return withActive(save, (s) => ({ ...s, rewards: { ...s.rewards, equippedSkin: skinId } }));
}

/** 称号を装備（null で解除）。未解放・存在しない ID は無視 */
export function equipTitle(save: SaveData, titleId: string | null): SaveData {
  if (titleId !== null && !unlockedTitleIds(getActiveSlot(save)).includes(titleId)) return save;
  return withActive(save, (s) => ({ ...s, rewards: { ...s.rewards, equippedTitle: titleId } }));
}
