import { describe, expect, it } from 'vitest';
import {
  CROWD_CAP,
  INITIAL_CROWD,
  answerBossQuestion,
  answerGate,
  calcRank,
  createGame,
  gateRewardLabel,
  wisdomLevelFor,
  wisdomMultiplier,
} from '../../src/core/game';
import { BOSS_QUESTION_COUNT, GATE_COUNT, HARD_GATE_INDEXES, ROAD_GATE_COUNT } from '../../src/core/types';
import type { GameState } from '../../src/core/types';
import { makeGate, makeStage, normalGates, standardGates } from './helpers';

/** 道中を全問正解で進める（standardGates は左が正解） */
function playRoad(state: GameState, picks: ('right' | 'left')[]): GameState {
  let s = state;
  for (const p of picks) s = answerGate(s, p).state;
  return s;
}

/** ボス戦直前の状態を直接組み立てる */
function bossState(over: Partial<GameState> = {}, prideHp = 200): GameState {
  return {
    ...createGame('elem4', standardGates(), makeStage(prideHp)),
    phase: 'bossBattle',
    gateIndex: ROAD_GATE_COUNT,
    crowd: 100,
    ...over,
  };
}

describe('定数', () => {
  it('SPEC §8 の定数', () => {
    expect(INITIAL_CROWD).toBe(10);
    expect(CROWD_CAP).toBe(500);
    expect(ROAD_GATE_COUNT).toBe(7);
    expect(BOSS_QUESTION_COUNT).toBe(3);
    expect(GATE_COUNT).toBe(10);
    expect([...HARD_GATE_INDEXES]).toEqual([3, 6, 9]);
  });
});

describe('calcRank の境界 150/70/1', () => {
  it('境界値', () => {
    expect(calcRank(500)).toBe('S');
    expect(calcRank(150)).toBe('S');
    expect(calcRank(149)).toBe('A');
    expect(calcRank(70)).toBe('A');
    expect(calcRank(69)).toBe('B');
    expect(calcRank(1)).toBe('B');
    expect(calcRank(0)).toBe('C');
    expect(calcRank(-3)).toBe('C');
  });
});

describe('知恵レベル', () => {
  it('wisdomLevelFor の境界 0〜6', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 10].map(wisdomLevelFor)).toEqual([1, 1, 2, 2, 3, 3, 4, 4, 4]);
  });
  it('wisdomMultiplier', () => {
    expect(wisdomMultiplier(1)).toBeCloseTo(1.0, 10);
    expect(wisdomMultiplier(2)).toBeCloseTo(1.15, 10);
    expect(wisdomMultiplier(3)).toBeCloseTo(1.3, 10);
    expect(wisdomMultiplier(4)).toBeCloseTo(1.5, 10);
  });
});

describe('createGame(course, questions, stage)', () => {
  it('初期状態', () => {
    const qs = standardGates();
    const stage = makeStage(180);
    const s = createGame('jr3', qs, stage);
    expect(s.course).toBe('jr3');
    expect(s.stageId).toBe(stage.id);
    expect(s.questions).toEqual(qs);
    expect(s.crowd).toBe(10);
    expect(s.combo).toBe(0);
    expect(s.maxCombo).toBe(0);
    expect(s.correctCount).toBe(0);
    expect(s.wisdomLevel).toBe(1);
    expect(s.gateIndex).toBe(0);
    expect(s.phase).toBe('running');
    expect(s.records).toEqual([]);
    expect(s.bossHp).toBe(180);
    expect(s.bossMaxHp).toBe(180);
    expect(s.rank).toBeNull();
  });
  it('bossHp はコース別の prideHp', () => {
    const stage = makeStage(100);
    stage.boss.prideHp = { elem4: 120, jr3: 150 };
    expect(createGame('elem4', standardGates(), stage).bossHp).toBe(120);
    expect(createGame('jr3', standardGates(), stage).bossHp).toBe(150);
  });
});

