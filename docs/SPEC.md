# SPEC — モブラッシュ！ 〜知恵の大逆襲〜 仕様書

> ⚠ §1〜§7 は ステップ 1（旧「まなしゅー」）時点の記述です。タイトル・人数増減・ボス戦・保存形式・ステージ構成は **§8（ステップ 1.5）が最新で優先**します。

このドキュメントは現在の実装仕様の正（Single Source of Truth）です。
新機能や仕様変更を実装した際は、Claude Code 側で必ず本ファイルを最新化してください。

---

## 1. ゲーム概要
- **タイトル**：まなしゅー（学ぶ群衆）
- **基本方針**：「勉強のためのゲーム」ではなく「遊びの手段として問題がある」群衆ランナー（学校・試験・教材っぽい演出や文言を避け、ゲームとしての楽しさを最優先にする）
- **ジャンル**：2 択チャレンジ × 群衆ランナーゲーム（*Count Masters: Stickman Games* 参考）
- **動作環境**：PC ブラウザ / スマートフォンブラウザ（GitHub Pages 配信）
- **技術スタック**：TypeScript + Vite + Vitest + HTML5 Canvas 2D（奥行きパース付き 2D 描画）

---

## 2. コアルール・ゲームフロー

### 2.1 画面遷移
1. **タイトル画面**：コース選択（`小学4年` / `中学総まとめ`）とジャンル選択（`ミックス` or 各教科）を選び、「スタート」で即プレイ開始。
2. **プレイ画面（ランナー）**：全 10 問の 2 択ゲートをくぐりながら群衆を増やし、ゴール前の「巨大ボス（レッドボス）」と突撃バトルを行う。
3. **リザルト画面**：勝敗・ランク・残存人数・最大コンボ・**前回からの分野別変化点**・**おしかった問題メモ** を表示。「もう1回」「コース選択へ」ですぐリトライ可能。

### 2.2 群衆とゲートのルール
- **初期人数**：`10` 人からスタート。
- **ステージ構成**：全 `10` ゲート（通常問題 `8` 問 ＋ ⚡高レベル乱入問題 `2` 問）。
  - 高レベル乱入問題は、ステージ中盤（5 問目）と終盤（9 問目）に出現し、事前の予告バナー＆ゴールド演出でワクワク感を演出する。
- **増減ルール**：
  - **通常ゲート正解**：`+5` 人 ＋ コンボボーナス（連続正解数に応じて `+1`〜`+5` 人追加、上限 `+5`）
  - **通常ゲート不正解**：`-4` 人（コンボリセット）
  - **⚡高レベル乱入ゲート正解**：現在の人数を **`×2`**（上限キャップあり、例：最大 `300` 人。描画上の表示キャラ数は負荷対策で上限を設けつつ、人数バッジに正確な数を表示）＋ コンボ継続
  - **⚡高レベル乱入ゲート不正解**：`-5` 人（コンボリセット）
- **途中ゲームオーバー**：ゲート通過後に人数が `0` 以下になった場合、その場でゲームオーバー（リザルト画面へ遷移）。
- **ゲートの見た目ルール（重要）**：
  - 通過前は左右ゲートの色で正誤が判別できないよう中立色（左＝スカイブルー系、右＝オレンジ系など）にする。
  - ⚡高レベル乱入ゲートは、左右ともゴールド枠＋「⚡チャレンジ ×2！」ラベルで通常ゲートと区別する（やはり左右の見た目で答えは判別不可）。
  - 通過した瞬間に、正解なら緑フラッシュ＋ポップアップ（`+5!` / `×2!!`）、不正解なら赤フラッシュ＋弾け飛び演出（`-4`）を行う。

### 2.3 ゴール：巨大ボス（レッドボス）突撃バトル
- 10 問目を通過すると、ゴール手前に待ち構える **巨大ボス（レッドボス）**（HP 目安：`elem4` コース `35`、`jr3` コース `40`）へ味方群衆が自動で突撃する。
- 味方群衆とボスの HP が高速に 1 対 1 で相殺されるアニメーションを行い：
  - **残存人数 > 0**：ボス撃破＝**ステージクリア！**
    - ランク判定（目安）：残存人数 `50` 以上＝`S`、`25` 以上＝`A`、`1` 以上＝`B`
  - **残存人数 <= 0**：惜しくも敗北（ランク `C`）

