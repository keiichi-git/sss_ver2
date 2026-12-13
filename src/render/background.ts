// 背景: 空・雲・草原・奥行きパース付き白コース・並木
import { View, halfWAt, yAt, clamp } from './view';

const BAND = 3;
const TREE_GAP = 7;

export function drawBackground(ctx: CanvasRenderingContext2D, v: View, travel: number, time: number): void {
  const { w, h, cx, horizon } = v;
  // 空
  const sky = ctx.createLinearGradient(0, 0, 0, horizon + 10);
  sky.addColorStop(0, '#60B5FF');
  sky.addColorStop(1, '#D6F0FF');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizon + 10);
  // 雲
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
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
  // 遠景の丘
  ctx.fillStyle = '#B7EBC4';
  ctx.beginPath();
  ctx.moveTo(0, horizon + 2);
  for (let i = 0; i <= 8; i++) ctx.lineTo((w * i) / 8, horizon - (10 + ((i * 37) % 23)) * v.u * 0.8);
  ctx.lineTo(w, horizon + 2);
  ctx.closePath();
  ctx.fill();
  // 草原
  const grass = ctx.createLinearGradient(0, horizon, 0, h);
  grass.addColorStop(0, '#A7F3C0');
  grass.addColorStop(1, '#4ADE80');
  ctx.fillStyle = grass;
  ctx.fillRect(0, horizon, w, h - horizon);

  // コース（台形）
  const hwBottom = (v.halfW0 * (h - horizon)) / (v.playerY - horizon);
  const road = ctx.createLinearGradient(0, horizon, 0, h);
  road.addColorStop(0, '#E2E8F0');
  road.addColorStop(1, '#F8FAFC');
  ctx.fillStyle = road;
  ctx.beginPath();
  ctx.moveTo(cx, horizon);
  ctx.lineTo(cx + hwBottom, h);
  ctx.lineTo(cx - hwBottom, h);
  ctx.closePath();
  ctx.fill();

  // 横ストライプ（流れる）と中央の点線
  const off = travel % (BAND * 2);
  for (let k = -2; k < 18; k++) {
    const d0 = k * BAND * 2 - off;
    const d1 = d0 + BAND;
    if (d1 < -4) continue;
    const y0 = yAt(v, d0 > 60 ? 60 : d0);
    const y1 = yAt(v, d1 > 60 ? 60 : d1);
    const hw0 = halfWAt(v, d0);
    const hw1 = halfWAt(v, d1);
    ctx.fillStyle = 'rgba(148,163,184,0.12)';
    ctx.beginPath();
    ctx.moveTo(cx - hw1, y1);
    ctx.lineTo(cx + hw1, y1);
    ctx.lineTo(cx + hw0, y0);
    ctx.lineTo(cx - hw0, y0);
    ctx.closePath();
    ctx.fill();
    // 中央線
    ctx.fillStyle = 'rgba(100,116,139,0.35)';
    const cw0 = 2.5 * halfWAt(v, d0) / v.halfW0 * v.u;
    const cw1 = 2.5 * halfWAt(v, d1) / v.halfW0 * v.u;
    ctx.beginPath();
    ctx.moveTo(cx - cw1, y1);
    ctx.lineTo(cx + cw1, y1);
    ctx.lineTo(cx + cw0, y0);
    ctx.lineTo(cx - cw0, y0);
    ctx.closePath();
    ctx.fill();
  }
  // サイドライン
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 5 * v.u;
  ctx.beginPath();
  ctx.moveTo(cx, horizon);
  ctx.lineTo(cx - hwBottom, h);
  ctx.moveTo(cx, horizon);
  ctx.lineTo(cx + hwBottom, h);
  ctx.stroke();
  ctx.strokeStyle = '#60A5FA';
  ctx.lineWidth = 2 * v.u;
  ctx.stroke();

  // 並木（遠い順）
  const toff = travel % TREE_GAP;
  for (let k = 7; k >= -1; k--) {
    const d = k * TREE_GAP - toff;
    if (d < -3) continue;
    const s = halfWAt(v, d) / v.halfW0;
    const y = yAt(v, d);
    const a = clamp((45 - d) / 10, 0, 1);
    for (const sgn of [-1, 1]) {
      const x = cx + sgn * halfWAt(v, d) * 1.3;
      ctx.globalAlpha = a;
      ctx.fillStyle = '#92400E';
      ctx.fillRect(x - 4 * s * v.u, y - 22 * s * v.u, 8 * s * v.u, 22 * s * v.u);
      ctx.fillStyle = k % 2 ? '#22C55E' : '#16A34A';
      ctx.beginPath();
      ctx.arc(x, y - 36 * s * v.u, 20 * s * v.u, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  // 遠景のもや
  const fog = ctx.createLinearGradient(0, horizon, 0, horizon + h * 0.1);
  fog.addColorStop(0, 'rgba(214,240,255,0.9)');
  fog.addColorStop(1, 'rgba(214,240,255,0)');
  ctx.fillStyle = fog;
  ctx.fillRect(0, horizon, w, h * 0.1);
}
