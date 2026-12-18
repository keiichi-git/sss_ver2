import { describe, it, expect } from 'vitest';
import { emptySave, getActiveSlot, parseSave } from '../../src/core/save';
import {
  unlockedSkinIds,
  unlockedTitleIds,
  newlyUnlockedRewardIds,
  markRewardsSeen,
  equippedSkinDef,
  equippedTitleLabel,
  equipSkin,
  equipTitle,
} from '../../src/core/rewards';
import type { SaveData, SaveSlot, PlayerStats, BossDexEntry } from '../../src/core/types';

const BOSSES = ['elite-student', 'local-lord', 'noble', 'prince', 'king'];

function withSlot(patch: (s: SaveSlot) => SaveSlot): SaveData {
  const save = emptySave();
  const slots = save.slots.slice();
  slots[save.activeSlot] = patch(getActiveSlot(save));
  return { ...save, slots };
}
function withStats(p: Partial<PlayerStats>): SaveData {
  return withSlot((s) => ({ ...s, stats: { ...s.stats, ...p } }));
}
function dex(ids: string[], rank: BossDexEntry['bestRank'] = 'B'): Record<string, BossDexEntry> {
  const d: Record<string, BossDexEntry> = {};
  for (const id of ids) d[id] = { defeats: 1, bestRank: rank, bestRemaining: 1 };
  return d;
}
function withDex(d: Record<string, BossDexEntry>): SaveData {
  return withSlot((s) => ({ ...s, bossDex: d }));
}
const skins = (save: SaveData) => unlockedSkinIds(getActiveSlot(save));
const titles = (save: SaveData) => unlockedTitleIds(getActiveSlot(save));

describe('rewards: initial state', () => {
  it('only default skin, no titles, nothing new', () => {
    const slot = getActiveSlot(emptySave());
    expect(unlockedSkinIds(slot)).toEqual(['default']);
    expect(unlockedTitleIds(slot)).toEqual([]);
    expect(newlyUnlockedRewardIds(slot)).toEqual([]);
    expect(equippedTitleLabel(slot)).toBeNull();
    expect(equippedSkinDef(slot).id).toBe('default');
  });
});

describe('skin unlock boundaries', () => {
  it('wizard: totalCorrect >= 50', () => {
    expect(skins(withStats({ totalCorrect: 49 }))).not.toContain('medieval-wizard');
    expect(skins(withStats({ totalCorrect: 50 }))).toContain('medieval-wizard');
  });
  it('pirate: feverCount >= 5', () => {
    expect(skins(withStats({ feverCount: 4 }))).not.toContain('medieval-pirate');
    expect(skins(withStats({ feverCount: 5 }))).toContain('medieval-pirate');
  });
  it('general: endlessBestStreak >= 5', () => {
    expect(skins(withStats({ endlessBestStreak: 4 }))).not.toContain('medieval-general');
    expect(skins(withStats({ endlessBestStreak: 5 }))).toContain('medieval-general');
  });
  it('gold knight: any boss bestRank S', () => {
    expect(skins(withDex(dex(['noble'], 'A')))).not.toContain('medieval-gold-knight');
    expect(skins(withDex(dex(['noble'], 'S')))).toContain('medieval-gold-knight');
    expect(skins(withDex({ noble: { defeats: 0, bestRank: null, bestRemaining: 0 } }))).not.toContain('medieval-gold-knight');
  });
  it('king: king defeated', () => {
    expect(skins(withDex(dex(['prince'])))).not.toContain('medieval-king');
    expect(skins(withDex(dex(['king'])))).toContain('medieval-king');
    expect(skins(withDex({ king: { defeats: 0, bestRank: null, bestRemaining: 0 } }))).not.toContain('medieval-king');
  });
  it('horse knight: all 5 medieval bosses', () => {
    expect(skins(withDex(dex(BOSSES.slice(0, 4))))).not.toContain('medieval-horse-knight');
    expect(skins(withDex(dex(BOSSES)))).toContain('medieval-horse-knight');
  });
  it('default is always unlocked', () => {
    expect(skins(withStats({ totalCorrect: 1000 }))).toContain('default');
  });
});

