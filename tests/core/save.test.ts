import { describe, expect, it } from 'vitest';
import type { CourseId } from '../../src/core/types';
import {
  DEFAULT_PLAYER_NAME,
  MAX_NAME_LENGTH,
  SAVE_SLOT_COUNT,
  createSlot,
  deleteSlot,
  emptySave,
  getActiveSlot,
  getPlayerName,
  getPrevious,
  isStageCleared,
  markStageCleared,
  nextUnclearedStage,
  normalizeName,
  parseSave,
  recordPlay,
  renameSlot,
  setActiveSlot,
  setLastSelection,
  slotCrownCount,
} from '../../src/core/save';
import { ALL_STAGES } from '../../src/data/worlds';
import { makeResult } from './helpers';

const idOf = (x: unknown): string => (typeof x === 'string' ? x : (x as { id: string }).id);
const firstId = ALL_STAGES[0].id;
const lastId = ALL_STAGES[ALL_STAGES.length - 1].id;

const slotOf = (s: ReturnType<typeof emptySave>, i: number) => s.slots[i]!;

/** 9 学年ぶんのキーを持つ clearedStages（指定外は空） */
const cleared = (o: Partial<Record<CourseId, string[]>>): Record<CourseId, string[]> => ({
  e1: [], e2: [], e3: [], e4: [], e5: [], e6: [], j1: [], j2: [], j3: [], ...o,
});

describe('定数・emptySave', () => {
  it('定数', () => {
    expect(SAVE_SLOT_COUNT).toBe(5);
    expect(DEFAULT_PLAYER_NAME).toBe('リーダー');
    expect(MAX_NAME_LENGTH).toBe(6);
  });
  it('v4 の初期構造：枠0のみ', () => {
    const s = emptySave();
    expect(s.schemaVersion).toBe(6);
    expect(s.activeSlot).toBe(0);
    expect(s.slots).toHaveLength(5);
    expect(s.slots[0]?.name).toBe('リーダー');
    expect(s.slots.slice(1)).toEqual([null, null, null, null]);
    expect(s.slots[0]?.lastSelection).toBeNull();
    expect(s.slots[0]?.clearedStages).toEqual(cleared({ e4: [], j3: [] }));
    expect(getPlayerName(s)).toBe('リーダー');
  });
  it('毎回新しいオブジェクト', () => {
    expect(emptySave()).not.toBe(emptySave());
    expect(emptySave().slots).not.toBe(emptySave().slots);
  });
});

describe('normalizeName', () => {
  it('前後空白除去', () => expect(normalizeName('  たろう  ')).toBe('たろう'));
  it('6文字で切る', () => {
    expect(normalizeName('あいうえおかきくけこさし')).toBe('あいうえおか');
    expect(normalizeName('1234567890')).toBe('123456');
  });
  it('コードポイント単位（サロゲートペアを壊さない）', () => {
    const n = normalizeName('😀'.repeat(12));
    expect(Array.from(n)).toHaveLength(6);
    expect(n).toBe('😀'.repeat(6));
  });
  it('空・空白のみ・非文字列はデフォルト', () => {
    expect(normalizeName('')).toBe('リーダー');
    expect(normalizeName('   ')).toBe('リーダー');
    expect(normalizeName(undefined as unknown as string)).toBe('リーダー');
    expect(normalizeName(123 as unknown as string)).toBe('リーダー');
    expect(normalizeName(null as unknown as string)).toBe('リーダー');
  });
});

