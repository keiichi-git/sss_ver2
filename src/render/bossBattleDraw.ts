// ボス戦の描画（ステージ上のボス・本気オーラ・リボン・会心バナー・スピード演出・吹き出し・合体援軍カットイン）。
// 進行ステートマシン（bossBattle.ts）から分離した「見た目だけ」の関数群。状態は BossDrawState で受け取り、ここでは更新しない。
import type { BossAnswerResult, BossVisualKind, GameState, TurnAssistKind } from '../core/types';
import { isEnemyAssist } from '../core/comboAssist';
import { formatBossLine } from '../core/lines';
import { clamp, roundRect, outlinedText, fitSize, FONT } from './view';
import { sound } from '../audio/sound';
import { drawBoss, drawBossHead, type BossDraw, type BossExpr } from './boss';
import { getBossSprite } from './assets';
import { drawBossAttack } from './bosses/attacks';
import { worldOfStage } from '../data/worlds';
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
  /** このターンの助っ人（相棒ボス／改心ボス）。null なら出さない */
  assist: AssistView | null;
}

/** 隣に並んで参戦する助っ人の描画情報（BossBattle がターン開始時に確定し、そのターンの演出が終わるまで保持） */
export interface AssistView {
  kind: TurnAssistKind;
  name: string;
  visualKind: BossVisualKind;
  assetWorld: string;
  /** 駆けつけセリフ（相棒ボスのみ） */
  line?: string;
  /** 登場からの経過秒 */
  t: number;
  /** 味方助っ人の並ぶ側（1=右 / -1=左）。登場時に確定し、そのターンの間は固定する */
  side: 1 | -1;
}

const easeOutCubic = (k: number): number => 1 - Math.pow(1 - clamp(k, 0, 1), 3);