describe('answerGate 通常ゲート', () => {
  it('最初の正解は +15+1*2=+17（10→27）', () => {
    const s = createGame('elem4', standardGates(), makeStage());
    const r = answerGate(s, 'left');
    expect(r.isCorrect).toBe(true);
    expect(r.delta).toBe(17);
    expect(r.multiplied).toBe(false);
    expect(r.state.crowd).toBe(27);
    expect(r.state.combo).toBe(1);
    expect(r.state.maxCombo).toBe(1);
    expect(r.state.gateIndex).toBe(1);
    expect(r.state.correctCount).toBe(1);
    expect(r.state.phase).toBe('running');
  });
  it('連続正解で +17,19,21,23,25 と増え、+25 で頭打ち', () => {
    let s = createGame('elem4', normalGates(10), makeStage());
    const deltas: number[] = [];
    for (let i = 0; i < 7; i++) {
      const r = answerGate(s, 'left');
      deltas.push(r.delta);
      s = r.state;
    }
    expect(deltas).toEqual([17, 19, 21, 23, 25, 25, 25]);
    expect(s.crowd).toBe(10 + deltas.reduce((a, b) => a + b, 0));
    expect(s.combo).toBe(7);
  });
  it('不正解は -8 で combo リセット（maxCombo は保持）', () => {
    let s = createGame('elem4', normalGates(10), makeStage());
    s = answerGate(s, 'left').state;
    s = answerGate(s, 'left').state; // 10+17+19=46
    const r = answerGate(s, 'right');
    expect(r.isCorrect).toBe(false);
    expect(r.delta).toBe(-8);
    expect(r.state.crowd).toBe(38);
    expect(r.state.combo).toBe(0);
    expect(r.state.maxCombo).toBe(2);
    expect(r.state.correctCount).toBe(2);
  });
  it('通常ゲートでも人数は上限 500', () => {
    const s = { ...createGame('elem4', normalGates(10), makeStage()), crowd: 495 };
    expect(answerGate(s, 'left').state.crowd).toBe(500);
  });
  it('records に選択が記録される', () => {
    const s = createGame('elem4', standardGates(), makeStage());
    const r = answerGate(answerGate(s, 'left').state, 'right').state;
    expect(r.records).toHaveLength(2);
    expect(r.records[0]).toMatchObject({ questionId: 't-0', isCorrect: true, chosen: '正0', correct: '正0' });
    expect(r.records[1]).toMatchObject({ questionId: 't-1', isCorrect: false, chosen: '誤1', correct: '正1' });
  });
  it('入力 state を破壊しない', () => {
    const s = createGame('elem4', standardGates(), makeStage());
    const snap = structuredClone(s);
    answerGate(s, 'left');
    expect(s).toEqual(snap);
  });
});

describe('answerGate ⚡ボーナスゲート（道中 hard）', () => {
  // 特定の弱点（×2 / ÷2）。ぜんぶ弱点（×1.5 / ÷1.5）は weakness.test.ts で検証
  const atBonus = (crowd: number, combo = 0): GameState => ({
    ...createGame('elem4', standardGates(), makeStage(), '算数'),
    gateIndex: 3,
    crowd,
    combo,
  });
  it('正解で ×2、delta は増加分、combo 継続', () => {
    const r = answerGate(atBonus(30, 2), 'left');
    expect(r.isCorrect).toBe(true);
    expect(r.multiplied).toBe(true);
    expect(r.delta).toBe(30);
    expect(r.state.crowd).toBe(60);
    expect(r.state.combo).toBe(3);
    expect(r.state.correctCount).toBe(1);
  });
  it('×2 は上限 500', () => {
    expect(answerGate(atBonus(400), 'left').state.crowd).toBe(500);
    expect(answerGate(atBonus(260), 'left').state.crowd).toBe(500);
    expect(answerGate(atBonus(250), 'left').state.crowd).toBe(500);
    expect(answerGate(atBonus(249), 'left').state.crowd).toBe(498);
  });
  it('不正解は半分（÷2）で combo リセット', () => {
    const r = answerGate(atBonus(30, 4), 'right');
    expect(r.isCorrect).toBe(false);
    expect(r.multiplied).toBe(false);
    expect(r.delta).toBe(-15);
    expect(r.state.crowd).toBe(15);
    expect(r.state.combo).toBe(0);
  });
  it('index 6（道中 7 問目）も ⚡ゲート', () => {
    const s = { ...atBonus(40), gateIndex: 6 };
    const r = answerGate(s, 'left');
    expect(r.multiplied).toBe(true);
    expect(r.state.crowd).toBe(80);
  });
});

