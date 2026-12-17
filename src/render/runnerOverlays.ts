// ランナー場面の演出まとめ（ゲート通過／ギミック接触／ガード／力つきの派手演出）。
// ゲーム状態は変えず、Effects と SE だけを鳴らす。RunnerScene が構造的に満たす FxHost を受け取る。
import type { GateResult, RoadGimmick, WisdomLevel } from '../core/types';
import type { GimmickHitResult } from '../core/gimmicks';
import { sound } from '../audio/sound';
import { getRenderTheme } from './theme';
import { yAt, clamp, type View } from './view';
import { levelColor } from './crowd';
import type { Effects } from './effects';

export interface FxHost {
  v: View;
  fx: Effects;
  freeze: number;
  kickBadge(kind: 'up' | 'down'): void;
  startTame(kind: 'gain' | 'loss', dur: number, release: () => void): void;
  levelUpFx(x: number, y: number): void;
}

export interface CrowdPos {
  x: number;
  y: number;
  scale: number;
}

const dashedLabel = (dashed: boolean): string => (dashed ? '💥突破！' : '💪押し勝ち！');

/** まもりの盾が割れてガードした演出（SE フック: shieldGuard） */
export function guardFx(h: FxHost, x: number, y: number): void {
  sound.se('shieldGuard');
  const { v, fx } = h;
  fx.flash('#38BDF8', 0.5);
  fx.burstMen(x, y - 40 * v.u, 14, v.u, '#7DD3FC');
  fx.twinkles(x, y - 60 * v.u, 12, 160 * v.u, v.u, '#7DD3FC');
  fx.popup('🛡️ガード！', x, y - 170 * v.u, 60 * v.u, '#7DD3FC', '#0C4A6E', 1.4);
  h.kickBadge('up');
}

/** 力つきた演出（ゲート・ギミック共通）。フェーズ遷移などの状態変更は呼び出し側 */
export function deadFx(h: FxHost, cp: CrowdPos): void {
  const { v, fx } = h;
  fx.setDim(0.5);
  fx.popup('力つきた…', v.cx, v.h * 0.36, 56 * v.u, '#F87171', '#7F1D1D', 1.6);
  fx.burstMen(cp.x, cp.y - 20 * v.u, 16, v.u, '#64748B');
}

/**
 * ゲート通過の演出を開始する。タメ（gain/loss）の解放時に呼ぶ release を返す。
 * prevLevel は通過前の知恵レベル（間違い時の吹き飛びの色）。
 */