/** 助っ人の立ち絵（足元基準）。スライドイン＋合体オーラ。sprite 未読込は Canvas シルエットでフォールバック */
function drawAssistFigure(ctx: CanvasRenderingContext2D, h: BattleHost, a: AssistView, x: number, groundY: number, H: number, ally: boolean): void {
  const t = h.time;
  const img = getBossSprite(a.assetWorld, a.visualKind);
  ctx.save();
  ctx.globalAlpha = clamp(a.t / 0.2, 0, 1);
  // オーラ（ピンク＋金 ／ シアン＋金）
  const cy = groundY - H * 0.5;
  const R = H * (0.62 + 0.04 * Math.sin(t * 6));
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, cy, R * 0.1, x, cy, R);
  g.addColorStop(0, ally ? 'rgba(56,189,248,0.6)' : 'rgba(244,114,182,0.6)');
  g.addColorStop(0.55, ally ? 'rgba(125,211,252,0.28)' : 'rgba(251,113,133,0.28)');
  g.addColorStop(1, 'rgba(250,204,21,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, cy, R, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(253,224,71,0.8)';
  for (let i = 0; i < 6; i++) {
    const f = (t * 0.9 + i / 6) % 1;
    const px = x + Math.sin(i * 2.3 + t) * R * 0.55;
    ctx.beginPath();
    ctx.arc(px, groundY - f * H * 1.05, Math.max(1.5, H * 0.02 * (1 - f)), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // 本体
  const bob = -Math.abs(Math.sin(t * 2.6)) * H * 0.012;
  ctx.translate(x, groundY + bob);
  if (img) {
    const S = H * 1.1;
    ctx.drawImage(img, -S / 2, -S * 0.97, S, S);
  } else {
    ctx.fillStyle = ally ? '#0EA5E9' : '#DB2777';
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = Math.max(2, H * 0.02);
    ctx.beginPath();
    ctx.moveTo(-H * 0.17, -H * 0.5);
    ctx.lineTo(H * 0.17, -H * 0.5);
    ctx.lineTo(H * 0.25, -H * 0.03);
    ctx.lineTo(-H * 0.25, -H * 0.03);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.translate(0, -H * 0.7);
    ctx.scale(H, H);
    drawBossHead(ctx, a.visualKind, 'taunt', t, true);
  }
  ctx.restore();
}

/** 助っ人の常時バナー（問題吹き出し直下のレーン。ボス HP バー・ゲージとは重ならない） */
function drawAssistBanner(ctx: CanvasRenderingContext2D, h: BattleHost, a: AssistView, y: number): void {
  const v = h.v;
  const ally = !isEnemyAssist(a.kind);
  const effect =
    a.kind === 'comboAttack' ? '💥合体攻撃(ひがい×1.2)'
    : a.kind === 'substitute' ? '🛡️変わり身(こうげき×0.8)'
    : a.kind === 'allyCombo' ? '⚔️合体突撃(こうげき×1.2)'
    : '🛡️身代わりガード(ひがい×0.8)';
  const text = ally ? `✨ ${a.name}が助っ人に！ ${effect}` : `🤝 ${a.name}参戦！ ${effect}`;
  const slide = easeOutCubic(a.t / 0.35);
  const size = fitSize(ctx, text, v.w * 0.9 - 24 * v.u, 22 * v.u);
  ctx.font = `900 ${size}px ${FONT}`;
  const bw = Math.min(v.w - 8, ctx.measureText(text).width + size * 1.4);
  const bh = size * 1.6;
  ctx.save();
  ctx.globalAlpha = slide;
  ctx.translate(v.cx + (1 - slide) * (ally ? -1 : 1) * v.w * 0.4, y);
  const g = ctx.createLinearGradient(-bw / 2, 0, bw / 2, 0);
  if (ally) {
    g.addColorStop(0, '#0369A1');
    g.addColorStop(0.5, '#0EA5E9');
    g.addColorStop(1, '#0369A1');
  } else {
    g.addColorStop(0, '#9D174D');
    g.addColorStop(0.5, '#DB2777');
    g.addColorStop(1, '#9D174D');
  }
  ctx.shadowColor = ally ? '#38BDF8' : '#F472B6';
  ctx.shadowBlur = 10 * v.u;
  ctx.fillStyle = g;
  roundRect(ctx, -bw / 2, -bh / 2, bw, bh, bh * 0.3);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#FDE68A';
  ctx.lineWidth = Math.max(2, size * 0.1);
  ctx.stroke();
  outlinedText(ctx, text, 0, 0, size, '#FFFFFF', ally ? '#0C4A6E' : '#831843');
  // 駆けつけセリフ（相棒ボスのみ・バナー直下に固定表示）
  if (a.line) {
    const ls = fitSize(ctx, `「${a.line}」`, v.w * 0.88, 20 * v.u);
    outlinedText(ctx, `「${a.line}」`, 0, bh * 0.5 + ls * 0.85, ls, '#FBCFE8', '#831843');
  }
  ctx.restore();
}

/** 敵の相棒ボスをメインボスの隣へ（0.82 倍・横からスライドイン） */
function drawPartnerBeside(ctx: CanvasRenderingContext2D, h: BattleHost, bg: BossGeom, a: AssistView): void {
  const v = h.v;
  const H = 330 * v.u * bg.scale * 0.82;
  const half = H * 0.4;
  // メインボスの半身ぶん横へ。右端に収まるようクランプ（画面外へはみ出さない）
  const side = bg.x + 330 * v.u * bg.scale * 0.42 <= v.w - half ? 1 : -1;
  const off = Math.min(330 * v.u * bg.scale * 0.5, Math.max(half, v.w - half - bg.x));
  const target = bg.x + side * (side > 0 ? off : 330 * v.u * bg.scale * 0.5);
  const x = clamp(target, half, v.w - half);
  const from = side > 0 ? v.w + H * 0.5 : -H * 0.5;
  const px = from + (x - from) * easeOutCubic(a.t / 0.45);
  drawAssistFigure(ctx, h, a, px, bg.groundY, H, false);
}

/** 味方の改心ボスをリーダー＆群衆の空きスペース側へ（手前・横からスライドイン）。群衆より前面に描く */
export function drawAllyBeside(ctx: CanvasRenderingContext2D, h: BattleHost, a: AssistView | null): void {
  if (!a || isEnemyAssist(a.kind) || !(h.phase === 'ask' || h.phase === 'act')) return;
  const v = h.v;
  const H = 330 * v.u * 0.62;
  const half = H * 0.4;
  const side = a.side;
  const x = clamp(v.cx + side * v.w * 0.33, half, v.w - half);
  const from = side > 0 ? v.w + H * 0.5 : -H * 0.5;
  const px = from + (x - from) * easeOutCubic(a.t / 0.45);
  drawAssistFigure(ctx, h, a, px, v.playerY + 8 * v.u, H, true);
}

/** このターンの合体／援護カットイン（rollTurnAssist 済みの state を受け取って表示） */
export function showAssistCutIn(h: BattleHost, ns: GameState): void {
  const a = ns.turnAssist;
  if (!a) return;
  sound.se('bossCharge');
  h.fx.flash(a === 'allyCombo' || a === 'allyGuard' ? '#38BDF8' : '#F472B6', 0.3);
  // 名前・効果・駆けつけセリフは常時バナー（drawAssistBanner）が担うため、ここでは重ねない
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
  const as = st.assist;
  const showAssist = !!as && (h.phase === 'ask' || h.phase === 'act');
  if (as && showAssist && isEnemyAssist(as.kind)) drawPartnerBeside(ctx, h, bg, as);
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
    drawBossAttack(ctx, h.v, h.stageDef.boss.visualKind, st.attackP, { x: bg.x, groundY: bg.groundY, scale: bg.scale, targetY: h.crowdPos().y }, h.time, st.ult, worldOfStage(h.stageDef.id).ui.assetDir);
  }
  drawSpeedFx(ctx, h, st);
  if (st.bubbleT > 0) drawBubble(ctx, h, bg.x, h.lane(0.115), st.bubbleT);
  if (ultOn) drawUltRibbon(ctx, h, bg.x, st);
  if (as && showAssist) drawAssistBanner(ctx, h, as, h.lane(0.085));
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
