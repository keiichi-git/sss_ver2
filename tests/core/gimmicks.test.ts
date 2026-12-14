import { describe, expect, it } from 'vitest';
import {
  HIT_WIDTH_HARM,
  HIT_WIDTH_REWARD,
  LANE_X,
  SHIELD_BONUS,
  buildRoadGimmicks,
  gimmickHit,
  gimmickPower,
  gimmickZones,
  laneX,
  resolveGimmickHit,
} from '../../src/core/gimmicks';
import { CROWD_CAP, createGame } from '../../src/core/game';
import { mulberry32 } from '../../src/core/rng';
import type { GameState, GimmickKind, RoadGimmick } from '../../src/core/types';
import { makeStage, standardGates } from './helpers';

function st(over: Partial<GameState> = {}): GameState {
  return { ...createGame('elem4', standardGates(), makeStage()), crowd: 50, ...over };
}
function g(kind: GimmickKind, power: number, lane: -1 | 0 | 1 = 0): RoadGimmick {
  return { id: 'x', afterGateIndex: 1, kind, lane, power };
}
const HARMFUL: GimmickKind[] = ['guard', 'barricade', 'barrel'];

describe('gimmickPower', () => {
  it('guard 6/8/10/12/14', () => {
    expect([1, 2, 3, 4, 5].map((s) => gimmickPower('guard', s))).toEqual([6, 8, 10, 12, 14]);
  });
  it('barricade 5/5/6/6/7', () => {
    expect([1, 2, 3, 4, 5].map((s) => gimmickPower('barricade', s))).toEqual([5, 5, 6, 6, 7]);
  });
  it('barrel 6/6/7/7/8', () => {
    expect([1, 2, 3, 4, 5].map((s) => gimmickPower('barrel', s))).toEqual([6, 6, 7, 7, 8]);
  });
  it('villager 7/8/9/10/10', () => {
    expect([1, 2, 3, 4, 5].map((s) => gimmickPower('villager', s))).toEqual([7, 8, 9, 10, 10]);
  });
  it('shield 5', () => {
    for (let s = 1; s <= 5; s++) expect(gimmickPower('shield', s)).toBe(5);
    expect(SHIELD_BONUS).toBe(5);
  });
});

describe('レーン・当たり幅', () => {
  it('laneX = lane*0.58', () => {
    expect(laneX(-1)).toBeCloseTo(-0.58);
    expect(laneX(0)).toBe(0);
    expect(laneX(1)).toBeCloseTo(0.58);
    expect(LANE_X).toBeCloseTo(0.58);
  });
  it('幅定数', () => {
    expect(HIT_WIDTH_HARM).toBe(0.34);
    expect(HIT_WIDTH_REWARD).toBe(0.44);
  });
  it('障害物は 0.34 未満で命中（境界は外れ）', () => {
    for (const k of HARMFUL) {
      expect(gimmickHit(0.33, g(k, 5, 0))).toBe(true);
      expect(gimmickHit(-0.33, g(k, 5, 0))).toBe(true);
      expect(gimmickHit(0.35, g(k, 5, 0))).toBe(false);
      expect(gimmickHit(0.58 + 0.33, g(k, 5, 1))).toBe(true);
      expect(gimmickHit(0.58 + 0.35, g(k, 5, 1))).toBe(false);
    }
  });
  it('ご褒美は 0.44 未満で命中', () => {
    for (const k of ['villager', 'shield'] as GimmickKind[]) {
      expect(gimmickHit(0.43, g(k, 5, 0))).toBe(true);
      expect(gimmickHit(0.45, g(k, 5, 0))).toBe(false);
      expect(gimmickHit(-0.58 - 0.43, g(k, 5, -1))).toBe(true);
      expect(gimmickHit(-0.58 - 0.45, g(k, 5, -1))).toBe(false);
    }
  });
  it('ご褒美のほうが障害物より広い（0.40）', () => {
    expect(gimmickHit(0.4, g('villager', 7, 0))).toBe(true);
    expect(gimmickHit(0.4, g('guard', 6, 0))).toBe(false);
  });
});

describe('gimmickZones', () => {
  it('ステージ 1〜2 は [1,3,5]、3〜5 は [1,2,4,5]', () => {
    expect(gimmickZones(1)).toEqual([1, 3, 5]);
    expect(gimmickZones(2)).toEqual([1, 3, 5]);
    for (const s of [3, 4, 5]) expect(gimmickZones(s)).toEqual([1, 2, 4, 5]);
  });
  it('6 を含まない', () => {
    for (let s = 1; s <= 5; s++) expect(gimmickZones(s)).not.toContain(6);
  });
});

