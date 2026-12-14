// 演出: ポップアップ文字・パーティクル（合流する仲間/弾け飛ぶ棒人間/紙吹雪/火花/輝きリング）・画面フラッシュ・揺れ
import { View, outlinedText, sparkle } from './view';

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
type Kind = 'man' | 'conf' | 'spark' | 'join' | 'ring' | 'star' | 'wave' | 'mote' | 'dust';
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
  // join 用: 出発点と目標（弧を描いて合流する）
  sx?: number;
  sy?: number;
  tx?: number;
  ty?: number;
  arc?: number;
  delay?: number;
}

const CONF = ['#FBBF24', '#34D399', '#60A5FA', '#F472B6', '#FFFFFF', '#F97316'];
const MAX_PARTICLES = 300;

function drawMan(ctx: CanvasRenderingContext2D, size: number, color: string): void {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = size * 0.26;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.8);
  ctx.lineTo(0, size * 0.3);
  ctx.moveTo(-size * 0.5, -size * 0.5);
  ctx.lineTo(size * 0.5, -size * 0.3);
  ctx.moveTo(0, size * 0.3);
  ctx.lineTo(-size * 0.4, size);
  ctx.moveTo(0, size * 0.3);
  ctx.lineTo(size * 0.4, size);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -size * 1.2, size * 0.42, 0, Math.PI * 2);
  ctx.fill();
}

export class Effects {
  private popups: Popup[] = [];
  private parts: Particle[] = [];
  private flashColor = '#10B981';
  private flashA = 0;
  private shake = 0;
  private dim = 0;
  private painA = 0;

  reset(): void {
    this.popups = [];
    this.parts = [];
    this.flashA = 0;
    this.shake = 0;
    this.dim = 0;
    this.dimTarget = 0;
    this.painA = 0;
  }

  flash(color: string, a = 0.5): void {
    this.flashColor = color;
    this.flashA = a;
  }
  addShake(px: number): void {
    this.shake = Math.max(this.shake, px);
  }
  /** 画面端の赤い痛みビネット（減少時）。0〜1 */
  pain(a = 1): void {
    this.painA = Math.max(this.painA, a);
  }
  /** 暗転の目標（0〜1）。update で徐々に近づく */
  setDim(target: number): void {
    this.dimTarget = target;
  }
  private dimTarget = 0;

  popup(text: string, x: number, y: number, size: number, fill: string, stroke: string, max = 1.0): void {
    this.popups.push({ text, x, y, life: 0, max, size, fill, stroke });
  }

  private push(p: Particle): void {
    if (this.parts.length >= MAX_PARTICLES) this.parts.shift();
    this.parts.push(p);
  }

