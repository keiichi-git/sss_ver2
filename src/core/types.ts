// 共通の型定義（core / data / render / ui すべてが参照する契約）。DOM 非依存。

/** 学年 ID（小1〜小6＝e1〜e6／中1〜中3＝j1〜j3）。旧セーブの 'elem4'→'e4'、'jr3'→'j3' */
export type CourseId = 'e1' | 'e2' | 'e3' | 'e4' | 'e5' | 'e6' | 'j1' | 'j2' | 'j3';
/** 受験対策：none＝なし／junior＝中学受験（小4〜6）／high＝高校受験（中1〜3） */
export type ExamMode = 'none' | 'junior' | 'high';
/** 偏差値帯：std＝標準（〜50）／mid＝中堅（55〜60）／top＝難関（65〜） */
export type ExamTier = 'std' | 'mid' | 'top';
/** 問題バンクのキー：学年、または受験パック */
export type BankKey = CourseId | 'exam-junior' | 'exam-high';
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
  /** 受験パックの問題のみ：偏差値帯 */
  tier?: ExamTier;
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
  /** リベンジ出題（前に間違えた問題への雪辱再戦）なら true */
  isRevenge?: boolean;
  /** 背伸び出題（1 学年上の問題）なら true。プレイ中に 🚀背伸び バッジを出す */
  isStretch?: boolean;
}

export interface SubjectDef {
  id: string; // 表示名と同一 例: '算数'
  generated: boolean; // true: 自動生成（算数・数学）
}

export interface CourseDef {
  id: CourseId;
  label: string; // 難易度の表示名 例: 'みならい'
  hint: string; // 補助ラベル 例: '小4めやす'
  subjects: SubjectDef[]; // 'ミックス' は含めない（UI 側で追加）
}

// ---- 時代（ワールド）・ステージ・ボスのデータ駆動構造（src/data/worlds/） ----
export type MedievalBossVisualKind = 'student' | 'baron' | 'duchess' | 'prince' | 'king';
/** ボス種別。将来ワールドの種別も文字列で追加できる（規約: アセット `boss-<kind>` / `boss-<kind>-atk`） */
export type BossVisualKind = MedievalBossVisualKind | (string & {});
export type BossWinType = 'flee' | 'reform';

export interface BossDef {
  id: string;
  name: string; // 例: 'エリート学生'
  secretLore: string; // 秘密の裏話（ボス図鑑。3 回撃破か S ランクで解放。全年齢向けのクスッと笑える話）
  title: string; // 肩書き 例: '王立学院の優等生'
  stageName: string; // 例: '学院通り'
  visualKind: BossVisualKind; // Canvas 描画の描き分け用
  revengeTaunts?: string[]; // リベンジ問題専用の煽り（省略時は data/revengeLines の共通セリフ）
  taunts: string[]; // 道中・出題時の短い煽り（5 個以上・1 行 16 文字前後以内）
  introLine: string; // ボス登場時のセリフ
  openingLine: string; // 開幕カットインでボスが群衆をバカにするひとこと
  rallyLine: string; // 開幕カットインで群衆が奮起して叫ぶ決め台詞
  weaknessLine: string; // ⚡弱点突きゲート接近時の狙い撃ちセリフ。{w}＝弱点の表示名
  allWeaknessLine: string; // ぜんぶ弱点のときの⚡ゲート接近セリフ
  winType: BossWinType; // プレイヤー勝利時のリアクション
  winLine: string; // プレイヤー勝利時のボスのセリフ
  loseLine: string; // プレイヤー敗北時の挑発
  ultimateName: string; // 本気必殺技名
  ultimateLine: string; // 本気モード突入時の決めセリフ。{name}＝プレイヤー名
  prideHp: Record<BossLevel, number>; // 学年区分別ボスプライド（HP）。小学生＝elem／中学生＝jr（core/grades.ts の bossLevel）
}

/** ボスバランスの区分（小1〜6＝elem／中1〜3＝jr） */
export type BossLevel = 'elem' | 'jr';

export interface StageDef {
  id: string; // 例: 'medieval-1'
  index: number; // 1 始まり
  name: string; // ステージ名 例: '学院通り'
  boss: BossDef;
}

