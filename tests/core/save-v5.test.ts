// ステップ 2.4a：セーブ v5 とマイグレーション（SPEC のみを根拠）
import { describe, expect, it } from 'vitest';
import {
  createSlot,
  emptySave,
  getActiveSlot,
  getPlayerName,
  getPrevious,
  getRevengePool,
  isStageCleared,
  parseSave,
  setLastSelection,
} from '../../src/core/save';
import type { CourseId } from '../../src/core/types';

const ALL: CourseId[] = ['e1', 'e2', 'e3', 'e4', 'e5', 'e6', 'j1', 'j2', 'j3'];

const rec = (course: string, playedAt: number, remaining: number) => ({
  course,
  genre: 'ミックス',
  stageId: 'medieval-1',
  wisdomLevel: 3,
  playedAt,
  cleared: true,
  rank: 'A',
  remaining,
  maxCombo: 5,
  asked: 10,
  correct: 8,
  accuracy: 0.8,
  subjects: [{ subject: '漢字', asked: 10, correct: 8 }],
});
const rv = (id: string, subject: string, missedAt: number, snapshot?: unknown) => ({
  id,
  subject,
  topic: 'テスト',
  difficulty: 'normal',
  missedAt,
  ...(snapshot ? { snapshot } : {}),
});

/** v4 の実データ風 JSON（旧 ID 'elem4' / 'jr3'） */
const v4 = {
  schemaVersion: 4,
  activeSlot: 1,
  slots: [
    null,
    {
      name: 'たろう',
      lastSelection: { course: 'jr3', genre: '英語', stageId: 'medieval-2', focusMode: true, revengeMode: false },
      clearedStages: { elem4: ['medieval-1', 'medieval-2'], jr3: ['medieval-1'] },
      history: {
        elem4: { latest: rec('elem4', 2000, 42), previous: rec('elem4', 1000, 7) },
        jr3: { latest: rec('jr3', 3000, 18), previous: null },
      },
      revengePool: {
        elem4: [
          rv('e4-kanji-001', '漢字', 111),
          rv('gen-elem4-77', '算数', 222, { prompt: '12 × 13 = ？', correct: '156', distractors: ['146', '166', '126'] }),
        ],
        jr3: [rv('j3-eng-001', '英語', 333)],
      },
    },
    { name: 'はなこ', lastSelection: null, clearedStages: { elem4: [], jr3: ['medieval-3'] }, history: {}, revengePool: { elem4: [], jr3: [] } },
    null,
    null,
  ],
};

describe('parseSave v4 → v5（elem4→e4, jr3→j3）', () => {
  const s = parseSave(JSON.stringify(v4));
  const a = getActiveSlot(s);
  it('schemaVersion 5・activeSlot・名前・枠構成を維持', () => {
    expect(s.schemaVersion).toBe(5);
    expect(s.activeSlot).toBe(1);
    expect(s.slots).toHaveLength(5);
    expect(s.slots[0]).toBeNull();
    expect(getPlayerName(s)).toBe('たろう');
    expect(s.slots[2]?.name).toBe('はなこ');
  });
  it('lastSelection.course が j3 になり、他項目は維持。新項目は既定', () => {
    expect(a.lastSelection).toMatchObject({
      course: 'j3',
      genre: '英語',
      stageId: 'medieval-2',
      focusMode: true,
      revengeMode: false,
    });
    expect(a.lastSelection?.examMode ?? 'none').toBe('none');
    expect(a.lastSelection?.examTier ?? 'std').toBe('std');
    expect(a.lastSelection?.stretchMode ?? false).toBe(false);
  });
  it('clearedStages が引き継がれ、9 学年ぶんのキーを持つ', () => {
    expect(a.clearedStages.e4).toEqual(['medieval-1', 'medieval-2']);
    expect(a.clearedStages.j3).toEqual(['medieval-1']);
    for (const c of ALL) expect(Array.isArray(a.clearedStages[c])).toBe(true);
    for (const c of ALL.filter((x) => x !== 'e4' && x !== 'j3')) expect(a.clearedStages[c]).toEqual([]);
    expect(Object.keys(a.clearedStages)).not.toContain('elem4');
    expect(Object.keys(a.clearedStages)).not.toContain('jr3');
    expect(isStageCleared(s, 'e4', 'medieval-2')).toBe(true);
    expect(isStageCleared(s, 'j3', 'medieval-1')).toBe(true);
    expect(s.slots[2]?.clearedStages.j3).toEqual(['medieval-3']);
  });
  it('history のキーと PlayResult.course が置換される', () => {
    expect(a.history.e4?.latest?.course).toBe('e4');
    expect(a.history.e4?.latest?.remaining).toBe(42);
    expect(a.history.e4?.latest?.playedAt).toBe(2000);
    expect(a.history.e4?.previous?.course).toBe('e4');
    expect(a.history.e4?.previous?.playedAt).toBe(1000);
    expect(a.history.j3?.latest?.course).toBe('j3');
    expect(a.history.j3?.latest?.remaining).toBe(18);
    expect(a.history.j3?.previous).toBeNull();
    expect(Object.keys(a.history)).not.toContain('elem4');
    expect(Object.keys(a.history)).not.toContain('jr3');
    // getPrevious は「記録前の latest」を返す仕様（旧 previous ではない）
    expect(getPrevious(s, 'e4')?.playedAt).toBe(2000);
  });
  it('revengePool が 100% 引き継がれ、9 学年ぶんのキーを持つ', () => {
    expect(a.revengePool.e4.map((e) => e.id)).toEqual(['e4-kanji-001', 'gen-elem4-77']);
    expect(a.revengePool.e4[1].snapshot).toEqual({ prompt: '12 × 13 = ？', correct: '156', distractors: ['146', '166', '126'] });
    expect(a.revengePool.e4[0].missedAt).toBe(111);
    expect(a.revengePool.j3.map((e) => e.id)).toEqual(['j3-eng-001']);
    expect(getRevengePool(s, 'j3')).toHaveLength(1);
    for (const c of ALL) expect(Array.isArray(a.revengePool[c])).toBe(true);
    expect(a.revengePool.e1).toEqual([]);
  });
});

