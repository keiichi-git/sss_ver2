// 道中ギミック（ゲート通過後のアクション区間）の配置・更新・衝突チェックのステート管理と描画。
import type { GameState, RoadGimmick } from '../core/types';
import { gimmickHit, resolveGimmickHit } from '../core/gimmicks';
import { isFeverActive } from '../core/game';
import { GIMMICK_LEAD } from '../core/pacing';
import { sound } from '../audio/sound';
import type { InputSource } from '../input/input';
import { View, clamp } from './view';
import { drawGimmick, drawSmashedGuard } from './gimmicks';
import { gimmickHitFx, deadFx, type FxHost, type CrowdPos } from './runnerOverlays';
import type { Phase } from './bossBattle';

/** アクション区間：ゲート通過 → ギミックが手前に迫る距離（GIMMICK_LEAD, core/pacing）→ 通過後の余韻（world 単位） */
const ZONE_TAIL = 0.9;
/** ゲート通過前にギミックを先行描画し始める距離とフェードイン幅（ゲートの向こう側に待っている表現） */
const PREVIEW_FAR = 42;
const PREVIEW_FADE = 6;

export interface ActiveZone {
  startTravel: number;
  items: RoadGimmick[];
  done: Set<string>;
  hit: Set<string>;
  smashed: { g: RoadGimmick; t: number }[];
  t: number;
}

/** ギミック接触の処理に必要なシーン側の窓口（RunnerScene が構造的に満たす） */
export interface ZoneHost extends FxHost {
  state: GameState | null;
  phase: Phase;
  stageT: number;
  readonly input: InputSource;
  crowdPos(): CrowdPos;
  emitHud(): void;
}

export class RoadGimmickRunner {
  gimmicks: RoadGimmick[] = [];
  zoneGates: number[] = [];
  zone: ActiveZone | null = null;

  /** ステージ開始時：配置済みギミックを受け取って初期化 */
  reset(gimmicks: RoadGimmick[]): void {
    this.gimmicks = gimmicks;
    this.zoneGates = gimmicks.map((g) => g.afterGateIndex);
    this.zone = null;
  }

  /** ゲート通過後にアクション区間を開始（ギミックが無ければ何もしない） */
  begin(h: ZoneHost, gateIdx: number, startTravel: number): void {
    const items = this.gimmicks.filter((g) => g.afterGateIndex === gateIdx);
    if (!items.length) return;
    this.zone = { startTravel, items, done: new Set(), hit: new Set(), smashed: [], t: 0 };
    const v = h.v;
    h.fx.popup('突破せよ！', v.cx, v.h * 0.2, 50 * v.u, '#FDE047', '#92400E', 1.3);
    h.emitHud();
  }

  /** ギミックまでの距離（手前に来ると 0 以下） */
  distance(z: ActiveZone, travel: number): number {
    return z.startTravel + GIMMICK_LEAD - travel;
  }

  /** 区間を更新し、ギミックに触れたら接触処理を行う。区間を抜けたら true（呼び出し側が表示を更新する） */
  update(h: ZoneHost, dt: number, travel: number, crowdX: number): boolean {
    const z = this.zone;
    if (!z || !h.state) return false;
    z.t += dt;
    for (const m of z.smashed) m.t += dt;
    const d = this.distance(z, travel);
    if (d <= 0) {
      for (const g of z.items) {
        if (z.done.has(g.id)) continue;
        z.done.add(g.id);
        if (h.state?.phase !== 'running' || !gimmickHit(crowdX, g)) continue;
        z.hit.add(g.id);
        this.hit(h, z, g);
        if (h.phase === 'dead') return false;
      }
    }
    if (d < -ZONE_TAIL) {
      this.zone = null;
      return true;
    }
    return false;
  }

  /** ギミックに接触（SE フック: guardSmash / hitObstacle / villagerJoin / shieldGet） */
  private hit(h: ZoneHost, z: ActiveZone, g: RoadGimmick): void {
    const s = h.state;
    if (!s) return;
    const dashed = h.phase === 'run' && h.input.dash;
    const res = resolveGimmickHit(s, g, { dashed, feverActive: isFeverActive(s.combo) });
    h.state = res.state;
    // 上スワイプ突撃は道中ギミック接触で解除（判定・ボーナス処理の「後」に解除する）。ボタン/キー長押しは継続
    h.input.consumeDashLatch();
    const cp = h.crowdPos();
    if (gimmickHitFx(h, g, res, cp, { dashed, fever: isFeverActive(s.combo), level: s.wisdomLevel })) z.smashed.push({ g, t: 0 });
    if (res.state.phase === 'gameover') {
      sound.stopBgm();
      h.phase = 'dead';
      h.stageT = 0;
      this.zone = null;
      deadFx(h, cp);
    }
    h.emitHud();
  }

  render(ctx: CanvasRenderingContext2D, v: View, travel: number, time: number): void {
    const z = this.zone;
    if (!z) return;
    const d = this.distance(z, travel);
    const fadeIn = 1; // 通過前から先行描画済みなので、通過後に出現し直さない
    for (const g of z.items) {
      const smash = z.smashed.find((m) => m.g.id === g.id);
      if (smash) {
        drawSmashedGuard(ctx, v, g, 0.2, smash.t, fadeIn);
        continue;
      }
      if (z.hit.has(g.id)) continue; // 当たって消えた
      const alpha = fadeIn * clamp(1 + d / 2, 0, 1);
      drawGimmick(ctx, v, g, d, { time, alpha, roll: time * 7 });
    }
  }

  /** ゲート通過前に、現在のゲートの向こう側に待つギミックを奥行き位置に先行描画する（当たり判定は通過後） */
  renderPreview(ctx: CanvasRenderingContext2D, v: View, s: GameState, gateZ: number, travel: number, time: number): void {
    if (this.zone) return;
    const idx = s.gateIndex;
    const items = this.gimmicks.filter((g) => g.afterGateIndex === idx);
    if (!items.length) return;
    const d = gateZ + GIMMICK_LEAD - travel;
    const alpha = clamp((PREVIEW_FAR - d) / PREVIEW_FADE, 0, 1);
    if (alpha <= 0) return;
    for (const g of items) drawGimmick(ctx, v, g, d, { time, alpha, roll: time * 7 });
  }
}
