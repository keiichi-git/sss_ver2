// ボス戦の演出状態管理：登場 → 3 問知恵比べ（突撃／反撃）→ 逃亡・改心・挑発の決着。
// 道中ランナーの進行（RunnerScene）とは分離し、Phase 2 の SE フック等を差し込みやすくする。
import type { BossAnswerResult, GameState, Side, StageDef } from '../core/types';
import { answerBossQuestion } from '../core/game';
import { View, scaleAt, yAt, clamp, easeIn, easeOut } from './view';
import { levelColor } from './crowd';
import { drawBoss, DEFAULT_BOSS_DRAW, type BossDraw, type BossExpr } from './boss';
import type { Effects } from './effects';

export type Phase = 'idle' | 'opening' | 'run' | 'approach' | 'intro' | 'ask' | 'act' | 'ending' | 'dead';

const INTRO_T = 1.5;
const ACT_T = 1.5;
const END_WIN_T = 3.4;
const END_LOSE_T = 3.2;

interface Act {
  res: BossAnswerResult;
  t: number;
  impacted: boolean;
  waved: boolean;
}

type BossPose = Omit<BossDraw, 'kind' | 'x' | 'groundY' | 'scale' | 'time'>;

/** ボス戦が場面（RunnerScene）に求める読み書き窓口 */
export interface BattleHost {
  readonly v: View;
  readonly fx: Effects;
  readonly stageDef: StageDef | null;
  readonly time: number;
  state: GameState | null;
  phase: Phase;
  stageT: number;
  qIndex: number;
  hudLine: string | null;
  freeze: number;
  pop: number;
  /** ボス手前までの距離（ワールド単位） */
  bossDistance(): number;
  crowdPos(): { x: number; y: number };
  levelUpFx(x: number, y: number): void;
  emitHud(): void;
  finish(outcome: 'win' | 'lose'): void;
}

export class BossBattle {
  private act: Act | null = null;
  private endOutcome: 'win' | 'lose' = 'lose';
  private pose: BossPose = { ...DEFAULT_BOSS_DRAW };
  private shown = false;
  private twinkleAcc = 0;

  constructor(private h: BattleHost) {}

  reset(): void {
    this.act = null;
    this.pose = { ...DEFAULT_BOSS_DRAW };
    this.shown = false;
  }

  get winning(): boolean {
    return this.endOutcome === 'win';
  }

  /** 毎フレーム：被弾フラッシュの減衰（全フェーズ共通） */
  tick(dt: number): void {
    this.pose.hit = Math.max(0, this.pose.hit - dt * 5);
  }

  geom(): { x: number; groundY: number; scale: number; head: number } {
    const v = this.h.v;
    const bd = this.h.bossDistance();
    const scale = scaleAt(bd);
    const groundY = yAt(v, bd);
    return { x: v.cx, groundY, scale, head: groundY - 330 * v.u * scale * 0.72 };
  }

  /** 正解時の群衆の突撃進行度 0..1 */
  chargeP(): number {
    const a = this.act;
    if (!a || a.res.isCorrect === false) return 0;
    const t = a.t;
    if (t < 0.45) return easeIn(t / 0.45);
    if (t < 0.7) return 1;
    return 1 - easeOut(clamp((t - 0.7) / 0.6, 0, 1));
  }

  // ------------------------------------------------------------ 進行

  answer(side: Side): void {
    const h = this.h;
    const s = h.state;
    if (h.phase !== 'ask' || !s || s.phase !== 'bossBattle') return;
    const res = answerBossQuestion(s, side);
    this.act = { res, t: 0, impacted: false, waved: false };
    h.phase = 'act';
    h.stageT = 0;
    h.emitHud();
  }

  beginIntro(): void {
    const h = this.h;
    h.phase = 'intro';
    h.stageT = 0;
    this.pose = { ...DEFAULT_BOSS_DRAW, appear: 0 };
    this.shown = false;
    h.hudLine = h.stageDef?.boss.introLine ?? null;
    h.emitHud();
  }

  /** intro 以降のフェーズ更新。道中のフェーズでは何もしない */
  update(dt: number): void {
    const h = this.h;
    switch (h.phase) {
      case 'intro':
        this.pose.appear = clamp(h.stageT / 0.5, 0, 1);
        if (!this.shown && this.pose.appear >= 1) {
          this.shown = true;
          h.fx.addShake(10 * h.v.u);
        }
        if (h.stageT >= INTRO_T) {
          h.phase = 'ask';
          h.stageT = 0;
          h.hudLine = null;
          h.emitHud();
        }
        break;
      case 'ask':
        this.pose.expr = 'taunt';
        break;
      case 'act':
        this.updateAct(dt);
        break;
      case 'ending':
        this.updateEnding(dt);
        break;
    }
  }