describe('parseSave v1/v2/v3 → v5', () => {
  const history = { e4: { latest: rec('e4', 2000, 42), previous: rec('e4', 1000, 7) } };
  const v1 = { schemaVersion: 1, lastSelection: { course: 'j3', genre: '英語' }, history };
  const v2 = {
    schemaVersion: 2,
    lastSelection: { course: 'e4', genre: '漢字', stageId: 'medieval-2' },
    clearedStages: { e4: ['medieval-1', 'medieval-2'], j3: ['medieval-1'] },
    history,
  };
  const v3 = {
    schemaVersion: 3,
    activeSlot: 0,
    slots: [
      {
        name: 'ハナ',
        lastSelection: { course: 'j3', genre: '数学', stageId: 'medieval-1', focusMode: false },
        clearedStages: { e4: ['medieval-1'], j3: [] },
        history,
      },
      null, null, null, null,
    ],
  };

  it('v1', () => {
    const s = parseSave(JSON.stringify(v1));
    expect(s.schemaVersion).toBe(5);
    const a = getActiveSlot(s);
    expect(a.lastSelection).toMatchObject({ course: 'j3', genre: '英語' });
    expect(a.history.e4?.latest?.remaining).toBe(42);
    expect(a.history.e4?.latest?.course).toBe('e4');
    expect(a.history.e4?.previous?.playedAt).toBe(1000);
    expect(getPlayerName(s)).toBe('リーダー');
  });
  it('v2', () => {
    const s = parseSave(JSON.stringify(v2));
    expect(s.schemaVersion).toBe(5);
    const a = getActiveSlot(s);
    expect(a.lastSelection).toMatchObject({ course: 'e4', genre: '漢字', stageId: 'medieval-2' });
    expect(a.clearedStages.e4).toEqual(['medieval-1', 'medieval-2']);
    expect(a.clearedStages.j3).toEqual(['medieval-1']);
    expect(a.history.e4?.previous?.course).toBe('e4');
  });
  it('v3', () => {
    const s = parseSave(JSON.stringify(v3));
    expect(s.schemaVersion).toBe(5);
    expect(getPlayerName(s)).toBe('ハナ');
    const a = getActiveSlot(s);
    expect(a.lastSelection).toMatchObject({ course: 'j3', genre: '数学' });
    expect(a.clearedStages.e4).toEqual(['medieval-1']);
    expect(a.history.e4?.latest?.playedAt).toBe(2000);
    for (const c of ALL) expect(a.revengePool[c]).toEqual([]);
  });
  it('v5 の往復（再保存→再読込）で同一', () => {
    for (const v of [v1, v2, v3, v4]) {
      const s = parseSave(JSON.stringify(v));
      expect(parseSave(JSON.stringify(s))).toEqual(s);
    }
  });
});

