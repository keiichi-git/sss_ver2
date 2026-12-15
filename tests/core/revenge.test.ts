// ステップ 2.3 リベンジ出題（SPEC「ステップ2.3 追加仕様」）のテスト。実装は見ず仕様のみを根拠とする。
import { describe, expect, it } from 'vitest';
import { CROWD_CAP, answerBossQuestion, answerGate, createGame } from '../../src/core/game';
import { updateRevengePool } from '../../src/core/revenge';
import {
  applyRevengeRecords,
  createSlot,
  emptySave,
  getActiveSlot,
  getRevengePool,
  parseSave,
  setLastSelection,
} from '../../src/core/save';
import {
  MAX_REVENGE_PER_COURSE,
  REVENGE_BONUS,
  REVENGE_MAX_BOSS,
  REVENGE_MAX_ROAD,
  ROAD_GATE_COUNT,
} from '../../src/core/types';
import type { GameState, GateRecord, Question, RevengeEntry } from '../../src/core/types';
import { QUESTION_BANK } from '../../src/data/allBanks';
import { makeGate, makeStage, standardGates } from './helpers';

const kanji = QUESTION_BANK.e4['漢字'];
const sci = QUESTION_BANK.e4['理科'];

const rec = (q: Question, isCorrect: boolean, over: Partial<GateRecord> = {}): GateRecord => ({
  questionId: q.id,
  subject: q.subject,
  topic: q.topic,
  prompt: q.prompt,
  correct: q.correct,
  chosen: isCorrect ? q.correct : q.distractors[0],
  isCorrect,
  difficulty: q.difficulty,
  ...over,
});

const calcRec = (prompt: string, isCorrect: boolean, subject = '算数'): GateRecord => ({
  questionId: `gen-${Math.random()}`,
  subject,
  topic: '足し算',
  prompt,
  correct: '7',
  chosen: isCorrect ? '7' : '8',
  isCorrect,
  difficulty: 'normal',
});

const entryOf = (q: Question, missedAt = 1): RevengeEntry => ({
  id: q.id,
  subject: q.subject,
  topic: q.topic,
  difficulty: q.difficulty,
  missedAt,
});

describe('定数', () => {
  it('SPEC の値', () => {
    expect(MAX_REVENGE_PER_COURSE).toBe(30);
    expect(REVENGE_BONUS).toBe(5);
    expect(REVENGE_MAX_ROAD).toBe(2);
    expect(REVENGE_MAX_BOSS).toBe(1);
  });
});