/** 時代ごとの空気感（読み込み前のフォールバック色・道中の光の粒・土埃・斜め光） */
export interface WorldAtmosphere {
  fallbackSkyTop: string;
  fallbackSkyBottom: string;
  dustColor: string; // 足元の土埃／スピードラインの色（CSS カラー）
  moteColor: string; // 漂う光の粒
  sunbeamColor: string; // 斜め光（rgb の "r,g,b" 文字列）
}

/** 時代ごとの UI 文言・アイコン・アセット置き場（ロジック側に worldId 分岐を書かずデータだけで切り替える） */
export interface WorldUiTheme {
  startLabel: string; // 出陣ボタン文言
  dashLabel: string; // 加速ボタン文言
  dashIconSrc: string; // 加速ボタンのアイコン画像（assetDir からの相対ファイル名）
  dashBonusLabel: string; // 加速通過ボーナス表示の接頭辞
  /** 道中ギミックの表示名（時代ごとに差し替え。未指定なら既定名） */
  gimmickLabels?: Record<GimmickKind, string>;
  /** 革命フィーバー発動時の表示文言 */
  feverLabel?: string;
  assetDir: string; // public/assets/<assetDir>/
  /** BGM 楽譜テーマ ID（src/audio/themes/）。時代追加は themes に曲を足すだけ */
  bgmTheme?: string;
  atmosphere: WorldAtmosphere;
}

export interface WorldDef {
  id: string; // 例: 'medieval'
  name: string; // 例: '中世'
  subtitle: string; // 例: '王都への逆襲'
  stages: StageDef[];
  ui: WorldUiTheme;
  /** この時代の大将（最終ステージのボス）を倒すと、次の挑戦に付くステージ跨ぎデバフ */
  bossDebuff?: StageDebuffKind;
  /** 解放条件（省略＝初期解放）：指定ステージを 1 回以上クリア（学年横断） */
  unlock?: { requiresStageId: string; hint: string };
  /** エクストラ時代（EX）。「メイン時代制覇」系の判定からは除く */
  extra?: boolean;
}

/** 知識系問題バンク。 bank[courseId][subjectId] = Question[] */
export type QuestionBank = Partial<Record<BankKey, Record<string, Question[]>>>;

// ---- 道中アクションギミック（src/core/gimmicks.ts） ----
export type GimmickKind = 'guard' | 'barricade' | 'barrel' | 'villager' | 'shield' | 'treasure';
/** 横位置のレーン。-1＝左 / 0＝中央 / 1＝右（描画・当たり判定の axis と対応） */
export type GimmickLane = -1 | 0 | 1;

export interface RoadGimmick {
  id: string;
  /** どのゲートを通過した直後のアクション区間に出るか（0〜5。最終ゲート 6 の直後はボス戦なので出さない） */
  afterGateIndex: number;
  kind: GimmickKind;
  lane: GimmickLane;
  /** guard＝衛兵人数 / barricade・barrel＝ダメージ / villager＝合流人数 / shield＝盾重複時のボーナス人数 */
  power: number;
  /** barrel のみ true：奥から転がってくる演出用 */
  rolling?: boolean;
}

/** 1 ラウンドの問題配置（通常ステージ＝STANDARD_LAYOUT、エンドレス＝ENDLESS_LAYOUT。省略時は通常） */
export interface RoundLayout {
  /** 道中ゲート数（これ以降はボス知恵比べ） */
  roadGates: number;
  /** hard 難度の問題位置（0 始まり） */
  hardIndexes: readonly number[];
  /** ⚡弱点突きゲートの位置（道中の hard） */
  bonusIndexes: readonly number[];
  /** 背伸び ON のとき上の学年に置き換える位置 */
  stretchIndexes: readonly number[];
  /** 道中ギミックが出るゲート（省略時はステージ番号で決まる） */
  gimmickZones?: readonly number[];
}

/** エンドレスの道中ゲート数（ボス 3 問と合わせて 8 問） */
export const ENDLESS_ROAD_GATES = 5;

