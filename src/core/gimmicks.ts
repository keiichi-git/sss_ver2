// 道中アクションギミック（衛兵・木柵・大樽・はぐれ村人・まもりの盾）の出現テーブルと衝突解決。純粋 TS・非破壊。仕様は docs/SPEC.md「道中ギミック」。
import type { GameState, GimmickKind, GimmickLane, RoadGimmick, Rng } from './types';
import { ROAD_GATE_COUNT } from './types';
import type { RoundLayout } from './types';
import { CROWD_CAP } from './game';

/** レーン中心の横位置（axis＝-1〜1 の群衆位置と同じ座標系） */
export const LANE_X = 0.58;
/** 避けたい障害物（衛兵・木柵・大樽）の当たり幅：やや優しめ */
export const HIT_WIDTH_HARM = 0.34;
/** 拾いたいご褒美（村人・盾）の当たり幅：やや拾いやすめ */
export const HIT_WIDTH_REWARD = 0.44;
/** 盾をすでに持っているときの仲間ボーナス */
export const SHIELD_BONUS = 5;
/** アクション区間（ゲート通過直後）の長さ（秒）の目安。描画・進行側が参照する */
export const ACTION_ZONE_SEC = 1.6;

export function laneX(lane: GimmickLane): number {
  return lane * LANE_X;
}

export function isRewardKind(kind: GimmickKind): boolean {
  return kind === 'villager' || kind === 'shield' || kind === 'treasure';
}

/** 群衆の横位置 axis がギミックに当たっているか */
export function gimmickHit(axis: number, g: Pick<RoadGimmick, 'kind' | 'lane'>): boolean {
  const w = isRewardKind(g.kind) ? HIT_WIDTH_REWARD : HIT_WIDTH_HARM;
  return Math.abs(axis - laneX(g.lane)) < w;
}

/** ステージ 1〜5 のパワー値 */
export function gimmickPower(kind: GimmickKind, stageIndex: number): number {
  const s = Math.min(5, Math.max(1, Math.floor(stageIndex)));
  switch (kind) {
    case 'guard':
      return 6 + (s - 1) * 2;
    case 'barricade':
      return 5 + Math.floor((s - 1) / 2);
    case 'barrel':
      return 6 + Math.floor((s - 1) / 2);
    case 'villager':
      return 6 + Math.min(4, s);
    case 'shield':
      return SHIELD_BONUS;
    case 'treasure':
      return 0;
  }
}

/** ギミックが出るゲート（通過直後）。ステージ 1〜2＝3 区間、3〜5＝4 区間 */
export function gimmickZones(stageIndex: number): number[] {
  return stageIndex <= 2 ? [1, 3, 5] : [1, 2, 4, 5];
}

type Pattern = 'guardVillager' | 'barricadeShield' | 'barrel' | 'guardSolo';
const PATTERNS: Pattern[] = ['guardVillager', 'barricadeShield', 'barrel', 'guardSolo'];
const MAX_SHIELD_ZONES = 2;

/**
 * ステージごとの出現テーブル。各区間 1〜2 個で、必ず逃げ道（空きレーン）か、ご褒美レーンを残す。
 * 盾は 1 プレイ 2 回まで。最初の区間は穏やか（衛兵 vs 村人）にする。
 */
export function buildRoadGimmicks(stageIndex: number, rng: Rng, layout?: RoundLayout, extraPower = 0, withTreasure = false): RoadGimmick[] {
  const roadGates = layout?.roadGates ?? ROAD_GATE_COUNT;
  const out: RoadGimmick[] = [];
  let shields = 0;
  (layout?.gimmickZones ?? gimmickZones(stageIndex)).forEach((after, zi) => {
    if (after >= roadGates - 1) return;
    let pattern: Pattern = zi === 0 ? 'guardVillager' : PATTERNS[Math.floor(rng() * PATTERNS.length) % PATTERNS.length];
    if (pattern === 'barricadeShield' && shields >= MAX_SHIELD_ZONES) pattern = 'guardVillager';
    const side: GimmickLane = rng() < 0.5 ? -1 : 1;
    const opp = (side === -1 ? 1 : -1) as GimmickLane;
    const mk = (kind: GimmickKind, lane: GimmickLane, n: number): RoadGimmick => ({
      id: `s${stageIndex}-z${zi}-${n}`,
      afterGateIndex: after,
      kind,
      lane,
      power: gimmickPower(kind, stageIndex) + (kind === 'guard' || kind === 'barricade' || kind === 'barrel' ? extraPower : 0),
      ...(kind === 'barrel' ? { rolling: true } : {}),
    });
    switch (pattern) {
      case 'guardVillager':
        out.push(mk('guard', side, 0), mk('villager', opp, 1));
        break;
      case 'barricadeShield':
        shields++;
        out.push(mk('barricade', side, 0), mk('shield', opp, 1));
        break;
      case 'barrel':
        out.push(mk('barrel', 0, 0));
        break;
      case 'guardSolo':
        out.push(mk('guard', side, 0));
        break;
    }
  });
  if (withTreasure) addTreasure(out, rng);
  return out;
}

