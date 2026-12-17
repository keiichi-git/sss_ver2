// ランナー場面の入口。ゲート接近・通過判定・演出・ボス城門での 3 問知恵比べまでを司る。
import {
  ROAD_GATE_COUNT,
  type GameState,
  type Side,
  type StageDef,
} from '../core/types';
import { followAxis } from '../core/dragControl';
import { FOLLOW_RATE, FOLLOW_MAX_SPEED } from '../data/controls';
import { answerGate, isFeverActive, DASH_SPEED, roadGatesOf } from '../core/game';
import { gimmickExtraPower, gravityMoveMultiplier, isDarknessDebuff, roadSpeedMultiplier } from '../core/debuffs';
import { endlessScaling } from '../core/endless';
import { buildRoadGimmicks } from '../core/gimmicks';
import type { InputSource } from '../input/input';
import type { RunnerCallbacks } from './hudInfo';
import { View, makeView, clamp } from './view';
import { getRenderTheme } from './theme';
import { drawBackground, drawCastleGate } from './background';
import { getBackground } from './assets';
import type { GatePass } from './gates';
import { RoadGimmickRunner } from './roadGimmickRunner';
import { crowdPosition, TameController, RunnerAmbience, stepCountDisp, drawFeverEdges, drawSpeedLines, drawGateRow, drawCrowdLayer } from './runnerEffects';
import { HudEmitter, measureSafeTop } from './runnerHud';
import { dispatchGateFx, gateResultFx, deadFx, openingBurstFx } from './runnerOverlays';
import { setLeaderClone } from './crowd';
import { BossBattle, type BattleHost, type Phase } from './bossBattle';
import { Effects } from './effects';
import { OpeningCutin } from './opening';
import { sound } from '../audio/sound';
import { crowdAlphaTarget, gateExtraOffset, stepCrowdAlpha } from '../core/pacing';

// ゲート間隔 11.25 / 速度 2.5 = 4.5 秒。道中 7 ゲート ≒ 30 秒 + ボス戦。
const GATE_FIRST = 12;
const GATE_SPACING = 11.25;
const SPEED = 2.5;
const BOSS_GAP = 16;
const BOSS_STOP_D = 6;
const DEAD_T = 1.8;
/** 道中ランナーの進行オーケストレーター。ボス戦の演出は BossBattle に委譲する。 */
export class RunnerScene implements BattleHost {
  private ctx: CanvasRenderingContext2D;
  v: View = makeView(360, 640);
  private dpr = 1;
  state: GameState | null = null;
  stageDef: StageDef | null = null;
  phase: Phase = 'idle';
  stageT = 0;
  time = 0;
  private travel = 0;
  private amb = new RunnerAmbience(); // ダッシュ／革命フィーバー／土埃の演出ミックス
  private activeFade = 1; // 今のゲートの選択肢文字のフェードイン 0〜1
  private crowdX = 0;
  private countDisp = 0;
  pop = 0;
  private levelGlow = 0;
  private passes = new Map<number, GatePass>();
  fx = new Effects();
  freeze = 0;
  private tame = new TameController(); // 人数増減のタメ／ヒットストップ（dt ベース）
  private badgeKind: 'up' | 'down' | null = null;
  private badgeT = 0;
  private finished = false;
  private hud: HudEmitter;
  private road = new RoadGimmickRunner();
  /** ゲート文字と重なる距離での群衆・リーダーの不透明度（core/pacing） */
  private crowdAlpha = 1;
  qIndex = 0; // HUD に出している問題の index
  hudLine: string | null = null;
  private hudPhase: 'running' | 'bossBattle' = 'running';
  private battle = new BossBattle(this);
  private opening = new OpeningCutin();
  private unsub: () => void;
  private unsubTap: () => void;

  constructor(
    private canvas: HTMLCanvasElement,
    readonly input: InputSource,
    private cb: RunnerCallbacks,
  ) {
    const c = canvas.getContext('2d');
    if (!c) throw new Error('Canvas 2D is not available');
    this.ctx = c;
    this.hud = new HudEmitter((info) => cb.onHud(info));
    canvas.style.touchAction = 'none';
    canvas.style.userSelect = 'none';
    this.unsub = input.onSide((side) => this.answerBoss(side));
    this.unsubTap = input.onTap(() => this.skipOpening());
    this.resize();
  }

