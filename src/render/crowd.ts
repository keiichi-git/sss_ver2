// 味方群衆（デフォルメ駒）と人数バッジの描画。知恵レベル Lv1〜4 で見た目が変わる。
import type { WisdomLevel } from '../core/types';
import { getMobImage, getLeaderImage } from './assets';
import { View, roundRect, outlinedText, FONT, sparkle } from './view';

export const MAX_DRAWN = 110;
const LEADER_SCALE = 2.6; // リーダー（勇者）は通常の群衆より大きい（少人数でも主役に見える）
const LEADER_OVERLAP = 0.3; // リーダーの足元を群衆の先頭列に対して下へ食い込ませる量（sz 比）。群衆がリーダーの下部に手前から重なる
const LEADER_FOOT = 0.96; // 勇者スプライト（320px）の足元 y 比率
const GOLDEN = 2.39996323;

interface Slot {
  idx: number;
  ox: number;
  oy: number;
}
// 単位空間での配置（ひまわり配置）。奥(oy 小)から手前の順に並べ替え済み。
const SLOTS: Slot[] = (() => {
  const a: Slot[] = [];
  for (let i = 0; i < MAX_DRAWN; i++) {
    const r = Math.sqrt(i + 0.5);
    a.push({ idx: i, ox: Math.cos(i * GOLDEN) * r, oy: Math.sin(i * GOLDEN) * r * 0.5 });
  }
  return a.sort((p, q) => p.oy - q.oy);
})();

/** レベル別の代表色（バッジの縁・パーティクル用） */
export function levelColor(level: WisdomLevel): string {
  switch (level) {
    case 1:
      return '#A16207';
    case 2:
      return '#2563EB';
    case 3:
      return '#1D4ED8';
    default:
      return '#F59E0B';
  }
}
export const STICK_COLOR = '#2563EB';

interface Layout {
  sz: number; // 1 体の基準サイズ
  sp: number; // 配置間隔
}
function layout(v: View, scale: number, n: number): Layout {
  const k = n <= 30 ? 1 : Math.max(0.62, 1 - (n - 30) * 0.005);
  const sz = 20.5 * v.u * scale * k; // 主役の存在感（旧 15 の約 1.37 倍）
  // 横幅がコース幅に収まるように間隔を詰める
  const maxR = v.halfW0 * scale * 0.7;
  const sp = Math.min(sz * 0.85, maxR / Math.sqrt(Math.max(1, n)));
  return { sz, sp };
}

/** 群衆の見た目の横半径（画面端で見切れないための可動範囲計算用） */
export function crowdRadiusX(v: View, scale: number, shown: number): number {
  const n = Math.min(MAX_DRAWN, Math.max(1, shown));
  const l = layout(v, scale, n);
  return Math.sqrt(n) * l.sp + l.sz;
}
/** 群衆の見た目の縦半径（バッジ位置の計算用） */
export function crowdRadiusY(v: View, scale: number, shown: number): number {
  const n = Math.min(MAX_DRAWN, Math.max(1, shown));
  const l = layout(v, scale, n);
  return Math.sqrt(n) * l.sp * 0.5;
}

export interface CrowdOpts {
  /** レベルアップ直後の輝き 0〜1 */
  glow?: number;
  /** 色味を落とす（全滅演出用）0〜1 */
  fade?: number;
  /** ダッシュ中（前傾＋小刻みバウンス） */
  dash?: boolean;
}

const OUTLINE = '#1E293B';
const SKIN_HI = '#FFE9C2';

