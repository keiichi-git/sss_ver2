// AudioContext 不在（node）でも sound が例外を投げないこと、テーマの楽譜が仕様どおりであること。
import { describe, expect, it } from 'vitest';
import { sound } from '../../src/audio/sound';
import { getBgmTheme } from '../../src/audio/themes';
import type { BgmTrack, SeName } from '../../src/audio/types';

const ALL_SE: SeName[] = [
  'click', 'bossIntro', 'crowdRally', 'gateCorrect', 'gateWeak', 'gateWrong', 'dash', 'evolve', 'fever',
  'revenge', 'guardWin', 'guardSmash', 'barricadeHit', 'barricadeSmash', 'villager', 'shieldGet', 'shieldGuard',
  'bossHit', 'bossCritical', 'bossStand', 'bossCharge', 'bossCounter',
];

describe('sound（AudioContext 不在でも安全）', () => {
  it('全 SE が例外を投げない', () => {
    for (const n of ALL_SE) expect(() => sound.se(n, 3)).not.toThrow();
    expect(() => sound.se('gateCorrect')).not.toThrow();
  });

  it('BGM・モード・切迫度・ジングル・停止が例外を投げない', () => {
    const tracks: BgmTrack[] = ['title', 'road', 'boss'];
    expect(() => sound.unlock()).not.toThrow();
    for (const t of tracks) {
      expect(() => sound.playBgm(t)).not.toThrow();
      expect(() => sound.playBgm(t, 'unknown-theme')).not.toThrow();
    }
    expect(() => sound.setBgmMode({ fever: true, ultimate: true })).not.toThrow();
    expect(() => sound.setBgmMode({ fever: false })).not.toThrow();
    for (const u of [0, 0.3, 0.7, 1, 2, -1, NaN]) expect(() => sound.setUrgency(u)).not.toThrow();
    expect(() => sound.jingle('win', 'S')).not.toThrow();
    expect(() => sound.jingle('win')).not.toThrow();
    expect(() => sound.jingle('lose', 'C')).not.toThrow();
    expect(() => sound.setSuspended(true)).not.toThrow();
    expect(() => sound.setSuspended(false)).not.toThrow();
    expect(() => sound.stopBgm()).not.toThrow();
  });

  it('設定の更新・購読が動く（localStorage 不在でも落ちない）', () => {
    const seen: boolean[] = [];
    const off = sound.onChange((s) => seen.push(s.muted));
    expect(() => sound.update({ muted: true })).not.toThrow();
    expect(sound.getSettings().muted).toBe(true);
    expect(() => sound.update({ muted: false })).not.toThrow();
    off();
    sound.update({ muted: true });
    expect(seen).toEqual([true, false]);
    sound.update({ muted: false });
  });
});