describe('parseSave（壊れたデータ）', () => {
  const bad: [string, string | null][] = [
    ['null', null],
    ['空文字', ''],
    ['壊れた JSON', '{not json'],
    ['途中で切れた JSON', '{"schemaVersion":3,"slots":'],
    ['JSON だが配列', '[]'],
    ['JSON だが文字列', '"abc"'],
    ['JSON だが数値', '123'],
    ['JSON null', 'null'],
    ['未知の schemaVersion', JSON.stringify({ schemaVersion: 99, lastSelection: null, history: {} })],
    ['schemaVersion なし', JSON.stringify({ lastSelection: null, history: {} })],
  ];
  for (const [name, raw] of bad) {
    it(`${name} でも throw せず emptySave を返す`, () => {
      let out: unknown;
      expect(() => {
        out = parseSave(raw);
      }).not.toThrow();
      expect(out).toEqual(emptySave());
    });
  }
  it('形が不正でも throw せず v3 を返す（v1/v2 とも）', () => {
    for (const v of [1, 2]) {
      for (const body of [
        {},
        { history: 'x', lastSelection: 3 },
        { history: { e4: 5 }, lastSelection: null },
        { history: {}, lastSelection: null, clearedStages: 'x' },
        { history: {}, lastSelection: null, clearedStages: { e4: 'x', j3: [1, 2] } },
      ]) {
        let out: ReturnType<typeof parseSave> | undefined;
        expect(() => {
          out = parseSave(JSON.stringify({ schemaVersion: v, ...body }));
        }).not.toThrow();
        expect(out!.schemaVersion).toBe(6);
        expect(out!.slots).toHaveLength(5);
        const a = getActiveSlot(out!);
        expect(Array.isArray(a.clearedStages.e4)).toBe(true);
        expect(Array.isArray(a.clearedStages.j3)).toBe(true);
      }
    }
  });
});

describe('parseSave（v3）', () => {
  const mk = (over: Record<string, unknown>) => {
    let s = createSlot(emptySave(), 2, 'ハナ');
    s = markStageCleared(s, 'e4', 'medieval-1');
    return { ...structuredClone(s), ...over };
  };
  it('正常データは往復できる', () => {
    let s = emptySave();
    s = setLastSelection(s, 'j3', '英語', 'medieval-2', true);
    s = markStageCleared(s, 'j3', 'medieval-1');
    s = recordPlay(s, makeResult({ course: 'j3', genre: '英語', playedAt: 5 }));
    s = createSlot(s, 3, 'ハナ');
    s = recordPlay(s, makeResult({ playedAt: 9 }));
    expect(parseSave(JSON.stringify(s))).toEqual(s);
  });
  it('範囲外・不正な activeSlot は最初の有効枠へフォールバック', () => {
    for (const a of [-1, 5, 99, 1.5, 'x', null, undefined, NaN]) {
      let out: ReturnType<typeof parseSave> | undefined;
      expect(() => {
        out = parseSave(JSON.stringify(mk({ activeSlot: a })));
      }).not.toThrow();
      expect(out!.activeSlot).toBe(0);
      expect(out!.slots[out!.activeSlot]).not.toBeNull();
    }
  });
  it('null 枠を指す activeSlot は最初の有効枠へ', () => {
    const out = parseSave(JSON.stringify(mk({ activeSlot: 4 })));
    expect(out.slots[out.activeSlot]).not.toBeNull();
    expect(out.activeSlot).toBe(0);
  });
  it('枠0が null で枠2のみ有効なら枠2へ', () => {
    const s = mk({ activeSlot: 0 }) as ReturnType<typeof emptySave>;
    const raw = { ...s, slots: [null, null, s.slots[2], null, null], activeSlot: 0 };
    const out = parseSave(JSON.stringify(raw));
    expect(out.activeSlot).toBe(2);
    expect(getPlayerName(out)).toBe('ハナ');
  });
  it('枠配列が短くても長くても長さ5に正規化される', () => {
    const s = mk({}) as ReturnType<typeof emptySave>;
    const short = parseSave(JSON.stringify({ ...s, slots: [s.slots[0]], activeSlot: 0 }));
    expect(short.slots).toHaveLength(5);
    const long = parseSave(
      JSON.stringify({ ...s, slots: [...s.slots, s.slots[0], s.slots[0]], activeSlot: 0 }),
    );
    expect(long.slots).toHaveLength(5);
  });
  it('全枠 null / slots が配列でない場合は枠0を自動生成', () => {
    for (const slots of [[null, null, null, null, null], [], 'x', null, {}]) {
      let out: ReturnType<typeof parseSave> | undefined;
      expect(() => {
        out = parseSave(JSON.stringify({ schemaVersion: 3, activeSlot: 0, slots }));
      }).not.toThrow();
      expect(out!.slots[0]).not.toBeNull();
      expect(out!.activeSlot).toBe(0);
      expect(getPlayerName(out!)).toBe('リーダー');
    }
  });
  it('枠内が壊れていても例外なし', () => {
    const raw = {
      schemaVersion: 3,
      activeSlot: 0,
      slots: [{ name: 5, lastSelection: 'x', clearedStages: 3, history: 'y' }, 7, 'z', [], null],
    };
    let out: ReturnType<typeof parseSave> | undefined;
    expect(() => {
      out = parseSave(JSON.stringify(raw));
    }).not.toThrow();
    const a = getActiveSlot(out!);
    expect(typeof a.name).toBe('string');
    expect(a.name.length).toBeGreaterThan(0);
    expect(Array.isArray(a.clearedStages.e4)).toBe(true);
  });
});

