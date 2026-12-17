// ランナー場面の入口。ゲート接近・通過判定・演出・ボス城門での 3 問知恵比べまでを司る。
import {
  ROAD_GATE_COUNT,
  BOSS_QUESTION_COUNT,
  type GameState,
  type Side,
  type StageDef,
  type WisdomLevel,
} from '../core/types';
import { followAxis } from '../core/dragControl';
import { FOLLOW_RATE, FOLLOW_MAX_SPEED } from '../data/controls';
import { answerGate, gateRewardLabel, multiplierText, isFeverActive, DASH_SPEED, roadGatesOf } from '../core/game';
import { darknessTextVisibility, gimmickExtraPower, gravityMoveMultiplier, isDarknessDebuff, isHackingDebuff, roadSpeedMultiplier } from '../core/debuffs';
import { endlessScaling } from '../core/endless';
import { buildRoadGimmicks, resolveGimmickHit, gimmickHit } from '../core/gimmicks';
import type { RoadGimmick } from '../core/types';
import { genreLabel } from '../data/genres';
import { hasSelection } from '../core/genreSel';
import type { InputSource } from '../input/input';
import type { HudInfo, HudQuestion, RunnerCallbacks } from './hudInfo';
import { View, makeView, yAt, clamp, lerp } from './view';
import { getRenderTheme } from './theme';
import { drawBackground, drawCastleGate } from './background';
import { getBackground } from './assets';
import { drawCyberNoise, drawGate, GatePass, PASS_FADE } from './gates';
import { drawGimmick, drawSmashedGuard } from './gimmicks';
import { drawCrowd, setLeaderClone, drawShieldBarrier, drawBadge, badgeCenterY, crowdRadiusX, levelColor, MAX_DRAWN } from './crowd';
import { BossBattle, type BattleHost, type Phase } from './bossBattle';
import { Effects } from './effects';
import { OpeningCutin } from './opening';
import { formatBossLine } from '../core/lines';
import { sound } from '../audio/sound';
import { DEFAULT_REVENGE_TAUNTS } from '../data/revengeLines';
import { GIMMICK_LEAD, crowdAlphaTarget, gateExtraOffset, stepCrowdAlpha } from '../core/pacing';

// ゲート間隔 11.25 / 速度 2.5 = 4.5 秒。道中 7 ゲート ≒ 30 秒 + ボス戦。
const GATE_FIRST = 12;
const GATE_SPACING = 11.25;
const SPEED = 2.5;
const BOSS_GAP = 16;
const BOSS_STOP_D = 6;
const DEAD_T = 1.8;
/** アクション区間：ゲート通過 → ギミックが手前に迫る距離（GIMMICK_LEAD, core/pacing）→ 通過後の余韻（world 単位） */
const ZONE_TAIL = 0.9;
/** ゲート通過前にギミックを先行描画し始める距離とフェードイン幅（ゲートの向こう側に待っている表現） */
const PREVIEW_FAR = 42;
const PREVIEW_FADE = 6;
const dashedLabel = (dashed: boolean): string => (dashed ? '💥突破！' : '💪押し勝ち！');

