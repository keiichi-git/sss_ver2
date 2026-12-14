import { describe, expect, it } from 'vitest';
import { answerBossQuestion, answerGate, createGame } from '../../src/core/game';
import { ROAD_GATE_COUNT } from '../../src/core/types';
import type { GameState } from '../../src/core/types';
import { makeStage, standardGates } from './helpers';

function road(over: Partial<GameState> = {}, idx = 0): GameState {
  return {
    ...createGame('elem4', standardGates(), makeStage(200)),
    crowd: 30,
    gateIndex: idx,
    ...over,
  };
}
function boss(over: Partial<GameState> = {}): GameState {
  return {
    ...createGame('elem4', standardGates(), makeStage(200)),
    phase: 'bossBattle',
    gateIndex: ROAD_GATE_COUNT,
    crowd: 100,
    ...over,
  };
}

describe('createGame', () => {
  it('shieldActive は初期 false', () => {
    expect(createGame('elem4', standardGates(), makeStage()).shieldActive).toBe(false);
  });
});

describe('盾：道中ゲート誤答', () => {
  it('通常ゲート誤答：人数減なし・delta 0・shieldBlocked・盾消費・コンボ 0', () => {
    const r = answerGate(road({ shieldActive: true, combo: 4 }), 'right');
    expect(r.isCorrect).toBe(false);
    expect(r.delta).toBe(0);
    expect(r.shieldBlocked).toBe(true);
    expect(r.state.crowd).toBe(30);
    expect(r.state.combo).toBe(0);
    expect(r.state.shieldActive).toBe(false);
  });
  it('⚡ボーナスゲート（index 3）誤答もガード', () => {
    const r = answerGate(road({ shieldActive: true, combo: 2 }, 3), 'right');
    expect(r.shieldBlocked).toBe(true);
    expect(r.delta).toBe(0);
    expect(r.state.crowd).toBe(30);
    expect(r.state.combo).toBe(0);
    expect(r.state.shieldActive).toBe(false);
  });
  it('突撃（dashed）の早とちり誤答もガード', () => {
    const r = answerGate(road({ shieldActive: true, combo: 2 }), 'right', { dashed: true });
    expect(r.shieldBlocked).toBe(true);
    expect(r.delta).toBe(0);
    expect(r.state.crowd).toBe(30);
    expect(r.state.combo).toBe(0);
    expect(r.state.shieldActive).toBe(false);
  });
  it('⚡ゲート＋突撃の誤答もガード', () => {
    const r = answerGate(road({ shieldActive: true }, 3), 'right', { dashed: true });
    expect(r.shieldBlocked).toBe(true);
    expect(r.state.crowd).toBe(30);
    expect(r.state.shieldActive).toBe(false);
  });
  it('瀕死でも盾があればゲームオーバーにならない', () => {
    const r = answerGate(road({ shieldActive: true, crowd: 2 }), 'right');
    expect(r.state.phase).toBe('running');
    expect(r.state.crowd).toBe(2);
  });
  it('盾なしなら従来どおり減る・shieldBlocked false', () => {
    const r = answerGate(road(), 'right');
    expect(r.shieldBlocked).toBe(false);
    expect(r.delta).toBeLessThan(0);
    expect(r.state.crowd).toBeLessThan(30);
  });
  it('正解では盾を消費しない', () => {
    const r = answerGate(road({ shieldActive: true }), 'left');
    expect(r.isCorrect).toBe(true);
    expect(r.shieldBlocked).toBe(false);
    expect(r.state.shieldActive).toBe(true);
  });
  it('盾は 1 回のみ：次の誤答は通常ダメージ', () => {
    const a = answerGate(road({ shieldActive: true }), 'right');
    const b = answerGate(a.state, 'right');
    expect(b.shieldBlocked).toBe(false);
    expect(b.state.crowd).toBeLessThan(30);
  });
  it('誤答でも記録は残り gateIndex は進む', () => {
    const r = answerGate(road({ shieldActive: true }), 'right');
    expect(r.state.gateIndex).toBe(1);
    expect(r.state.records.length).toBe(1);
    expect(r.state.records[0].isCorrect).toBe(false);
  });
  it('非破壊', () => {
    const s = road({ shieldActive: true });
    const snap = JSON.stringify(s);
    answerGate(s, 'right');
    expect(JSON.stringify(s)).toBe(snap);
  });
});

describe('盾：ボス戦', () => {
  it('誤答：crowdLost 0・shieldBlocked・盾消費', () => {
    const r = answerBossQuestion(boss({ shieldActive: true, combo: 3 }), 'right', 5);
    expect(r.isCorrect).toBe(false);
    expect(r.crowdLost).toBe(0);
    expect(r.shieldBlocked).toBe(true);
    expect(r.state.crowd).toBe(100);
    expect(r.state.shieldActive).toBe(false);
  });
  it('時間切れ：crowdLost 0・shieldBlocked', () => {
    const r = answerBossQuestion(boss({ shieldActive: true }), 'timeout');
    expect(r.timedOut).toBe(true);
    expect(r.crowdLost).toBe(0);
    expect(r.shieldBlocked).toBe(true);
    expect(r.state.crowd).toBe(100);
    expect(r.state.shieldActive).toBe(false);
  });
  it('盾なしの誤答は従来どおり反撃を受ける', () => {
    const r = answerBossQuestion(boss(), 'right', 5);
    expect(r.shieldBlocked).toBe(false);
    expect(r.crowdLost).toBeGreaterThan(0);
  });
  it('正解の相打ち損耗では盾を消費しない', () => {
    const r = answerBossQuestion(boss({ shieldActive: true }), 'left', 5);
    expect(r.isCorrect).toBe(true);
    expect(r.shieldBlocked).toBe(false);
    expect(r.state.shieldActive).toBe(true);
  });
  it('盾が反撃を防ぐのでボス戦で即敗北しない', () => {
    const r = answerBossQuestion(boss({ shieldActive: true, crowd: 3 }), 'timeout');
    expect(r.outcome).not.toBe('lose');
    expect(r.state.crowd).toBe(3);
  });
});