describe('parseSave マイグレーション（→ v5）', () => {
  const history = {
    elem4: {
      latest: {
        course: 'elem4', genre: 'ミックス', playedAt: 2000, cleared: true, rank: 'A', remaining: 42,
        maxCombo: 5, asked: 10, correct: 8, accuracy: 0.8, subjects: [{ subject: '漢字', asked: 10, correct: 8 }],
      },
      previous: null,
    },
  };
  const v1 = { schemaVersion: 1, lastSelection: { course: 'jr3', genre: '英語' }, history };
  const v2 = {
    schemaVersion: 2,
    lastSelection: { course: 'jr3', genre: '英語', stageId: 'medieval-2' },
    clearedStages: { elem4: ['medieval-1'], jr3: [] },
    history,
  };
  const slotV3 = {
    name: 'ハナ',
    lastSelection: { course: 'elem4', genre: '漢字', stageId: 'medieval-1', focusMode: true },
    clearedStages: { elem4: ['medieval-1'], jr3: ['medieval-1'] },
    history,
  };
  const v3 = { schemaVersion: 3, activeSlot: 1, slots: [null, slotV3, null, null, null] };

  for (const [name, raw] of [['v1', v1], ['v2', v2], ['v3', v3]] as const) {
    it(`${name} → v5：revengePool 空（9 学年キー）・revengeMode true・履歴維持（旧 ID→新 ID）`, () => {
      const s = parseSave(JSON.stringify(raw));
      expect(s.schemaVersion).toBe(5);
      const a = getActiveSlot(s);
      expect(Object.keys(a.revengePool).sort()).toEqual(['e1', 'e2', 'e3', 'e4', 'e5', 'e6', 'j1', 'j2', 'j3']);
      for (const c of Object.keys(a.revengePool)) expect(a.revengePool[c as keyof typeof a.revengePool]).toEqual([]);
      expect(Object.keys(a.history)).toEqual(['e4']);
      expect(a.history.e4?.latest?.course).toBe('e4');
      expect(a.lastSelection?.revengeMode).toBe(true);
      expect(a.history.e4?.latest?.remaining).toBe(42);
      expect(getRevengePool(s, 'e4')).toEqual([]);
    });
  }

  it('v3 の枠名・クリア・lastSelection を維持', () => {
    const s = parseSave(JSON.stringify(v3));
    expect(s.activeSlot).toBe(1);
    const a = getActiveSlot(s);
    expect(a.name).toBe('ハナ');
    expect(a.clearedStages).toMatchObject({ e4: ['medieval-1'], j3: ['medieval-1'], e1: [], e6: [] });
    expect(Object.keys(a.clearedStages)).toHaveLength(9);
    expect(Object.keys(a.clearedStages)).not.toContain('elem4');
    expect(a.lastSelection).toMatchObject({ course: 'e4', genre: '漢字', focusMode: true });
  });

  it('v4 は往復できる（リベンジ記録・OFF 設定込み）', () => {
    let s = emptySave();
    s = setLastSelection(s, 'e4', '漢字', 'medieval-1', true);
    s = applyRevengeRecords(s, 'e4', [rec(kanji[0], false), calcRec('3 + 4 = ?', false)], kanji, 123);
    const out = parseSave(JSON.stringify(s));
    expect(out).toEqual(s);
    expect(getRevengePool(out, 'e4')).toHaveLength(2);
  });

  it('v4 の壊れたリベンジ要素は個別に捨て、全体は落とさない', () => {
    const good = entryOf(kanji[0], 5);
    const s = emptySave();
    const raw = structuredClone(s) as unknown as { slots: { revengePool: unknown }[] };
    raw.slots[0].revengePool = {
      e4: [good, null, 'x', 5, { id: 1 }, { id: 'a' }, { id: 'b', subject: '漢字', topic: 't', difficulty: 'zzz', missedAt: 1 }],
      j3: 'bad',
    };
    let out: ReturnType<typeof parseSave> | undefined;
    expect(() => {
      out = parseSave(JSON.stringify(raw));
    }).not.toThrow();
    expect(out!.schemaVersion).toBe(5);
    const pool = getRevengePool(out!, 'e4');
    expect(pool).toContainEqual(good);
    expect(pool.every((e) => typeof e.id === 'string' && typeof e.missedAt === 'number')).toBe(true);
    expect(pool.length).toBeLessThan(7);
    expect(getRevengePool(out!, 'j3')).toEqual([]);
  });

  it('v4 で revengePool 欠落でも空プールで復元', () => {
    const raw = structuredClone(emptySave()) as unknown as { slots: Record<string, unknown>[] };
    delete raw.slots[0].revengePool;
    const out = parseSave(JSON.stringify(raw));
    expect(getActiveSlot(out).revengePool).toMatchObject({ e4: [], j3: [] });
  });
});

