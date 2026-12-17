// ステップ 4.3：今日のミッション（SPEC §2.1 / §2.2 / §3 のみを根拠）
import { describe, expect, it } from 'vitest';
import { applyPlayToDaily, dailyPlanFor, freshDaily, normalizeDaily, todayKey, type PlayFacts } from '../../src/core/dailyMissions';
import { emptySave, getDaily, markDailyBannerSeen, parseSave, setDaily } from '../../src/core/save';

const T1 = ['horn', 'torch', 'magnifier'];
const T2 = ['purify', 'hourglass', 'shield'];
const T3 = ['scroll', 'weakMemo', 'ooparts', 'reviveOrb'];
const ALL = ['reviveOrb', 'ooparts', 'scroll', 'weakMemo'];

const best: PlayFacts = {
  cleared: true, endless: true, rank: 'S', correct: 99, remaining: 99, maxCombo: 30,
  feverCount: 9, weaknessWins: 9, revengeWins: 9, criticalWins: 9,
};
const none: PlayFacts = {
  cleared: false, endless: false, rank: 'C', correct: 0, remaining: 0, maxCombo: 0,
  feverCount: 0, weaknessWins: 0, revengeWins: 0, criticalWins: 0,
};

const dates = Array.from({ length: 60 }, (_, i) => todayKey(new Date(2026, 0, 1 + i)));

/** 全ミッションが 1 プレイで達成できる日（goal が全て 1） */
const oneShotDate = dates.find((d) => dailyPlanFor(d).missions.every((m) => m.def.goal === 1))!;
/** 挑戦枠が複数回を要する日 */
const multiDate = dates.find((d) => dailyPlanFor(d).missions[2].def.goal > 1);

