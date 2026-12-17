// ステップ 3.0：累計戦績・ボス図鑑の更新（SPEC のみを根拠）
import { describe, expect, it } from 'vitest';
import { applyPlayToStats, betterRank, emptyStats } from '../../src/core/stats';
import type { PlayResult, Rank } from '../../src/core/types';

const play = (o: Partial<PlayResult> = {}): PlayResult => ({
  course: 'e4',
  genre: 'ミックス',
  stageId: 'medieval-1',
  wisdomLevel: 3,
  playedAt: 1000,
  cleared: true,
  rank: 'B',
  remaining: 30,
  maxCombo: 4,
  asked: 10,
  correct: 7,
  accuracy: 0.7,
  subjects: [
    { subject: '漢字', asked: 6, correct: 5 },
    { subject: '算数', asked: 4, correct: 2 },
  ],
  ...o,
});
const BOSS = 'elite-student';

describe('emptyStats', () => {
  it('すべて 0 / 空', () => {
    const s = emptyStats();
    expect(s.plays).toBe(0);
    expect(s.wins).toBe(0);
    expect(s.totalAsked).toBe(0);
    expect(s.maxCrowd).toBe(0);
    expect(s.endlessBestStreak).toBe(0);
    expect(s.subjectStats).toEqual({});
  });
});

describe('betterRank（S > A > B > C）', () => {
  it('順序', () => {
    expect(betterRank('S', 'A')).toBe('S');
    expect(betterRank('A', 'S')).toBe('S');
    expect(betterRank('B', 'A')).toBe('A');
    expect(betterRank('C', 'B')).toBe('B');
    expect(betterRank('C', 'C')).toBe('C');
  });
  it('null は何でも負ける', () => {
    expect(betterRank(null, 'C')).toBe('C');
    expect(betterRank('C', null)).toBe('C');
    expect(betterRank(null, null)).toBeNull();
  });
});

describe('applyPlayToStats 累計加算', () => {
  it('1 プレイ目', () => {
    const { stats } = applyPlayToStats(emptyStats(), {}, play(), { bossId: BOSS });
    expect(stats.plays).toBe(1);
    expect(stats.wins).toBe(1);
    expect(stats.totalAsked).toBe(10);
    expect(stats.totalCorrect).toBe(7);
    expect(stats.maxCrowd).toBe(30);
    expect(stats.maxCombo).toBe(4);
    expect(stats.subjectStats['漢字']).toEqual({ asked: 6, correct: 5 });
    expect(stats.subjectStats['算数']).toEqual({ asked: 4, correct: 2 });
  });
  it('複数プレイで加算・教科別も累計', () => {
    let st = emptyStats();
    let dex = {};
    for (let i = 0; i < 3; i++) {
      const r = applyPlayToStats(st, dex, play(), { bossId: BOSS });
      st = r.stats;
      dex = r.bossDex;
    }
    expect(st.plays).toBe(3);
    expect(st.wins).toBe(3);
    expect(st.totalAsked).toBe(30);
    expect(st.totalCorrect).toBe(21);
    expect(st.subjectStats['漢字']).toEqual({ asked: 18, correct: 15 });
  });
  it('敗北は wins に加算されない（plays は増える）', () => {
    const { stats } = applyPlayToStats(emptyStats(), {}, play({ cleared: false }), { bossId: BOSS });
    expect(stats.plays).toBe(1);
    expect(stats.wins).toBe(0);
  });
  it('カウンター・リベンジ成功数を加算', () => {
    const { stats } = applyPlayToStats(emptyStats(), {}, play(), {
      counters: { feverCount: 2, weaknessWins: 3, criticalWins: 1 },
      revengeWins: 4,
      bossId: BOSS,
    });
    expect(stats.feverCount).toBe(2);
    expect(stats.weaknessWins).toBe(3);
    expect(stats.criticalWins).toBe(1);
    expect(stats.revengeWins).toBe(4);
    const again = applyPlayToStats(stats, {}, play(), { counters: { feverCount: 1, weaknessWins: 0, criticalWins: 0 }, revengeWins: 1 });
    expect(again.stats.feverCount).toBe(3);
    expect(again.stats.revengeWins).toBe(5);
    expect(again.stats.weaknessWins).toBe(3);
  });
  it('extras 省略でも動く', () => {
    const { stats } = applyPlayToStats(emptyStats(), {}, play());
    expect(stats.plays).toBe(1);
  });
});

