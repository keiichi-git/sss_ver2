// ランナー場面の入口。ゲート接近・通過判定・演出・ボス突撃までを司る。
import type { Difficulty, GamePhase, GameState, Side } from '../core/types';
import { answerGate, resolveBoss } from '../core/game';
import type { InputSource } from '../input/input';
import { View, makeView, scaleAt, yAt, clamp, lerp, easeIn, easeOut } from './view';
import { drawBackground } from './background';
import { drawGate, GatePass, PASS_FADE } from './gates';
import { drawCrowd, drawBadge, MAX_DRAWN } from './crowd';
import { drawBoss } from './boss';
import { Effects } from './effects';

export interface HudInfo {
  gateIndex: number;
  total: number;
  combo: number;
  crowd: number;
  phase: GamePhase;
  question: { prompt: string; subject: string; difficulty: Difficulty } | null;
}
export interface RunnerCallbacks {
  onHud(info: HudInfo): void;
  onFinish(state: GameState): void;
}

// ゲート間隔 12 / 速度 2.4 = 約 5 秒。10 ゲート + ボス戦で 60 秒前後。
const GATE_FIRST = 14;
const GATE_SPACING = 12;
const SPEED = 2.4;
const BOSS_GAP = 20;
const BOSS_STOP_D = 5;
const CHARGE_T = 0.9;
const END_WAIT = 1.6;

type Stage = 'idle' | 'run' | 'bossApproach' | 'charge' | 'clash' | 'end' | 'dead';

export class RunnerScene {
  private ctx: CanvasRenderingContext2D;
  private v: View = makeView(360, 640);
  private dpr = 1;
  private state: GameState | null = null;
  private stage: Stage = 'idle';
  private stageT = 0;
  private time = 0;
  private travel = 0;
  private crowdX = 0;
  private shownF = 0;
  private pop = 0;
  private passes = new Map<number, GatePass>();
  private fx = new Effects();
  private hudSig = '';
  private resolved: GameState | null = null;
  private crowdStart = 0;
  private loss = 0;
  private lost = 0;
  private clashDur = 2;
  private hit = 0;
  private defeat = 0;
  private sparkAcc = 0;
  private finished = false;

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
    this.resize();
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

  start(state: GameState): void {
    this.resize();
    this.state = state;
    this.stage = 'run';
    this.stageT = 0;
    this.time = 0;
    this.travel = 0;
    this.crowdX = 0;
    this.shownF = 0;
    this.pop = 0;
    this.passes.clear();
    this.fx.reset();
    this.hudSig = '';
    this.resolved = null;
    this.hit = 0;
    this.defeat = 0;
    this.finished = false;
    this.emitHud(state.crowd);
  }

  stop(): void {
    this.stage = 'idle';
  }

  private gz(i: number): number {
    return GATE_FIRST + i * GATE_SPACING;
  }
  private bossZ(): number {
    return this.gz((this.state?.questions.length ?? 10) - 1) + BOSS_GAP;
  }

  private crowdPos(): { x: number; y: number; scale: number } {
    const v = this.v;
    let y = v.playerY;
    let scale = 1;
    let xk = this.crowdX * 0.78;
    if (this.stage === 'charge' || this.stage === 'clash' || this.stage === 'end') {
      const bossY = yAt(v, BOSS_STOP_D);
      const bs = scaleAt(BOSS_STOP_D);
      const p = this.stage === 'charge' ? easeIn(clamp(this.stageT / CHARGE_T, 0, 1)) : 1;
      y = lerp(v.playerY, bossY + 6 * v.u, p);
      scale = lerp(1, bs * 1.1, p);
      xk = lerp(xk, 0, p);
    }
    const hw = (v.halfW0 * (y - v.horizon)) / (v.playerY - v.horizon);
    return { x: v.cx + xk * hw, y, scale };
  }

  private displayCrowd(): number {
    const s = this.state;
    if (!s) return 0;
    if (this.stage === 'charge') return this.crowdStart;
    if (this.stage === 'clash') return Math.max(0, this.crowdStart - Math.floor(this.lost));
    if (this.stage === 'end' && this.resolved) return this.resolved.crowd;
    return s.crowd;
  }