describe('title unlock boundaries', () => {
  it('first-win: wins >= 1', () => {
    expect(titles(withStats({ wins: 0 }))).not.toContain('title-first-win');
    expect(titles(withStats({ wins: 1 }))).toContain('title-first-win');
  });
  it('crowd-200: maxCrowd >= 200', () => {
    expect(titles(withStats({ maxCrowd: 199 }))).not.toContain('title-crowd-200');
    expect(titles(withStats({ maxCrowd: 200 }))).toContain('title-crowd-200');
  });
  it('fever-master: feverCount >= 10', () => {
    expect(titles(withStats({ feverCount: 9 }))).not.toContain('title-fever-master');
    expect(titles(withStats({ feverCount: 10 }))).toContain('title-fever-master');
  });
  it('critical: criticalWins >= 5', () => {
    expect(titles(withStats({ criticalWins: 4 }))).not.toContain('title-critical');
    expect(titles(withStats({ criticalWins: 5 }))).toContain('title-critical');
  });
  it('revenge: revengeWins >= 5', () => {
    expect(titles(withStats({ revengeWins: 4 }))).not.toContain('title-revenge');
    expect(titles(withStats({ revengeWins: 5 }))).toContain('title-revenge');
  });
  it('medieval-hero: all 5 bosses', () => {
    expect(titles(withDex(dex(BOSSES.slice(0, 4))))).not.toContain('title-medieval-hero');
    expect(titles(withDex(dex(BOSSES)))).toContain('title-medieval-hero');
  });
  it('myth-hero: all 5 myth bosses', () => {
    const MYTH = ['myth-hermes', 'myth-anubis', 'myth-athena', 'myth-cthulhu', 'myth-zeus'];
    expect(titles(withDex(dex(MYTH.slice(0, 4))))).not.toContain('title-myth-hero');
    expect(titles(withDex(dex(MYTH)))).toContain('title-myth-hero');
    expect(titles(withDex(dex(BOSSES)))).not.toContain('title-myth-hero');
  });
  it('s-rank: any S', () => {
    expect(titles(withDex(dex(['king'], 'A')))).not.toContain('title-s-rank');
    expect(titles(withDex(dex(['king'], 'S')))).toContain('title-s-rank');
  });
});

describe('newlyUnlockedRewardIds / markRewardsSeen', () => {
  it('lists unlocked ids not seen, excluding default', () => {
    const slot = getActiveSlot(withStats({ wins: 1, totalCorrect: 50 }));
    const n = newlyUnlockedRewardIds(slot);
    expect(n).toContain('title-first-win');
    expect(n).toContain('medieval-wizard');
    expect(n).not.toContain('default');
  });
  it('markRewardsSeen clears new list, immutably, and is idempotent', () => {
    const slot = getActiveSlot(withStats({ wins: 1 }));
    const before = JSON.stringify(slot);
    const seen = markRewardsSeen(slot);
    expect(JSON.stringify(slot)).toBe(before);
    expect(newlyUnlockedRewardIds(seen)).toEqual([]);
    expect(seen.rewards.seenUnlocks).toContain('title-first-win');
    const again = markRewardsSeen(seen);
    expect(new Set(again.rewards.seenUnlocks).size).toBe(again.rewards.seenUnlocks.length);
    expect(newlyUnlockedRewardIds(again)).toEqual([]);
  });
  it('later unlocks appear as new after earlier ones were seen', () => {
    const seen = markRewardsSeen(getActiveSlot(withStats({ wins: 1 })));
    const next: SaveSlot = { ...seen, stats: { ...seen.stats, totalCorrect: 50 } };
    const n = newlyUnlockedRewardIds(next);
    expect(n).toContain('medieval-wizard');
    expect(n).not.toContain('title-first-win');
  });
  it('seenUnlocks entries already present are not new', () => {
    const slot = getActiveSlot(withStats({ wins: 1 }));
    const s2: SaveSlot = { ...slot, rewards: { ...slot.rewards, seenUnlocks: ['title-first-win'] } };
    expect(newlyUnlockedRewardIds(s2)).not.toContain('title-first-win');
  });
});

