// 背景: 青空・雲・緑の丘・遠くの王城・石畳の街道（奥行きパース）・王都フラッグ
import { View, halfWAt, yAt, scaleAt, clamp } from './view';

interface Palette {
  skyTop: string;
  skyBottom: string;
  hillFar: string;
  hillNear: string;
  grassTop: string;
  grassBottom: string;
  castle: string;
  haze: string;
}

const PALETTES: Palette[] = [
  { skyTop: '#4FA9FF', skyBottom: '#D6F0FF', hillFar: '#A7D8B8', hillNear: '#86CF9B', grassTop: '#A7F3C0', grassBottom: '#4ADE80', castle: '#9FB3D1', haze: '214,240,255' },
  { skyTop: '#56B4F0', skyBottom: '#DDF3FF', hillFar: '#B2DBA6', hillNear: '#8DD08C', grassTop: '#B5F0B0', grassBottom: '#56D470', castle: '#A3B3CC', haze: '221,243,255' },
  { skyTop: '#6C9CF5', skyBottom: '#F0E6FF', hillFar: '#A9CDB2', hillNear: '#7CC595', grassTop: '#A3E8BC', grassBottom: '#3FC77C', castle: '#A29DC8', haze: '236,230,255' },
  { skyTop: '#6B8EF0', skyBottom: '#FFE9D6', hillFar: '#A8C8A0', hillNear: '#7DBF8A', grassTop: '#A8E4B4', grassBottom: '#3DBE72', castle: '#B09BB8', haze: '255,233,214' },
  { skyTop: '#FF9F6B', skyBottom: '#FFE8B8', hillFar: '#B9C99B', hillNear: '#8FBF80', grassTop: '#B4E3A0', grassBottom: '#4CBD65', castle: '#B8978F', haze: '255,232,184' },
];

const BAND = 3; // 石畳 1 列の奥行き
const FLAG_GAP = 9;

function palette(stageIndex: number): Palette {
  return PALETTES[clamp(Math.round(stageIndex) - 1, 0, PALETTES.length - 1)];
}

/** 遠くの王城シルエット（地平線上に中央配置） */
function drawCastle(ctx: CanvasRenderingContext2D, v: View, color: string): void {
  const base = v.horizon + 2;
  const cw = Math.min(v.w * 0.42, v.h * 0.3);
  const ch = cw * 0.5;
  const x0 = v.cx - cw / 2;
  ctx.fillStyle = color;
  // 本丸
  ctx.fillRect(v.cx - cw * 0.16, base - ch * 0.8, cw * 0.32, ch * 0.8);
  // 両脇の塔
  for (const sg of [-1, 1]) {
    const tx = v.cx + sg * cw * 0.34;
    ctx.fillRect(tx - cw * 0.07, base - ch * 0.62, cw * 0.14, ch * 0.62);
    ctx.beginPath();
    ctx.moveTo(tx - cw * 0.095, base - ch * 0.62);
    ctx.lineTo(tx, base - ch * 1.0);
    ctx.lineTo(tx + cw * 0.095, base - ch * 0.62);
    ctx.fill();
    const wx = v.cx + sg * cw * 0.5;
    ctx.fillRect(wx - cw * 0.05, base - ch * 0.4, cw * 0.1, ch * 0.4);
  }
  // 中央の尖塔
  ctx.beginPath();
  ctx.moveTo(v.cx - cw * 0.11, base - ch * 0.8);
  ctx.lineTo(v.cx, base - ch * 1.35);
  ctx.lineTo(v.cx + cw * 0.11, base - ch * 0.8);
  ctx.fill();
  // 城壁（連続）
  ctx.fillRect(x0, base - ch * 0.2, cw, ch * 0.2);
  // 胸壁のギザギザ
  const n = 12;
  for (let i = 0; i < n; i += 2) ctx.fillRect(x0 + (cw * i) / n, base - ch * 0.28, cw / n, ch * 0.09);
  // 旗
  ctx.fillStyle = '#EF4444';
  ctx.beginPath();
  ctx.moveTo(v.cx, base - ch * 1.35);
  ctx.lineTo(v.cx, base - ch * 1.55);
  ctx.lineTo(v.cx + cw * 0.09, base - ch * 1.47);
  ctx.closePath();
  ctx.fill();
  // 城門のアーチ
  ctx.fillStyle = 'rgba(30,41,59,0.45)';
  ctx.beginPath();
  ctx.moveTo(v.cx - cw * 0.05, base);
  ctx.lineTo(v.cx - cw * 0.05, base - ch * 0.14);
  ctx.quadraticCurveTo(v.cx, base - ch * 0.3, v.cx + cw * 0.05, base - ch * 0.14);
  ctx.lineTo(v.cx + cw * 0.05, base);
  ctx.fill();
}