describe('parseSave v5 / 新フィールド', () => {
  const mk = (ls: Record<string, unknown>) => ({
    schemaVersion: 5,
    activeSlot: 0,
    slots: [
      {
        name: 'テスト',
        lastSelection: { course: 'e5', genre: '算数', stageId: 'medieval-1', focusMode: false, revengeMode: true, ...ls },
        clearedStages: {},
        history: {},
        revengePool: {},
      },
      null, null, null, null,
    ],
  });
  const ls = (o: Record<string, unknown>) => getActiveSlot(parseSave(JSON.stringify(mk(o)))).lastSelection!;

  it('正しい値は維持される', () => {
    const l = ls({ examMode: 'junior', examTier: 'top', stretchMode: true });
    expect(l.course).toBe('e5');
    expect(l.examMode).toBe('junior');
    expect(l.examTier).toBe('top');
    expect(l.stretchMode).toBe(true);
  });
  it('v5 で clearedStages / revengePool が空でも 9 学年ぶんのキーが揃う', () => {
    const a = getActiveSlot(parseSave(JSON.stringify(mk({}))));
    for (const c of ALL) {
      expect(a.clearedStages[c]).toEqual([]);
      expect(a.revengePool[c]).toEqual([]);
    }
  });
  it('未設定は既定（none / std / false）', () => {
    const l = ls({});
    expect(l.examMode ?? 'none').toBe('none');
    expect(l.examTier ?? 'std').toBe('std');
    expect(l.stretchMode ?? false).toBe(false);
  });
  it('不正な examMode / examTier は既定へ', () => {
    for (const bad of ['x', 3, null, {}, 'JUNIOR', '']) {
      const l = ls({ examMode: bad, examTier: bad });
      expect(l.examMode ?? 'none').toBe('none');
      expect(l.examTier ?? 'std').toBe('std');
    }
  });
  it('不正な stretchMode は false 扱い', () => {
    for (const bad of ['yes', 1, null, {}]) expect(ls({ stretchMode: bad }).stretchMode ?? false).toBe(false);
  });
  it('未知のコースキーは無視される（クラッシュしない）', () => {
    const raw = mk({});
    (raw.slots[0] as any).clearedStages = { e4: ['medieval-1'], zzz: ['medieval-9'], e7: ['x'] };
    (raw.slots[0] as any).history = { zzz: { latest: rec('zzz', 1, 1), previous: null } };
    (raw.slots[0] as any).revengePool = { zzz: [rv('a', '漢字', 1)] };
    let s: ReturnType<typeof parseSave> | undefined;
    expect(() => (s = parseSave(JSON.stringify(raw)))).not.toThrow();
    const a = getActiveSlot(s!);
    expect(a.clearedStages.e4).toEqual(['medieval-1']);
    expect(Object.keys(a.clearedStages).sort()).toEqual([...ALL].sort());
    expect(Object.keys(a.history)).not.toContain('zzz');
    expect(Object.keys(a.revengePool)).not.toContain('zzz');
  });
});

