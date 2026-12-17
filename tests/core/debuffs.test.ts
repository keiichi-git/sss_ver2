import { describe, expect, it } from 'vitest';
import {
  DEBUFF_KINDS,
  applyDebuffToLayout,
  gimmickExtraPower,
  gravityMoveMultiplier,
  isDarknessDebuff,
  isHackingDebuff,
  resolveEffectiveDebuff,
  DEBUFF_SHATTER_BONUS,
  MIN_BOSS_TIME,
  applyBossTimeDebuff,
  debuffAfterPlay,
  forcesStretch,
  roadSpeedMultiplier,
  worldFinalBossId,
  darknessTextVisibility,
  DARKNESS_REVEAL_START,
  DARKNESS_REVEAL_FULL,
} from '../../src/core/debuffs';
import { answerGate, bossTimeLimitFor, createGame } from '../../src/core/game';
import { ENDLESS_LAYOUT, ROAD_GATE_COUNT, STANDARD_LAYOUT } from '../../src/core/types';
import { mulberry32 } from '../../src/core/rng';
import { DEBUFF_INFO } from '../../src/data/debuffs';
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

describe('全 8 種のデバフ（Phase 4 土台）', () => {
  const ALL = ['pressure', 'curse', 'divinePunishment', 'wildRoar', 'darkness', 'hacking', 'highGravity', 'chaosDream'];
  const PAST7 = ALL.filter((k) => k !== 'chaosDream');

  it('DEBUFF_KINDS に 8 種すべて含まれ、DEBUFF_INFO に表示定義がある', () => {
    expect(DEBUFF_KINDS).toHaveLength(8);
    for (const k of ALL) {
      expect(DEBUFF_KINDS).toContain(k);
      const info = (DEBUFF_INFO as Record<string, { icon: string; label: string; desc: string }>)[k];
      expect(info).toBeDefined();
      expect(info.icon).toBeTruthy();
      expect(info.label).toBeTruthy();
      expect(info.desc).toBeTruthy();
    }
  });
  it('gimmickExtraPower は wildRoar のみ 3', () => {
    expect(gimmickExtraPower('wildRoar')).toBe(3);
    for (const k of ALL.filter((x) => x !== 'wildRoar')) expect(gimmickExtraPower(k as never)).toBe(0);
    expect(gimmickExtraPower(undefined)).toBe(0);
  });
  it('isDarknessDebuff / isHackingDebuff', () => {
    expect(isDarknessDebuff('darkness')).toBe(true);
    expect(isHackingDebuff('hacking')).toBe(true);
    for (const k of ALL.filter((x) => x !== 'darkness')) expect(isDarknessDebuff(k as never)).toBe(false);
    for (const k of ALL.filter((x) => x !== 'hacking')) expect(isHackingDebuff(k as never)).toBe(false);
    expect(isDarknessDebuff(undefined)).toBe(false);
    expect(isHackingDebuff(undefined)).toBe(false);
  });
  it('applyDebuffToLayout: hacking で bonusIndexes が 1 増え、元を破壊しない（通常）', () => {
    const before = JSON.stringify(STANDARD_LAYOUT);
    const r = applyDebuffToLayout(STANDARD_LAYOUT, 'hacking');
    expect(r.bonusIndexes).toHaveLength(STANDARD_LAYOUT.bonusIndexes.length + 1);
    expect(r.bonusIndexes).toContain(1);
    expect(r.hardIndexes).toContain(1);
    expect(JSON.stringify(STANDARD_LAYOUT)).toBe(before);
    expect(r).not.toBe(STANDARD_LAYOUT);
  });
  it('applyDebuffToLayout: エンドレスでも動作（index 0 が追加される）', () => {
    const before = JSON.stringify(ENDLESS_LAYOUT);
    const r = applyDebuffToLayout(ENDLESS_LAYOUT, 'hacking');
    expect(r.bonusIndexes).toHaveLength(ENDLESS_LAYOUT.bonusIndexes.length + 1);
    expect(r.bonusIndexes).toContain(0);
    expect(r.hardIndexes).toContain(0);
    expect(JSON.stringify(ENDLESS_LAYOUT)).toBe(before);
  });
  it('applyDebuffToLayout: すでに bonus にある場合は空きから 1 つ追加（重複なし）', () => {
    const l = { ...STANDARD_LAYOUT, hardIndexes: [...STANDARD_LAYOUT.hardIndexes, 1], bonusIndexes: [1, 3, 6] };
    const r = applyDebuffToLayout(l, 'hacking');
    expect(r.bonusIndexes).toHaveLength(4);
    expect(new Set(r.bonusIndexes).size).toBe(4);
    for (const i of r.bonusIndexes) expect(r.hardIndexes).toContain(i);
  });
  it('applyDebuffToLayout: hacking 以外はレイアウト不変', () => {
    for (const k of ALL.filter((x) => x !== 'hacking')) {
      expect(applyDebuffToLayout(STANDARD_LAYOUT, k as never).bonusIndexes).toEqual(STANDARD_LAYOUT.bonusIndexes);
    }
    expect(applyDebuffToLayout(STANDARD_LAYOUT, undefined).bonusIndexes).toEqual(STANDARD_LAYOUT.bonusIndexes);
  });
  it('gravityMoveMultiplier: highGravity は 0.62、他は 1', () => {
    expect(gravityMoveMultiplier('highGravity')).toBeLessThan(1);
    expect(gravityMoveMultiplier('highGravity')).toBeCloseTo(0.62, 5);
    for (const k of ALL.filter((x) => x !== 'highGravity')) expect(gravityMoveMultiplier(k as never)).toBe(1);
    expect(gravityMoveMultiplier(undefined)).toBe(1);
  });
  it('resolveEffectiveDebuff: chaosDream は過去 7 種のいずれか（自身は返さない）', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 200; seed++) {
      const r = resolveEffectiveDebuff('chaosDream', mulberry32(seed));
      expect(PAST7).toContain(r);
      seen.add(r as string);
    }
    expect(seen.size).toBe(7);
  });
  it('resolveEffectiveDebuff: それ以外はそのまま', () => {
    const rng = mulberry32(1);
    for (const k of PAST7) expect(resolveEffectiveDebuff(k as never, rng)).toBe(k);
    expect(resolveEffectiveDebuff(undefined, rng)).toBeUndefined();
  });
});