  private updateAct(dt: number): void {
    const h = this.h;
    const a = this.act;
    const s = h.state;
    if (!a || !s) return;
    const v = h.v;
    const fx = h.fx;
    const boss = this.pose;
    a.t += dt;
    const bg = this.geom();
    boss.recoil = Math.max(0, boss.recoil - dt * 1.6);
    boss.lunge = Math.max(0, boss.lunge - dt * 2.2);
    if (a.res.isCorrect) {
      if (!a.impacted && a.t >= 0.45) {
        a.impacted = true;
        h.state = a.res.state;
        h.freeze = 0.09;
        fx.addShake(18 * v.u);
        fx.flash('#FBBF24', 0.4);
        fx.sparks(bg.x, bg.groundY - 150 * v.u * bg.scale, 22, v.u);
        fx.popup(`-${a.res.damage}`, bg.x, bg.head - 20 * v.u, 80 * v.u, '#FDE047', '#B45309', 1.4);
        boss.hit = 1;
        boss.recoil = 1;
        boss.expr = 'hurt';
        h.pop = 1;
        if (a.res.leveledUp) {
          const cp = h.crowdPos();
          h.levelUpFx(cp.x, cp.y);
        }
        h.emitHud();
      }
      if (a.impacted && a.t > 1.1 && !a.res.outcome) boss.expr = 'taunt';
    } else {
      // ボスの踏み込み → 反撃波 → 群衆が弾け飛ぶ
      if (a.t < 0.3) boss.lunge = easeOut(a.t / 0.3);
      if (!a.waved && a.t >= 0.3) {
        a.waved = true;
        boss.expr = 'smug';
        fx.shockwave(bg.x, bg.groundY - 20 * v.u, h.crowdPos().y - 30 * v.u, v.u);
      }
      if (!a.impacted && a.t >= 0.6) {
        a.impacted = true;
        const cp = h.crowdPos();
        h.state = a.res.state;
        fx.flash('#EF4444', 0.6);
        fx.addShake(16 * v.u);
        fx.burstMen(cp.x, cp.y - 20 * v.u, clamp(a.res.crowdLost, 5, 18), v.u, levelColor(s.wisdomLevel));
        fx.popup(`-${a.res.crowdLost}`, cp.x, cp.y - 170 * v.u, 60 * v.u, '#F87171', '#7F1D1D');
        h.freeze = 0.05;
        h.emitHud();
      }
      if (a.t > 1.2 && !a.res.outcome) boss.expr = 'taunt';
    }
    if (a.t >= ACT_T) {
      this.act = null;
      if (a.res.outcome) {
        this.beginEnding(a.res.outcome);
      } else {
        h.phase = 'ask';
        h.stageT = 0;
        h.qIndex = a.res.state.gateIndex;
        h.emitHud();
      }
    }
  }

  private beginEnding(outcome: 'win' | 'lose'): void {
    const h = this.h;
    const v = h.v;
    this.endOutcome = outcome;
    h.phase = 'ending';
    h.stageT = 0;
    this.twinkleAcc = 0;
    const b = h.stageDef?.boss;
    h.hudLine = outcome === 'win' ? (b?.winLine ?? null) : (b?.loseLine ?? null);
    if (outcome === 'win') {
      this.pose.expr = 'lose';
      h.fx.confetti(v.cx, v.h * 0.4, 90, v.u);
      h.fx.popup('逆襲せいこう！', v.cx, v.h * 0.33, 62 * v.u, '#FDE047', '#B45309', 1.8);
      h.fx.flash('#FBBF24', 0.5);
      h.pop = 1;
    } else {
      this.pose.expr = 'smug';
      h.fx.setDim(0.35);
      h.fx.flash('#EF4444', 0.4);
    }
    h.emitHud();
  }

  private updateEnding(dt: number): void {
    const h = this.h;
    const v = h.v;
    const t = h.stageT;
    if (this.endOutcome === 'win') {
      const kind = h.stageDef?.boss.winType ?? 'flee';
      if (kind === 'flee') {
        this.pose.flee = clamp((t - 0.7) / 1.8, 0, 1);
        this.pose.fleeDir = 1;
        this.pose.reform = 0;
      } else {
        this.pose.reform = clamp((t - 0.3) / 1.6, 0, 1);
        this.twinkleAcc += dt * 14;
        const bg = this.geom();
        while (this.twinkleAcc >= 1) {
          this.twinkleAcc -= 1;
          h.fx.twinkles(bg.x, bg.groundY - 180 * v.u * bg.scale, 1, 200 * v.u * bg.scale, v.u, '#FFF7AE');
        }
      }
      if (t >= END_WIN_T) h.finish('win');
    } else {
      this.pose.lunge = 0.25 + 0.2 * Math.sin(t * 12);
      if (t >= END_LOSE_T) h.finish('lose');
    }
  }

  // ------------------------------------------------------------ 描画

  draw(ctx: CanvasRenderingContext2D): void {
    const h = this.h;
    const inBossScene = h.phase === 'intro' || h.phase === 'ask' || h.phase === 'act' || h.phase === 'ending';
    if (!inBossScene || !h.stageDef) return;
    const bg = this.geom();
    drawBoss(ctx, h.v, {
      kind: h.stageDef.boss.visualKind,
      x: bg.x,
      groundY: bg.groundY,
      scale: bg.scale,
      time: h.time,
      ...this.pose,
      expr: this.pose.expr as BossExpr,
    });
  }
}