describe('parseSave 壊れたデータ', () => {
  const brokenRevenge = JSON.stringify({
    schemaVersion: 4,
    activeSlot: 0,
    slots: [
      {
        name: 'a',
        lastSelection: { course: 'elem4' },
        clearedStages: { elem4: 7, jr3: [1, 2] },
        history: { elem4: 5, jr3: { latest: 'x' } },
        revengePool: { elem4: [null, 3, { id: 1 }, rv('ok-1', '漢字', 1)], jr3: 'x' },
      },
      null, null, null, null,
    ],
  });
  const bad: (string | null)[] = [
    null, '', '{', '[]', '"x"', '123', 'null',
    JSON.stringify({ schemaVersion: 99 }),
    JSON.stringify({ schemaVersion: 5 }),
    JSON.stringify({ schemaVersion: 5, activeSlot: 0, slots: 'x' }),
    JSON.stringify({ schemaVersion: 5, activeSlot: 0, slots: [5, 'a', [], {}, null] }),
    JSON.stringify({ schemaVersion: 4, activeSlot: 0, slots: [{ name: 1, lastSelection: 5, clearedStages: 'x', history: 3, revengePool: [] }, null, null, null, null] }),
    brokenRevenge,
    JSON.stringify({ schemaVersion: 3, slots: [{ lastSelection: { course: 'j3', genre: 1 } }] }),
    JSON.stringify({ schemaVersion: 1, lastSelection: { course: 'e4' }, history: { e4: { latest: 1, previous: 2 } } }),
  ];
  bad.forEach((raw, i) => {
    it(`#${i} でも throw せず v5 の有効なセーブを返す`, () => {
      let s: ReturnType<typeof parseSave> | undefined;
      expect(() => (s = parseSave(raw))).not.toThrow();
      expect(s!.schemaVersion).toBe(5);
      expect(s!.slots).toHaveLength(5);
      const a = getActiveSlot(s!);
      expect(typeof a.name).toBe('string');
      for (const c of ALL) {
        expect(Array.isArray(a.clearedStages[c])).toBe(true);
        expect(Array.isArray(a.revengePool[c])).toBe(true);
      }
    });
  });
  it('壊れたリベンジ要素だけ捨てて残りは維持（旧 ID キーの v4 入力）', () => {
    // clearedStages / history が壊れた枠は丸ごと破棄される仕様のため、リベンジ以外は正常な枠で検証する
    const onlyRevengeBroken = JSON.stringify({
      schemaVersion: 4,
      activeSlot: 0,
      slots: [
        {
          name: 'a',
          lastSelection: { course: 'elem4', genre: '漢字' },
          clearedStages: { elem4: ['medieval-1'], jr3: [] },
          history: {},
          revengePool: { elem4: [null, 3, { id: 1 }, rv('ok-1', '漢字', 1)], jr3: 'x' },
        },
        null, null, null, null,
      ],
    });
    const a = getActiveSlot(parseSave(onlyRevengeBroken));
    expect(a.revengePool.e4.map((e) => e.id)).toEqual(['ok-1']);
    expect(a.revengePool.j3).toEqual([]);
    expect(a.clearedStages.e4).toEqual(['medieval-1']);
    expect(a.lastSelection?.course).toBe('e4');
  });
  it('emptySave は v5 で 9 学年ぶんのキーを持つ', () => {
    const s = emptySave();
    expect(s.schemaVersion).toBe(5);
    const a = getActiveSlot(s);
    expect(Object.keys(a.clearedStages).sort()).toEqual([...ALL].sort());
    expect(Object.keys(a.revengePool).sort()).toEqual([...ALL].sort());
  });
});

describe('setLastSelection（adv 引数）', () => {
  it('adv 省略時は受験なし・背伸びなし（既定）', () => {
    const s = setLastSelection(emptySave(), 'e4', '算数', 'medieval-1', true, true);
    const l = getActiveSlot(s).lastSelection!;
    expect(l).toMatchObject({ course: 'e4', genre: '算数', stageId: 'medieval-1', focusMode: true, revengeMode: true });
    expect(l.examMode ?? 'none').toBe('none');
    expect(l.examTier ?? 'std').toBe('std');
    expect(l.stretchMode ?? false).toBe(false);
  });
  it('adv を保存し、往復しても維持される', () => {
    const s = setLastSelection(emptySave(), 'e6', 'ミックス', 'medieval-2', false, false, {
      examMode: 'junior',
      examTier: 'mid',
      stretchMode: true,
    });
    const l = getActiveSlot(s).lastSelection!;
    expect(l).toMatchObject({ course: 'e6', examMode: 'junior', examTier: 'mid', stretchMode: true, revengeMode: false, focusMode: false });
    expect(getActiveSlot(parseSave(JSON.stringify(s))).lastSelection).toEqual(l);
  });
  it('adv の一部だけ指定しても他は既定', () => {
    const s = setLastSelection(createSlot(emptySave(), 1, 'A'), 'j2', '数学', 'medieval-1', false, true, { stretchMode: true });
    const l = getActiveSlot(setLastSelection(emptySave(), 'j2', '数学', 'medieval-1', false, true, { stretchMode: true })).lastSelection!;
    expect(l.stretchMode).toBe(true);
    expect(l.examMode ?? 'none').toBe('none');
    expect(l.examTier ?? 'std').toBe('std');
    expect(s.schemaVersion).toBe(5);
  });
});
