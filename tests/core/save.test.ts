import { describe, expect, it } from 'vitest';
import { emptySave, getPrevious, parseSave, recordPlay, setLastSelection } from '../../src/core/save';
import { makeResult } from './helpers';

describe('emptySave', () => {
  it('初期構造', () => {
    const s = emptySave();
    expect(s.schemaVersion).toBe(1);
    expect(s.lastSelection).toBeNull();
    expect(s.history.elem4?.latest ?? null).toBeNull();
    expect(s.history.jr3?.latest ?? null).toBeNull();
  });
  it('毎回新しいオブジェクト', () => {
    expect(emptySave()).not.toBe(emptySave());
  });
});

describe('parseSave', () => {
  const bad: [string, string | null][] = [
    ['null', null],
    ['空文字', ''],
    ['壊れた JSON', '{not json'],
    ['途中で切れた JSON', '{"schemaVersion":1,"history":'],
    ['JSON だが配列', '[]'],
    ['JSON だが文字列', '"abc"'],
    ['JSON だが数値', '123'],
    ['JSON null', 'null'],
    ['schemaVersion 違い', JSON.stringify({ schemaVersion: 2, lastSelection: null, history: {} })],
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
  it('形が不正でも throw しない', () => {
    for (const raw of [
      JSON.stringify({ schemaVersion: 1 }),
      JSON.stringify({ schemaVersion: 1, history: 'x', lastSelection: 3 }),
      JSON.stringify({ schemaVersion: 1, history: { elem4: 5 }, lastSelection: null }),
    ]) {
      expect(() => parseSave(raw)).not.toThrow();
      expect(parseSave(raw).schemaVersion).toBe(1);
    }
  });
  it('正常データは往復できる', () => {
    let s = emptySave();
    s = setLastSelection(s, 'jr3', '英語');
    s = recordPlay(s, makeResult({ course: 'jr3', genre: '英語', playedAt: 5 }));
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
  it('非破壊', () => {
    const base = recordPlay(emptySave(), makeResult({ playedAt: 1 }));
    const snap = structuredClone(base);
    recordPlay(base, makeResult({ playedAt: 2 }));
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

describe('setLastSelection', () => {
  it('選択を保存し、非破壊', () => {
    const base = emptySave();
    const snap = structuredClone(base);
    const s = setLastSelection(base, 'jr3', 'ミックス');
    expect(s.lastSelection).toEqual({ course: 'jr3', genre: 'ミックス' });
    expect(base).toEqual(snap);
  });
  it('履歴は保持される', () => {
    const r = makeResult({ playedAt: 1 });
    const s = setLastSelection(recordPlay(emptySave(), r), 'elem4', '漢字');
    expect(s.history.elem4?.latest).toEqual(r);
  });
});