/** 1 プレイの総問題数（道中ゲート ROAD_GATE_COUNT ＋ ボス知恵比べ BOSS_QUESTION_COUNT） */
export const ROAD_GATE_COUNT = 7;
export const BOSS_QUESTION_COUNT = 3;
export const GATE_COUNT = ROAD_GATE_COUNT + BOSS_QUESTION_COUNT; // 10
/** hard 難度の問題位置（0 始まり）。3・6 は道中の⚡ボーナスゲート（4 問目・7 問目）、9 はボス戦 3 問目 */
export const HARD_GATE_INDEXES: readonly number[] = [3, 6, 9];
export const STANDARD_LAYOUT: RoundLayout = { roadGates: ROAD_GATE_COUNT, hardIndexes: HARD_GATE_INDEXES, bonusIndexes: [3, 6], stretchIndexes: [3, 6, 8, 9] };
/** エンドレス 1 ウェーブ＝道中 5 問（⚡は 3・5 問目＝index 2・4）＋ボス 3 問。ギミックは index 1・3 の直後 */
export const ENDLESS_LAYOUT: RoundLayout = {
  roadGates: ENDLESS_ROAD_GATES,
  hardIndexes: [2, 4, 7],
  bonusIndexes: [2, 4],
  stretchIndexes: [2, 4, 6, 7],
  gimmickZones: [1, 3],
};
export type WisdomLevel = 1 | 2 | 3 | 4;
/** リベンジ出題：コースごとの記録上限／1 プレイの最大数（道中 2＋ボス 1）／雪辱ボーナス人数 */
export const MAX_REVENGE_PER_COURSE = 30;
export const REVENGE_MAX_ROAD = 2;
export const REVENGE_MAX_BOSS = 1;
export const REVENGE_BONUS = 5;
export const MIX_GENRE = 'ミックス';

export type Rank = 'S' | 'A' | 'B' | 'C';
export type GamePhase = 'running' | 'bossBattle' | 'cleared' | 'gameover';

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
  /** リベンジ出題だった問題なら true（リザルトの「リベンジ成功 ×N」集計用） */
  isRevenge?: boolean;
}

export interface GameState {
  course: CourseId;
  stageId: string;
  /** 弱点（にがて）。内部 ID は従来の genre。MIX_GENRE＝ぜんぶ弱点 */
  weakness: string;
  questions: GateQuestion[]; // 長さ GATE_COUNT。[0..6] が道中、[7..9] がボス戦
  gateIndex: number; // 次に答える問題（0 始まり）。ボス戦では 7,8,9。全問終了で questions.length
  crowd: number;
  combo: number;
  maxCombo: number;
  correctCount: number; // ステージ中の累計正解数（道中＋ボス戦）
  wisdomLevel: WisdomLevel; // correctCount から算出（下がらない）
  phase: GamePhase;
  records: GateRecord[];
  bossHp: number; // ボスの現在プライド
  bossMaxHp: number;
  rank: Rank | null; // 決着後に確定
  /** まもりの盾を装備中か（次の 1 回のダメージを完全ガードして割れる） */
  shieldActive: boolean;
  /** このプレイ中の累計戦績用カウンター（旧テスト用ステートでは未設定） */
  counters?: PlayCounters;
  /** 問題配置（省略時は通常ステージ） */
  layout?: RoundLayout;
  /** エンドレス中のウェーブ情報（通常ステージは未設定） */
  endless?: EndlessWaveInfo;
  /** ステージ跨ぎデバフ（出陣時に付与中。革命フィーバーで打ち砕くと消える） */
  debuff?: StageDebuffKind;
  /** バトル中デバフ（1 ターン限定） */
  battleDebuff?: BattleDebuffKind;
  /** このターンの合体／援護（ボス戦の各ターン開始時に決まる） */
  turnAssist?: TurnAssistKind;
  /** 1 バトルで合体援軍を使い切ったか（敵側／味方側それぞれ最大 1 回） */
  assistUsed?: { enemy: boolean; ally: boolean };
  /** 相関のある相棒ボス（敵側合体の候補）と、参戦できる改心ボス（味方側援護の候補） */
  partner?: { id: string; name: string; tag: string; line: string; visualKind: BossVisualKind; assetWorld: string } | null;
  allies?: { id: string; name: string; visualKind: BossVisualKind; assetWorld: string }[];
  /** このターンに実際に駆けつけた味方助っ人（turnAssist が allyCombo／allyGuard のとき） */
  activeAlly?: { id: string; name: string; visualKind: BossVisualKind; assetWorld: string };
  /** ストックアイテムの効果フラグ */
  itemFx?: ItemFx;
  /** 拾ったお宝袋の数（完走時にアイテムへ） */
  treasures?: number;
}

