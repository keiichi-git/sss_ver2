import { describe, expect, it } from 'vitest';
import {
  CROWD_CAP,
  INITIAL_CROWD,
  answerGate,
  calcComboBonus,
  calcRank,
  createGame,
  resolveBoss,
} from '../../src/core/game';
import type { GameState } from '../../src/core/types';
import { hardGates, makeGate, normalGates, standardGates } from './helpers';

describe('定数・補助関数', () => {
  it('INITIAL_CROWD=10, CROWD_CAP=300', () => {
    expect(INITIAL_CROWD).toBe(10);
    expect(CROWD_CAP).toBe(300);
  });
  it('calcComboBonus = min(combo, 5)', () => {
    expect(calcComboBonus(1)).toBe(1);
    expect(calcComboBonus(2)).toBe(2);
    expect(calcComboBonus(5)).toBe(5);
    expect(calcComboBonus(6)).toBe(5);
    expect(calcComboBonus(100)).toBe(5);
  });
  it('calcRank の境界 50/25/1', () => {
    expect(calcRank(100)).toBe('S');
    expect(calcRank(50)).toBe('S');
    expect(calcRank(49)).toBe('A');
    expect(calcRank(25)).toBe('A');
    expect(calcRank(24)).toBe('B');
    expect(calcRank(1)).toBe('B');
    expect(calcRank(0)).toBe('C');
  });
});

describe('createGame', () => {
  it('初期状態', () => {
    const qs = standardGates();
    const s = createGame('elem4', qs, 35);
    expect(s.course).toBe('elem4');
    expect(s.questions).toEqual(qs);
    expect(s.crowd).toBe(10);
    expect(s.combo).toBe(0);
    expect(s.maxCombo).toBe(0);
    expect(s.gateIndex).toBe(0);
    expect(s.phase).toBe('running');
    expect(s.records).toEqual([]);
    expect(s.bossHp).toBe(35);
    expect(s.rank).toBeNull();
  });
});

describe('answerGate 通常ゲート', () => {
  it('最初の正解で combo=1, bonus=1 → +6（10→16）', () => {
    const s = createGame('elem4', standardGates(), 35);
    const r = answerGate(s, 'left');
    expect(r.isCorrect).toBe(true);
    expect(r.comboBonus).toBe(1);
    expect(r.delta).toBe(6);
    expect(r.multiplied).toBe(false);
    expect(r.state.crowd).toBe(16);
    expect(r.state.combo).toBe(1);
    expect(r.state.maxCombo).toBe(1);
    expect(r.state.gateIndex).toBe(1);
    expect(r.state.phase).toBe('running');
  });
  it('連続正解でボーナスが増え、上限5で頭打ち', () => {
    let s = createGame('elem4', normalGates(10), 35);
    const bonuses: number[] = [];
    const deltas: number[] = [];
    for (let i = 0; i < 7; i++) {
      const r = answerGate(s, 'left');
      bonuses.push(r.comboBonus);
      deltas.push(r.delta);
      s = r.state;
    }
    expect(bonuses).toEqual([1, 2, 3, 4, 5, 5, 5]);
    expect(deltas).toEqual([6, 7, 8, 9, 10, 10, 10]);
    expect(s.combo).toBe(7);
    expect(s.maxCombo).toBe(7);
    expect(s.crowd).toBe(10 + 6 + 7 + 8 + 9 + 10 + 10 + 10);
  });
  it('不正解で -4、コンボリセット、maxCombo は保持', () => {
    let s = createGame('elem4', normalGates(10), 35);
    s = answerGate(s, 'left').state;
    s = answerGate(s, 'left').state; // combo 2, crowd 10+6+7=23
    const r = answerGate(s, 'right');
    expect(r.isCorrect).toBe(false);
    expect(r.delta).toBe(-4);
    expect(r.multiplied).toBe(false);
    expect(r.state.crowd).toBe(19);
    expect(r.state.combo).toBe(0);
    expect(r.state.maxCombo).toBe(2);
  });
  it('不正解後の次の正解は再び combo=1 → +6', () => {
    let s = createGame('elem4', normalGates(10), 35);
    s = answerGate(s, 'right').state; // 10-4=6
    const r = answerGate(s, 'left');
    expect(r.comboBonus).toBe(1);
    expect(r.delta).toBe(6);
    expect(r.state.crowd).toBe(12);
  });
  it('右が正解のゲートでも判定される', () => {
    const qs = [makeGate(0, 'normal', 'right'), ...normalGates(9)];
    const s = createGame('elem4', qs, 35);
    expect(answerGate(s, 'right').isCorrect).toBe(true);
    expect(answerGate(s, 'left').isCorrect).toBe(false);
  });
  it('records に GateRecord が追加される', () => {
    const qs = standardGates('漢字');
    let s = createGame('elem4', qs, 35);
    s = answerGate(s, 'left').state; // 正解
    s = answerGate(s, 'right').state; // 不正解
    expect(s.records).toHaveLength(2);
    const [a, b] = s.records;
    expect(a).toMatchObject({
      questionId: qs[0].id,
      subject: '漢字',
      topic: qs[0].topic,
      prompt: qs[0].prompt,
      correct: qs[0].correct,
      chosen: qs[0].left,
      isCorrect: true,
      difficulty: 'normal',
    });
    expect(b).toMatchObject({
      questionId: qs[1].id,
      correct: qs[1].correct,
      chosen: qs[1].right,
      isCorrect: false,
    });
  });
});

