# ステップ 2.2 実装指示書：革命フィーバー（コンボフィーバー）＆ ボス戦クライマックス強化

## 目的
1 プレイの盛り上がりカーブを最高潮まで引き上げるため、以下の 3 つの爽快・白熱要素を導入する：
1. **革命フィーバー（3 連続正解）**：道中の連続正解のご褒美として、画面の金オーラ＋道中ギミック（衛兵・木柵・大樽）の無敵粉砕＋人数ボーナス上乗せを実現する。
2. **プレイヤー側の「会心の論破！！」（痛恨の一撃）**：ボス戦で 1.5 秒以内の超即答を決めたとき、専用カットイン＆雷撃演出＋ダメージ強化＋相打ち損耗半減で圧倒的カタルシスを与える。
3. **ボスの「本気必殺技」（クライマックス演出）**：ボス HP が半分以下または最終 3 問目で本気モードに突入し、ボス固有の必殺技名＆大迫力エフェクト＋反撃 50%（最低 10 人）のスリルを生む。

※本 PR にあわせて、ステップ 2.1 で仮描画だった専用透過 WebP 2 点（`public/assets/medieval/gimmick-barrel.webp`・`gimmick-shield.webp`）も配置済みのため、大樽・盾の見た目も自動で専用イラストに切り替わることを確認すること。

着手前に必ず `CLAUDE.md`、`docs/WORLD_DESIGN.md`、`docs/UI_DESIGN.md`、`docs/ROADMAP.md`、`docs/SPEC.md` を読み込み、ルールを遵守すること。

---

## 着手時の必須手順（Antigravity 連携）
1. 作業ブランチ（例：`feat/step02-2-fever-boss-climax`）を作成する。
2. **実装を始める前に**、`docs/tasks/README.md` と `docs/ROADMAP.md` のステップ 2.2 を `- [ ]` から **`- [-]`** に更新してコミット・`git push` し、**Draft PR（タイトル例：`[WIP] ステップ2.2：革命フィーバー＆ボス戦クライマックス強化`）** を作成する。

---

## 実装スコープ

### 1. 純粋ロジック層（`src/core/game.ts`, `src/core/types.ts`）
DOM / Canvas 非依存の純粋 TypeScript で実装し、Vitest 単体テストを追加すること。

#### ① 革命フィーバー（`FEVER_COMBO_THRESHOLD = 3`）
- ヘルパー関数：`isFeverActive(combo: number): boolean`（`combo >= 3`）。
- **発動・解除ルール**：
  - `combo` が 3 以上になった瞬間からフィーバー状態（道中〜ボス戦を通して継続）。
  - ゲート誤答／ボス誤答／時間切れで `combo = 0` になると解除（盾でダメージを防いだ場合でも誤答なので `combo = 0` になり解除）。
- **道中ゲート正解時のフィーバーボーナス（`answerGate`）**：
  - すでにフィーバー中（または今回 3 連続目到達＝`newCombo >= 3`）に正解したとき、人数をさらに上乗せする：
    - 通常ゲート：`FEVER_BONUS = 5`（上限 `CROWD_CAP`）
    - ⚡弱点突きゲート：`FEVER_BONUS_WEAK = 10`（倍率適用後に加算、上限 `CROWD_CAP`）
  - `GateResult` に以下を追加：
    - `feverActive: boolean`（この解答後にフィーバー状態か）
    - `feverStarted: boolean`（この解答で新たにフィーバーへ突入したか：`prevCombo < 3 && newCombo >= 3`）
    - `feverBonus: number`（フィーバーによる上乗せ人数。非該当は `0`）
- **道中ギミック無敵粉砕の接続**：
  - `runnerScene.ts` から `resolveGimmickHit(state, gimmick, { dashed, feverActive: isFeverActive(state.combo) })` を渡すだけで、2.1 で用意済みの `feverActive` 無敵粉砕が発動する！

