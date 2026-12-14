// 背景: 青空＋ゴッドレイ・霞む王城と中世の家並み・立体石畳の街道＋石壁・かがり火／フラッグ・光の粒。
// 静的な部分（空・遠景・地面・光の筋）はオフスクリーン Canvas にキャッシュし（リサイズ／ステージ変更時のみ再生成）、
// 毎フレームは石畳・石壁・かがり火・雲・光の粒だけを軽量な幾何描画で更新する。
import { View, halfWAt, yAt, scaleAt, clamp } from './view';
import { getBackground } from './assets';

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

const BAND = 1.2; // 石畳 1 列の奥行き
const TORCH_GAP = 8; // かがり火／フラッグの間隔
const STONE_TONES = ['#BDB39E', '#AEA48E', '#C9BFA9', '#A19782'];

function palette(stageIndex: number): Palette {
  return PALETTES[clamp(Math.round(stageIndex) - 1, 0, PALETTES.length - 1)];
}

function hash(n: number): number {
  const f = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return f - Math.floor(f);
}

/** #rrggbb を霞色 "r,g,b" へ t だけ寄せた rgb() 文字列（空気遠近用） */
function mixHaze(hex: string, haze: string, t: number): string {
  const n = parseInt(hex.slice(1), 16);
  const h = haze.split(',').map(Number);
  const r = Math.round(((n >> 16) & 255) * (1 - t) + h[0] * t);
  const g = Math.round(((n >> 8) & 255) * (1 - t) + h[1] * t);
  const b = Math.round((n & 255) * (1 - t) + h[2] * t);
  return `rgb(${r},${g},${b})`;
}

// ───────────── 静的レイヤーのキャッシュ ─────────────

interface Layer {
  c: HTMLCanvasElement;
  g: CanvasRenderingContext2D;
}
interface Layers {
  sky: Layer;
  scenery: Layer;
  ground: Layer;
  overlay: Layer;
  overlayScale: number;
}

const cache = new Map<string, Layers>();

function makeLayer(w: number, h: number, scale: number): Layer | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * scale));
  c.height = Math.max(1, Math.round(h * scale));
  const g = c.getContext('2d');
  if (!g) return null;
  g.scale(scale, scale);
  return { c, g };
}

/** 地面（草）の開始 y。遠景の家並みの足元がこの下に隠れないよう、地平線から少し下げる */
function groundTop(v: View): number {
  return v.horizon + 10 * v.u;
}