describe('buildRoadGimmicks', () => {
  it('区間ごとに出現し、afterGateIndex は zones と一致・6 なし', () => {
    for (let s = 1; s <= 5; s++) {
      const list = buildRoadGimmicks(s, mulberry32(s));
      const idx = [...new Set(list.map((x) => x.afterGateIndex))].sort((a, b) => a - b);
      expect(idx).toEqual([...gimmickZones(s)]);
      for (const x of list) expect(x.afterGateIndex).not.toBe(6);
    }
  });
  it('最初の区間は 衛兵 vs 村人', () => {
    for (let s = 1; s <= 5; s++) {
      for (let seed = 0; seed < 30; seed++) {
        const first = buildRoadGimmicks(s, mulberry32(seed)).filter(
          (x) => x.afterGateIndex === gimmickZones(s)[0],
        );
        const kinds = first.map((x) => x.kind).sort();
        expect(kinds).toEqual(['guard', 'villager']);
        expect(first[0].lane).not.toBe(first[1].lane);
      }
    }
  });
  it('power はステージ式どおり、barrel は rolling', () => {
    for (let s = 1; s <= 5; s++) {
      for (let seed = 0; seed < 20; seed++) {
        for (const x of buildRoadGimmicks(s, mulberry32(seed))) {
          expect(x.power).toBe(gimmickPower(x.kind, s));
          if (x.kind === 'barrel') expect(x.rolling).toBe(true);
          expect([-1, 0, 1]).toContain(x.lane);
        }
      }
    }
  });
  it('全レーンがダメージ障害物で塞がれない / 盾は最大 2 / id 一意', () => {
    for (let s = 1; s <= 5; s++) {
      for (let seed = 0; seed < 300; seed++) {
        const list = buildRoadGimmicks(s, mulberry32(seed * 7919 + s));
        expect(list.filter((x) => x.kind === 'shield').length).toBeLessThanOrEqual(2);
        expect(new Set(list.map((x) => x.id)).size).toBe(list.length);
        for (const z of gimmickZones(s)) {
          const inZone = list.filter((x) => x.afterGateIndex === z);
          expect(inZone.length).toBeGreaterThan(0);
          const blocked = new Set(inZone.filter((x) => HARMFUL.includes(x.kind)).map((x) => x.lane));
          const rewardLanes = inZone.filter((x) => !HARMFUL.includes(x.kind)).map((x) => x.lane);
          const hasSafe = [-1, 0, 1].some((l) => !blocked.has(l as -1 | 0 | 1));
          expect(hasSafe || rewardLanes.length > 0).toBe(true);
          // 障害物だけで全 3 レーンを塞がない
          expect(blocked.size).toBeLessThan(3);
        }
      }
    }
  });
  it('同 seed で同結果（決定的）', () => {
    for (let s = 1; s <= 5; s++) {
      expect(buildRoadGimmicks(s, mulberry32(42))).toEqual(buildRoadGimmicks(s, mulberry32(42)));
    }
  });
  it('seed を変えると少なくとも一部は異なる', () => {
    const variants = new Set<string>();
    for (let seed = 0; seed < 50; seed++) variants.add(JSON.stringify(buildRoadGimmicks(4, mulberry32(seed))));
    expect(variants.size).toBeGreaterThan(1);
  });
});