/** お宝袋を 1 つ、空きレーンのある区間へ追加（衛兵・木柵＋村人/盾の区間や樽の区間でも、塞がっていないレーンに置く） */
function addTreasure(out: RoadGimmick[], rng: Rng): void {
  const zones = [...new Set(out.map((g) => g.afterGateIndex))];
  if (zones.length === 0 || rng() > 0.6) return;
  const after = zones[Math.floor(rng() * zones.length) % zones.length];
  const used = new Set(out.filter((g) => g.afterGateIndex === after).map((g) => g.lane));
  const free = ([-1, 0, 1] as GimmickLane[]).filter((l) => !used.has(l));
  // 樽は中央を塞ぐので、左右の空きを優先
  const lane = free.find((l) => l !== 0) ?? free[0];
  if (lane === undefined) return;
  out.push({ id: `treasure-z${after}`, afterGateIndex: after, kind: 'treasure', lane, power: 0 });
}

export interface GimmickHitResult {
  state: GameState;
  kind: GimmickKind;
  /** 人数の増減（増加は正・減少は負） */
  delta: number;
  /** 衛兵・障害物を吹き飛ばした／粉砕した */
  smashed: boolean;
  /** 盾を新たに手に入れた */
  shieldGained: boolean;
  /** 盾が割れてダメージを完全ガードした */
  shieldBlocked: boolean;
  /** お宝袋を拾った */
  treasureGained?: boolean;
  /** すでに盾を持っていたので +SHIELD_BONUS 人に変換した */
  bonusConverted: boolean;
}

/** ギミックに接触したときの結果（非破壊）。feverActive は将来のフィーバー（無敵粉砕）用 */
export function resolveGimmickHit(
  state: GameState,
  gimmick: RoadGimmick,
  opts: { dashed?: boolean; feverActive?: boolean } = {},
): GimmickHitResult {
  const base = { kind: gimmick.kind, delta: 0, smashed: false, shieldGained: false, shieldBlocked: false, bonusConverted: false, treasureGained: false };
  if (state.phase !== 'running') return { state, ...base };
  const done = (crowd: number, patch: Partial<GameState>, extra: Partial<typeof base>): GimmickHitResult => {
    let next: GameState = { ...state, ...patch, crowd };
    if (crowd <= 0) next = { ...next, crowd: 0, phase: 'gameover', rank: 'C' };
    return { state: next, ...base, delta: next.crowd - state.crowd, ...extra };
  };
  const gain = (n: number): number => Math.min(CROWD_CAP, state.crowd + n);

  switch (gimmick.kind) {
    case 'villager':
      return done(gain(gimmick.power), {}, {});
    case 'treasure':
      return done(state.crowd, { treasures: (state.treasures ?? 0) + 1 }, { treasureGained: true });
    case 'shield':
      if (!state.shieldActive) return done(state.crowd, { shieldActive: true }, { shieldGained: true });
      return done(gain(gimmick.power), {}, { bonusConverted: true });
    case 'guard': {
      if (opts.feverActive) return done(state.crowd, {}, { smashed: true });
      if (state.shieldActive) return done(state.crowd, { shieldActive: false }, { smashed: true, shieldBlocked: true });
      if (state.crowd >= gimmick.power) {
        const loss = Math.ceil(gimmick.power * (opts.dashed ? 0.25 : 0.5));
        return done(Math.max(1, state.crowd - loss), {}, { smashed: true });
      }
      return done(Math.max(0, state.crowd - gimmick.power), {}, {});
    }
    case 'barricade':
    case 'barrel':
      if (opts.feverActive) return done(state.crowd, {}, { smashed: true });
      if (state.shieldActive) return done(state.crowd, { shieldActive: false }, { shieldBlocked: true });
      return done(Math.max(0, state.crowd - gimmick.power), {}, {});
  }
}
