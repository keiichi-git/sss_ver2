// 味方群衆（デフォルメ駒）と人数バッジの描画。知恵レベル Lv1〜4 で見た目が変わる。
import type { WisdomLevel } from '../core/types';
import { getMobImage, getLeaderImage, getLeaderAura } from './assets';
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
  /** 革命フィーバーの金オーラ強度 0〜1（薄く、文字の視認性を妨げない） */
  fever?: number;
  /** 全体の不透明度（ゲート文字と重なる距離で半透明にする）0〜1。省略時 1 */
  alpha?: number;
}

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

let leaderClone = false;
/** 📜秘伝書：リーダーが分身して 2 体並ぶ */
export function setLeaderClone(on: boolean): void {
  leaderClone = on;
}

// 先頭リーダー（勇者スプライト）。未読み込み時はシンプルな丸＋三角のシルエット。足元が原点。
function drawLeader(ctx: CanvasRenderingContext2D, x: number, y: number, sz: number, time: number, runSpeed: number, dash = false): void {
  const act = Math.min(1, runSpeed + 0.15);
  const ph = time * (dash ? 22 : 13) * runSpeed + 0.9;
  const sn = Math.sin(ph);
  const hop = Math.abs(sn) * (dash ? 0.2 : 0.26) * act;
  const tilt = sn * 0.07 * Math.min(1, runSpeed + 0.2) + (dash ? 0.16 : 0);
  const L = sz * LEADER_SCALE;
  const img = getLeaderImage();
  // 落ち影（跳ねている間は小さく薄く）
  const shK = 1 - Math.min(0.3, hop * 0.6);
  ctx.fillStyle = `rgba(15,23,42,${0.34 * shK})`;
  ctx.beginPath();
  ctx.ellipse(x + L * 0.35, y + L * 0.05, L * 0.75 * shK, L * 0.24 * shK, 0, 0, Math.PI * 2);
  ctx.fill();
  const aura = getLeaderAura();
  if (aura && img) {
    // 装備スキン連動のほのかな足元オーラ（さりげなく）
    const r = L * 0.9;
    const g = ctx.createRadialGradient(x, y - L * 0.3, r * 0.1, x, y - L * 0.3, r);
    g.addColorStop(0, aura + '55');
    g.addColorStop(1, aura + '00');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y - L * 0.3, r, r * 1.1, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.save();
  ctx.translate(x, y - hop * L);
  ctx.rotate(tilt);
  if (img) {
    const h = L * SPR_H;
    const sq = 1 + (hop * 0.12 - 0.015);
    ctx.scale(1 / sq, sq); // 空中でスッと伸び、着地でむぎゅっと縮む
    ctx.drawImage(img, -h / 2, -h * LEADER_FOOT, h, h);
  } else {
    drawSilhouette(ctx, L, '#DC2626');
  }
  ctx.restore();
}

/** 未読み込み時の簡易シルエット（三角の体＋丸い頭）。足元が原点、高さ ≒ 2.2 * s */
function drawSilhouette(ctx: CanvasRenderingContext2D, s: number, color: string): void {
  ctx.fillStyle = color;
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = Math.max(1, s * 0.08);
  ctx.beginPath();
  ctx.moveTo(-0.55 * s, 0);
  ctx.lineTo(0.55 * s, 0);
  ctx.lineTo(0, -1.2 * s);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FBE0B4';
  ctx.beginPath();
  ctx.arc(0, -1.55 * s, 0.45 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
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
  const baseAlpha = opts.alpha ?? 1; // ゲート文字と重なる距離での半透明（呼び出し側が ctx.globalAlpha も設定済み）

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
      ctx.globalAlpha = 0.42 * (1 - t) * baseAlpha;
      ctx.beginPath();
      ctx.arc(px, py - sz * 0.1, sz * (0.1 + 0.26 * t), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = baseAlpha;
  }

  const fever = opts.fever ?? 0;
  if (fever > 0.01) {
    // 革命フィーバー: 群衆全体＋リーダー周りに薄い金のオーラ（脈動）
    const pulse = 0.85 + 0.15 * Math.sin(time * 9);
    const rr = rx * 1.2 + sz * 2;
    const cy0 = y - sz * 0.8;
    const g1 = ctx.createRadialGradient(x, cy0, rr * 0.1, x, cy0, rr);
    g1.addColorStop(0, `rgba(253,224,71,${0.3 * fever * pulse})`);
    g1.addColorStop(1, 'rgba(253,224,71,0)');
    ctx.fillStyle = g1;
    ctx.beginPath();
    ctx.ellipse(x, cy0, rr, rr * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
    const ly = y - Math.sqrt(n) * sp * 0.5 - sz * 0.3 - sz * 0.9;
    const lr = sz * 2.2;
    const g2 = ctx.createRadialGradient(x, ly, lr * 0.1, x, ly, lr);
    g2.addColorStop(0, `rgba(255,237,150,${0.5 * fever * pulse})`);
    g2.addColorStop(1, 'rgba(253,224,71,0)');
    ctx.fillStyle = g2;
    ctx.beginPath();
    ctx.arc(x, ly, lr, 0, Math.PI * 2);
    ctx.fill();
  }

  const dash = !!opts.dash && runSpeed > 0.2;
  // 先頭リーダー（勇者）: 群衆の先頭に立つ。群衆より先（奥）に描き、群衆の先頭列がリーダーの下部に手前から重なる。x は群衆の中心＝ゲートを選ぶ位置
  const topFoot = y - Math.sqrt(n) * sp * 0.5 - sz * 0.3;
  if (leaderClone) {
    const off = sz * LEADER_SCALE * 0.62;
    ctx.save();
    ctx.globalAlpha *= 0.85;
    drawLeader(ctx, x - off, topFoot + sz * LEADER_OVERLAP, sz, time + 0.2, runSpeed, dash);
    ctx.restore();
    drawLeader(ctx, x + off, topFoot + sz * LEADER_OVERLAP, sz, time, runSpeed, dash);
  } else drawLeader(ctx, x, topFoot + sz * LEADER_OVERLAP, sz, time, runSpeed, dash);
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
    // 未読み込み時のみ：簡易シルエット
    const ss = sz * 0.9;
    for (const s of SLOTS) {
      if (s.idx >= m) continue;
      ctx.save();
      ctx.translate(x + s.ox * sp, y + s.oy * sp - Math.abs(Math.sin(time * 12 * runSpeed + s.idx * 1.7)) * 0.2 * sz * Math.min(1, runSpeed + 0.15));
      drawSilhouette(ctx, ss, lv === 1 ? '#C9A271' : lv === 2 ? '#2F6FE6' : lv === 3 ? '#1E3A8A' : '#FCD34D');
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

/** 盾バリア: 群衆＋リーダーを囲む青い光のリング（リーダー・バッジは隠さない低アルファ）。shown 省略時は小集団サイズ */
export function drawShieldBarrier(
  ctx: CanvasRenderingContext2D,
  v: View,
  x: number,
  y: number,
  scale: number,
  time: number,
  strength = 1,
  shown = 12,
): void {
  if (strength <= 0) return;
  const { sz } = layout(v, scale, Math.min(MAX_DRAWN, Math.max(1, shown)));
  const rx = crowdRadiusX(v, scale, shown) + sz * 1.1;
  const ry = Math.max(sz * 2.2, crowdRadiusY(v, scale, shown) + sz * 3.4);
  const cy = y - sz * 1.4;
  const pulse = 0.5 + 0.5 * Math.sin(time * 5);
  const a = Math.min(1, strength);
  ctx.save();
  const g = ctx.createRadialGradient(x, cy, Math.min(rx, ry) * 0.5, x, cy, Math.max(rx, ry));
  g.addColorStop(0, 'rgba(125,211,252,0)');
  g.addColorStop(1, `rgba(56,189,248,${(0.16 + 0.08 * pulse) * a})`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = Math.max(2, sz * (0.2 + 0.08 * pulse));
  ctx.strokeStyle = `rgba(186,230,253,${(0.55 + 0.3 * pulse) * a})`;
  ctx.shadowColor = '#38BDF8';
  ctx.shadowBlur = sz * 0.9;
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = `rgba(255,255,255,${0.8 * a})`;
  for (let i = 0; i < 4; i++) {
    const t = time * 1.2 + (i * Math.PI) / 2;
    sparkle(ctx, x + Math.cos(t) * rx, cy + Math.sin(t) * ry, sz * (0.28 + 0.12 * Math.sin(time * 8 + i)));
  }
  ctx.restore();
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