export function gateResultFx(h: FxHost, res: GateResult, side: 'left' | 'right', cp: CrowdPos, prevLevel: WisdomLevel): () => void {
  const v = h.v;
  const fx = h.fx;
  const lvCol = levelColor(res.state.wisdomLevel);
  return (): void => {
    if (res.isCorrect) {
      sound.se(res.multiplied ? 'gateWeak' : 'gateCorrect', res.state.combo);
      const gx = v.cx + (side === 'left' ? -1 : 1) * v.halfW0 * 0.5;
      const gy = yAt(v, 0) - 70 * v.u;
      const n = res.multiplied ? 30 : clamp(Math.round(Math.abs(res.delta) / 1.2), 8, 20);
      fx.joinAllies(gx, gy, cp.x, cp.y - 30 * v.u, n, v.u, lvCol);
      fx.pulseRing(cp.x, cp.y - 30 * v.u, v.u, res.multiplied ? '#FDE047' : '#34D399');
      fx.flash(res.multiplied ? '#FBBF24' : '#10B981', 0.5);
      h.kickBadge('up');
      if (res.multiplied) {
        fx.popup(res.bonusLabel ?? '×2!!', cp.x, cp.y - 170 * v.u, 70 * v.u, '#FDE047', '#B45309', 1.4);
        fx.confetti(cp.x, cp.y - 60 * v.u, 55, v.u);
        fx.twinkles(cp.x, cp.y - 60 * v.u, 14, 200 * v.u, v.u);
      } else {
        fx.popup(`+${Math.abs(res.delta)}!`, cp.x, cp.y - 170 * v.u, 52 * v.u, '#34D399', '#065F46');
        fx.confetti(cp.x, cp.y - 60 * v.u, 22, v.u);
      }
      if (res.dashed && res.dashBonus > 0) {
        fx.popup(`${getRenderTheme().dashBonusLabel} +${res.dashBonus}!`, cp.x, cp.y - 118 * v.u, 40 * v.u, '#FDE047', '#B45309', 1.3);
        fx.twinkles(cp.x, cp.y - 60 * v.u, 8, 160 * v.u, v.u);
      }
    } else if (res.shieldBlocked) {
      guardFx(h, cp.x, cp.y);
    } else {
      sound.se('gateWrong');
      fx.flash('#EF4444', 0.6);
      h.kickBadge('down');
      if (res.bonusLabel) {
        // ⚡弱点突きを外した：大ダメージの緊張感（÷2... / ÷1.5...）
        fx.popup(res.bonusLabel, cp.x, cp.y - 170 * v.u, 70 * v.u, '#F87171', '#7F1D1D', 1.5);
        fx.burstMen(cp.x, cp.y - 20 * v.u, 20, v.u, levelColor(prevLevel));
        fx.addShake(30 * v.u);
        if (res.dashed) fx.popup('💥早とちり!', cp.x, cp.y - 118 * v.u, 38 * v.u, '#FCA5A5', '#7F1D1D', 1.3);
      } else if (res.dashed) {
        fx.popup(`💥早とちり -${Math.abs(res.delta)}!`, cp.x, cp.y - 170 * v.u, 52 * v.u, '#F87171', '#7F1D1D', 1.4);
        fx.burstMen(cp.x, cp.y - 20 * v.u, clamp(Math.abs(res.delta) + 2, 5, 16), v.u, levelColor(prevLevel));
        fx.addShake(26 * v.u);
      } else {
        fx.popup(`-${Math.abs(res.delta)}`, cp.x, cp.y - 170 * v.u, 56 * v.u, '#F87171', '#7F1D1D');
        fx.burstMen(cp.x, cp.y - 20 * v.u, clamp(Math.abs(res.delta) + 2, 5, 14), v.u, levelColor(prevLevel));
        fx.addShake(20 * v.u);
      }
    }
    if (res.revengeCleared) {
      sound.se('revenge');
      const rl = res.revengeBonus > 0 ? `🔥リベンジ成功！ +${res.revengeBonus}` : '🔥リベンジ成功！';
      fx.popup(rl, v.cx, v.h * 0.22, Math.min(40 * v.u, (v.w * 0.9) / (rl.length + 1.5)), '#FDBA74', '#9A3412', 1.3);
      fx.twinkles(v.cx, v.h * 0.22, 10, 200 * v.u, v.u, '#FB923C');
    }
    if (res.isCorrect && res.feverBonus > 0) {
      fx.popup(`+${res.feverBonus}!`, cp.x + 70 * v.u, cp.y - 215 * v.u, 44 * v.u, '#FBBF24', '#92400E', 1.3);
    }
    if (res.feverStarted) {
      sound.se('fever');
      const label = getRenderTheme().feverLabel ?? '革命フィーバー！';
      fx.popup(`🔥${label}`, v.cx, v.h * 0.3, Math.min(58 * v.u, (v.w * 0.8) / (label.length + 1.5)), '#FDE047', '#B45309', 0.85);
      fx.twinkles(v.cx, v.h * 0.3, 14, 260 * v.u, v.u, '#FDE047');
      fx.pulseRing(cp.x, cp.y - 30 * v.u, v.u, '#FBBF24', 170);
    }
    if (res.leveledUp) h.levelUpFx(cp.x, cp.y);
  };
}

/**
 * ギミック接触の演出（SE フック: guardSmash / hitObstacle / villagerJoin / shieldGet）。
 * 戻り値：粉砕アニメ（z.smashed）に登録すべきなら true。
 */
