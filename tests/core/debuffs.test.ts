import { describe, expect, it } from 'vitest';
import {
  DEBUFF_SHATTER_BONUS,
  MIN_BOSS_TIME,
  applyBossTimeDebuff,
  debuffAfterPlay,
  forcesStretch,
  roadSpeedMultiplier,
  worldFinalBossId,
} from '../../src/core/debuffs';
import { answerGate, bossTimeLimitFor, createGame } from '../../src/core/game';
import { ROAD_GATE_COUNT } from '../../src/core/types';
import type { GameState } from '../../src/core/types';
import { WORLDS } from '../../src/data/worlds';
import { makeStage, standardGates } from './helpers';

const medieval = WORLDS[0];

function boss(over: Partial<GameState> = {}): GameState {
  return {
    ...createGame('e4', standardGates(), makeStage(200)),
    phase: 'bossBattle',
    gateIndex: ROAD_GATE_COUNT,
    crowd: 100,
    ...over,
  };
}

describe('時間デバフ', () => {
  it('pressure は −0.7 秒（通常 4.3 / 本気 3.8）', () => {
    expect(applyBossTimeDebuff(5.0, 'pressure')).toBeCloseTo(4.3, 5);
    expect(applyBossTimeDebuff(4.5, 'pressure')).toBeCloseTo(3.8, 5);
  });
  it('curse は ×0.9', () => {
    expect(applyBossTimeDebuff(5.0, 'curse')).toBeCloseTo(4.5, 5);
  });
  it('divinePunishment・未指定は時間不変', () => {
    expect(applyBossTimeDebuff(5.0, 'divinePunishment')).toBe(5.0);
    expect(applyBossTimeDebuff(5.0, undefined)).toBe(5.0);
    expect(applyBossTimeDebuff(5.0, null)).toBe(5.0);
  });
  it('下限 MIN_BOSS_TIME(2.5) でクランプ', () => {
    expect(MIN_BOSS_TIME).toBe(2.5);
    expect(applyBossTimeDebuff(2.8, 'pressure')).toBe(2.5);
    expect(applyBossTimeDebuff(2.0, 'curse')).toBe(2.5);
  });
});

describe('道中速度・背伸び', () => {
  it('curse のみ道中が 1/0.9 倍速', () => {
    expect(roadSpeedMultiplier('curse')).toBeCloseTo(1 / 0.9, 5);
    expect(roadSpeedMultiplier('pressure')).toBe(1);
    expect(roadSpeedMultiplier('divinePunishment')).toBe(1);
    expect(roadSpeedMultiplier(undefined)).toBe(1);
  });
  it('divinePunishment のみ全問背伸び', () => {
    expect(forcesStretch('divinePunishment')).toBe(true);
    expect(forcesStretch('pressure')).toBe(false);
    expect(forcesStretch('curse')).toBe(false);
    expect(forcesStretch(undefined)).toBe(false);
  });
});

describe('game.bossTimeLimitFor とデバフ', () => {
  it('デバフ無し 5.0、重圧 4.3、呪い 4.5', () => {
    expect(bossTimeLimitFor(boss())).toBeCloseTo(5.0, 5);
    expect(bossTimeLimitFor(boss({ debuff: 'pressure' }))).toBeCloseTo(4.3, 5);
    expect(bossTimeLimitFor(boss({ debuff: 'curse' }))).toBeCloseTo(4.5, 5);
  });
  it('createGame の debuff オプションが state に載る', () => {
    const s = createGame('e4', standardGates(), makeStage(), undefined, { debuff: 'curse' });
    expect(s.debuff).toBe('curse');
    expect(createGame('e4', standardGates(), makeStage()).debuff).toBeUndefined();
  });
});

describe('大将撃破で付与（1 プレイ限定）', () => {
  it('中世の最終ボスは king で、勝てば pressure（出所つき）', () => {
    expect(worldFinalBossId(medieval)).toBe('king');
    expect(debuffAfterPlay(WORLDS, 'king', true)).toEqual({ kind: 'pressure', sourceBossId: 'king' });
  });
  it('負けたら付与されない（＝前のデバフも次に持ち越さない）', () => {
    expect(debuffAfterPlay(WORLDS, 'king', false)).toBeNull();
  });
  it('大将以外のボスを倒しても付与されない', () => {
    expect(debuffAfterPlay(WORLDS, 'prince', true)).toBeNull();
    expect(debuffAfterPlay(WORLDS, 'unknown', true)).toBeNull();
  });
  it('bossDebuff の無い世界では付与されない', () => {
    const w = { ...medieval, bossDebuff: undefined };
    expect(debuffAfterPlay([w], 'king', true)).toBeNull();
  });
  it('他の世界定義でも大将撃破で bossDebuff が付く（上書き＝常に 1 個）', () => {
    const w = { ...medieval, bossDebuff: 'curse' as const };
    expect(debuffAfterPlay([w], 'king', true)).toEqual({ kind: 'curse', sourceBossId: 'king' });
  });
});

describe('革命フィーバーで打ち砕き', () => {
  function road(over: Partial<GameState> = {}): GameState {
    return { ...createGame('e4', standardGates(), makeStage(200)), crowd: 30, ...over };
  }
  it('3 連続正解でフィーバー突入時に debuffShattered・+10 人・デバフ解除', () => {
    let s = road({ debuff: 'pressure', combo: 2 });
    const before = answerGate(road({ combo: 2 }), 'left'); // デバフ無しの比較用
    const r = answerGate(s, 'left');
    expect(r.feverStarted).toBe(true);
    expect(r.debuffShattered).toBe(true);
    expect(r.state.debuff).toBeUndefined();
    expect(DEBUFF_SHATTER_BONUS).toBe(10);
    expect(r.state.crowd - before.state.crowd).toBe(10);
  });
  it('フィーバー前の正解ではデバフは残る', () => {
    const r = answerGate(road({ debuff: 'curse', combo: 0 }), 'left');
    expect(r.debuffShattered).toBeFalsy();
    expect(r.state.debuff).toBe('curse');
  });
  it('デバフ無しなら打ち砕きは起きない', () => {
    const r = answerGate(road({ combo: 2 }), 'left');
    expect(r.feverStarted).toBe(true);
    expect(r.debuffShattered).toBeFalsy();
  });
});