#### ② プレイヤー側の「会心の論破！！」（痛恨の一撃）
- **発動条件**：ボス戦で正解し、かつ残り時間が **`BOSS_CRITICAL_REMAINING = 3.5` 秒以上**（＝1.5 秒以内の超即答！※本気モードの制限時間 4.5 秒のときは `limitSec - 1.5 = 3.0` 秒以上、すなわち **「回答所要時間 `elapsed <= 1.5` 秒」** で判定するとどちらのモードでも一貫して分かりやすい！）。
  - 関数：`isCriticalAnswer(remainingSec: number, limitSec: number): boolean` → `limitSec - remainingSec <= 1.5` かつ `remainingSec > 0`。
- **効果（`answerBossQuestion`）**：
  - 通常正解：`rawDamage = Math.round(crowd * speedMult)`、1 撃上限 `BOSS_SINGLE_HIT_CAP_RATIO = 0.50`、相打ち損耗 `clashLossRate(wisdomLevel)`。
  - **会心の論破（`critical: true`）**：
    - `rawDamage = Math.round(crowd * speedMult * 1.25)`（さらに 1.25 倍！）
    - 1 撃上限が `BOSS_CRITICAL_HIT_CAP_RATIO = 0.60`（最大 60% まで突破。1 撃即死は防ぎつつゴリッと削れる！）
    - 相打ち損耗が **半分**（`Math.max(1, Math.floor(baseLoss * 0.5))`、最低 1 人生存）！
  - `BossAnswerResult` に `critical: boolean` を追加。

#### ③ ボスの「本気必殺技」（クライマックスモード）
- **発動条件（純粋関数 `isBossUltimate(state: GameState): boolean`）**：
  - `state.phase === 'bossBattle'` かつ、以下のいずれかを満たすとき `true`：
    1. **ボス HP が半分以下**（`state.bossHp <= state.bossMaxHp * 0.5`）
    2. **ボス戦の最終 3 問目**（`state.gateIndex === ROAD_GATE_COUNT + BOSS_QUESTION_COUNT - 1`＝`9`）
- **制限時間（純粋関数 `bossTimeLimitFor(state: GameState): number`）**：
  - 通常時：`BOSS_TIME_LIMIT = 5.0` 秒
  - 本気必殺技時：`BOSS_ULTIMATE_TIME_LIMIT = 4.5` 秒
- **反撃威力（案 B 確定：50%／最低 10 人）**：
  - 本気必殺技モード中に誤答または時間切れになったとき：
    - `shieldActive === true` なら、通常通り **盾が割れてノーダメージ（`crowdLost = 0`, `shieldBlocked = true`）**！
    - 盾なしなら：`crowdLost = Math.min(crowd, Math.max(10, Math.floor(crowd * 0.50)))`（通常 30%・最低 5 人 → **50%・最低 10 人**！）。
  - `BossAnswerResult` に `ultimate: boolean`（本気必殺技ターンだったか）を追加。

### 2. データ駆動・時代切り替え対応（`src/core/types.ts`, `src/data/worlds/medieval.ts`）
- `WorldUiTheme` に `feverLabel?: string` を追加（中世＝`'革命フィーバー！'`）。
- `BossDef` に以下を追加（将来の時代追加でもデータだけで差し替え可能に）：
  - `ultimateName: string`（必殺技名）
  - `ultimateLine: string`（本気モード突入・発動時の短い決めセリフ。`{name}` 置換対応）
- 中世ボス 5 体（`src/data/worlds/medieval.ts`）に設定：
  1. エリート学生：`ultimateName: '究極・百冊ブックストーム！'` / `ultimateLine: 'なめるな{name}！これが王立学院の奥義だ！'`
  2. 地方領主：`ultimateName: '重税・黄金タックル！'` / `ultimateLine: 'おのれ{name}！ワシの本気を見せてやるわ！'`
  3. 貴族：`ultimateName: '嵐のエレガントファン！'` / `ultimateLine: 'まあ！本気を出させてくださいますのね、{name}！'`
  4. 王族：`ultimateName: '王家の断罪スラッシュ！'` / `ultimateLine: '許さんぞ{name}！王家の秘剣で消し飛ばす！'`
  5. 国王：`ultimateName: '王権・神罰サンダー！'` / `ultimateLine: '愚民{name}め！王の絶対の雷を喰らえ！！'`