describe('道中の終了・ゲームオーバー', () => {
  it('人数が 0 以下でその場 gameover（rank C・crowd 0）', () => {
    const s = { ...createGame('elem4', normalGates(10), makeStage()), crowd: 8 };
    const r = answerGate(s, 'right');
    expect(r.state.phase).toBe('gameover');
    expect(r.state.crowd).toBe(0);
    expect(r.state.rank).toBe('C');
  });
  it('ぴったり 0 でなくマイナスになる場合も crowd は 0', () => {
    const s = { ...createGame('elem4', normalGates(10), makeStage()), crowd: 3 };
    const r = answerGate(s, 'right');
    expect(r.state.phase).toBe('gameover');
    expect(r.state.crowd).toBe(0);
  });
  it('人数 9 で不正解なら 1 人残って継続', () => {
    const s = { ...createGame('elem4', normalGates(10), makeStage()), crowd: 9 };
    const r = answerGate(s, 'right');
    expect(r.state.phase).toBe('running');
    expect(r.state.crowd).toBe(1);
  });
  it('⚡不正解（÷2）で人数 1 なら gameover', () => {
    const s = { ...createGame('elem4', standardGates(), makeStage(), '算数'), gateIndex: 3, crowd: 1 };
    const r = answerGate(s, 'right');
    expect(r.state.phase).toBe('gameover');
    expect(r.state.crowd).toBe(0);
    expect(r.state.rank).toBe('C');
  });
  it('7 問終えて生存なら bossBattle（gateIndex=7、ボスは未決着）', () => {
    const s = playRoad(createGame('elem4', standardGates(), makeStage()), Array(7).fill('left'));
    expect(s.phase).toBe('bossBattle');
    expect(s.gateIndex).toBe(7);
    expect(s.rank).toBeNull();
    expect(s.crowd).toBeGreaterThan(10);
  });
  it('6 問目まではまだ running', () => {
    const s = playRoad(createGame('elem4', standardGates(), makeStage()), Array(6).fill('left'));
    expect(s.phase).toBe('running');
    expect(s.gateIndex).toBe(6);
  });
  it('道中全問正解の人数は 300 台（特定弱点・SPEC 目安）', () => {
    const s = playRoad(createGame('elem4', standardGates(), makeStage(), '算数'), Array(7).fill('left'));
    expect(s.crowd).toBeGreaterThanOrEqual(300);
    expect(s.crowd).toBeLessThan(400);
  });
  it('道中を終えた後は answerGate で状態が変わらない', () => {
    const s = bossState();
    expect(answerGate(s, 'left').state).toEqual(s);
  });
});

describe('知恵レベル（道中）', () => {
  it('2 問正解で Lv2、leveledUp はその回だけ true', () => {
    let s = createGame('elem4', normalGates(10), makeStage());
    const ups: boolean[] = [];
    const lvs: number[] = [];
    for (let i = 0; i < 7; i++) {
      const r = answerGate(s, 'left');
      ups.push(r.leveledUp);
      lvs.push(r.state.wisdomLevel);
      s = r.state;
    }
    expect(lvs).toEqual([1, 2, 2, 3, 3, 4, 4]);
    expect(ups).toEqual([false, true, false, true, false, true, false]);
  });
  it('不正解でレベルは下がらず leveledUp も false', () => {
    let s = createGame('elem4', normalGates(10), makeStage());
    s = answerGate(answerGate(s, 'left').state, 'left').state;
    expect(s.wisdomLevel).toBe(2);
    const r = answerGate(s, 'right');
    expect(r.state.wisdomLevel).toBe(2);
    expect(r.leveledUp).toBe(false);
  });
});

describe('gateRewardLabel', () => {
  it('通常は +15〜、⚡は弱点モード別', () => {
    expect(gateRewardLabel(makeGate(0, 'normal', 'left'), 0)).toBe('+15〜');
    expect(gateRewardLabel(makeGate(3, 'hard', 'left'), 3, '算数')).toBe('⚡弱点 ×2 / ÷2！');
    expect(gateRewardLabel(makeGate(3, 'hard', 'left'))).toBe('⚡弱点 ×1.5 / ÷1.5！');
  });
  it('正解が左右どちらでも同じラベル（正誤に依存しない）', () => {
    for (const d of ['normal', 'hard'] as const) {
      const l = gateRewardLabel(makeGate(3, d, 'left'), 3);
      const r = gateRewardLabel(makeGate(3, d, 'right'), 3);
      expect(l).toBe(r);
    }
  });
  it('ラベルに選択肢テキストを含まない', () => {
    const g = makeGate(3, 'hard', 'right');
    const label = gateRewardLabel(g, 3);
    expect(label).not.toContain(g.correct);
    expect(label).not.toContain(g.left);
    expect(label).not.toContain(g.right);
  });
});

