// タイトル背景デモ: 青空・街道・遠くの王城に向かって、民衆がワラワラ走り続ける（軽量）。
import type { WisdomLevel } from '../core/types';
import { View, makeView, scaleAt, yAt, halfWAt } from './view';
import { drawBackground } from './background';
import { drawCrowd } from './crowd';

interface Group {
  d: number;
  lane: number;
  n: number;
  level: WisdomLevel;
  phase: number;
}

const GROUPS: Group[] = [
  { d: 14, lane: 0.0, n: 26, level: 3, phase: 0.3 },
  { d: 9, lane: -0.45, n: 24, level: 2, phase: 1.1 },
  { d: 9, lane: 0.45, n: 24, level: 2, phase: 2.2 },
  { d: 4.5, lane: -0.15, n: 30, level: 1, phase: 3.1 },
  { d: 1.8, lane: 0.25, n: 36, level: 1, phase: 4.0 },
];

export class TitleBackdrop {
  private ctx: CanvasRenderingContext2D;
  private v: View = makeView(360, 640);
  private dpr = 1;
  private time = 0;
  private travel = 0;

  constructor(private canvas: HTMLCanvasElement) {
    const c = canvas.getContext('2d');
    if (!c) throw new Error('Canvas 2D is not available');
    this.ctx = c;
    canvas.style.touchAction = 'none';
    canvas.style.userSelect = 'none';
    this.resize();
  }

  resize(): void {
    const r = this.canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width || this.canvas.clientWidth || 360));
    const h = Math.max(1, Math.round(r.height || this.canvas.clientHeight || 640));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.v = makeView(w, h);
  }

  update(rawDt: number): void {
    const dt = Math.min(Math.max(rawDt, 0), 0.05);
    this.time += dt;
    this.travel += 2.2 * dt;
  }

  render(): void {
    const ctx = this.ctx;
    const v = this.v;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, v.w, v.h);
    drawBackground(ctx, v, this.travel, this.time, 1);
    // 奥から手前の順
    const list = [...GROUPS].sort((a, b) => b.d - a.d);
    for (const g of list) {
      const s = scaleAt(g.d);
      const x = v.cx + g.lane * halfWAt(v, g.d) * 0.8 + Math.sin(this.time * 0.9 + g.phase) * 6 * v.u * s;
      drawCrowd(ctx, v, x, yAt(v, g.d), s, g.n, this.time + g.phase, 1, g.level);
    }
  }
}
