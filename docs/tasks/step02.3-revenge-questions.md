# ステップ 2.3 実装指示書：リベンジ出題（間違えた問題への雪辱再戦）＆ 設定 ON/OFF

## 目的
間違えた問題を「学校の復習」ではなく **「前にバカにされた問題への雪辱（🔥リベンジ！）」** として次回以降のプレイに優先再登場させ、論破し返す気持ちよさと自然な定着を両立する。
また、設定画面でプレイヤー枠ごとに **リベンジ出題の ON/OFF** を切り替えられるようにする。

着手前に必ず `CLAUDE.md`、`docs/WORLD_DESIGN.md`、`docs/UI_DESIGN.md`、`docs/ROADMAP.md`、`docs/SPEC.md` を読み込み、ルールを遵守すること。

---

## 着手時の必須手順（Antigravity 連携）
1. 作業ブランチ（例：`feat/step02-3-revenge-questions`）を作成する。
2. **実装を始める前に**、`docs/tasks/README.md` と `docs/ROADMAP.md` のステップ 2.3 を `- [ ]` から **`- [-]`** に更新してコミット・`git push` し、**Draft PR（タイトル例：`[WIP] ステップ2.3：リベンジ出題＆設定ON/OFF`）** を作成する。

---

## 実装スコープ

### 1. セーブデータ拡張（`schemaVersion: 3 → 4`）（`src/core/types.ts`, `src/core/save.ts`）
既存の v1 / v2 / v3 セーブデータ（5 枠・名前・クリア状況・設定・履歴）を **一切壊さず安全に自動移行** すること。

- **リベンジ記録の型（`RevengeEntry`）**：
  - 知識系（漢字・理科・社会・英語・ネットミーム・雑学）は固定 `id` でバンクから復元できるが、**自動生成問題（算数・数学）** は毎回生成されるため `id` だけでは復元できない。
  - そのため `RevengeEntry` は以下の 2 形式（または統一構造）で保持する：
    - `id: string`（知識系はバンクの `Question.id`、計算系は `prompt` 由来の正規化キー等にして同じ計算式の重複登録を防ぐ）
    - `subject: string`
    - `topic: string`
    - `difficulty: Difficulty`
    - `snapshot?: { prompt: string; correct: string; distractors: string[] }`（自動生成問題のみ保持。知識系はバンクから最新を引くため不要）
    - `missedAt: number`（最後に間違えた時刻 epoch ms。古いものから押し出す用）
- **`SaveSlot` の拡張**：
  - `revengePool: Record<CourseId, RevengeEntry[]>`（コースごとに独立管理。1 コースあたり上限 **`MAX_REVENGE_PER_COURSE = 30`** 件。上限を超えたら古い `missedAt` から自動削除）。
  - `LastSelection` に `revengeMode?: boolean` を追加（未設定／`undefined` のときは **`true`（デフォルト ON）** として扱う）。
- **プール更新の純粋関数（`src/core/revenge.ts` または `src/core/save.ts`）**：
  - `updateRevengePool(pool: RevengeEntry[], records: GateRecord[], bankQuestions?: Question[], now?: number): RevengeEntry[]`
    - 今回のプレイ結果（`records`）をもとに：
      - **不正解だった問題**：プールに追加（既に同じ `id` があれば `missedAt` を最新へ更新）。自動生成問題（算数・数学などバンクに無い問題）は `snapshot`（`prompt`, `correct`, `distractors`［少なくとも今回の `chosen` を含め、計算系は追加の紛らわしい誤答を 1〜2 個または `chosen` を保持］）を保存する。
      - **正解だった問題**：プールに同じ `id` があれば **卒業（削除）**！（1 回正解で卒業）。
    - ※設定でリベンジ出題を OFF にしている間のプレイでも、間違えた問題の記録・正解による卒業は静かに更新しておく（次に ON にしたときすぐリベンジできるようにする）。
  - `recordPlay` 実行時にアクティブ枠の `revengePool[course]` もあわせて更新する（または専用関数 `applyRevengeRecords` を呼ぶ）。
- **マイグレーション検証**：
  - `parseSave` は `schemaVersion: 1 / 2 / 3 / 4` すべてをクラッシュせず `schemaVersion: 4` へ正規化すること（v1〜v3 は `revengePool: { elem4: [], jr3: [] }`、`revengeMode: true` で移行）。

### 2. 出題ロジックへのリベンジ統合（`src/core/questions.ts`, `src/core/types.ts`）
既存の確定出題ルール（PR #25：「選んだもの［弱点＋お遊び］から出す・未選択のみ全教科・集中モード尊重」）を **100% 厳守** しつつ、リベンジ問題を自然に混ぜる。

- **`GateQuestion` / `GateRecord` の拡張**：
  - `GateQuestion` に `isRevenge?: boolean`（リベンジ問題なら `true`）を追加。
  - `GateRecord` にも `isRevenge?: boolean` を記録し、リザルトで今回のリベンジ成功数を集計できるようにする。
