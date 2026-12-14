import { describe, expect, it } from 'vitest';
import {
  BOSS_CRITICAL_HIT_CAP_RATIO,
  BOSS_TIME_LIMIT,
  BOSS_ULTIMATE_TIME_LIMIT,
  CROWD_CAP,
  FEVER_BONUS,
  FEVER_BONUS_WEAK,
  FEVER_COMBO_THRESHOLD,
  answerBossQuestion,
  answerGate,
  bossSpeedMultiplier,
  bossTimeLimitFor,
  createGame,
  isCriticalAnswer,
  isBossUltimate,
  isFeverActive,
} from '../../src/core/game';
import { BOSS_QUESTION_COUNT, ROAD_GATE_COUNT } from '../../src/core/types';
import type { GameState } from '../../src/core/types';
import { WORLDS } from '../../src/data/worlds';
import { makeStage, normalGates, standardGates } from './helpers';

const LAST_Q = ROAD_GATE_COUNT + BOSS_QUESTION_COUNT - 1;

const roadNormal = (crowd: number, combo: number): GameState => ({
  ...createGame('elem4', normalGates(10), makeStage()),
  crowd,
  combo,
});
// 特定弱点「算数」では index 3 が ⚡ゲート（×2）
const roadWeak = (crowd: number, combo: number): GameState => ({
  ...createGame('elem4', standardGates(), makeStage(), '算数'),
  gateIndex: 3,
  crowd,
  combo,
});
const boss = (over: Partial<GameState> = {}, prideHp = 1000): GameState => ({
  ...createGame('elem4', standardGates(), makeStage(prideHp)),
  phase: 'bossBattle',
  gateIndex: ROAD_GATE_COUNT,
  crowd: 100,
  ...over,
});

describe('定数', () => {
  it('仕様どおりの値', () => {
    expect(FEVER_COMBO_THRESHOLD).toBe(3);
    expect(FEVER_BONUS).toBe(5);
    expect(FEVER_BONUS_WEAK).toBe(10);
    expect(BOSS_TIME_LIMIT).toBe(5);
    expect(BOSS_ULTIMATE_TIME_LIMIT).toBe(4.5);
    expect(BOSS_CRITICAL_HIT_CAP_RATIO).toBe(0.6);
  });
});

describe('isFeverActive', () => {
  it('combo >= 3 で true', () => {
    expect(isFeverActive(0)).toBe(false);
    expect(isFeverActive(2)).toBe(false);
    expect(isFeverActive(3)).toBe(true);
    expect(isFeverActive(10)).toBe(true);
  });
});

describe('フィーバーボーナス（answerGate）', () => {
  it('combo 0→1, 1→2 ではボーナスなし・未突入', () => {
    for (const c of [0, 1]) {
      const r = answerGate(roadNormal(10, c), 'left');
      expect(r.feverBonus).toBe(0);
      expect(r.feverActive).toBe(false);
      expect(r.feverStarted).toBe(false);
    }
  });
  it('3 連続目で突入：feverStarted・feverActive・+5（通常 +21 → +26）', () => {
    const r = answerGate(roadNormal(10, 2), 'left');
    expect(r.feverStarted).toBe(true);
    expect(r.feverActive).toBe(true);
    expect(r.feverBonus).toBe(FEVER_BONUS);
    expect(r.delta).toBe(26);
    expect(r.state.crowd).toBe(36);
  });
  it('すでにフィーバー中（combo>=3）の正解は +5・feverStarted は false', () => {
    const r = answerGate(roadNormal(10, 4), 'left');
    expect(r.feverActive).toBe(true);
    expect(r.feverStarted).toBe(false);
    expect(r.feverBonus).toBe(5);
  });
  it('⚡ゲートは倍率適用後に +10', () => {
    const r = answerGate(roadWeak(30, 3), 'left');
    expect(r.feverBonus).toBe(FEVER_BONUS_WEAK);
    expect(r.state.crowd).toBe(30 * 2 + 10);
  });
  it('上限 CROWD_CAP を超えない', () => {
    expect(answerGate(roadNormal(CROWD_CAP - 2, 5), 'left').state.crowd).toBe(CROWD_CAP);
    expect(answerGate(roadWeak(248, 5), 'left').state.crowd).toBe(CROWD_CAP);
  });
  it('誤答でフィーバー解除（combo=0・feverActive false・bonus 0）', () => {
    const r = answerGate(roadNormal(50, 5), 'right');
    expect(r.state.combo).toBe(0);
    expect(r.feverActive).toBe(false);
    expect(r.feverStarted).toBe(false);
    expect(r.feverBonus).toBe(0);
  });
});