/** 空・雲・丘・城までの遠景（タイトルでも使う） */
export function drawSky(ctx: CanvasRenderingContext2D, v: View, time: number, stageIndex = 1): void {
  const { w, horizon } = v;
  const pal = palette(stageIndex);
  const sky = ctx.createLinearGradient(0, 0, 0, horizon + 10);
  sky.addColorStop(0, pal.skyTop);
  sky.addColorStop(1, pal.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizon + 10);
  // 雲
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  for (let i = 0; i < 4; i++) {
    const x = ((i * w * 0.33 + time * (5 + i * 3)) % (w + 240)) - 120;
    const y = horizon * (0.25 + (i % 3) * 0.22);
    const r = 16 * v.u;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.arc(x + r * 1.2, y - r * 0.4, r * 1.2, 0, Math.PI * 2);
    ctx.arc(x + r * 2.4, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // 遠い丘 → 王城 → 近い丘
  ctx.fillStyle = pal.hillFar;
  ctx.beginPath();
  ctx.moveTo(0, horizon + 2);
  for (let i = 0; i <= 8; i++) ctx.lineTo((w * i) / 8, horizon - (14 + ((i * 37) % 23)) * v.u * 0.8);
  ctx.lineTo(w, horizon + 2);
  ctx.fill();
  drawCastle(ctx, v, pal.castle);
  ctx.fillStyle = pal.hillNear;
  ctx.beginPath();
  ctx.moveTo(0, horizon + 2);
  for (let i = 0; i <= 10; i++) ctx.lineTo((w * i) / 10, horizon - (4 + ((i * 53) % 13)) * v.u * 0.7);
  ctx.lineTo(w, horizon + 2);
  ctx.fill();
}

function drawFlag(ctx: CanvasRenderingContext2D, x: number, y: number, k: number, time: number, phase: number): void {
  const ph = 70 * k;
  ctx.fillStyle = '#78350F';
  ctx.fillRect(x - 2 * k, y - ph, 4 * k, ph);
  const wave = Math.sin(time * 4 + phase) * 4 * k;
  ctx.fillStyle = '#DC2626';
  ctx.beginPath();
  ctx.moveTo(x + 2 * k, y - ph);
  ctx.lineTo(x + 30 * k, y - ph + 8 * k + wave * 0.5);
  ctx.lineTo(x + 24 * k, y - ph + 14 * k + wave);
  ctx.lineTo(x + 30 * k, y - ph + 22 * k + wave * 0.5);
  ctx.lineTo(x + 2 * k, y - ph + 26 * k);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#FBBF24';
  ctx.beginPath();
  ctx.arc(x, y - ph - 3 * k, 3.5 * k, 0, Math.PI * 2);
  ctx.fill();
}

/** 街道（石畳）と王都フラッグ。travel は進行距離 */
export function drawRoad(ctx: CanvasRenderingContext2D, v: View, travel: number, time: number, stageIndex = 1): void {
  const { w, h, cx, horizon } = v;
  const pal = palette(stageIndex);
  const grass = ctx.createLinearGradient(0, horizon, 0, h);
  grass.addColorStop(0, pal.grassTop);
  grass.addColorStop(1, pal.grassBottom);
  ctx.fillStyle = grass;
  ctx.fillRect(0, horizon, w, h - horizon);

  const hwBottom = (v.halfW0 * (h - horizon)) / (v.playerY - horizon);
  const road = ctx.createLinearGradient(0, horizon, 0, h);
  road.addColorStop(0, '#CDBFA3');
  road.addColorStop(1, '#EADFC8');
  ctx.fillStyle = road;
  ctx.beginPath();
  ctx.moveTo(cx, horizon);
  ctx.lineTo(cx + hwBottom, h);
  ctx.lineTo(cx - hwBottom, h);
  ctx.closePath();
  ctx.fill();

  // 石畳: 列ごとに濃淡の帯 + 目地（列ごとに半分ずらす）
  const baseIdx = Math.floor(travel / BAND);
  const off = travel - baseIdx * BAND;
  const joints = [-0.75, -0.25, 0.25, 0.75];
  ctx.lineCap = 'butt';
  for (let k = 16; k >= -2; k--) {
    const d0 = k * BAND - off;
    const d1 = d0 + BAND;
    if (d1 < -4) continue;
    const a0 = Math.min(d0, 70);
    const a1 = Math.min(d1, 70);
    const y0 = yAt(v, a0);
    const y1 = yAt(v, a1);
    const hw0 = halfWAt(v, a0);
    const hw1 = halfWAt(v, a1);
    const idx = baseIdx + k;
    if (idx % 2 === 0) {
      ctx.fillStyle = 'rgba(120,100,70,0.10)';
      ctx.beginPath();
      ctx.moveTo(cx - hw1, y1);
      ctx.lineTo(cx + hw1, y1);
      ctx.lineTo(cx + hw0, y0);
      ctx.lineTo(cx - hw0, y0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(110,90,60,0.28)';
    ctx.lineWidth = Math.max(1, 2 * scaleAt(d0) * v.u);
    ctx.beginPath();
    ctx.moveTo(cx - hw0, y0);
    ctx.lineTo(cx + hw0, y0);
    const shift = idx % 2 === 0 ? 0 : 0.25;
    for (const f of joints) {
      const ff = f + shift;
      if (ff > 0.98) continue;
      ctx.moveTo(cx + ff * hw0, y0);
      ctx.lineTo(cx + ff * hw1, y1);
    }
    ctx.stroke();
  }

  // 縁石
  ctx.strokeStyle = '#8B7B5E';
  ctx.lineWidth = 5 * v.u;
  ctx.beginPath();
  ctx.moveTo(cx, horizon);
  ctx.lineTo(cx - hwBottom, h);
  ctx.moveTo(cx, horizon);
  ctx.lineTo(cx + hwBottom, h);
  ctx.stroke();
  ctx.strokeStyle = '#F5EBD5';
  ctx.lineWidth = 2 * v.u;
  ctx.stroke();

  // 王都フラッグ（遠い順）
  const foff = travel % FLAG_GAP;
  for (let k = 7; k >= -1; k--) {
    const d = k * FLAG_GAP - foff;
    if (d < -3) continue;
    const a = clamp((45 - d) / 10, 0, 1);
    const k2 = scaleAt(d) * v.u;
    const y = yAt(v, d);
    ctx.globalAlpha = a;
    for (const sg of [-1, 1]) {
      const x = cx + sg * halfWAt(v, d) * 1.18;
      drawFlag(ctx, x, y, k2, time, k * 1.3 + (sg > 0 ? 1 : 0));
    }
  }
  ctx.globalAlpha = 1;

  // 遠景のもや
  const fog = ctx.createLinearGradient(0, horizon, 0, horizon + h * 0.1);
  fog.addColorStop(0, `rgba(${pal.haze},0.9)`);
  fog.addColorStop(1, `rgba(${pal.haze},0)`);
  ctx.fillStyle = fog;
  ctx.fillRect(0, horizon, w, h * 0.1);
}

export function drawBackground(ctx: CanvasRenderingContext2D, v: View, travel: number, time: number, stageIndex = 1): void {
  drawSky(ctx, v, time, stageIndex);
  drawRoad(ctx, v, travel, time, stageIndex);
}

/** ボス城門（道の突き当たり）。d は群衆からの距離 */
export function drawCastleGate(ctx: CanvasRenderingContext2D, v: View, d: number): void {
  const s = scaleAt(d);
  const k = s * v.u;
  const y = yAt(v, d);
  const hw = halfWAt(v, d) * 1.05;
  const wallH = 230 * k;
  // 城壁
  ctx.fillStyle = '#B8B2A6';
  ctx.fillRect(v.cx - hw * 1.5, y - wallH * 0.7, hw * 3, wallH * 0.7);
  ctx.fillStyle = '#A39C8E';
  for (let i = 0; i < 14; i += 2) ctx.fillRect(v.cx - hw * 1.5 + (hw * 3 * i) / 14, y - wallH * 0.7 - 12 * k, (hw * 3) / 14, 12 * k);
  // 塔
  for (const sg of [-1, 1]) {
    const tx = v.cx + sg * hw * 1.05;
    ctx.fillStyle = '#C9C3B6';
    ctx.fillRect(tx - 38 * k, y - wallH, 76 * k, wallH);
    ctx.fillStyle = '#B2352F';
    ctx.beginPath();
    ctx.moveTo(tx - 48 * k, y - wallH);
    ctx.lineTo(tx, y - wallH - 60 * k);
    ctx.lineTo(tx + 48 * k, y - wallH);
    ctx.fill();
    ctx.fillStyle = '#475569';
    ctx.fillRect(tx - 6 * k, y - wallH * 0.7, 12 * k, 28 * k);
  }
  // 大扉アーチ
  ctx.fillStyle = '#5B3A1E';
  ctx.beginPath();
  ctx.moveTo(v.cx - hw * 0.7, y);
  ctx.lineTo(v.cx - hw * 0.7, y - wallH * 0.38);
  ctx.quadraticCurveTo(v.cx, y - wallH * 0.8, v.cx + hw * 0.7, y - wallH * 0.38);
  ctx.lineTo(v.cx + hw * 0.7, y);
  ctx.fill();
  ctx.strokeStyle = '#3B2410';
  ctx.lineWidth = Math.max(1, 3 * k);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(v.cx, y);
  ctx.lineTo(v.cx, y - wallH * 0.62);
  ctx.stroke();
}