describe('equipSkin', () => {
  it('equips an unlocked skin on active slot, immutably', () => {
    const save = withStats({ totalCorrect: 50 });
    const next = equipSkin(save, 'medieval-wizard');
    expect(getActiveSlot(next).rewards.equippedSkin).toBe('medieval-wizard');
    expect(equippedSkinDef(getActiveSlot(next)).id).toBe('medieval-wizard');
    expect(getActiveSlot(save).rewards.equippedSkin).toBe('default');
    expect(next).not.toBe(save);
  });
  it('ignores locked and unknown ids', () => {
    const save = withStats({ totalCorrect: 49 });
    expect(getActiveSlot(equipSkin(save, 'medieval-wizard')).rewards.equippedSkin).toBe('default');
    expect(getActiveSlot(equipSkin(save, 'nope')).rewards.equippedSkin).toBe('default');
  });
  it('can switch back to default', () => {
    const save = equipSkin(withStats({ totalCorrect: 50 }), 'medieval-wizard');
    expect(getActiveSlot(equipSkin(save, 'default')).rewards.equippedSkin).toBe('default');
  });
  it('does not touch other slots', () => {
    const save = withStats({ totalCorrect: 50 });
    const next = equipSkin(save, 'medieval-wizard');
    next.slots.forEach((s, i) => {
      if (i !== next.activeSlot) expect(s).toEqual(save.slots[i]);
    });
  });
});

describe('equipTitle', () => {
  it('equips unlocked title and label is non-empty', () => {
    const save = withStats({ wins: 1 });
    const next = equipTitle(save, 'title-first-win');
    expect(getActiveSlot(next).rewards.equippedTitle).toBe('title-first-win');
    expect(equippedTitleLabel(getActiveSlot(next))).toBeTruthy();
    expect(getActiveSlot(save).rewards.equippedTitle).toBeNull();
  });
  it('ignores locked and unknown ids', () => {
    const save = withStats({ wins: 0 });
    expect(getActiveSlot(equipTitle(save, 'title-first-win')).rewards.equippedTitle).toBeNull();
    expect(getActiveSlot(equipTitle(save, 'nope')).rewards.equippedTitle).toBeNull();
  });
  it('null unequips', () => {
    const save = equipTitle(withStats({ wins: 1 }), 'title-first-win');
    const next = equipTitle(save, null);
    expect(getActiveSlot(next).rewards.equippedTitle).toBeNull();
    expect(equippedTitleLabel(getActiveSlot(next))).toBeNull();
    expect(getActiveSlot(save).rewards.equippedTitle).toBe('title-first-win');
  });
});

// ---- ステップ 4.4: やり込み称号 8 種 ----
const ANCIENT = ['ancient-scribe', 'ancient-charioteer', 'ancient-dancer', 'ancient-queen', 'ancient-pharaoh'];
const MYTH = ['myth-hermes', 'myth-anubis', 'myth-athena', 'myth-cthulhu', 'myth-zeus'];
const PREHISTORIC = ['prehistoric-hunter', 'prehistoric-tamer', 'prehistoric-shaman', 'prehistoric-mammoth', 'prehistoric-tyranno'];
const UNDERGROUND = ['underground-mole', 'underground-mushroom', 'underground-crystal', 'underground-magma', 'underground-emperor'];
const FUTURE = ['future-elite', 'future-secbot', 'future-hacker', 'future-ceo', 'future-ai'];
const SPACE = ['space-pirate', 'space-alien', 'space-admiral', 'space-princess', 'space-emperor'];
const CHAOS = ['chaos-catfish', 'chaos-blocks', 'chaos-rabbit', 'chaos-monster', 'chaos-dreamking'];
const MAIN7 = [...BOSSES, ...ANCIENT, ...MYTH, ...PREHISTORIC, ...UNDERGROUND, ...FUTURE, ...SPACE];
const ALL15 = [...MAIN7, ...CHAOS];

