// ランナー場面の入口。ゲート接近・通過判定・演出・ボス城門での 3 問知恵比べまでを司る。
import {
  ROAD_GATE_COUNT,
  BOSS_QUESTION_COUNT,
  type GameState,
  type Side,
  type StageDef,
  type WisdomLevel,
} from '../core/types';
import { answerGate, answerBossQuestion, gateRewardLabel } from '../core/game';
import type { BossAnswerResult } from '../core/types';
import type { InputSource } from '../input/input';
import type { HudInfo, HudQuestion, RunnerCallbacks } from './hudInfo';
import { View, makeView, scaleAt, yAt, clamp, lerp, easeIn, easeOut } from './view';
import { drawBackground, drawCastleGate } from './background';
import { drawGate, GatePass, PASS_FADE } from './gates';
import { drawCrowd, drawBadge, crowdRadiusX, levelColor, MAX_DRAWN } from './crowd';
import { drawBoss, DEFAULT_BOSS_DRAW, BossDraw, BossExpr } from './boss';
import { Effects } from './effects';

// ゲート間隔 11.25 / 速度 2.5 = 4.5 秒。道中 7 ゲート ≒ 30 秒 + ボス戦。
const GATE_FIRST = 12;
const GATE_SPACING = 11.25;
const SPEED = 2.5;
const BOSS_GAP = 16;
const BOSS_STOP_D = 6;
const INTRO_T = 1.5;
const ACT_T = 1.5;
const END_WIN_T = 3.4;
const END_LOSE_T = 3.2;
const DEAD_T = 1.8;

type Phase = 'idle' | 'run' | 'approach' | 'intro' | 'ask' | 'act' | 'ending' | 'dead';

interface Act {
  res: BossAnswerResult;
  t: number;
  impacted: boolean;
  waved: boolean;
}

export class RunnerScene {
  private ctx: CanvasRenderingContext2D;
  private v: View = makeView(360, 640);
  private dpr = 1;
  private state: GameState | null = null;
  private stageDef: StageDef | null = null;
  private phase: Phase = 'idle';
  private stageT = 0;
  private time = 0;
  private travel = 0;
  private crowdX = 0;
  private countDisp = 0;
  private pop = 0;
  private levelGlow = 0;
  private passes = new Map<number, GatePass>();
  private fx = new Effects();
  private freeze = 0;
  private finished = false;
  private hudSig = '';
  private taunts = new Map<number, string>();
  private qIndex = 0; // HUD に出している問題の index
  private hudLine: string | null = null;
  private hudPhase: 'running' | 'bossBattle' = 'running';
  private act: Act | null = null;
  private endOutcome: 'win' | 'lose' = 'lose';
  private boss: Omit<BossDraw, 'kind' | 'x' | 'groundY' | 'scale' | 'time'> = { ...DEFAULT_BOSS_DRAW };
  private bossShown = false;
  private twinkleAcc = 0;
  private unsub: () => void;

  constructor(
    private canvas: HTMLCanvasElement,
    private input: InputSource,
    private cb: RunnerCallbacks,
  ) {
    const c = canvas.getContext('2d');
    if (!c) throw new Error('Canvas 2D is not available');
    this.ctx = c;
    canvas.style.touchAction = 'none';
    canvas.style.userSelect = 'none';
    this.unsub = input.onSide((side) => this.answerBoss(side));
    this.resize();
  }

  dispose(): void {
    this.unsub();
  }

