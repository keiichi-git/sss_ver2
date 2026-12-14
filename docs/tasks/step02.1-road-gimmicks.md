# ステップ 2.1 実装指示書：Phase 2 開幕 — 道中アクションギミック（衛兵隊・障害物・はぐれ村人＆まもりの盾）

## 目的
道中の「2 択ゲート→2 択ゲート」の単調さを打ち破り、**『考える（ゲート） → 避ける／押し潰す／拾う（アクション）』の爽快な緩急リズム** を導入する。
また、将来の時代切り替え（Phase 3：古代・神話・現代・宇宙）および次ステップ 2.2（革命フィーバーでの無敵粉砕）へ滑らかに繋がるデータ駆動設計にする。

着手前に必ず `CLAUDE.md`、`docs/WORLD_DESIGN.md`（とくに §9）、`docs/UI_DESIGN.md`、`docs/ROADMAP.md`、`docs/SPEC.md` を読み込み、ルールを遵守すること。

---

## 着手時の必須手順（Antigravity 連携）
1. 作業ブランチ（例：`feat/step02-1-road-gimmicks`）を作成する。
2. **実装を始める前に**、`docs/tasks/README.md` と `docs/ROADMAP.md` のステップ 2.1 を `- [ ]` から **`- [-]`** に更新してコミット・`git push` し、**Draft PR（タイトル例：`[WIP] ステップ2.1：道中アクションギミック`）** を作成する。

---

## レベルデザインの絶対ルール（最優先）
1. **問題を読んでいる最中は絶対にギミックを出さない**：
   - ギミックが出現するのは、**ゲートを突破した直後の「アクション区間（約 1.6 秒）」のみ**。
   - アクション区間中は、次の問題吹き出し・選択肢文字を出さず（画面上部をスッキリ開け、必要なら短い 1 行バナー「突破せよ！」程度）、障害物や衛兵が迫る視界をしっかり確保する。
   - アクション区間を抜けたタイミングで、次の問題吹き出し＆ゲートが表示される黄金リズムにする。
2. **必ず避けられるレーンを確保する（理不尽禁止）**：
   - 同時出現（2 レーン配置など）する場合でも、**全レーンをダメージ障害物で塞がない** こと（例：「左＝衛兵、右＝はぐれ村人」「左＝木柵、右＝まもりの盾」「中央＝転がる大樽（左右に逃げ道あり）」）。
3. **損をしない選択**：
   - すでに「まもりの盾」を持っている状態でさらに盾を拾った場合は、無駄にせず **`+5` 人の仲間ボーナス** に変換してポップアップ表示する。

---

## 実装スコープ

### 1. 純粋ロジック層（`src/core/gimmicks.ts`, `src/core/game.ts`, `src/core/types.ts`）
DOM / Canvas 非依存の純粋 TypeScript で実装し、Vitest 単体テストを書くこと。

#### 型定義（`src/core/types.ts`）
- `GimmickKind = 'guard' | 'barricade' | 'barrel' | 'villager' | 'shield'`
- `GimmickLane = -1 | 0 | 1`（`-1`: 左、`0`: 中央、`1`: 右 ※描画・当たり判定の横位置 `axis` と対応：`left ≈ -0.58`, `center = 0`, `right ≈ +0.58` 目安）
- `RoadGimmick`：
  - `id: string`
  - `afterGateIndex: number`（どのゲート通過直後のアクション区間に出るか。0〜5 の範囲。最終ゲート index 6 の直後はすぐボス戦なので出さない）
  - `kind: GimmickKind`
  - `lane: GimmickLane`
  - `power: number`（`guard`＝衛兵人数 `6〜14`、`barricade`＝ダメージ `5〜7`、`barrel`＝ダメージ `6〜8`、`villager`＝合流人数 `6〜10`、`shield`＝重複時ボーナス `5`）
  - `rolling?: boolean`（`barrel` のみ true：奥から手前へ勢いよく転がってくる演出・速度係数用）
- `GameState` に以下を追加：
  - `shieldActive: boolean`（初期値 `false`。「まもりの盾」を装備中か）

#### 出現テーブル生成（`buildRoadGimmicks(stageIndex: number, rng: Rng): RoadGimmick[]`）
- 出現タイミング（7 ゲートのうち 3〜4 箇所に配置し、ステージ 1→5 で手応えを緩やかに上げる）：
  - Stage 1〜2：3 区間（例：`afterGateIndex = 1, 3, 5`）
  - Stage 3〜5：4 区間（例：`afterGateIndex = 1, 2, 4, 5`）