export type StageDebuffKind =
  | 'pressure'
  | 'curse'
  | 'divinePunishment'
  | 'wildRoar'
  | 'darkness'
  | 'hacking'
  | 'highGravity'
  | 'chaosDream';
export type BattleDebuffKind = 'stagger';
export type TurnAssistKind = 'comboAttack' | 'substitute' | 'allyCombo' | 'allyGuard';

/** アイテム効果の状態（true / 秒数＝発動待ち・継続中） */
export interface ItemFx {
  torch?: boolean; // 次の正解の増加人数 2 倍
  magnify?: boolean; // 次の 1 問は正解が光って見える
  scroll?: boolean; // ボス戦の攻撃力 2 倍（分身）
  weakMemo?: boolean; // 次のボス問の正解は確定会心
  hourglass?: boolean; // ボス戦の制限時間 +1.5 秒
  revive?: boolean; // 敗北時に一度だけ復活（main が巻き戻す）
}

export interface EndlessWaveInfo {
  /** 1 始まりの連戦数（今戦っているウェーブ） */
  wave: number;
  /** 直近で出題した問題 ID（次ウェーブの重複回避用） */
  recentIds: string[];
}

/** 1 プレイ中に数える累計戦績用カウンター */
export interface PlayCounters {
  feverCount: number; // 革命フィーバー発動回数
  weaknessWins: number; // ⚡弱点突きゲート正解数
  criticalWins: number; // ⚡会心の論破数
}

export interface GateResult {
  state: GameState;
  isCorrect: boolean;
  delta: number; // 人数の増減（表示用ポップアップ。×2 の場合は増加分）
  multiplied: boolean; // ×2 だったか
  comboBonus: number;
  leveledUp: boolean; // この解答で知恵レベルが上がったか
  /** ⚡弱点突きゲート通過時のみ倍率（2 / 1.5）。通常ゲートは null */
  multiplier: number | null;
  /** ⚡弱点突きゲート通過時のみ演出ラベル（×2!! / ÷2... / ×1.5!! / ÷1.5...）。通常ゲートは null */
  bonusLabel: string | null;
  /** ダッシュ状態で通過したか */
  dashed: boolean;
  /** ダッシュによる人数の上乗せ（正解＝+5／⚡+10・不正解＝早とちりの追加減少は負数）。ダッシュ無しは 0 */
  dashBonus: number;
  /** まもりの盾が誤答のダメージを完全ガードしたか */
  shieldBlocked: boolean;
  /** この解答後に革命フィーバー状態か */
  feverActive: boolean;
  /** この解答で新たにフィーバーへ突入したか */
  feverStarted: boolean;
  /** フィーバーによる人数上乗せ（非該当は 0） */
  feverBonus: number;
  /** リベンジ問題に正解したか */
  revengeCleared: boolean;
  /** この解答でステージ跨ぎデバフを革命フィーバーが打ち砕いたか（＋10 人の逆転ボーナス） */
  debuffShattered?: boolean;
  /** 雪辱ボーナスで実際に増えた人数（非該当は 0。上限 CROWD_CAP で頭打ちあり） */
  revengeBonus: number;
}