  resize(): void {
    const r = this.canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width || this.canvas.clientWidth || 360));
    const h = Math.max(1, Math.round(r.height || this.canvas.clientHeight || 640));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.v = makeView(w, h);
  }

  start(state: GameState, stage: StageDef): void {
    this.resize();
    this.state = state;
    this.stageDef = stage;
    this.phase = 'run';
    this.stageT = 0;
    this.time = 0;
    this.travel = 0;
    this.crowdX = 0;
    this.countDisp = state.crowd;
    this.pop = 0;
    this.levelGlow = 0;
    this.passes.clear();
    this.fx.reset();
    this.freeze = 0;
    this.finished = false;
    this.hudSig = '';
    this.taunts.clear();
    this.qIndex = state.gateIndex;
    this.hudLine = null;
    this.hudPhase = 'running';
    this.act = null;
    this.boss = { ...DEFAULT_BOSS_DRAW };
    this.bossShown = false;
    this.emitHud();
  }

  stop(): void {
    this.phase = 'idle';
  }

  /** HUD の 2 択ボタン／キーボードからのボス戦の選択 */
  answerBoss(side: Side): void {
    const s = this.state;
    if (this.phase !== 'ask' || !s || s.phase !== 'bossBattle') return;
    const res = answerBossQuestion(s, side);
    this.act = { res, t: 0, impacted: false, waved: false };
    this.phase = 'act';
    this.stageT = 0;
    this.emitHud();
  }

  // ------------------------------------------------------------ 幾何

  private gz(i: number): number {
    return GATE_FIRST + i * GATE_SPACING;
  }
  private bossZ(): number {
    return this.gz(ROAD_GATE_COUNT - 1) + BOSS_GAP;
  }
  private bossGeom(): { x: number; groundY: number; scale: number; head: number } {
    const v = this.v;
    const bd = this.bossZ() - this.travel;
    const scale = scaleAt(bd);
    const groundY = yAt(v, bd);
    return { x: v.cx, groundY, scale, head: groundY - 330 * v.u * scale * 0.72 };
  }

  private chargeP(): number {
    const a = this.act;
    if (!a || a.res.isCorrect === false) return 0;
    const t = a.t;
    if (t < 0.45) return easeIn(t / 0.45);
    if (t < 0.7) return 1;
    return 1 - easeOut(clamp((t - 0.7) / 0.6, 0, 1));
  }

  private crowdPos(): { x: number; y: number; scale: number } {
    const v = this.v;
    const bg = this.bossGeom();
    const p = this.phase === 'act' ? this.chargeP() : 0;
    const y = lerp(v.playerY, bg.groundY + 36 * v.u, p);
    const scale = lerp(1, bg.scale * 1.15, p);
    const hw = (v.halfW0 * (y - v.horizon)) / (v.playerY - v.horizon);
    const n = Math.min(MAX_DRAWN, Math.max(1, this.countDisp));
    const rx = crowdRadiusX(v, scale, n);
    const range = clamp(hw * 0.92 - rx, hw * 0.3, hw * 0.8);
    return { x: v.cx + this.crowdX * range, y, scale };
  }

  // ------------------------------------------------------------ HUD

  private tauntFor(idx: number): string {
    const cached = this.taunts.get(idx);
    if (cached !== undefined) return cached;
    const list = this.stageDef?.boss.taunts ?? [];
    const t = list.length ? list[Math.floor(Math.random() * list.length)] : '';
    this.taunts.set(idx, t);
    return t;
  }

  private hudQuestion(): HudQuestion | null {
    const s = this.state;
    if (!s) return null;
    const showQ =
      this.phase === 'run' || this.phase === 'intro' || this.phase === 'ask' || this.phase === 'act';
    if (!showQ) return null;
    const q = s.questions[this.qIndex];
    if (!q) return null;
    const road = this.qIndex < ROAD_GATE_COUNT;
    return {
      taunt: this.tauntFor(this.qIndex),
      prompt: q.prompt,
      bonus: road && q.difficulty === 'hard',
      rewardLabel: road ? gateRewardLabel(q, this.qIndex) : '',
      left: q.left,
      right: q.right,
    };
  }

  private emitHud(): void {
    const s = this.state;
    if (!s) return;
    const question = this.hudQuestion();
    const inBoss = this.hudPhase === 'bossBattle';
    const boss = inBoss
      ? {
          round: clamp(this.qIndex - ROAD_GATE_COUNT + 1, 1, BOSS_QUESTION_COUNT),
          totalRounds: BOSS_QUESTION_COUNT,
          hp: s.bossHp,
          maxHp: s.bossMaxHp,
        }
      : null;
    const info: HudInfo = {
      phase: this.hudPhase,
      roadProgress: { done: Math.min(ROAD_GATE_COUNT, s.gateIndex), total: ROAD_GATE_COUNT },
      crowd: this.phase === 'dead' ? 0 : s.crowd,
      combo: s.combo,
      wisdomLevel: s.wisdomLevel,
      question,
      boss,
      bossChoiceEnabled: this.phase === 'ask',
      bossLine: this.hudLine,
    };
    const sig = JSON.stringify(info);
    if (sig === this.hudSig) return;
    this.hudSig = sig;
    this.cb.onHud(info);
  }

  // ------------------------------------------------------------ 道中

  private passGate(): void {
    const s = this.state;
    if (!s) return;
    const idx = s.gateIndex;
    const side: Side = this.crowdX < 0 ? 'left' : 'right';
    const res = answerGate(s, side);
    this.state = res.state;
    this.passes.set(idx, { side, correct: res.isCorrect, t: 0 });
    const v = this.v;
    const cp = this.crowdPos();
    this.pop = 1;
    const lvCol = levelColor(res.state.wisdomLevel);
    if (res.isCorrect) {
      const gx = v.cx + (side === 'left' ? -1 : 1) * v.halfW0 * 0.5;
      const gy = yAt(v, 0) - 70 * v.u;
      const n = res.multiplied ? 26 : clamp(Math.round(Math.abs(res.delta) / 1.5), 6, 16);
      this.fx.joinAllies(gx, gy, cp.x, cp.y - 30 * v.u, n, v.u, lvCol);
      this.fx.flash(res.multiplied ? '#FBBF24' : '#10B981', 0.5);
      if (res.multiplied) {
        this.fx.popup('×2!!', cp.x, cp.y - 170 * v.u, 70 * v.u, '#FDE047', '#B45309', 1.4);
        this.fx.confetti(cp.x, cp.y - 60 * v.u, 55, v.u);
        this.fx.twinkles(cp.x, cp.y - 60 * v.u, 14, 200 * v.u, v.u);
      } else {
        this.fx.popup(`+${Math.abs(res.delta)}!`, cp.x, cp.y - 170 * v.u, 52 * v.u, '#34D399', '#065F46');
        this.fx.confetti(cp.x, cp.y - 60 * v.u, 22, v.u);
      }
    } else {
      this.fx.flash('#EF4444', 0.6);
      this.fx.popup(`-${Math.abs(res.delta)}`, cp.x, cp.y - 170 * v.u, 56 * v.u, '#F87171', '#7F1D1D');
      this.fx.burstMen(cp.x, cp.y - 20 * v.u, clamp(Math.abs(res.delta) + 2, 4, 12), v.u, levelColor(s.wisdomLevel));
      this.fx.addShake(12 * v.u);
    }
    if (res.leveledUp) this.levelUpFx(cp.x, cp.y);
    if (res.state.phase === 'gameover') {
      this.phase = 'dead';
      this.stageT = 0;
      this.fx.setDim(0.5);
      this.fx.popup('力つきた…', v.cx, v.h * 0.36, 56 * v.u, '#F87171', '#7F1D1D', 1.6);
      this.fx.burstMen(cp.x, cp.y - 20 * v.u, 16, v.u, '#64748B');
    } else if (res.state.phase === 'bossBattle') {
      this.phase = 'approach';
      this.stageT = 0;
      this.hudPhase = 'bossBattle';
      this.qIndex = res.state.gateIndex;
    } else {
      this.qIndex = res.state.gateIndex;
    }
    this.emitHud();
  }

  private levelUpFx(x: number, y: number): void {
    const v = this.v;
    this.levelGlow = 1;
    this.fx.levelUp(x, y - 30 * v.u, v.u);
    this.fx.popup('知恵アップ！', v.cx, v.h * 0.4, 54 * v.u, '#FDE047', '#92400E', 1.5);
  }

  // ------------------------------------------------------------ 更新

  update(rawDt: number): void {
    let dt = Math.min(Math.max(rawDt, 0), 0.05);
    const s = this.state;
    if (!s || this.phase === 'idle') return;
    if (this.freeze > 0) {
      this.freeze -= dt;
      dt *= 0.08;
    }
    this.time += dt;
    this.stageT += dt;
    this.fx.update(dt);
    this.pop = Math.max(0, this.pop - dt * 4);
    this.levelGlow = Math.max(0, this.levelGlow - dt * 1.2);
    this.boss.hit = Math.max(0, this.boss.hit - dt * 5);
    for (const p of this.passes.values()) p.t += dt;

    if (this.phase === 'run' || this.phase === 'approach') {
      const target = clamp(this.input.axis, -1, 1);
      this.crowdX += (target - this.crowdX) * (1 - Math.exp(-12 * dt));
    } else {
      this.crowdX += (0 - this.crowdX) * (1 - Math.exp(-5 * dt));
    }
    const ramp = clamp(this.time / 0.8, 0.3, 1);

    switch (this.phase) {
      case 'run':
        this.travel += SPEED * ramp * dt;
        if (this.gz(s.gateIndex) - this.travel <= 0) this.passGate();
        break;
      case 'approach': {
        const d = this.bossZ() - this.travel;
        this.travel += SPEED * clamp((d - BOSS_STOP_D) / 3, 0.25, 1) * dt;
        if (this.bossZ() - this.travel <= BOSS_STOP_D + 0.03) this.beginIntro();
        break;
      }
      case 'intro':
        this.boss.appear = clamp(this.stageT / 0.5, 0, 1);
        if (!this.bossShown && this.boss.appear >= 1) {
          this.bossShown = true;
          this.fx.addShake(10 * this.v.u);
        }
        if (this.stageT >= INTRO_T) {
          this.phase = 'ask';
          this.stageT = 0;
          this.hudLine = null;
          this.emitHud();
        }
        break;
      case 'ask':
        this.boss.expr = 'taunt';
        break;
      case 'act':
        this.updateAct(dt);
        break;
      case 'ending':
        this.updateEnding(dt);
        break;
      case 'dead':
        if (this.stageT >= DEAD_T && !this.finished) this.finish('lose');
        break;
    }
    // 人数表示のカウントアップ／ダウン（止まった時点で正確な人数）
    const target = this.phase === 'dead' ? 0 : s.crowd;
    if (this.countDisp < target) this.countDisp = Math.min(target, this.countDisp + Math.max(40, (target - this.countDisp) * 6) * dt);
    else if (this.countDisp > target) this.countDisp = Math.max(target, this.countDisp - Math.max(60, (this.countDisp - target) * 8) * dt);
  }

  private finish(outcome: 'win' | 'lose'): void {
    if (this.finished || !this.state) return;
    this.finished = true;
    this.cb.onFinish(this.state, outcome);
  }

  private beginIntro(): void {
    this.phase = 'intro';
    this.stageT = 0;
    this.boss = { ...DEFAULT_BOSS_DRAW, appear: 0 };
    this.bossShown = false;
    this.hudLine = this.stageDef?.boss.introLine ?? null;
    this.emitHud();
  }

  private updateAct(dt: number): void {
    const a = this.act;
    const s = this.state;
    if (!a || !s) return;
    const v = this.v;
    a.t += dt;
    const bg = this.bossGeom();
    this.boss.recoil = Math.max(0, this.boss.recoil - dt * 1.6);
    this.boss.lunge = Math.max(0, this.boss.lunge - dt * 2.2);
    if (a.res.isCorrect) {
      if (!a.impacted && a.t >= 0.45) {
        a.impacted = true;
        this.state = a.res.state;
        this.freeze = 0.09;
        this.fx.addShake(18 * v.u);
        this.fx.flash('#FBBF24', 0.4);
        this.fx.sparks(bg.x, bg.groundY - 150 * v.u * bg.scale, 22, v.u);
        this.fx.popup(`-${a.res.damage}`, bg.x, bg.head - 20 * v.u, 80 * v.u, '#FDE047', '#B45309', 1.4);
        this.boss.hit = 1;
        this.boss.recoil = 1;
        this.boss.expr = 'hurt';
        this.pop = 1;
        if (a.res.leveledUp) this.levelUpFx(this.crowdPos().x, this.crowdPos().y);
        this.emitHud();
      }
      if (a.impacted && a.t > 1.1 && !a.res.outcome) this.boss.expr = 'taunt';
    } else {
      // ボスの踏み込み → 反撃波 → 群衆が弾け飛ぶ
      if (a.t < 0.3) this.boss.lunge = easeOut(a.t / 0.3);
      if (!a.waved && a.t >= 0.3) {
        a.waved = true;
        this.boss.expr = 'smug';
        this.fx.shockwave(bg.x, bg.groundY - 20 * v.u, this.crowdPos().y - 30 * v.u, v.u);
      }
      if (!a.impacted && a.t >= 0.6) {
        a.impacted = true;
        const cp = this.crowdPos();
        this.state = a.res.state;
        this.fx.flash('#EF4444', 0.6);
        this.fx.addShake(16 * v.u);
        this.fx.burstMen(cp.x, cp.y - 20 * v.u, clamp(a.res.crowdLost, 5, 18), v.u, levelColor(s.wisdomLevel));
        this.fx.popup(`-${a.res.crowdLost}`, cp.x, cp.y - 170 * v.u, 60 * v.u, '#F87171', '#7F1D1D');
        this.freeze = 0.05;
        this.emitHud();
      }
      if (a.t > 1.2 && !a.res.outcome) this.boss.expr = 'taunt';
    }
    if (a.t >= ACT_T) {
      this.act = null;
      if (a.res.outcome) {
        this.beginEnding(a.res.outcome);
      } else {
        this.phase = 'ask';
        this.stageT = 0;
        this.qIndex = a.res.state.gateIndex;
        this.emitHud();
      }
    }
  }

  private beginEnding(outcome: 'win' | 'lose'): void {
    const v = this.v;
    this.endOutcome = outcome;
    this.phase = 'ending';
    this.stageT = 0;
    this.twinkleAcc = 0;
    const b = this.stageDef?.boss;
    this.hudLine = outcome === 'win' ? (b?.winLine ?? null) : (b?.loseLine ?? null);
    if (outcome === 'win') {
      this.boss.expr = 'lose';
      this.fx.confetti(v.cx, v.h * 0.4, 90, v.u);
      this.fx.popup('逆襲せいこう！', v.cx, v.h * 0.33, 62 * v.u, '#FDE047', '#B45309', 1.8);
      this.fx.flash('#FBBF24', 0.5);
      this.pop = 1;
    } else {
      this.boss.expr = 'smug';
      this.fx.setDim(0.35);
      this.fx.flash('#EF4444', 0.4);
    }
    this.emitHud();
  }

  private updateEnding(dt: number): void {
    const v = this.v;
    const t = this.stageT;
    if (this.endOutcome === 'win') {
      const kind = this.stageDef?.boss.winType ?? 'flee';
      if (kind === 'flee') {
        this.boss.flee = clamp((t - 0.7) / 1.8, 0, 1);
        this.boss.fleeDir = 1;
        this.boss.reform = 0;
      } else {
        this.boss.reform = clamp((t - 0.3) / 1.6, 0, 1);
        this.twinkleAcc += dt * 14;
        const bg = this.bossGeom();
        while (this.twinkleAcc >= 1) {
          this.twinkleAcc -= 1;
          this.fx.twinkles(bg.x, bg.groundY - 180 * v.u * bg.scale, 1, 200 * v.u * bg.scale, v.u, '#FFF7AE');
        }
      }
      if (t >= END_WIN_T) this.finish('win');
    } else {
      this.boss.lunge = 0.25 + 0.2 * Math.sin(t * 12);
      if (t >= END_LOSE_T) this.finish('lose');
    }
  }

  // ------------------------------------------------------------ 描画

  render(): void {
    const ctx = this.ctx;
    const v = this.v;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, v.w, v.h);
    ctx.save();
    const sh = this.fx.shakeOffset();
    ctx.translate(sh.x, sh.y);
    drawBackground(ctx, v, this.travel, this.time, this.stageDef?.index ?? 1);
    const s = this.state;
    if (s && this.phase !== 'idle') this.renderWorld(ctx, v, s);
    ctx.restore();
    this.fx.drawFlash(ctx, v);
  }

  private renderWorld(ctx: CanvasRenderingContext2D, v: View, s: GameState): void {
    const bd = this.bossZ() - this.travel;
    // ボス城門
    if (bd < 50) drawCastleGate(ctx, v, bd + 2.5);
    // ボス
    const inBossScene = this.phase === 'intro' || this.phase === 'ask' || this.phase === 'act' || this.phase === 'ending';
    if (inBossScene && this.stageDef) {
      const bg = this.bossGeom();
      drawBoss(ctx, v, {
        kind: this.stageDef.boss.visualKind,
        x: bg.x,
        groundY: bg.groundY,
        scale: bg.scale,
        time: this.time,
        ...this.boss,
        expr: this.boss.expr as BossExpr,
      });
    }
    // ゲート（奥から手前へ）
    const first = Math.max(0, s.gateIndex - 1);
    const last = Math.min(ROAD_GATE_COUNT - 1, s.gateIndex + 4);
    for (let j = last; j >= first; j--) {
      const q = s.questions[j];
      if (!q) continue;
      const d = this.gz(j) - this.travel;
      const pass = this.passes.get(j) ?? null;
      if (d > 45 || (pass && pass.t >= PASS_FADE) || (!pass && d < -1)) continue;
      drawGate(ctx, v, q, pass ? Math.max(d, 0) : d, pass, this.time, {
        reward: gateRewardLabel(q, j),
        bonus: q.difficulty === 'hard',
      });
    }
    // 群衆
    if (this.phase !== 'dead') {
      const cp = this.crowdPos();
      const shown = Math.min(MAX_DRAWN, this.countDisp);
      const level: WisdomLevel = s.wisdomLevel;
      const moving = this.phase === 'run' || this.phase === 'approach' || (this.phase === 'act' && this.chargeP() > 0);
      const speed = moving ? 1 : this.phase === 'ending' && this.endOutcome === 'win' ? 1.8 : 0.7;
      drawCrowd(ctx, v, cp.x, cp.y, cp.scale, shown, this.time, speed, level, {
        glow: this.levelGlow,
        fade: this.phase === 'ending' && this.endOutcome === 'lose' ? 1 : 0,
      });
      if (this.countDisp > 0.5) {
        drawBadge(ctx, v, cp.x, cp.y, cp.scale, shown, Math.round(this.countDisp), this.pop, level);
      }
    }
    this.fx.drawParticles(ctx);
    this.fx.drawPopups(ctx);
  }
}