describe('updateRevengePool', () => {
  it('知識系の不正解：追加（snapshot なし・missedAt=now）', () => {
    const q = kanji[0];
    const out = updateRevengePool([], [rec(q, false)], kanji, 1000);
    expect(out).toEqual([
      { id: q.id, subject: q.subject, topic: q.topic, difficulty: q.difficulty, missedAt: 1000 },
    ]);
    expect(out[0].snapshot).toBeUndefined();
  });

  it('計算系の不正解：snapshot 付きで追加（id は calc:<教科>:<空白除去した問題文>・chosen を保持）', () => {
    const out = updateRevengePool([], [calcRec('3 + 4 = ?', false)], kanji, 500);
    expect(out).toHaveLength(1);
    const e = out[0];
    expect(e.id).toBe('calc:算数:3+4=?');
    expect(e.subject).toBe('算数');
    expect(e.missedAt).toBe(500);
    expect(e.snapshot?.prompt).toBe('3 + 4 = ?');
    expect(e.snapshot?.correct).toBe('7');
    expect(e.snapshot?.distractors).toContain('8');
  });

  it('同じ計算式（空白違い）は重複登録しない', () => {
    let p = updateRevengePool([], [calcRec('3 + 4 = ?', false)], kanji, 1);
    p = updateRevengePool(p, [calcRec('3+4=?', false)], kanji, 2);
    expect(p).toHaveLength(1);
    expect(p[0].missedAt).toBe(2);
  });

  it('重複して間違えると missedAt が更新され件数は増えない', () => {
    const q = kanji[1];
    let p = updateRevengePool([], [rec(q, false)], kanji, 100);
    p = updateRevengePool(p, [rec(q, false)], kanji, 900);
    expect(p).toHaveLength(1);
    expect(p[0].missedAt).toBe(900);
  });

  it('1 回正解で卒業（削除）。他は残る', () => {
    const [a, b] = kanji;
    let p = updateRevengePool([], [rec(a, false), rec(b, false)], kanji, 1);
    p = updateRevengePool(p, [rec(a, true)], kanji, 2);
    expect(p.map((e) => e.id)).toEqual([b.id]);
  });

  it('計算系も正解で卒業', () => {
    let p = updateRevengePool([], [calcRec('3 + 4 = ?', false)], kanji, 1);
    p = updateRevengePool(p, [calcRec('3 + 4 = ?', true)], kanji, 2);
    expect(p).toEqual([]);
  });

  it('プールに無い問題の正解は何も起こさない', () => {
    expect(updateRevengePool([], [rec(kanji[0], true)], kanji, 1)).toEqual([]);
  });

  it('上限 30：超過分は missedAt の古い順に押し出す', () => {
    const qs = kanji.slice(0, 20).concat(sci.slice(0, 15)); // 35 問
    let p: RevengeEntry[] = [];
    qs.forEach((q, i) => {
      p = updateRevengePool(p, [rec(q, false)], qs, 1000 + i);
    });
    expect(p).toHaveLength(MAX_REVENGE_PER_COURSE);
    const ids = new Set(p.map((e) => e.id));
    for (const q of qs.slice(0, 5)) expect(ids.has(q.id)).toBe(false);
    for (const q of qs.slice(5)) expect(ids.has(q.id)).toBe(true);
  });

  it('非破壊（入力プールを変更しない）', () => {
    const pool = [entryOf(kanji[0], 1)];
    const snap = structuredClone(pool);
    updateRevengePool(pool, [rec(kanji[0], true), rec(kanji[1], false)], kanji, 9);
    expect(pool).toEqual(snap);
  });
});

describe('applyRevengeRecords / getRevengePool', () => {
  it('アクティブ枠の該当コースだけ更新・非破壊', () => {
    const base = createSlot(emptySave(), 1, 'B');
    const snap = structuredClone(base);
    const s = applyRevengeRecords(base, 'e4', [rec(kanji[0], false)], kanji, 10);
    expect(getRevengePool(s, 'e4').map((e) => e.id)).toEqual([kanji[0].id]);
    expect(getRevengePool(s, 'j3')).toEqual([]);
    expect(s.slots[0]!.revengePool.e4).toEqual([]);
    expect(base).toEqual(snap);
  });
  it('正解で卒業', () => {
    let s = applyRevengeRecords(emptySave(), 'e4', [rec(kanji[0], false)], kanji, 10);
    s = applyRevengeRecords(s, 'e4', [rec(kanji[0], true)], kanji, 11);
    expect(getRevengePool(s, 'e4')).toEqual([]);
  });
  it('コース別に独立', () => {
    let s = applyRevengeRecords(emptySave(), 'e4', [rec(kanji[0], false)], kanji, 10);
    s = applyRevengeRecords(s, 'j3', [calcRec('1+1=?', false, '数学')], [], 11);
    expect(getRevengePool(s, 'e4')).toHaveLength(1);
    expect(getRevengePool(s, 'j3')).toHaveLength(1);
    expect(getActiveSlot(s).revengePool.j3[0].id).toBe('calc:数学:1+1=?');
  });
});