- **`buildQuestionSet` の拡張**：
  - 引数にオプション `revengePool?: RevengeEntry[]` と `revengeEnabled: boolean = true` を追加（既存呼び出しと後方互換を保つ）。
  - `revengeEnabled === true` かつ `revengePool` に候補があるとき：
    - **上限**：1 プレイ（10 問）あたり **最大 3 問まで**（道中 0〜6 のうち最大 2 問、ボス戦 7〜9 のうち最大 1 問）。
    - **条件一致**：そのスロット（通常ゲート／⚡弱点突きゲート／ボス戦）に割り当てられた **教科（および可能なら難度 `normal`/`hard`）に一致するリベンジ候補** だけを優先採用する（選択していない分野や他コースの問題が混ざらないこと！）。
    - **見破り防止**：リベンジ問題でも `toGateQuestion(q, rng)` を通して **左右配置を毎回ランダム・ハズレ選択肢も再抽選** する。
    - 知識系 `RevengeEntry` でバンクから該当 `id` が見つからない場合（将来の問題差し替え等）は安全にスキップする。
    - 1 プレイ内で同じ問題 ID は重複させない。

### 3. リベンジ成功ボーナス（`src/core/game.ts`, `src/core/types.ts`）
- **道中ゲート（`answerGate`）**：
  - `q.isRevenge === true` の問題に正解したとき、通常の人数増加（＋コンボ／ダッシュ／フィーバー）に加えて **雪辱ボーナス `REVENGE_BONUS = 5` 人** を上乗せ（上限 `CROWD_CAP`）！
  - `GateResult` に `revengeCleared: boolean`（リベンジ問題に正解したか）と `revengeBonus: number` を追加。
- **ボス戦（`answerBossQuestion`）**：
  - `q.isRevenge === true` の問題に正解したときも `BossAnswerResult` に `revengeCleared: boolean` を返し、リベンジ成功ポップアップ＆リザルト集計に反映する（ボス戦のダメージ計算はそのまま）。

### 4. UI・演出（`src/ui/title.ts`, `src/ui/hud.ts`, `src/ui/result.ts`, `src/render/runnerScene.ts`, `src/render/bossBattle.ts`）
「勉強の復習」感を出さず、燃える下克上演出で統一すること！

1. **設定画面の ON/OFF トグル（`src/ui/title.ts`）**：
   - 既存の「集中モード」トグルの下（または横）に、シンプルなトグルを追加：
     - ラベル：**`🔥 リベンジ出題`**（デフォルト ON）
     - 短い 1 行補足（必要なら）：`まちがえた問題に再挑戦`（※学校・復習ワードは使わない）。
   - プレイヤー枠ごとの `lastSelection.revengeMode` として保存・復元する。
2. **プレイ中のリベンジ演出（`src/ui/hud.ts`, `src/render/runnerScene.ts`, `src/render/bossBattle.ts`）**：
   - `q.isRevenge === true` の問題が表示されるとき：
     - 吹き出し上段に小さな赤オレンジのバッジ **`🔥リベンジ`** を表示。
     - ボスの煽りセリフをリベンジ専用セリフに切り替え（例：`「この前まちがえたやつだぞ、{name}！」` / `「また同じワナにかかるのか？」` / `「さっきのリベンジ、できるかな？」` 等、`{name}` 置換対応）。
   - リベンジに正解したとき：
     - 道中・ボス戦ともに **`🔥リベンジ成功！`**（道中は `+5` の雪辱ボーナス込み）の気持ちいいポップアップを表示！
     - ※Phase 2.5（サウンド）で専用 SE を繋ぎやすいフック位置にしておくこと。
3. **リザルト画面（`src/ui/result.ts`）**：
   - 今回のプレイで 1 問以上リベンジに成功した場合、戦績バッジ付近に **`🔥 リベンジ成功 ×N`** をさりげなく表示する（0 回のときは表示しない＝引き算デザイン）。

---

## 完了条件・検品手順
1. 純粋ロジックの Vitest 単体テストを追加し、`npm run typecheck` / `npm run test` / `npm run build` がすべて成功すること：
   - `parseSave` の v1 / v2 / v3 → v4 マイグレーション（既存データ維持）
   - `updateRevengePool`（知識系・計算系スナップショットの追加、1 回正解で卒業、上限 30 件の古い順押し出し）
   - `buildQuestionSet`（リベンジ ON で最大 3 問［道中 2＋ボス 1］、OFF で 0 問、選択分野・集中モード厳守、左右ランダム）
   - `answerGate` / `answerBossQuestion` の `revengeCleared` / `revengeBonus(+5)`
2. ゲームデザイナー担当が PC（横長）とスマホ（縦長 390×844 目安）で、以下をスクリーンショット検品すること：
   - 設定モーダルに `🔥 リベンジ出題` トグルがすっきり収まり、スクロールや窮屈さがないこと
   - プレイ中の吹き出しの `🔥リベンジ` バッジと煽りセリフが 1〜2 行に美しく収まり、問題文が 2 秒で読めること
   - リザルト画面の `🔥 リベンジ成功 ×N` 表示がスッキリ馴染んでいること
3. 実装に合わせて `docs/SPEC.md` を最新化し、`docs/tasks/README.md` と `docs/ROADMAP.md` のステップ 2.3 を `- [x]` に更新すること。
4. PR を Ready にして `main` へマージし、GitHub Actions（`Deploy to GitHub Pages`）のビルド・デプロイ成功を確認してオーナーへ日本語で報告すること。