describe('resolveGimmickHit', () => {
  it('villager：人数合流', () => {
    const r = resolveGimmickHit(st({ crowd: 20 }), g('villager', 8), {});
    expect(r.state.crowd).toBe(28);
    expect(r.kind).toBe('villager');
    expect(r.delta).toBe(8);
  });
  it('villager：上限 500', () => {
    expect(resolveGimmickHit(st({ crowd: 497 }), g('villager', 10), {}).state.crowd).toBe(CROWD_CAP);
    expect(CROWD_CAP).toBe(500);
  });
  it('shield：未所持なら装備（delta 0）', () => {
    const r = resolveGimmickHit(st(), g('shield', 5), {});
    expect(r.state.shieldActive).toBe(true);
    expect(r.shieldGained).toBe(true);
    expect(r.bonusConverted).toBe(false);
    expect(r.delta).toBe(0);
    expect(r.state.crowd).toBe(50);
  });
  it('shield：所持済みは +5 人（bonusConverted）', () => {
    const r = resolveGimmickHit(st({ shieldActive: true }), g('shield', 5), {});
    expect(r.state.shieldActive).toBe(true);
    expect(r.shieldGained).toBe(false);
    expect(r.bonusConverted).toBe(true);
    expect(r.state.crowd).toBe(55);
    expect(r.delta).toBe(5);
  });
  it('guard：crowd >= power → ceil(power*0.5) 減・smashed', () => {
    const r = resolveGimmickHit(st({ crowd: 30 }), g('guard', 7), {});
    expect(r.state.crowd).toBe(26);
    expect(r.delta).toBe(-4);
    expect(r.smashed).toBe(true);
    expect(r.state.phase).toBe('running');
  });
  it('guard：突撃中は ceil(power*0.25)', () => {
    const r = resolveGimmickHit(st({ crowd: 30 }), g('guard', 10), { dashed: true });
    expect(r.state.crowd).toBe(27);
    expect(r.delta).toBe(-3);
    expect(r.smashed).toBe(true);
  });
  it('guard：最低 1 人生存（crowd == power）', () => {
    const r = resolveGimmickHit(st({ crowd: 1 }), g('guard', 1), {});
    expect(r.state.crowd).toBeGreaterThanOrEqual(1);
    expect(r.state.phase).toBe('running');
  });
  it('guard：crowd < power → crowd - power、0 以下で gameover・rank C', () => {
    const r = resolveGimmickHit(st({ crowd: 5 }), g('guard', 10), {});
    expect(r.state.phase).toBe('gameover');
    expect(r.state.rank).toBe('C');
    const r2 = resolveGimmickHit(st({ crowd: 12 }), g('guard', 14), {});
    expect(r2.state.phase).toBe('gameover');
    expect(r2.state.rank).toBe('C');
  });
  it('guard：盾あり → 無傷で突破し盾が割れる', () => {
    const r = resolveGimmickHit(st({ crowd: 5, shieldActive: true }), g('guard', 14), {});
    expect(r.state.crowd).toBe(5);
    expect(r.state.shieldActive).toBe(false);
    expect(r.shieldBlocked).toBe(true);
    expect(r.smashed).toBe(true);
    expect(r.delta).toBe(0);
    expect(r.state.phase).toBe('running');
  });
  it('guard：フィーバーは無傷で粉砕（盾は温存）', () => {
    const r = resolveGimmickHit(st({ crowd: 5, shieldActive: true }), g('guard', 14), { feverActive: true });
    expect(r.state.crowd).toBe(5);
    expect(r.smashed).toBe(true);
    expect(r.delta).toBe(0);
    expect(r.shieldBlocked).toBe(false);
    expect(r.state.shieldActive).toBe(true);
  });
  for (const kind of ['barricade', 'barrel'] as const) {
    it(`${kind}：crowd - power`, () => {
      const r = resolveGimmickHit(st({ crowd: 30 }), g(kind, 6), {});
      expect(r.state.crowd).toBe(24);
      expect(r.delta).toBe(-6);
      expect(r.state.phase).toBe('running');
    });
    it(`${kind}：0 以下で gameover・rank C`, () => {
      for (const c of [6, 3]) {
        const r = resolveGimmickHit(st({ crowd: c }), g(kind, 6), {});
        expect(r.state.phase).toBe('gameover');
        expect(r.state.rank).toBe('C');
      }
    });
    it(`${kind}：盾あり → 無傷で盾が割れる`, () => {
      const r = resolveGimmickHit(st({ crowd: 4, shieldActive: true }), g(kind, 6), {});
      expect(r.state.crowd).toBe(4);
      expect(r.state.shieldActive).toBe(false);
      expect(r.shieldBlocked).toBe(true);
      expect(r.delta).toBe(0);
      expect(r.state.phase).toBe('running');
    });
    it(`${kind}：フィーバーは無傷粉砕`, () => {
      const r = resolveGimmickHit(st({ crowd: 4 }), g(kind, 6), { feverActive: true });
      expect(r.state.crowd).toBe(4);
      expect(r.state.phase).toBe('running');
      expect(r.delta).toBe(0);
    });
  }
  it('running 以外では何もしない', () => {
    for (const phase of ['gameover', 'cleared', 'bossBattle'] as const) {
      const s = st({ phase });
      const r = resolveGimmickHit(s, g('villager', 8), {});
      expect(r.state.crowd).toBe(s.crowd);
      expect(r.state.phase).toBe(phase);
      expect(r.delta).toBe(0);
    }
  });
  it('非破壊（入力 state を変更しない）', () => {
    const cases: [GameState, RoadGimmick][] = [
      [st(), g('villager', 8)],
      [st(), g('shield', 5)],
      [st({ shieldActive: true }), g('guard', 6)],
      [st({ crowd: 3 }), g('barrel', 6)],
    ];
    for (const [s, gm] of cases) {
      const snap = JSON.stringify(s);
      resolveGimmickHit(s, gm, {});
      expect(JSON.stringify(s)).toBe(snap);
    }
  });
});
