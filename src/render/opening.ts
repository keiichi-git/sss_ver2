// 開幕の掛け合いカットイン（出陣直後 約 2.3 秒）。
// 前半：ボスが大きく見下してバカにする → 後半：群衆が拳を突き上げて「俺たちの知恵を舐めるな！！」。
// 状態は本クラスに閉じ込め、RunnerScene は update/draw/skip を呼ぶだけ。
import type { StageDef, WisdomLevel } from '../core/types';
import { formatBossLine } from '../core/lines';
import { View, FONT, clamp, easeOut, roundRect } from './view';
import { drawBoss, DEFAULT_BOSS_DRAW } from './boss';
import { drawCrowd } from './crowd';

export const OPENING_FIRST_T = 1.1; // 前半（ボスの煽り）
export const OPENING_T = 2.3; // 全体

/** 幅 maxW に収まるよう文字単位で折り返す（日本語向け） */
function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const lines: string[] = [];
  let cur = '';
  for (const ch of text) {
    if (cur && ctx.measureText(cur + ch).width > maxW) {
      lines.push(cur);
      cur = ch;
    } else cur += ch;
  }
  if (cur) lines.push(cur);
  return lines;
}

interface BubbleStyle {
  fill: string;
  edge: string;
  text: string;
  textEdge: string;
}

const BOSS_BUBBLE: BubbleStyle = { fill: '#FFFBEB', edge: '#7C2D12', text: '#9D174D', textEdge: '#FFFFFF' };
const CROWD_BUBBLE: BubbleStyle = { fill: '#FDE047', edge: '#B45309', text: '#B91C1C', textEdge: '#FFFFFF' };