describe('answerGate ⚡hard ゲート', () => {
  it('正解で人数 ×2、delta=増加分、combo 継続', () => {
    let s = createGame('elem4', standardGates(), 35);
    for (let i = 0; i < 4; i++) s = answerGate(s, 'left').state; // 10+6+7+8+9=40
    expect(s.crowd).toBe(40);
    expect(s.combo).toBe(4);
    const r = answerGate(s, 'left'); // index 4 = hard
    expect(r.isCorrect).toBe(true);
    expect(r.multiplied).toBe(true);
    expect(r.delta).toBe(40);
    expect(r.state.crowd).toBe(80);
    expect(r.state.combo).toBe(5);
    expect(r.state.maxCombo).toBe(5);
  });
  it('×2 は 300 でキャップ', () => {
    let s = createGame('elem4', hardGates(10), 35);
    const crowds: number[] = [];
    for (let i = 0; i < 6; i++) {
      const r = answerGate(s, 'left');
      s = r.state;
      crowds.push(s.crowd);
      if (i === 4) {
        expect(r.multiplied).toBe(true);
        expect(r.delta).toBe(140); // 160 -> 300
      }
    }
    expect(crowds).toEqual([20, 40, 80, 160, 300, 300]);
  });
  it('不正解で -5、コンボリセット', () => {
    const s0 = createGame('elem4', hardGates(3), 35);
    const r = answerGate(s0, 'right');
    expect(r.isCorrect).toBe(false);
    expect(r.multiplied).toBe(false);
    expect(r.delta).toBe(-5);
    expect(r.state.crowd).toBe(5);
    expect(r.state.combo).toBe(0);
  });
  it('hard 正解後も combo が継続し次の通常正解でボーナス増', () => {
    const qs = [makeGate(0, 'normal'), makeGate(1, 'hard'), makeGate(2, 'normal'), ...normalGates(7)];
    let s = createGame('elem4', qs, 35);
    s = answerGate(s, 'left').state; // combo1, 16
    s = answerGate(s, 'left').state; // hard x2 = 32, combo 2
    expect(s.crowd).toBe(32);
    expect(s.combo).toBe(2);
    const r = answerGate(s, 'left'); // combo 3 → +5+3
    expect(r.comboBonus).toBe(3);
    expect(r.delta).toBe(8);
    expect(r.state.crowd).toBe(40);
  });
});