describe('todayKey', () => {
  it('YYYY-MM-DD 形式（ローカル日付・ゼロ埋め）', () => {
    expect(todayKey(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(todayKey(new Date(2026, 11, 17))).toBe('2026-12-17');
  });
});

describe('dailyPlanFor：決定的な 3 枠', () => {
  it('同じ日付なら常に同じ内容', () => {
    for (const d of dates.slice(0, 10)) {
      const a = dailyPlanFor(d);
      const b = dailyPlanFor(d);
      expect(a.missions.map((m) => [m.def.id, m.reward])).toEqual(b.missions.map((m) => [m.def.id, m.reward]));
      expect(a.allClearReward).toBe(b.allClearReward);
      expect(a.date).toBe(d);
    }
  });
  it('3 枠が やさしい／ふつう／ちょうせん の順で、報酬が各枠の候補内', () => {
    for (const d of dates) {
      const p = dailyPlanFor(d);
      expect(p.missions).toHaveLength(3);
      expect(p.missions.map((m) => m.def.tier)).toEqual([1, 2, 3]);
      expect(T1).toContain(p.missions[0].reward);
      expect(T2).toContain(p.missions[1].reward);
      expect(T3).toContain(p.missions[2].reward);
      expect(ALL).toContain(p.allClearReward);
      for (const m of p.missions) expect(m.def.goal).toBeGreaterThanOrEqual(1);
    }
  });
  it('別の日付では内容が変化する', () => {
    const sigs = new Set(dates.map((d) => JSON.stringify([dailyPlanFor(d).missions.map((m) => [m.def.id, m.reward]), dailyPlanFor(d).allClearReward])));
    expect(sigs.size).toBeGreaterThan(5);
  });
});

describe('freshDaily / normalizeDaily', () => {
  it('初期状態', () => {
    const s = freshDaily('2026-03-01');
    expect(s).toEqual({ date: '2026-03-01', seenBanner: false, progress: [0, 0, 0], completed: [false, false, false], allClearClaimed: false });
  });
  it('同日の正常データは保持される', () => {
    const raw = { date: '2026-03-01', seenBanner: true, progress: [1, 0, 0], completed: [true, false, false], allClearClaimed: false };
    expect(normalizeDaily(raw, '2026-03-01')).toEqual(raw);
  });
  it('別の日付なら当日の初期状態にリセット（seenBanner も）', () => {
    const raw = { date: '2026-02-28', seenBanner: true, progress: [1, 1, 1], completed: [true, true, true], allClearClaimed: true };
    expect(normalizeDaily(raw, '2026-03-01')).toEqual(freshDaily('2026-03-01'));
  });
  it.each([undefined, null, 42, 'x', [], {}, { date: 5 }, { date: '2026-03-01', progress: 'a', completed: 3 }, { date: '2026-03-01', progress: [1], completed: [true] }])(
    '破損データ %j でも例外なく妥当な状態を返す',
    (raw) => {
      const s = normalizeDaily(raw, '2026-03-01');
      expect(s.date).toBe('2026-03-01');
      expect(s.progress).toHaveLength(3);
      expect(s.completed).toHaveLength(3);
      expect(typeof s.seenBanner).toBe('boolean');
      expect(typeof s.allClearClaimed).toBe('boolean');
    },
  );
});

describe('applyPlayToDaily', () => {
  it('何も達成しない（最小）プレイでも、達成は報酬と一致する', () => {
    const u = applyPlayToDaily(undefined, oneShotDate, none);
    expect(u.state.date).toBe(oneShotDate);
    expect(u.rewards.length).toBe(u.newlyCompleted.length + (u.allClearNow ? 1 : 0));
    expect(u.allClearNow).toBe(false);
  });
  it('最高成績のプレイで 1 プレイ達成型の全ミッションが達成・報酬は各枠の候補内', () => {
    const plan = dailyPlanFor(oneShotDate);
    const u = applyPlayToDaily(undefined, oneShotDate, best);
    expect(u.newlyCompleted).toEqual([0, 1, 2]);
    expect(u.state.completed).toEqual([true, true, true]);
    expect(u.allClearNow).toBe(true);
    expect(u.state.allClearClaimed).toBe(true);
    expect(u.rewards).toHaveLength(4);
    expect(u.rewards).toEqual([plan.missions[0].reward, plan.missions[1].reward, plan.missions[2].reward, plan.allClearReward]);
    expect(T1).toContain(u.rewards[0]);
    expect(T2).toContain(u.rewards[1]);
    expect(T3).toContain(u.rewards[2]);
    expect(ALL).toContain(u.rewards[3]);
  });
  it('二重付与なし：達成済みの状態に再度プレイを渡しても報酬は出ない', () => {
    const u1 = applyPlayToDaily(undefined, oneShotDate, best);
    const u2 = applyPlayToDaily(u1.state, oneShotDate, best);
    expect(u2.newlyCompleted).toEqual([]);
    expect(u2.rewards).toEqual([]);
    expect(u2.allClearNow).toBe(false);
    expect(u2.state.completed).toEqual([true, true, true]);
    expect(u2.state.allClearClaimed).toBe(true);
    const u3 = applyPlayToDaily(u2.state, oneShotDate, best);
    expect(u3.rewards).toEqual([]);
  });
  it('全クリボーナスは全達成した瞬間の 1 回だけ', () => {
    let state = undefined as ReturnType<typeof freshDaily> | undefined;
    let bonus = 0;
    let total = 0;
    for (let i = 0; i < 6; i++) {
      const u = applyPlayToDaily(state, oneShotDate, best);
      state = u.state;
      if (u.allClearNow) bonus++;
      total += u.rewards.length;
    }
    expect(bonus).toBe(1);
    expect(total).toBe(4);
  });
  it('進捗は同日内で累積し、完了は後戻りしない', () => {
    const date = multiDate ?? oneShotDate;
    const plan = dailyPlanFor(date);
    let state = applyPlayToDaily(undefined, date, none).state;
    const done = [...state.completed];
    for (let i = 0; i < 4; i++) {
      state = applyPlayToDaily(state, date, best).state;
      state.completed.forEach((c, k) => { if (done[k]) expect(c).toBe(true); });
      done.splice(0, 3, ...state.completed);
    }
    expect(state.completed).toEqual([true, true, true]);
    expect(state.allClearClaimed).toBe(true);
    for (let k = 0; k < 3; k++) expect(state.progress[k]).toBeGreaterThanOrEqual(plan.missions[k].def.goal);
  });
  if (multiDate) {
    it('複数回必要な挑戦枠は 1 プレイ目では未達成、規定回数で達成', () => {
      const goal = dailyPlanFor(multiDate).missions[2].def.goal;
      let state = applyPlayToDaily(undefined, multiDate, best).state;
      expect(state.completed[2]).toBe(false);
      expect(state.allClearClaimed).toBe(false);
      let guard = 0;
      while (!state.completed[2] && guard++ < goal + 2) state = applyPlayToDaily(state, multiDate, best).state;
      expect(state.completed[2]).toBe(true);
      expect(state.allClearClaimed).toBe(true);
    });
  }
  it('日付が変わると進捗・seenBanner・全クリ受取がリセットされる', () => {
    const d1 = oneShotDate;
    const d2 = dates.find((d) => d !== d1)!;
    const prev = { ...applyPlayToDaily(undefined, d1, best).state, seenBanner: true };
    const u = applyPlayToDaily(prev, d2, none);
    expect(u.state.date).toBe(d2);
    expect(u.state.seenBanner).toBe(false);
    expect(u.state.allClearClaimed).toBe(false);
    expect(u.state.completed.filter(Boolean).length).toBe(u.newlyCompleted.length);
    // 翌日は再び報酬が得られる
    const u2 = applyPlayToDaily(prev, d2, best);
    expect(u2.rewards.length).toBeGreaterThan(0);
  });
  it('破損した prev でも例外なく動く', () => {
    const bad = { date: 1, progress: null, completed: 'x' } as never;
    expect(() => applyPlayToDaily(bad, oneShotDate, best)).not.toThrow();
  });
  it('同じ入力なら同じ結果（決定的）', () => {
    expect(applyPlayToDaily(undefined, oneShotDate, best)).toEqual(applyPlayToDaily(undefined, oneShotDate, best));
  });
});

describe('セーブ連携（daily の欠落・破損に対する安全性）', () => {
  const slot = (extra: Record<string, unknown> = {}) => ({
    name: 'たろう', lastSelection: null, clearedStages: { e4: [], j3: [] }, history: {}, revengePool: { e4: [], j3: [] }, ...extra,
  });
  const raw = (extra?: Record<string, unknown>) => JSON.stringify({ schemaVersion: 6, activeSlot: 0, slots: [slot(extra), null, null, null, null] });

  it('daily が無くても読み込め、getDaily は当日の初期状態', () => {
    const s = parseSave(raw());
    expect(s.schemaVersion).toBe(6);
    expect(getDaily(s, '2026-03-01')).toEqual(freshDaily('2026-03-01'));
  });
  it.each([null, 5, 'x', [], {}, { date: 3 }, { date: '2026-03-01', progress: 'a' }, { date: '2026-03-01', completed: [1, 2] }])(
    '破損した daily %j でもクラッシュせず安全に読める',
    (d) => {
      const s = parseSave(raw({ daily: d }));
      const g = getDaily(s, '2026-03-01');
      expect(g.date).toBe('2026-03-01');
      expect(g.progress).toHaveLength(3);
      expect(g.completed).toHaveLength(3);
    },
  );
  it('別の日付の daily は当日の初期状態に置き換わる', () => {
    const old = { date: '2026-02-01', seenBanner: true, progress: [1, 1, 1], completed: [true, true, true], allClearClaimed: true };
    const s = parseSave(raw({ daily: old }));
    expect(getDaily(s, '2026-03-01')).toEqual(freshDaily('2026-03-01'));
  });
  it('setDaily → JSON 往復で保持され、markDailyBannerSeen で seenBanner が立つ', () => {
    let s = emptySave();
    expect(getDaily(s, '2026-03-01').seenBanner).toBe(false);
    s = setDaily(s, applyPlayToDaily(undefined, '2026-03-01', best).state);
    s = markDailyBannerSeen(s, '2026-03-01');
    const back = parseSave(JSON.stringify(s));
    const g = getDaily(back, '2026-03-01');
    expect(g.seenBanner).toBe(true);
    expect(g.completed.some(Boolean)).toBe(true);
    // 翌日は未確認に戻る
    expect(getDaily(back, '2026-03-02').seenBanner).toBe(false);
  });
  it('完全に壊れた JSON でもクラッシュしない', () => {
    expect(() => parseSave('not json')).not.toThrow();
    expect(() => parseSave('{"schemaVersion":6,"slots":"x"}')).not.toThrow();
  });
});