- 配置パターン（区間ごとに 1〜2 個、必ず安全な逃げ道またはご褒美レーンを残す）：
  - パターン例：
    1. **衛兵 vs 村人**：左（or 右）に `guard`、反対側に `villager`
    2. **木柵 vs 盾**：左（or 右）に `barricade`、反対側に `shield`（1 プレイ中に盾は 1〜2 回程度まで）
    3. **中央の大樽**：中央に `barrel`（左右どちらかに避けられる）
    4. **衛兵の単独突破**：片側に `guard`（避けても、突撃で押し潰しても OK）
- 数値スケーリング（ステージ `1..5`）：
  - `guard` 人数：`6 + (stageIndex - 1) * 2`（6 / 8 / 10 / 12 / 14）
  - `barricade` 損耗：`5 + Math.floor((stageIndex - 1) / 2)`（5 / 5 / 6 / 6 / 7）
  - `barrel` 損耗：`6 + Math.floor((stageIndex - 1) / 2)`（6 / 6 / 7 / 7 / 8）
  - `villager` 合流：`6 + Math.min(4, stageIndex)`（7〜10 人）

#### 衝突解決（`resolveGimmickHit(state: GameState, gimmick: RoadGimmick, opts?: { dashed?: boolean; feverActive?: boolean }): GimmickHitResult`）
※将来のステップ 2.2 を見据え、`feverActive?: boolean`（true なら衛兵・木柵・大樽を無傷で粉砕する）も今からオプションで受け取れるようにしておくこと。
- **`villager`（はぐれ村人）**：
  - `crowd = Math.min(CROWD_CAP, crowd + gimmick.power)`、`delta = +増えた人数`
- **`shield`（まもりの盾）**：
  - `!state.shieldActive` なら `shieldActive = true`（`shieldGained: true`, `delta: 0`）。
  - すでに `state.shieldActive` なら `crowd = Math.min(CROWD_CAP, crowd + gimmick.power)`（`delta = +増えた人数`）。
- **`guard`（王宮衛兵隊）**：
  - `feverActive` なら無傷で吹き飛ばし（`delta: 0`, `smashed: true`）。
  - `state.shieldActive` なら盾が割れてノーダメージ突破（`shieldActive = false`, `shieldBlocked: true`, `delta: 0`, `smashed: true`）。
  - 盾なし：
    - `crowd >= gimmick.power`（押し勝ち）：通常は `loss = Math.ceil(gimmick.power * 0.5)`、**突撃中（`dashed: true`）なら `loss = Math.ceil(gimmick.power * 0.25)`（損耗半減！）**。最低 1 人生存（`crowd = Math.max(1, crowd - loss)`）、`smashed: true`。
    - `crowd < gimmick.power`（押し負け）：`loss = gimmick.power`、`crowd = Math.max(0, crowd - loss)`。0 以下で `phase = 'gameover'`, `rank = 'C'`。
- **`barricade`（トゲ付き木柵） / `barrel`（転がる大樽）**：
  - `feverActive` なら無傷で粉砕（`delta: 0`, `smashed: true`）。
  - `state.shieldActive` なら盾が割れてノーダメージ（`shieldActive = false`, `shieldBlocked: true`, `delta: 0`）。
  - 盾なし：`loss = gimmick.power`、`crowd = Math.max(0, crowd - loss)`。0 以下で `phase = 'gameover'`, `rank = 'C'`。

#### 「まもりの盾」のゲート誤答・ボス反撃ガード（`src/core/game.ts`）
- 盾を持っている（`state.shieldActive === true`）状態でダメージを受ける以下のケースでも、**盾が割れて 1 回だけノーダメージ** にする（分かりやすく「次の 1 回のダメージを完全ガード」で統一）：
  - **道中ゲート誤答**（通常・⚡どちらも）：`shieldActive = false`、人数減少なし（`delta = 0`、`shieldBlocked: true`、コンボは 0 になる）。
  - **ボス戦の誤答／時間切れ反撃**：`shieldActive = false`、`crowdLost = 0`（`shieldBlocked: true`）。※ボス戦の正解時の「相打ち損耗」では盾は消費しない（プレイヤーが気持ちよく攻めているのに盾が割れるとガッカリするため！）。

### 2. 時代切り替えテーマ構造 ＆ 専用素材ローダー（`src/data/worlds/medieval.ts`, `src/render/assets.ts`）
- `WorldUiTheme` に `gimmickLabels?: Record<GimmickKind, string>` を追加し、中世（`MEDIEVAL`）に以下を定義：
  - `guard: '王宮衛兵'`, `barricade: '木柵'`, `barrel: '大樽'`, `villager: 'はぐれ村人'`, `shield: 'まもりの盾'`