describe('parseSave（v1/v2 → v3 マイグレーション）', () => {
  const rec = (playedAt: number, remaining: number) => ({
    course: 'e4',
    genre: 'ミックス',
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
  const history = { e4: { latest: rec(2000, 42), previous: rec(1000, 7) } };
  const v1 = JSON.stringify({
    schemaVersion: 1,
    lastSelection: { course: 'j3', genre: '英語' },
    history,
  });
  const v2 = JSON.stringify({
    schemaVersion: 2,
    lastSelection: { course: 'j3', genre: '英語', stageId: 'medieval-2' },
    clearedStages: { e4: ['medieval-1', 'medieval-2'], j3: ['medieval-1'] },
    history,
  });

  it('v1: 枠0へ移行し history を失わない・lastSelection は stage1・focusMode false', () => {
    const s = parseSave(v1);
    expect(s.schemaVersion).toBe(6);
    expect(s.activeSlot).toBe(0);
    expect(s.slots).toHaveLength(5);
    expect(s.slots.slice(1).every((x) => x === null)).toBe(true);
    expect(getPlayerName(s)).toBe('リーダー');
    const a = getActiveSlot(s);
    expect(a.lastSelection).toEqual({
      revengeMode: true,
      course: 'j3',
      genre: '英語',
      stageId: 'medieval-1',
      focusMode: false,
    });
    expect(a.clearedStages).toEqual(cleared({ e4: [], j3: [] }));
    expect(a.history.e4?.latest?.remaining).toBe(42);
    expect(a.history.e4?.previous?.playedAt).toBe(1000);
  });
  it('v2: clearedStages・history・lastSelection を失わない', () => {
    const s = parseSave(v2);
    expect(s.schemaVersion).toBe(6);
    const a = getActiveSlot(s);
    expect(a.clearedStages.e4).toEqual(['medieval-1', 'medieval-2']);
    expect(a.clearedStages.j3).toEqual(['medieval-1']);
    expect(a.lastSelection).toEqual({
      revengeMode: true,
      course: 'j3',
      genre: '英語',
      stageId: 'medieval-2',
      focusMode: false,
    });
    expect(a.history.e4?.latest?.playedAt).toBe(2000);
    expect(a.history.e4?.previous?.playedAt).toBe(1000);
    expect(isStageCleared(s, 'e4', 'medieval-2')).toBe(true);
  });
  it('lastSelection が null でも移行できる', () => {
    for (const v of [1, 2]) {
      const s = parseSave(JSON.stringify({ schemaVersion: v, lastSelection: null, history: {} }));
      expect(s.schemaVersion).toBe(6);
      expect(getActiveSlot(s).lastSelection).toBeNull();
    }
  });
  it('移行後に再保存→再読込しても同じ', () => {
    for (const raw of [v1, v2]) {
      const s = parseSave(raw);
      expect(parseSave(JSON.stringify(s))).toEqual(s);
    }
  });
});

describe('スロット操作', () => {
  it('createSlot：空き枠に作成して即アクティブ。名前は正規化', () => {
    const base = emptySave();
    const snap = structuredClone(base);
    const s = createSlot(base, 2, '  ハナコ  ');
    expect(s.activeSlot).toBe(2);
    expect(slotOf(s, 2).name).toBe('ハナコ');
    expect(slotOf(s, 2).clearedStages).toEqual(cleared({ e4: [], j3: [] }));
    expect(slotOf(s, 2).lastSelection).toBeNull();
    expect(getPlayerName(s)).toBe('ハナコ');
    expect(base).toEqual(snap);
    expect(getPlayerName(createSlot(base, 1))).toBe('リーダー');
    expect(getPlayerName(createSlot(base, 1, ''))).toBe('リーダー');
  });
  it('createSlot：使用中・範囲外は変更なし', () => {
    const base = createSlot(emptySave(), 1, 'B');
    expect(createSlot(base, 1, 'X')).toEqual(base);
    expect(createSlot(base, 0, 'X')).toEqual(base);
    expect(createSlot(base, 5, 'X')).toEqual(base);
    expect(createSlot(base, -1, 'X')).toEqual(base);
  });
  it('setActiveSlot：切替／null枠・範囲外は変更なし／非破壊', () => {
    const base = createSlot(emptySave(), 3, 'C');
    const snap = structuredClone(base);
    const s = setActiveSlot(base, 0);
    expect(s.activeSlot).toBe(0);
    expect(base).toEqual(snap);
    expect(setActiveSlot(base, 1)).toEqual(base);
    expect(setActiveSlot(base, 9)).toEqual(base);
    expect(setActiveSlot(base, -1)).toEqual(base);
  });
  it('renameSlot：名前変更・空はデフォルト・6文字で切る・他枠は不変', () => {
    let s = createSlot(emptySave(), 1, 'B');
    const before0 = structuredClone(slotOf(s, 0));
    s = renameSlot(s, 1, 'あたらしい');
    expect(slotOf(s, 1).name).toBe('あたらしい');
    s = renameSlot(s, 1, '');
    expect(slotOf(s, 1).name).toBe('リーダー');
    s = renameSlot(s, 1, 'あいうえおかきくけこさし');
    expect(slotOf(s, 1).name).toBe('あいうえおか');
    expect(slotOf(s, 0)).toEqual(before0);
  });
  it('renameSlot：null枠・範囲外は変更なし', () => {
    const base = emptySave();
    expect(renameSlot(base, 3, 'X')).toEqual(base);
    expect(renameSlot(base, 7, 'X')).toEqual(base);
  });
  it('deleteSlot：非アクティブ枠を消してもアクティブは維持', () => {
    const s0 = createSlot(emptySave(), 2, 'B');
    const s = deleteSlot(setActiveSlot(s0, 0), 2);
    expect(s.slots[2]).toBeNull();
    expect(s.activeSlot).toBe(0);
  });
  it('deleteSlot：アクティブ枠を消すと別の有効枠へ', () => {
    const s0 = createSlot(emptySave(), 2, 'B');
    const s = deleteSlot(s0, 2);
    expect(s.slots[2]).toBeNull();
    expect(s.activeSlot).toBe(0);
    expect(slotOf(s, s.activeSlot)).toBeTruthy();
  });
  it('deleteSlot：全部消えたら枠0を初期再生成', () => {
    let s = markStageCleared(emptySave(), 'e4', 'medieval-1');
    s = renameSlot(s, 0, 'ゆうた');
    const out = deleteSlot(s, 0);
    expect(out.activeSlot).toBe(0);
    expect(out.slots).toHaveLength(5);
    expect(getPlayerName(out)).toBe('リーダー');
    expect(out.slots[0]?.clearedStages).toEqual(cleared({ e4: [], j3: [] }));
    expect(out.slots.slice(1).every((x) => x === null)).toBe(true);
  });
  it('deleteSlot：null枠・範囲外は変更なし／非破壊', () => {
    const base = emptySave();
    const snap = structuredClone(base);
    expect(deleteSlot(base, 3)).toEqual(base);
    expect(deleteSlot(base, 8)).toEqual(base);
    deleteSlot(base, 0);
    expect(base).toEqual(snap);
  });
  it('slotCrownCount：学年をまたいでも同一ステージは重複せずユニーク数を返す', () => {
    let s = emptySave();
    expect(slotCrownCount(slotOf(s, 0))).toBe(0);
    s = markStageCleared(s, 'e4', 'medieval-1');
    s = markStageCleared(s, 'e4', 'medieval-2');
    s = markStageCleared(s, 'j3', 'medieval-1'); // 別学年で同一ステージをクリアしても増えない
    expect(slotCrownCount(slotOf(s, 0))).toBe(2);
    s = markStageCleared(s, 'j3', 'medieval-3');
    expect(slotCrownCount(slotOf(s, 0))).toBe(3);
  });
});

describe('枠ごとの独立性', () => {
  const two = () => createSlot(emptySave(), 1, 'B'); // active=1, slot0 = リーダー

  it('markStageCleared はアクティブ枠のみ', () => {
    const s = markStageCleared(two(), 'e4', 'medieval-1');
    expect(isStageCleared(s, 'e4', 'medieval-1')).toBe(true);
    expect(slotOf(s, 1).clearedStages.e4).toEqual(['medieval-1']);
    expect(slotOf(s, 0).clearedStages.e4).toEqual([]);
    expect(isStageCleared(setActiveSlot(s, 0), 'e4', 'medieval-1')).toBe(false);
    expect(idOf(nextUnclearedStage(setActiveSlot(s, 0), 'e4'))).toBe(firstId);
    expect(idOf(nextUnclearedStage(s, 'e4'))).toBe('medieval-2');
  });
  it('recordPlay / getPrevious はアクティブ枠のみ', () => {
    const r = makeResult({ playedAt: 1 });
    const s = recordPlay(two(), r);
    expect(getPrevious(s, 'e4')).toEqual(r);
    expect(getPrevious(setActiveSlot(s, 0), 'e4')).toBeNull();
    expect(slotOf(s, 0).history.e4?.latest ?? null).toBeNull();
  });
  it('setLastSelection はアクティブ枠のみ', () => {
    const s = setLastSelection(two(), 'j3', 'ネットミーム', 'medieval-3', true);
    expect(slotOf(s, 1).lastSelection).toEqual({
      revengeMode: true,
      course: 'j3',
      genre: 'ネットミーム',
      stageId: 'medieval-3',
      focusMode: true,
    });
    expect(slotOf(s, 0).lastSelection).toBeNull();
  });
  it('プレイ中の枠切替後も元の枠のデータが残る', () => {
    let s = markStageCleared(emptySave(), 'e4', 'medieval-1');
    s = createSlot(s, 1, 'B');
    s = markStageCleared(s, 'j3', 'medieval-1');
    s = setActiveSlot(s, 0);
    expect(slotOf(s, 0).clearedStages).toEqual(cleared({ e4: ['medieval-1'], j3: [] }));
    expect(slotOf(s, 1).clearedStages).toEqual(cleared({ e4: [], j3: ['medieval-1'] }));
  });
});

describe('recordPlay / getPrevious', () => {
  it('初回は latest に入り previous は null', () => {
    const r1 = makeResult({ playedAt: 1 });
    const a = getActiveSlot(recordPlay(emptySave(), r1));
    expect(a.history.e4?.latest).toEqual(r1);
    expect(a.history.e4?.previous ?? null).toBeNull();
  });
  it('2回目で latest→previous に繰り下がる', () => {
    const r1 = makeResult({ playedAt: 1 });
    const r2 = makeResult({ playedAt: 2, remaining: 99 });
    const a = getActiveSlot(recordPlay(recordPlay(emptySave(), r1), r2));
    expect(a.history.e4?.latest).toEqual(r2);
    expect(a.history.e4?.previous).toEqual(r1);
  });
  it('3回目で最古は捨てられる', () => {
    const [r1, r2, r3] = [1, 2, 3].map((n) => makeResult({ playedAt: n }));
    const a = getActiveSlot([r1, r2, r3].reduce((acc, r) => recordPlay(acc, r), emptySave()));
    expect(a.history.e4?.latest).toEqual(r3);
    expect(a.history.e4?.previous).toEqual(r2);
  });
  it('コースごとに独立', () => {
    const e = makeResult({ course: 'e4', playedAt: 1 });
    const j = makeResult({ course: 'j3', playedAt: 2 });
    const a = getActiveSlot(recordPlay(recordPlay(emptySave(), e), j));
    expect(a.history.e4?.latest).toEqual(e);
    expect(a.history.j3?.latest).toEqual(j);
    expect(a.history.e4?.previous ?? null).toBeNull();
  });
  it('他のフィールドを保持し、非破壊', () => {
    const base = markStageCleared(emptySave(), 'e4', 'medieval-1');
    const snap = structuredClone(base);
    const s = recordPlay(base, makeResult({ playedAt: 2 }));
    expect(getActiveSlot(s).clearedStages.e4).toEqual(['medieval-1']);
    expect(base).toEqual(snap);
  });
  it('getPrevious は直前に保存された latest を返す（なければ null）', () => {
    const r1 = makeResult({ playedAt: 1 });
    expect(getPrevious(emptySave(), 'e4')).toBeNull();
    const s = recordPlay(emptySave(), r1);
    expect(getPrevious(s, 'e4')).toEqual(r1);
    expect(getPrevious(s, 'j3')).toBeNull();
    const r2 = makeResult({ playedAt: 2 });
    expect(getPrevious(recordPlay(s, r2), 'e4')).toEqual(r2);
  });
});

describe('setLastSelection', () => {
  it('選択を保存し、非破壊。focusMode 省略は false', () => {
    const base = emptySave();
    const snap = structuredClone(base);
    const s = setLastSelection(base, 'j3', 'ミックス', 'medieval-3');
    expect(getActiveSlot(s).lastSelection).toEqual({
      revengeMode: true,
      course: 'j3',
      genre: 'ミックス',
      stageId: 'medieval-3',
      focusMode: false,
    });
    expect(base).toEqual(snap);
  });
  it('focusMode=true を保存できる', () => {
    const s = setLastSelection(emptySave(), 'e4', '漢字', 'medieval-1', true);
    expect(getActiveSlot(s).lastSelection?.focusMode).toBe(true);
  });
  it('履歴・クリア済みは保持される', () => {
    const r = makeResult({ playedAt: 1 });
    let s = markStageCleared(recordPlay(emptySave(), r), 'e4', 'medieval-1');
    s = setLastSelection(s, 'e4', '漢字', 'medieval-2');
    expect(getActiveSlot(s).history.e4?.latest).toEqual(r);
    expect(getActiveSlot(s).clearedStages.e4).toEqual(['medieval-1']);
  });
});

describe('markStageCleared / isStageCleared', () => {
  it('記録され、重複しない', () => {
    let s = markStageCleared(emptySave(), 'e4', 'medieval-1');
    s = markStageCleared(s, 'e4', 'medieval-1');
    expect(getActiveSlot(s).clearedStages.e4).toEqual(['medieval-1']);
    s = markStageCleared(s, 'e4', 'medieval-2');
    expect(getActiveSlot(s).clearedStages.e4).toEqual(['medieval-1', 'medieval-2']);
  });
  it('コース別に管理', () => {
    const s = markStageCleared(emptySave(), 'e4', 'medieval-1');
    expect(isStageCleared(s, 'e4', 'medieval-1')).toBe(true);
    expect(isStageCleared(s, 'j3', 'medieval-1')).toBe(false);
    expect(isStageCleared(s, 'e4', 'medieval-2')).toBe(false);
  });
  it('非破壊', () => {
    const base = emptySave();
    const snap = structuredClone(base);
    markStageCleared(base, 'e4', 'medieval-1');
    expect(base).toEqual(snap);
  });
});

describe('nextUnclearedStage', () => {
  it('何もクリアしていなければ最初のステージ', () => {
    expect(idOf(nextUnclearedStage(emptySave(), 'e4'))).toBe(firstId);
    expect(firstId).toBe('medieval-1');
  });
  it('クリア済みの次のステージ', () => {
    let s = markStageCleared(emptySave(), 'e4', 'medieval-1');
    expect(idOf(nextUnclearedStage(s, 'e4'))).toBe('medieval-2');
    s = markStageCleared(s, 'e4', 'medieval-2');
    expect(idOf(nextUnclearedStage(s, 'e4'))).toBe('medieval-3');
  });
  it('コース別', () => {
    const s = markStageCleared(emptySave(), 'e4', 'medieval-1');
    expect(idOf(nextUnclearedStage(s, 'j3'))).toBe('medieval-1');
  });
  it('全クリアなら最終ステージ', () => {
    let s = emptySave();
    for (const st of ALL_STAGES) s = markStageCleared(s, 'j3', st.id);
    expect(idOf(nextUnclearedStage(s, 'j3'))).toBe(lastId);
    expect(lastId).toBe('space-5');
  });
});

describe('既存の長い名前（旧10字）', () => {
  it('読み込み時は切らずそのまま残る', () => {
    const s = emptySave();
    const raw = JSON.parse(JSON.stringify(s)) as { slots: Array<{ name: string } | null> };
    raw.slots[0]!.name = 'あいうえおかきくけこ';
    const loaded = parseSave(JSON.stringify(raw));
    expect(getPlayerName(loaded)).toBe('あいうえおかきくけこ');
  });
});