export interface BossAnswerResult {
  state: GameState;
  isCorrect: boolean;
  damage: number; // 正解時にボスへ与えたダメージ（不正解は 0）
  crowdLost: number; // 吹き飛んだ人数（正解＝相打ち損耗／不正解＝ボスの反撃）
  capped: boolean; // 1 撃上限で止まった（ボス踏ん張り）
  leveledUp: boolean;
  /** 決着した場合の結果。続行なら null */
  outcome: 'win' | 'lose' | null;
  /** 回答スピード倍率（0.80〜1.20。正解で残り時間が渡されたときのみ、それ以外は 1） */
  speedMult: number;
  /** 1 撃上限を掛ける前のダメージ（round(人数 × speedMult)） */
  rawDamage: number;
  /** 制限時間切れの不正解だったか */
  timedOut: boolean;
  /** まもりの盾が反撃を完全ガードしたか（不正解・時間切れのみ） */
  shieldBlocked: boolean;
  /** 会心の論破（所要 1.5 秒以内の正解）だったか */
  critical: boolean;
  /** ボス本気必殺技ターンだったか */
  ultimate: boolean;
  /** リベンジ問題に正解したか（ボス戦のダメージ計算には影響しない） */
  revengeCleared: boolean;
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
  stageId?: string; // v1 のデータには無い
  wisdomLevel?: WisdomLevel; // v1 のデータには無い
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

export interface LastSelection {
  course: CourseId;
  genre: string;
  stageId: string;
  focusMode: boolean;
  /** リベンジ出題 ON/OFF。未設定（旧データ）は ON 扱い */
  revengeMode?: boolean;
  /** 受験対策（未設定＝'none'）。小4〜6＝junior／中1〜3＝high のみ有効 */
  examMode?: ExamMode;
  /** 偏差値帯（未設定＝'std'） */
  examTier?: ExamTier;
  /** 背伸び（1 学年上の問題を勝負どころに混ぜる。未設定＝false） */
  stretchMode?: boolean;
}

/** リベンジ記録 1 件（間違えた問題）。知識系はバンクの id から復元、計算系は snapshot から復元 */
export interface RevengeEntry {
  id: string;
  subject: string;
  topic: string;
  difficulty: Difficulty;
  /** 自動生成問題（算数・数学）のみ。知識系はバンクから最新を引くので不要 */
  snapshot?: { prompt: string; correct: string; distractors: string[] };
  /** 最後に間違えた時刻（epoch ms）。上限超過時は古いものから押し出す */
  missedAt: number;
}

/** 1 人分のセーブ枠 */
export interface SaveSlot {
  name: string;
  lastSelection: LastSelection | null;
  /** クリア済みステージ ID（コース別。同じステージでもコースごとに別管理） */
  clearedStages: Record<CourseId, string[]>;
  history: Partial<Record<CourseId, { latest: PlayResult | null; previous: PlayResult | null }>>;
  /** リベンジ記録（コース別。1 コース MAX_REVENGE_PER_COURSE 件まで） */
  revengePool: Record<CourseId, RevengeEntry[]>;
  /** 累計戦績（v6〜） */
  stats: PlayerStats;
  /** ボス撃破図鑑（キー＝BossDef.id） */
  bossDex: Record<string, BossDexEntry>;
  /** 着せ替え・称号 */
  rewards: PlayerRewards;
  /** ストックアイテム所持数（アイテム ID → 個数） */
  items: Record<string, number>;
  /** 次回持ち込みアイテム ID */
  equippedItem: string | null;
  /** ステージ跨ぎデバフ */
  activeDebuff: { kind: string; sourceBossId?: string } | null;
  /** 今日のミッション（v6 のまま任意項目。別の日付は読み出し時に初期化） */
  daily?: DailyMissionState;
}

export interface DailyMissionState {
  date: string; // 'YYYY-MM-DD'
  /** その日のタイトルオーバーレイを確認（OK 押下）済みか */
  seenBanner: boolean;
  progress: number[];
  completed: boolean[];
  allClearClaimed: boolean;
}

export interface PlayerStats {
  plays: number;
  wins: number;
  totalCorrect: number;
  totalAsked: number;
  maxCrowd: number;
  maxCombo: number;
  feverCount: number;
  weaknessWins: number;
  revengeWins: number;
  criticalWins: number;
  endlessBestStreak: number;
  /** 今日のミッション全クリ回数（旧セーブは未設定＝0 扱い） */
  dailyAllClears?: number;
  subjectStats: Record<string, { asked: number; correct: number }>;
}

export interface BossDexEntry {
  defeats: number;
  bestRank: Rank | null;
  bestRemaining: number;
  seenLore?: boolean;
}

export interface PlayerRewards {
  equippedSkin: string;
  equippedTitle: string | null;
  seenUnlocks: string[];
}

/** localStorage に保存する全体構造（5 枠セーブ） */
export interface SaveData {
  schemaVersion: 6;
  activeSlot: number;
  slots: (SaveSlot | null)[];
}