  /** 不正解: 棒人間が弾け飛ぶ */
  burstMen(x: number, y: number, n: number, u: number, color = '#2563EB'): void {
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
      const sp = (250 + Math.random() * 350) * u;
      this.push({
        kind: 'man', x: x + (Math.random() - 0.5) * 40 * u, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        rot: Math.random() * 6, vr: (Math.random() - 0.5) * 14, life: 0, max: 1.1 + Math.random() * 0.3,
        size: 12 * u, color,
      });
    }
  }

  /** 正解: ゲートから仲間がポンポン飛び出して群衆へ合流する */
  joinAllies(fromX: number, fromY: number, toX: number, toY: number, n: number, u: number, color: string): void {
    for (let i = 0; i < n; i++) {
      this.push({
        kind: 'join', x: fromX, y: fromY, vx: 0, vy: 0, rot: 0, vr: 0, life: 0,
        max: 0.55 + Math.random() * 0.3, size: 11 * u, color,
        sx: fromX + (Math.random() - 0.5) * 60 * u, sy: fromY + (Math.random() - 0.5) * 30 * u,
        tx: toX + (Math.random() - 0.5) * 70 * u, ty: toY + (Math.random() - 0.5) * 20 * u,
        arc: (90 + Math.random() * 110) * u, delay: (i / Math.max(1, n)) * 0.45,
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
  /** きらめく星（ゆっくり上昇） */
  twinkles(x: number, y: number, n: number, spread: number, u: number, color = '#FDE047'): void {
    for (let i = 0; i < n; i++) {
      this.push({
        kind: 'star', x: x + (Math.random() - 0.5) * spread, y: y + (Math.random() - 0.5) * spread * 0.5,
        vx: (Math.random() - 0.5) * 30 * u, vy: -(30 + Math.random() * 60) * u, rot: 0, vr: 0, life: 0,
        max: 0.7 + Math.random() * 0.6, size: (6 + Math.random() * 8) * u, color,
      });
    }
  }
  /** 知恵アップ: 金色のリングが広がる */
  levelUp(x: number, y: number, u: number): void {
    for (let i = 0; i < 2; i++) {
      this.push({
        kind: 'ring', x, y, vx: 0, vy: 0, rot: 0, vr: 0, life: -i * 0.18, max: 0.8, size: 160 * u, color: '#FDE047',
      });
    }
    this.twinkles(x, y - 30 * u, 18, 200 * u, u);
    this.confetti(x, y - 40 * u, 24, u);
  }
  /** ボスの反撃波（ボス → 群衆へ向かうリング） */
  shockwave(x: number, y: number, ty: number, u: number): void {
    for (let i = 0; i < 3; i++) {
      this.push({
        kind: 'wave', x, y, vx: 0, vy: (ty - y) / 0.55, rot: 0, vr: 0, life: -i * 0.1, max: 0.55,
        size: (60 + i * 30) * u, color: '#F87171',
      });
    }
  }

  /** 増加のタメ：光の粒が一点（群衆の頭上）へ吸い込まれる */
  gather(x: number, y: number, n: number, radius: number, dur: number, u: number, color = '#FDE047'): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = radius * (0.6 + Math.random() * 0.5);
      this.push({
        kind: 'mote', x: x + Math.cos(a) * r, y: y + Math.sin(a) * r * 0.7,
        vx: (-Math.cos(a) * r) / dur, vy: (-Math.sin(a) * r * 0.7) / dur, rot: 0, vr: 0, life: 0,
        max: dur, size: (3 + Math.random() * 4) * u, color,
      });
    }
  }
  /** 土埃（ふわっと広がって消える） */
  dust(x: number, y: number, n: number, u: number, color = '#D6C7A1'): void {
    for (let i = 0; i < n; i++) {
      const dir = Math.random() < 0.5 ? -1 : 1;
      this.push({
        kind: 'dust', x: x + (Math.random() - 0.5) * 50 * u, y, vx: dir * (30 + Math.random() * 90) * u,
        vy: -(10 + Math.random() * 40) * u, rot: 0, vr: 0, life: 0, max: 0.5 + Math.random() * 0.3,
        size: (8 + Math.random() * 10) * u, color,
      });
    }
  }
  /** 解放の光の輪（色指定可） */
  pulseRing(x: number, y: number, u: number, color = '#FDE047', size = 130): void {
    this.push({ kind: 'ring', x, y, vx: 0, vy: 0, rot: 0, vr: 0, life: 0, max: 0.5, size: size * u, color });
  }

  update(dt: number): void {
    this.painA = Math.max(0, this.painA - dt * 2.4);
    this.flashA = Math.max(0, this.flashA - dt * 1.8);
    this.shake = Math.max(0, this.shake - dt * 40);
    const dd = this.dimTarget - this.dim;
    this.dim += Math.sign(dd) * Math.min(Math.abs(dd), dt * 1.2);
    for (const p of this.popups) p.life += dt;
    this.popups = this.popups.filter((p) => p.life < p.max);
    for (const p of this.parts) {
      p.life += dt;
      if (p.kind === 'join') continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      if (p.kind === 'man') p.vy += 1100 * dt;
      else if (p.kind === 'conf') p.vy += 450 * dt;
    }
    this.parts = this.parts.filter((p) => p.life < p.max + (p.delay ?? 0));
  }

  shakeOffset(): { x: number; y: number } {
    if (this.shake <= 0) return { x: 0, y: 0 };
    return { x: (Math.random() - 0.5) * this.shake, y: (Math.random() - 0.5) * this.shake };
  }

  drawParticles(ctx: CanvasRenderingContext2D): void {
    for (const p of this.parts) {
      if (p.kind === 'join') {
        const t = (p.life - (p.delay ?? 0)) / p.max;
        if (t < 0 || t > 1) continue;
        const e = t * t * (3 - 2 * t);
        const x = (p.sx ?? 0) + ((p.tx ?? 0) - (p.sx ?? 0)) * e;
        const y = (p.sy ?? 0) + ((p.ty ?? 0) - (p.sy ?? 0)) * e - Math.sin(Math.PI * t) * (p.arc ?? 0);
        ctx.globalAlpha = t > 0.85 ? (1 - t) / 0.15 : 1;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.sin(t * Math.PI * 2) * 0.35);
        drawMan(ctx, p.size * (0.7 + 0.3 * Math.sin(Math.PI * t)), p.color);
        ctx.restore();
        continue;
      }
      if (p.life < 0) continue;
      if (p.kind === 'mote' || p.kind === 'dust') {
        const t = p.life / p.max;
        ctx.save();
        if (p.kind === 'mote') {
          ctx.globalAlpha = Math.min(1, 0.3 + t);
          ctx.fillStyle = p.color;
          ctx.shadowColor = p.color;
          ctx.shadowBlur = p.size * 3;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (1.2 - 0.5 * t), 0, Math.PI * 2);
        } else {
          ctx.globalAlpha = 0.45 * (1 - t);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (0.6 + t), 0, Math.PI * 2);
        }
        ctx.fill();
        ctx.restore();
        continue;
      }
      const a = Math.min(1, (p.max - p.life) / (p.max * 0.4));
      ctx.globalAlpha = Math.max(0, a);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      if (p.kind === 'man') {
        drawMan(ctx, p.size, p.color);
      } else if (p.kind === 'conf') {
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      } else if (p.kind === 'star') {
        ctx.fillStyle = p.color;
        sparkle(ctx, 0, 0, p.size * (0.6 + 0.4 * Math.sin(p.life * 14)));
      } else if (p.kind === 'ring') {
        const t = p.life / p.max;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(2, p.size * 0.08 * (1 - t));
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * (0.3 + 0.9 * t), p.size * (0.3 + 0.9 * t) * 0.55, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'wave') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(3, p.size * 0.12);
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * (0.6 + p.life), p.size * (0.6 + p.life) * 0.4, 0, 0, Math.PI * 2);
        ctx.stroke();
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
      // 弾む: 小 → 大きくオーバーシュート → 落ち着く
      const pop = t < 0.12 ? 0.4 + (t / 0.12) * 0.9 : t < 0.25 ? 1.3 - ((t - 0.12) / 0.13) * 0.25 : 1.05 - Math.min(0.1, (t - 0.25) * 0.15);
      ctx.globalAlpha = t > 0.7 ? 1 - (t - 0.7) / 0.3 : 1;
      outlinedText(ctx, p.text, p.x, p.y - t * 60, p.size * pop, p.fill, p.stroke);
    }
    ctx.globalAlpha = 1;
  }

  drawFlash(ctx: CanvasRenderingContext2D, v: View): void {
    if (this.painA > 0.01) {
      const g = ctx.createRadialGradient(v.w / 2, v.h / 2, Math.min(v.w, v.h) * 0.3, v.w / 2, v.h / 2, Math.max(v.w, v.h) * 0.72);
      g.addColorStop(0, 'rgba(220,38,38,0)');
      g.addColorStop(1, 'rgba(185,28,28,0.9)');
      ctx.globalAlpha = Math.min(1, this.painA);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, v.w, v.h);
      ctx.globalAlpha = 1;
    }
    if (this.dim > 0.01) {
      ctx.globalAlpha = this.dim * 0.55;
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, v.w, v.h);
      ctx.globalAlpha = 1;
    }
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
