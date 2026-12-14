// 背景: 専用イラスト（bg-road.webp）のカバー描画＋走行感の演出（スピードライン・流れる石畳の帯・斜め光・光の粒）。
// イラスト未読み込み時は theme の atmosphere 色で空＋道のシンプルなグラデーションだけ描く。
import { View, halfWAt, yAt, scaleAt, clamp } from './view';
import { getBackground } from './assets';
import { getRenderTheme } from './theme';

function hash(n: number): number {
  const f = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return f - Math.floor(f);
}

/** ゆっくり漂う暖色の光の粒（サンリット・モート） */
function drawMotes(ctx: CanvasRenderingContext2D, v: View, time: number): void {
  const n = 26;
  ctx.fillStyle = getRenderTheme().atmosphere.moteColor;
  for (let i = 0; i < n; i++) {
    const sp = 6 + hash(i + 40) * 10;
    const fy = (((hash(i + 10) * 1 - (time * sp) / v.h) % 1) + 1) % 1;
    const y = v.horizon + fy * (v.h - v.horizon);
    const x = hash(i) * v.w + Math.sin(time * 0.5 + i * 1.9) * 14 * v.u;
    const r = (1 + hash(i + 70) * 2.2) * v.u * (0.5 + fy * 0.7);
    ctx.globalAlpha = (0.25 + 0.4 * (0.5 + 0.5 * Math.sin(time * 1.6 + i * 2.3))) * (0.4 + fy * 0.6);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** 専用背景イラスト（9:16）を、王城の門の高さが消失点に来るようカバー描画する */
function drawIllustration(ctx: CanvasRenderingContext2D, v: View, img: HTMLImageElement): void {
  const s = Math.max(v.w / img.width, v.h / img.height);
  const dw = img.width * s;
  const dh = img.height * s;
  const offY = clamp(v.horizon - dh * 0.235, v.h - dh, 0);
  ctx.drawImage(img, (v.w - dw) / 2, offY, dw, dh);
}

/** 静止画に見えないよう、石畳を流れるハイライト／影の帯・スピードライン・斜め光の揺らぎを重ねる */
function drawRunFx(ctx: CanvasRenderingContext2D, v: View, travel: number, time: number): void {
  const { cx, h, u } = v;
  const beam = getRenderTheme().atmosphere.sunbeamColor;
  const BANDS = 0.9;
  const idx = Math.floor(travel / BANDS);
  const off = travel - idx * BANDS;
  for (let k = 40; k >= 0; k--) {
    const d0 = k * BANDS - off;
    const d1 = d0 + BANDS * 0.28;
    if (d1 < -3.5 || d0 > 40) continue;
    const a0 = Math.max(d0, -3.5);
    const y0 = yAt(v, a0);
    const y1 = yAt(v, d1);
    if (y0 - y1 < 0.6 || y0 > h + 4) continue;
    const hw0 = halfWAt(v, a0) * 0.93;
    const hw1 = halfWAt(v, d1) * 0.93;
    const alt = (idx + k) & 1;
    ctx.fillStyle = alt ? 'rgba(255,245,214,0.11)' : 'rgba(70,45,20,0.08)';
    ctx.beginPath();
    ctx.moveTo(cx - hw0, y0);
    ctx.lineTo(cx + hw0, y0);
    ctx.lineTo(cx + hw1, y1);
    ctx.lineTo(cx - hw1, y1);
    ctx.closePath();
    ctx.fill();
  }
  // スピードライン（消失点から手前へ流れる細い光の筋）
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(1, 1.6 * u);
  for (let i = 0; i < 12; i++) {
    const lane = (hash(i + 3) * 2 - 1) * 0.92;
    const f = (((hash(i + 20) + travel * 0.07 * (0.8 + hash(i + 50) * 0.5)) % 1) + 1) % 1;
    const d0 = 30 * (1 - f) - 1.5;
    const d1 = d0 - 2.4;
    if (d1 < -3) continue;
    const a = Math.sin(f * Math.PI) * 0.3;
    ctx.strokeStyle = `rgba(255,250,230,${a})`;
    ctx.beginPath();
    ctx.moveTo(cx + lane * halfWAt(v, d0), yAt(v, d0));
    ctx.lineTo(cx + lane * halfWAt(v, d1), yAt(v, d1));
    ctx.stroke();
  }
  // 斜め光のゆらぎ（左上から差す黄金の光。加算で重ねる）
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const sway = 0.5 + 0.5 * Math.sin(time * 0.8);
  for (let i = 0; i < 3; i++) {
    const x0 = -v.w * 0.1 + i * v.w * 0.18 + Math.sin(time * 0.6 + i) * 10 * u;
    const g = ctx.createLinearGradient(x0, 0, x0 + v.w * 0.5, h * 0.7);
    g.addColorStop(0, `rgba(${beam},${0.1 + 0.06 * sway})`);
    g.addColorStop(1, `rgba(${beam},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x0, 0);
    ctx.lineTo(x0 + v.w * 0.12, 0);
    ctx.lineTo(x0 + v.w * 0.75, h * 0.75);
    ctx.lineTo(x0 + v.w * 0.45, h * 0.75);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** イラスト未読み込み時のフォールバック: 空グラデ＋台形の道 */
function drawFallback(ctx: CanvasRenderingContext2D, v: View): void {
  const a = getRenderTheme().atmosphere;
  const sky = ctx.createLinearGradient(0, 0, 0, v.horizon);
  sky.addColorStop(0, a.fallbackSkyTop);
  sky.addColorStop(1, a.fallbackSkyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, v.w, v.horizon + 1);
  ctx.fillStyle = '#7CC595';
  ctx.fillRect(0, v.horizon, v.w, v.h - v.horizon);
  const hwBottom = (v.halfW0 * (v.h - v.horizon)) / (v.playerY - v.horizon);
  const road = ctx.createLinearGradient(0, v.horizon, 0, v.h);
  road.addColorStop(0, a.fallbackSkyBottom);
  road.addColorStop(1, a.dustColor);
  ctx.fillStyle = road;
  ctx.beginPath();
  ctx.moveTo(v.cx, v.horizon);
  ctx.lineTo(v.cx + hwBottom * 1.04, v.h);
  ctx.lineTo(v.cx - hwBottom * 1.04, v.h);
  ctx.closePath();
  ctx.fill();
}

/** 背景全体（タイトル・ランナー共通）。stageIndex は将来のステージ別背景用に受け取る */
export function drawBackground(ctx: CanvasRenderingContext2D, v: View, travel: number, time: number, _stageIndex = 1): void {
  const illust = getBackground();
  if (illust) drawIllustration(ctx, v, illust);
  else drawFallback(ctx, v);
  drawRunFx(ctx, v, travel, time);
  drawMotes(ctx, v, time);
}

/** ボス城門（道の突き当たり）。d は群衆からの距離。簡素な城壁・塔・大扉のシルエット */
export function drawCastleGate(ctx: CanvasRenderingContext2D, v: View, d: number): void {
  const k = scaleAt(d) * v.u;
  const y = yAt(v, d);
  const hw = halfWAt(v, d) * 1.05;
  const wallH = 230 * k;
  ctx.fillStyle = '#B8B2A6';
  ctx.fillRect(v.cx - hw * 1.5, y - wallH * 0.7, hw * 3, wallH * 0.7);
  for (const sg of [-1, 1]) {
    const tx = v.cx + sg * hw * 1.05;
    ctx.fillStyle = '#CFC9BB';
    ctx.fillRect(tx - 38 * k, y - wallH, 76 * k, wallH);
    ctx.fillStyle = '#B2352F';
    ctx.beginPath();
    ctx.moveTo(tx - 48 * k, y - wallH);
    ctx.lineTo(tx, y - wallH - 60 * k);
    ctx.lineTo(tx + 48 * k, y - wallH);
    ctx.fill();
  }
  ctx.fillStyle = '#5B3A1E';
  ctx.beginPath();
  ctx.moveTo(v.cx - hw * 0.7, y);
  ctx.lineTo(v.cx - hw * 0.7, y - wallH * 0.38);
  ctx.quadraticCurveTo(v.cx, y - wallH * 0.8, v.cx + hw * 0.7, y - wallH * 0.38);
  ctx.lineTo(v.cx + hw * 0.7, y);
  ctx.fill();
  ctx.strokeStyle = '#8A8372';
  ctx.lineWidth = Math.max(2, 7 * k);
  ctx.stroke();
}