interface Palette {
  base: string;
  shade: string;
  trim: string | null;
  trimW: number;
  skin: string;
  skinShade: string;
}
const PAL: Palette[] = [
  { base: '#C9A271', shade: '#9C7442', trim: null, trimW: 0, skin: '#F4D6A6', skinShade: '#DDB57F' }, // Lv1 サンドのポンチョ
  { base: '#2F6FE6', shade: '#1D4ED8', trim: '#E2E8F0', trimW: 0.1, skin: '#F9DDB0', skinShade: '#E3BC88' }, // Lv2 ロイヤルブルー＋白銀縁
  { base: '#1E3A8A', shade: '#142A66', trim: '#FBBF24', trimW: 0.13, skin: '#F9DDB0', skinShade: '#E3BC88' }, // Lv3 深青＋金
  { base: '#2B6BFF', shade: '#1E40AF', trim: '#FCD34D', trimW: 0.2, skin: '#FBE3B8', skinShade: '#E8C48E' }, // Lv4 豪華
];
const PAL1_ALT: Palette = { base: '#B07A4A', shade: '#855A32', trim: null, trimW: 0, skin: '#F4D6A6', skinShade: '#DDB57F' };

// スプライト（256px・足元が下端付近・本体は幅の約 55%）の描画。1 体ごとに位相をずらした走りアニメ。
const SPR_FOOT = 249 / 256; // 足元の y 比率
const SPR_H = 2.6; // 旧 Canvas 駒（頭上まで約 2.4）に合わせた描画高（sz 比）
function drawMobSprites(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  sz: number,
  sp: number,
  n: number,
  time: number,
  runSpeed: number,
  lv: number,
): void {
  const act = Math.min(1, runSpeed + 0.15);
  const h = sz * SPR_H;
  for (const s of SLOTS) {
    if (s.idx >= n) continue;
    const ph = time * 12 * runSpeed + s.idx * 1.7;
    const sn = Math.sin(ph);
    const hop = Math.abs(sn) * 0.2 * sz * act;
    const tilt = sn * 0.085 * Math.min(1, runSpeed + 0.2); // ±5°
    // 着地（hop 最小）でスカッシュ、空中でストレッチ
    const air = Math.abs(sn);
    const sy = 1 + (air - 0.5) * 0.1 * act;
    const sx = 1 - (air - 0.5) * 0.08 * act;
    const flip = Math.floor(ph / Math.PI) % 2 === 0 ? 1 : -1; // 足運びごとに左右反転
    ctx.save();
    ctx.translate(x + s.ox * sp, y + s.oy * sp - hop);
    ctx.rotate(tilt);
    ctx.scale(sx * (runSpeed > 0.05 ? flip : 1), sy);
    ctx.drawImage(img, -h / 2, -h * SPR_FOOT, h, h);
    ctx.restore();
    if (lv === 4 && s.idx % 5 === 0) {
      ctx.fillStyle = '#FFFFFF';
      sparkle(ctx, x + s.ox * sp + sz * 0.35, y + s.oy * sp - hop - sz * 2.3, sz * 0.4 * (0.6 + 0.4 * Math.sin(time * 8 + s.idx)));
    }
  }
}


