// ボス戦の演出状態管理：登場 → 3 問知恵比べ（突撃／反撃）→ 逃亡・改心・挑発の決着。
// 道中ランナーの進行（RunnerScene）とは分離し、Phase 2 の SE フック等を差し込みやすくする。
import type { BossAnswerResult, GameState, Side, StageDef } from '../core/types';
import { answerBossQuestion } from '../core/game';
import { formatBossLine } from '../core/lines';
import { View, scaleAt, yAt, clamp, easeIn, easeOut, roundRect, outlinedText, fitSize, FONT } from './view';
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
  readonly playerName: string;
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
  startTame(kind: 'gain' | 'loss', dur: number, release: () => void): void;
  kickBadge(kind: 'up' | 'down'): void;
  emitHud(): void;
  finish(outcome: 'win' | 'lose'): void;
}

export class BossBattle {
  private act: Act | null = null;
  private endOutcome: 'win' | 'lose' = 'lose';
  private pose: BossPose = { ...DEFAULT_BOSS_DRAW };
  private shown = false;
  private twinkleAcc = 0;
  private bubbleT = 0;

  constructor(private h: BattleHost) {}

  reset(): void {
    this.act = null;
    this.pose = { ...DEFAULT_BOSS_DRAW };
    this.shown = false;
    this.bubbleT = 0;
  }

  get winning(): boolean {
    return this.endOutcome === 'win';
  }

  /** 毎フレーム：被弾フラッシュの減衰（全フェーズ共通） */
  tick(dt: number): void {
    this.pose.hit = Math.max(0, this.pose.hit - dt * 5);
    this.bubbleT = Math.max(0, this.bubbleT - dt);
    this.pose.brace = Math.max(0, this.pose.brace - dt * 1.5);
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
    h.hudLine = h.stageDef ? formatBossLine(h.stageDef.boss.introLine, h.playerName) : null;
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
        const res = a.res;
        boss.hit = 1;
        boss.recoil = res.capped ? 0.3 : 1;
        boss.expr = 'hurt';
        fx.flash('#FBBF24', 0.4);
        fx.pain(0.6);
        fx.sparks(bg.x, bg.groundY - 150 * v.u * bg.scale, 22, v.u);
        h.emitHud();
        // ガツン！とヒットストップ → 解放で相打ちの吹き飛び
        h.startTame('loss', res.capped ? 0.14 : 0.1, () => {
          const g = this.geom();
          const p = h.crowdPos();
          fx.addShake(res.capped ? 26 * v.u : 22 * v.u);
          fx.dust(g.x, g.groundY, 8, v.u);
          fx.popup(`-${res.damage}`, g.x, g.head - 20 * v.u, 80 * v.u, '#FDE047', '#B45309', 1.4);
          if (res.crowdLost > 0) {
            fx.burstMen(p.x, p.y - 20 * v.u, clamp(res.crowdLost, 5, 22), v.u, levelColor(s.wisdomLevel));
            fx.popup(`-${res.crowdLost}`, p.x, p.y - 170 * v.u, 62 * v.u, '#F87171', '#7F1D1D', 1.3);
            h.kickBadge('down');
          }
          h.pop = 1;
          if (res.capped) {
            // 踏ん張り：ボスがこらえて衝撃波
            boss.expr = 'smug';
            boss.recoil = 0.25;
            boss.lunge = 0.5;
            this.bubbleT = 1.1;
            boss.brace = 1;
            fx.shockwave(g.x, g.groundY - 20 * v.u, p.y - 30 * v.u, v.u);
            fx.pulseRing(g.x, g.groundY - 120 * v.u * g.scale, v.u, '#F87171', 200);
          }
          if (res.leveledUp) h.levelUpFx(p.x, p.y);
        });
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
        const lost = a.res.crowdLost;
        fx.flash('#EF4444', 0.6);
        fx.pain(1);
        h.emitHud();
        h.startTame('loss', 0.16, () => {
          fx.addShake(30 * v.u);
          fx.burstMen(cp.x, cp.y - 20 * v.u, clamp(lost, 6, 24), v.u, levelColor(s.wisdomLevel));
          fx.popup(`-${lost}`, cp.x, cp.y - 170 * v.u, 66 * v.u, '#F87171', '#7F1D1D', 1.3);
          h.kickBadge('down');
        });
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
    h.hudLine = b ? formatBossLine(outcome === 'win' ? b.winLine : b.loseLine, h.playerName) : null;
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
    if (this.bubbleT > 0) this.drawBubble(ctx, bg.x, bg.head - 10 * h.v.u);
  }

  /** 踏ん張りの吹き出し */
  private drawBubble(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    const v = this.h.v;
    const text = 'ぐぬぬっ…まだ倒れんぞ！';
    const t = this.bubbleT;
    const size = fitSize(ctx, text, v.w * 0.66, 30 * v.u);
    ctx.save();
    ctx.globalAlpha = Math.min(1, t * 4);
    const k = 1 + 0.15 * Math.max(0, t - 0.9) * 10;
    ctx.font = `900 ${size}px ${FONT}`;
    const bw = ctx.measureText(text).width + size * 1.2;
    const bh = size * 1.7;
    const bx = clamp(x, bw / 2 + 6, v.w - bw / 2 - 6);
    const by = Math.max(bh + 6, y - size * 1.2);
    ctx.translate(bx, by);
    ctx.scale(k, k);
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#B91C1C';
    ctx.lineWidth = Math.max(3, size * 0.12);
    roundRect(ctx, -bw / 2, -bh, bw, bh, size * 0.5);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-size * 0.4, -2);
    ctx.lineTo(0, size * 0.7);
    ctx.lineTo(size * 0.3, -2);
    ctx.closePath();
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.stroke();
    outlinedText(ctx, text, 0, -bh / 2, size, '#B91C1C', '#FFFFFF');
    ctx.restore();
  }
}