describe('isCriticalAnswer', () => {
  it('所要 1.5 秒以内で true（通常 5 秒）', () => {
    expect(isCriticalAnswer(5, 5)).toBe(true);
    expect(isCriticalAnswer(3.5, 5)).toBe(true);
    expect(isCriticalAnswer(3.4, 5)).toBe(false);
  });
  it('本気モード 4.5 秒でも所要 1.5 秒基準', () => {
    expect(isCriticalAnswer(3, 4.5)).toBe(true);
    expect(isCriticalAnswer(2.9, 4.5)).toBe(false);
  });
  it('残り 0 以下は false', () => {
    expect(isCriticalAnswer(0, 5)).toBe(false);
    expect(isCriticalAnswer(0, 1)).toBe(false);
    expect(isCriticalAnswer(-1, 1)).toBe(false);
  });
});

describe('会心の論破（answerBossQuestion）', () => {
  it('通常正解：critical false・rawDamage=round(crowd*speedMult)・損耗 30', () => {
    const r = answerBossQuestion(boss(), 'left', 3);
    expect(r.critical).toBe(false);
    expect(r.rawDamage).toBe(Math.round(100 * bossSpeedMultiplier(3)));
    expect(r.crowdLost).toBe(30);
  });
  it('会心：rawDamage=round(crowd*speedMult*1.25)・損耗半減', () => {
    const r = answerBossQuestion(boss(), 'left', 5);
    expect(r.critical).toBe(true);
    expect(r.rawDamage).toBe(Math.round(100 * bossSpeedMultiplier(5) * 1.25));
    expect(r.damage).toBe(r.rawDamage);
    expect(r.crowdLost).toBe(15);
    expect(r.capped).toBe(false);
  });
  it('会心の 1 撃上限は 60%（通常は 50%）', () => {
    const c = answerBossQuestion(boss({}, 100), 'left', 5);
    expect(c.damage).toBe(60);
    expect(c.capped).toBe(true);
    const n = answerBossQuestion(boss({}, 100), 'left', 3);
    expect(n.damage).toBe(50);
  });
  it('会心の相打ち損耗は最低 1 人', () => {
    const r = answerBossQuestion(boss({ crowd: 2 }), 'left', 5);
    expect(r.critical).toBe(true);
    expect(r.crowdLost).toBeGreaterThanOrEqual(1);
  });
  it('誤答・時間切れでは critical false', () => {
    expect(answerBossQuestion(boss(), 'right', 5).critical).toBe(false);
    expect(answerBossQuestion(boss(), 'timeout').critical).toBe(false);
  });
});

describe('isBossUltimate / bossTimeLimitFor', () => {
  it('HP 半分以下で true（境界含む）', () => {
    expect(isBossUltimate(boss({ bossHp: 501, bossMaxHp: 1000 }))).toBe(false);
    expect(isBossUltimate(boss({ bossHp: 500, bossMaxHp: 1000 }))).toBe(true);
    expect(isBossUltimate(boss({ bossHp: 100, bossMaxHp: 1000 }))).toBe(true);
  });
  it('最終 3 問目（gateIndex 9）で true', () => {
    expect(isBossUltimate(boss({ gateIndex: LAST_Q - 1, bossHp: 1000, bossMaxHp: 1000 }))).toBe(false);
    expect(isBossUltimate(boss({ gateIndex: LAST_Q, bossHp: 1000, bossMaxHp: 1000 }))).toBe(true);
    expect(LAST_Q).toBe(9);
  });
  it('bossBattle 以外は常に false', () => {
    const s = createGame('elem4', standardGates(), makeStage());
    expect(isBossUltimate({ ...s, bossHp: 1, bossMaxHp: 1000 })).toBe(false);
    expect(isBossUltimate({ ...s, gateIndex: LAST_Q })).toBe(false);
  });
  it('制限時間 5.0 / 4.5', () => {
    expect(bossTimeLimitFor(boss({ bossHp: 1000, bossMaxHp: 1000 }))).toBe(5);
    expect(bossTimeLimitFor(boss({ bossHp: 400, bossMaxHp: 1000 }))).toBe(4.5);
    expect(bossTimeLimitFor(boss({ gateIndex: LAST_Q, bossHp: 1000, bossMaxHp: 1000 }))).toBe(4.5);
  });
});