describe('ゲームオーバー・ボス遷移・非破壊', () => {
  it('人数が 0 以下になったら gameover、rank C、crowd は 0 に丸め', () => {
    let s = createGame('elem4', normalGates(10), 35);
    s = answerGate(s, 'right').state; // 6
    s = answerGate(s, 'right').state; // 2
    expect(s.phase).toBe('running');
    const r = answerGate(s, 'right'); // -2 → 0
    expect(r.state.phase).toBe('gameover');
    expect(r.state.rank).toBe('C');
    expect(r.state.crowd).toBe(0);
  });
  it('ちょうど 0 になってもゲームオーバー（hard 不正解 -5）', () => {
    const s0 = createGame('elem4', hardGates(3), 35);
    const s1 = answerGate(s0, 'right').state; // 5
    const r = answerGate(s1, 'right'); // 0
    expect(r.state.phase).toBe('gameover');
    expect(r.state.crowd).toBe(0);
    expect(r.state.rank).toBe('C');
  });
  it('gameover 後の answerGate は state をそのまま返す', () => {
    let s = createGame('elem4', normalGates(10), 35);
    for (let i = 0; i < 3; i++) s = answerGate(s, 'right').state;
    expect(s.phase).toBe('gameover');
    const before = structuredClone(s);
    const r = answerGate(s, 'left');
    expect(r.state).toEqual(before);
    expect(r.isCorrect).toBe(false);
    expect(r.delta).toBe(0);
  });
  it('最後のゲートを越え crowd>0 なら boss へ', () => {
    let s = createGame('elem4', standardGates(), 35);
    for (let i = 0; i < 9; i++) {
      s = answerGate(s, 'left').state;
      expect(s.phase).toBe('running');
    }
    const r = answerGate(s, 'left');
    expect(r.state.phase).toBe('boss');
    expect(r.state.gateIndex).toBe(10);
    expect(r.state.records).toHaveLength(10);
    expect(r.state.rank).toBeNull();
  });
  it('boss 中の answerGate は何もしない', () => {
    let s = createGame('elem4', normalGates(1), 35);
    s = answerGate(s, 'left').state;
    expect(s.phase).toBe('boss');
    const before = structuredClone(s);
    const r = answerGate(s, 'left');
    expect(r.state).toEqual(before);
    expect(r.delta).toBe(0);
    expect(r.isCorrect).toBe(false);
  });
  it('入力 state を破壊しない', () => {
    const s = createGame('elem4', standardGates(), 35);
    const snap = structuredClone(s);
    answerGate(s, 'left');
    answerGate(s, 'right');
    expect(s).toEqual(snap);
  });
});

describe('resolveBoss', () => {
  const boss = (crowd: number, bossHp = 35): GameState => ({
    ...createGame('elem4', normalGates(10), bossHp),
    phase: 'boss',
    crowd,
    gateIndex: 10,
  });

  it('remaining>0 でクリア、crowd=remaining、ランク付与', () => {
    const r = resolveBoss(boss(100));
    expect(r.phase).toBe('cleared');
    expect(r.crowd).toBe(65);
    expect(r.rank).toBe('S');
  });
  it('ランク境界（bossHp=35）', () => {
    expect(resolveBoss(boss(85))).toMatchObject({ phase: 'cleared', crowd: 50, rank: 'S' });
    expect(resolveBoss(boss(84))).toMatchObject({ phase: 'cleared', crowd: 49, rank: 'A' });
    expect(resolveBoss(boss(60))).toMatchObject({ phase: 'cleared', crowd: 25, rank: 'A' });
    expect(resolveBoss(boss(59))).toMatchObject({ phase: 'cleared', crowd: 24, rank: 'B' });
    expect(resolveBoss(boss(36))).toMatchObject({ phase: 'cleared', crowd: 1, rank: 'B' });
  });
  it('jr3 想定の bossHp=40 でも bossHp を使う', () => {
    expect(resolveBoss(boss(41, 40))).toMatchObject({ phase: 'cleared', crowd: 1, rank: 'B' });
    expect(resolveBoss(boss(40, 40))).toMatchObject({ phase: 'gameover', crowd: 0, rank: 'C' });
  });
  it('remaining<=0 は gameover、crowd 0、rank C', () => {
    expect(resolveBoss(boss(35))).toMatchObject({ phase: 'gameover', crowd: 0, rank: 'C' });
    expect(resolveBoss(boss(20))).toMatchObject({ phase: 'gameover', crowd: 0, rank: 'C' });
  });
  it('boss 以外の phase では変化しない', () => {
    const running = createGame('elem4', normalGates(10), 35);
    expect(resolveBoss(running)).toEqual(running);
    const over = { ...running, phase: 'gameover' as const, crowd: 0, rank: 'C' as const };
    expect(resolveBoss(over)).toEqual(over);
  });
  it('非破壊', () => {
    const s = boss(100);
    const snap = structuredClone(s);
    resolveBoss(s);
    expect(s).toEqual(snap);
  });
});