describe('answerBossQuestion 正解', () => {
  it('ダメージ = round(crowd × 倍率(新レベル))、人数は減らない', () => {
    // correctCount 0→1 : Lv1 ×1.0
    const s = bossState({ crowd: 100, correctCount: 0, wisdomLevel: 1 });
    const r = answerBossQuestion(s, 'left');
    expect(r.isCorrect).toBe(true);
    expect(r.damage).toBe(100);
    expect(r.crowdLost).toBe(0);
    expect(r.state.crowd).toBe(100);
    expect(r.state.bossHp).toBe(100);
    expect(r.state.gateIndex).toBe(8);
    expect(r.state.combo).toBe(1);
    expect(r.state.correctCount).toBe(1);
    expect(r.outcome).toBeNull();
    expect(r.state.phase).toBe('bossBattle');
  });
  it('レベルアップ後の倍率で計算される（1→2: ×1.15, 3→4: ×1.5 等）', () => {
    const lv2 = answerBossQuestion(bossState({ correctCount: 1, wisdomLevel: 1 }, 1000), 'left');
    expect(lv2.leveledUp).toBe(true);
    expect(lv2.state.wisdomLevel).toBe(2);
    expect(lv2.damage).toBe(115);
    const lv3 = answerBossQuestion(bossState({ correctCount: 3, wisdomLevel: 2 }, 1000), 'left');
    expect(lv3.state.wisdomLevel).toBe(3);
    expect(lv3.damage).toBe(130);
    const lv4 = answerBossQuestion(bossState({ correctCount: 5, wisdomLevel: 3 }, 1000), 'left');
    expect(lv4.state.wisdomLevel).toBe(4);
    expect(lv4.damage).toBe(150);
  });
  it('レベルが上がらない回は leveledUp=false', () => {
    const r = answerBossQuestion(bossState({ correctCount: 2, wisdomLevel: 2 }, 1000), 'left');
    expect(r.leveledUp).toBe(false);
    expect(r.damage).toBe(115);
  });
  it('bossHp が 0 以下になったら即 cleared / win、rank は calcRank(crowd)', () => {
    const r = answerBossQuestion(bossState({ crowd: 200, correctCount: 5, wisdomLevel: 3 }, 100), 'left');
    expect(r.outcome).toBe('win');
    expect(r.state.phase).toBe('cleared');
    expect(r.state.bossHp).toBe(0);
    expect(r.state.rank).toBe(calcRank(200));
    expect(r.state.crowd).toBe(200);
  });
  it('1 問目で撃破できたら 2・3 問目を待たず勝利（gateIndex=8）', () => {
    const r = answerBossQuestion(bossState({ crowd: 100 }, 100), 'left');
    expect(r.outcome).toBe('win');
    expect(r.state.gateIndex).toBe(8);
  });
  it('rank: 人数 70 で A、20 で B', () => {
    expect(answerBossQuestion(bossState({ crowd: 70 }, 10), 'left').state.rank).toBe('A');
    expect(answerBossQuestion(bossState({ crowd: 20 }, 10), 'left').state.rank).toBe('B');
    expect(answerBossQuestion(bossState({ crowd: 150 }, 10), 'left').state.rank).toBe('S');
  });
  it('records に追記される', () => {
    const r = answerBossQuestion(bossState({}, 1000), 'left');
    expect(r.state.records).toHaveLength(1);
    expect(r.state.records[0]).toMatchObject({ questionId: 't-7', isCorrect: true });
  });
});