  dispose(): void {
    this.unsub();
    this.unsubTap();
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

  playerName = '';

  start(state: GameState, stage: StageDef, playerName: string = ''): void {
    this.playerName = playerName;
    this.bossSnap = null;
    this.resize();
    this.state = state;
    this.stageDef = stage;
    this.phase = 'opening';
    this.opening.start(stage, playerName);
    sound.setUrgency(0);
    sound.setBgmMode({ fever: false, ultimate: false });
    sound.stopBgm();
    sound.se('bossIntro');
    this.stageT = 0;
    this.time = 0;
    this.travel = 0;
    this.amb.reset();
    this.activeFade = 1;
    this.input.consumeDashLatch();
    this.crowdX = 0;
    this.countDisp = state.crowd;
    this.pop = 0;
    this.levelGlow = 0;
    this.passes.clear();
    this.fx.reset();
    this.freeze = 0;
    this.tame.reset();
    this.badgeKind = null;
    this.badgeT = 0;
    this.finished = false;
    this.hud.reset();
    this.road.reset(buildRoadGimmicks(stage.index, Math.random, state.layout, (state.endless ? endlessScaling(state.endless.wave).gimmickBonus : 0) + gimmickExtraPower(state.debuff), true));
    this.crowdAlpha = 1;
    this.qIndex = state.gateIndex;
    this.hudLine = null;
    this.hudPhase = 'running';
    this.battle.reset();
    this.emitHud();
  }

  /** アイテム使用などで進行中の状態を差し替える（人数表示は自然に追従） */
  patchState(fn: (s: GameState) => GameState): void {
    if (!this.state) return;
    this.state = fn(this.state);
    this.hud.invalidate();
    this.emitHud();
  }

  /** 画面中央付近に短い演出テキストを出す（アイテム使用など） */
  announce(text: string, color = '#FDE047', stroke = '#92400E'): void {
    const cp = this.crowdPos();
    this.fx.popup(text, cp.x, cp.y - 190 * this.v.u, 40 * this.v.u, color, stroke, 1.5);
    this.fx.pulseRing(cp.x, cp.y - 30 * this.v.u, this.v.u, color);
  }

  private bossSnap: GameState | null = null;

  /** ボス戦に入った瞬間の GameState（蘇生で「ボス戦の直前」へ戻すため）。道中で力尽きた場合は null */
  bossSnapshot(): GameState | null {
    return this.state?.phase === 'gameover' ? this.bossSnap : null;
  }

  /** ボス戦の直前（群衆・コンボなどボス到達時点）から再開する */
  startAtBoss(state: GameState, stage: StageDef, playerName: string = ''): void {
    this.start(state, stage, playerName);
    this.opening.skip();
    this.phase = 'approach';
    this.travel = Math.max(0, this.bossZ() - BOSS_STOP_D - 3);
    this.hudPhase = 'bossBattle';
    this.qIndex = state.gateIndex;
    this.bossSnap = state;
    sound.setBgmMode({ fever: false });
    sound.playBgm('boss', getRenderTheme().bgmTheme);
    this.emitHud();
  }

  /** 進行中の GameState（撤退時の集計用） */
  currentState(): GameState | null {
    return this.state;
  }

  stop(): void {
    this.phase = 'idle';
    sound.setUrgency(0);
  }

  /** 開幕カットインのスキップ（タップ／クリック／Space／Enter）。即ランナー開始 */
  skipOpening(): void {
    if (this.phase !== 'opening') return;
    this.opening.skip();
    this.endOpening();
  }

  private endOpening(): void {
    this.phase = 'run';
    sound.playBgm('road', getRenderTheme().bgmTheme);
    sound.se('crowdRally');
    this.time = 0;
    this.crowdX = 0;
    this.emitHud();
  }

  /** ⏩ボタンを出してよいか（道中の走行中のみ） */
  canDash(): boolean {
    return this.phase === 'run';
  }

  /** HUD の 2 択ボタン／キーボードからのボス戦の選択 */
  answerBoss(side: Side): void {
    this.battle.answer(side);
  }

  /** 今のラウンドの道中ゲート数（通常 7／エンドレス 5） */
  private get roads(): number {
    return this.state ? roadGatesOf(this.state) : ROAD_GATE_COUNT;
  }

  private gz(i: number): number {
    return GATE_FIRST + i * GATE_SPACING + gateExtraOffset(i, this.road.zoneGates);
  }
  private bossZ(): number {
    return this.gz(this.roads - 1) + BOSS_GAP;
  }
  bossDistance(): number {
    return this.bossZ() - this.travel;
  }

  crowdPos(): { x: number; y: number; scale: number } {
    return crowdPosition(this.v, this.battle.geom(), this.phase === 'act' ? this.battle.chargeP() : 0, this.countDisp, this.crowdX);
  }

  emitHud(): void {
    const s = this.state;
    if (!s) return;
    const { stageDef, playerName, roads, qIndex, hudPhase, hudLine, phase } = this;
    this.hud.emit({ state: s, stageDef, playerName, roads, qIndex, hudPhase, hudLine, phase, inZone: !!this.road.zone, bossTimer: () => this.battle.bossTimer() });
  }

  // ------------------------------------------------------------ 道中

  private passGate(): void {
    const s = this.state;
    if (!s) return;
    const idx = s.gateIndex;
    const side: Side = this.crowdX < 0 ? 'left' : 'right';
    const dashed = this.phase === 'run' && this.input.dash;
    this.input.consumeDashLatch(); // 上フリックのダッシュは「次のゲートを通過するまで」
    const res = answerGate(s, side, { dashed });
    this.state = res.state;
    if (res.state.phase === 'running') this.road.begin(this, idx, this.gz(idx));
    this.activeFade = 0;
    this.passes.set(idx, { side, correct: res.isCorrect, t: 0 });
    const cp = this.crowdPos();
    this.pop = 1;
    const fatal = res.state.phase === 'gameover';
    const release = gateResultFx(this, res, side, cp, s.wisdomLevel);
    dispatchGateFx(this, res, cp, release);
    sound.setBgmMode({ fever: isFeverActive(res.state.combo) });
    if (fatal) {
      sound.stopBgm();
      this.phase = 'dead';
      this.stageT = 0;
      deadFx(this, cp);
    } else if (res.state.phase === 'bossBattle') {
      this.bossSnap = res.state;
      this.phase = 'approach';
      sound.setBgmMode({ fever: false });
      sound.playBgm('boss', getRenderTheme().bgmTheme);
      this.stageT = 0;
      this.hudPhase = 'bossBattle';
      this.qIndex = res.state.gateIndex;
    } else {
      this.qIndex = res.state.gateIndex;
    }
    this.emitHud();
  }

  private updateZone(dt: number): void {
    if (!this.road.update(this, dt, this.travel, this.crowdX)) return;
    this.activeFade = 0;
    this.emitHud();
  }

  /** 人数増減のタメ。gain=光が集まる軽いスロー／loss=ヒットストップ。終了時に release（湧き出し・吹き飛び）を実行 */
  startTame(kind: 'gain' | 'loss', dur: number, release: () => void): void {
    this.tame.start(kind, dur, release);
  }

  kickBadge(kind: 'up' | 'down'): void {
    this.badgeKind = kind;
    this.badgeT = 1;
    this.pop = 1;
  }

  /** 吹き出し（煽り）の下端 y。DOM の HUD 実測（canvas 座標）。ポップアップの重なり回避に使う */
  safeTop = 0;
  private safeAcc = 0;

  /** ボス戦ポップアップのレーン y。吹き出し下端 + 0.035h を起点に h の割合で下へ */
  lane(frac: number): number {
    return this.safeTop + this.v.h * (0.035 + frac);
  }

  levelUpFx(x: number, y: number): void {
    const v = this.v;
    this.levelGlow = 1;
    sound.se('evolve');
    this.fx.levelUp(x, y - 30 * v.u, v.u);
    // 吹き出し直下の最上段レーン（ボス戦の他のポップアップと縦にぶつからない位置）
    this.fx.popup('知恵アップ！', v.cx, this.lane(0.02), 44 * v.u, '#FDE047', '#92400E', 1.3);
  }

  // ------------------------------------------------------------ 更新

  update(rawDt: number): void {
    let dt = Math.min(Math.max(rawDt, 0), 0.05);
    const s = this.state;
    if (!s || this.phase === 'idle') return;
    const tamed = this.tame.step(dt);
    if (tamed !== null) dt = tamed;
    else if (this.freeze > 0) {
      this.freeze -= dt;
      dt *= 0.08;
    }
    this.badgeT = Math.max(0, this.badgeT - dt * 2.2);
    this.safeAcc -= dt;
    if (this.safeAcc <= 0) {
      this.safeAcc = 0.25;
      this.safeTop = measureSafeTop(this.canvas, this.v.h);
    }
    this.time += dt;
    this.stageT += dt;
    this.fx.update(dt);
    this.pop = Math.max(0, this.pop - dt * 4);
    this.levelGlow = Math.max(0, this.levelGlow - dt * 1.2);
    this.battle.tick(dt);
    for (const p of this.passes.values()) p.t += dt;

    if (this.phase === 'run' || this.phase === 'approach') {
      const target = clamp(this.input.axis, -1, 1);
      const gm = gravityMoveMultiplier(this.state?.debuff);
      this.crowdX = followAxis(this.crowdX, target, dt, FOLLOW_RATE * gm, FOLLOW_MAX_SPEED * gm);
    } else {
      this.crowdX += (0 - this.crowdX) * (1 - Math.exp(-5 * dt));
    }
    const ramp = clamp(this.time / 0.8, 0.3, 1);
    // ダッシュ（道中の走行中だけ有効。ボス戦移行以降は無効）
    const dashing = this.phase === 'run' && this.input.dash;
    this.amb.updateDash(dashing, dt);
    if (this.phase !== 'run') this.input.consumeDashLatch();
    this.activeFade = Math.min(1, this.activeFade + dt * 2.5);
    const gd = this.phase === 'run' && s.gateIndex < this.roads ? this.gz(s.gateIndex) - this.travel : Infinity;
    this.crowdAlpha = stepCrowdAlpha(this.crowdAlpha, crowdAlphaTarget(gd), dt);
    const feverOn = (this.phase === 'run' || this.phase === 'approach') && isFeverActive(s.combo);
    this.amb.updateFever(feverOn, dt, () => {
      const v = this.v;
      const cp = this.crowdPos();
      this.fx.twinkles(cp.x, cp.y - 50 * v.u, 1, 140 * v.u * cp.scale + 60 * v.u, v.u, '#FDE047');
    });

    this.battle.update(dt);
    switch (this.phase) {
      case 'opening':
        this.opening.update(
          dt,
          () => openingBurstFx(this),
          () => this.endOpening(),
        );
        break;
      case 'run':
        this.travel += SPEED * roadSpeedMultiplier(this.state?.debuff) * ramp * (1 + (DASH_SPEED - 1) * this.amb.dashMix) * dt;
        this.amb.updateDust(dt, () => {
          const cp = this.crowdPos();
          this.fx.dust(cp.x, cp.y + 4 * this.v.u, 1, this.v.u);
        });
        this.updateZone(dt);
        if (this.phase === 'run' && this.gz(s.gateIndex) - this.travel <= 0) this.passGate();
        break;
      case 'approach': {
        const d = this.bossZ() - this.travel;
        this.travel += SPEED * clamp((d - BOSS_STOP_D) / 3, 0.25, 1) * dt;
        if (this.bossZ() - this.travel <= BOSS_STOP_D + 0.03) this.battle.beginIntro();
        break;
      }
      case 'dead':
        if (this.stageT >= DEAD_T && !this.finished) this.finish('lose');
        break;
    }
    // 人数表示のカウントアップ／ダウン（止まった時点で正確な人数）
    const target = this.phase === 'dead' ? 0 : s.crowd;
    if (!this.tame.active) this.countDisp = stepCountDisp(this.countDisp, target, dt); // タメ中は据え置き（解放と同時にカウント開始）
  }

  finish(outcome: 'win' | 'lose'): void {
    if (this.finished || !this.state) return;
    this.finished = true;
    this.cb.onFinish(this.state, outcome);
  }

  // ------------------------------------------------------------ 描画

  render(): void {
    setLeaderClone(!!this.state?.itemFx?.scroll);
    const ctx = this.ctx;
    const v = this.v;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, v.w, v.h);
    ctx.save();
    const sh = this.fx.shakeOffset();
    ctx.translate(sh.x, sh.y);
    drawBackground(ctx, v, this.travel, this.time, this.stageDef?.index ?? 1);
    const s = this.state;
    this.drawDarkness(ctx, v, s);
    if (s && this.phase !== 'idle') this.renderWorld(ctx, v, s);
    ctx.restore();
    this.fx.drawFlash(ctx, v);
  }