// 先頭リーダー（仮ビジュアル：茶髪ショート＋赤×金縁マント＋赤/金の旗）。unit 空間(1=sz)・足元が原点。
function drawLeader(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  sz: number,
  time: number,
  runSpeed: number,
  dash = false,
): void {
  const act = Math.min(1, runSpeed + 0.15);
  const ph = time * (dash ? 22 : 13) * runSpeed + 0.9;
  const sn = Math.sin(ph);
  const hop = Math.abs(sn) * (dash ? 0.2 : 0.26) * act;
  const tilt = sn * 0.07 * Math.min(1, runSpeed + 0.2) + (dash ? 0.16 : 0);
  const step = sn * 0.16;
  const L = sz * LEADER_SCALE;
  const img = getLeaderImage();
  // 落ち影
  const shK = 1 - Math.min(0.3, hop * 0.6); // 跳ねている間は影が小さく薄く
  ctx.fillStyle = `rgba(15,23,42,${0.34 * shK})`;
  ctx.beginPath();
  ctx.ellipse(x + L * 0.35, y + L * 0.05, L * 0.75 * shK, L * 0.24 * shK, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  if (img) {
    const h = L * SPR_H;
    ctx.translate(x, y - hop * L);
    ctx.rotate(tilt);
    const sq = 1 + (hop * 0.12 - 0.015);
    ctx.scale(1 / sq, sq); // 空中でスッと伸び、着地でむぎゅっと縮む
    ctx.drawImage(img, -h / 2, -h * LEADER_FOOT, h, h);
    ctx.restore();
    return;
  }
  const lw = Math.max(0.12, 1.8 / Math.max(1, L));
  ctx.translate(x, y);
  ctx.scale(L, L);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = lw;
  ctx.strokeStyle = OUTLINE;
  // 足
  ctx.fillStyle = OUTLINE;
  ctx.beginPath();
  ctx.ellipse(-0.24 + step * 0.5, -0.1 - Math.max(0, step) * 0.5, 0.17, 0.11, 0, 0, Math.PI * 2);
  ctx.ellipse(0.24 - step * 0.5, -0.1 - Math.max(0, -step) * 0.5, 0.17, 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(0, -hop);
  ctx.rotate(tilt);
  // 旗（右手で掲げる。ポールは体より手前側に立て、旗は風でなびく）
  const px = 0.62;
  const top = -3.15;
  ctx.beginPath();
  ctx.moveTo(px, -0.95);
  ctx.lineTo(px, top);
  ctx.lineWidth = lw * 2.2;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  ctx.lineWidth = lw * 1.1;
  ctx.strokeStyle = '#FDE68A';
  ctx.stroke();
  ctx.fillStyle = '#FBBF24';
  ctx.beginPath();
  ctx.arc(px, top - 0.04, 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = lw;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  // 旗布: 上辺と下辺を sin でなびかせた帯
  const fw = 1.0;
  const fh = 0.62;
  const fy = top + 0.08;
  const SEG = 6;
  const wave = (t: number): number => Math.sin(time * 9 - t * 3.2) * 0.07 * (0.35 + t) * (0.6 + 0.4 * act);
  ctx.beginPath();
  for (let i = 0; i <= SEG; i++) {
    const t = i / SEG;
    ctx.lineTo(px + t * fw * (1 - 0.06 * Math.abs(wave(t)) * 4), fy + wave(t));
  }
  for (let i = SEG; i >= 0; i--) {
    const t = i / SEG;
    ctx.lineTo(px + t * fw * (1 - 0.06 * Math.abs(wave(t)) * 4), fy + fh + wave(t));
  }
  ctx.closePath();
  ctx.fillStyle = '#DC2626';
  ctx.fill();
  // 金のストライプ（中段）
  ctx.beginPath();
  for (let i = 0; i <= SEG; i++) {
    const t = i / SEG;
    ctx.lineTo(px + t * fw * (1 - 0.06 * Math.abs(wave(t)) * 4), fy + fh * 0.36 + wave(t));
  }
  for (let i = SEG; i >= 0; i--) {
    const t = i / SEG;
    ctx.lineTo(px + t * fw * (1 - 0.06 * Math.abs(wave(t)) * 4), fy + fh * 0.64 + wave(t));
  }
  ctx.closePath();
  ctx.fillStyle = '#FBBF24';
  ctx.fill();
  ctx.beginPath();
  for (let i = 0; i <= SEG; i++) {
    const t = i / SEG;
    ctx.lineTo(px + t * fw * (1 - 0.06 * Math.abs(wave(t)) * 4), fy + wave(t));
  }
  for (let i = SEG; i >= 0; i--) {
    const t = i / SEG;
    ctx.lineTo(px + t * fw * (1 - 0.06 * Math.abs(wave(t)) * 4), fy + fh + wave(t));
  }
  ctx.closePath();
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();

  // マント（赤）
  ctx.beginPath();
  ctx.moveTo(-0.3, -1.08);
  ctx.quadraticCurveTo(-0.42, -0.6, -0.68, -0.2);
  ctx.quadraticCurveTo(0, 0, 0.68, -0.2);
  ctx.quadraticCurveTo(0.42, -0.6, 0.3, -1.08);
  ctx.closePath();
  ctx.fillStyle = '#E11D48';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0.06, -1.08);
  ctx.lineTo(0.3, -1.08);
  ctx.quadraticCurveTo(0.42, -0.6, 0.68, -0.2);
  ctx.quadraticCurveTo(0.34, -0.08, 0.08, -0.1);
  ctx.quadraticCurveTo(0.14, -0.6, 0.06, -1.08);
  ctx.fillStyle = '#9F1239';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-0.3, -1.08);
  ctx.quadraticCurveTo(-0.42, -0.6, -0.68, -0.2);
  ctx.quadraticCurveTo(0, 0, 0.68, -0.2);
  ctx.quadraticCurveTo(0.42, -0.6, 0.3, -1.08);
  ctx.closePath();
  ctx.stroke();
  // 金縁（裾と襟）
  ctx.strokeStyle = '#FBBF24';
  ctx.lineWidth = 0.17;
  ctx.beginPath();
  ctx.moveTo(-0.62, -0.28);
  ctx.quadraticCurveTo(0, -0.1, 0.62, -0.28);
  ctx.moveTo(-0.3, -1.04);
  ctx.quadraticCurveTo(0, -0.88, 0.3, -1.04);
  ctx.stroke();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = lw;

  // 旗を持つ腕（肩〜ポール）
  ctx.beginPath();
  ctx.moveTo(0.3, -0.98);
  ctx.quadraticCurveTo(0.5, -1.0, px, -0.98);
  ctx.lineWidth = lw * 2.6;
  ctx.stroke();
  ctx.lineWidth = lw * 1.2;
  ctx.strokeStyle = '#F4D6A6';
  ctx.stroke();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = lw;

  // 頭
  ctx.beginPath();
  ctx.arc(0, -1.5, 0.5, 0, Math.PI * 2);
  ctx.fillStyle = '#FBE0B4';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -1.5, 0.5, -0.5, 1.6);
  ctx.arc(-0.1, -1.56, 0.46, 1.5, -0.4, true);
  ctx.closePath();
  ctx.fillStyle = '#E3BC88';
  ctx.fill();
  // 茶髪ショート（上半分＋ツンと立つ前髪）
  ctx.beginPath();
  ctx.arc(0, -1.5, 0.52, Math.PI * 1.02, Math.PI * 1.98);
  ctx.quadraticCurveTo(0.28, -1.78, 0.1, -1.72);
  ctx.quadraticCurveTo(-0.05, -1.88, -0.2, -1.7);
  ctx.quadraticCurveTo(-0.38, -1.74, -0.52, -1.5);
  ctx.closePath();
  ctx.fillStyle = '#7C4A21';
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.beginPath();
  ctx.arc(0, -1.5, 0.52, Math.PI * 1.02, Math.PI * 1.98);
  ctx.quadraticCurveTo(0.28, -1.78, 0.1, -1.72);
  ctx.quadraticCurveTo(-0.05, -1.88, -0.2, -1.7);
  ctx.quadraticCurveTo(-0.38, -1.74, -0.52, -1.5);
  ctx.closePath();
  ctx.stroke();
  // 髪ハイライト
  ctx.strokeStyle = '#B07A4A';
  ctx.lineWidth = lw * 0.9;
  ctx.beginPath();
  ctx.arc(0, -1.5, 0.4, Math.PI * 1.2, Math.PI * 1.5);
  ctx.stroke();
  // 頭の輪郭・目
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.arc(0, -1.5, 0.5, 0.05, Math.PI * 0.95);
  ctx.stroke();
  ctx.fillStyle = OUTLINE;
  ctx.beginPath();
  ctx.arc(-0.17, -1.42, 0.06, 0, Math.PI * 2);
  ctx.arc(0.17, -1.42, 0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawCrowd(
  ctx: CanvasRenderingContext2D,
  v: View,
  x: number,
  y: number,
  scale: number,
  shown: number,
  time: number,
  runSpeed: number,
  level: WisdomLevel = 1,
  opts: CrowdOpts = {},
): void {
  const n = Math.min(MAX_DRAWN, Math.max(0, Math.floor(shown)));
  if (n <= 0) return;
  const { sz, sp } = layout(v, scale, n);
  const rx = Math.sqrt(n) * sp;
  const m = n - 1; // リーダー 1 人を除いた通常の群衆数（人数カウントは n のまま）
  const lv = Math.min(4, Math.max(1, level));

  // Lv4: 足元の黄金オーラ / レベルアップの輝き
  if (lv >= 4 || (opts.glow ?? 0) > 0) {
    const a = lv >= 4 ? 0.55 + 0.15 * Math.sin(time * 5) : 0;
    const g = Math.max(a, (opts.glow ?? 0) * 0.8);
    const rr = rx * 1.3 + sz * 2;
    const grad = ctx.createRadialGradient(x, y - sz * 0.8, rr * 0.1, x, y - sz * 0.8, rr);
    grad.addColorStop(0, `rgba(253,224,71,${g})`);
    grad.addColorStop(1, 'rgba(253,224,71,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(x, y - sz * 0.8, rr, rr * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
    if (lv >= 4) {
      ctx.fillStyle = `rgba(250,204,21,${0.22 + 0.08 * Math.sin(time * 5)})`;
      ctx.beginPath();
      ctx.ellipse(x, y + sz * 0.05, rx * 1.05 + sz, rx * 0.5 + sz * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 柔らかい落ち影（光源と逆の右下へ。全員ぶんを 1 パスにまとめる）
  ctx.fillStyle = 'rgba(15,23,42,0.28)';
  ctx.beginPath();
  for (const s of SLOTS) {
    if (s.idx >= m) continue;
    const px = x + s.ox * sp + sz * 0.45;
    const py = y + s.oy * sp + sz * 0.06;
    ctx.moveTo(px + sz * 0.62, py);
    ctx.ellipse(px, py, sz * 0.62, sz * 0.22, 0, 0, Math.PI * 2);
  }
  ctx.fill();

  // 足元の土埃（time から決定的に。3 体に 1 体だけ）
  if (runSpeed > 0.2) {
    ctx.fillStyle = '#D9B98A';
    for (const s of SLOTS) {
      if (s.idx >= m || s.idx % 3 !== 0) continue;
      const t = (time * 1.7 * runSpeed + s.idx * 0.37) % 1;
      const px = x + s.ox * sp + (((s.idx * 7) % 5) - 2) * sz * 0.14;
      const py = y + s.oy * sp + t * sz * 0.7;
      ctx.globalAlpha = 0.42 * (1 - t);
      ctx.beginPath();
      ctx.arc(px, py - sz * 0.1, sz * (0.1 + 0.26 * t), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  const dash = !!opts.dash && runSpeed > 0.2;
  // 先頭リーダー（勇者）: 群衆の先頭に立つ。群衆より先（奥）に描き、群衆の先頭列がリーダーの下部に手前から重なる。x は群衆の中心＝ゲートを選ぶ位置
  const topFoot = y - Math.sqrt(n) * sp * 0.5 - sz * 0.3;
  drawLeader(ctx, x, topFoot + sz * LEADER_OVERLAP, sz, time, runSpeed, dash);
  // ダッシュ中は群衆全体を前傾・小刻みバウンスさせる
  const crowdBob = dash ? Math.abs(Math.sin(time * 26)) * sz * 0.16 : 0;
  if (dash) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(0.07);
    ctx.translate(-x, -y - crowdBob);
  }

  const sprite = getMobImage(lv);
  if (sprite) {
    drawMobSprites(ctx, sprite, x, y, sz, sp, m, time, runSpeed, lv);
  } else {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const lw = Math.max(0.13, 1.7 / Math.max(1, sz));
  for (const s of SLOTS) {
    if (s.idx >= m) continue;
    const pal = lv === 1 && s.idx % 2 ? PAL1_ALT : PAL[lv - 1];
    const ph = time * 12 * runSpeed + s.idx * 1.7;
    const hop = Math.abs(Math.sin(ph)) * 0.22 * Math.min(1, runSpeed + 0.15);
    const tilt = Math.sin(ph) * 0.13 * Math.min(1, runSpeed + 0.2);
    const step = Math.sin(ph) * 0.16;

    ctx.save();
    ctx.translate(x + s.ox * sp, y + s.oy * sp);
    ctx.scale(sz, sz);
    ctx.rotate(tilt);
    ctx.lineWidth = lw;
    ctx.strokeStyle = OUTLINE;

    // 足（小さな丸足）
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.ellipse(-0.24 + step * 0.5, -0.1 - Math.max(0, step) * 0.5, 0.17, 0.11, 0, 0, Math.PI * 2);
    ctx.ellipse(0.24 - step * 0.5, -0.1 - Math.max(0, -step) * 0.5, 0.17, 0.11, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(0, -hop);
    // マント体（丸みのある逆三角）
    ctx.beginPath();
    ctx.moveTo(-0.3, -1.08);
    ctx.quadraticCurveTo(-0.42, -0.6, -0.66, -0.22);
    ctx.quadraticCurveTo(0, -0.02, 0.66, -0.22);
    ctx.quadraticCurveTo(0.42, -0.6, 0.3, -1.08);
    ctx.closePath();
    ctx.fillStyle = pal.base;
    ctx.fill();
    // 影側（右）の 2 トーン目
    ctx.beginPath();
    ctx.moveTo(0.06, -1.08);
    ctx.lineTo(0.3, -1.08);
    ctx.quadraticCurveTo(0.42, -0.6, 0.66, -0.22);
    ctx.quadraticCurveTo(0.34, -0.1, 0.08, -0.12);
    ctx.quadraticCurveTo(0.14, -0.6, 0.06, -1.08);
    ctx.fillStyle = pal.shade;
    ctx.fill();
    // 輪郭
    ctx.beginPath();
    ctx.moveTo(-0.3, -1.08);
    ctx.quadraticCurveTo(-0.42, -0.6, -0.66, -0.22);
    ctx.quadraticCurveTo(0, -0.02, 0.66, -0.22);
    ctx.quadraticCurveTo(0.42, -0.6, 0.3, -1.08);
    ctx.closePath();
    ctx.stroke();
    // 裾ライン / 襟
    if (pal.trim) {
      ctx.strokeStyle = pal.trim;
      ctx.lineWidth = pal.trimW;
      ctx.beginPath();
      ctx.moveTo(-0.6, -0.3);
      ctx.quadraticCurveTo(0, -0.12, 0.6, -0.3);
      ctx.moveTo(-0.3, -1.04);
      ctx.quadraticCurveTo(0, -0.9, 0.3, -1.04);
      ctx.stroke();
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = lw;
    }

    // 頭
    ctx.beginPath();
    ctx.arc(0, -1.5, 0.5, 0, Math.PI * 2);
    ctx.fillStyle = pal.skin;
    ctx.fill();
    // 頭の影側（右下の三日月）
    ctx.beginPath();
    ctx.arc(0, -1.5, 0.5, -0.5, 1.6);
    ctx.arc(-0.1, -1.56, 0.46, 1.5, -0.4, true);
    ctx.closePath();
    ctx.fillStyle = pal.skinShade;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -1.5, 0.5, 0, Math.PI * 2);
    ctx.stroke();
    // ハイライト弧
    ctx.strokeStyle = SKIN_HI;
    ctx.lineWidth = lw * 0.8;
    ctx.beginPath();
    ctx.arc(0, -1.5, 0.34, Math.PI * 1.12, Math.PI * 1.55);
    ctx.stroke();
    // ぷっくり光沢のスペキュラ
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.ellipse(-0.17, -1.72, 0.1, 0.065, -0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = lw;

    // 頭上の飾り
    if (lv === 3) {
      // 小さな羽根
      ctx.beginPath();
      ctx.moveTo(0.12, -1.95);
      ctx.quadraticCurveTo(0.5, -2.3, 0.78, -2.1);
      ctx.quadraticCurveTo(0.55, -1.95, 0.12, -1.95);
      ctx.fillStyle = '#F8FAFC';
      ctx.fill();
      ctx.stroke();
    } else if (lv === 4) {
      // 小さな王冠
      ctx.beginPath();
      ctx.moveTo(-0.3, -1.95);
      ctx.lineTo(-0.34, -2.35);
      ctx.lineTo(-0.15, -2.15);
      ctx.lineTo(0, -2.42);
      ctx.lineTo(0.15, -2.15);
      ctx.lineTo(0.34, -2.35);
      ctx.lineTo(0.3, -1.95);
      ctx.closePath();
      ctx.fillStyle = '#FCD34D';
      ctx.fill();
      ctx.stroke();
      if (s.idx % 5 === 0) {
        ctx.fillStyle = '#FFFFFF';
        sparkle(ctx, 0.5, -2.4, 0.4 * (0.6 + 0.4 * Math.sin(time * 8 + s.idx)));
      }
    }
    ctx.restore();
  }
  }
  if (dash) ctx.restore();
  if ((opts.fade ?? 0) > 0) {
    ctx.fillStyle = `rgba(15,23,42,${0.4 * (opts.fade ?? 0)})`;
    ctx.beginPath();
    ctx.ellipse(x, y - sz, rx + sz * 2, rx * 0.5 + sz * 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** バッジ中心の y（演出の支点用。drawBadge と同じ計算） */
export function badgeCenterY(v: View, y: number, scale: number, shown: number, pop: number): number {
  const k = (1 + 0.3 * pop) * Math.max(0.7, scale);
  const size = 30 * v.u * k;
  const bh = size * 1.45;
  const n = Math.min(MAX_DRAWN, Math.max(1, shown));
  const sz = layout(v, scale, n).sz;
  const margin = Math.max(10, v.h * 0.07) + size * 0.2;
  return Math.min(y + crowdRadiusY(v, scale, shown) + 0.75 * sz, v.h - margin - bh) + bh / 2;
}

/** 人数バッジ（群衆のすぐ手前＝足元側。画面下端でクランプ）。count は正確な人数。pop は 0〜1 の弾み。 */
export function drawBadge(
  ctx: CanvasRenderingContext2D,
  v: View,
  x: number,
  y: number,
  scale: number,
  shown: number,
  count: number,
  pop: number,
  level: WisdomLevel = 1,
): void {
  const text = String(Math.max(0, Math.round(count)));
  const k = (1 + 0.3 * pop) * Math.max(0.7, scale);
  const size = 30 * v.u * k;
  ctx.font = `900 ${size}px ${FONT}`;
  const tw = ctx.measureText(text).width;
  const bw = Math.max(size * 1.9, tw + size * 1.0);
  const bh = size * 1.45;
  const n = Math.min(MAX_DRAWN, Math.max(1, shown));
  const sz = layout(v, scale, n).sz;
  // 群衆の下端（土埃・落ち影の下）のすぐ下。下端の親指操作域に見切れないよう安全マージンでクランプ
  const margin = Math.max(10, v.h * 0.07) + size * 0.2;
  const by = Math.min(y + crowdRadiusY(v, scale, shown) + 0.75 * sz, v.h - margin - bh);
  const col = level === 1 ? '#2563EB' : levelColor(level);
  ctx.fillStyle = 'rgba(15,23,42,0.2)';
  roundRect(ctx, x - bw / 2 + 2, by + 4, bw, bh, bh / 2);
  ctx.fill();
  ctx.fillStyle = level === 4 ? '#FEF3C7' : '#FFFFFF';
  roundRect(ctx, x - bw / 2, by, bw, bh, bh / 2);
  ctx.fill();
  ctx.lineWidth = Math.max(2, size * 0.12);
  ctx.strokeStyle = level === 4 ? '#F59E0B' : '#2563EB';
  ctx.stroke();
  outlinedText(ctx, text, x, by + bh / 2 + size * 0.03, size, col === '#A16207' ? '#2563EB' : col, '#FFFFFF');
}
