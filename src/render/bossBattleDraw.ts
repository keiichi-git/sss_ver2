// ボス戦の描画（ステージ上のボス・本気オーラ・リボン・会心バナー・スピード演出・吹き出し・合体援軍カットイン）。
// 進行ステートマシン（bossBattle.ts）から分離した「見た目だけ」の関数群。状態は BossDrawState で受け取り、ここでは更新しない。
import type { BossAnswerResult, GameState } from '../core/types';
import { isEnemyAssist } from '../core/comboAssist';
import { formatBossLine } from '../core/lines';
import { clamp, roundRect, outlinedText, fitSize, FONT } from './view';
import { sound } from '../audio/sound';
import { drawBoss, type BossDraw, type BossExpr } from './boss';
import { drawBossAttack } from './bosses/attacks';
import type { BattleHost } from './bossBattle';

export type BossPose = Omit<BossDraw, 'kind' | 'x' | 'groundY' | 'scale' | 'time'>;
export type BossGeom = { x: number; groundY: number; scale: number };

/** 描画に必要な、BossBattle が持つ演出状態の読み取り専用スナップショット */
export interface BossDrawState {
  pose: BossPose;
  /** 今の問題が本気必殺技モードか */
  ult: boolean;
  ultLineT: number;
  critT: number;
  bubbleT: number;
  speedT: number;
  slowT: number;
  speedMult: number;
  /** 固有攻撃の進行度 0..1（0 なら描かない） */
  attackP: number;
}

/** このターンの合体／援護カットイン（rollTurnAssist 済みの state を受け取って表示） */
export function showAssistCutIn(h: BattleHost, ns: GameState): void {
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

/** 正解時のスピード倍率演出（⚡ポップアップ・リング・紙吹雪・揺れ） */
export function showSpeedFx(h: BattleHost, res: BossAnswerResult, crowdBefore: number, x: number, g: BossGeom): void {
  const v = h.v;
  const fx = h.fx;
  const m = res.speedMult;
  const txt = (+m.toFixed(2)).toString();
  const hot = m >= 1.1;
  fx.popup(`⚡スピード ×${m.toFixed(2)}!!`, v.cx, h.lane(0.23), (hot ? 32 : 28) * v.u, '#FDE047', '#C2410C', 1.1);
  fx.popup(`${crowdBefore} × ${txt} = ${res.rawDamage}!`, v.cx, h.lane(0.23) + 40 * v.u, 26 * v.u, '#FED7AA', '#7C2D12', 1.5);
  fx.pulseRing(x, g.groundY - 120 * v.u * g.scale, v.u, '#FB923C', 260);
  fx.pulseRing(x, g.groundY - 120 * v.u * g.scale, v.u, '#FDE047', 180);
  fx.confetti(v.cx, v.h * 0.45, hot ? 50 : 26, v.u);
  fx.addShake(10 * v.u * (m - 1) * 5);
}

/** ボス戦シーンの描画（intro / ask / act / ending 中のみ呼ぶ） */
export function drawBossScene(ctx: CanvasRenderingContext2D, h: BattleHost, bg: BossGeom & { head: number }, st: BossDrawState): void {
  if (!h.stageDef) return;
  const ultOn = st.ult && (h.phase === 'ask' || h.phase === 'act');
  if (ultOn) drawUltAura(ctx, h, bg);
  drawBoss(ctx, h.v, {
    kind: h.stageDef.boss.visualKind,
    x: bg.x,
    groundY: bg.groundY,
    scale: bg.scale,
    time: h.time,
    ...st.pose,
    expr: st.pose.expr as BossExpr,
  });
  // ask 中は残り時間で迫り、誤答／時間切れの反撃では最後まで到達する固有攻撃
  if (st.attackP > 0) {
    drawBossAttack(ctx, h.v, h.stageDef.boss.visualKind, st.attackP, { x: bg.x, groundY: bg.groundY, scale: bg.scale, targetY: h.crowdPos().y }, h.time, st.ult);
  }
  drawSpeedFx(ctx, h, st);
  if (st.bubbleT > 0) drawBubble(ctx, h, bg.x, h.lane(0.115), st.bubbleT);
  if (ultOn) drawUltRibbon(ctx, h, bg.x, st);
  if (st.critT >= 0) drawCritical(ctx, h, st.critT);
}

/** 本気モード：ボス背後の赤紫に燃えるオーラ */
function drawUltAura(ctx: CanvasRenderingContext2D, h: BattleHost, bg: BossGeom): void {
  const v = h.v;
  const t = h.time;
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
function drawUltRibbon(ctx: CanvasRenderingContext2D, h: BattleHost, bossX: number, st: BossDrawState): void {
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
  if (st.ultLineT > 0) {
    const line = formatBossLine(boss.ultimateLine, h.playerName);
    drawBubble(ctx, h, bossX, h.lane(0.2), 0, line, Math.min(1, st.ultLineT * 3));
  }
}

/** 会心の論破：金＆白の雷撃スラッシュ＋大バナー */
function drawCritical(ctx: CanvasRenderingContext2D, h: BattleHost, t: number): void {
  const v = h.v;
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

/** スピード倍率演出：スピード線（速答）／おそい…（遅答） */
function drawSpeedFx(ctx: CanvasRenderingContext2D, h: BattleHost, st: BossDrawState): void {
  const v = h.v;
  if (st.speedT > 0) {
    const a = clamp(st.speedT, 0, 1);
    ctx.save();
    ctx.globalAlpha = a * 0.8;
    ctx.strokeStyle = st.speedMult >= 1.1 ? '#FDE047' : '#FFFFFF';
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
  if (st.slowT > 0) {
    const a = clamp(st.slowT * 1.5, 0, 1);
    ctx.save();
    ctx.globalAlpha = a;
    const jx = Math.sin(h.time * 60) * 3 * v.u;
    outlinedText(ctx, `おそい… ×${st.speedMult.toFixed(2)}`, v.cx + jx, h.lane(0.23), 28 * v.u, '#CBD5E1', '#334155');
    ctx.restore();
  }
}

/** 踏ん張りの吹き出し */
function drawBubble(ctx: CanvasRenderingContext2D, h: BattleHost, x: number, y: number, t: number, text = 'ぐぬぬっ…まだ倒れんぞ！', alpha?: number): void {
  const v = h.v;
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
