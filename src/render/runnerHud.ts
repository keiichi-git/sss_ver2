// ランナー場面の HUD 情報の組み立て（煽りセリフ選定・問題表示・HudInfo）と、吹き出し下端の実測。DOM 依存は measureSafeTop のみ。
import { BOSS_QUESTION_COUNT, type BossDef, type GameState, type GateQuestion, type StageDef } from '../core/types';
import { gateRewardLabel, multiplierText } from '../core/game';
import { genreLabel } from '../data/genres';
import { hasSelection } from '../core/genreSel';
import { formatBossLine } from '../core/lines';
import { DEFAULT_REVENGE_TAUNTS } from '../data/revengeLines';
import type { HudInfo, HudQuestion } from './hudInfo';
import { clamp } from './view';

/** ゲート idx の煽りセリフを 1 回選ぶ（キャッシュは呼び出し側） */
export function pickTaunt(stageDef: StageDef | null, state: GameState | null, idx: number, roads: number, playerName: string): string {
  const boss: BossDef | undefined = stageDef?.boss;
  const q = state?.questions[idx];
  let t: string;
  if (boss && q?.isRevenge) {
    // 🔥リベンジ問題：専用の煽り
    const list = boss.revengeTaunts?.length ? boss.revengeTaunts : DEFAULT_REVENGE_TAUNTS;
    t = list[Math.floor(Math.random() * list.length)] ?? '';
  } else if (boss && q && state && idx < roads && q.difficulty === 'hard') {
    // ⚡弱点突きゲート：弱点を狙い撃ちするセリフ
    const w = state.weakness;
    t = !hasSelection(w) ? boss.allWeaknessLine : boss.weaknessLine.replace('{w}', genreLabel(state.course, w));
  } else {
    const list = boss?.taunts ?? [];
    t = list.length ? list[Math.floor(Math.random() * list.length)] : '';
  }
  return formatBossLine(t, playerName);
}

export function buildHudQuestion(s: GameState, q: GateQuestion, qIndex: number, roads: number, taunt: string): HudQuestion {
  const road = qIndex < roads;
  return {
    isRevenge: q.isRevenge === true,
    isStretch: q.isStretch === true,
    taunt,
    prompt: q.prompt,
    bonus: road && q.difficulty === 'hard',
    ribbon: road && q.difficulty === 'hard' ? `⚡弱点突き ×${multiplierText(s.weakness)} / ÷${multiplierText(s.weakness)}！` : '',
    rewardLabel: road ? gateRewardLabel(q, qIndex, s.weakness) : '',
    left: q.left,
    right: q.right,
    ...(s.itemFx?.magnify ? { magnify: q.correctSide } : {}),
  };
}

export interface HudInfoArgs {
  hudPhase: 'running' | 'bossBattle';
  dead: boolean;
  askPhase: boolean;
  qIndex: number;
  roads: number;
  question: HudQuestion | null;
  hudLine: string | null;
  bossTimer: HudInfo['bossTimer'];
}

export function buildHudInfo(s: GameState, a: HudInfoArgs): HudInfo {
  const boss =
    a.hudPhase === 'bossBattle'
      ? {
          round: clamp(a.qIndex - a.roads + 1, 1, BOSS_QUESTION_COUNT),
          totalRounds: BOSS_QUESTION_COUNT,
          hp: s.bossHp,
          maxHp: s.bossMaxHp,
        }
      : null;
  return {
    phase: a.hudPhase,
    roadProgress: { done: Math.min(a.roads, s.gateIndex), total: a.roads },
    crowd: a.dead ? 0 : s.crowd,
    combo: s.combo,
    wisdomLevel: s.wisdomLevel,
    question: a.question,
    boss,
    bossChoiceEnabled: a.askPhase,
    bossLine: a.hudLine,
    bossTimer: a.bossTimer,
    ...(s.endless ? { endlessWave: s.endless.wave } : {}),
    ...(s.debuff ? { debuff: s.debuff } : {}),
  };
}

/** 吹き出し（煽り）の下端 y を canvas 座標で実測する（DOM の HUD を参照） */
export function measureSafeTop(canvas: HTMLCanvasElement, h: number): number {
  const row = typeof document !== 'undefined' ? document.getElementById('taunt-row') : null;
  const r = canvas.getBoundingClientRect();
  let bottom = 0.27 * h;
  if (row && r.height > 0) {
    const rr = row.getBoundingClientRect();
    if (rr.height > 0) bottom = ((rr.bottom - r.top) / r.height) * h;
  }
  return Math.max(bottom, 0.2 * h);
}

/** HudEmitter が毎回読む、シーン側の現在値 */
export interface HudSource {
  state: GameState;
  stageDef: StageDef | null;
  playerName: string;
  roads: number;
  qIndex: number;
  hudPhase: 'running' | 'bossBattle';
  hudLine: string | null;
  /** 進行フェーズ */
  phase: string;
  /** 道中アクション区間中か（問題を出さず視界を空ける） */
  inZone: boolean;
  bossTimer: () => HudInfo['bossTimer'];
}

/** HUD へ渡す情報の生成と、前回と同じ内容の再通知抑止・煽りセリフのキャッシュ */
export class HudEmitter {
  private sig = '';
  private taunts = new Map<number, string>();

  constructor(private onHud: (info: HudInfo) => void) {}

  reset(): void {
    this.sig = '';
    this.taunts.clear();
  }

  /** 次の emit で必ず通知する */
  invalidate(): void {
    this.sig = '';
  }

  private tauntFor(src: HudSource, idx: number): string {
    const cached = this.taunts.get(idx);
    if (cached !== undefined) return cached;
    const t = pickTaunt(src.stageDef, src.state, idx, src.roads, src.playerName);
    this.taunts.set(idx, t);
    return t;
  }

  private question(src: HudSource): HudQuestion | null {
    // approach / intro（ボス接近・登場演出）中は問題も選択肢も出さない。ask に入った瞬間に出す
    if (src.inZone) return null; // アクション区間は問題を出さず視界を空ける
    const showQ = src.phase === 'run' || src.phase === 'ask' || src.phase === 'act';
    if (!showQ) return null;
    const q = src.state.questions[src.qIndex];
    if (!q) return null;
    return buildHudQuestion(src.state, q, src.qIndex, src.roads, this.tauntFor(src, src.qIndex));
  }

  emit(src: HudSource): void {
    const info = buildHudInfo(src.state, {
      hudPhase: src.hudPhase,
      dead: src.phase === 'dead',
      askPhase: src.phase === 'ask',
      qIndex: src.qIndex,
      roads: src.roads,
      question: this.question(src),
      hudLine: src.hudLine,
      bossTimer: src.hudPhase === 'bossBattle' ? src.bossTimer() : null,
    });
    const sig = JSON.stringify(info);
    if (sig === this.sig) return;
    this.sig = sig;
    this.onHud(info);
  }
}