describe('maxCrowd / maxCombo', () => {
  it('大きい値のみ更新（小さい値では下がらない）', () => {
    const a = applyPlayToStats(emptyStats(), {}, play({ remaining: 50, maxCombo: 9 }), { bossId: BOSS });
    const b = applyPlayToStats(a.stats, a.bossDex, play({ remaining: 10, maxCombo: 2 }), { bossId: BOSS });
    expect(b.stats.maxCrowd).toBe(50);
    expect(b.stats.maxCombo).toBe(9);
    const c = applyPlayToStats(b.stats, b.bossDex, play({ remaining: 80, maxCombo: 12 }), { bossId: BOSS });
    expect(c.stats.maxCrowd).toBe(80);
    expect(c.stats.maxCombo).toBe(12);
  });
});

describe('bossDex', () => {
  it('撃破で defeats・bestRank・bestRemaining が入る', () => {
    const { bossDex } = applyPlayToStats(emptyStats(), {}, play({ rank: 'B', remaining: 30 }), { bossId: BOSS });
    expect(bossDex[BOSS].defeats).toBe(1);
    expect(bossDex[BOSS].bestRank).toBe('B');
    expect(bossDex[BOSS].bestRemaining).toBe(30);
  });
  it('最高ランクは S > A > B > C で更新され、下がらない', () => {
    let st = emptyStats();
    let dex = {};
    const seq: Rank[] = ['C', 'B', 'A', 'S', 'C'];
    const expected: Rank[] = ['C', 'B', 'A', 'S', 'S'];
    seq.forEach((rank, i) => {
      const r = applyPlayToStats(st, dex, play({ rank }), { bossId: BOSS });
      st = r.stats;
      dex = r.bossDex;
      expect((dex as any)[BOSS].bestRank).toBe(expected[i]);
      expect((dex as any)[BOSS].defeats).toBe(i + 1);
    });
  });
  it('bestRemaining は最大値を保持', () => {
    const a = applyPlayToStats(emptyStats(), {}, play({ remaining: 40 }), { bossId: BOSS });
    const b = applyPlayToStats(a.stats, a.bossDex, play({ remaining: 15 }), { bossId: BOSS });
    expect(b.bossDex[BOSS].bestRemaining).toBe(40);
    const c = applyPlayToStats(b.stats, b.bossDex, play({ remaining: 60 }), { bossId: BOSS });
    expect(c.bossDex[BOSS].bestRemaining).toBe(60);
  });
  it('移行由来（bestRank null）から最初のランクが入る', () => {
    const dex = { [BOSS]: { defeats: 1, bestRank: null, bestRemaining: 0 } };
    const r = applyPlayToStats(emptyStats(), dex, play({ rank: 'C', remaining: 5 }), { bossId: BOSS });
    expect(r.bossDex[BOSS].defeats).toBe(2);
    expect(r.bossDex[BOSS].bestRank).toBe('C');
    expect(r.bossDex[BOSS].bestRemaining).toBe(5);
  });
  it('敗北では defeats が増えない', () => {
    const dex = { [BOSS]: { defeats: 2, bestRank: 'A' as Rank, bestRemaining: 20 } };
    const r = applyPlayToStats(emptyStats(), dex, play({ cleared: false, rank: 'C', remaining: 0 }), { bossId: BOSS });
    expect(r.bossDex[BOSS].defeats).toBe(2);
    expect(r.bossDex[BOSS].bestRank).toBe('A');
    const fresh = applyPlayToStats(emptyStats(), {}, play({ cleared: false }), { bossId: BOSS });
    expect(fresh.bossDex[BOSS]?.defeats ?? 0).toBe(0);
  });
  it('別ボスは独立', () => {
    const a = applyPlayToStats(emptyStats(), {}, play(), { bossId: 'elite-student' });
    const b = applyPlayToStats(a.stats, a.bossDex, play({ rank: 'S' }), { bossId: 'king' });
    expect(b.bossDex['elite-student'].defeats).toBe(1);
    expect(b.bossDex['king'].defeats).toBe(1);
    expect(b.bossDex['king'].bestRank).toBe('S');
  });
});

describe('イミュータブル', () => {
  it('入力の stats / bossDex を破壊しない', () => {
    const st = emptyStats();
    const dex = { [BOSS]: { defeats: 1, bestRank: 'B' as Rank, bestRemaining: 10 } };
    const stSnap = JSON.stringify(st);
    const dexSnap = JSON.stringify(dex);
    const r = applyPlayToStats(st, dex, play({ rank: 'S', remaining: 99 }), {
      counters: { feverCount: 1, weaknessWins: 1, criticalWins: 1 },
      bossId: BOSS,
    });
    expect(JSON.stringify(st)).toBe(stSnap);
    expect(JSON.stringify(dex)).toBe(dexSnap);
    expect(r.stats).not.toBe(st);
    expect(r.bossDex).not.toBe(dex);
  });
});
