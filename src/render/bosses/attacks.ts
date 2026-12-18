// ボス戦の「迫りくる固有攻撃」演出（Canvas 2D ベクター・軽量）。
// 進行度 p（0→1）に応じて、ボス側（奥）から群衆側（手前）へジワジワ迫る。ボス描画の手前に重ねて描く。
import type { BossVisualKind } from '../../core/types';
import type { View } from '../view';
import { clamp, lerp, star5 } from '../view';

export interface AttackGeom {
  x: number;
  groundY: number;
  scale: number;
  /** 迫る先（群衆の頭上あたり）の y */
  targetY: number;
}

/** 攻撃の進行度 p(0..1) に応じた描画。p<=0 なら何もしない */
export function drawBossAttack(
  ctx: CanvasRenderingContext2D,
  v: View,
  kind: BossVisualKind,
  p: number,
  g: AttackGeom,
  time: number,
  ultimate = false,
  world?: string,
): void {
  if (p <= 0.01) return;
  const u = v.u;
  const s = g.scale;
  const e = Math.pow(clamp(p, 0, 1), 1.5);
  const sx = g.x;
  const sy = g.groundY - 170 * u * s;
  const ey = g.targetY - 30 * u;
  const y = lerp(sy, ey, e);
  const k = (0.3 + 1.5 * e) * u; // 手前ほど大きく
  ctx.save();
  ctx.globalAlpha = clamp(0.35 + p * 1.2, 0, 1);
  if (ultimate) {
    // 本気モード：発光オーラ＋粒子増量、攻撃全体を約 1.6 倍に
    drawUltimateGlow(ctx, sx, y, u, e, time);
    ctx.translate(sx, y);
    ctx.scale(ULT_SCALE, ULT_SCALE);
    ctx.translate(-sx, -y);
  }
  const draw = ATTACK_DRAWERS[`${world}/${kind}`] ?? ATTACK_DRAWERS[kind] ?? drawGenericWave;
  draw({ ctx, v, g, sx, sy, y, k, e, time });
  ctx.restore();
}

/** 攻撃描画に渡す共通パラメータ */
export interface AttackArgs {
  ctx: CanvasRenderingContext2D;
  v: View;
  g: AttackGeom;
  sx: number; // 発射元 x
  sy: number; // 発射元 y
  y: number; // 現在 y
  k: number; // 手前ほど大きくなるスケール
  e: number; // 進行度（イージング済み）
  time: number;
}
export type AttackDrawer = (a: AttackArgs) => void;

/** ボス種別 → 攻撃描画。新時代のボスは 1 行登録するだけ（未登録は汎用エネルギー波） */
export const ATTACK_DRAWERS: Record<string, AttackDrawer> = {
  student: (a) => drawBook(a.ctx, a.v, a.g, a.sx, a.y, a.k, a.e, a.time),
  baron: (a) => drawStomp(a.ctx, a.v, a.g, a.e, a.time),
  duchess: (a) => drawWindBlades(a.ctx, a.sx, a.sy, a.y, a.k, a.e, a.time),
  prince: (a) => drawSlashWaves(a.ctx, a.v, a.sx, a.sy, a.y, a.k, a.e, a.time),
  king: (a) => drawThunder(a.ctx, a.v, a.g, a.sx, a.y, a.k, a.e, a.time),
  scribe: (a) => drawScrollStorm(a),
  charioteer: (a) => drawDustCharge(a),
  dancer: (a) => drawGoldRibbons(a),
  queen: (a) => drawCobraSand(a),
  pharaoh: (a) => drawPyramidThunder(a),
  hermes: (a) => drawWingRings(a),
  anubis: (a) => drawGoldScale(a),
  athena: (a) => drawAegisFlash(a),
  cthulhu: (a) => drawCosmicWave(a),
  zeus: (a) => drawSkyThunder(a),
  hunter: (a) => drawAxeShock(a),
  tamer: (a) => drawLeafWind(a),
  shaman: (a) => drawTotemRing(a),
  mammoth: (a) => drawGlacierCrush(a),
  tyranno: (a) => drawLavaEruption(a),
  mole: (a) => drawRockSpark(a),
  mushroom: (a) => drawSporeSwirl(a),
  crystal: (a) => drawPrismCross(a),
  magma: (a) => drawMagmaShock(a),
  emperor: (a) => drawCrystalNova(a),
  elite: (a) => drawHoloGraph(a),
  secbot: (a) => drawCyberLaserNet(a),
  hacker: (a) => drawCodeVortex(a),
  ceo: (a) => drawBigBangCoins(a),
  ai: (a) => drawHoloPulse(a),
  pirate: (a) => drawPlasmaCrescent(a),
  alien: (a) => drawStampBarrage(a),
  admiral: (a) => drawTwinStarCannon(a),
  princess: (a) => drawStardustWaltz(a),
  'space/emperor': (a) => drawBigBangNebula(a),
  catfish: (a) => drawRainbowFishSplash(a),
  blocks: (a) => drawBlockShower(a),
  rabbit: (a) => drawAlarmRings(a),
  monster: (a) => drawRainbowTornado(a),
  dreamking: (a) => drawCrayonRainbowBurst(a),
};