  private emitHud(crowd: number): void {
    const s = this.state;
    if (!s) return;
    const q = s.phase === 'running' ? s.questions[s.gateIndex] : undefined;
    const sig = `${s.gateIndex}|${s.combo}|${crowd}|${s.phase}`;
    if (sig === this.hudSig) return;
    this.hudSig = sig;
    this.cb.onHud({
      gateIndex: s.gateIndex,
      total: s.questions.length,
      combo: s.combo,
      crowd,
      phase: s.phase,
      question: q ? { prompt: q.prompt, subject: q.subject, difficulty: q.difficulty } : null,
    });
  }

  private passGate(): void {
    const s = this.state;
    if (!s) return;
    const idx = s.gateIndex;
    const side: Side = this.crowdX < 0 ? 'left' : 'right';
    const res = answerGate(s, side);
    this.state = res.state;
    this.passes.set(idx, { side, correct: res.isCorrect, t: 0 });
    const cp = this.crowdPos();
    const v = this.v;
    this.pop = 1;
    if (res.isCorrect) {
      this.fx.flash('#10B981', 0.55);
      if (res.multiplied) {
        this.fx.popup('×2!!', cp.x, cp.y - 150 * v.u, 64 * v.u, '#FDE047', '#B45309', 1.3);
        this.fx.confetti(cp.x, cp.y - 40 * v.u, 50, v.u);
      } else {
        this.fx.popup(`+${Math.abs(res.delta)}!`, cp.x, cp.y - 150 * v.u, 48 * v.u, '#34D399', '#065F46');
        this.fx.confetti(cp.x, cp.y - 40 * v.u, 22, v.u);
      }
    } else {
      this.fx.flash('#EF4444', 0.6);
      this.fx.popup(`-${Math.abs(res.delta)}`, cp.x, cp.y - 150 * v.u, 52 * v.u, '#F87171', '#7F1D1D');
      this.fx.burstMen(cp.x, cp.y - 20 * v.u, clamp(Math.abs(res.delta) + 2, 4, 10), v.u);
      this.fx.addShake(12 * v.u);
      this.shownF = Math.min(this.shownF, Math.min(MAX_DRAWN, res.state.crowd));
    }
    if (res.state.phase === 'gameover') {
      this.stage = 'dead';
      this.stageT = 0;
    } else if (res.state.phase === 'boss') {
      this.stage = 'bossApproach';
      this.stageT = 0;
    }
  }

  update(rawDt: number): void {
    const dt = Math.min(Math.max(rawDt, 0), 0.05);
    const s = this.state;
    if (!s || this.stage === 'idle') return;
    this.time += dt;
    this.stageT += dt;
    this.fx.update(dt);
    this.pop = Math.max(0, this.pop - dt * 4);
    this.hit = Math.max(0, this.hit - dt * 5);
    for (const p of this.passes.values()) p.t += dt;

    if (this.stage === 'run' || this.stage === 'bossApproach') {
      const target = clamp(this.input.axis, -1, 1);
      this.crowdX += (target - this.crowdX) * (1 - Math.exp(-12 * dt));
    }
    const ramp = clamp(this.time / 0.8, 0.3, 1);

    switch (this.stage) {
      case 'run':
        this.travel += SPEED * ramp * dt;
        if (this.gz(s.gateIndex) - this.travel <= 0) this.passGate();
        break;
      case 'bossApproach': {
        const d = this.bossZ() - this.travel;
        this.travel += SPEED * clamp((d - BOSS_STOP_D) / 3, 0.2, 1) * dt;
        if (this.bossZ() - this.travel <= BOSS_STOP_D + 0.03) this.beginCharge();
        break;
      }
      case 'charge':
        if (this.stageT >= CHARGE_T) {
          this.stage = 'clash';
          this.stageT = 0;
        }
        break;
      case 'clash':
        this.updateClash(dt);
        break;
      case 'end':
        if (this.defeat > 0 || this.resolved?.phase === 'cleared') this.defeat = clamp(this.defeat + dt * 1.2, 0, 1);
        this.finish(END_WAIT, this.resolved);
        break;
      case 'dead':
        this.finish(1.4, this.state);
        break;
    }
    this.shownF = Math.min(this.shownF + dt * 45, Math.min(MAX_DRAWN, this.displayCrowd()));
    if (this.shownF > Math.min(MAX_DRAWN, this.displayCrowd())) this.shownF = Math.min(MAX_DRAWN, this.displayCrowd());
    this.emitHud(this.displayCrowd());
  }

  private finish(wait: number, st: GameState | null): void {
    if (this.stageT < wait || this.finished || !st) return;
    this.finished = true;
    this.cb.onFinish(st);
  }