  /** 暗闇デバフ：リーダー中心のランタン光だけ残して背景を暗く覆う（ゲート文字・HUD・バッジは上に描くので常に鮮明）。打ち砕くと 0.4 秒でパッと明るく */
  private darkMix = 0;
  private drawDarkness(ctx: CanvasRenderingContext2D, v: View, s: GameState | null): void {
    const on = !!s && isDarknessDebuff(s.debuff) && (this.phase === 'run' || this.phase === 'approach');
    const target = on ? 1 : 0;
    const rate = on ? 0.08 : 0.25; // 消えるときは速く
    this.darkMix += (target - this.darkMix) * rate;
    if (this.darkMix < 0.01) return;
    const cp = this.crowdPos();
    const cy = cp.y - 40 * v.u;
    const r = Math.max(v.w, v.h) * 0.42;
    const g = ctx.createRadialGradient(cp.x, cy, r * 0.12, cp.x, cy, r);
    g.addColorStop(0, 'rgba(8,10,28,0)');
    g.addColorStop(0.55, `rgba(8,10,28,${0.45 * this.darkMix})`);
    g.addColorStop(1, `rgba(8,10,28,${0.72 * this.darkMix})`);
    ctx.save();
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, v.w, v.h);
    ctx.restore();
  }

  private renderWorld(ctx: CanvasRenderingContext2D, v: View, s: GameState): void {
    const bd = this.bossZ() - this.travel;
    // ボス城門
    if (bd < 50 && !getBackground()) drawCastleGate(ctx, v, bd + 2.5);
    // ボス
    this.battle.draw(ctx);
    // 奥のギミック（ゲートの向こう側）→ ゲート → 手前のギミック → 群衆
    drawGateRow(ctx, v, s, {
      travel: this.travel,
      time: this.time,
      passes: this.passes,
      roads: this.roads,
      gateZ: (i) => this.gz(i),
      activeFade: this.activeFade,
      zoneActive: !!this.road.zone,
      beforeCurrent: () => {
        if (this.phase === 'run' && s.phase === 'running') this.road.renderPreview(ctx, v, s, this.gz(s.gateIndex), this.travel, this.time);
      },
    });
    this.road.render(ctx, v, this.travel, this.time);
    // 群衆
    if (this.phase !== 'dead' && this.phase !== 'opening') {
      const moving = this.phase === 'run' || this.phase === 'approach' || (this.phase === 'act' && this.battle.chargeP() > 0);
      drawCrowdLayer(ctx, v, s, {
        cp: this.crowdPos(),
        countDisp: this.countDisp,
        time: this.time,
        speed: moving ? 1 : this.phase === 'ending' && this.battle.winning ? 1.8 : 0.7,
        level: s.wisdomLevel,
        glow: this.levelGlow,
        fade: this.phase === 'ending' && !this.battle.winning ? 1 : 0,
        dash: this.amb.dashMix > 0.5,
        fever: this.amb.feverMix,
        alpha: this.crowdAlpha,
        badge: { kind: this.badgeKind, t: this.badgeT, pop: this.pop, countDisp: this.countDisp, time: this.time },
      });
    }
    this.battle.drawAlly(ctx);
    if (this.phase === 'opening') {
      this.opening.draw(ctx, v, this.time, Math.round(this.countDisp), s.wisdomLevel);
    }
    if (this.amb.dashMix > 0.02) drawSpeedLines(ctx, v, this.amb.dashMix, this.time);
    if (this.amb.feverMix > 0.01) drawFeverEdges(ctx, v, this.amb.feverMix, this.time);
    this.fx.drawParticles(ctx);
    this.fx.drawPopups(ctx);
  }
}