- `public/assets/medieval/` に配置済みの専用透過 WebP 素材（2 点）および後日追加予定の 2 点を `src/render/assets.ts` で読み込む：
  - `gimmick-guard.webp`（**配置済み**・320×320 RGBA・足元揃え）
  - `gimmick-barricade.webp`（**配置済み**・384×384 RGBA・足元揃え）
  - `gimmick-barrel.webp`（後日追加予定。未配置時は `null` → Canvas で木目＆鉄タガの樽を綺麗に描画）
  - `gimmick-shield.webp`（後日追加予定。未配置時は `null` → Canvas で青く光る金縁の騎士盾を綺麗に描画）
  - `villager` は既存の `getMobImage(1)`（`mob-lv1.webp`）をそのまま利用！
- `getGimmickImage(kind, world)` を用意し、`preloadAssets` に組み込む（未配置の 2 ファイルが 404 でも既存の `onerror -> 'failed'` でエラーにならず Canvas 描画へ綺麗にフォールバックすること）。

### 3. ランナー演出・描画・当たり判定（`src/render/gimmicks.ts`, `src/render/runnerScene.ts`, `src/render/crowd.ts`）
- 新規モジュール `src/render/gimmicks.ts` を作り、ギミックの奥行きパース描画（落ち影つき）を担当させる（`runnerScene.ts` の肥大化防止！）：
  - **王宮衛兵隊**：`gimmick-guard.webp` を 2〜3 体コンパクトに並べて隊列感を出し、頭上に **赤い人数バッジ（例 `⚔ 10`）** を表示。
  - **トゲ付き木柵**：`gimmick-barricade.webp` をドッシリ配置＋足元の落ち影。
  - **転がる大樽**：奥から手前へ少し速めに転がりながら（回転アニメーション＋土埃）迫ってくる。`gimmick-barrel.webp` が未配置の間は、太い輪郭線＋木目＋鉄タガ＋転がりハイライトの統一テイスト Canvas 描画。
  - **はぐれ村人**：`mob-lv1.webp` を 2〜3 体ぴょんぴょん手を振る感じで配置＋頭上に緑の **`+8` バッジ**。
  - **まもりの盾**：ふわふわ上下に浮遊＋青い光の粒。`gimmick-shield.webp` が未配置の間は、太い輪郭線＋スカイブルー＆金縁＋中央ダイヤ宝石の騎士盾を Canvas 描画。
- **盾装備中のビジュアル（`src/render/crowd.ts`）**：
  - `shieldActive === true` の間、勇者リーダー＆群衆の周囲に **半透明の青い光るバリアリング** を描画（HUD 枠を増やさず一目でわかる引き算デザイン）。
  - 盾が割れた瞬間は、青い破片パーティクル＋ポップアップ **`🛡️ガード！`** を表示。
- **突撃（ダッシュ）での衛兵吹き飛ばし演出**：
  - 突撃中に衛兵を押し潰したときは、衛兵が画面奥／左右へクルクル吹き飛ぶ演出＋ **`💥突破！`** ポップアップ＋軽いヒットストップで最高に気持ちよくする！
- **当たり判定（横幅）**：
  - プレイヤーの横位置 `axis` とギミックの `lane` 中心位置の距離で判定。避けたい障害物（木柵・大樽・衛兵）は理不尽にならない **少し優しめ（幅 0.34 程度）**、拾いたいご褒美（はぐれ村人・盾）は **少し拾いやすめ（幅 0.44 程度）** のゲームらしい気持ちいい判定にする。
- **Phase 2.5（サウンド）へのフック準備**：
  - 衛兵撃破・障害物ヒット・村人合流・盾獲得・盾ガード発動のイベント箇所を分かりやすく整理しておく。

---

## 完了条件・検品手順
1. `src/core/gimmicks.ts` および `src/core/game.ts`（盾ガード連携）に対する **Vitest 単体テスト** を追加し、`npm run typecheck` / `npm run test` / `npm run build` がすべて成功すること（既存のバランスシミュレーションテストも全通過すること）。
2. ゲームデザイナー担当が PC（横長）とスマホ（縦長 390×844 目安）で、以下をスクリーンショット検品すること：
   - ゲート突破直後のアクション区間で問題吹き出しが消え、衛兵・木柵・大樽・村人・盾が奥から見やすく迫ること
   - `gimmick-guard.webp` と `gimmick-barricade.webp` が背景や群衆と絵柄・サイズ感で自然に馴染んでいること
   - 盾装備中の青いバリアリングが勇者リーダーや人数バッジの視認性を邪魔していないこと
3. 実装に合わせて `docs/SPEC.md` を最新化し、`docs/tasks/README.md` と `docs/ROADMAP.md` のステップ 2.1 を `- [x]` に更新すること。
4. PR を Ready にして `main` へマージし、GitHub Actions（`Deploy to GitHub Pages`）のビルド・デプロイ成功を確認してオーナーへ日本語で報告すること。
