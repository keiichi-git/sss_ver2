import { describe, expect, it } from 'vitest';
import {
  ACTION_EXTRA_DIST,
  CROWD_MIN_ALPHA,
  GIMMICK_LEAD,
  crowdAlphaTarget,
  gateExtraOffset,
  stepCrowdAlpha,
} from '../../src/core/pacing';
import { gimmickZones } from '../../src/core/gimmicks';
import { ROAD_GATE_COUNT } from '../../src/core/types';

describe('crowdAlphaTarget', () => {
  it('遠いと 1、文字と被る距離で 0.38〜0.42、通過後は 1', () => {
    expect(crowdAlphaTarget(10)).toBe(1);
    expect(crowdAlphaTarget(6)).toBe(1);
    for (const d of [3.5, 2, 0.5]) {
      expect(crowdAlphaTarget(d)).toBeGreaterThanOrEqual(0.38);
      expect(crowdAlphaTarget(d)).toBeLessThanOrEqual(0.42);
    }
    expect(crowdAlphaTarget(0)).toBe(1);
    expect(crowdAlphaTarget(-1)).toBe(1);
  });
  it('6→3.5 で単調に滑らかに下がる', () => {
    let prev = 1;
    for (let d = 6; d >= 3.5; d -= 0.1) {
      const a = crowdAlphaTarget(d);
      expect(a).toBeLessThanOrEqual(prev + 1e-9);
      prev = a;
    }
  });
});

describe('stepCrowdAlpha', () => {
  it('下がる方向は目標へ即追従、戻りは約 0.15 秒で 1 へ', () => {
    expect(stepCrowdAlpha(1, 0.7, 0.016)).toBe(0.7);
    let a = CROWD_MIN_ALPHA;
    let t = 0;
    while (a < 1 && t < 1) {
      a = stepCrowdAlpha(a, 1, 1 / 60);
      t += 1 / 60;
    }
    expect(a).toBe(1);
    expect(t).toBeLessThanOrEqual(0.17);
  });
});

describe('gateExtraOffset', () => {
  it('ギミック区間より後ろのゲートだけ +3.75 ずつ奥へ', () => {
    expect(ACTION_EXTRA_DIST).toBe(3.75);
    expect(gateExtraOffset(0, [1, 3, 5])).toBe(0);
    expect(gateExtraOffset(1, [1, 3, 5])).toBe(0);
    expect(gateExtraOffset(2, [1, 3, 5])).toBe(3.75);
    expect(gateExtraOffset(4, [1, 3, 5])).toBe(7.5);
    expect(gateExtraOffset(6, [1, 3, 5])).toBe(11.25);
  });
  it('全ステージで最終ゲートまでの延長は区間数ぶん、リードはゲート間隔より短い', () => {
    for (let s = 1; s <= 5; s++) {
      const z = gimmickZones(s).filter((x) => x < ROAD_GATE_COUNT - 1);
      expect(gateExtraOffset(ROAD_GATE_COUNT - 1, z)).toBe(z.length * ACTION_EXTRA_DIST);
    }
    expect(GIMMICK_LEAD).toBe(6.2);
    expect(GIMMICK_LEAD).toBeLessThan(11.25 + ACTION_EXTRA_DIST);
  });
});