export function gimmickHitFx(
  h: FxHost,
  g: RoadGimmick,
  res: GimmickHitResult,
  cp: CrowdPos,
  opts: { dashed: boolean; fever: boolean; level: WisdomLevel },
): boolean {
  const { v, fx } = h;
  const { dashed, fever } = opts;
  const lvCol = levelColor(opts.level);
  const top = cp.y - 170 * v.u;
  if (res.kind === 'villager') {
    sound.se('villager');
    fx.joinAllies(cp.x + (g.lane || 1) * 40 * v.u, cp.y - 80 * v.u, cp.x, cp.y - 30 * v.u, clamp(g.power, 6, 14), v.u, lvCol);
    fx.popup(`+${res.delta}!`, cp.x, top, 52 * v.u, '#34D399', '#065F46');
    fx.pulseRing(cp.x, cp.y - 30 * v.u, v.u, '#34D399');
    h.kickBadge('up');
  } else if (res.kind === 'treasure') {
    sound.se('shieldGet');
    fx.popup('🎁お宝ゲット！', cp.x, top, 46 * v.u, '#FDE047', '#92400E', 1.3);
    fx.twinkles(cp.x, cp.y - 60 * v.u, 14, 170 * v.u, v.u, '#FDE047');
    fx.pulseRing(cp.x, cp.y - 30 * v.u, v.u, '#FBBF24');
    h.kickBadge('up');
  } else if (res.kind === 'shield') {
    sound.se(res.shieldGained ? 'shieldGet' : 'villager');
    if (res.shieldGained) {
      fx.popup('🛡️まもりの盾！', cp.x, top, 46 * v.u, '#7DD3FC', '#0C4A6E', 1.3);
      fx.twinkles(cp.x, cp.y - 60 * v.u, 14, 170 * v.u, v.u, '#7DD3FC');
    } else {
      fx.popup(`🛡️+${res.delta}!`, cp.x, top, 46 * v.u, '#34D399', '#065F46', 1.2);
      fx.joinAllies(cp.x, cp.y - 90 * v.u, cp.x, cp.y - 30 * v.u, 8, v.u, lvCol);
    }
    fx.pulseRing(cp.x, cp.y - 30 * v.u, v.u, '#38BDF8');
    h.kickBadge('up');
  } else if (res.shieldBlocked) {
    guardFx(h, cp.x, cp.y);
    return res.smashed;
  } else if (res.smashed) {
    sound.se(g.kind === 'guard' ? (dashed ? 'guardSmash' : 'guardWin') : 'barricadeSmash');
    if (fever) {
      fx.popup('💥粉砕！', cp.x, top - 50 * v.u, 60 * v.u, '#FBBF24', '#92400E', 1.2);
      fx.twinkles(cp.x, cp.y - 60 * v.u, 10, 150 * v.u, v.u, '#FDE047');
    } else fx.popup(dashedLabel(dashed), cp.x, top - 50 * v.u, 56 * v.u, '#FDE047', '#B45309', 1.3);
    if (res.delta < 0) fx.popup(`${res.delta}`, cp.x, top, 44 * v.u, '#F87171', '#7F1D1D');
    fx.confetti(cp.x, cp.y - 60 * v.u, dashed || fever ? 30 : 14, v.u);
    fx.addShake((dashed || fever ? 22 : 14) * v.u);
    if (dashed || fever) h.freeze = 0.12; // 軽いヒットストップ
    fx.burstMen(cp.x, cp.y - 20 * v.u, clamp(-res.delta + 2, 4, 12), v.u, lvCol);
    h.kickBadge('down');
    return true;
  } else {
    // 障害物ヒット／衛兵に押し負け
    sound.se('barricadeHit');
    fx.flash('#EF4444', 0.55);
    fx.pain(0.8);
    fx.addShake(24 * v.u);
    fx.popup(`${res.delta}`, cp.x, top, 56 * v.u, '#F87171', '#7F1D1D');
    fx.burstMen(cp.x, cp.y - 20 * v.u, clamp(-res.delta + 2, 5, 16), v.u, lvCol);
    h.kickBadge('down');
    h.startTame('loss', 0.1, () => undefined);
  }
  return false;
}


/** ゲート結果に応じた演出の出し方：致命／盾ガードは即解放、正解は光が集まるタメ、不正解はヒットストップのタメ */
export function dispatchGateFx(h: FxHost, res: GateResult, cp: CrowdPos, release: () => void): void {
  const { v, fx } = h;
  if (res.state.phase === 'gameover') {
    release();
  } else if (res.isCorrect) {
    fx.gather(cp.x, cp.y - 40 * v.u, res.multiplied ? 22 : 12, 110 * v.u, res.multiplied ? 0.16 : 0.09, v.u, res.multiplied ? '#FDE047' : '#86EFAC');
    h.startTame('gain', res.multiplied ? 0.16 : 0.09, release);
  } else if (res.shieldBlocked) {
    release();
  } else {
    fx.pain(res.bonusLabel ? 1 : 0.8);
    h.startTame('loss', res.bonusLabel ? 0.16 : 0.1, release);
  }
}

/** 開幕カットインの「ドン！」の瞬間のフラッシュ・揺れ・紙吹雪 */
export function openingBurstFx(h: FxHost): void {
  const { v, fx } = h;
  fx.flash('#FDE047', 0.35);
  fx.addShake(8 * v.u);
  fx.confetti(v.cx, v.h * 0.7, 40, v.u);
}