### 3. 演出・ビジュアル仕上げ（`src/render/runnerScene.ts`, `src/render/crowd.ts`, `src/render/bossBattle.ts`, `src/render/bosses/attacks.ts`, `src/ui/hud.ts`）
- **革命フィーバー演出（引き算デザイン：新 HUD ゲージは作らない）**：
  - フィーバー発動の瞬間：画面中央やや上に **「🔥革命フィーバー！」**（`WorldDef.ui.feverLabel`）が 0.85 秒だけ勢いよく飛び出して消える（操作を止めない）。
  - フィーバー継続中：画面の左右フチにほのかな金色グラデーションの光＋勇者リーダー＆群衆に金色のオーラ・キラキラ粒子。
  - フィーバー中に衛兵・木柵・大樽へ突っ込んだとき：ノーダメージで豪快に吹き飛ばし、金色の **`💥粉砕！`** ポップアップ＋ヒットストップ。
- **会心の論破！！演出（`bossBattle.ts`）**：
  - `critical: true` の突撃時：一瞬の白いフラッシュ＋画面中央にド派手な **`⚡会心の論破！！`** バナー＋金＆白の雷撃スラッシュエフェクト＋少し強めのシェイク＆ヒットストップ！
- **ボス本気必殺技演出（`bossBattle.ts` / `attacks.ts` / `hud.ts`）**：
  - 本気モードの問題に入るとき、ボス背後に赤紫の燃えるオーラ＋吹き出しや上部に **赤金リボンで技名（例：`🔥 必殺！王権・神罰サンダー！`）** を表示し、制限時間ゲージも赤紫に光らせる。
  - 迫りくる固有攻撃（`attacks.ts`）を本気モード時は **約 1.6 倍サイズ＋発光オーラ＋粒子増量** にして大迫力に！
  - 必殺技でダメージを受けたときは強めのシェイク＆赤フラッシュ（逆に「まもりの盾」で防いだときは **`🛡️必殺ガード！！`** の爽快ポップアップ！）。
- **ステップ 2.1 の追加 WebP 確認**：
  - `public/assets/medieval/gimmick-barrel.webp` と `gimmick-shield.webp` が正しく読み込まれ、転がる大樽（回転アニメーション）とまもりの盾（浮遊アニメーション）が綺麗に表示されることを目視確認すること。

---

## 完了条件・検品手順
1. 純粋ロジックの Vitest 単体テスト（`isFeverActive` / `feverBonus` / `isCriticalAnswer` / `isBossUltimate` / `bossTimeLimitFor` / 本気必殺技 50% 反撃＋盾ガード）を追加し、`npm run typecheck` / `npm run test` / `npm run build` がすべて成功すること。
   - 既存テスト（とくに `tests/core/game.test.ts` やバランスシミュレーションテスト）がフィーバーボーナス等の追加後も破綻していないか確認・必要に応じ調整すること（道中 5/7 正解でボス撃破・4/7 未満＋全ミスで敗北の基本バランスは維持）。
2. ゲームデザイナー担当が PC（横長）とスマホ（縦長 390×844 目安）で、以下をスクリーンショット検品すること：
   - 革命フィーバー中（金オーラ＆画面フチの輝きが視認性・選択肢文字の読みやすさを邪魔していないこと）
   - 追加された `gimmick-barrel.webp`・`gimmick-shield.webp` が道中で綺麗に表示されていること
   - ボス本気必殺技の技名表示・赤紫オーラ・巨大化攻撃エフェクト、および「⚡会心の論破！！」演出が崩れず映えること
3. 実装に合わせて `docs/SPEC.md` を最新化し、`docs/tasks/README.md` と `docs/ROADMAP.md` のステップ 2.2 を `- [x]` に更新すること。
4. PR を Ready にして `main` へマージし、GitHub Actions（`Deploy to GitHub Pages`）のビルド・デプロイ成功を確認してオーナーへ日本語で報告すること。
