// 共通の型定義（core / data / render / ui すべてが参照する契約）。DOM 非依存。

export type CourseId = 'elem4' | 'jr3';
export type Difficulty = 'normal' | 'hard';
export type Side = 'left' | 'right';
/** 乱数関数。0 以上 1 未満を返す（テスト時は種付きの決定的な関数を渡せる） */
export type Rng = () => number;

/** 静的データ（知識系）／自動生成（計算系）が返す、シャッフル前の問題 */
export interface Question {
  id: string;
  subject: string; // 例: '漢字' '英語'
  topic: string; // 細分野ラベル 例: '英単語' '化学式'
  prompt: string; // 1 行短文（20 文字前後以内）
  correct: string;
  distractors: string[]; // 2〜4 個。計算系は生成時に 1 個以上
  difficulty: Difficulty;
}

/** 出題用に左右へ配置済みの 1 ゲート分の問題 */
export interface GateQuestion {
  id: string;
  subject: string;
  topic: string;
  prompt: string;
  difficulty: Difficulty;
  left: string;
  right: string;
  correctSide: Side;
  correct: string;
}

export interface SubjectDef {
  id: string; // 表示名と同一 例: '算数'
  generated: boolean; // true: 自動生成（算数・数学）
}

export interface CourseDef {
  id: CourseId;
  label: string; // 例: '小学4年'
  subjects: SubjectDef[]; // 'ミックス' は含めない（UI 側で追加）
  bossHp: number;
}

/** 知識系問題バンク。 bank[courseId][subjectId] = Question[] */
export type QuestionBank = Record<CourseId, Record<string, Question[]>>;

export const GATE_COUNT = 10;
/** 高レベル乱入ゲートのインデックス（0 始まり: 5 問目・9 問目） */
export const HARD_GATE_INDEXES: readonly number[] = [4, 8];
export const MIX_GENRE = 'ミックス';

export type Rank = 'S' | 'A' | 'B' | 'C';
export type GamePhase = 'running' | 'boss' | 'cleared' | 'gameover';

/** 1 ゲート通過の記録（リザルト・履歴集計用） */
export interface GateRecord {
  questionId: string;
  subject: string;
  topic: string;
  prompt: string;
  correct: string; // 正解テキスト
  chosen: string; // 選んだテキスト
  isCorrect: boolean;
  difficulty: Difficulty;
}

export interface GameState {
  course: CourseId;
  questions: GateQuestion[];
  gateIndex: number; // 次に通過するゲート（0 始まり）。全通過後は questions.length
  crowd: number;
  combo: number;
  maxCombo: number;
  phase: GamePhase;
  records: GateRecord[];
  bossHp: number;
  rank: Rank | null; // boss 決着後に確定
}

export interface GateResult {
  state: GameState;
  isCorrect: boolean;
  delta: number; // 人数の増減（表示用ポップアップ。×2 の場合は増加分）
  multiplied: boolean; // ×2 だったか
  comboBonus: number;
}

/** 分野別の集計 */
export interface SubjectStat {
  subject: string;
  asked: number;
  correct: number;
}

/** 1 プレイ分の保存用サマリー（localStorage に保存される） */
export interface PlayResult {
  course: CourseId;
  genre: string;
  playedAt: number; // epoch ms
  cleared: boolean;
  rank: Rank;
  remaining: number;
  maxCombo: number;
  asked: number;
  correct: number;
  accuracy: number; // 0〜1
  subjects: SubjectStat[];
}

export type ChangeKind = 'improved' | 'declined' | 'same' | 'new';

export interface SubjectChange {
  subject: string;
  kind: ChangeKind;
  current: number; // 今回正答率 0〜1
  previous: number | null;
  diffPercent: number | null; // 百分率ポイント差（整数）。new は null
}

export interface ComparisonResult {
  hasPrevious: boolean;
  subjects: SubjectChange[];
  accuracyDiffPercent: number | null;
  remainingDiff: number | null;
}

/** localStorage に保存する全体構造 */
export interface SaveData {
  schemaVersion: 1;
  lastSelection: { course: CourseId; genre: string } | null;
  history: Partial<Record<CourseId, { latest: PlayResult | null; previous: PlayResult | null }>>;
}