interface ActiveZone {
  startTravel: number;
  items: RoadGimmick[];
  done: Set<string>;
  hit: Set<string>;
  smashed: { g: RoadGimmick; t: number }[];
  t: number;
}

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
  private feverMix = 0; // 革命フィーバー演出の強さ 0〜1（スムージング）
  private feverAcc = 0; // キラキラ粒子の発生タイマー
  private dashMix = 0; // ダッシュ演出の強さ 0〜1（スムージング）
  private activeFade = 1; // 今のゲートの選択肢文字のフェードイン 0〜1
  private crowdX = 0;
  private countDisp = 0;
  pop = 0;
  private levelGlow = 0;
  private passes = new Map<number, GatePass>();
  fx = new Effects();
  freeze = 0;
  // 人数増減のタメ／ヒットストップ（dt ベース）
  private tameT = 0;
  private tameKind: 'gain' | 'loss' = 'gain';
  private tameRelease: (() => void) | null = null;
  private badgeKind: 'up' | 'down' | null = null;
  private badgeT = 0;
  private dustAcc = 0;
  private finished = false;
  private hudSig = '';
  private taunts = new Map<number, string>();
  private gimmicks: RoadGimmick[] = [];
  private zoneGates: number[] = [];
  /** ゲート文字と重なる距離での群衆・リーダーの不透明度（core/pacing） */
  private crowdAlpha = 1;
  private zone: ActiveZone | null = null;
  qIndex = 0; // HUD に出している問題の index
  hudLine: string | null = null;
  private hudPhase: 'running' | 'bossBattle' = 'running';
  private battle = new BossBattle(this);
  private opening = new OpeningCutin();
  private unsub: () => void;
  private unsubTap: () => void;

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
  private dashSfx = false;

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
    this.dashSfx = false;
    this.stageT = 0;
    this.time = 0;
    this.travel = 0;
    this.dashMix = 0;
    this.feverMix = 0;
    this.feverAcc = 0;
    this.activeFade = 1;
    this.input.consumeDashLatch();
    this.crowdX = 0;
    this.countDisp = state.crowd;
    this.pop = 0;
    this.levelGlow = 0;
    this.passes.clear();
    this.fx.reset();
    this.freeze = 0;
    this.tameT = 0;
    this.tameRelease = null;
    this.badgeKind = null;
    this.badgeT = 0;
    this.finished = false;
    this.hudSig = '';
    this.taunts.clear();
    this.gimmicks = buildRoadGimmicks(stage.index, Math.random, state.layout, (state.endless ? endlessScaling(state.endless.wave).gimmickBonus : 0) + gimmickExtraPower(state.debuff), true);
    this.zoneGates = this.gimmicks.map((g) => g.afterGateIndex);
    this.crowdAlpha = 1;
    this.zone = null;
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
    this.hudSig = '';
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

  // ------------------------------------------------------------ 幾何

  /** 今のラウンドの道中ゲート数（通常 7／エンドレス 5） */
  private get roads(): number {
    return this.state ? roadGatesOf(this.state) : ROAD_GATE_COUNT;
  }

  private gz(i: number): number {
    return GATE_FIRST + i * GATE_SPACING + gateExtraOffset(i, this.zoneGates);
  }
  private bossZ(): number {
    return this.gz(this.roads - 1) + BOSS_GAP;
  }
  bossDistance(): number {
    return this.bossZ() - this.travel;
  }

  crowdPos(): { x: number; y: number; scale: number } {
    const v = this.v;
    const bg = this.battle.geom();
    const p = this.phase === 'act' ? this.battle.chargeP() : 0;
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
    const boss = this.stageDef?.boss;
    const q = this.state?.questions[idx];
    let t: string;
    if (boss && q?.isRevenge) {
      // 🔥リベンジ問題：専用の煽り
      const list = boss.revengeTaunts?.length ? boss.revengeTaunts : DEFAULT_REVENGE_TAUNTS;
      t = list[Math.floor(Math.random() * list.length)] ?? '';
    } else if (boss && q && this.state && idx < this.roads && q.difficulty === 'hard') {
      // ⚡弱点突きゲート：弱点を狙い撃ちするセリフ
      const w = this.state.weakness;
      t = !hasSelection(w) ? boss.allWeaknessLine : boss.weaknessLine.replace('{w}', genreLabel(this.state.course, w));
    } else {
      const list = boss?.taunts ?? [];
      t = list.length ? list[Math.floor(Math.random() * list.length)] : '';
    }
    t = formatBossLine(t, this.playerName);
    this.taunts.set(idx, t);
    return t;
  }

  private hudQuestion(): HudQuestion | null {
    const s = this.state;
    if (!s) return null;
    // approach / intro（ボス接近・登場演出）中は問題も選択肢も出さない。ask に入った瞬間に出す
    if (this.zone) return null; // アクション区間は問題を出さず視界を空ける
    const showQ = this.phase === 'run' || this.phase === 'ask' || this.phase === 'act';
    if (!showQ) return null;
    const q = s.questions[this.qIndex];
    if (!q) return null;
    const road = this.qIndex < this.roads;
    return {
      isRevenge: q.isRevenge === true,
      isStretch: q.isStretch === true,
      taunt: this.tauntFor(this.qIndex),
      prompt: q.prompt,
      bonus: road && q.difficulty === 'hard',
      ribbon: road && q.difficulty === 'hard' ? `⚡弱点突き ×${multiplierText(s.weakness)} / ÷${multiplierText(s.weakness)}！` : '',
      rewardLabel: road ? gateRewardLabel(q, this.qIndex, s.weakness) : '',
      left: q.left,
      right: q.right,
      ...(s.itemFx?.magnify ? { magnify: q.correctSide } : {}),
    };
  }

  emitHud(): void {
    const s = this.state;
    if (!s) return;
    const question = this.hudQuestion();
    const inBoss = this.hudPhase === 'bossBattle';
    const boss = inBoss
      ? {
          round: clamp(this.qIndex - this.roads + 1, 1, BOSS_QUESTION_COUNT),
          totalRounds: BOSS_QUESTION_COUNT,
          hp: s.bossHp,
          maxHp: s.bossMaxHp,
        }
      : null;
    const info: HudInfo = {
      phase: this.hudPhase,
      roadProgress: { done: Math.min(this.roads, s.gateIndex), total: this.roads },
      crowd: this.phase === 'dead' ? 0 : s.crowd,
      combo: s.combo,
      wisdomLevel: s.wisdomLevel,
      question,
      boss,
      bossChoiceEnabled: this.phase === 'ask',
      bossLine: this.hudLine,
      bossTimer: this.hudPhase === 'bossBattle' ? this.battle.bossTimer() : null,
      ...(s.endless ? { endlessWave: s.endless.wave } : {}),
      ...(s.debuff ? { debuff: s.debuff } : {}),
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
    const dashed = this.phase === 'run' && this.input.dash;
    this.input.consumeDashLatch(); // 上フリックのダッシュは「次のゲートを通過するまで」
    const res = answerGate(s, side, { dashed });
    this.state = res.state;
    if (res.state.phase === 'running') this.beginZone(idx);
    this.activeFade = 0;
    this.passes.set(idx, { side, correct: res.isCorrect, t: 0 });
    const v = this.v;
    const cp = this.crowdPos();
    this.pop = 1;
    const lvCol = levelColor(res.state.wisdomLevel);
    const fatal = res.state.phase === 'gameover';
    const release = (): void => {
      if (res.isCorrect) {
        sound.se(res.multiplied ? 'gateWeak' : 'gateCorrect', res.state.combo);
        const gx = v.cx + (side === 'left' ? -1 : 1) * v.halfW0 * 0.5;
        const gy = yAt(v, 0) - 70 * v.u;
        const n = res.multiplied ? 30 : clamp(Math.round(Math.abs(res.delta) / 1.2), 8, 20);
        this.fx.joinAllies(gx, gy, cp.x, cp.y - 30 * v.u, n, v.u, lvCol);
        this.fx.pulseRing(cp.x, cp.y - 30 * v.u, v.u, res.multiplied ? '#FDE047' : '#34D399');
        this.fx.flash(res.multiplied ? '#FBBF24' : '#10B981', 0.5);
        this.kickBadge('up');
        if (res.multiplied) {
          this.fx.popup(res.bonusLabel ?? '×2!!', cp.x, cp.y - 170 * v.u, 70 * v.u, '#FDE047', '#B45309', 1.4);
          this.fx.confetti(cp.x, cp.y - 60 * v.u, 55, v.u);
          this.fx.twinkles(cp.x, cp.y - 60 * v.u, 14, 200 * v.u, v.u);
        } else {
          this.fx.popup(`+${Math.abs(res.delta)}!`, cp.x, cp.y - 170 * v.u, 52 * v.u, '#34D399', '#065F46');
          this.fx.confetti(cp.x, cp.y - 60 * v.u, 22, v.u);
        }
        if (res.dashed && res.dashBonus > 0) {
          this.fx.popup(`${getRenderTheme().dashBonusLabel} +${res.dashBonus}!`, cp.x, cp.y - 118 * v.u, 40 * v.u, '#FDE047', '#B45309', 1.3);
          this.fx.twinkles(cp.x, cp.y - 60 * v.u, 8, 160 * v.u, v.u);
        }
      } else if (res.shieldBlocked) {
        this.guardFx(cp.x, cp.y);
      } else {
        sound.se('gateWrong');
        this.fx.flash('#EF4444', 0.6);
        this.kickBadge('down');
        if (res.bonusLabel) {
          // ⚡弱点突きを外した：大ダメージの緊張感（÷2... / ÷1.5...）
          this.fx.popup(res.bonusLabel, cp.x, cp.y - 170 * v.u, 70 * v.u, '#F87171', '#7F1D1D', 1.5);
          this.fx.burstMen(cp.x, cp.y - 20 * v.u, 20, v.u, levelColor(s.wisdomLevel));
          this.fx.addShake(30 * v.u);
          if (res.dashed) this.fx.popup('💥早とちり!', cp.x, cp.y - 118 * v.u, 38 * v.u, '#FCA5A5', '#7F1D1D', 1.3);
        } else if (res.dashed) {
          this.fx.popup(`💥早とちり -${Math.abs(res.delta)}!`, cp.x, cp.y - 170 * v.u, 52 * v.u, '#F87171', '#7F1D1D', 1.4);
          this.fx.burstMen(cp.x, cp.y - 20 * v.u, clamp(Math.abs(res.delta) + 2, 5, 16), v.u, levelColor(s.wisdomLevel));
          this.fx.addShake(26 * v.u);
        } else {
          this.fx.popup(`-${Math.abs(res.delta)}`, cp.x, cp.y - 170 * v.u, 56 * v.u, '#F87171', '#7F1D1D');
          this.fx.burstMen(cp.x, cp.y - 20 * v.u, clamp(Math.abs(res.delta) + 2, 5, 14), v.u, levelColor(s.wisdomLevel));
          this.fx.addShake(20 * v.u);
        }
      }
      if (res.revengeCleared) {
        sound.se('revenge');
        const rl = res.revengeBonus > 0 ? `🔥リベンジ成功！ +${res.revengeBonus}` : '🔥リベンジ成功！';
        this.fx.popup(rl, v.cx, v.h * 0.22, Math.min(40 * v.u, (v.w * 0.9) / (rl.length + 1.5)), '#FDBA74', '#9A3412', 1.3);
        this.fx.twinkles(v.cx, v.h * 0.22, 10, 200 * v.u, v.u, '#FB923C');
      }
      if (res.isCorrect && res.feverBonus > 0) {
        this.fx.popup(`+${res.feverBonus}!`, cp.x + 70 * v.u, cp.y - 215 * v.u, 44 * v.u, '#FBBF24', '#92400E', 1.3);
      }
      if (res.feverStarted) {
        sound.se('fever');
        const label = getRenderTheme().feverLabel ?? '革命フィーバー！';
        this.fx.popup(`🔥${label}`, v.cx, v.h * 0.3, Math.min(58 * v.u, (v.w * 0.8) / (label.length + 1.5)), '#FDE047', '#B45309', 0.85);
        this.fx.twinkles(v.cx, v.h * 0.3, 14, 260 * v.u, v.u, '#FDE047');
        this.fx.pulseRing(cp.x, cp.y - 30 * v.u, v.u, '#FBBF24', 170);
      }
      if (res.leveledUp) this.levelUpFx(cp.x, cp.y);
    };
    if (fatal) {
      release();
    } else if (res.isCorrect) {
      this.fx.gather(cp.x, cp.y - 40 * v.u, res.multiplied ? 22 : 12, 110 * v.u, res.multiplied ? 0.16 : 0.09, v.u, res.multiplied ? '#FDE047' : '#86EFAC');
      this.startTame('gain', res.multiplied ? 0.16 : 0.09, release);
    } else if (res.shieldBlocked) {
      release();
    } else {
      this.fx.pain(res.bonusLabel ? 1 : 0.8);
      this.startTame('loss', res.bonusLabel ? 0.16 : 0.1, release);
    }
    sound.setBgmMode({ fever: isFeverActive(res.state.combo) });
    if (fatal) {
      sound.stopBgm();
      this.phase = 'dead';
      this.stageT = 0;
      this.fx.setDim(0.5);
      this.fx.popup('力つきた…', v.cx, v.h * 0.36, 56 * v.u, '#F87171', '#7F1D1D', 1.6);
      this.fx.burstMen(cp.x, cp.y - 20 * v.u, 16, v.u, '#64748B');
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

  /** まもりの盾が割れてガードした演出（SE フック: shieldGuard） */
  private guardFx(x: number, y: number): void {
    sound.se('shieldGuard');
    const v = this.v;
    this.fx.flash('#38BDF8', 0.5);
    this.fx.burstMen(x, y - 40 * v.u, 14, v.u, '#7DD3FC');
    this.fx.twinkles(x, y - 60 * v.u, 12, 160 * v.u, v.u, '#7DD3FC');
    this.fx.popup('🛡️ガード！', x, y - 170 * v.u, 60 * v.u, '#7DD3FC', '#0C4A6E', 1.4);
    this.kickBadge('up');
  }

  // ------------------------------------------------------------ 道中ギミック

  private beginZone(gateIdx: number): void {
    const items = this.gimmicks.filter((g) => g.afterGateIndex === gateIdx);
    if (!items.length) return;
    this.zone = { startTravel: this.gz(gateIdx), items, done: new Set(), hit: new Set(), smashed: [], t: 0 };
    const v = this.v;
    this.fx.popup('突破せよ！', v.cx, v.h * 0.2, 50 * v.u, '#FDE047', '#92400E', 1.3);
    this.emitHud();
  }

  private gimmickD(z: ActiveZone): number {
    return z.startTravel + GIMMICK_LEAD - this.travel;
  }

  private updateZone(dt: number): void {
    const z = this.zone;
    const s = this.state;
    if (!z || !s) return;
    z.t += dt;
    for (const m of z.smashed) m.t += dt;
    const d = this.gimmickD(z);
    if (d <= 0) {
      for (const g of z.items) {
        if (z.done.has(g.id)) continue;
        z.done.add(g.id);
        if (this.state?.phase !== 'running' || !gimmickHit(this.crowdX, g)) continue;
        z.hit.add(g.id);
        this.hitGimmick(z, g);
        if (this.phase === 'dead') return;
      }
    }
    if (d < -ZONE_TAIL) {
      this.zone = null;
      this.activeFade = 0;
      this.emitHud();
    }
  }

  /** ギミックに接触（SE フック: guardSmash / hitObstacle / villagerJoin / shieldGet） */
  private hitGimmick(z: ActiveZone, g: RoadGimmick): void {
    const s = this.state;
    if (!s) return;
    const dashed = this.phase === 'run' && this.input.dash;
    const res = resolveGimmickHit(s, g, { dashed, feverActive: isFeverActive(s.combo) });
    this.state = res.state;
    // 上スワイプ突撃は道中ギミック接触で解除（判定・ボーナス処理の「後」に解除する）。ボタン/キー長押しは継続
    this.input.consumeDashLatch();
    const v = this.v;
    const cp = this.crowdPos();
    const lvCol = levelColor(s.wisdomLevel);
    const top = cp.y - 170 * v.u;
    const fever = isFeverActive(s.combo);
    if (res.kind === 'villager') {
      sound.se('villager');
      this.fx.joinAllies(cp.x + (g.lane || 1) * 40 * v.u, cp.y - 80 * v.u, cp.x, cp.y - 30 * v.u, clamp(g.power, 6, 14), v.u, lvCol);
      this.fx.popup(`+${res.delta}!`, cp.x, top, 52 * v.u, '#34D399', '#065F46');
      this.fx.pulseRing(cp.x, cp.y - 30 * v.u, v.u, '#34D399');
      this.kickBadge('up');
    } else if (res.kind === 'treasure') {
      sound.se('shieldGet');
      this.fx.popup('🎁お宝ゲット！', cp.x, top, 46 * v.u, '#FDE047', '#92400E', 1.3);
      this.fx.twinkles(cp.x, cp.y - 60 * v.u, 14, 170 * v.u, v.u, '#FDE047');
      this.fx.pulseRing(cp.x, cp.y - 30 * v.u, v.u, '#FBBF24');
      this.kickBadge('up');
    } else if (res.kind === 'shield') {
      sound.se(res.shieldGained ? 'shieldGet' : 'villager');
      if (res.shieldGained) {
        this.fx.popup('🛡️まもりの盾！', cp.x, top, 46 * v.u, '#7DD3FC', '#0C4A6E', 1.3);
        this.fx.twinkles(cp.x, cp.y - 60 * v.u, 14, 170 * v.u, v.u, '#7DD3FC');
      } else {
        this.fx.popup(`🛡️+${res.delta}!`, cp.x, top, 46 * v.u, '#34D399', '#065F46', 1.2);
        this.fx.joinAllies(cp.x, cp.y - 90 * v.u, cp.x, cp.y - 30 * v.u, 8, v.u, lvCol);
      }
      this.fx.pulseRing(cp.x, cp.y - 30 * v.u, v.u, '#38BDF8');
      this.kickBadge('up');
    } else if (res.shieldBlocked) {
      this.guardFx(cp.x, cp.y);
      if (res.smashed) z.smashed.push({ g, t: 0 });
    } else if (res.smashed) {
      sound.se(g.kind === 'guard' ? (dashed ? 'guardSmash' : 'guardWin') : 'barricadeSmash');
      z.smashed.push({ g, t: 0 });
      if (fever) {
        this.fx.popup('💥粉砕！', cp.x, top - 50 * v.u, 60 * v.u, '#FBBF24', '#92400E', 1.2);
        this.fx.twinkles(cp.x, cp.y - 60 * v.u, 10, 150 * v.u, v.u, '#FDE047');
      } else this.fx.popup(dashedLabel(dashed), cp.x, top - 50 * v.u, 56 * v.u, '#FDE047', '#B45309', 1.3);
      if (res.delta < 0) this.fx.popup(`${res.delta}`, cp.x, top, 44 * v.u, '#F87171', '#7F1D1D');
      this.fx.confetti(cp.x, cp.y - 60 * v.u, dashed || fever ? 30 : 14, v.u);
      this.fx.addShake((dashed || fever ? 22 : 14) * v.u);
      if (dashed || fever) this.freeze = 0.12; // 軽いヒットストップ
      this.fx.burstMen(cp.x, cp.y - 20 * v.u, clamp(-res.delta + 2, 4, 12), v.u, lvCol);
      this.kickBadge('down');
    } else {
      // 障害物ヒット／衛兵に押し負け
      sound.se('barricadeHit');
      this.fx.flash('#EF4444', 0.55);
      this.fx.pain(0.8);
      this.fx.addShake(24 * v.u);
      this.fx.popup(`${res.delta}`, cp.x, top, 56 * v.u, '#F87171', '#7F1D1D');
      this.fx.burstMen(cp.x, cp.y - 20 * v.u, clamp(-res.delta + 2, 5, 16), v.u, lvCol);
      this.kickBadge('down');
      this.startTame('loss', 0.1, () => undefined);
    }
    if (res.state.phase === 'gameover') {
      sound.stopBgm();
      this.phase = 'dead';
      this.stageT = 0;
      this.zone = null;
      this.fx.setDim(0.5);
      this.fx.popup('力つきた…', v.cx, v.h * 0.36, 56 * v.u, '#F87171', '#7F1D1D', 1.6);
      this.fx.burstMen(cp.x, cp.y - 20 * v.u, 16, v.u, '#64748B');
    }
    this.emitHud();
  }

  private renderGimmicks(ctx: CanvasRenderingContext2D, v: View): void {
    const z = this.zone;
    if (!z) return;
    const d = this.gimmickD(z);
    const fadeIn = 1; // 通過前から先行描画済みなので、通過後に出現し直さない
    for (const g of z.items) {
      const smash = z.smashed.find((m) => m.g.id === g.id);
      if (smash) {
        drawSmashedGuard(ctx, v, g, 0.2, smash.t, fadeIn);
        continue;
      }
      if (z.hit.has(g.id)) continue; // 当たって消えた
      const alpha = fadeIn * clamp(1 + d / 2, 0, 1);
      drawGimmick(ctx, v, g, d, { time: this.time, alpha, roll: this.time * 7 });
    }
  }

  /** ゲート通過前に、現在のゲートの向こう側に待つギミックを奥行き位置に先行描画する（当たり判定は通過後） */
  private renderGimmickPreview(ctx: CanvasRenderingContext2D, v: View, s: GameState): void {
    if (this.phase !== 'run' || s.phase !== 'running' || this.zone) return;
    const idx = s.gateIndex;
    const items = this.gimmicks.filter((g) => g.afterGateIndex === idx);
    if (!items.length) return;
    const d = this.gz(idx) + GIMMICK_LEAD - this.travel;
    const alpha = clamp((PREVIEW_FAR - d) / PREVIEW_FADE, 0, 1);
    if (alpha <= 0) return;
    for (const g of items) drawGimmick(ctx, v, g, d, { time: this.time, alpha, roll: this.time * 7 });
  }

  /** 人数増減のタメ。gain=光が集まる軽いスロー／loss=ヒットストップ。終了時に release（湧き出し・吹き飛び）を実行 */
  startTame(kind: 'gain' | 'loss', dur: number, release: () => void): void {
    this.flushTame();
    this.tameKind = kind;
    this.tameT = dur;
    this.tameRelease = release;
  }

  private flushTame(): void {
    const r = this.tameRelease;
    this.tameRelease = null;
    this.tameT = 0;
    if (r) r();
  }

  kickBadge(kind: 'up' | 'down'): void {
    this.badgeKind = kind;
    this.badgeT = 1;
    this.pop = 1;
  }

  /** 吹き出し（煽り）の下端 y。DOM の HUD 実測（canvas 座標）。ポップアップの重なり回避に使う */
  safeTop = 0;
  private safeAcc = 0;

  private measureSafeTop(): void {
    const row = typeof document !== 'undefined' ? document.getElementById('taunt-row') : null;
    const r = this.canvas.getBoundingClientRect();
    let bottom = 0.27 * this.v.h;
    if (row && r.height > 0) {
      const rr = row.getBoundingClientRect();
      if (rr.height > 0) bottom = ((rr.bottom - r.top) / r.height) * this.v.h;
    }
    this.safeTop = Math.max(bottom, 0.2 * this.v.h);
  }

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
    if (this.tameRelease) {
      this.tameT -= dt;
      if (this.tameT <= 0) this.flushTame();
      else dt *= this.tameKind === 'loss' ? 0.02 : 0.25;
    } else if (this.freeze > 0) {
      this.freeze -= dt;
      dt *= 0.08;
    }
    this.badgeT = Math.max(0, this.badgeT - dt * 2.2);
    this.safeAcc -= dt;
    if (this.safeAcc <= 0) {
      this.safeAcc = 0.25;
      this.measureSafeTop();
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
    if (dashing && !this.dashSfx) sound.se('dash');
    this.dashSfx = dashing;
    if (this.phase !== 'run') this.input.consumeDashLatch();
    this.dashMix = clamp(this.dashMix + (dashing ? 1 : -1) * dt * 8, 0, 1);
    this.activeFade = Math.min(1, this.activeFade + dt * 2.5);
    const gd = this.phase === 'run' && s.gateIndex < this.roads ? this.gz(s.gateIndex) - this.travel : Infinity;
    this.crowdAlpha = stepCrowdAlpha(this.crowdAlpha, crowdAlphaTarget(gd), dt);
    const feverOn = (this.phase === 'run' || this.phase === 'approach') && isFeverActive(s.combo);
    this.feverMix = clamp(this.feverMix + (feverOn ? 1 : -1) * dt * 3, 0, 1);
    if (feverOn) {
      this.feverAcc -= dt;
      if (this.feverAcc <= 0) {
        this.feverAcc = 0.14;
        const v = this.v;
        const cp = this.crowdPos();
        this.fx.twinkles(cp.x, cp.y - 50 * v.u, 1, 140 * v.u * cp.scale + 60 * v.u, v.u, '#FDE047');
      }
    }

    this.battle.update(dt);
    switch (this.phase) {
      case 'opening':
        this.opening.update(
          dt,
          () => {
            const v = this.v;
            this.fx.flash('#FDE047', 0.35);
            this.fx.addShake(8 * v.u);
            this.fx.confetti(v.cx, v.h * 0.7, 40, v.u);
          },
          () => this.endOpening(),
        );
        break;
      case 'run':
        this.travel += SPEED * roadSpeedMultiplier(this.state?.debuff) * ramp * (1 + (DASH_SPEED - 1) * this.dashMix) * dt;
        this.dustAcc += dt * (9 + 12 * this.dashMix);
        while (this.dustAcc >= 1) {
          this.dustAcc -= 1;
          const cp = this.crowdPos();
          this.fx.dust(cp.x, cp.y + 4 * this.v.u, 1, this.v.u);
        }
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
    if (this.tameRelease) {
      // タメ中は表示人数を据え置き（解放と同時にカウント開始）
    } else if (this.countDisp < target) this.countDisp = Math.min(target, this.countDisp + Math.max(40, (target - this.countDisp) * 6) * dt);
    else if (this.countDisp > target) this.countDisp = Math.max(target, this.countDisp - Math.max(60, (this.countDisp - target) * 8) * dt);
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

  /** バッジの弾み（増加：緑〜金で大きく弾む）／震え（減少：赤くブルッ）を ctx 変換で付与 */
  private drawBadgeFx(
    ctx: CanvasRenderingContext2D,
    cp: { x: number; y: number; scale: number },
    shown: number,
    level: WisdomLevel,
  ): void {
    const v = this.v;
    const k = this.badgeKind;
    const t = this.badgeT;
    const px = cp.x;
    const py = badgeCenterY(v, cp.y, cp.scale, shown, this.pop); // バッジ中心の支点
    if (!k || t <= 0) {
      drawBadge(ctx, v, cp.x, cp.y, cp.scale, shown, Math.round(this.countDisp), this.pop, level);
      return;
    }
    ctx.save();
    if (k === 'up') {
      const sc = 1 + 0.45 * Math.sin(Math.min(1, (1 - t) * 2.2) * Math.PI) * t + 0.12 * t;
      ctx.translate(px, py);
      ctx.scale(sc, sc);
      ctx.translate(-px, -py);
      const g = ctx.createRadialGradient(px, py, 4 * v.u, px, py, 70 * v.u * cp.scale);
      g.addColorStop(0, t > 0.5 ? 'rgba(253,224,71,0.75)' : 'rgba(52,211,153,0.6)');
      g.addColorStop(1, 'rgba(253,224,71,0)');
      ctx.globalAlpha = t;
      ctx.fillStyle = g;
      ctx.fillRect(px - 90 * v.u, py - 90 * v.u, 180 * v.u, 180 * v.u);
      ctx.globalAlpha = 1;
    } else {
      const sx = Math.sin(this.time * 70) * 9 * v.u * t;
      const sc = 1 - 0.12 * t;
      ctx.translate(px + sx, py);
      ctx.scale(sc, sc);
      ctx.translate(-px, -py);
    }
    drawBadge(ctx, v, cp.x, cp.y, cp.scale, shown, Math.round(this.countDisp), this.pop, level);
    if (k === 'down') {
      ctx.globalAlpha = 0.35 * t;
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.ellipse(px, py, 50 * v.u * cp.scale, 28 * v.u * cp.scale, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /** 革命フィーバー: 画面左右フチのほのかな金グラデーション（中央の文字を邪魔しない薄さ） */
  private drawFeverEdges(ctx: CanvasRenderingContext2D, v: View): void {
    const a = this.feverMix * (0.8 + 0.2 * Math.sin(this.time * 7));
    const w = v.w * 0.16;
    ctx.save();
    for (const side of [-1, 1]) {
      const x0 = side < 0 ? 0 : v.w;
      const g = ctx.createLinearGradient(x0, 0, x0 - side * w, 0);
      g.addColorStop(0, `rgba(251,191,36,${0.32 * a})`);
      g.addColorStop(1, 'rgba(251,191,36,0)');
      ctx.fillStyle = g;
      ctx.fillRect(side < 0 ? 0 : v.w - w, 0, w, v.h);
    }
    ctx.restore();
  }

  /** 画面の両端に流れるスピード線 */
  private drawSpeedLines(ctx: CanvasRenderingContext2D, v: View): void {
    const a = this.dashMix;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#FFFFFF';
    const n = 14;
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1;
      const f = (this.time * 2.6 + i * 0.37) % 1; // 奥→手前へ流れる
      const lane = 0.02 + ((i * 53) % 17) / 17 * 0.14; // 端からの距離（幅比）
      const x = side < 0 ? v.w * lane : v.w * (1 - lane);
      const y0 = v.h * (0.12 + f * 0.9);
      const len = v.h * (0.05 + 0.12 * f);
      ctx.globalAlpha = a * 0.5 * Math.sin(f * Math.PI);
      ctx.lineWidth = (2 + 3 * f) * v.u;
      ctx.beginPath();
      ctx.moveTo(x - side * f * 10 * v.u, y0);
      ctx.lineTo(x - side * f * 10 * v.u, y0 + len);
      ctx.stroke();
    }
    ctx.restore();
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
    const first = Math.max(0, s.gateIndex - 1);
    const last = Math.min(this.roads - 1, s.gateIndex + 1); // 主役は今の 1 つ、次は遠くで薄く（3 つ目以降は描かない）
    for (let j = last; j >= first; j--) {
      if (j === s.gateIndex) this.renderGimmickPreview(ctx, v, s); // 次のゲートより手前・今のゲートより奥
      const q = s.questions[j];
      if (!q) continue;
      const d = this.gz(j) - this.travel;
      const pass = this.passes.get(j) ?? null;
      if (d > 45 || (pass && pass.t >= PASS_FADE) || (!pass && d < -1)) continue;
      drawGate(ctx, v, q, pass ? Math.max(d, 0) : d, pass, this.time, {
        reward: gateRewardLabel(q, j, s.weakness),
        bonus: q.difficulty === 'hard',
        far: j > s.gateIndex,
        textAlpha: j === s.gateIndex ? (this.zone ? 0 : this.activeFade) * darknessTextVisibility(s.debuff, d) : 1,
        ...(j === s.gateIndex && s.itemFx?.magnify ? { magnify: q.correctSide } : {}),
      });
      if (j === s.gateIndex && !pass && isHackingDebuff(s.debuff)) drawCyberNoise(ctx, v, d, this.time);
    }
    this.renderGimmicks(ctx, v);
    // 群衆
    if (this.phase !== 'dead' && this.phase !== 'opening') {
      const cp = this.crowdPos();
      const shown = Math.min(MAX_DRAWN, this.countDisp);
      const level: WisdomLevel = s.wisdomLevel;
      const moving = this.phase === 'run' || this.phase === 'approach' || (this.phase === 'act' && this.battle.chargeP() > 0);
      const speed = moving ? 1 : this.phase === 'ending' && this.battle.winning ? 1.8 : 0.7;
      ctx.save();
      ctx.globalAlpha = this.crowdAlpha;
      if (s.shieldActive) drawShieldBarrier(ctx, v, cp.x, cp.y, cp.scale, this.time, 1, shown);
      drawCrowd(ctx, v, cp.x, cp.y, cp.scale, shown, this.time, speed, level, {
        glow: this.levelGlow,
        fade: this.phase === 'ending' && !this.battle.winning ? 1 : 0,
        dash: this.dashMix > 0.5,
        fever: this.feverMix,
        alpha: this.crowdAlpha,
      });
      ctx.restore();
      if (this.countDisp > 0.5) {
        this.drawBadgeFx(ctx, cp, shown, level);
      }
    }
    if (this.phase === 'opening') {
      this.opening.draw(ctx, v, this.time, Math.round(this.countDisp), s.wisdomLevel);
    }
    if (this.dashMix > 0.02) this.drawSpeedLines(ctx, v);
    if (this.feverMix > 0.01) this.drawFeverEdges(ctx, v);
    this.fx.drawParticles(ctx);
    this.fx.drawPopups(ctx);
  }
}
