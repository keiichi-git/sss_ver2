// 演出: ポップアップ文字・パーティクル（弾け飛ぶ棒人間/紙吹雪/火花）・画面フラッシュ・揺れ
import { View, outlinedText } from './view';
import { STICK_COLOR } from './crowd';

interface Popup {
  text: string;
  x: number;
  y: number;
  life: number;
  max: number;
  size: number;
  fill: string;
  stroke: string;
}
type Kind = 'man' | 'conf' | 'spark';
interface Particle {
  kind: Kind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  life: number;
  max: number;
  size: number;
  color: string;
}

const CONF = ['#FBBF24', '#34D399', '#60A5FA', '#F472B6', '#FFFFFF', '#F97316'];
const MAX_PARTICLES = 220;

export class Effects {
  private popups: Popup[] = [];
  private parts: Particle[] = [];
  private flashColor = '#10B981';
  private flashA = 0;
  private shake = 0;

  reset(): void {
    this.popups = [];
    this.parts = [];
    this.flashA = 0;
    this.shake = 0;
  }

  flash(color: string, a = 0.5): void {
    this.flashColor = color;
    this.flashA = a;
  }
  addShake(px: number): void {
    this.shake = Math.max(this.shake, px);
  }
  popup(text: string, x: number, y: number, size: number, fill: string, stroke: string, max = 1.0): void {
    this.popups.push({ text, x, y, life: 0, max, size, fill, stroke });
  }

  private push(p: Particle): void {
    if (this.parts.length >= MAX_PARTICLES) this.parts.shift();
    this.parts.push(p);
  }

  /** 不正解: 棒人間が弾け飛ぶ */
  burstMen(x: number, y: number, n: number, u: number): void {
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
      const sp = (250 + Math.random() * 350) * u;
      this.push({
        kind: 'man', x: x + (Math.random() - 0.5) * 40 * u, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        rot: Math.random() * 6, vr: (Math.random() - 0.5) * 14, life: 0, max: 1.1 + Math.random() * 0.3,
        size: 12 * u, color: STICK_COLOR,
      });
    }
  }
  confetti(x: number, y: number, n: number, u: number): void {
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6;
      const sp = (200 + Math.random() * 400) * u;
      this.push({
        kind: 'conf', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, rot: Math.random() * 6,
        vr: (Math.random() - 0.5) * 12, life: 0, max: 0.9 + Math.random() * 0.5, size: (5 + Math.random() * 4) * u,
        color: CONF[i % CONF.length],
      });
    }
  }
  sparks(x: number, y: number, n: number, u: number): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (100 + Math.random() * 260) * u;
      this.push({
        kind: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, rot: 0, vr: 0, life: 0,
        max: 0.3 + Math.random() * 0.25, size: (3 + Math.random() * 4) * u,
        color: i % 2 ? '#FDE047' : '#FFFFFF',
      });
    }
  }

  update(dt: number): void {
    this.flashA = Math.max(0, this.flashA - dt * 1.8);
    this.shake = Math.max(0, this.shake - dt * 40);
    for (const p of this.popups) p.life += dt;
    this.popups = this.popups.filter((p) => p.life < p.max);
    for (const p of this.parts) {
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      if (p.kind !== 'spark') p.vy += (p.kind === 'man' ? 1100 : 450) * dt;
    }
    this.parts = this.parts.filter((p) => p.life < p.max);
  }

  shakeOffset(): { x: number; y: number } {
    if (this.shake <= 0) return { x: 0, y: 0 };
    return { x: (Math.random() - 0.5) * this.shake, y: (Math.random() - 0.5) * this.shake };
  }

  drawParticles(ctx: CanvasRenderingContext2D): void {
    for (const p of this.parts) {
      const a = Math.min(1, (p.max - p.life) / (p.max * 0.4));
      ctx.globalAlpha = Math.max(0, a);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      if (p.kind === 'man') {
        ctx.strokeStyle = p.color;
        ctx.fillStyle = p.color;
        ctx.lineWidth = p.size * 0.26;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, -p.size * 0.8);
        ctx.lineTo(0, p.size * 0.3);
        ctx.moveTo(-p.size * 0.5, -p.size * 0.5);
        ctx.lineTo(p.size * 0.5, -p.size * 0.3);
        ctx.moveTo(0, p.size * 0.3);
        ctx.lineTo(-p.size * 0.4, p.size);
        ctx.moveTo(0, p.size * 0.3);
        ctx.lineTo(p.size * 0.4, p.size);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, -p.size * 1.2, p.size * 0.42, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'conf') {
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  drawPopups(ctx: CanvasRenderingContext2D): void {
    for (const p of this.popups) {
      const t = p.life / p.max;
      const pop = t < 0.15 ? 0.6 + (t / 0.15) * 0.6 : 1.2 - Math.min(0.2, (t - 0.15) * 0.4);
      ctx.globalAlpha = t > 0.7 ? 1 - (t - 0.7) / 0.3 : 1;
      outlinedText(ctx, p.text, p.x, p.y - t * 60, p.size * pop, p.fill, p.stroke);
    }
    ctx.globalAlpha = 1;
  }

  drawFlash(ctx: CanvasRenderingContext2D, v: View): void {
    if (this.flashA <= 0.01) return;
    const g = ctx.createRadialGradient(v.w / 2, v.h / 2, Math.min(v.w, v.h) * 0.25, v.w / 2, v.h / 2, Math.max(v.w, v.h) * 0.75);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(1, this.flashColor);
    ctx.globalAlpha = Math.min(1, this.flashA * 1.6);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, v.w, v.h);
    ctx.globalAlpha = this.flashA * 0.35;
    ctx.fillStyle = this.flashColor;
    ctx.fillRect(0, 0, v.w, v.h);
    ctx.globalAlpha = 1;
  }
}
