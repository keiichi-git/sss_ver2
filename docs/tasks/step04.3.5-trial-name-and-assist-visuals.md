# ステップ 4.3.5：デバフ名「神の試練」変更 ＆ 合体技・助っ人「隣に並んで参戦」演出＆発生率アップ

## 目的
1. World 3「神話」の大将デバフ表示名を **「神罰」→「神の試練」** に変更し、親子・子ども向けの前向きでワクワクする表現に統一する（※必殺技名の「神罰」はそのまま残す）。
2. ボス戦の目玉機能である **敵の合体攻撃／変わり身** と **改心ボスの味方助っ人** が「確率が低くて出にくい」「1.6 秒の文字だけで見逃してしまう」状態だったため、**発生率アップ＋ランダム化＋既存のボス立ち絵をすぐ隣に並べて表示する豪華演出** へパワーアップする（新規画像アセット不要）。

---

## 1. 着手前ルール（必須）
- 着手前に作業ブランチ（例：`feat/step04-3-5-trial-and-assist`）を作成し、`docs/tasks/README.md` と `docs/ROADMAP.md` に本ステップを追記（`- [-]`）して commit / push し、Draft PR を作成すること。
- `CLAUDE.md`・`docs/SPEC.md`・`docs/UI_DESIGN.md` を確認すること。

---

## 2. 実装仕様

### 2.1 デバフ名「神罰」→「神の試練」変更
- `src/data/debuffs.ts` の `DEBUFF_INFO.divinePunishment.label` を `'神罰'` → **`'神の試練'`** に変更する（内部 ID `divinePunishment` はセーブデータ互換のため変更しない）。
- `src/core/debuffs.ts`・`src/core/questions.ts`・`src/data/worlds/myth.ts` のデバフに関するコメント、および `docs/SPEC.md` のデバフ記述も「神の試練」へ更新する。
- **重要（残す箇所）**：国王（`王権・神罰サンダー！`）・黄金のファラオ（`ピラミッド神罰サンダー！`）・天空の主神（`神罰・アルティメットサンダー！`）の **必殺技名の「神罰」はそのまま残す** こと。

### 2.2 合体攻撃 ＆ 味方助っ人の発生率アップ・ランダム化（`src/core/comboAssist.ts`・`src/core/types.ts`・`src/core/roundSetup.ts`）
- **発生確率の引き上げ**：
  - `ENEMY_ASSIST_CHANCE`：`0.3` → **`0.45`**（45%）
  - `ALLY_ASSIST_CHANCE`：`0.25` → **`0.40`**（40%）
  - 1 バトルあたり敵側・味方側それぞれ最大 1 回、同ターン重複時は敵側優先（味方は次ターンへ持ち越し）の既存ルールは維持。
- **立ち絵参照情報の保持**：
  - `GameState['partner']` と `GameState['allies']` の要素に **`visualKind: BossVisualKind`** と **`assetWorld: string`**（そのボスが属するワールドの `ui.assetDir`）を持たせる。
  - さらに、そのターンに実際に駆けつけた味方助っ人を保持する `activeAlly?: { id: string; name: string; visualKind: BossVisualKind; assetWorld: string }` を `GameState` に追加する。
- **ランダム選出**：
  - `pickPartner(bossId, worlds, relations, rng?)`：相関候補が複数あるボス（国王・ファラオ・天空の主神など）は `rng`（省略時は先頭互換またはランダム）で 1 人を選べるようにする。
  - `rollTurnAssist(state, rng)`：味方助っ人が発動したとき、`state.allies` の先頭固定ではなく **`rng` でランダムに 1 人選んで `activeAlly` にセット**する（ターン終了・回答解決時に `turnAssist` と一緒にクリア）。