/** 未登録種別のフォールバック：白金色のエネルギー波が迫る */
function drawGenericWave({ ctx, sx, y, k, e, time }: AttackArgs): void {
  const R = 46 * k;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const gr = ctx.createRadialGradient(sx, y, R * 0.1, sx, y, R);
  gr.addColorStop(0, 'rgba(255,255,255,0.9)');
  gr.addColorStop(0.5, 'rgba(250,204,21,0.5)');
  gr.addColorStop(1, 'rgba(250,204,21,0)');
  ctx.fillStyle = gr;
  ctx.beginPath();
  ctx.ellipse(sx, y, R * (1 + 0.1 * Math.sin(time * 12)), R * 0.8 * (0.6 + e), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

const ULT_SCALE = 1.6;

/** 本気必殺技の攻撃に重ねる赤紫の発光オーラと火の粉 */
function drawUltimateGlow(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, e: number, t: number): void {
  const R = (90 + 150 * e) * u;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, y, R * 0.1, x, y, R);
  g.addColorStop(0, 'rgba(251,113,133,0.7)');
  g.addColorStop(0.55, 'rgba(192,38,211,0.4)');
  g.addColorStop(1, 'rgba(126,34,206,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, R, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 16; i++) {
    const f = (t * 1.6 + i / 16) % 1;
    const a = i * 2.4 + t * 2;
    const r = R * (0.3 + 0.9 * f);
    ctx.fillStyle = `rgba(${i % 2 ? '253,224,71' : '244,114,182'},${0.85 * (1 - f)})`;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8, Math.max(1.5, (6 - 4 * f) * u), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** student: 集中オーラ＋回転しながら迫る分厚い本 */
function drawBook(ctx: CanvasRenderingContext2D, v: View, g: AttackGeom, x: number, y: number, k: number, e: number, t: number): void {
  const u = v.u;
  const hx = g.x;
  const hy = g.groundY - 250 * u * g.scale;
  // 集中線オーラ（ボス頭まわり）
  ctx.strokeStyle = 'rgba(250,204,21,0.8)';
  ctx.lineWidth = Math.max(2, 3 * u);
  ctx.lineCap = 'round';
  const n = 14;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + t * 1.2;
    const r0 = (70 + 18 * Math.sin(t * 9 + i)) * u * g.scale;
    const r1 = r0 + (50 + 90 * e) * u * g.scale;
    ctx.beginPath();
    ctx.moveTo(hx + Math.cos(a) * r0, hy + Math.sin(a) * r0);
    ctx.lineTo(hx + Math.cos(a) * r1, hy + Math.sin(a) * r1);
    ctx.stroke();
  }
  // 本
  const w = 110 * k;
  const h = 78 * k;
  ctx.save();
  ctx.translate(x + Math.sin(t * 3) * 6 * u * e, y);
  ctx.rotate(t * 7 + e * 6);
  ctx.fillStyle = '#7C2D12';
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = Math.max(2, 4 * k);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.rect(-w / 2, -h / 2, w, h);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FEF3C7';
  ctx.fillRect(-w / 2 + w * 0.08, -h / 2 + h * 0.12, w * 0.84, h * 0.76);
  ctx.fillStyle = '#B45309';
  ctx.fillRect(-w / 2, -h / 2, w * 0.1, h);
  ctx.strokeStyle = '#B45309';
  ctx.lineWidth = Math.max(1, 2 * k);
  for (let i = 0; i < 3; i++) {
    const ly = -h * 0.25 + i * h * 0.25;
    ctx.beginPath();
    ctx.moveTo(-w * 0.28, ly);
    ctx.lineTo(w * 0.34, ly);
    ctx.stroke();
  }
  ctx.restore();
}

/** baron: ズンズン近づく土煙＋体当たりオーラ（前傾はボス側の lunge で表現） */
function drawStomp(ctx: CanvasRenderingContext2D, v: View, g: AttackGeom, e: number, t: number): void {
  const u = v.u;
  const gy = g.groundY;
  const reach = lerp(0, Math.max(0, g.targetY - gy) * 0.9, e);
  // 足元から手前へ広がる土煙
  for (let i = 0; i < 7; i++) {
    const f = (t * 1.6 + i / 7) % 1;
    const side = i % 2 ? 1 : -1;
    const px = g.x + side * (30 + f * 110 + i * 8) * u * g.scale;
    const py = gy + reach * (0.2 + 0.8 * f) * 0.6 + (Math.sin(t * 10 + i) * 3 * u);
    const r = (18 + 40 * f) * u * (0.6 + 0.8 * e);
    ctx.fillStyle = `rgba(214,200,170,${0.6 * (1 - f)})`;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // 体当たりの赤いオーラ（足元の楕円＋中央の衝撃アーク）
  ctx.strokeStyle = 'rgba(239,68,68,0.85)';
  ctx.lineWidth = Math.max(3, 8 * u * (0.5 + e));
  for (let i = 0; i < 3; i++) {
    const f = (e * 1.4 + i * 0.22) % 1;
    const r = (60 + 240 * f) * u * (0.5 + e);
    ctx.globalAlpha *= 0.5 + 0.5 * (1 - f);
    ctx.beginPath();
    ctx.ellipse(g.x, gy - 10 * u + reach * f * 0.5, r, r * 0.25, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
  }
}

/** duchess: 金扇子から膨らむ風の刃 */
function drawWindBlades(ctx: CanvasRenderingContext2D, x0: number, y0: number, y: number, k: number, e: number, t: number): void {
  // 扇子（ボス側に小さく）
  ctx.save();
  ctx.translate(x0 + 70 * k * 0.4, y0 - 20 * k * 0.4);
  ctx.rotate(-0.4 + Math.sin(t * 8) * 0.15);
  ctx.fillStyle = '#FBBF24';
  ctx.strokeStyle = '#92400E';
  ctx.lineWidth = Math.max(1.5, 3 * k * 0.5);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, 50 * k * 0.6, -Math.PI * 0.95, -Math.PI * 0.05);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  // 風の刃（三日月）を複数、時間差で
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const f = clamp(e * 1.15 - i * 0.12, 0, 1);
    if (f <= 0) continue;
    const by = lerp(y0, y, f);
    const R = (40 + 190 * f) * (k / (0.3 + 1.5 * e || 1)) * 0.9;
    ctx.strokeStyle = i % 2 ? 'rgba(167,243,208,0.9)' : 'rgba(255,255,255,0.9)';
    ctx.lineWidth = Math.max(2, 14 * k * (1 - f * 0.4));
    ctx.beginPath();
    ctx.ellipse(x0 + Math.sin(t * 6 + i) * 6, by, R, R * 0.28, 0, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();
  }
}

/** prince: 銀剣から伸びる斬撃波 */
function drawSlashWaves(ctx: CanvasRenderingContext2D, v: View, x0: number, y0: number, y: number, k: number, e: number, t: number): void {
  const u = v.u;
  // 銀剣（ボス前で斜めに光る）
  ctx.save();
  ctx.translate(x0 - 60 * u * 0.6, y0 - 10 * u);
  ctx.rotate(-0.9 + Math.sin(t * 10) * 0.08);
  ctx.fillStyle = '#E2E8F0';
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = Math.max(1.5, 2.5 * u);
  ctx.beginPath();
  ctx.moveTo(-4 * u, 0);
  ctx.lineTo(0, -90 * u);
  ctx.lineTo(4 * u, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  // 斜めの斬撃波
  ctx.lineCap = 'round';
  for (let i = 0; i < 2; i++) {
    const f = clamp(e * 1.2 - i * 0.2, 0, 1);
    if (f <= 0) continue;
    const by = lerp(y0, y, f);
    const w = (60 + 230 * f) * u;
    const sgn = i ? -1 : 1;
    ctx.strokeStyle = 'rgba(186,230,253,0.95)';
    ctx.lineWidth = Math.max(3, 16 * k * (1 - f * 0.5));
    ctx.beginPath();
    ctx.moveTo(x0 - w * sgn, by - w * 0.35);
    ctx.quadraticCurveTo(x0, by + w * 0.12, x0 + w * sgn, by + w * 0.45);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = Math.max(1.5, 5 * k);
    ctx.stroke();
  }
}

/** king: 頭上〜前方から迫る黄金の雷撃オーラ */
function drawThunder(ctx: CanvasRenderingContext2D, v: View, g: AttackGeom, x: number, y: number, k: number, e: number, t: number): void {
  const u = v.u;
  const topY = g.groundY - 380 * u * g.scale;
  // 黄金のオーラ（頭上から広がる光）
  const rg = ctx.createRadialGradient(x, topY, 10 * u, x, topY, (120 + 260 * e) * u);
  rg.addColorStop(0, 'rgba(253,224,71,0.85)');
  rg.addColorStop(1, 'rgba(253,224,71,0)');
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.arc(x, topY, (120 + 260 * e) * u, 0, Math.PI * 2);
  ctx.fill();
  // ジグザグ稲妻（毎フレーム少し揺らす）
  const seg = 9;
  const bolts = e > 0.6 ? 3 : 2;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (let b = 0; b < bolts; b++) {
    const bx = x + (b - (bolts - 1) / 2) * 60 * u * (0.4 + e);
    const endY = lerp(topY, y + 40 * u, 0.4 + 0.6 * e);
    ctx.beginPath();
    ctx.moveTo(bx, topY);
    for (let i = 1; i <= seg; i++) {
      const f = i / seg;
      const jx = Math.sin(t * 40 + i * 2.3 + b * 5) * 26 * u * (0.5 + e);
      ctx.lineTo(bx + jx * (i < seg ? 1 : 0.4), lerp(topY, endY, f));
    }
    ctx.strokeStyle = 'rgba(250,204,21,0.9)';
    ctx.lineWidth = Math.max(3, 14 * k);
    ctx.stroke();
    ctx.strokeStyle = '#FFFBEB';
    ctx.lineWidth = Math.max(1.5, 5 * k);
    ctx.stroke();
  }
  ctx.fillStyle = '#FFFBEB';
  for (let i = 0; i < 4; i++) {
    const a = t * 3 + i * 1.6;
    star5(ctx, x + Math.cos(a) * 110 * u * (0.5 + e), topY + Math.sin(a * 1.3) * 50 * u, (6 + 8 * e) * u);
  }
}

/** scribe: 渦を巻いて迫るパピルスの巻物（象形文字風のしるし付き） */
function drawScrollStorm({ ctx, v, sx, sy, y, k, e, time: t }: AttackArgs): void {
  const u = v.u;
  ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const f = clamp(e * 1.2 - i * 0.08, 0, 1);
    if (f <= 0) continue;
    const a = t * 3 + i * 1.26 + f * 5;
    const R = (60 + 110 * (1 - f * 0.5)) * u * (0.5 + e);
    const px = sx + Math.cos(a) * R;
    const py = lerp(sy, y, f) + Math.sin(a) * R * 0.35;
    const w = 70 * k * 0.9;
    const h = 40 * k * 0.9;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(Math.sin(a) * 0.5 + t * 2);
    ctx.fillStyle = '#FEF3C7';
    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = Math.max(1.5, 2.5 * k);
    ctx.beginPath();
    ctx.rect(-w / 2, -h / 2, w, h);
    ctx.fill();
    ctx.stroke();
    // 巻き端（両端の筒）
    ctx.fillStyle = '#D97706';
    ctx.fillRect(-w / 2 - h * 0.1, -h / 2 - h * 0.08, h * 0.2, h * 1.16);
    ctx.fillRect(w / 2 - h * 0.1, -h / 2 - h * 0.08, h * 0.2, h * 1.16);
    // 象形文字風のしるし
    ctx.strokeStyle = '#1D4ED8';
    ctx.lineWidth = Math.max(1, 2 * k);
    for (let j = 0; j < 3; j++) {
      const gx = -w * 0.28 + j * w * 0.28;
      ctx.beginPath();
      if (j === 0) ctx.arc(gx, 0, h * 0.14, 0, Math.PI * 2);
      else if (j === 1) {
        ctx.moveTo(gx, -h * 0.22);
        ctx.lineTo(gx, h * 0.22);
        ctx.moveTo(gx - h * 0.12, -h * 0.08);
        ctx.lineTo(gx + h * 0.12, -h * 0.08);
      } else {
        ctx.moveTo(gx - h * 0.14, h * 0.15);
        ctx.quadraticCurveTo(gx, -h * 0.25, gx + h * 0.14, h * 0.15);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
}

/** charioteer: 砂塵を巻き上げて突進する戦車（車輪と馬のシルエット） */
function drawDustCharge({ ctx, v, g, sx, sy, y, k, e, time: t }: AttackArgs): void {
  const u = v.u;
  // 前へ流れる砂のすじ
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(217,119,6,0.55)';
  ctx.lineWidth = Math.max(2, 5 * u);
  for (let i = 0; i < 9; i++) {
    const f = (t * 2.2 + i / 9) % 1;
    const dx = (i - 4) * 38 * u * (0.4 + e);
    const yy = lerp(sy, y + 30 * u, f);
    const len = (20 + 90 * f) * u;
    ctx.beginPath();
    ctx.moveTo(sx + dx * (0.3 + f), yy - len);
    ctx.lineTo(sx + dx * (0.3 + f), yy);
    ctx.stroke();
  }
  // 土煙
  for (let i = 0; i < 7; i++) {
    const f = (t * 1.5 + i / 7) % 1;
    const side = i % 2 ? 1 : -1;
    const px = sx + side * (20 + f * 120 + i * 6) * u * (0.5 + e);
    const py = lerp(sy, y, e) + f * 40 * u + Math.sin(t * 9 + i) * 3 * u;
    ctx.fillStyle = `rgba(222,190,130,${0.6 * (1 - f)})`;
    ctx.beginPath();
    ctx.arc(px, py, (14 + 38 * f) * u * (0.6 + e), 0, Math.PI * 2);
    ctx.fill();
  }
  // 戦車の影（馬の頭＋車輪）
  ctx.save();
  ctx.translate(sx, y);
  ctx.scale(k * 0.9, k * 0.9);
  ctx.fillStyle = 'rgba(120,53,15,0.85)';
  ctx.strokeStyle = '#451A03';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-60, 10);
  ctx.lineTo(-60, -18);
  ctx.lineTo(-20, -18);
  ctx.lineTo(-20, 10);
  ctx.closePath();
  ctx.fill();
  // 馬の頭
  ctx.beginPath();
  ctx.moveTo(20, 10);
  ctx.lineTo(28, -30);
  ctx.lineTo(44, -48);
  ctx.lineTo(58, -40);
  ctx.lineTo(50, -26);
  ctx.lineTo(52, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#FDE68A';
  ctx.beginPath();
  ctx.arc(48, -38, 2.5, 0, Math.PI * 2);
  ctx.fill();
  // 回る車輪
  ctx.strokeStyle = '#FBBF24';
  ctx.lineWidth = 4;
  ctx.translate(-40, 12);
  ctx.rotate(t * 14);
  ctx.beginPath();
  ctx.arc(0, 0, 20, 0, Math.PI * 2);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * 20, Math.sin(a) * 20);
  }
  ctx.stroke();
  ctx.restore();
  void g;
}

/** dancer: 金のリボンが渦を巻いて迫り、きらきら光る */
function drawGoldRibbons({ ctx, v, sx, sy, y, k, e, time: t }: AttackArgs): void {
  const u = v.u;
  ctx.lineCap = 'round';
  const seg = 14;
  for (let r = 0; r < 4; r++) {
    const base = t * 4 + r * (Math.PI / 2);
    ctx.beginPath();
    for (let i = 0; i <= seg; i++) {
      const f = i / seg;
      const a = base + f * 6;
      const R = (20 + 150 * f) * u * (0.5 + e);
      const px = sx + Math.cos(a) * R;
      const py = lerp(sy, y, e) + f * 20 * u + Math.sin(a) * R * 0.3;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = r % 2 ? 'rgba(244,114,182,0.9)' : 'rgba(251,191,36,0.95)';
    ctx.lineWidth = Math.max(3, 12 * k);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,251,235,0.85)';
    ctx.lineWidth = Math.max(1, 3.5 * k);
    ctx.stroke();
  }
  ctx.fillStyle = '#FFFBEB';
  for (let i = 0; i < 6; i++) {
    const a = t * 3 + i * 1.05;
    const r = (60 + 100 * ((t + i * 0.37) % 1)) * u * (0.5 + e);
    star5(ctx, sx + Math.cos(a) * r, lerp(sy, y, e) + Math.sin(a) * r * 0.35, (5 + 6 * e) * u);
  }
}

/** queen: 金色の砂嵐の渦にコブラの頭が浮かぶ */
function drawCobraSand({ ctx, v, sx, sy, y, k, e, time: t }: AttackArgs): void {
  const u = v.u;
  const cy = lerp(sy, y, e);
  // 金の砂粒の渦
  for (let i = 0; i < 18; i++) {
    const f = (t * 1.3 + i / 18) % 1;
    const a = i * 2.4 + t * 5;
    const r = (30 + 150 * f) * u * (0.5 + e);
    ctx.fillStyle = `rgba(${i % 3 ? '251,191,36' : '254,243,199'},${0.85 * (1 - f)})`;
    ctx.beginPath();
    ctx.arc(sx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.4, Math.max(1.5, (5 - 3 * f) * u), 0, Math.PI * 2);
    ctx.fill();
  }
  // コブラのシルエット（広がったフードと頭）
  ctx.save();
  ctx.translate(sx, cy);
  ctx.scale(k * 0.9, k * 0.9);
  ctx.rotate(Math.sin(t * 5) * 0.08);
  ctx.fillStyle = 'rgba(180,83,9,0.9)';
  ctx.strokeStyle = '#FDE68A';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-8, 60);
  ctx.quadraticCurveTo(-14, 20, -44, -6);
  ctx.quadraticCurveTo(-34, -46, 0, -52);
  ctx.quadraticCurveTo(34, -46, 44, -6);
  ctx.quadraticCurveTo(14, 20, 8, 60);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FEF08A';
  ctx.beginPath();
  ctx.arc(-9, -28, 3.5, 0, Math.PI * 2);
  ctx.arc(9, -28, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** pharaoh: 黄金のピラミッドが光り、金の稲妻が降りそそぐ */
function drawPyramidThunder({ ctx, v, g, sx, y, k, e, time: t }: AttackArgs): void {
  const u = v.u;
  const topY = g.groundY - 380 * u * g.scale;
  const R = (120 + 260 * e) * u;
  const rg = ctx.createRadialGradient(sx, topY, 10 * u, sx, topY, R);
  rg.addColorStop(0, 'rgba(253,224,71,0.85)');
  rg.addColorStop(1, 'rgba(253,224,71,0)');
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.arc(sx, topY, R, 0, Math.PI * 2);
  ctx.fill();
  // 光るピラミッド
  const pw = (60 + 70 * e) * u;
  const ph = pw * 0.9;
  ctx.fillStyle = `rgba(251,191,36,${0.6 + 0.3 * Math.sin(t * 12)})`;
  ctx.strokeStyle = '#FFFBEB';
  ctx.lineWidth = Math.max(2, 3 * u);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(sx, topY - ph * 0.6);
  ctx.lineTo(sx + pw, topY + ph * 0.4);
  ctx.lineTo(sx - pw, topY + ph * 0.4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // 金の稲妻
  const seg = 9;
  const bolts = e > 0.6 ? 3 : 2;
  ctx.lineCap = 'round';
  const startY = topY + ph * 0.4;
  for (let b = 0; b < bolts; b++) {
    const bx = sx + (b - (bolts - 1) / 2) * 60 * u * (0.4 + e);
    const endY = lerp(startY, y + 40 * u, 0.4 + 0.6 * e);
    ctx.beginPath();
    ctx.moveTo(bx, startY);
    for (let i = 1; i <= seg; i++) {
      const f = i / seg;
      const jx = Math.sin(t * 40 + i * 2.3 + b * 5) * 26 * u * (0.5 + e);
      ctx.lineTo(bx + jx * (i < seg ? 1 : 0.4), lerp(startY, endY, f));
    }
    ctx.strokeStyle = 'rgba(245,158,11,0.9)';
    ctx.lineWidth = Math.max(3, 14 * k);
    ctx.stroke();
    ctx.strokeStyle = '#FFFBEB';
    ctx.lineWidth = Math.max(1.5, 5 * k);
    ctx.stroke();
  }
}

// ───────── World 3：神話 ─────────

/** hermes: 空色の音速リングが連なって迫り、白い羽根が舞う */
function drawWingRings({ ctx, v, sx, y, k, e, time: t }: AttackArgs): void {
  const u = v.u;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineWidth = Math.max(2, 7 * k);
  for (let i = 0; i < 4; i++) {
    const f = (e * 1.2 + i * 0.18) % 1;
    const r = (30 + 150 * f) * u * (0.6 + k * 0.5);
    ctx.strokeStyle = `rgba(125,211,252,${0.85 * (1 - f)})`;
    ctx.beginPath();
    ctx.ellipse(sx, y - 10 * u * f, r, r * 0.45, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#FFFFFF';
  for (let i = 0; i < 8; i++) {
    const f = (t * 1.3 + i / 8) % 1;
    const a = i * 2.1 + t * 3;
    const px = sx + Math.cos(a) * 120 * u * f * (0.5 + e);
    const py = y - 30 * u + Math.sin(a) * 50 * u * f;
    ctx.save();
    ctx.globalAlpha = 1 - f;
    ctx.translate(px, py);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.ellipse(0, 0, Math.max(3, 14 * k), Math.max(1.5, 4.5 * k), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/** anubis: 巨大な黄金の天秤が迫り、金の衝撃波が走る */
function drawGoldScale({ ctx, v, g, sx, y, k, e, time: t }: AttackArgs): void {
  const u = v.u;
  const topY = g.groundY - 330 * u * g.scale;
  const cy = lerp(topY, y, 0.45 + 0.5 * e);
  const w = (50 + 90 * e) * u;
  const tilt = Math.sin(t * 7) * 0.18;
  ctx.save();
  ctx.translate(sx, cy);
  ctx.rotate(tilt);
  ctx.strokeStyle = '#FDE68A';
  ctx.fillStyle = 'rgba(251,191,36,0.85)';
  ctx.lineWidth = Math.max(3, 8 * k);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-w, 0);
  ctx.lineTo(w, 0);
  ctx.stroke();
  for (const dir of [-1, 1]) {
    const px = dir * w;
    ctx.lineWidth = Math.max(1.5, 3 * k);
    ctx.beginPath();
    ctx.moveTo(px, 0);
    ctx.lineTo(px - 22 * u, 38 * u);
    ctx.moveTo(px, 0);
    ctx.lineTo(px + 22 * u, 38 * u);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(px, 40 * u, 26 * u, 8 * u, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const R = (50 + 190 * e) * u;
  ctx.strokeStyle = `rgba(253,224,71,${0.8 * (1 - e * 0.5)})`;
  ctx.lineWidth = Math.max(2, 8 * k);
  ctx.beginPath();
  ctx.ellipse(sx, y + 20 * u, R, R * 0.35, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** athena: エメラルドと金の盾の閃光が放射状に広がる */
function drawAegisFlash({ ctx, v, sx, y, k, e, time: t }: AttackArgs): void {
  const u = v.u;
  const R = (60 + 230 * e) * u;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const gr = ctx.createRadialGradient(sx, y, R * 0.05, sx, y, R);
  gr.addColorStop(0, 'rgba(255,255,255,0.95)');
  gr.addColorStop(0.35, 'rgba(52,211,153,0.6)');
  gr.addColorStop(1, 'rgba(16,185,129,0)');
  ctx.fillStyle = gr;
  ctx.beginPath();
  ctx.arc(sx, y, R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(253,224,71,0.85)';
  ctx.lineWidth = Math.max(1.5, 4 * k);
  const rays = 10;
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2 + t * 1.5;
    ctx.beginPath();
    ctx.moveTo(sx + Math.cos(a) * R * 0.25, y + Math.sin(a) * R * 0.25);
    ctx.lineTo(sx + Math.cos(a) * R * 0.95, y + Math.sin(a) * R * 0.95);
    ctx.stroke();
  }
  ctx.restore();
  // 中央の小さな盾
  ctx.fillStyle = '#FDE68A';
  ctx.strokeStyle = '#059669';
  ctx.lineWidth = Math.max(2, 4 * k);
  const sw = (14 + 20 * e) * u;
  ctx.beginPath();
  ctx.moveTo(sx - sw, y - sw);
  ctx.lineTo(sx + sw, y - sw);
  ctx.lineTo(sx + sw, y + sw * 0.2);
  ctx.quadraticCurveTo(sx, y + sw * 1.4, sx - sw, y + sw * 0.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

/** cthulhu: 紫と金のギャラクシー渦と瞬く星 */
function drawCosmicWave({ ctx, v, sx, y, k, e, time: t }: AttackArgs): void {
  const u = v.u;
  const R = (60 + 220 * e) * u;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const gr = ctx.createRadialGradient(sx, y, R * 0.05, sx, y, R);
  gr.addColorStop(0, 'rgba(233,213,255,0.9)');
  gr.addColorStop(0.5, 'rgba(124,58,237,0.5)');
  gr.addColorStop(1, 'rgba(76,29,149,0)');
  ctx.fillStyle = gr;
  ctx.beginPath();
  ctx.ellipse(sx, y, R, R * 0.7, 0, 0, Math.PI * 2);
  ctx.fill();
  // 渦の腕
  for (let arm = 0; arm < 3; arm++) {
    ctx.strokeStyle = arm % 2 ? 'rgba(253,224,71,0.8)' : 'rgba(196,181,253,0.85)';
    ctx.lineWidth = Math.max(1.5, 5 * k);
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const f = i / 24;
      const a = arm * 2.09 + f * 4 + t * 2.5;
      const r = R * 0.9 * f;
      const px = sx + Math.cos(a) * r;
      const py = y + Math.sin(a) * r * 0.7;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.fillStyle = '#FFFFFF';
  for (let i = 0; i < 12; i++) {
    const a = i * 2.4;
    const r = R * (0.2 + 0.8 * ((i * 0.37 + t * 0.4) % 1));
    ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 8 + i);
    ctx.beginPath();
    ctx.arc(sx + Math.cos(a) * r, y + Math.sin(a) * r * 0.7, Math.max(1.5, 3.5 * k), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** zeus: 天空から金とシアンの巨大な雷が何本も落ちる */
function drawSkyThunder({ ctx, v, g, sx, y, k, e, time: t }: AttackArgs): void {
  const u = v.u;
  const topY = g.groundY - 380 * u * g.scale;
  const R = (130 + 250 * e) * u;
  const rg = ctx.createRadialGradient(sx, topY, 10 * u, sx, topY, R);
  rg.addColorStop(0, 'rgba(165,243,252,0.85)');
  rg.addColorStop(1, 'rgba(56,189,248,0)');
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.arc(sx, topY, R, 0, Math.PI * 2);
  ctx.fill();
  const seg = 9;
  const bolts = e > 0.6 ? 4 : 3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let b = 0; b < bolts; b++) {
    const bx = sx + (b - (bolts - 1) / 2) * 62 * u * (0.4 + e);
    const endY = lerp(topY, y + 40 * u, 0.4 + 0.6 * e);
    ctx.beginPath();
    ctx.moveTo(bx, topY);
    for (let i = 1; i <= seg; i++) {
      const f = i / seg;
      const jx = Math.sin(t * 40 + i * 2.3 + b * 5) * 28 * u * (0.5 + e);
      ctx.lineTo(bx + jx * (i < seg ? 1 : 0.4), lerp(topY, endY, f));
    }
    ctx.strokeStyle = b % 2 ? 'rgba(34,211,238,0.9)' : 'rgba(250,204,21,0.9)';
    ctx.lineWidth = Math.max(3, 15 * k);
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = Math.max(1.5, 5 * k);
    ctx.stroke();
  }
}

// ───────── World 4：原始 ─────────

/** hunter: 石斧の衝撃波が広がり、岩のかけらが飛び散る */
function drawAxeShock({ ctx, v, g, sx, y, k, e, time: t }: AttackArgs): void {
  const u = v.u;
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const f = (e * 1.1 + i * 0.22) % 1;
    const r = (30 + 160 * f) * u * (0.6 + k * 0.5);
    ctx.strokeStyle = `rgba(253,186,116,${0.9 * (1 - f)})`;
    ctx.lineWidth = Math.max(3, 9 * k * (1 - f * 0.5));
    ctx.beginPath();
    ctx.ellipse(sx, y, r, r * 0.4, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // 大石斧（回転しながら迫る）
  ctx.translate(sx, y);
  ctx.rotate(Math.sin(t * 9) * 0.5);
  ctx.scale(k, k);
  ctx.fillStyle = '#92400E';
  ctx.fillRect(-4, -42, 8, 84);
  ctx.fillStyle = '#9CA3AF';
  ctx.strokeStyle = '#374151';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(4, -42);
  ctx.lineTo(44, -34);
  ctx.lineTo(36, -2);
  ctx.lineTo(4, -12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  // 飛散する岩
  ctx.fillStyle = '#A8A29E';
  for (let i = 0; i < 9; i++) {
    const f = (t * 1.6 + i / 9) % 1;
    const a = i * 2.3;
    const px = sx + Math.cos(a) * 130 * u * f * (0.5 + e);
    const py = y - 40 * u * Math.sin(f * Math.PI) + f * 50 * u + Math.sin(a) * 20 * u;
    ctx.globalAlpha = 1 - f * 0.6;
    ctx.beginPath();
    ctx.arc(px, py, Math.max(2.5, 8 * k * (1 - f * 0.4)), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  void g;
}

/** tamer: 緑のリーフウィンドが渦を巻いて突進し、葉っぱが舞う */
function drawLeafWind({ ctx, v, sx, sy, y, k, e, time: t }: AttackArgs): void {
  const u = v.u;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(134,239,172,0.6)';
  ctx.lineWidth = Math.max(2, 6 * k);
  for (let i = 0; i < 6; i++) {
    const f = (t * 1.8 + i / 6) % 1;
    const yy = lerp(sy, y + 20 * u, f);
    const w = (20 + 110 * f) * u * (0.5 + e);
    ctx.globalAlpha = 1 - f * 0.7;
    ctx.beginPath();
    ctx.ellipse(sx, yy, w, w * 0.3, 0, Math.PI * 0.1, Math.PI * 1.6);
    ctx.stroke();
  }
  ctx.restore();
  for (let i = 0; i < 12; i++) {
    const f = (t * 1.4 + i / 12) % 1;
    const a = i * 1.9 + t * 4;
    const px = sx + Math.cos(a) * 110 * u * f * (0.4 + e);
    const py = lerp(sy, y, f) + Math.sin(a) * 26 * u;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(a);
    ctx.globalAlpha = 1 - f * 0.5;
    ctx.fillStyle = i % 2 ? '#22C55E' : '#86EFAC';
    ctx.beginPath();
    ctx.ellipse(0, 0, Math.max(4, 15 * k), Math.max(2, 6 * k), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/** shaman: オレンジの炎のトーテムリングが重なって迫る */
function drawTotemRing({ ctx, v, sx, y, k, e, time: t }: AttackArgs): void {
  const u = v.u;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4; i++) {
    const f = (e * 1.1 + i * 0.2) % 1;
    const r = (28 + 140 * f) * u * (0.6 + k * 0.5);
    ctx.strokeStyle = `rgba(${i % 2 ? '251,146,60' : '250,204,21'},${0.9 * (1 - f)})`;
    ctx.lineWidth = Math.max(3, 10 * k);
    ctx.beginPath();
    ctx.ellipse(sx, y - 20 * u * f, r, r * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  // ゆらめく炎の舌
  for (let i = 0; i < 10; i++) {
    const f = (t * 1.5 + i / 10) % 1;
    const a = i * 0.63 + t;
    const px = sx + Math.cos(a) * 100 * u * (0.4 + e);
    const py = y + Math.sin(a) * 35 * u - f * 60 * u;
    ctx.globalAlpha = 1 - f;
    ctx.fillStyle = f < 0.5 ? '#FDE047' : '#F97316';
    ctx.beginPath();
    ctx.ellipse(px, py, Math.max(3, 9 * k * (1 - f * 0.5)), Math.max(5, 16 * k * (1 - f * 0.4)), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** mammoth: 氷青の氷河クラッシュ波が地面を走り、氷柱が突き出す */
function drawGlacierCrush({ ctx, v, g, sx, y, k, e, time: t }: AttackArgs): void {
  const u = v.u;
  const w = (70 + 220 * e) * u;
  const gr = ctx.createLinearGradient(sx - w, 0, sx + w, 0);
  gr.addColorStop(0, 'rgba(186,230,253,0)');
  gr.addColorStop(0.5, 'rgba(125,211,252,0.7)');
  gr.addColorStop(1, 'rgba(186,230,253,0)');
  ctx.fillStyle = gr;
  ctx.beginPath();
  ctx.ellipse(sx, y + 10 * u, w, w * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();
  const n = 7;
  for (let i = 0; i < n; i++) {
    const f = (i - (n - 1) / 2) / ((n - 1) / 2);
    const px = sx + f * w * 0.85;
    const h = (40 + 90 * e) * u * (1 - Math.abs(f) * 0.5) * (0.85 + 0.15 * Math.sin(t * 8 + i));
    const bw = Math.max(5, 16 * k);
    const by = y + 14 * u + Math.abs(f) * 10 * u;
    ctx.fillStyle = i % 2 ? '#E0F2FE' : '#7DD3FC';
    ctx.strokeStyle = '#0369A1';
    ctx.lineWidth = Math.max(1.5, 3 * k * 0.5);
    ctx.beginPath();
    ctx.moveTo(px - bw, by);
    ctx.lineTo(px, by - h);
    ctx.lineTo(px + bw, by);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = '#FFFFFF';
  for (let i = 0; i < 10; i++) {
    const f = (t * 1.2 + i / 10) % 1;
    ctx.globalAlpha = 1 - f;
    ctx.fillRect(sx + Math.cos(i * 2.4) * w * 0.9 * f, y - f * 90 * u + Math.sin(i) * 20 * u, Math.max(2, 5 * k), Math.max(2, 5 * k));
  }
  ctx.globalAlpha = 1;
  void g;
}

/** tyranno: 火山の噴火。溶岩弾が降り、炎の波が迫る */
function drawLavaEruption({ ctx, v, g, sx, y, k, e, time: t }: AttackArgs): void {
  const u = v.u;
  const topY = g.groundY - 360 * u * g.scale;
  const R = (110 + 220 * e) * u;
  const rg = ctx.createRadialGradient(sx, topY, 8 * u, sx, topY, R);
  rg.addColorStop(0, 'rgba(254,240,138,0.85)');
  rg.addColorStop(0.5, 'rgba(249,115,22,0.45)');
  rg.addColorStop(1, 'rgba(220,38,38,0)');
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.arc(sx, topY, R, 0, Math.PI * 2);
  ctx.fill();
  // 降り注ぐ溶岩弾
  for (let i = 0; i < 11; i++) {
    const f = (t * 1.1 + i / 11) % 1;
    const px = sx + (((i * 0.37) % 1) - 0.5) * 300 * u * (0.4 + e) + Math.sin(t * 3 + i) * 10 * u;
    const py = lerp(topY, y + 30 * u, f * f);
    const r = Math.max(4, (9 + (i % 3) * 4) * k);
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(px, py, r * 1.5, 0, Math.PI * 2);
    ctx.globalAlpha = 0.5;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = i % 2 ? '#EF4444' : '#F97316';
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // 手前に走る炎の波
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 3; i++) {
    const f = (e * 1.1 + i * 0.25) % 1;
    const r = (40 + 190 * f) * u * (0.6 + k * 0.4);
    ctx.strokeStyle = `rgba(251,146,60,${0.9 * (1 - f)})`;
    ctx.lineWidth = Math.max(3, 11 * k * (1 - f * 0.4));
    ctx.beginPath();
    ctx.ellipse(sx, y + 10 * u, r, r * 0.3, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

// ───────── World 5：地底 ─────────

/** mole: 黄金つるはしが岩を砕き、金色のスパーク波と岩かけらが広がる */
function drawRockSpark({ ctx, v, sx, y, k, e, time: t }: AttackArgs): void {
  const u = v.u;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const f = (e * 1.1 + i * 0.25) % 1;
    const r = (30 + 160 * f) * u * (0.6 + k * 0.5);
    ctx.strokeStyle = `rgba(253,224,71,${0.9 * (1 - f)})`;
    ctx.lineWidth = Math.max(3, 9 * k * (1 - f * 0.5));
    ctx.beginPath();
    ctx.ellipse(sx, y, r, r * 0.4, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  // 黄金つるはし（振り下ろしながら迫る）
  ctx.save();
  ctx.translate(sx, y);
  ctx.rotate(Math.sin(t * 9) * 0.5);
  ctx.scale(k, k);
  ctx.fillStyle = '#92400E';
  ctx.fillRect(-4, -40, 8, 84);
  ctx.fillStyle = '#FACC15';
  ctx.strokeStyle = '#B45309';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-46, -26);
  ctx.quadraticCurveTo(0, -56, 46, -26);
  ctx.lineTo(40, -18);
  ctx.quadraticCurveTo(0, -42, -40, -18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  // 岩かけら＋スパーク
  for (let i = 0; i < 10; i++) {
    const f = (t * 1.6 + i / 10) % 1;
    const a = i * 2.3;
    const px = sx + Math.cos(a) * 130 * u * f * (0.5 + e);
    const py = y - 40 * u * Math.sin(f * Math.PI) + f * 50 * u + Math.sin(a) * 20 * u;
    ctx.globalAlpha = 1 - f * 0.6;
    ctx.fillStyle = i % 3 === 0 ? '#FEF08A' : '#A8A29E';
    ctx.beginPath();
    ctx.arc(px, py, Math.max(2.5, 8 * k * (1 - f * 0.4)), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** mushroom: ピンク＆シアンのキラキラ胞子が渦を巻いて迫る */
function drawSporeSwirl({ ctx, v, sx, sy, y, k, e, time: t }: AttackArgs): void {
  const u = v.u;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 18; i++) {
    const f = (t * 0.9 + i / 18) % 1;
    const a = i * 0.9 + t * 3.5 + f * 5;
    const rad = (14 + 120 * f) * u * (0.5 + e);
    const px = sx + Math.cos(a) * rad;
    const py = lerp(sy, y, f) + Math.sin(a) * rad * 0.3;
    const r = Math.max(3, 9 * k * (1 - f * 0.3));
    ctx.globalAlpha = Math.sin(f * Math.PI) * 0.9;
    ctx.fillStyle = i % 2 ? '#F9A8D4' : '#67E8F9';
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
    // キラッと十字
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = Math.max(1, 1.8 * k);
    ctx.beginPath();
    ctx.moveTo(px - r * 1.4, py);
    ctx.lineTo(px + r * 1.4, py);
    ctx.moveTo(px, py - r * 1.4);
    ctx.lineTo(px, py + r * 1.4);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.lineCap = 'round';
  for (let i = 0; i < 2; i++) {
    const f = (e * 1.1 + i * 0.4) % 1;
    const r = (30 + 140 * f) * u * (0.6 + k * 0.4);
    ctx.strokeStyle = `rgba(${i ? '103,232,249' : '249,168,212'},${0.7 * (1 - f)})`;
    ctx.lineWidth = Math.max(3, 8 * k);
    ctx.beginPath();
    ctx.ellipse(sx, y, r, r * 0.35, t * 2, 0, Math.PI * 1.5);
    ctx.stroke();
  }
  ctx.restore();
}

/** crystal: 水色プリズム水晶の十字斬撃が迫る */
function drawPrismCross({ ctx, v, sx, y, k, e, time: t }: AttackArgs): void {
  const u = v.u;
  const L = (50 + 170 * e) * u * (0.6 + k * 0.4);
  const w = Math.max(4, 14 * k);
  ctx.save();
  ctx.translate(sx, y);
  ctx.globalCompositeOperation = 'lighter';
  ctx.rotate(Math.sin(t * 2) * 0.1);
  for (let b = 0; b < 2; b++) {
    ctx.save();
    ctx.rotate(Math.PI / 4 + b * (Math.PI / 2));
    const gr = ctx.createLinearGradient(-L, 0, L, 0);
    gr.addColorStop(0, 'rgba(125,211,252,0)');
    gr.addColorStop(0.5, 'rgba(224,242,254,0.95)');
    gr.addColorStop(1, 'rgba(125,211,252,0)');
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.moveTo(-L, 0);
    ctx.lineTo(0, -w);
    ctx.lineTo(L, 0);
    ctx.lineTo(0, w);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // 中心の水晶
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#BAE6FD';
  ctx.strokeStyle = '#0284C7';
  ctx.lineWidth = Math.max(2, 3 * k * 0.6);
  const c = 22 * k;
  ctx.beginPath();
  ctx.moveTo(0, -c * 1.4);
  ctx.lineTo(c * 0.8, 0);
  ctx.lineTo(0, c * 1.4);
  ctx.lineTo(-c * 0.8, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  // きらめく破片
  ctx.fillStyle = '#FFFFFF';
  for (let i = 0; i < 10; i++) {
    const f = (t * 1.3 + i / 10) % 1;
    const a = i * 2.1;
    ctx.globalAlpha = 1 - f;
    ctx.fillRect(sx + Math.cos(a) * L * f, y + Math.sin(a) * L * 0.5 * f, Math.max(2, 5 * k), Math.max(2, 5 * k));
  }
  ctx.globalAlpha = 1;
}

/** magma: 溶岩ハンマーの灼熱ショックウェーブが地面を走る */
function drawMagmaShock({ ctx, v, sx, y, k, e, time: t }: AttackArgs): void {
  const u = v.u;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4; i++) {
    const f = (e * 1.1 + i * 0.22) % 1;
    const r = (30 + 190 * f) * u * (0.6 + k * 0.4);
    ctx.strokeStyle = `rgba(${i % 2 ? '239,68,68' : '251,146,60'},${0.9 * (1 - f)})`;
    ctx.lineWidth = Math.max(3, 12 * k * (1 - f * 0.4));
    ctx.beginPath();
    ctx.ellipse(sx, y + 10 * u, r, r * 0.3, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  // 溶岩ハンマー（振り下ろす）
  ctx.save();
  ctx.translate(sx, y - 20 * u);
  ctx.rotate(-0.5 + Math.abs(Math.sin(t * 5)) * 0.9);
  ctx.scale(k, k);
  ctx.fillStyle = '#78350F';
  ctx.fillRect(-4, -8, 8, 70);
  ctx.fillStyle = '#F97316';
  ctx.strokeStyle = '#7F1D1D';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.rect(-28, -40, 56, 34);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FDE047';
  ctx.fillRect(-20, -32, 40, 6);
  ctx.restore();
  // 火の粉
  for (let i = 0; i < 12; i++) {
    const f = (t * 1.4 + i / 12) % 1;
    const a = i * 1.7;
    const px = sx + Math.cos(a) * 120 * u * (0.4 + e) * f;
    const py = y - f * 80 * u * (0.5 + Math.abs(Math.sin(a))) + 10 * u;
    ctx.globalAlpha = 1 - f;
    ctx.fillStyle = f < 0.5 ? '#FDE047' : '#F97316';
    ctx.beginPath();
    ctx.arc(px, py, Math.max(2, 6 * k * (1 - f * 0.5)), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** emperor: 紫＆黄金のクリスタルノヴァが放射状に広がる */
function drawCrystalNova({ ctx, v, sx, y, k, e, time: t }: AttackArgs): void {
  const u = v.u;
  const R = (60 + 200 * e) * u * (0.6 + k * 0.4);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const rg = ctx.createRadialGradient(sx, y, 4 * u, sx, y, R);
  rg.addColorStop(0, 'rgba(254,240,138,0.85)');
  rg.addColorStop(0.5, 'rgba(192,132,252,0.45)');
  rg.addColorStop(1, 'rgba(126,34,206,0)');
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.arc(sx, y, R, 0, Math.PI * 2);
  ctx.fill();
  // 放射光（回転する結晶の光芒）
  const n = 12;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + t * 0.8;
    const len = R * (i % 2 ? 0.7 : 1);
    const hw = 0.07;
    ctx.fillStyle = i % 2 ? 'rgba(250,204,21,0.6)' : 'rgba(216,180,254,0.65)';
    ctx.beginPath();
    ctx.moveTo(sx, y);
    ctx.lineTo(sx + Math.cos(a - hw) * len, y + Math.sin(a - hw) * len * 0.6);
    ctx.lineTo(sx + Math.cos(a) * len * 1.1, y + Math.sin(a) * len * 0.66);
    ctx.lineTo(sx + Math.cos(a + hw) * len, y + Math.sin(a + hw) * len * 0.6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // 広がるリング
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 2; i++) {
    const f = (e * 1.1 + i * 0.4) % 1;
    ctx.strokeStyle = `rgba(${i ? '250,204,21' : '192,132,252'},${0.9 * (1 - f)})`;
    ctx.lineWidth = Math.max(3, 9 * k);
    ctx.beginPath();
    ctx.ellipse(sx, y, R * f + 10 * u, (R * f + 10 * u) * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  // 舞うクリスタル片
  for (let i = 0; i < 10; i++) {
    const f = (t * 1.2 + i / 10) % 1;
    const a = i * 2.4 + t;
    const px = sx + Math.cos(a) * R * 0.9 * f;
    const py = y + Math.sin(a) * R * 0.5 * f;
    const s = Math.max(3, 9 * k * (1 - f * 0.4));
    ctx.globalAlpha = 1 - f;
    ctx.fillStyle = i % 2 ? '#FDE047' : '#E9D5FF';
    ctx.beginPath();
    ctx.moveTo(px, py - s);
    ctx.lineTo(px + s * 0.6, py);
    ctx.lineTo(px, py + s);
    ctx.lineTo(px - s * 0.6, py);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** elite: 水色ホログラムのグラフ（棒＋折れ線）がスライドして衝撃波に */
function drawHoloGraph({ ctx, v, sx, y, k, e, time: t }: AttackArgs): void {
  const u = v.u;
  const W = (70 + 120 * e) * u * (0.6 + k * 0.4);
  const H = W * 0.7;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // 広がる衝撃波リング
  for (let i = 0; i < 2; i++) {
    const f = (e * 1.1 + i * 0.4) % 1;
    const r = (30 + 170 * f) * u * (0.6 + k * 0.4);
    ctx.strokeStyle = `rgba(103,232,249,${0.8 * (1 - f)})`;
    ctx.lineWidth = Math.max(3, 8 * k);
    ctx.beginPath();
    ctx.ellipse(sx, y, r, r * 0.35, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // ホログラムパネル（左右にスライド）
  ctx.translate(sx + Math.sin(t * 3) * 14 * u, y);
  ctx.fillStyle = 'rgba(56,189,248,0.22)';
  ctx.strokeStyle = 'rgba(165,243,252,0.9)';
  ctx.lineWidth = Math.max(2, 3 * k * 0.7);
  ctx.beginPath();
  ctx.rect(-W / 2, -H / 2, W, H);
  ctx.fill();
  ctx.stroke();
  // 棒グラフ（脈動）
  const n = 5;
  const bw = W / (n * 1.6);
  for (let i = 0; i < n; i++) {
    const h = H * (0.25 + 0.55 * Math.abs(Math.sin(t * 3 + i * 0.9)));
    ctx.fillStyle = i % 2 ? 'rgba(186,230,253,0.8)' : 'rgba(34,211,238,0.8)';
    ctx.fillRect(-W / 2 + bw * 0.5 + i * bw * 1.6, H / 2 - h - 4, bw, h);
  }
  // 折れ線
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(2, 3 * k * 0.7);
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const px = -W / 2 + bw + i * bw * 1.6;
    const py = H / 2 - H * (0.35 + 0.45 * Math.abs(Math.sin(t * 2.2 + i * 1.3)));
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.restore();
}

/** secbot: 赤と青のサイバーレーザー網が走り、スタン波が広がる */
function drawCyberLaserNet({ ctx, v, sx, y, k, e, time: t }: AttackArgs): void {
  const u = v.u;
  const L = (60 + 170 * e) * u * (0.6 + k * 0.4);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  // 交差するレーザー網
  const n = 6;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI + Math.sin(t * 1.5) * 0.25;
    const c = Math.cos(a);
    const s = Math.sin(a) * 0.5;
    ctx.strokeStyle = i % 2 ? 'rgba(248,113,113,0.85)' : 'rgba(96,165,250,0.85)';
    ctx.lineWidth = Math.max(2, 5 * k * 0.8);
    ctx.beginPath();
    ctx.moveTo(sx - c * L, y - s * L);
    ctx.lineTo(sx + c * L, y + s * L);
    ctx.stroke();
  }
  // スタン波（電気リング）
  for (let i = 0; i < 2; i++) {
    const f = (e * 1.1 + i * 0.45) % 1;
    const r = (25 + 170 * f) * u * (0.6 + k * 0.4);
    ctx.strokeStyle = `rgba(${i ? '96,165,250' : '248,113,113'},${0.85 * (1 - f)})`;
    ctx.lineWidth = Math.max(3, 9 * k * (1 - f * 0.4));
    ctx.beginPath();
    ctx.ellipse(sx, y, r, r * 0.38, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // 交点の光
  const gr = ctx.createRadialGradient(sx, y, 2, sx, y, 26 * k);
  gr.addColorStop(0, 'rgba(255,255,255,0.95)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gr;
  ctx.beginPath();
  ctx.arc(sx, y, 26 * k, 0, Math.PI * 2);
  ctx.fill();
  // ピカピカ火花
  for (let i = 0; i < 8; i++) {
    const f = (t * 1.8 + i / 8) % 1;
    const a = i * 2.2;
    ctx.globalAlpha = 1 - f;
    ctx.fillStyle = i % 2 ? '#FCA5A5' : '#93C5FD';
    ctx.fillRect(sx + Math.cos(a) * L * f, y + Math.sin(a) * L * 0.5 * f, Math.max(2, 5 * k), Math.max(2, 5 * k));
  }
  ctx.restore();
}

/** hacker: ネオンピンクと紫のデジタルコードが渦を巻いて迫る */
function drawCodeVortex({ ctx, v, sx, sy, y, k, e, time: t }: AttackArgs): void {
  const u = v.u;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const fs = Math.max(10, 18 * k);
  ctx.font = `bold ${fs}px monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const glyphs = ['0', '1', '<', '>', '{', '}', '/', '#'];
  for (let i = 0; i < 22; i++) {
    const f = (t * 0.8 + i / 22) % 1;
    const a = i * 0.8 + t * 3.2 + f * 6;
    const rad = (12 + 130 * f) * u * (0.5 + e);
    const px = sx + Math.cos(a) * rad;
    const py = lerp(sy, y, f) + Math.sin(a) * rad * 0.3;
    ctx.globalAlpha = Math.sin(f * Math.PI) * 0.95;
    ctx.fillStyle = i % 2 ? '#F472B6' : '#C084FC';
    ctx.fillText(glyphs[(i * 3 + Math.floor(t * 6)) % glyphs.length], px, py);
  }
  ctx.globalAlpha = 1;
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const f = (e * 1.1 + i * 0.3) % 1;
    const r = (25 + 150 * f) * u * (0.6 + k * 0.4);
    ctx.strokeStyle = `rgba(${i % 2 ? '168,85,247' : '236,72,153'},${0.75 * (1 - f)})`;
    ctx.lineWidth = Math.max(3, 7 * k);
    ctx.beginPath();
    ctx.ellipse(sx, y, r, r * 0.35, t * 2.5, 0, Math.PI * 1.5);
    ctx.stroke();
  }
  ctx.restore();
}

/** ceo: 黄金コインのシャワーと光柱が降り注ぐビッグバン */
function drawBigBangCoins({ ctx, v, sx, y, k, e, time: t }: AttackArgs): void {
  const u = v.u;
  const R = (50 + 190 * e) * u * (0.6 + k * 0.4);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // 光柱
  const pw = Math.max(10, 36 * k) * (0.8 + 0.2 * Math.sin(t * 8));
  const lg = ctx.createLinearGradient(sx - pw, 0, sx + pw, 0);
  lg.addColorStop(0, 'rgba(253,224,71,0)');
  lg.addColorStop(0.5, 'rgba(254,249,195,0.85)');
  lg.addColorStop(1, 'rgba(253,224,71,0)');
  ctx.fillStyle = lg;
  ctx.fillRect(sx - pw, y - R * 1.3, pw * 2, R * 1.3 + 12 * u);
  // 爆発グロー
  const rg = ctx.createRadialGradient(sx, y, 4 * u, sx, y, R);
  rg.addColorStop(0, 'rgba(255,255,255,0.85)');
  rg.addColorStop(0.45, 'rgba(250,204,21,0.45)');
  rg.addColorStop(1, 'rgba(250,204,21,0)');
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.arc(sx, y, R, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // 金貨シャワー
  for (let i = 0; i < 14; i++) {
    const f = (t * 1.1 + i / 14) % 1;
    const a = i * 2.3;
    const px = sx + Math.cos(a) * R * 0.9 * f;
    const py = y - R * 0.6 * (1 - f) + Math.sin(a) * 20 * u + f * R * 0.45;
    const cr = Math.max(4, 11 * k * (1 - f * 0.3));
    const sq = Math.abs(Math.cos(t * 6 + i));
    ctx.globalAlpha = 1 - f * 0.5;
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = '#B45309';
    ctx.lineWidth = Math.max(1.5, cr * 0.2);
    ctx.beginPath();
    ctx.ellipse(px, py, cr * (0.25 + 0.75 * sq), cr, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** ai: シアン＆ゴールドの幾何学ホログラムがパルスのように広がる */
function drawHoloPulse({ ctx, v, sx, y, k, e, time: t }: AttackArgs): void {
  const u = v.u;
  const R = (50 + 180 * e) * u * (0.6 + k * 0.4);
  ctx.save();
  ctx.translate(sx, y);
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineJoin = 'round';
  // 多角形パルス（三角・六角・八角が交互に回転）
  for (let i = 0; i < 3; i++) {
    const f = (e * 1.1 + i * 0.3) % 1;
    const r = R * (0.3 + 0.7 * f);
    const sides = 3 + i * 3 - (i === 2 ? 1 : 0);
    ctx.strokeStyle = `rgba(${i % 2 ? '250,204,21' : '34,211,238'},${0.9 * (1 - f)})`;
    ctx.lineWidth = Math.max(2.5, 6 * k * (1 - f * 0.4));
    ctx.beginPath();
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * Math.PI * 2 + t * (i % 2 ? -1 : 1);
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r * 0.55;
      if (j === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
  }
  // 中心のコア
  const gr = ctx.createRadialGradient(0, 0, 2, 0, 0, 30 * k);
  gr.addColorStop(0, 'rgba(255,255,255,0.95)');
  gr.addColorStop(0.5, 'rgba(34,211,238,0.5)');
  gr.addColorStop(1, 'rgba(34,211,238,0)');
  ctx.fillStyle = gr;
  ctx.beginPath();
  ctx.arc(0, 0, 30 * k, 0, Math.PI * 2);
  ctx.fill();
  // 周回するゴールドの粒
  for (let i = 0; i < 10; i++) {
    const a = i * 0.63 + t * 1.5;
    const f = (t * 1.2 + i / 10) % 1;
    ctx.globalAlpha = 1 - f;
    ctx.fillStyle = i % 2 ? '#FDE047' : '#67E8F9';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * R * f, Math.sin(a) * R * 0.55 * f, Math.max(2, 5 * k), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** 小さな 4 方向きらめき星（lighter 合成下で使う） */
function sparkle4(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rot: number): void {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = rot + (i * Math.PI) / 4;
    const rr = i % 2 ? r * 0.28 : r;
    if (i === 0) ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    else ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}

/** pirate: 炎とプラズマの赤い三日月斬撃が次々に迫る */
function drawPlasmaCrescent({ ctx, v, sx, y, k, e, time: t }: AttackArgs): void {
  const u = v.u;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const f = (e * 1.1 + i * 0.3) % 1;
    const R = (30 + 130 * f) * u * (0.6 + k * 0.4);
    const cy = y + (i - 1) * 8 * u;
    const rot = (i - 1) * 0.35;
    const w = Math.max(5, 16 * k * (1 - f * 0.4));
    ctx.save();
    ctx.translate(sx, cy);
    ctx.rotate(rot);
    ctx.scale(1, 0.45);
    ctx.globalAlpha = 0.85 * (1 - f * 0.7);
    // 外側の炎
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.arc(0, 0, R, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    // 内側のプラズマ芯
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = w * 0.4;
    ctx.beginPath();
    ctx.arc(0, 0, R, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.restore();
  }
  // 火の粉
  for (let i = 0; i < 14; i++) {
    const f = (t * 1.2 + i / 14) % 1;
    const a = i * 2.4;
    ctx.globalAlpha = (1 - f) * 0.9;
    ctx.fillStyle = i % 2 ? '#FB923C' : '#F87171';
    const r = Math.max(2, 5 * k * (1 - f));
    ctx.beginPath();
    ctx.arc(sx + Math.cos(a) * 110 * u * f * (0.5 + e), y - Math.abs(Math.sin(a)) * 40 * u * f, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** alien: 水色の銀河ハンコとホログラム弾が弾幕のように迫る */
function drawStampBarrage({ ctx, v, sx, sy, y, k, e, time: t }: AttackArgs): void {
  const u = v.u;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // ホログラム弾幕
  for (let i = 0; i < 18; i++) {
    const f = (t * 0.9 + i / 18) % 1;
    const a = (i / 18 - 0.5) * 1.6;
    const px = sx + Math.sin(a) * 150 * u * f * (0.5 + e);
    const py = lerp(sy, y, f) + Math.cos(a) * 10 * u;
    const r = Math.max(3, 8 * k * (0.4 + f));
    ctx.globalAlpha = Math.sin(f * Math.PI) * 0.9;
    ctx.fillStyle = i % 2 ? '#67E8F9' : '#A5F3FC';
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // 銀河ハンコ（円と十字と星）
  for (let i = 0; i < 2; i++) {
    const f = (e * 1.05 + i * 0.5) % 1;
    const R = (24 + 80 * f) * u * (0.6 + k * 0.4);
    const cx = sx + (i ? 30 : -30) * u * f;
    ctx.save();
    ctx.translate(cx, y);
    ctx.rotate(t * (i ? -1.2 : 1.2));
    ctx.globalAlpha = 0.9 * (1 - f * 0.6);
    ctx.strokeStyle = '#22D3EE';
    ctx.lineWidth = Math.max(3, 6 * k);
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = Math.max(2, 3 * k);
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.62, 0, Math.PI * 2);
    ctx.moveTo(-R, 0);
    ctx.lineTo(R, 0);
    ctx.moveTo(0, -R);
    ctx.lineTo(0, R);
    ctx.stroke();
    ctx.fillStyle = '#E0F2FE';
    sparkle4(ctx, 0, 0, R * 0.35, 0);
    ctx.restore();
  }
  ctx.restore();
}

/** admiral: 金と青のツインスター・レーザー砲が左右から交差して迫る */
function drawTwinStarCannon({ ctx, v, sx, sy, y, k, e, time: t }: AttackArgs): void {
  const u = v.u;
  const spread = (30 + 60 * e) * u;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  const beams: Array<[number, string, string]> = [
    [-1, 'rgba(250,204,21,0.55)', '#FEF08A'],
    [1, 'rgba(59,130,246,0.55)', '#BFDBFE'],
  ];
  for (const [d, outer, core] of beams) {
    const ex = sx + d * spread;
    const wob = Math.sin(t * 14) * 0.15 + 1;
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = outer;
    ctx.lineWidth = Math.max(8, 26 * k) * wob;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, y);
    ctx.stroke();
    ctx.strokeStyle = core;
    ctx.lineWidth = Math.max(3, 9 * k) * wob;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, y);
    ctx.stroke();
    // 先端のスター
    ctx.fillStyle = core;
    ctx.globalAlpha = 0.95;
    sparkle4(ctx, ex, y, Math.max(12, 34 * k), t * 2 * d);
    // ビーム上を流れる光点
    for (let j = 0; j < 4; j++) {
      const f = (t * 1.5 + j / 4) % 1;
      ctx.globalAlpha = 1 - f;
      ctx.beginPath();
      ctx.arc(lerp(sx, ex, f), lerp(sy, y, f), Math.max(2, 5 * k), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/** princess: ピンクと紫のスターダストが渦を巻き、流れ星が横切る */
function drawStardustWaltz({ ctx, v, sx, sy, y, k, e, time: t }: AttackArgs): void {
  const u = v.u;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 26; i++) {
    const f = (t * 0.7 + i / 26) % 1;
    const a = i * 0.9 + t * 2.4 + f * 5;
    const rad = (10 + 120 * f) * u * (0.5 + e);
    const px = sx + Math.cos(a) * rad;
    const py = lerp(sy, y, f) + Math.sin(a) * rad * 0.32;
    ctx.globalAlpha = Math.sin(f * Math.PI) * 0.95;
    ctx.fillStyle = i % 3 === 0 ? '#FDE68A' : i % 3 === 1 ? '#F9A8D4' : '#C4B5FD';
    sparkle4(ctx, px, py, Math.max(3, (5 + 7 * f) * k), a);
  }
  // 流れ星
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const f = (t * 0.8 + i / 3) % 1;
    const hx = sx - 150 * u + 300 * u * f;
    const hy = y - 70 * u + 90 * u * f + i * 8 * u;
    const tl = 60 * u;
    const g = ctx.createLinearGradient(hx - tl, hy - tl * 0.35, hx, hy);
    g.addColorStop(0, 'rgba(244,114,182,0)');
    g.addColorStop(1, 'rgba(255,255,255,0.95)');
    ctx.globalAlpha = Math.sin(f * Math.PI);
    ctx.strokeStyle = g;
    ctx.lineWidth = Math.max(3, 7 * k);
    ctx.beginPath();
    ctx.moveTo(hx - tl, hy - tl * 0.35);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    sparkle4(ctx, hx, hy, Math.max(5, 11 * k), t * 3);
  }
  ctx.restore();
}

/** space/emperor: 紫と黄金のビッグバン星雲が渦を巻いて爆発し、衝撃リングが拡がる */
function drawBigBangNebula({ ctx, v, sx, y, k, e, time: t }: AttackArgs): void {
  const u = v.u;
  const R = (50 + 190 * e) * u * (0.6 + k * 0.4);
  ctx.save();
  ctx.translate(sx, y);
  ctx.globalCompositeOperation = 'lighter';
  // 星雲コア
  const rg = ctx.createRadialGradient(0, 0, 4 * u, 0, 0, R);
  rg.addColorStop(0, 'rgba(255,255,255,0.9)');
  rg.addColorStop(0.3, 'rgba(253,224,71,0.55)');
  rg.addColorStop(0.65, 'rgba(147,51,234,0.4)');
  rg.addColorStop(1, 'rgba(88,28,135,0)');
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, Math.PI * 2);
  ctx.fill();
  // 渦巻きの腕
  ctx.lineCap = 'round';
  for (let arm = 0; arm < 3; arm++) {
    ctx.strokeStyle = arm % 2 ? 'rgba(250,204,21,0.7)' : 'rgba(192,132,252,0.75)';
    ctx.lineWidth = Math.max(3, 8 * k);
    ctx.beginPath();
    for (let j = 0; j <= 14; j++) {
      const f = j / 14;
      const a = arm * 2.094 + t * 2 + f * 4;
      const r = R * 0.9 * f;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r * 0.6;
      if (j === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  // 放射する星
  ctx.fillStyle = '#FEF08A';
  for (let i = 0; i < 12; i++) {
    const f = (t * 0.9 + i / 12) % 1;
    const a = i * 0.5236 + 0.3;
    ctx.globalAlpha = 1 - f;
    sparkle4(ctx, Math.cos(a) * R * f, Math.sin(a) * R * 0.6 * f, Math.max(4, 11 * k * (1 - f * 0.4)), t * 2 + i);
  }
  // 拡がる衝撃リング
  for (let i = 0; i < 2; i++) {
    const f = (t * 0.7 + i * 0.5) % 1;
    ctx.globalAlpha = 0.8 * (1 - f);
    ctx.strokeStyle = i ? '#FACC15' : '#E9D5FF';
    ctx.lineWidth = Math.max(2, 6 * k * (1 - f));
    ctx.beginPath();
    ctx.ellipse(0, 0, R * (0.2 + 0.9 * f), R * (0.2 + 0.9 * f) * 0.55, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

const CRAYON = ['#EF4444', '#F97316', '#FACC15', '#4ADE80', '#38BDF8', '#818CF8', '#F472B6'];

/** catfish: 虹色のスプラッシュと飛び跳ねる小魚 */
function drawRainbowFishSplash({ ctx, v, sx, y, k, e, time: t }: AttackArgs): void {
  const u = v.u;
  const R = (40 + 120 * e) * u * (0.6 + k * 0.4);
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = CRAYON[i];
    ctx.lineWidth = Math.max(3, 7 * k);
    ctx.beginPath();
    ctx.ellipse(sx, y, R * (1 - i * 0.1), R * (1 - i * 0.1) * 0.45, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = 0; i < 8; i++) {
    const f = (t * 0.9 + i / 8) % 1;
    const dir = i % 2 ? 1 : -1;
    const px = sx + dir * R * (0.2 + 0.9 * f) * (0.6 + (i % 3) * 0.25);
    const py = y - Math.sin(f * Math.PI) * R * 0.9;
    const s = Math.max(5, 12 * k);
    ctx.globalAlpha = Math.min(1, 2 * (1 - f));
    ctx.fillStyle = CRAYON[(i * 2) % 7];
    ctx.beginPath();
    ctx.ellipse(px, py, s, s * 0.5, (f - 0.5) * 2 * dir, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(px - dir * s * 0.8, py);
    ctx.lineTo(px - dir * s * 1.7, py - s * 0.6);
    ctx.lineTo(px - dir * s * 1.7, py + s * 0.6);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(px + dir * s * 0.4, py - s * 0.1, Math.max(1.5, s * 0.15), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** blocks: 赤青黄の積み木が降りそそぎ、星のシャワーが散る */
function drawBlockShower({ ctx, v, sx, sy, y, k, e, time: t }: AttackArgs): void {
  const u = v.u;
  const cols = ['#EF4444', '#3B82F6', '#FACC15'];
  ctx.save();
  ctx.lineJoin = 'round';
  for (let i = 0; i < 12; i++) {
    const f = (t * 0.8 + i / 12) % 1;
    const px = sx + Math.sin(i * 2.7) * 110 * u * (0.5 + e);
    const py = lerp(sy, y, f);
    const s = Math.max(6, (10 + 12 * f) * k);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(t * 2 + i);
    ctx.globalAlpha = Math.min(1, f * 4) * 0.95;
    ctx.fillStyle = cols[i % 3];
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = Math.max(2, 3 * k);
    if (i % 4 === 3) {
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.lineTo(s, s * 0.8);
      ctx.lineTo(-s, s * 0.8);
      ctx.closePath();
    } else {
      ctx.beginPath();
      ctx.rect(-s, -s, s * 2, s * 2);
    }
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = '#FEF08A';
  for (let i = 0; i < 10; i++) {
    const f = (t * 1.1 + i / 10) % 1;
    ctx.globalAlpha = Math.sin(f * Math.PI);
    sparkle4(ctx, sx + Math.cos(i * 1.9) * 130 * u * e, lerp(sy, y, f), Math.max(4, 10 * k), t * 3 + i);
  }
  ctx.restore();
}

/** rabbit: 飛び交うカラフルな数字と目覚まし音波リング */
function drawAlarmRings({ ctx, v, sx, y, k, e, time: t }: AttackArgs): void {
  const u = v.u;
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const f = (t * 1.1 + i / 3) % 1;
    ctx.globalAlpha = 0.9 * (1 - f);
    ctx.strokeStyle = CRAYON[(i * 2 + 1) % 7];
    ctx.lineWidth = Math.max(3, 8 * k * (1 - f * 0.5));
    ctx.beginPath();
    ctx.ellipse(sx, y, (20 + 150 * f) * u * (0.6 + e * 0.6), (20 + 150 * f) * u * 0.5 * (0.6 + e * 0.6), 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  for (let i = 0; i < 10; i++) {
    const f = (t * 0.7 + i / 10) % 1;
    const a = i * 0.63 + t * 1.5;
    const rad = (20 + 120 * f) * u * (0.6 + e * 0.6);
    const px = sx + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad * 0.5 - f * 30 * u;
    const fs = Math.max(14, (18 + 14 * f) * k);
    ctx.globalAlpha = Math.sin(f * Math.PI);
    ctx.font = `900 ${fs}px sans-serif`;
    ctx.lineWidth = Math.max(3, fs * 0.2);
    ctx.strokeStyle = '#FFFFFF';
    ctx.fillStyle = CRAYON[i % 7];
    const ch = String((i * 3 + 1) % 10);
    ctx.strokeText(ch, px, py);
    ctx.fillText(ch, px, py);
  }
  ctx.restore();
}

/** monster: 虹色ぐるぐるトルネードビームとクッキー星 */
function drawRainbowTornado({ ctx, v, sx, sy, y, k, e, time: t }: AttackArgs): void {
  const u = v.u;
  ctx.save();
  ctx.lineCap = 'round';
  for (let c = 0; c < 7; c++) {
    ctx.strokeStyle = CRAYON[c];
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = Math.max(3, 8 * k);
    ctx.beginPath();
    for (let j = 0; j <= 16; j++) {
      const f = j / 16;
      const a = t * 6 + c * 0.9 + f * 9;
      const rad = (8 + 70 * f) * u * (0.5 + e);
      const px = sx + Math.cos(a) * rad;
      const py = lerp(sy, y, f) + Math.sin(a) * rad * 0.3;
      if (j === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  for (let i = 0; i < 8; i++) {
    const f = (t * 0.8 + i / 8) % 1;
    const a = i * 0.785 + t * 3;
    const rad = (30 + 90 * f) * u * (0.5 + e);
    const px = sx + Math.cos(a) * rad;
    const py = lerp(sy, y, f) + Math.sin(a) * rad * 0.3;
    const r = Math.max(5, (8 + 8 * f) * k);
    ctx.globalAlpha = Math.sin(f * Math.PI);
    ctx.fillStyle = '#F4C98B';
    star5(ctx, px, py, r);
    ctx.fill();
    ctx.fillStyle = '#92400E';
    ctx.beginPath();
    ctx.arc(px, py, Math.max(1.5, r * 0.18), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** dreamking: 巨大なクレヨン虹アークが広がり爆発する */
function drawCrayonRainbowBurst({ ctx, v, sx, y, k, e, time: t }: AttackArgs): void {
  const u = v.u;
  const R = (50 + 200 * e) * u * (0.6 + k * 0.4);
  ctx.save();
  ctx.translate(sx, y);
  ctx.lineCap = 'round';
  const sweep = Math.min(1, 0.4 + e);
  for (let i = 0; i < 7; i++) {
    const r = R * (1 - i * 0.09);
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = CRAYON[i];
    ctx.lineWidth = Math.max(4, 12 * k);
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 0.6, 0, Math.PI, Math.PI + Math.PI * sweep);
    ctx.stroke();
  }
  for (let i = 0; i < 12; i++) {
    const f = (t * 0.9 + i / 12) % 1;
    const a = i * 0.5236 + 0.2;
    ctx.globalAlpha = 1 - f;
    ctx.fillStyle = CRAYON[i % 7];
    sparkle4(ctx, Math.cos(a) * R * f, Math.sin(a) * R * 0.6 * f, Math.max(5, 12 * k * (1 - f * 0.4)), t * 2 + i);
  }
  const f = (t * 0.7) % 1;
  ctx.globalAlpha = 0.8 * (1 - f);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(3, 8 * k * (1 - f));
  ctx.beginPath();
  ctx.ellipse(0, 0, R * (0.2 + 0.9 * f), R * (0.2 + 0.9 * f) * 0.6, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}