describe('new titles registry', () => {
  it('all 23 titles exist with unique ids', async () => {
    const { TITLES } = await import('../../src/data/rewards');
    expect(TITLES.length).toBe(23);
    expect(new Set(TITLES.map((t) => t.id)).size).toBe(23);
  });
});

describe('title-all-worlds', () => {
  it('メイン7時代で解放（EXは不要）、全8時代制覇で master も解放', () => {
    expect(titles(withDex(dex(MAIN7.slice(0, 34))))).not.toContain('title-all-worlds');
    expect(titles(withDex(dex(MAIN7)))).toContain('title-all-worlds');
    expect(titles(withDex(dex(MAIN7)))).not.toContain('title-all-worlds-master');
    expect(titles(withDex(dex(ALL15.slice(0, 39))))).not.toContain('title-all-worlds-master');
    expect(titles(withDex(dex(ALL15)))).toContain('title-all-worlds-master');
    expect(titles(withDex(dex(ALL15)))).toContain('title-chaos-hero');
  });
  it('locked when one world is missing entirely', () => {
    expect(titles(withDex(dex([...BOSSES, ...ANCIENT])))).not.toContain('title-all-worlds');
  });
  it('bosses with defeats 0 do not count', () => {
    const d = dex(ALL15);
    d['king'] = { defeats: 0, bestRank: null, bestRemaining: 0 };
    expect(titles(withDex(d))).not.toContain('title-all-worlds');
  });
});

describe('title-s-master', () => {
  it('locked with 4 S bosses, unlocked with 5', () => {
    expect(titles(withDex(dex(BOSSES.slice(0, 4), 'S')))).not.toContain('title-s-master');
    expect(titles(withDex(dex(BOSSES, 'S')))).toContain('title-s-master');
  });
  it('non-S ranks do not count', () => {
    const d = { ...dex(BOSSES.slice(0, 4), 'S'), ...dex([BOSSES[4]], 'A') };
    expect(titles(withDex(d))).not.toContain('title-s-master');
  });
  it('counts S across worlds', () => {
    const d = dex([...BOSSES.slice(0, 2), ...ANCIENT.slice(0, 2), MYTH[0]], 'S');
    expect(titles(withDex(d))).toContain('title-s-master');
  });
});

describe('title-endless-10', () => {
  it('endlessBestStreak >= 10', () => {
    expect(titles(withStats({ endlessBestStreak: 9 }))).not.toContain('title-endless-10');
    expect(titles(withStats({ endlessBestStreak: 10 }))).toContain('title-endless-10');
  });
});

describe('title-combo-10', () => {
  it('maxCombo >= 10', () => {
    expect(titles(withStats({ maxCombo: 9 }))).not.toContain('title-combo-10');
    expect(titles(withStats({ maxCombo: 10 }))).toContain('title-combo-10');
  });
});

describe('title-weakness-20', () => {
  it('weaknessWins >= 20', () => {
    expect(titles(withStats({ weaknessWins: 19 }))).not.toContain('title-weakness-20');
    expect(titles(withStats({ weaknessWins: 20 }))).toContain('title-weakness-20');
  });
});

describe('title-correct-300', () => {
  it('totalCorrect >= 300', () => {
    expect(titles(withStats({ totalCorrect: 299 }))).not.toContain('title-correct-300');
    expect(titles(withStats({ totalCorrect: 300 }))).toContain('title-correct-300');
  });
});