describe('answerGate のリベンジボーナス', () => {
  const stateAt = (revenge: boolean, crowd: number, idx = 0): GameState => {
    const qs = standardGates().map((g, i) => (i === idx ? { ...g, isRevenge: revenge || undefined } : g));
    return { ...createGame('e4', qs, makeStage()), gateIndex: idx, crowd };
  };

  it('正解：revengeCleared=true・bonus=5・通常正解より +5 人', () => {
    const rev = answerGate(stateAt(true, 100), 'left');
    const nor = answerGate(stateAt(false, 100), 'left');
    expect(rev.isCorrect).toBe(true);
    expect(rev.revengeCleared).toBe(true);
    expect(rev.revengeBonus).toBe(REVENGE_BONUS);
    expect(rev.state.crowd).toBe(nor.state.crowd + 5);
  });
  it('通常問題は false / 0', () => {
    const nor = answerGate(stateAt(false, 100), 'left');
    expect(nor.revengeCleared).toBe(false);
    expect(nor.revengeBonus).toBe(0);
  });
  it('不正解は false / 0 で人数も通常の不正解と同じ', () => {
    const rev = answerGate(stateAt(true, 100), 'right');
    const nor = answerGate(stateAt(false, 100), 'right');
    expect(rev.isCorrect).toBe(false);
    expect(rev.revengeCleared).toBe(false);
    expect(rev.revengeBonus).toBe(0);
    expect(rev.state.crowd).toBe(nor.state.crowd);
  });
  it('CROWD_CAP で頭打ち。bonus は実際に増えた人数', () => {
    for (const c of [CROWD_CAP, CROWD_CAP - 1, CROWD_CAP - 20, CROWD_CAP - 40]) {
      const rev = answerGate(stateAt(true, c), 'left');
      const nor = answerGate(stateAt(false, c), 'left');
      expect(rev.state.crowd).toBeLessThanOrEqual(CROWD_CAP);
      expect(rev.revengeBonus).toBe(rev.state.crowd - nor.state.crowd);
      expect(rev.revengeBonus).toBeGreaterThanOrEqual(0);
      expect(rev.revengeBonus).toBeLessThanOrEqual(5);
    }
    expect(answerGate(stateAt(true, CROWD_CAP), 'left').revengeBonus).toBe(0);
  });
  it('⚡ゲート（index 3）でも加算される', () => {
    const rev = answerGate(stateAt(true, 50, 3), 'left');
    const nor = answerGate(stateAt(false, 50, 3), 'left');
    expect(rev.revengeCleared).toBe(true);
    expect(rev.state.crowd).toBe(nor.state.crowd + 5);
  });
  it('正解時の records に isRevenge が残る', () => {
    const rev = answerGate(stateAt(true, 100), 'left');
    expect(rev.state.records[rev.state.records.length - 1]?.isRevenge).toBe(true);
    const nor = answerGate(stateAt(false, 100), 'left');
    expect(nor.state.records[nor.state.records.length - 1]?.isRevenge).toBeFalsy();
  });
});

describe('answerBossQuestion の revengeCleared', () => {
  const bossAt = (revenge: boolean): GameState => {
    const qs = standardGates().map((g, i) => (i === ROAD_GATE_COUNT ? { ...g, isRevenge: revenge || undefined } : g));
    return {
      ...createGame('e4', qs, makeStage(1000)),
      phase: 'bossBattle',
      gateIndex: ROAD_GATE_COUNT,
      crowd: 100,
    };
  };
  it('リベンジ問題に正解 → true、ダメージは通常と同じ', () => {
    const rev = answerBossQuestion(bossAt(true), 'left');
    const nor = answerBossQuestion(bossAt(false), 'left');
    expect(rev.revengeCleared).toBe(true);
    expect(nor.revengeCleared).toBe(false);
    expect(rev.damage).toBe(nor.damage);
    expect(rev.crowdLost).toBe(nor.crowdLost);
  });
  it('不正解・時間切れは false', () => {
    expect(answerBossQuestion(bossAt(true), 'right').revengeCleared).toBe(false);
    expect(answerBossQuestion(bossAt(true), 'timeout').revengeCleared).toBe(false);
  });
});

// 参照: makeGate は他テストと同じ補助（未使用警告回避）
void makeGate;