  private beginCharge(): void {
    const s = this.state;
    if (!s) return;
    this.resolved = resolveBoss(s);
    this.crowdStart = s.crowd;
    this.loss = Math.min(s.crowd, s.bossHp);
    this.lost = 0;
    this.clashDur = 1.2 + 1.4 * clamp(this.loss / Math.max(1, s.bossHp), 0, 1);
    this.stage = 'charge';
    this.stageT = 0;
    this.fx.flash('#FBBF24', 0.3);
  }

  private updateClash(dt: number): void {
    const v = this.v;
    const p = clamp(this.stageT / this.clashDur, 0, 1);
    this.lost = this.loss * easeOut(p);
    this.sparkAcc += dt * 40;
    const cp = this.crowdPos();
    while (this.sparkAcc >= 1) {
      this.sparkAcc -= 1;
      this.fx.sparks(cp.x + (Math.random() - 0.5) * 80 * v.u, cp.y - 80 * v.u, 1, v.u);
    }
    if (Math.random() < dt * 8) this.hit = 1;
    this.fx.addShake(5 * v.u);
    if (p >= 1) {
      this.lost = this.loss;
      this.stage = 'end';
      this.stageT = 0;
      const win = this.resolved?.phase === 'cleared';
      const bx = v.cx;
      const by = yAt(v, BOSS_STOP_D) - 160 * v.u * scaleAt(BOSS_STOP_D) * 2;
      if (win) {
        this.defeat = 0.001;
        this.fx.confetti(bx, by, 80, v.u);
        this.fx.popup('撃破！', v.cx, v.h * 0.35, 70 * v.u, '#FDE047', '#B45309', 1.6);
        this.fx.flash('#FBBF24', 0.5);
      } else {
        this.fx.popup('力つきた…', v.cx, v.h * 0.35, 56 * v.u, '#F87171', '#7F1D1D', 1.6);
        this.fx.flash('#EF4444', 0.5);
      }
    }
  }

  render(): void {
    const ctx = this.ctx;
    const v = this.v;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, v.w, v.h);
    ctx.save();
    const sh = this.fx.shakeOffset();
    ctx.translate(sh.x, sh.y);
    drawBackground(ctx, v, this.travel, this.time);
    const s = this.state;
    if (s && this.stage !== 'idle') {
      this.renderWorld(ctx, v, s);
    }
    ctx.restore();
    this.fx.drawFlash(ctx, v);
  }

  private renderWorld(ctx: CanvasRenderingContext2D, v: View, s: GameState): void {
    // ボス（最奥）
    const bd = this.bossZ() - this.travel;
    if (bd < 45) {
      const lostNow = this.stage === 'clash' || this.stage === 'end' ? this.lost : 0;
      drawBoss(ctx, v, {
        x: v.cx,
        groundY: yAt(v, bd),
        scale: scaleAt(bd),
        hp: s.bossHp - Math.floor(lostNow),
        maxHp: s.bossHp,
        time: this.time,
        hit: this.hit,
        defeat: this.defeat,
        laugh: this.stage === 'end' && this.resolved?.phase !== 'cleared',
      });
    }
    // ゲート（奥から手前へ）
    const first = Math.max(0, s.gateIndex - 1);
    const last = Math.min(s.questions.length - 1, s.gateIndex + 4);
    for (let j = last; j >= first; j--) {
      const d = this.gz(j) - this.travel;
      const pass = this.passes.get(j) ?? null;
      if (d > 45 || (pass && pass.t >= PASS_FADE)) continue;
      // 通過済みは群衆ライン(d=0)に留めて短時間で消す(群衆の手前には出さない)
      drawGate(ctx, v, s.questions[j], pass ? Math.max(d, 0) : d, pass, this.time);
    }
    // 群衆
    const cp = this.crowdPos();
    const count = this.displayCrowd();
    const moving = this.stage === 'run' || this.stage === 'bossApproach' || this.stage === 'charge';
    const speed = moving ? 1 : this.stage === 'clash' ? 1.6 : 0.3;
    const shown = this.stage === 'dead' ? 0 : this.shownF;
    drawCrowd(ctx, v, cp.x, cp.y, cp.scale, shown, this.time, speed);
    if (this.stage !== 'dead' && !(this.stage === 'end' && count <= 0)) {
      drawBadge(ctx, v, cp.x, cp.y, cp.scale, shown, count, this.pop);
    }
    this.fx.drawParticles(ctx);
    this.fx.drawPopups(ctx);
  }
}