---

## 3. コース・教科・出題仕様（見破り防止）

### 3.1 コースと教科
- **小学 4 年コース（`elem4`）**：小 1〜小 4 の既習範囲のみ（未習問題を出さない）
  - ジャンル：`ミックス` / `算数` / `漢字` / `理科` / `社会`
- **中学総まとめコース（`jr3`）**：中 1〜中 3 の全範囲を網羅
  - ジャンル：`ミックス` / `数学` / `英語` / `理科` / `社会` / `漢字`

### 3.2 ハイブリッド出題＆見破り防止ルール
1. **計算系（算数・数学）＝ プログラム自動生成**
   - 通常問題・高レベル問題（応用計算・暗算チャレンジ等）を毎回ランダム生成する。
   - ハズレ選択肢は、符号ミス・繰り上がりミス・1〜2 の誤差・桁違いなど **よくある計算ミス** を生成し、正解と重複しないことを保証する。
2. **知識系（英語・漢字・理科・物理・化学・社会）＝ 静的データ集 ＋ 3 つの見破り防止**
   - 各問題は `prompt`（1 行短文、目安 20 文字以内）、`correct`（超短文）、`distractors`（**2〜4 個の紛らわしい誤答候補配列**）、`difficulty`（`normal` | `hard`）、`subject`、`topic`（細分野ラベル：例 `英単語` `計算` `化学式` `歴史` 等）を持つ。
   - **左右シャッフル**：出題ごとに正解を左ゲート／右ゲートのどちらに置くかランダム決定。
   - **ダミー毎回抽選**：`distractors` から毎回ランダムに 1 つ選んで 2 択を構成。
   - **セッション内重複防止**：1 プレイ（10 問）内で同じ問題 ID は重複出題しない。

---

## 4. 学習履歴と「前回からの変化点」仕様

- プレイ完了時（クリア・ゲームオーバー問わず）、ブラウザの `localStorage` にプレイ結果を保存する（`schemaVersion: 1`）。
- 保存単位：コース ID ごとに最新プレイ履歴を保持（直近履歴と前回履歴を比較可能にする）。
- **前回からの変化点算出（純粋ロジック `src/core/`）**：
  - 今回プレイで出題された各分野（`subject` または `topic`）の正答率と、同コースの前回プレイにおける同分野の正答率を比較する。
  - 変化を「良くなった（`↗ +XX%`）」「下がった（`↘ -XX%`）」「キープ（`→ ±0%`）」「初挑戦（`NEW`）」としてリザルトに表示する。
  - 全体正答率・残存群衆数の前回比もあわせて表示する。

---

## 5. 操作仕様
- **スマートフォン／タブレット（タッチ）**：
  - 画面上のどこでも左右にドラッグ（スワイプ）すると、群衆が指の動きに合わせて滑らかに左右レーンへ移動する（*Count Masters* 風のダイレクト追従操作）。
  - 画面の左半分／右半分タップでも素早く寄せられる補助対応があると尚良い。
- **PC（マウス／キーボード）**：
  - マウスドラッグ（またはポインタ左右移動）、および `←` / `→` キー・`A` / `D` キーで左右移動。
  - タイトル・リザルト画面のボタンはクリック／タップ／`Enter` または `Space` で決定可能。

---

## 6. アーキテクチャ・ディレクトリ構成
- `src/core/`：純粋 TypeScript のゲームロジック（DOM / Canvas / localStorage 非依存・Vitest 単体テスト対象）
  - 状態遷移・群衆増減・コンボ・ボス戦計算・出題エンジン・計算問題ジェネレーター・前回比較ロジック
- `src/data/`：コース定義・教科定義・知識系問題データ（コース別・教科別に分割）
- `src/input/`：タッチ・マウス・キーボード入力の抽象化
- `src/render/`：Canvas 2D 奥行きパース描画・棒人間群衆・ゲート・ボス・エフェクト描画
- `src/storage/`：`localStorage` の読み書きラッパー（破損データへのフォールバック付き）
- `src/ui/`：タイトル画面・プレイ中 HUD（問題バー等）・リザルト画面（前回比較・振り返り）
- `src/main.ts`：エントリポイント（ゲームループ・`dt` クランプ・各モジュール接続）

