// RunnerScene（描画側）と HUD（DOM 側）の契約。ここだけが両者の共有点。
import type { Side, WisdomLevel } from '../core/types';

export interface HudQuestion {
  isRevenge: boolean; // 🔥リベンジ問題（過去に間違えた問題の再出題）か
  isStretch: boolean; // 🚀背伸び問題（1 学年上の問題）か
  taunt: string; // ボスの煽り（短い 1 行）
  prompt: string; // 問題本体
  bonus: boolean; // ⚡弱点突きゲート（道中の hard）か
  ribbon: string; // ⚡ゲートの吹き出しリボン 例: '⚡弱点突き ×2 / ÷2！'（通常は空）
  rewardLabel: string; // 例: '+15〜' / '⚡弱点 ×2 / ÷2！'（左右共通）
  left: string;
  right: string;
  /** 🔍虫眼鏡使用中：正解側（ボス戦の 2 択ボタンを光らせる） */
  magnify?: Side;
}

export interface HudInfo {
  phase: 'running' | 'bossBattle';
  /** 道中の進行: 通過済みゲート数 / 7（ボス戦中は 7 / 7） */
  roadProgress: { done: number; total: number };
  crowd: number;
  combo: number;
  wisdomLevel: WisdomLevel;
  /** 現在の問題（演出中などで無ければ null） */
  question: HudQuestion | null;
  /** ボス戦中のみ */
  boss: { round: number; totalRounds: number; hp: number; maxHp: number } | null;
  /** ボス戦で 2 択ボタンを押せる状態か（演出中は false） */
  bossChoiceEnabled: boolean;
  /** ボス戦中の大きなセリフ（登場煽り・決着セリフ）。通常は null */
  bossLine: string | null;
  /** ボス戦 ask 中の残り時間（0.1 秒刻み）。それ以外は null / 省略 */
  /** エンドレス中の連戦数（通常ステージは省略） */
  endlessWave?: number;
  /** 付与中のステージ跨ぎデバフ ID（無ければ省略） */
  debuff?: string;
  bossTimer?: { remaining: number; limit: number; ultimate?: boolean } | null;
}

export interface RunnerCallbacks {
  onHud: (info: HudInfo) => void;
  /** 決着演出まで終えたら呼ぶ。outcome: 'win'|'lose'（道中での全滅は 'lose'） */
  onFinish: (state: import('../core/types').GameState, outcome: 'win' | 'lose') => void;
}

export type { Side };
