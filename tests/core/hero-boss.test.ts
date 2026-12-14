import { describe, expect, it } from 'vitest';
import {
  BOSS_TIME_LIMIT,
  CROWD_CAP,
  answerBossQuestion,
  answerGate,
  bossSpeedMultiplier,
  createGame,
} from '../../src/core/game';
import { wrapChoice } from '../../src/core/textWrap';
import { ROAD_GATE_COUNT } from '../../src/core/types';
import type { GameState } from '../../src/core/types';
import { makeStage, standardGates } from './helpers';

const bossState = (over: Partial<GameState> = {}, prideHp = 1000): GameState => ({
  ...createGame('elem4', standardGates(), makeStage(prideHp)),
  phase: 'bossBattle',
  gateIndex: ROAD_GATE_COUNT,
  crowd: 100,
  ...over,
});
const roadState = (crowd: number, gateIndex = 0): GameState => ({
  ...createGame('elem4', standardGates(), makeStage(), '算数'),
  crowd,
  gateIndex,
});

describe('bossSpeedMultiplier', () => {
  it('0.80〜1.20 の線形・0.05 刻み', () => {
    expect(BOSS_TIME_LIMIT).toBe(5);
    expect(bossSpeedMultiplier(5)).toBe(1.2);
    expect(bossSpeedMultiplier(4.7)).toBe(1.2);
    expect(bossSpeedMultiplier(2.5)).toBe(1);
    expect(bossSpeedMultiplier(0)).toBe(0.8);
  });
  it('範囲外はクランプ', () => {
    expect(bossSpeedMultiplier(99)).toBe(1.2);
    expect(bossSpeedMultiplier(-3)).toBe(0.8);
  });
  it('0.05 刻み', () => {
    for (let t = 0; t <= 5; t += 0.13) {
      const m = bossSpeedMultiplier(t);
      expect(Math.abs(m * 20 - Math.round(m * 20))).toBeLessThan(1e-9);
    }
  });
});

describe('ボス戦 スピード倍率ダメージ', () => {
  it('速答 ×1.2（所要 1.5 秒以内は会心で ×1.25）：人数×倍率', () => {
    const r = answerBossQuestion(bossState(), 'left', 5);
    expect(r.speedMult).toBe(1.2);
    expect(r.critical).toBe(true);
    expect(r.rawDamage).toBe(150);
    expect(r.damage).toBe(150);
  });
  it('遅答 ×0.8', () => {
    const r = answerBossQuestion(bossState(), 'left', 0);
    expect(r.speedMult).toBe(0.8);
    expect(r.damage).toBe(80);
  });
  it('時間未指定は ×1', () => {
    expect(answerBossQuestion(bossState(), 'left').damage).toBe(100);
  });
  it('1 撃上限は倍率後にも適用', () => {
    const r = answerBossQuestion(bossState({ crowd: 100 }, 100), 'left', 5);
    expect(r.critical).toBe(true);
    expect(r.rawDamage).toBe(150);
    expect(r.damage).toBe(60); // 会心の上限 60%
    expect(r.capped).toBe(true);
  });
});

describe('ボス戦 時間切れ', () => {
  it('不正解扱いで反撃・コンボリセット', () => {
    const r = answerBossQuestion(bossState({ crowd: 100, combo: 3 }), 'timeout');
    expect(r.timedOut).toBe(true);
    expect(r.isCorrect).toBe(false);
    expect(r.damage).toBe(0);
    expect(r.crowdLost).toBe(30);
    expect(r.state.combo).toBe(0);
    expect(r.state.gateIndex).toBe(ROAD_GATE_COUNT + 1);
    expect(r.state.records[0].isCorrect).toBe(false);
  });
  it('人数が尽きると敗北', () => {
    const r = answerBossQuestion(bossState({ crowd: 5 }), 'timeout');
    expect(r.outcome).toBe('lose');
  });
});

describe('道中ダッシュ', () => {
  it('通常正解 +5 ボーナス', () => {
    const base = answerGate(roadState(30), 'left');
    const r = answerGate(roadState(30), 'left', { dashed: true });
    expect(r.dashed).toBe(true);
    expect(r.dashBonus).toBe(5);
    expect(r.state.crowd).toBe(base.state.crowd + 5);
    expect(r.delta).toBe(base.delta + 5);
  });
  it('通常不正解は -12', () => {
    const r = answerGate(roadState(30), 'right', { dashed: true });
    expect(r.state.crowd).toBe(18);
    expect(r.delta).toBe(-12);
    expect(r.dashBonus).toBeLessThan(0);
  });
  it('⚡正解は倍率後に +10、不正解は倍率のまま', () => {
    const ok = answerGate(roadState(30, 3), 'left', { dashed: true });
    expect(ok.state.crowd).toBe(70);
    expect(ok.dashBonus).toBe(10);
    const ng = answerGate(roadState(30, 3), 'right', { dashed: true });
    expect(ng.state.crowd).toBe(15);
    expect(ng.dashBonus).toBe(0);
  });
  it('上限 500・ダッシュ無しは dashBonus 0', () => {
    expect(answerGate(roadState(499), 'left', { dashed: true }).state.crowd).toBe(CROWD_CAP);
    expect(answerGate(roadState(30), 'left').dashBonus).toBe(0);
    expect(answerGate(roadState(30), 'left').dashed).toBe(false);
  });
  it('早とちりで 0 以下なら全滅', () => {
    expect(answerGate(roadState(12), 'right', { dashed: true }).state.phase).toBe('gameover');
  });
});

describe('wrapChoice', () => {
  it('4 文字以下は 1 行', () => {
    expect(wrapChoice('ひまわり')).toEqual(['ひまわり']);
    expect(wrapChoice('x²+1')).toEqual(['x²+1']);
  });
  it('5 文字以上は 2 行、結合すると元に戻る', () => {
    for (const t of ['じゅうぶんです', '明治維新の始まり', 'abcdefgh', '徳川家康の江戸幕府']) {
      const w = wrapChoice(t);
      expect(w).toHaveLength(2);
      expect(w.join('')).toBe(t);
    }
  });
  it('助詞・記号の後ろで切る', () => {
    expect(wrapChoice('明治維新の始まり')).toEqual(['明治維新の', '始まり']);
    expect(wrapChoice('りんご、みかん')).toEqual(['りんご、', 'みかん']);
  });
  it('区切りが無ければ中央', () => {
    expect(wrapChoice('ABCDEF')).toEqual(['ABC', 'DEF']);
  });
});