describe('本気必殺技の反撃', () => {
  const ult = (over: Partial<GameState> = {}) =>
    boss({ bossHp: 400, bossMaxHp: 1000, ...over });

  it('誤答：50%（crowd 100 → 50）・ultimate true', () => {
    const r = answerBossQuestion(ult(), 'right');
    expect(r.ultimate).toBe(true);
    expect(r.crowdLost).toBe(50);
    expect(r.state.crowd).toBe(50);
  });
  it('時間切れも 50%', () => {
    const r = answerBossQuestion(ult(), 'timeout');
    expect(r.timedOut).toBe(true);
    expect(r.ultimate).toBe(true);
    expect(r.crowdLost).toBe(50);
  });
  it('最低 10 人（crowd 30 → 15、crowd 20 → 10）', () => {
    expect(answerBossQuestion(ult({ crowd: 30 }), 'right').crowdLost).toBe(15);
    expect(answerBossQuestion(ult({ crowd: 20 }), 'right').crowdLost).toBe(10);
    expect(answerBossQuestion(ult({ crowd: 21 }), 'right').crowdLost).toBe(10);
  });
  it('crowd を超えない（crowd 8 → 8 で全滅）', () => {
    const r = answerBossQuestion(ult({ crowd: 8 }), 'right');
    expect(r.crowdLost).toBe(8);
    expect(r.outcome).toBe('lose');
  });
  it('盾あり：ノーダメ・shieldBlocked・盾消費・combo は 0', () => {
    const r = answerBossQuestion(ult({ shieldActive: true, combo: 4 }), 'right');
    expect(r.ultimate).toBe(true);
    expect(r.crowdLost).toBe(0);
    expect(r.shieldBlocked).toBe(true);
    expect(r.state.shieldActive).toBe(false);
    expect(r.state.crowd).toBe(100);
    expect(r.state.combo).toBe(0);
  });
  it('通常ターンの誤答は従来どおり 30%・ultimate false', () => {
    const r = answerBossQuestion(boss({ bossHp: 1000, bossMaxHp: 1000 }), 'right');
    expect(r.ultimate).toBe(false);
    expect(r.crowdLost).toBe(30);
  });
  it('本気ターンの正解も ultimate true（会心は所要 1.5 秒基準：残り 3.0 秒）', () => {
    const r = answerBossQuestion(ult(), 'left', 3);
    expect(r.ultimate).toBe(true);
    expect(r.critical).toBe(true);
  });
});

describe('データ駆動（medieval）', () => {
  const medieval = WORLDS.find((w) => w.id === 'medieval')!;
  it('feverLabel がある', () => {
    expect(medieval.ui.feverLabel).toBe('革命フィーバー！');
  });
  it('ボス 5 体に ultimateName / ultimateLine（{name} を含む）', () => {
    expect(medieval.stages).toHaveLength(5);
    for (const st of medieval.stages) {
      expect(st.boss.ultimateName.length).toBeGreaterThan(0);
      expect(st.boss.ultimateLine.length).toBeGreaterThan(0);
      expect(st.boss.ultimateLine).toContain('{name}');
    }
  });
  it('仕様の必殺技名', () => {
    expect(medieval.stages.map((s) => s.boss.ultimateName)).toEqual([
      '究極・百冊ブックストーム！',
      '重税・黄金タックル！',
      '嵐のエレガントファン！',
      '王家の断罪スラッシュ！',
      '王権・神罰サンダー！',
    ]);
  });
});