describe('BGM テーマ', () => {
  it('楽譜の長さが 64 ステップ / 8 小節', () => {
    const th = getBgmTheme('medieval');
    for (const sc of [th.title, th.road, th.boss]) {
      expect(sc.lead).toHaveLength(64);
      expect(sc.bass).toHaveLength(64);
      expect(sc.chords).toHaveLength(8);
      expect(sc.timp).toHaveLength(8);
    }
    expect(th.road.bpm).toBe(136);
    expect(th.road.feverBpm).toBe(150);
    expect(th.road.feverShift).toBe(2);
    expect(th.boss.bpm).toBe(146);
    expect(th.boss.ultimateBpm).toBe(158);
    expect(th.title.bpm).toBe(108);
  });

  it('未知 ID・未指定は medieval にフォールバック', () => {
    expect(getBgmTheme('nope').id).toBe('medieval');
    expect(getBgmTheme(undefined).id).toBe('medieval');
    expect(getBgmTheme('__proto__').id).toBe('medieval');
    expect(getBgmTheme('medieval').id).toBe('medieval');
  });

  it('ジングルが AudioContext 不在でも例外なし', () => {
    const th = getBgmTheme();
    expect(() => th.winJingle(0, 'S')).not.toThrow();
    expect(() => th.loseJingle(0)).not.toThrow();
  });

  it('ancient テーマの楽譜・ジングル・再生が安全', () => {
    const th = getBgmTheme('ancient');
    expect(th.id).toBe('ancient');
    for (const sc of [th.title, th.road, th.boss]) {
      expect(sc.lead).toHaveLength(64);
      expect(sc.bass).toHaveLength(64);
      expect(sc.chords).toHaveLength(8);
      expect(sc.timp).toHaveLength(8);
      expect(sc.bpm).toBeGreaterThan(0);
    }
    expect(th.road.feverBpm).toBeGreaterThan(th.road.bpm);
    expect(th.road.feverShift).toBeDefined();
    expect(th.boss.ultimateBpm).toBeGreaterThan(th.boss.bpm);
    for (const r of ['S', 'A', 'B', 'C'] as const) expect(() => th.winJingle(0, r)).not.toThrow();
    expect(() => th.loseJingle(0)).not.toThrow();
    for (const tr of ['title', 'road', 'boss'] as const) {
      expect(() => sound.playBgm(tr, 'ancient')).not.toThrow();
    }
  });

  it('myth テーマの楽譜・ジングル・再生が安全', () => {
    const th = getBgmTheme('myth');
    expect(th.id).toBe('myth');
    for (const sc of [th.title, th.road, th.boss]) {
      expect(sc.lead).toHaveLength(64);
      expect(sc.bass).toHaveLength(64);
      expect(sc.chords).toHaveLength(8);
      expect(sc.timp).toHaveLength(8);
      expect(sc.bpm).toBeGreaterThan(0);
    }
    expect(th.road.feverBpm).toBeGreaterThan(th.road.bpm);
    expect(th.road.feverShift).toBeDefined();
    expect(th.boss.ultimateBpm).toBeGreaterThan(th.boss.bpm);
    for (const r of ['S', 'A', 'B', 'C'] as const) expect(() => th.winJingle(0, r)).not.toThrow();
    expect(() => th.loseJingle(0)).not.toThrow();
    for (const tr of ['title', 'road', 'boss'] as const) {
      expect(() => sound.playBgm(tr, 'myth')).not.toThrow();
    }
  });

  it('prehistoric テーマの楽譜・ジングル・再生が安全', () => {
    const th = getBgmTheme('prehistoric');
    expect(th.id).toBe('prehistoric');
    for (const sc of [th.title, th.road, th.boss]) {
      expect(sc.lead).toHaveLength(64);
      expect(sc.bass).toHaveLength(64);
      expect(sc.chords).toHaveLength(8);
      expect(sc.timp).toHaveLength(8);
      expect(sc.bpm).toBeGreaterThan(0);
    }
    expect(th.road.feverBpm).toBeGreaterThan(th.road.bpm);
    expect(th.road.feverShift).toBeDefined();
    expect(th.boss.ultimateBpm).toBeGreaterThan(th.boss.bpm);
    for (const r of ['S', 'A', 'B', 'C'] as const) expect(() => th.winJingle(0, r)).not.toThrow();
    expect(() => th.loseJingle(0)).not.toThrow();
    for (const tr of ['title', 'road', 'boss'] as const) {
      expect(() => sound.playBgm(tr, 'prehistoric')).not.toThrow();
    }
  });

  it('underground テーマの楽譜・ジングル・再生が安全', () => {
    const th = getBgmTheme('underground');
    expect(th.id).toBe('underground');
    for (const sc of [th.title, th.road, th.boss]) {
      expect(sc.lead).toHaveLength(64);
      expect(sc.bass).toHaveLength(64);
      expect(sc.chords).toHaveLength(8);
      expect(sc.timp).toHaveLength(8);
      expect(sc.bpm).toBeGreaterThan(0);
    }
    expect(th.road.feverBpm).toBeGreaterThan(th.road.bpm);
    expect(th.road.feverShift).toBeDefined();
    expect(th.boss.ultimateBpm).toBeGreaterThan(th.boss.bpm);
    for (const r of ['S', 'A', 'B', 'C'] as const) expect(() => th.winJingle(0, r)).not.toThrow();
    expect(() => th.loseJingle(0)).not.toThrow();
    for (const tr of ['title', 'road', 'boss'] as const) {
      expect(() => sound.playBgm(tr, 'underground')).not.toThrow();
    }
  });

  it('future テーマの楽譜・ジングル・再生が安全', () => {
    const th = getBgmTheme('future');
    expect(th.id).toBe('future');
    for (const sc of [th.title, th.road, th.boss]) {
      expect(sc.lead).toHaveLength(64);
      expect(sc.bass).toHaveLength(64);
      expect(sc.chords).toHaveLength(8);
      expect(sc.timp).toHaveLength(8);
      expect(sc.bpm).toBeGreaterThan(0);
    }
    expect(th.road.feverBpm).toBeGreaterThan(th.road.bpm);
    expect(th.road.feverShift).toBeDefined();
    expect(th.boss.ultimateBpm).toBeGreaterThan(th.boss.bpm);
    for (const r of ['S', 'A', 'B', 'C'] as const) expect(() => th.winJingle(0, r)).not.toThrow();
    expect(() => th.loseJingle(0)).not.toThrow();
    for (const tr of ['title', 'road', 'boss'] as const) {
      expect(() => sound.playBgm(tr, 'future')).not.toThrow();
    }
  });

  it('space テーマの楽譜・ジングル・再生が安全', () => {
    const th = getBgmTheme('space');
    expect(th.id).toBe('space');
    for (const sc of [th.title, th.road, th.boss]) {
      expect(sc.lead).toHaveLength(64);
      expect(sc.bass).toHaveLength(64);
      expect(sc.chords).toHaveLength(8);
      expect(sc.timp).toHaveLength(8);
      expect(sc.bpm).toBeGreaterThan(0);
    }
    expect(th.road.feverBpm).toBeGreaterThan(th.road.bpm);
    expect(th.road.feverShift).toBeDefined();
    expect(th.boss.ultimateBpm).toBeGreaterThan(th.boss.bpm);
    for (const r of ['S', 'A', 'B', 'C'] as const) expect(() => th.winJingle(0, r)).not.toThrow();
    expect(() => th.loseJingle(0)).not.toThrow();
    for (const tr of ['title', 'road', 'boss'] as const) {
      expect(() => sound.playBgm(tr, 'space')).not.toThrow();
    }
  });

  it('chaos テーマの楽譜・ジングル・再生が安全', () => {
    const th = getBgmTheme('chaos');
    expect(th.id).toBe('chaos');
    for (const sc of [th.title, th.road, th.boss]) {
      expect(sc.lead).toHaveLength(64);
      expect(sc.bass).toHaveLength(64);
      expect(sc.chords).toHaveLength(8);
      expect(sc.timp).toHaveLength(8);
      expect(sc.bpm).toBeGreaterThan(0);
    }
    expect(th.road.feverBpm).toBeGreaterThan(th.road.bpm);
    expect(th.road.feverShift).toBeDefined();
    expect(th.boss.ultimateBpm).toBeGreaterThan(th.boss.bpm);
    for (const r of ['S', 'A', 'B', 'C'] as const) expect(() => th.winJingle(0, r)).not.toThrow();
    expect(() => th.loseJingle(0)).not.toThrow();
    for (const tr of ['title', 'road', 'boss'] as const) {
      expect(() => sound.playBgm(tr, 'chaos')).not.toThrow();
    }
  });
});