---

## 7. 実装メモ（ステップ 1 時点）
- 公開 API・契約: `src/core/types.ts` が型の正。主要関数は `src/core/{rng,generator,questions,game,history,save}.ts`。
- 人数増減: 通常正解 `+5+min(combo,5)`（最初の正解は combo=1 で `+6`）、通常不正解 `-4`、⚡正解 `×2`（上限 300）、⚡不正解 `-5`。ボス戦は `残存 = 人数 - bossHp`。
- 出題: ミックスは教科を均等に割り当て。バンク不足時は同教科別難度 → 他教科 → 自動生成の順にフォールバック。
- 自動生成の因数分解・二次方程式の解は昇順の正規形で出題（順序違いが実質正解になるのを防止）。
- 保存: キー `manashoo.save`（`schemaVersion: 1`、コース別に latest / previous を保持）。壊れたデータは空データへフォールバック。
- 描画: `RunnerScene`（`src/render/runnerScene.ts`）がゲート接近・通過判定・演出・ボス戦を管理。ゲート間隔は約 5 秒、1 プレイ約 60〜70 秒。棒人間の描画上限は 80 体。

---

## 8. ステップ 1.5 仕様：『モブラッシュ！ 〜知恵の大逆襲〜』（実装契約）

※本節は ステップ 1.5 の正。§1〜§7 のうち、タイトル・人数増減・ボス戦・保存形式は本節が優先する。

### 8.1 構成
- 1 プレイ＝ **道中ゲート 7 問（`ROAD_GATE_COUNT`）＋ ボス知恵比べ 3 問（`BOSS_QUESTION_COUNT`）＝ 全 10 問**。`questions[0..6]` が道中、`[7..9]` がボス戦。
- hard 難度の位置（`HARD_GATE_INDEXES`）＝ index `3`・`6`（道中 4 問目・7 問目＝⚡ボーナスゲート）と `9`（ボス戦 3 問目。ボス戦では ×2 は無く通常問題と同じ扱い）。
- 時代／ステージ／ボスは `src/data/worlds/`（`WorldDef`/`StageDef`/`BossDef`、型は `core/types.ts`）。World 1 `medieval` は 5 ステージ（`medieval-1`〜`medieval-5`、`docs/WORLD_DESIGN.md` §3 準拠）。`src/data/worlds/index.ts` に `WORLDS`, `DEFAULT_WORLD`, `getStage(id)`, `nextStage(id)`（最終なら null）, `ALL_STAGES` を置く。
- 難易度＝コース：`elem4`＝`みならい`（hint `小4めやす`）、`jr3`＝`たつじん`（hint `中学めやす`）。ジャンルの内部 ID は従来どおり教科名（保存互換）、`ミックス`＝表示 `ぜんぶ`。表示ラベルは `src/data/genres.ts`（`GENRE_LABELS: Record<CourseId, Record<string,{label:string;hint?:string}>>`、例：算数/数学＝`かず`、漢字＝`ことば`、理科＝`ふしぎ`、社会＝`せかい`、英語＝`えいご`）。

### 8.2 群衆（`src/core/game.ts`）
- 初期 `10`、上限 `CROWD_CAP = 500`。
- 通常ゲート正解：`+15 + min(combo,5)*2`（combo は今回の正解を含む連続数。最大 +25）。不正解：`-8`、combo=0。
- ⚡ボーナスゲート（道中の hard）正解：人数 `×2`（上限 500）。不正解：`-10`、combo=0。
- 人数 `<= 0` で `phase='gameover'`・rank `C`・crowd `0`。
- 道中 7 問を終えて生存していれば `phase='bossBattle'`。
- 知恵レベル：`wisdomLevelFor(correctCount)`＝ 0〜1 問 Lv1 ／ 2〜3 問 Lv2 ／ 4〜5 問 Lv3 ／ 6 問以上 Lv4。不正解で下がらない（`correctCount` は道中＋ボス戦の累計）。攻撃倍率 `wisdomMultiplier(level)`＝ 1.0 / 1.15 / 1.3 / 1.5。
- 報酬ラベル `gateRewardLabel(q: GateQuestion, roadIndex?)`：通常 `+15〜`、⚡ `⚡×2！`（左右共通。正誤情報を含めない）。`isBonusGate(state or index, question)` 相当のヘルパーも `game.ts` に置く（`index < ROAD_GATE_COUNT && difficulty==='hard'`）。