function getLayers(ctx: CanvasRenderingContext2D, v: View, stageIndex: number): Layers | null {
  const dpr = ctx.getTransform().a || 1;
  const key = `${v.w}x${v.h}@${dpr}|${Math.round(stageIndex)}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const pal = palette(stageIndex);
  const gy = groundTop(v);
  const sky = makeLayer(v.w, gy, dpr);
  const scenery = makeLayer(v.w, gy, dpr);
  const ground = makeLayer(v.w, v.h - v.horizon, dpr);
  const overlayScale = Math.min(dpr, 1) * 0.5;
  const overlay = makeLayer(v.w, v.h, overlayScale);
  if (!sky || !scenery || !ground || !overlay) return null;
  paintSky(sky.g, v, pal);
  paintScenery(scenery.g, v, pal);
  ground.g.translate(0, -v.horizon);
  paintGround(ground.g, v, pal);
  paintOverlay(overlay.g, v);
  const L: Layers = { sky, scenery, ground, overlay, overlayScale };
  if (cache.size >= 4) cache.delete(cache.keys().next().value as string);
  cache.set(key, L);
  return L;
}

// ───────────── 空・遠景（静的部分） ─────────────

function paintSky(g: CanvasRenderingContext2D, v: View, pal: Palette): void {
  const sky = g.createLinearGradient(0, 0, 0, groundTop(v));
  sky.addColorStop(0, pal.skyTop);
  sky.addColorStop(0.75, pal.skyBottom);
  sky.addColorStop(1, `rgba(${pal.haze},1)`);
  g.fillStyle = sky;
  g.fillRect(0, 0, v.w, groundTop(v));
}

/** 中世の三角屋根の家 */
function drawHouse(g: CanvasRenderingContext2D, x: number, base: number, w: number, h: number, wall: string, roof: string): void {
  g.fillStyle = wall;
  g.fillRect(x - w / 2, base - h, w, h);
  g.fillStyle = roof;
  g.beginPath();
  g.moveTo(x - w * 0.6, base - h + 1);
  g.lineTo(x, base - h - w * 0.55);
  g.lineTo(x + w * 0.6, base - h + 1);
  g.closePath();
  g.fill();
  // 煙突
  g.fillRect(x + w * 0.18, base - h - w * 0.62, w * 0.14, w * 0.3);
  // 窓と木組み
  g.fillStyle = 'rgba(60,40,30,0.5)';
  g.fillRect(x - w * 0.22, base - h * 0.62, w * 0.16, h * 0.28);
  g.fillRect(x + w * 0.08, base - h * 0.62, w * 0.16, h * 0.28);
  g.fillRect(x - w / 2, base - h * 0.34, w, Math.max(1, h * 0.05));
}

function drawTree(g: CanvasRenderingContext2D, x: number, base: number, r: number, color: string): void {
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, base - r * 1.5, r, 0, Math.PI * 2);
  g.arc(x - r * 0.7, base - r * 1.0, r * 0.75, 0, Math.PI * 2);
  g.arc(x + r * 0.7, base - r * 1.0, r * 0.75, 0, Math.PI * 2);
  g.fill();
  g.fillRect(x - r * 0.12, base - r, r * 0.24, r);
}

/** 王城シルエット（空気遠近で霞ませる）。地平線上に中央配置 */
function drawCastle(g: CanvasRenderingContext2D, v: View, pal: Palette): void {
  const base = groundTop(v);
  const cw = Math.min(v.w * 0.5, v.h * 0.34);
  const ch = cw * 0.62;
  const body = mixHaze(pal.castle, pal.haze, 0.22);
  const bodyLit = mixHaze('#F2E4C4', pal.haze, 0.25);
  const roof = mixHaze('#5F78B0', pal.haze, 0.3);
  const cx = v.cx;
  const tower = (tx: number, tw: number, th: number, roofH: number): void => {
    g.fillStyle = body;
    g.fillRect(tx - tw / 2, base - th, tw, th);
    g.fillStyle = bodyLit; // 左上からの光
    g.fillRect(tx - tw / 2, base - th, tw * 0.3, th);
    g.fillStyle = roof;
    g.beginPath();
    g.moveTo(tx - tw * 0.64, base - th);
    g.lineTo(tx, base - th - roofH);
    g.lineTo(tx + tw * 0.64, base - th);
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(70,60,80,0.45)';
    g.fillRect(tx - tw * 0.08, base - th * 0.7, tw * 0.16, th * 0.14);
  };
  // 城壁＋胸壁
  g.fillStyle = body;
  g.fillRect(cx - cw / 2, base - ch * 0.26, cw, ch * 0.26);
  const n = 16;
  for (let i = 0; i < n; i += 2) g.fillRect(cx - cw / 2 + (cw * i) / n, base - ch * 0.34, cw / n, ch * 0.09);
  // 外側の塔
  for (const sg of [-1, 1]) {
    tower(cx + sg * cw * 0.46, cw * 0.1, ch * 0.5, ch * 0.2);
    tower(cx + sg * cw * 0.3, cw * 0.11, ch * 0.7, ch * 0.28);
    tower(cx + sg * cw * 0.15, cw * 0.1, ch * 0.88, ch * 0.3);
  }
  // 本丸と中央の大尖塔
  g.fillStyle = body;
  g.fillRect(cx - cw * 0.09, base - ch * 0.82, cw * 0.18, ch * 0.82);
  g.fillStyle = bodyLit;
  g.fillRect(cx - cw * 0.09, base - ch * 0.82, cw * 0.05, ch * 0.82);
  tower(cx, cw * 0.1, ch * 1.12, ch * 0.42);
  g.fillStyle = roof;
  g.beginPath();
  g.moveTo(cx - cw * 0.12, base - ch * 0.82);
  g.lineTo(cx, base - ch * 1.06);
  g.lineTo(cx + cw * 0.12, base - ch * 0.82);
  g.closePath();
  g.fill();
  // 旗
  const topY = base - ch * 1.12 - ch * 0.42;
  g.fillStyle = '#E04F4F';
  g.beginPath();
  g.moveTo(cx, topY);
  g.lineTo(cx, topY - ch * 0.18);
  g.lineTo(cx + cw * 0.08, topY - ch * 0.12);
  g.closePath();
  g.fill();
  // 城門アーチ
  g.fillStyle = 'rgba(60,50,70,0.45)';
  g.beginPath();
  g.moveTo(cx - cw * 0.05, base);
  g.lineTo(cx - cw * 0.05, base - ch * 0.15);
  g.quadraticCurveTo(cx, base - ch * 0.32, cx + cw * 0.05, base - ch * 0.15);
  g.lineTo(cx + cw * 0.05, base);
  g.fill();
}

function paintScenery(g: CanvasRenderingContext2D, v: View, pal: Palette): void {
  const { w, cx } = v;
  const base = groundTop(v);
  const u = v.u;
  // 遠い丘（霞）
  g.fillStyle = mixHaze(pal.hillFar, pal.haze, 0.45);
  g.beginPath();
  g.moveTo(0, base);
  for (let i = 0; i <= 8; i++) g.lineTo((w * i) / 8, base - (16 + ((i * 37) % 23)) * u * 0.9);
  g.lineTo(w, base);
  g.fill();
  drawCastle(g, v, pal);
  // 草地の帯（家並みの足元）
  g.fillStyle = mixHaze(pal.hillNear, pal.haze, 0.35);
  g.fillRect(0, base - 3 * u, w, 3 * u + 1);
  const castleW = Math.min(w * 0.5, v.h * 0.34);
  const roofs = ['#8A5A46', '#5E7396', '#A5503F', '#6B5B7A'];
  const walls = ['#EBDDBD', '#E2D2AE', '#F0E4C8'];
  for (const sg of [-1, 1]) {
    // 遠景の家並み（霞が濃い）
    let x = cx + sg * castleW * 0.58;
    for (let i = 0; Math.abs(x - cx) < w * 0.62; i++) {
      const hw = (17 + hash(i + sg * 9) * 9) * u;
      const hh = (12 + hash(i * 3 + 1) * 8) * u;
      if (hash(i * 5 + sg) > 0.72) drawTree(g, x, base - 3 * u, 8 * u, mixHaze('#6FAF72', pal.haze, 0.4));
      else drawHouse(g, x, base - 3 * u, hw, hh, mixHaze(walls[i % 3], pal.haze, 0.42), mixHaze(roofs[(i + 1) % 4], pal.haze, 0.42));
      x += sg * hw * 1.15;
    }
    // 手前側の家並み（大きく、霞が薄い）
    x = cx + sg * castleW * 0.86;
    for (let i = 0; Math.abs(x - cx) < w * 0.62; i++) {
      const hw = (30 + hash(i * 7 + sg * 4) * 16) * u;
      const hh = (22 + hash(i * 11 + 2) * 12) * u;
      if (hash(i * 13 + sg) > 0.8) drawTree(g, x, base, 13 * u, mixHaze('#58A465', pal.haze, 0.2));
      else drawHouse(g, x, base, hw, hh, mixHaze(walls[(i + 2) % 3], pal.haze, 0.18), mixHaze(roofs[(i + 2) % 4], pal.haze, 0.18));
      x += sg * hw * 1.2;
    }
  }
}

// ───────────── 地面（静的部分）／光の筋 ─────────────

function paintGround(g: CanvasRenderingContext2D, v: View, pal: Palette): void {
  const { w, h, cx, horizon } = v;
  const gy = groundTop(v);
  const grass = g.createLinearGradient(0, gy, 0, h);
  grass.addColorStop(0, mixHaze(pal.grassTop, pal.haze, 0.3));
  grass.addColorStop(0.5, pal.grassTop);
  grass.addColorStop(1, pal.grassBottom);
  g.fillStyle = grass;
  g.fillRect(0, gy, w, h - gy);
  // 道（目地色のベース。遠くは平均的な石色、手前ほど目地が濃く出る）
  const hwBottom = (v.halfW0 * (h - horizon)) / (v.playerY - horizon);
  const road = g.createLinearGradient(0, horizon, 0, h);
  road.addColorStop(0, '#BDB29C');
  road.addColorStop(1, '#6A5F4C');
  g.fillStyle = road;
  g.beginPath();
  g.moveTo(cx, horizon);
  g.lineTo(cx + hwBottom * 1.04, h);
  g.lineTo(cx - hwBottom * 1.04, h);
  g.closePath();
  g.fill();
}

/** ゴッドレイ（左上からの黄金の光の筋）と太陽のにじみ。低解像度キャッシュで柔らかく重ねる */
function paintOverlay(g: CanvasRenderingContext2D, v: View): void {
  const { w, h } = v;
  const ox = -w * 0.08;
  const oy = -h * 0.06;
  const glow = g.createRadialGradient(ox, oy, 0, ox, oy, Math.max(w, h) * 0.65);
  glow.addColorStop(0, 'rgba(255,240,190,0.65)');
  glow.addColorStop(0.35, 'rgba(255,225,150,0.2)');
  glow.addColorStop(1, 'rgba(255,225,150,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, w, h);
  const len = Math.hypot(w, h) * 1.25;
  const angles = [0.62, 0.78, 0.95, 1.12, 1.3];
  const spreads = [0.07, 0.04, 0.09, 0.05, 0.06];
  for (let i = 0; i < angles.length; i++) {
    const a = angles[i];
    const s = spreads[i];
    const x1 = ox + Math.cos(a - s) * len;
    const y1 = oy + Math.sin(a - s) * len;
    const x2 = ox + Math.cos(a + s) * len;
    const y2 = oy + Math.sin(a + s) * len;
    const gr = g.createLinearGradient(ox, oy, ox + Math.cos(a) * len, oy + Math.sin(a) * len);
    gr.addColorStop(0, 'rgba(255,238,170,0.34)');
    gr.addColorStop(0.7, 'rgba(255,230,150,0.1)');
    gr.addColorStop(1, 'rgba(255,230,150,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(ox, oy);
    g.lineTo(x1, y1);
    g.lineTo(x2, y2);
    g.closePath();
    g.fill();
  }
}

// ───────────── 公開: 空・街道 ─────────────

/** 空・雲・丘・城・家並みまでの遠景（タイトルでも使う） */
export function drawSky(ctx: CanvasRenderingContext2D, v: View, time: number, stageIndex = 1): void {
  const pal = palette(stageIndex);
  const L = getLayers(ctx, v, stageIndex);
  const gy = groundTop(v);
  if (L) ctx.drawImage(L.sky.c, 0, 0, v.w, gy);
  else paintSky(ctx, v, pal);
  // 雲（ゆっくり流れる）
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 4; i++) {
    const x = ((i * v.w * 0.33 + time * (5 + i * 3)) % (v.w + 240)) - 120;
    const y = v.horizon * (0.25 + (i % 3) * 0.22);
    const r = 16 * v.u;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.arc(x + r * 1.2, y - r * 0.4, r * 1.2, 0, Math.PI * 2);
    ctx.arc(x + r * 2.4, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  if (L) ctx.drawImage(L.scenery.c, 0, 0, v.w, gy);
  else paintScenery(ctx, v, pal);
}

function drawFlag(ctx: CanvasRenderingContext2D, x: number, y: number, k: number, time: number, phase: number): void {
  const ph = 62 * k;
  ctx.fillStyle = '#6B4423';
  ctx.fillRect(x - 1.8 * k, y - ph, 3.6 * k, ph);
  const wave = Math.sin(time * 4 + phase) * 4 * k;
  ctx.fillStyle = '#D93A3A';
  ctx.beginPath();
  ctx.moveTo(x + 2 * k, y - ph);
  ctx.lineTo(x + 28 * k, y - ph + 8 * k + wave * 0.5);
  ctx.lineTo(x + 22 * k, y - ph + 14 * k + wave);
  ctx.lineTo(x + 28 * k, y - ph + 21 * k + wave * 0.5);
  ctx.lineTo(x + 2 * k, y - ph + 24 * k);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#FBBF24';
  ctx.beginPath();
  ctx.arc(x, y - ph - 3 * k, 3.4 * k, 0, Math.PI * 2);
  ctx.fill();
}

/** かがり火（ゆらめく炎＋にじむ光） */
function drawTorch(ctx: CanvasRenderingContext2D, x: number, y: number, k: number, time: number, phase: number): void {
  const ph = 26 * k;
  ctx.fillStyle = '#4A3322';
  ctx.fillRect(x - 1.6 * k, y - ph, 3.2 * k, ph);
  // 受け皿
  ctx.fillStyle = '#2F2A26';
  ctx.beginPath();
  ctx.moveTo(x - 6 * k, y - ph - 5 * k);
  ctx.lineTo(x + 6 * k, y - ph - 5 * k);
  ctx.lineTo(x + 3.5 * k, y - ph + 1 * k);
  ctx.lineTo(x - 3.5 * k, y - ph + 1 * k);
  ctx.closePath();
  ctx.fill();
  const fl = 0.85 + 0.15 * Math.sin(time * 13 + phase * 1.7);
  const fy = y - ph - 6 * k;
  ctx.fillStyle = 'rgba(255,170,40,0.2)';
  ctx.beginPath();
  ctx.arc(x, fy - 2 * k, 17 * k * fl, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FF8A1F';
  ctx.beginPath();
  ctx.moveTo(x - 5 * k, fy + 1 * k);
  ctx.quadraticCurveTo(x - 6 * k, fy - 8 * k * fl, x, fy - 15 * k * fl);
  ctx.quadraticCurveTo(x + 6 * k, fy - 8 * k * fl, x + 5 * k, fy + 1 * k);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#FFE27A';
  ctx.beginPath();
  ctx.ellipse(x, fy - 3 * k, 2.8 * k, 5.5 * k * fl, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** 街道（立体石畳）・両脇の石壁・かがり火／フラッグ。travel は進行距離 */
export function drawRoad(ctx: CanvasRenderingContext2D, v: View, travel: number, time: number, stageIndex = 1): void {
  const { w, h, cx, horizon, u } = v;
  const pal = palette(stageIndex);
  const L = getLayers(ctx, v, stageIndex);
  if (L) ctx.drawImage(L.ground.c, 0, horizon, w, h - horizon);
  else {
    ctx.save();
    ctx.translate(0, 0);
    paintGround(ctx, v, pal);
    ctx.restore();
  }

  // 石畳＋石壁: 同じ色の石をまとめて 1 パスで塗って描画コールを抑える
  const baseIdx = Math.floor(travel / BAND);
  const off = travel - baseIdx * BAND;
  const stones: Path2D[] = [new Path2D(), new Path2D(), new Path2D(), new Path2D()];
  const hiPath = new Path2D();
  const loPath = new Path2D();
  const wallFace: Path2D[] = [new Path2D(), new Path2D()];
  const wallTop = new Path2D();
  const wallJoint = new Path2D();
  const XE = 1.04;
  const TH = 0.11;
  const gapX = 0.022;
  const eps = BAND * 0.07;
  for (let k = 48; k >= -5; k--) {
    const d0 = k * BAND - off;
    const d1 = d0 + BAND;
    if (d1 < -4.2 || d0 > 62) continue;
    const a0 = Math.max(d0, -4);
    const y0 = yAt(v, a0);
    const y1 = yAt(v, d1);
    const rowH = y0 - y1;
    if (rowH < 0.5) continue;
    const hw0 = halfWAt(v, a0);
    const hw1 = halfWAt(v, d1);
    const idx = baseIdx + k;
    if (rowH >= 1.1) {
      const ys0 = yAt(v, a0 + eps);
      const ys1 = yAt(v, d1 - eps);
      const hs0 = halfWAt(v, a0 + eps);
      const hs1 = halfWAt(v, d1 - eps);
      const shift = idx & 1 ? 0.2 : 0;
      for (let j = -1; j < 5; j++) {
        const b0 = -1 + j * 0.4 + shift;
        const l0 = Math.max(-0.995, b0) + gapX;
        const l1 = Math.min(0.995, b0 + 0.4) - gapX;
        if (l1 - l0 < 0.06) continue;
        const p = stones[Math.floor(hash(idx * 7.31 + j * 13.7) * 4)];
        p.moveTo(cx + l0 * hs0, ys0);
        p.lineTo(cx + l1 * hs0, ys0);
        p.lineTo(cx + l1 * hs1, ys1);
        p.lineTo(cx + l0 * hs1, ys1);
        p.closePath();
        // 立体感: 奥側の縁にハイライト、手前側の縁に影
        hiPath.moveTo(cx + l0 * hs1, ys1 + 0.5);
        hiPath.lineTo(cx + l1 * hs1, ys1 + 0.5);
        loPath.moveTo(cx + l0 * hs0, ys0 - 0.5);
        loPath.lineTo(cx + l1 * hs0, ys0 - 0.5);
      }
    }
    // 石壁（手前の壁は大きく）
    const H0 = 38 * u * scaleAt(a0);
    const H1 = 38 * u * scaleAt(d1);
    for (const sg of [-1, 1]) {
      const xa0 = cx + sg * XE * hw0;
      const xa1 = cx + sg * XE * hw1;
      const xb0 = cx + sg * (XE + TH) * hw0;
      const xb1 = cx + sg * (XE + TH) * hw1;
      const f = wallFace[idx & 1];
      f.moveTo(xa0, y0);
      f.lineTo(xa1, y1);
      f.lineTo(xa1, y1 - H1);
      f.lineTo(xa0, y0 - H0);
      f.closePath();
      wallTop.moveTo(xa0, y0 - H0);
      wallTop.lineTo(xb0, y0 - H0);
      wallTop.lineTo(xb1, y1 - H1);
      wallTop.lineTo(xa1, y1 - H1);
      wallTop.closePath();
      wallJoint.moveTo(xa0, y0);
      wallJoint.lineTo(xa0, y0 - H0);
      wallJoint.moveTo(xa0, y0 - H0 / 2);
      wallJoint.lineTo(xa1, y1 - H1 / 2);
    }
  }
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = STONE_TONES[i];
    ctx.fill(stones[i]);
  }
  ctx.lineWidth = Math.max(1, 1.2 * u);
  ctx.strokeStyle = 'rgba(255,250,235,0.32)';
  ctx.stroke(hiPath);
  ctx.strokeStyle = 'rgba(70,55,40,0.3)';
  ctx.stroke(loPath);
  ctx.fillStyle = '#B9AF9A';
  ctx.fill(wallFace[0]);
  ctx.fillStyle = '#A99F8A';
  ctx.fill(wallFace[1]);
  ctx.fillStyle = '#DDD3BD';
  ctx.fill(wallTop);
  ctx.lineWidth = Math.max(1, 1.4 * u);
  ctx.strokeStyle = 'rgba(70,58,44,0.4)';
  ctx.stroke(wallJoint);

  // かがり火とフラッグ（壁の上に交互に並ぶ。遠い順）
  const gi = Math.floor(travel / TORCH_GAP);
  const toff = travel - gi * TORCH_GAP;
  for (let k = 7; k >= -1; k--) {
    const d = k * TORCH_GAP - toff + 2;
    if (d < -3.5) continue;
    const a = clamp((46 - d) / 10, 0, 1);
    if (a <= 0) continue;
    const s = scaleAt(d);
    const k2 = s * u;
    const id = gi + k;
    const y = yAt(v, d) - 38 * k2;
    ctx.globalAlpha = a;
    for (const sg of [-1, 1]) {
      const x = cx + sg * (XE + TH / 2) * halfWAt(v, d);
      if (id % 2 === 0) drawFlag(ctx, x, y, k2, time, id * 1.3 + (sg > 0 ? 1 : 0));
      else drawTorch(ctx, x, y, k2, time, id + sg);
    }
  }
  ctx.globalAlpha = 1;

  // 遠景のもや（空気遠近）
  const fog = ctx.createLinearGradient(0, horizon, 0, horizon + h * 0.12);
  fog.addColorStop(0, `rgba(${pal.haze},0.95)`);
  fog.addColorStop(1, `rgba(${pal.haze},0)`);
  ctx.fillStyle = fog;
  ctx.fillRect(0, horizon, w, h * 0.12);
}

/** ゆっくり漂う暖色の光の粒（サンリット・モート） */
function drawMotes(ctx: CanvasRenderingContext2D, v: View, time: number): void {
  const n = 26;
  ctx.fillStyle = '#FFD98A';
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
    g.addColorStop(0, `rgba(255,226,150,${0.1 + 0.06 * sway})`);
    g.addColorStop(1, 'rgba(255,226,150,0)');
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

export function drawBackground(ctx: CanvasRenderingContext2D, v: View, travel: number, time: number, stageIndex = 1): void {
  const illust = getBackground();
  if (illust) {
    drawIllustration(ctx, v, illust);
    drawRunFx(ctx, v, travel, time);
    drawMotes(ctx, v, time);
    return;
  }
  drawSky(ctx, v, time, stageIndex);
  drawRoad(ctx, v, travel, time, stageIndex);
  // 斜めの光の筋（ゆるやかに明滅）
  const L = getLayers(ctx, v, stageIndex);
  if (L) {
    ctx.globalAlpha = 0.82 + 0.18 * Math.sin(time * 0.7);
    ctx.drawImage(L.overlay.c, 0, 0, v.w, v.h);
    ctx.globalAlpha = 1;
  }
  drawMotes(ctx, v, time);
}

/** ボス城門（道の突き当たり）。d は群衆からの距離 */
export function drawCastleGate(ctx: CanvasRenderingContext2D, v: View, d: number): void {
  const s = scaleAt(d);
  const k = s * v.u;
  const y = yAt(v, d);
  const hw = halfWAt(v, d) * 1.05;
  const wallH = 230 * k;
  const lines = (x: number, yTop: number, w: number, hgt: number, rows: number): void => {
    ctx.fillStyle = 'rgba(70,58,44,0.3)';
    for (let i = 1; i < rows; i++) ctx.fillRect(x, yTop + (hgt * i) / rows, w, Math.max(1, 1.4 * k));
  };
  // 城壁
  ctx.fillStyle = '#B8B2A6';
  ctx.fillRect(v.cx - hw * 1.5, y - wallH * 0.7, hw * 3, wallH * 0.7);
  lines(v.cx - hw * 1.5, y - wallH * 0.7, hw * 3, wallH * 0.7, 7);
  ctx.fillStyle = '#A39C8E';
  for (let i = 0; i < 14; i += 2) ctx.fillRect(v.cx - hw * 1.5 + (hw * 3 * i) / 14, y - wallH * 0.7 - 12 * k, (hw * 3) / 14, 12 * k);
  // 塔
  for (const sg of [-1, 1]) {
    const tx = v.cx + sg * hw * 1.05;
    ctx.fillStyle = '#CFC9BB';
    ctx.fillRect(tx - 38 * k, y - wallH, 76 * k, wallH);
    lines(tx - 38 * k, y - wallH, 76 * k, wallH, 12);
    ctx.fillStyle = '#EDE6D2';
    ctx.fillRect(tx - 38 * k, y - wallH, 12 * k, wallH);
    ctx.fillStyle = '#B2352F';
    ctx.beginPath();
    ctx.moveTo(tx - 48 * k, y - wallH);
    ctx.lineTo(tx, y - wallH - 60 * k);
    ctx.lineTo(tx + 48 * k, y - wallH);
    ctx.fill();
    ctx.fillStyle = '#475569';
    ctx.fillRect(tx - 6 * k, y - wallH * 0.7, 12 * k, 28 * k);
    // 松明
    ctx.fillStyle = 'rgba(255,170,40,0.3)';
    ctx.beginPath();
    ctx.arc(tx - sg * 52 * k, y - wallH * 0.28, 16 * k, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFB020';
    ctx.beginPath();
    ctx.arc(tx - sg * 52 * k, y - wallH * 0.28, 6 * k, 0, Math.PI * 2);
    ctx.fill();
  }
  // 大扉アーチ（奥から金色の光が漏れる）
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
  ctx.strokeStyle = '#3B2410';
  ctx.lineWidth = Math.max(1, 3 * k);
  ctx.beginPath();
  ctx.moveTo(v.cx, y);
  ctx.lineTo(v.cx, y - wallH * 0.62);
  ctx.stroke();
}
