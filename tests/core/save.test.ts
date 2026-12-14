import { describe, expect, it } from 'vitest';
import {
  emptySave,
  getPrevious,
  isStageCleared,
  markStageCleared,
  nextUnclearedStage,
  parseSave,
  recordPlay,
  setLastSelection,
} from '../../src/core/save';
import { ALL_STAGES } from '../../src/data/worlds';
import { makeResult } from './helpers';

/** nextUnclearedStage の戻り値が StageDef でも ID 文字列でも ID を取り出す */
const idOf = (x: unknown): string => (typeof x === 'string' ? x : (x as { id: string }).id);
const firstId = ALL_STAGES[0].id;
const lastId = ALL_STAGES[ALL_STAGES.length - 1].id;

describe('emptySave', () => {
  it('v2 の初期構造', () => {
    const s = emptySave();
    expect(s.schemaVersion).toBe(2);
    expect(s.lastSelection).toBeNull();
    expect(s.clearedStages).toEqual({ elem4: [], jr3: [] });
    expect(s.history.elem4?.latest ?? null).toBeNull();
    expect(s.history.jr3?.latest ?? null).toBeNull();
  });
  it('毎回新しいオブジェクト', () => {
    expect(emptySave()).not.toBe(emptySave());
    expect(emptySave().clearedStages).not.toBe(emptySave().clearedStages);
  });
});