### 2.3 「隣に並んで参戦」立ち絵演出 ＆ 常時バナー表示（`src/render/assets.ts`・`src/render/bossBattle.ts`・`src/render/bossBattleDraw.ts`）
- **他ワールドのボス立ち絵オンデマンド先読み（`src/render/assets.ts`）**：
  - 時代をまたぐ相関相棒・改心助っ人（例：中世の戦いに古代や神話のボスが駆けつける）の立ち絵を遅延なく表示するため、`(assetWorld, visualKind)` をキーに `./assets/${assetWorld}/boss-${visualKind}.webp` を読み込んでキャッシュする関数（例：`preloadBossSprite(assetWorld, visualKind)` / `getBossSprite(assetWorld, visualKind)`）を追加する。
  - ボス戦開始時（またはラウンド開始時）に `partner` と `allies` の立ち絵を非同期で先読みしておく（未読み込み時は落ちず、読み込み済みなら即描画）。
- **敵の合体攻撃 ／ 変わり身（ボスのすぐ隣に並ぶ！）**：
  - `turnAssist` が `'comboAttack'` または `'substitute'` の間、**メインボスのすぐ横（画面右側 or 左側、画面内に収まる位置）に相棒ボスの立ち絵（サイズ目安：メインボスの 0.78〜0.85 倍）を並べて描画**する。
  - 登場時は横からスッとスライドインする軽快なアニメーション＋背後にピンク＆金の合体オーラ。
  - そのターンの問題回答〜突撃／反撃演出が終わるまで隣に並び続け、画面上部（問題吹き出しや HP バーと重ならない位置）に **`🤝 {相棒名}参戦！ 💥合体攻撃(ひがい×1.2)`** または **`🤝 {相棒名}参戦！ 🛡️変わり身(こうげき×0.8)`** の分かりやすい常時バナー＋登場時の駆けつけセリフ（`partner.line`）を表示する。
- **味方の助っ人（プレイヤー側のすぐ隣に並ぶ！）**：
  - `turnAssist` が `'allyCombo'` または `'allyGuard'` の間、**先頭リーダー＆群衆のすぐ横（手前側の左右どちらか空きスペース）に `activeAlly`（改心ボス）の立ち絵を並べて描画**する（背後にシアン＆金の味方オーラ＋横からスライドイン登場）。
  - そのターンの問題回答〜突撃／ガード演出が終わるまで隣に並び続け、**`✨ {助っ人名}が助っ人に！ ⚔️合体突撃(こうげき×1.2)`** または **`✨ {助っ人名}が助っ人に！ 🛡️身代わりガード(ひがい×0.8)`** の常時バナーを表示する。
- **レイアウト配慮（最重要）**：
  - PC 横画面・スマホ縦画面（390×844）のどちらでも、並んだ立ち絵やバナーが **問題吹き出し・2 択ボタン・ボス HP バー・残り時間ゲージを隠さない** 配置にすること。

---

## 3. 単体テスト（Vitest）
- `tests/core/debuffs.test.ts`：`DEBUFF_INFO.divinePunishment.label === '神の試練'` を検証。
- `tests/core/comboAssist.test.ts`：
  - 引き上げ後の確率（`ENEMY_ASSIST_CHANCE === 0.45`、`ALLY_ASSIST_CHANCE === 0.40`）
  - `partner` / `allies` に `visualKind` と `assetWorld` が正しく入ること
  - `pickPartner` が複数候補から `rng` に応じて選べること
  - `rollTurnAssist` で味方助っ人発動時に `allies` から `rng` に応じてランダムに `activeAlly` が選ばれること、回答後にクリアされること

---

## 4. UI 検品 ＆ 完了条件
- PC 横画面・スマホ縦画面（390×844）でスクショ検品し、以下を確認すること：
  - デバフ表示が「神の試練」になっていること（必殺技名の「神罰」は残っていること）
  - 敵の合体攻撃／変わり身で **相棒ボスがボスの隣に並んで表示** され、吹き出しやボタンと被らないこと
  - 味方の助っ人で **改心ボスがプレイヤー側の隣に並んで表示** され、吹き出しやボタンと被らないこと
- `npm run typecheck` / `npm run test` / `npm run build` すべて成功。
- `docs/SPEC.md`・`docs/UI_DESIGN.md` 更新、`docs/tasks/README.md`・`docs/ROADMAP.md` を `- [x]` に更新 → PR マージ → デプロイ確認。