describe('darknessTextVisibility', () => {
  it('constants are ordered: START(10) > FULL(5) > 0', () => {
    expect(DARKNESS_REVEAL_START).toBe(10);
    expect(DARKNESS_REVEAL_FULL).toBe(5);
    expect(DARKNESS_REVEAL_START).toBeGreaterThan(DARKNESS_REVEAL_FULL);
    expect(DARKNESS_REVEAL_FULL).toBeGreaterThan(0);
  });

  it('returns 1 for non-darkness kinds at any distance', () => {
    for (const k of [...DEBUFF_KINDS.filter((x) => x !== 'darkness'), undefined, null]) {
      for (const d of [-5, 0, 3, 7, 100]) {
        expect(darknessTextVisibility(k as never, d)).toBe(1);
      }
    }
  });

  it('darkness: 0 at/after START, 1 at/before FULL, clamped', () => {
    expect(darknessTextVisibility('darkness', DARKNESS_REVEAL_START)).toBe(0);
    expect(darknessTextVisibility('darkness', DARKNESS_REVEAL_START + 50)).toBe(0);
    expect(darknessTextVisibility('darkness', DARKNESS_REVEAL_FULL)).toBe(1);
    expect(darknessTextVisibility('darkness', 0)).toBe(1);
    expect(darknessTextVisibility('darkness', -10)).toBe(1);
  });

  it('darkness: linear and monotonic between START and FULL', () => {
    const mid = (DARKNESS_REVEAL_START + DARKNESS_REVEAL_FULL) / 2;
    const v = darknessTextVisibility('darkness', mid);
    expect(v).toBeGreaterThan(0);
    expect(v).toBeLessThan(1);
    expect(v).toBeCloseTo(0.5, 5);
    let prev = 0;
    for (let d = DARKNESS_REVEAL_START; d >= DARKNESS_REVEAL_FULL; d -= 0.25) {
      const x = darknessTextVisibility('darkness', d);
      expect(x).toBeGreaterThanOrEqual(prev);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(1);
      prev = x;
    }
  });

  it('DEBUFF_INFO.darkness.desc mentions ゲート', () => {
    expect(DEBUFF_INFO.darkness.desc).toContain('ゲート');
  });
});

describe('神の試練 表示名', () => {
  it('divinePunishment の label は「神の試練」', async () => {
    const { DEBUFF_INFO } = await import('../../src/data/debuffs');
    expect(DEBUFF_INFO.divinePunishment.label).toBe('神の試練');
  });
});