/** 吹き出し（尻尾の先 tailX,tailY を指す）。pop は登場の弾み 0〜1 */
function drawBubble(
  ctx: CanvasRenderingContext2D,
  v: View,
  text: string,
  cx: number,
  top: number,
  size: number,
  st: BubbleStyle,
  tailX: number,
  tailY: number,
  pop: number,
): void {
  ctx.save();
  ctx.font = `900 ${size}px ${FONT}`;
  const maxW = v.w * 0.86 - size;
  const lines = wrapLines(ctx, text, maxW);
  const tw = Math.max(...lines.map((l) => ctx.measureText(l).width));
  const w = tw + size * 1.2;
  const lh = size * 1.25;
  const h = lines.length * lh + size * 0.8;
  const k = 0.6 + 0.4 * easeOut(clamp(pop, 0, 1));
  ctx.globalAlpha = clamp(pop * 3, 0, 1);
  ctx.translate(cx, top + h / 2);
  ctx.scale(k, k);
  ctx.translate(-cx, -(top + h / 2));
  const x = cx - w / 2;
  // 尻尾
  ctx.fillStyle = st.fill;
  ctx.strokeStyle = st.edge;
  ctx.lineWidth = Math.max(3, size * 0.14);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(clamp(tailX, x + 20, x + w - 20) - size * 0.5, top + h - 2);
  ctx.lineTo(tailX, tailY);
  ctx.lineTo(clamp(tailX, x + 20, x + w - 20) + size * 0.5, top + h - 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  roundRect(ctx, x, top, w, h, size * 0.6);
  ctx.fill();
  ctx.stroke();
  // 尻尾のつなぎ目を隠す
  ctx.fillStyle = st.fill;
  ctx.fillRect(clamp(tailX, x + 20, x + w - 20) - size * 0.5 + 2, top + h - 4, size - 4, 6);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(2, size * 0.16);
  lines.forEach((l, i) => {
    const y = top + size * 0.4 + lh * (i + 0.5);
    ctx.strokeStyle = st.textEdge;
    ctx.strokeText(l, cx, y);
    ctx.fillStyle = st.text;
    ctx.fillText(l, cx, y);
  });
  ctx.restore();
}

export class OpeningCutin {
  t = 0;
  private stage: StageDef | null = null;
  private rallied = false;
  private done = true;

  private playerName = '';

  start(stage: StageDef, playerName: string = ''): void {
    this.playerName = playerName;
    this.stage = stage;
    this.t = 0;
    this.rallied = false;
    this.done = false;
  }

  get active(): boolean {
    return !this.done;
  }

  skip(): void {
    this.done = true;
  }

  /** 進行。後半に入った瞬間に onRally（紙吹雪・シェイクなど）、終了時に onEnd を呼ぶ */
  update(dt: number, onRally: () => void, onEnd: () => void): void {
    if (this.done) return;
    this.t += dt;
    if (!this.rallied && this.t >= OPENING_FIRST_T) {
      this.rallied = true;
      onRally();
    }
    if (this.t >= OPENING_T) {
      this.done = true;
      onEnd();
    }
  }

  draw(ctx: CanvasRenderingContext2D, v: View, time: number, crowdN: number, level: WisdomLevel): void {
    const st = this.stage;
    if (!st || this.done) return;
    const boss = st.boss;
    const u = v.u;
    const second = this.t >= OPENING_FIRST_T;
    const p2 = clamp((this.t - OPENING_FIRST_T) / 0.35, 0, 1);

    // 暗幕＋上下の帯（カットイン感）
    ctx.save();
    ctx.fillStyle = 'rgba(30,10,50,0.45)';
    ctx.fillRect(0, 0, v.w, v.h);
    const bar = Math.min(v.h * 0.07, 54 * u) * easeOut(clamp(this.t / 0.2, 0, 1));
    ctx.fillStyle = '#1E0B36';
    ctx.fillRect(0, 0, v.w, bar);
    ctx.fillRect(0, v.h - bar, v.w, bar);
    ctx.restore();

    // ボス（上側）。後半は少し引いて悔しそうな顔に
    const bossScale = clamp((v.h * 0.27) / (330 * u), 0.4, 0.9);
    const appear = clamp(this.t / 0.3, 0, 1);
    drawBoss(ctx, v, {
      ...DEFAULT_BOSS_DRAW,
      kind: boss.visualKind,
      x: v.cx,
      groundY: v.h * 0.52,
      scale: bossScale,
      time,
      expr: second ? 'hurt' : 'taunt',
      recoil: second ? 0.6 * p2 : 0,
      appear,
    });
    const size = clamp(Math.min(v.w * 0.062, v.h * 0.035), 15, 28);
    drawBubble(
      ctx, v, formatBossLine(boss.openingLine, this.playerName), v.cx, v.h * 0.08 + bar, size, BOSS_BUBBLE,
      v.cx + v.w * 0.08, v.h * 0.52 - 330 * u * bossScale * 1.0, clamp((this.t - 0.1) / 0.25, 0, 1),
    );

    // 群衆（下側）。前半は下からせり上がり、後半は拳を突き上げるようにジャンプ
    const cy = v.h * 0.82;
    const rise = easeOut(clamp(this.t / 0.5, 0, 1));
    const jump = second ? Math.abs(Math.sin((this.t - OPENING_FIRST_T) * 14)) * 22 * u * (1 - p2 * 0.3) : 0;
    const cScale = 1.15 + (second ? 0.15 * p2 : 0);
    const crowdY = cy + (1 - rise) * 120 * u - jump;
    drawCrowd(ctx, v, v.cx, crowdY, cScale, crowdN, time, second ? 1.8 : 0.9, level);
    if (second) {
      // 突き上げる拳（群衆の上にこぶしアイコン）
      ctx.save();
      ctx.font = `${Math.round(40 * u)}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = -2; i <= 2; i++) {
        const bob = Math.sin(time * 16 + i) * 6 * u;
        ctx.globalAlpha = p2;
        ctx.fillText('✊', v.cx + i * v.w * 0.17, crowdY - 70 * u - Math.abs(i) * 8 * u + bob);
      }
      ctx.restore();
      drawBubble(
        ctx, v, formatBossLine(boss.rallyLine, this.playerName), v.cx, v.h * 0.575, size * 1.2, CROWD_BUBBLE,
        v.cx, crowdY - 100 * u, p2,
      );
    }

    // 控えめなスキップ案内
    ctx.save();
    ctx.font = `800 ${Math.round(13 * Math.max(u, 0.9))}px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fillText('タップでスキップ ▶', v.w - 12, v.h - bar / 2 - 2);
    ctx.restore();
  }
}