describe('parseSave（壊れたデータ）', () => {
  const bad: [string, string | null][] = [
    ['null', null],
    ['空文字', ''],
    ['壊れた JSON', '{not json'],
    ['途中で切れた JSON', '{"schemaVersion":2,"history":'],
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
  it('形が不正でも throw せず v2 を返す（v1/v2 とも）', () => {
    for (const v of [1, 2]) {
      for (const body of [
        {},
        { history: 'x', lastSelection: 3 },
        { history: { elem4: 5 }, lastSelection: null },
        { history: {}, lastSelection: null, clearedStages: 'x' },
        { history: {}, lastSelection: null, clearedStages: { elem4: 'x', jr3: [1, 2] } },
      ]) {
        const raw = JSON.stringify({ schemaVersion: v, ...body });
        let out: ReturnType<typeof parseSave> | undefined;
        expect(() => {
          out = parseSave(raw);
        }).not.toThrow();
        expect(out!.schemaVersion).toBe(2);
        expect(Array.isArray(out!.clearedStages.elem4)).toBe(true);
        expect(Array.isArray(out!.clearedStages.jr3)).toBe(true);
      }
    }
  });
});

describe('parseSave（v2）', () => {
  it('正常データは往復できる', () => {
    let s = emptySave();
    s = setLastSelection(s, 'jr3', '英語', 'medieval-2');
    s = markStageCleared(s, 'jr3', 'medieval-1');
    s = recordPlay(s, makeResult({ course: 'jr3', genre: '英語', playedAt: 5 }));
    expect(parseSave(JSON.stringify(s))).toEqual(s);
  });
});

describe('parseSave（v1 → v2 マイグレーション）', () => {
  const v1 = JSON.stringify({
    schemaVersion: 1,
    lastSelection: { course: 'jr3', genre: '英語' },
    history: {
      elem4: {
        latest: {
          course: 'elem4',
          genre: 'ミックス',
          playedAt: 2000,
          cleared: true,
          rank: 'A',
          remaining: 42,
          maxCombo: 5,
          asked: 10,
          correct: 8,
          accuracy: 0.8,
          subjects: [{ subject: '漢字', asked: 10, correct: 8 }],
        },
        previous: {
          course: 'elem4',
          genre: 'ミックス',
          playedAt: 1000,
          cleared: false,
          rank: 'C',
          remaining: 0,
          maxCombo: 1,
          asked: 4,
          correct: 1,
          accuracy: 0.25,
          subjects: [{ subject: '漢字', asked: 4, correct: 1 }],
        },
      },
    },
  });

  it('クラッシュせず v2 になり、lastSelection に stageId=medieval-1 が入る', () => {
    const s = parseSave(v1);
    expect(s.schemaVersion).toBe(2);
    expect(s.lastSelection).toEqual({ course: 'jr3', genre: '英語', stageId: 'medieval-1' });
  });
  it('clearedStages は空', () => {
    expect(parseSave(v1).clearedStages).toEqual({ elem4: [], jr3: [] });
  });
  it('history が引き継がれる', () => {
    const s = parseSave(v1);
    expect(s.history.elem4?.latest?.remaining).toBe(42);
    expect(s.history.elem4?.latest?.playedAt).toBe(2000);
    expect(s.history.elem4?.previous?.playedAt).toBe(1000);
    expect(s.history.jr3?.latest ?? null).toBeNull();
  });
  it('lastSelection が null の v1 も移行できる', () => {
    const s = parseSave(JSON.stringify({ schemaVersion: 1, lastSelection: null, history: {} }));
    expect(s.schemaVersion).toBe(2);
    expect(s.lastSelection).toBeNull();
  });
  it('移行後に再保存→再読込しても同じ', () => {
    const s = parseSave(v1);
    expect(parseSave(JSON.stringify(s))).toEqual(s);
  });
});

describe('recordPlay / getPrevious', () => {
  it('初回は latest に入り previous は null', () => {
    const r1 = makeResult({ playedAt: 1 });
    const s = recordPlay(emptySave(), r1);
    expect(s.history.elem4?.latest).toEqual(r1);
    expect(s.history.elem4?.previous ?? null).toBeNull();
  });
  it('2回目で latest→previous に繰り下がる', () => {
    const r1 = makeResult({ playedAt: 1 });
    const r2 = makeResult({ playedAt: 2, remaining: 99 });
    const s = recordPlay(recordPlay(emptySave(), r1), r2);
    expect(s.history.elem4?.latest).toEqual(r2);
    expect(s.history.elem4?.previous).toEqual(r1);
  });
  it('3回目で最古は捨てられる', () => {
    const [r1, r2, r3] = [1, 2, 3].map((n) => makeResult({ playedAt: n }));
    const s = [r1, r2, r3].reduce((acc, r) => recordPlay(acc, r), emptySave());
    expect(s.history.elem4?.latest).toEqual(r3);
    expect(s.history.elem4?.previous).toEqual(r2);
  });
  it('コースごとに独立', () => {
    const e = makeResult({ course: 'elem4', playedAt: 1 });
    const j = makeResult({ course: 'jr3', playedAt: 2 });
    const s = recordPlay(recordPlay(emptySave(), e), j);
    expect(s.history.elem4?.latest).toEqual(e);
    expect(s.history.jr3?.latest).toEqual(j);
    expect(s.history.elem4?.previous ?? null).toBeNull();
  });
  it('他のフィールド（clearedStages 等）を保持し、非破壊', () => {
    const base = markStageCleared(emptySave(), 'elem4', 'medieval-1');
    const snap = structuredClone(base);
    const s = recordPlay(base, makeResult({ playedAt: 2 }));
    expect(s.clearedStages.elem4).toEqual(['medieval-1']);
    expect(base).toEqual(snap);
  });
  it('getPrevious は直前に保存された latest を返す（なければ null）', () => {
    const r1 = makeResult({ playedAt: 1 });
    expect(getPrevious(emptySave(), 'elem4')).toBeNull();
    const s = recordPlay(emptySave(), r1);
    expect(getPrevious(s, 'elem4')).toEqual(r1);
    expect(getPrevious(s, 'jr3')).toBeNull();
    const r2 = makeResult({ playedAt: 2 });
    expect(getPrevious(recordPlay(s, r2), 'elem4')).toEqual(r2);
  });
});

describe('setLastSelection(save, course, genre, stageId)', () => {
  it('選択を保存し、非破壊', () => {
    const base = emptySave();
    const snap = structuredClone(base);
    const s = setLastSelection(base, 'jr3', 'ミックス', 'medieval-3');
    expect(s.lastSelection).toEqual({ course: 'jr3', genre: 'ミックス', stageId: 'medieval-3' });
    expect(base).toEqual(snap);
  });
  it('履歴・クリア済みは保持される', () => {
    const r = makeResult({ playedAt: 1 });
    let s = markStageCleared(recordPlay(emptySave(), r), 'elem4', 'medieval-1');
    s = setLastSelection(s, 'elem4', '漢字', 'medieval-2');
    expect(s.history.elem4?.latest).toEqual(r);
    expect(s.clearedStages.elem4).toEqual(['medieval-1']);
  });
});

describe('markStageCleared / isStageCleared', () => {
  it('記録され、重複しない', () => {
    let s = markStageCleared(emptySave(), 'elem4', 'medieval-1');
    s = markStageCleared(s, 'elem4', 'medieval-1');
    expect(s.clearedStages.elem4).toEqual(['medieval-1']);
    s = markStageCleared(s, 'elem4', 'medieval-2');
    expect(s.clearedStages.elem4).toEqual(['medieval-1', 'medieval-2']);
  });
  it('コース別に管理', () => {
    const s = markStageCleared(emptySave(), 'elem4', 'medieval-1');
    expect(isStageCleared(s, 'elem4', 'medieval-1')).toBe(true);
    expect(isStageCleared(s, 'jr3', 'medieval-1')).toBe(false);
    expect(isStageCleared(s, 'elem4', 'medieval-2')).toBe(false);
    expect(s.clearedStages.jr3).toEqual([]);
  });
  it('非破壊', () => {
    const base = emptySave();
    const snap = structuredClone(base);
    markStageCleared(base, 'elem4', 'medieval-1');
    expect(base).toEqual(snap);
  });
});

describe('nextUnclearedStage', () => {
  it('何もクリアしていなければ最初のステージ', () => {
    expect(idOf(nextUnclearedStage(emptySave(), 'elem4'))).toBe(firstId);
    expect(firstId).toBe('medieval-1');
  });
  it('クリア済みの次のステージ（順番に進む）', () => {
    let s = markStageCleared(emptySave(), 'elem4', 'medieval-1');
    expect(idOf(nextUnclearedStage(s, 'elem4'))).toBe('medieval-2');
    s = markStageCleared(s, 'elem4', 'medieval-2');
    expect(idOf(nextUnclearedStage(s, 'elem4'))).toBe('medieval-3');
  });
  it('コース別', () => {
    const s = markStageCleared(emptySave(), 'elem4', 'medieval-1');
    expect(idOf(nextUnclearedStage(s, 'jr3'))).toBe('medieval-1');
  });
  it('全クリアなら最終ステージ', () => {
    let s = emptySave();
    for (const st of ALL_STAGES) s = markStageCleared(s, 'jr3', st.id);
    expect(idOf(nextUnclearedStage(s, 'jr3'))).toBe(lastId);
    expect(lastId).toBe('medieval-5');
  });
});