### 8.3 ボス知恵比べ（`answerBossQuestion(state, side): BossAnswerResult`）
- `phase==='bossBattle'` のときのみ作用。`questions[gateIndex]`（7,8,9）を解決し `gateIndex+1`。
- 正解：combo+1・correctCount+1・知恵レベル更新後、`damage = Math.round(crowd * wisdomMultiplier(新レベル))`（`crowd` は人数そのまま。人数は減らない）。`bossHp = max(0, bossHp-damage)`。`bossHp<=0` で即 `phase='cleared'`・`outcome='win'`・rank＝`calcRank(crowd)`。
- 不正解：`crowdLost = Math.max(5, Math.floor(crowd*0.25))`（crowd を超えない）、combo=0。`crowd<=0` で `gameover`（rank C）・`outcome='lose'`。
- 3 問終えて `bossHp>0` なら `gameover`・`outcome='lose'`（crowd は生存人数のまま、rank `C`）。
- `calcRank(remaining)`：`>=150` S、`>=70` A、`>=1` B、それ以外 C。（道中全問正解で人数は 300 台、5/7 正解で 100〜150 前後。）
- `createGame(course, questions, stage: StageDef)`：`bossHp = bossMaxHp = stage.boss.prideHp[course]`、`stageId = stage.id`、`wisdomLevel=1`、`correctCount=0`。`resolveBoss` は廃止。
- バランス目標（シミュレーションテストで保証）：Stage 1〜5 の `prideHp` は単調増加（目安 120→280、course 別に調整可）。道中 5/7 正解（hard ゲートは正解させる）で、ボス戦の最初の 2 問を正解すれば撃破できる。道中で 2 ミス＋ボス 3 問全問正解でも逆転できる Stage がある。道中で人数が増えない（4/7 未満など）かつボス全問不正解なら必ず敗北。ステージが上がるほど難しくなること。

### 8.4 保存（`schemaVersion: 2`）
- `SaveData = { schemaVersion: 2, lastSelection: {course, genre, stageId}|null, clearedStages: Record<CourseId,string[]>, history }`。キー `manashoo.save` は継続（互換）。
- `parseSave` は v1（`schemaVersion:1`、lastSelection に stageId なし、PlayResult に stageId/wisdomLevel なし）を **クラッシュせず v2 へ移行**（lastSelection.stageId＝`medieval-1`、clearedStages＝空、history 引き継ぎ）。壊れたデータは `emptySave()`。
- `markStageCleared(save, course, stageId)`（重複なし）、`isStageCleared`, `nextUnclearedStage(save, course)`（全クリアなら最終ステージ）を `core/save.ts` に置く。`setLastSelection(save, course, genre, stageId)`。
- `summarizeGame(state, genre, now)` は `stageId`・`wisdomLevel` を PlayResult に入れる。`cleared` は `phase==='cleared'`。

### 8.5 描画・UI の契約
- `src/render/hudInfo.ts` の `HudInfo` / `RunnerCallbacks` が RunnerScene と HUD の共有契約。
- `RunnerScene.start(state: GameState, stage: StageDef)`、`answerBoss(side: Side)`（HUD の 2 択ボタンから呼ぶ）、キーボード（←/→・A/D）はボス戦中も RunnerScene が input 経由で受ける。
- `src/render/titleScene.ts` の `TitleBackdrop`（`constructor(canvas)`, `resize()`, `update(dt)`, `render()`）がタイトル背景デモ。
- `src/render/bossIcon.ts` の `bossIconDataUrl(kind: BossVisualKind, size: number): string`（DOM 用ミニ顔アイコン、キャッシュ付き）。
