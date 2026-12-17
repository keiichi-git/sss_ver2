// ボス戦の演出状態管理：登場 → 3 問知恵比べ（突撃／反撃）→ 逃亡・改心・挑発の決着。
// 道中ランナーの進行（RunnerScene）とは分離し、Phase 2 の SE フック等を差し込みやすくする。
import type { BossAnswerResult, GameState, Side, StageDef } from '../core/types';
import { rollTurnAssist, isEnemyAssist } from '../core/comboAssist';
import { answerBossQuestion, BOSS_TIME_LIMIT, bossTimeLimitFor, isBossUltimate } from '../core/game';
import { formatBossLine } from '../core/lines';
import { View, scaleAt, yAt, clamp, easeIn, easeOut, roundRect, outlinedText, fitSize, FONT } from './view';
import { levelColor } from './crowd';
import { sound } from '../audio/sound';
import { urgencyFor } from '../core/audioSettings';
import { drawBoss, DEFAULT_BOSS_DRAW, type BossDraw, type BossExpr } from './boss';
import type { Effects } from './effects';
import { drawBossAttack } from './bosses/attacks';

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
  /** ボス戦ポップアップのレーン y（吹き出し下端基準・h の割合で下へ） */
  lane(frac: number): number;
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
  /** ask フェーズの残り時間（秒） */
  private timer = BOSS_TIME_LIMIT;
  /** 今の問題の制限時間（通常 5.0 秒／本気必殺技 4.5 秒） */
  private limit = BOSS_TIME_LIMIT;
  /** 今の問題が本気必殺技モードか（ask〜act の間保持） */
  private ult = false;
  /** 本気突入の決めセリフ吹き出しの残り秒 */
  private ultLineT = 0;
  /** 会心の論破バナーの経過秒（<0 で非表示） */
  private critT = -1;
  /** HUD へ渡す 0.1 秒刻みの残り時間（変化時のみ emitHud） */
  private timerShown = -1;
  /** 反撃時に固有攻撃を最後まで描くための進行度 */
  private atkP = 0;
  private speedT = 0;
  private speedMult = 1;
  private slowT = 0;

  constructor(private h: BattleHost) {}

  reset(): void {
    this.act = null;
    this.pose = { ...DEFAULT_BOSS_DRAW };
    this.shown = false;
    this.bubbleT = 0;
    this.timer = BOSS_TIME_LIMIT;
    this.limit = BOSS_TIME_LIMIT;
    this.ult = false;
    this.ultLineT = 0;
    this.critT = -1;
    this.timerShown = -1;
    this.atkP = 0;
    this.speedT = 0;
    this.slowT = 0;
  }

  get winning(): boolean {
    return this.endOutcome === 'win';
  }

  /** 毎フレーム：被弾フラッシュの減衰（全フェーズ共通） */
  tick(dt: number): void {
    this.pose.hit = Math.max(0, this.pose.hit - dt * 5);
    this.bubbleT = Math.max(0, this.bubbleT - dt);
    this.pose.brace = Math.max(0, this.pose.brace - dt * 1.5);
    this.speedT = Math.max(0, this.speedT - dt);
    this.slowT = Math.max(0, this.slowT - dt);
    this.ultLineT = Math.max(0, this.ultLineT - dt);
    if (this.critT >= 0) this.critT = this.critT > 1.2 ? -1 : this.critT + dt;
  }

  /** HUD 用の残り時間（ask 中のみ。0.1 秒刻みに丸め済み） */
  bossTimer(): { remaining: number; limit: number; ultimate: boolean } | null {
    if (this.h.phase !== 'ask') return null;
    return { remaining: Math.max(0, Math.ceil(this.timer * 10) / 10), limit: this.limit, ultimate: this.ult };
  }

  /** このターンの合体／援護を決めてカットイン表示（1 バトルで敵側・味方側 各 1 回まで） */
  private rollAssist(): void {
    const h = this.h;
    if (!h.state) return;
    const ns = rollTurnAssist(h.state, Math.random);
    h.state = ns;
    const a = ns.turnAssist;
    if (!a) return;
    const v = h.v;
    const y = h.lane(0.2);
    sound.se('bossCharge');
    h.fx.flash(a === 'allyCombo' || a === 'allyGuard' ? '#38BDF8' : '#F472B6', 0.3);
    if (isEnemyAssist(a)) {
      const p = ns.partner;
      h.fx.popup(`🤝 ${p?.name ?? 'なかま'}が かけつけた！`, v.cx, y, 30 * v.u, '#FBCFE8', '#831843', 1.6);
      h.fx.popup(a === 'comboAttack' ? '💥 合体攻撃！（ダメージ×1.2）' : '🛡️ 変わり身！（こうげき×0.8）', v.cx, y + 40 * v.u, 26 * v.u, '#FDE047', '#7F1D1D', 1.6);
    } else {
      const al = ns.allies?.[0];
      h.fx.popup(`✨ ${al?.name ?? 'かいしん ボス'}が 助っ人に さんじょう！`, v.cx, y, 30 * v.u, '#BAE6FD', '#0C4A6E', 1.6);
      h.fx.popup(a === 'allyCombo' ? '⚔️ 合体突撃！（こうげき×1.2）' : '🛡️ 身代わりガード！（ひがい×0.8）', v.cx, y + 40 * v.u, 26 * v.u, '#FDE047', '#0C4A6E', 1.6);
    }
  }

  private startAsk(): void {
    this.rollAssist();
    const s = this.h.state;
    this.ult = !!s && isBossUltimate(s);
    this.limit = s ? bossTimeLimitFor(s) : BOSS_TIME_LIMIT;
    this.timer = this.limit;
    this.timerShown = -1;
    this.atkP = 0;
    sound.setUrgency(0);
    sound.setBgmMode({ ultimate: this.ult });
    if (this.ult) {
      sound.se('bossCharge');
      // 本気モード突入：短い決めセリフ（進行は止めない）＋軽い地鳴り
      this.ultLineT = 1.8;
      this.h.fx.addShake(14 * this.h.v.u);
      this.h.fx.flash('#A21CAF', 0.35);
    } else {
      this.ultLineT = 0;
    }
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

  answer(side: Side | 'timeout'): void {
    const h = this.h;
    const s = h.state;
    if (h.phase !== 'ask' || !s || s.phase !== 'bossBattle') return;
    this.atkP = this.attackProgress();
    sound.setUrgency(0);
    const res = side === 'timeout' ? answerBossQuestion(s, 'timeout') : answerBossQuestion(s, side, Math.max(0, this.timer));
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
    sound.se('bossIntro');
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
          this.startAsk();
          h.hudLine = null;
          h.emitHud();
        }
        break;
      case 'ask': {
        this.pose.expr = 'taunt';
        this.timer = Math.max(0, this.timer - dt);
        sound.setUrgency(urgencyFor(this.timer));
        // baron は前傾してズンズン迫る
        if (h.stageDef?.boss.visualKind === 'baron') this.pose.lunge = this.attackProgress() * 0.9;
        if (this.timer <= 0) {
          this.answer('timeout');
          break;
        }
        const shown = Math.ceil(this.timer * 10) / 10;
        if (shown !== this.timerShown) {
          this.timerShown = shown;
          h.emitHud();
        }
        break;
      }
      case 'act':
        this.updateAct(dt);
        break;
      case 'ending':
        this.updateEnding(dt);
        break;
    }
  }

  /** 固有攻撃の進行度 0..1（ask の経過時間に比例） */
  private attackProgress(): number {
    return clamp(1 - this.timer / this.limit, 0, 1);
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
        sound.se(res.critical ? 'bossCritical' : res.capped ? 'bossStand' : 'bossHit');
        boss.hit = 1;
        boss.recoil = res.capped ? 0.3 : 1;
        boss.expr = 'hurt';
        fx.flash(res.critical ? '#FFFFFF' : '#FBBF24', res.critical ? 0.9 : 0.4);
        if (res.critical) this.critT = 0;
        fx.pain(0.6);
        fx.sparks(bg.x, bg.groundY - 150 * v.u * bg.scale, 22, v.u);
        if (res.revengeCleared) {
          sound.se('revenge');
          const rl = '🔥リベンジ成功！';
          fx.popup(rl, v.cx, h.lane(0.05), Math.min(38 * v.u, (v.w * 0.9) / (rl.length + 1.5)), '#FDBA74', '#9A3412', 1.3);
          fx.twinkles(v.cx, h.lane(0.05), 10, 200 * v.u, v.u, '#FB923C');
        }
        h.emitHud();
        // ガツン！とヒットストップ → 解放で相打ちの吹き飛び
        h.startTame('loss', res.capped ? 0.14 : res.critical ? 0.16 : 0.1, () => {
          const g = this.geom();
          const p = h.crowdPos();
          fx.addShake((res.capped ? 26 : res.critical ? 32 : 22) * v.u);
          fx.dust(g.x, g.groundY, 8, v.u);
          fx.popup(`-${res.damage}`, g.x, h.lane(0.15), 62 * v.u, '#FDE047', '#B45309', 1.3);
          if (res.crowdLost > 0) {
            fx.burstMen(p.x, p.y - 20 * v.u, clamp(res.crowdLost, 5, 22), v.u, levelColor(s.wisdomLevel));
            // 突撃中の群衆はボスの足元にいるため、ダメージ数字（中央）の右横へ小さく出して重ねない
            fx.popup(`-${res.crowdLost}`, v.cx + v.w * 0.27, h.lane(0.15), 40 * v.u, '#F87171', '#7F1D1D', 1.1);
            h.kickBadge('down');
          }
          h.pop = 1;
          this.speedFx(res, s.crowd, g.x);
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
      // 一瞬のタメ（〜0.2s）→ 攻撃モーション絵へ切替えて踏み込む
      boss.attack = a.t >= 0.2 ? 1 : 0;
      boss.lunge = a.t < 0.2 ? 0 : easeOut(clamp((a.t - 0.2) / 0.15, 0, 1));
      this.atkP = Math.max(this.atkP, easeOut(clamp(a.t / 0.6, 0, 1)));
      if (!a.waved && a.t >= 0.35) {
        a.waved = true;
        boss.expr = 'smug';
        fx.shockwave(bg.x, bg.groundY - 20 * v.u, h.crowdPos().y - 30 * v.u, v.u);
      }
      if (!a.impacted && a.t >= 0.65) {
        a.impacted = true;
        const cp = h.crowdPos();
        h.state = a.res.state;
        const lost = a.res.crowdLost;
        if (a.res.shieldBlocked) {
          sound.se('shieldGuard');
          // まもりの盾が反撃を完全ガード
          fx.flash('#38BDF8', 0.5);
          fx.burstMen(cp.x, cp.y - 40 * v.u, 14, v.u, '#7DD3FC');
          if (a.res.ultimate) {
            // 幅オーバーフロー防止：9 文字 × 1.3 倍バウンドが画面幅に収まるサイズ
            const sz = Math.min(52 * v.u, v.w * 0.085);
            fx.popup('🛡️必殺ガード！！', clamp(cp.x, v.w * 0.5, v.w * 0.5), cp.y - 170 * v.u, sz, '#BAE6FD', '#0C4A6E', 1.6);
            fx.confetti(v.cx, v.h * 0.45, 40, v.u);
            fx.pulseRing(cp.x, cp.y - 40 * v.u, v.u, '#7DD3FC', 240);
          } else {
            fx.popup('🛡️ガード！', cp.x, cp.y - 170 * v.u, 60 * v.u, '#7DD3FC', '#0C4A6E', 1.4);
          }
        } else {
          sound.se('bossCounter');
          fx.flash(a.res.ultimate ? '#DC2626' : '#EF4444', a.res.ultimate ? 0.95 : 0.75);
          fx.pain(1);
        }
        if (a.res.timedOut) fx.popup('タイムアップ！', v.cx, h.lane(0.03), 44 * v.u, '#FCA5A5', '#7F1D1D', 1.1);
        h.emitHud();
        if (a.res.shieldBlocked) {
          h.kickBadge('up');
        } else {
          h.startTame('loss', 0.2, () => {
            fx.addShake((a.res.ultimate ? 58 : 40) * v.u);
            fx.burstMen(cp.x, cp.y - 20 * v.u, clamp(lost, 6, 24), v.u, levelColor(s.wisdomLevel));
            fx.popup(`-${lost}`, cp.x, cp.y - 170 * v.u, 66 * v.u, '#F87171', '#7F1D1D', 1.3);
            h.kickBadge('down');
          });
        }
      }
      if (a.t > 1.2 && !a.res.outcome) boss.expr = 'taunt';
    }
    if (a.t >= ACT_T) {
      this.act = null;
      boss.attack = 0;
      this.atkP = 0;
      if (a.res.outcome) {
        this.beginEnding(a.res.outcome);
      } else {
        h.phase = 'ask';
        h.stageT = 0;
        this.startAsk();
        h.qIndex = a.res.state.gateIndex;
        h.emitHud();
      }
    }
  }

  /** 正解時のスピード倍率演出 */
  private speedFx(res: BossAnswerResult, crowdBefore: number, x: number): void {
    const h = this.h;
    const v = h.v;
    const fx = h.fx;
    const m = res.speedMult;
    const txt = (+m.toFixed(2)).toString();
    if (m > 1.001) {
      this.speedT = 1.0;
      this.speedMult = m;
      const hot = m >= 1.1;
      fx.popup(`⚡スピード ×${m.toFixed(2)}!!`, v.cx, h.lane(0.23), (hot ? 32 : 28) * v.u, '#FDE047', '#C2410C', 1.1);
      fx.popup(`${crowdBefore} × ${txt} = ${res.rawDamage}!`, v.cx, h.lane(0.23) + 40 * v.u, 26 * v.u, '#FED7AA', '#7C2D12', 1.5);
      const g = this.geom();
      fx.pulseRing(x, g.groundY - 120 * v.u * g.scale, v.u, '#FB923C', 260);
      fx.pulseRing(x, g.groundY - 120 * v.u * g.scale, v.u, '#FDE047', 180);
      fx.confetti(v.cx, v.h * 0.45, hot ? 50 : 26, v.u);
      fx.addShake(10 * v.u * (m - 1) * 5);
    } else if (m < 0.999) {
      this.slowT = 1.0;
      this.speedMult = m;
    }
  }

  private beginEnding(outcome: 'win' | 'lose'): void {
    const h = this.h;
    const v = h.v;
    this.endOutcome = outcome;
    sound.setUrgency(0);
    sound.stopBgm();
    h.phase = 'ending';
    h.stageT = 0;
    this.twinkleAcc = 0;
    const b = h.stageDef?.boss;
    h.hudLine = b ? formatBossLine(outcome === 'win' ? b.winLine : b.loseLine, h.playerName) : null;
    if (outcome === 'win') {
      this.pose.expr = 'lose';
      h.fx.confetti(v.cx, v.h * 0.4, 90, v.u);
      h.fx.popup('逆襲せいこう！', v.cx, h.lane(0.3), 44 * v.u, '#FDE047', '#B45309', 1.2);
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
    const ultOn = this.ult && (h.phase === 'ask' || h.phase === 'act');
    if (ultOn) this.drawUltAura(ctx, bg);
    drawBoss(ctx, h.v, {
      kind: h.stageDef.boss.visualKind,
      x: bg.x,
      groundY: bg.groundY,
      scale: bg.scale,
      time: h.time,
      ...this.pose,
      expr: this.pose.expr as BossExpr,
    });
    this.drawAttack(ctx, bg);
    this.drawSpeedFx(ctx);
    if (this.bubbleT > 0) this.drawBubble(ctx, bg.x, h.lane(0.115));
    if (ultOn) this.drawUltRibbon(ctx);
    if (this.critT >= 0) this.drawCritical(ctx);
  }

  /** 本気モード：ボス背後の赤紫に燃えるオーラ */
  private drawUltAura(ctx: CanvasRenderingContext2D, bg: { x: number; groundY: number; scale: number }): void {
    const v = this.h.v;
    const t = this.h.time;
    const cy = bg.groundY - 170 * v.u * bg.scale;
    const R = (210 + 20 * Math.sin(t * 8)) * v.u * bg.scale + 60 * v.u;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(bg.x, cy, R * 0.1, bg.x, cy, R);
    g.addColorStop(0, 'rgba(244,63,94,0.75)');
    g.addColorStop(0.5, 'rgba(192,38,211,0.45)');
    g.addColorStop(1, 'rgba(126,34,206,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(bg.x, cy, R, 0, Math.PI * 2);
    ctx.fill();
    // 揺らめく炎の舌
    const n = 9;
    for (let i = 0; i < n; i++) {
      const f = (t * 1.3 + i / n) % 1;
      const px = bg.x + (((i * 37) % 11) / 11 - 0.5) * R * 1.5;
      const py = bg.groundY - f * R * 1.5;
      const r = (26 - 18 * f) * v.u * (0.6 + bg.scale * 0.6);
      ctx.fillStyle = `rgba(${i % 2 ? '251,146,60' : '244,63,94'},${0.7 * (1 - f)})`;
      ctx.beginPath();
      ctx.ellipse(px, py, r * 0.7, r * 1.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /** 本気モード：上部の赤金リボン＋決めセリフ吹き出し */
  private drawUltRibbon(ctx: CanvasRenderingContext2D): void {
    const h = this.h;
    const v = h.v;
    const boss = h.stageDef?.boss;
    if (!boss) return;
    const text = `🔥 必殺！${boss.ultimateName}`;
    const y = h.lane(0.03);
    const size = fitSize(ctx, text, v.w * 0.84, 30 * v.u);
    ctx.font = `900 ${size}px ${FONT}`;
    const bw = Math.min(v.w - 8, ctx.measureText(text).width + size * 1.8);
    const bh = size * 1.55;
    const pulse = 1 + 0.03 * Math.sin(h.time * 10);
    ctx.save();
    ctx.translate(v.cx, y);
    ctx.scale(pulse, pulse);
    const g = ctx.createLinearGradient(-bw / 2, 0, bw / 2, 0);
    g.addColorStop(0, '#FBBF24');
    g.addColorStop(0.15, '#B91C1C');
    g.addColorStop(0.85, '#B91C1C');
    g.addColorStop(1, '#FBBF24');
    ctx.shadowColor = '#E11D48';
    ctx.shadowBlur = 14 * v.u;
    ctx.fillStyle = g;
    roundRect(ctx, -bw / 2, -bh / 2, bw, bh, bh * 0.3);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#FDE68A';
    ctx.lineWidth = Math.max(2, size * 0.08);
    ctx.stroke();
    outlinedText(ctx, text, 0, 0, size, '#FFF7ED', '#7F1D1D');
    ctx.restore();
    if (this.ultLineT > 0) {
      const line = formatBossLine(boss.ultimateLine, h.playerName);
      this.drawBubble(ctx, this.geom().x, h.lane(0.2), line, Math.min(1, this.ultLineT * 3));
    }
  }

  /** 会心の論破：金＆白の雷撃スラッシュ＋大バナー */
  private drawCritical(ctx: CanvasRenderingContext2D): void {
    const v = this.h.v;
    const t = this.critT;
    ctx.save();
    // 雷撃スラッシュ（最初の 0.4 秒）
    if (t < 0.4) {
      const k = t / 0.4;
      ctx.globalAlpha = 1 - k * k;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let s = 0; s < 2; s++) {
        const dir = s ? -1 : 1;
        const x0 = v.cx - dir * v.w * 0.55;
        const x1 = v.cx + dir * v.w * 0.55;
        const y0 = v.h * 0.18;
        const y1 = v.h * 0.72;
        const reach = Math.min(1, k * 3);
        const seg = 8;
        ctx.beginPath();
        for (let i = 0; i <= seg; i++) {
          const f = (i / seg) * reach;
          const jx = i === 0 || i === seg ? 0 : Math.sin(i * 12.9 + s * 4.1 + Math.floor(t * 40)) * 22 * v.u;
          const px = x0 + (x1 - x0) * f + jx;
          const py = y0 + (y1 - y0) * f;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.strokeStyle = '#FBBF24';
        ctx.lineWidth = Math.max(4, 16 * v.u);
        ctx.stroke();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = Math.max(2, 5 * v.u);
        ctx.stroke();
      }
    }
    // 大バナー（ポップイン → 余韻 → フェード）
    const pop = t < 0.15 ? 0.5 + (t / 0.15) * 0.75 : t < 0.3 ? 1.25 - ((t - 0.15) / 0.15) * 0.2 : 1.05;
    ctx.globalAlpha = t > 0.9 ? clamp(1 - (t - 0.9) / 0.3, 0, 1) : 1;
    const text = '⚡会心の論破！！';
    const size = fitSize(ctx, text, (v.w * 0.92) / 1.25, 62 * v.u);
    ctx.translate(v.cx + (t < 0.3 ? Math.sin(t * 90) * 4 * v.u : 0), v.h * 0.29);
    ctx.scale(pop, pop);
    ctx.shadowColor = '#FBBF24';
    ctx.shadowBlur = 18 * v.u;
    outlinedText(ctx, text, 0, 0, size, '#FFFBEB', '#B45309');
    ctx.restore();
  }

  /** ask 中は残り時間で迫り、誤答／時間切れの反撃では最後まで到達する固有攻撃 */
  private drawAttack(ctx: CanvasRenderingContext2D, bg: { x: number; groundY: number; scale: number }): void {
    const h = this.h;
    const kind = h.stageDef?.boss.visualKind;
    if (!kind) return;
    let p = 0;
    if (h.phase === 'ask') p = this.attackProgress();
    else if (h.phase === 'act' && this.act && !this.act.res.isCorrect && !this.act.impacted) p = this.atkP;
    if (p <= 0) return;
    drawBossAttack(ctx, h.v, kind, p, { x: bg.x, groundY: bg.groundY, scale: bg.scale, targetY: h.crowdPos().y }, h.time, this.ult);
  }

  /** スピード倍率演出：スピード線（速答）／おそい…（遅答） */
  private drawSpeedFx(ctx: CanvasRenderingContext2D): void {
    const v = this.h.v;
    if (this.speedT > 0) {
      const a = clamp(this.speedT, 0, 1);
      ctx.save();
      ctx.globalAlpha = a * 0.8;
      ctx.strokeStyle = this.speedMult >= 1.1 ? '#FDE047' : '#FFFFFF';
      ctx.lineCap = 'round';
      const n = 22;
      for (let i = 0; i < n; i++) {
        const ang = (i / n) * Math.PI * 2 + i * 0.37;
        const r0 = v.h * (0.32 + 0.1 * ((i * 7) % 3));
        const r1 = r0 + v.h * (0.25 + 0.2 * ((i * 5) % 4) / 3) * (1.2 - a);
        ctx.lineWidth = Math.max(2, 4 * v.u);
        ctx.beginPath();
        ctx.moveTo(v.cx + Math.cos(ang) * r0 * 1.1, v.h * 0.45 + Math.sin(ang) * r0);
        ctx.lineTo(v.cx + Math.cos(ang) * r1 * 1.1, v.h * 0.45 + Math.sin(ang) * r1);
        ctx.stroke();
      }
      ctx.restore();
    }
    if (this.slowT > 0) {
      const a = clamp(this.slowT * 1.5, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      const jx = Math.sin(this.h.time * 60) * 3 * v.u;
      outlinedText(ctx, `おそい… ×${this.speedMult.toFixed(2)}`, v.cx + jx, this.h.lane(0.23), 28 * v.u, '#CBD5E1', '#334155');
      ctx.restore();
    }
  }

  /** 踏ん張りの吹き出し */
  private drawBubble(ctx: CanvasRenderingContext2D, x: number, y: number, text = 'ぐぬぬっ…まだ倒れんぞ！', alpha?: number): void {
    const v = this.h.v;
    const t = this.bubbleT;
    const size = fitSize(ctx, text, v.w * 0.66, 30 * v.u);
    ctx.save();
    ctx.globalAlpha = alpha ?? Math.min(1, t * 4);
    const k = alpha === undefined ? 1 + 0.15 * Math.max(0, t - 0.9) * 10 : 1;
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