describe('title-lore-collector', () => {
  const entry = (defeats: number, bestRank: BossDexEntry['bestRank']): BossDexEntry => ({ defeats, bestRank, bestRemaining: 1 });
  it('locked with 4 lore-unlocked bosses, unlocked with 5', () => {
    const d4 = dex(BOSSES.slice(0, 4), 'S');
    expect(titles(withDex(d4))).not.toContain('title-lore-collector');
    expect(titles(withDex(dex(BOSSES, 'S')))).toContain('title-lore-collector');
  });
  it('defeats >= 3 unlocks lore even without S', () => {
    const d: Record<string, BossDexEntry> = {};
    for (const id of BOSSES) d[id] = entry(3, 'B');
    expect(titles(withDex(d))).toContain('title-lore-collector');
  });
  it('defeats 2 without S does not unlock lore', () => {
    const d: Record<string, BossDexEntry> = {};
    for (const id of BOSSES) d[id] = entry(2, 'B');
    expect(titles(withDex(d))).not.toContain('title-lore-collector');
  });
  it('mix of defeats>=3 and S counts together', () => {
    const d: Record<string, BossDexEntry> = {
      'elite-student': entry(3, 'B'),
      'local-lord': entry(5, 'A'),
      noble: entry(1, 'S'),
      prince: entry(1, 'S'),
      king: entry(3, 'C'),
    };
    expect(titles(withDex(d))).toContain('title-lore-collector');
  });
});

describe('title-daily-clear', () => {
  it('dailyAllClears >= 1', () => {
    expect(titles(withStats({ dailyAllClears: 0 }))).not.toContain('title-daily-clear');
    expect(titles(withStats({ dailyAllClears: 1 }))).toContain('title-daily-clear');
    expect(titles(withStats({ dailyAllClears: 7 }))).toContain('title-daily-clear');
  });
  it('old saves (field undefined) are safely locked', () => {
    const save = withSlot((s) => {
      const stats = { ...s.stats } as Partial<PlayerStats>;
      delete stats.dailyAllClears;
      return { ...s, stats: stats as PlayerStats };
    });
    expect('dailyAllClears' in getActiveSlot(save).stats).toBe(false);
    expect(() => titles(save)).not.toThrow();
    expect(titles(save)).not.toContain('title-daily-clear');
    expect(titles(save)).toEqual([]);
  });
  it('emptySave has no new titles unlocked', () => {
    const t = titles(emptySave());
    for (const id of ['title-all-worlds', 'title-s-master', 'title-endless-10', 'title-combo-10', 'title-weakness-20', 'title-correct-300', 'title-lore-collector', 'title-daily-clear']) {
      expect(t).not.toContain(id);
    }
  });
  it('can be equipped once unlocked, not before', () => {
    expect(getActiveSlot(equipTitle(withStats({}), 'title-daily-clear')).rewards.equippedTitle).toBeNull();
    const next = equipTitle(withStats({ dailyAllClears: 1 }), 'title-daily-clear');
    expect(getActiveSlot(next).rewards.equippedTitle).toBe('title-daily-clear');
  });
});

describe('parseSave dailyAllClears round trip', () => {
  const roundTrip = (save: SaveData) => parseSave(JSON.stringify(save));
  it('preserves a set value', () => {
    expect(getActiveSlot(roundTrip(withStats({ dailyAllClears: 3 }))).stats.dailyAllClears).toBe(3);
  });
  it('missing stays undefined and does not unlock', () => {
    const save = withSlot((s) => {
      const stats = { ...s.stats } as Partial<PlayerStats>;
      delete stats.dailyAllClears;
      return { ...s, stats: stats as PlayerStats };
    });
    const back = roundTrip(save);
    expect(getActiveSlot(back).stats.dailyAllClears ?? 0).toBe(0);
    expect(titles(back)).not.toContain('title-daily-clear');
  });
  it('corrupt values are sanitized to non-negative numbers', () => {
    for (const bad of ['abc', null, -5, {}, [], NaN]) {
      const json = JSON.parse(JSON.stringify(withStats({ dailyAllClears: 1 })));
      json.slots[json.activeSlot].stats.dailyAllClears = bad;
      const back = parseSave(JSON.stringify(json));
      const v = getActiveSlot(back).stats.dailyAllClears;
      expect(v === undefined || (typeof v === 'number' && Number.isFinite(v) && v >= 0)).toBe(true);
      if (bad === 'abc' || bad === -5) expect(titles(back)).not.toContain('title-daily-clear');
    }
  });
  it('unlocked title survives round trip', () => {
    expect(titles(roundTrip(withStats({ dailyAllClears: 1 })))).toContain('title-daily-clear');
  });
});