describe('answerBossQuestion 不正解', () => {
  it('吹き飛び = max(5, floor(25%))', () => {
    const r = answerBossQuestion(bossState({ crowd: 100, combo: 3 }), 'right');
    expect(r.isCorrect).toBe(false);
    expect(r.damage).toBe(0);
    expect(r.crowdLost).toBe(25);
    expect(r.state.crowd).toBe(75);
    expect(r.state.combo).toBe(0);
    expect(r.state.bossHp).toBe(200);
    expect(r.state.phase).toBe('bossBattle');
    expect(r.outcome).toBeNull();
    expect(r.state.gateIndex).toBe(8);
  });
  it('最低 5 人', () => {
    expect(answerBossQuestion(bossState({ crowd: 20 }), 'right').crowdLost).toBe(5);
    expect(answerBossQuestion(bossState({ crowd: 21 }), 'right').crowdLost).toBe(5);
    expect(answerBossQuestion(bossState({ crowd: 24 }), 'right').crowdLost).toBe(6);
  });
  it('人数が 5 以下なら全滅 gameover / lose（rank C・crowd 0・crowdLost は crowd 以内）', () => {
    for (const crowd of [5, 3, 1]) {
      const r = answerBossQuestion(bossState({ crowd }), 'right');
      expect(r.state.phase).toBe('gameover');
      expect(r.outcome).toBe('lose');
      expect(r.state.crowd).toBe(0);
      expect(r.state.rank).toBe('C');
      expect(r.crowdLost).toBeLessThanOrEqual(crowd);
    }
  });
  it('知恵レベルは下がらない', () => {
    const r = answerBossQuestion(bossState({ correctCount: 4, wisdomLevel: 3 }), 'right');
    expect(r.state.wisdomLevel).toBe(3);
    expect(r.leveledUp).toBe(false);
    expect(r.state.correctCount).toBe(4);
  });
});

describe('answerBossQuestion 3 問で決着しない場合', () => {
  it('3 問終えて bossHp>0 なら gameover / lose（crowd は生存人数のまま、rank C）', () => {
    let s = bossState({ crowd: 100 }, 10000);
    s = answerBossQuestion(s, 'left').state;
    s = answerBossQuestion(s, 'left').state;
    expect(s.phase).toBe('bossBattle');
    const r = answerBossQuestion(s, 'left');
    expect(r.state.phase).toBe('gameover');
    expect(r.outcome).toBe('lose');
    expect(r.state.crowd).toBe(100);
    expect(r.state.rank).toBe('C');
    expect(r.state.bossHp).toBeGreaterThan(0);
    expect(r.state.gateIndex).toBe(10);
  });
  it('最終問が不正解でも gameover / lose', () => {
    const s = bossState({ gateIndex: 9, crowd: 100 }, 10000);
    const r = answerBossQuestion(s, 'right');
    expect(r.state.phase).toBe('gameover');
    expect(r.outcome).toBe('lose');
    expect(r.state.rank).toBe('C');
  });
  it('3 問目（最終）で撃破できれば win', () => {
    const s = bossState({ gateIndex: 9, crowd: 100, bossHp: 50, correctCount: 5, wisdomLevel: 3 }, 200);
    const r = answerBossQuestion(s, 'left');
    expect(r.outcome).toBe('win');
    expect(r.state.phase).toBe('cleared');
  });
});

describe('answerBossQuestion は bossBattle 以外では不変', () => {
  it.each(['running', 'cleared', 'gameover'] as const)('%s', (phase) => {
    const s: GameState = { ...bossState(), phase };
    const snap = structuredClone(s);
    const r = answerBossQuestion(s, 'left');
    expect(r.state).toEqual(snap);
    expect(r.outcome).toBeNull();
    expect(r.damage).toBe(0);
    expect(r.crowdLost).toBe(0);
    expect(s).toEqual(snap);
  });
});

describe('通しプレイ', () => {
  it('全問正解で撃破・rank S', () => {
    let s = playRoad(createGame('elem4', standardGates(), makeStage(200)), Array(7).fill('left'));
    const r = answerBossQuestion(s, 'left');
    s = r.state;
    expect(r.outcome).toBe('win');
    expect(s.phase).toBe('cleared');
    expect(s.rank).toBe('S');
  });
  it('入力 state を破壊しない', () => {
    const s = bossState();
    const snap = structuredClone(s);
    answerBossQuestion(s, 'left');
    answerBossQuestion(s, 'right');
    expect(s).toEqual(snap);
  });
});
