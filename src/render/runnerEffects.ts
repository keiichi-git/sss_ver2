// ランナー場面の周辺演出（バッジの弾み／フィーバー縁取り／スピード線）。状態は持たず、値を受け取って描くだけ。
import type { GameState, WisdomLevel } from '../core/types';
import { gateRewardLabel } from '../core/game';
import { darknessTextVisibility, isHackingDebuff } from '../core/debuffs';
import type { View } from './view';
import { drawBadge, badgeCenterY, drawCrowd, drawShieldBarrier, crowdRadiusX, MAX_DRAWN } from './crowd';
import { sound } from '../audio/sound';
import { clamp, lerp } from './view';
import { drawCyberNoise, drawGate, PASS_FADE, type GatePass } from './gates';

export interface BadgeFxState {
  kind: 'up' | 'down' | null;
  t: number;
  pop: number;
  countDisp: number;
  time: number;
}

/** バッジの弾み（増加：緑〜金で大きく弾む）／震え（減少：赤くブルッ）を ctx 変換で付与 */
export function drawBadgeFx(
  ctx: CanvasRenderingContext2D,
  v: View,
  cp: { x: number; y: number; scale: number },
  shown: number,
  level: WisdomLevel,
  fx: BadgeFxState,
): void {
  const k = fx.kind;
  const t = fx.t;
  const px = cp.x;
  const py = badgeCenterY(v, cp.y, cp.scale, shown, fx.pop); // バッジ中心の支点
  if (!k || t <= 0) {
    drawBadge(ctx, v, cp.x, cp.y, cp.scale, shown, Math.round(fx.countDisp), fx.pop, level);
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
    const sx = Math.sin(fx.time * 70) * 9 * v.u * t;
    const sc = 1 - 0.12 * t;
    ctx.translate(px + sx, py);
    ctx.scale(sc, sc);
    ctx.translate(-px, -py);
  }
  drawBadge(ctx, v, cp.x, cp.y, cp.scale, shown, Math.round(fx.countDisp), fx.pop, level);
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
export function drawFeverEdges(ctx: CanvasRenderingContext2D, v: View, feverMix: number, time: number): void {
  const a = feverMix * (0.8 + 0.2 * Math.sin(time * 7));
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
export function drawSpeedLines(ctx: CanvasRenderingContext2D, v: View, dashMix: number, time: number): void {
  const a = dashMix;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#FFFFFF';
  const n = 14;
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1;
    const f = (time * 2.6 + i * 0.37) % 1; // 奥→手前へ流れる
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

export interface GateRowArgs {
  travel: number;
  time: number;
  passes: Map<number, GatePass>;
  roads: number;
  gateZ: (i: number) => number;
  activeFade: number;
  zoneActive: boolean;
  /** 今のゲートの 1 つ奥に描く先行ギミックの描画フック（次のゲートより手前・今のゲートより奥） */
  beforeCurrent: () => void;
}

/** 奥のギミック（ゲートの向こう側）→ ゲートを奥から手前へ描く。主役は今の 1 つ、次は遠くで薄く（3 つ目以降は描かない） */
export function drawGateRow(ctx: CanvasRenderingContext2D, v: View, s: GameState, a: GateRowArgs): void {
  const first = Math.max(0, s.gateIndex - 1);
  const last = Math.min(a.roads - 1, s.gateIndex + 1);
  for (let j = last; j >= first; j--) {
    if (j === s.gateIndex) a.beforeCurrent();
    const q = s.questions[j];
    if (!q) continue;
    const d = a.gateZ(j) - a.travel;
    const pass = a.passes.get(j) ?? null;
    if (d > 45 || (pass && pass.t >= PASS_FADE) || (!pass && d < -1)) continue;
    drawGate(ctx, v, q, pass ? Math.max(d, 0) : d, pass, a.time, {
      reward: gateRewardLabel(q, j, s.weakness),
      bonus: q.difficulty === 'hard',
      far: j > s.gateIndex,
      textAlpha: j === s.gateIndex ? (a.zoneActive ? 0 : a.activeFade) * darknessTextVisibility(s.debuff, d) : 1,
      ...(j === s.gateIndex && s.itemFx?.magnify ? { magnify: q.correctSide } : {}),
    });
    if (j === s.gateIndex && !pass && isHackingDebuff(s.debuff)) drawCyberNoise(ctx, v, d, a.time);
  }
}

export interface CrowdLayerArgs {
  cp: { x: number; y: number; scale: number };
  countDisp: number;
  time: number;
  speed: number;
  level: WisdomLevel;
  glow: number;
  fade: number;
  dash: boolean;
  fever: number;
  alpha: number;
  badge: BadgeFxState;
}

/** 群衆（シールド・本体・頭上バッジ）を描く */
export function drawCrowdLayer(ctx: CanvasRenderingContext2D, v: View, s: GameState, a: CrowdLayerArgs): void {
  const shown = Math.min(MAX_DRAWN, a.countDisp);
  ctx.save();
  ctx.globalAlpha = a.alpha;
  if (s.shieldActive) drawShieldBarrier(ctx, v, a.cp.x, a.cp.y, a.cp.scale, a.time, 1, shown);
  drawCrowd(ctx, v, a.cp.x, a.cp.y, a.cp.scale, shown, a.time, a.speed, a.level, {
    glow: a.glow,
    fade: a.fade,
    dash: a.dash,
    fever: a.fever,
    alpha: a.alpha,
  });
  ctx.restore();
  if (a.countDisp > 0.5) drawBadgeFx(ctx, v, a.cp, shown, a.level, a.badge);
}

/** 人数増減のタメ。gain=光が集まる軽いスロー／loss=ヒットストップ。終了時に release（湧き出し・吹き飛び）を実行 */
export class TameController {
  private t = 0;
  private kind: 'gain' | 'loss' = 'gain';
  private release: (() => void) | null = null;

  get active(): boolean {
    return this.release !== null;
  }

  reset(): void {
    this.t = 0;
    this.release = null;
  }

  start(kind: 'gain' | 'loss', dur: number, release: () => void): void {
    this.flush();
    this.kind = kind;
    this.t = dur;
    this.release = release;
  }

  flush(): void {
    const r = this.release;
    this.release = null;
    this.t = 0;
    if (r) r();
  }

  /** タメ中なら時間経過を進めて（必要なら解放して）スロー後の dt を返す。タメ中でなければ null */
  step(dt: number): number | null {
    if (!this.release) return null;
    this.t -= dt;
    if (this.t <= 0) {
      this.flush();
      return dt;
    }
    return dt * (this.kind === 'loss' ? 0.02 : 0.25);
  }
}

/** ダッシュ／革命フィーバー／土埃の演出ミックス（0〜1 のスムージングと粒子の発生タイマー） */
export class RunnerAmbience {
  feverMix = 0;
  dashMix = 0;
  private feverAcc = 0;
  private dashSfx = false;
  private dustAcc = 0;

  /** ステージ開始時（土埃タイマーは従来どおり持ち越し） */
  reset(): void {
    this.dashSfx = false;
    this.dashMix = 0;
    this.feverMix = 0;
    this.feverAcc = 0;
  }

  updateDash(dashing: boolean, dt: number): void {
    if (dashing && !this.dashSfx) sound.se('dash');
    this.dashSfx = dashing;
    this.dashMix = clamp(this.dashMix + (dashing ? 1 : -1) * dt * 8, 0, 1);
  }

  updateFever(on: boolean, dt: number, spawn: () => void): void {
    this.feverMix = clamp(this.feverMix + (on ? 1 : -1) * dt * 3, 0, 1);
    if (on) {
      this.feverAcc -= dt;
      if (this.feverAcc <= 0) {
        this.feverAcc = 0.14;
        spawn();
      }
    }
  }

  /** 走行中の土埃 */
  updateDust(dt: number, spawn: () => void): void {
    this.dustAcc += dt * (9 + 12 * this.dashMix);
    while (this.dustAcc >= 1) {
      this.dustAcc -= 1;
      spawn();
    }
  }
}

/** 表示人数のカウントアップ／ダウン（止まった時点で正確な人数） */
export function stepCountDisp(cur: number, target: number, dt: number): number {
  if (cur < target) return Math.min(target, cur + Math.max(40, (target - cur) * 6) * dt);
  if (cur > target) return Math.max(target, cur - Math.max(60, (cur - target) * 8) * dt);
  return cur;
}

/** 群衆リーダーの描画位置。ボス戦の突撃（chargeP 0〜1）では奥へ進みスケールが大きくなる */
export function crowdPosition(
  v: View,
  geom: { groundY: number; scale: number },
  chargeP: number,
  countDisp: number,
  crowdX: number,
): { x: number; y: number; scale: number } {
  const y = lerp(v.playerY, geom.groundY + 36 * v.u, chargeP);
  const scale = lerp(1, geom.scale * 1.15, chargeP);
  const hw = (v.halfW0 * (y - v.horizon)) / (v.playerY - v.horizon);
  const n = Math.min(MAX_DRAWN, Math.max(1, countDisp));
  const rx = crowdRadiusX(v, scale, n);
  const range = clamp(hw * 0.92 - rx, hw * 0.3, hw * 0.8);
  return { x: v.cx + crowdX * range, y, scale };
}
