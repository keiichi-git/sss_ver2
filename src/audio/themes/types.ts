// BGM テーマ（時代ワールドごとの曲セット）の型。新テーマは themes/ に足して index.ts に登録するだけ。
export type Note = number | null;

export interface Score {
  bpm: number;
  lead: Note[]; // 64 ステップ（8 分音符 × 8 小節）
  bass: Note[]; // 64 ステップ
  chords: number[][]; // 8 小節ぶん
  timp: Note[]; // 8 小節ぶん
}

export type JingleRank = 'S' | 'A' | 'B' | 'C';

export interface BgmTheme {
  id: string;
  title: Score;
  road: Score & { feverBpm: number; feverShift: number };
  boss: Score & { ultimateBpm: number };
  /** t0＝再生開始時刻（AudioContext 秒） */
  winJingle(t0: number, rank: JingleRank): void;
  loseJingle(t0: number): void;
}
