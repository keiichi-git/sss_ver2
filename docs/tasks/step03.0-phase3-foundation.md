# ステップ 3.0：Phase 3 共通土台整備（累計戦績スキーマ v6 ＋ マルチワールド＆スキン動的アセット土台）

## 目的
Phase 3（冒険の記録・ボス図鑑・リーダー着せ替え・エンドレスモード・新時代ワールド）を手戻りなく一気に進められるよう、以下の 2 つの共通土台を先行整備する。
本ステップでは画面の見た目は大きく変えず、裏側のデータ蓄積と描画・アセット土台を堅牢にテストする。

---

## 1. 着手前ルール（必須）
- 着手時に作業ブランチ（例：`feat/step03-0-phase3-foundation`）を作成し、`docs/tasks/README.md` と `docs/ROADMAP.md` の本ステップを `- [-]` にして commit / push し、Draft PR（または `[WIP]` PR）を作成すること。
- `CLAUDE.md`・`docs/SPEC.md`・`docs/WORLD_DESIGN.md` を確認してから着手すること。

---

## 2. 実装仕様

### 2.1 セーブデータ拡張（`schemaVersion: 6`、`src/core/types.ts`・`src/core/save.ts`）
`SaveSlot` に以下の 3 領域を追加する（すべて純粋 TypeScript・イミュータブル更新）：

1. **`stats: PlayerStats`**（プレイヤー枠ごとの累計戦績）
   - `plays: number`（総プレイ数）
   - `wins: number`（総勝利数）
   - `totalCorrect: number` / `totalAsked: number`（累計正解数・累計出題数）
   - `maxCrowd: number`（過去最大残存人数）
   - `maxCombo: number`（過去最大コンボ）
   - `feverCount: number`（革命フィーバー発動累計回数）
   - `weaknessWins: number`（⚡弱点突きゲート正解累計回数）
   - `revengeWins: number`（🔥リベンジ成功累計回数）
   - `criticalWins: number`（⚡会心の論破累計回数）
   - `endlessBestStreak: number`（エンドレス最高連覇数。3.3 用に初期値 `0`）
   - `subjectStats: Record<string, { asked: number; correct: number }>`（教科別の累計集計）

2. **`bossDex: Record<string, BossDexEntry>`**（キーは `BossDef.id`、例：`'elite-student'`）
   - `defeats: number`（累計撃破回数）
   - `bestRank: Rank | null`（最高ランク：`S > A > B > C`）
   - `bestRemaining: number`（撃破時の最大残存人数）
   - `seenLore?: boolean`（秘密の裏話を既読にしたか。3.1 の NEW バッジ用）

3. **`rewards: PlayerRewards`**（3.2 の着せ替え・称号用）
   - `equippedSkin: string`（既定 `'default'`）
   - `equippedTitle: string | null`（既定 `null`）
   - `seenUnlocks: string[]`（確認済み解放 ID 一覧。既定 `[]`）

4. **`items` / `equippedItem` / `activeDebuff`**（3.3.5 のアイテムストック＆ステージ跨ぎデバフ用の受け皿）
   - `items: Record<string, number>`（アイテム ID ごとの所持数。既定 `{}`）
   - `equippedItem: string | null`（次回持ち込みアイテム ID。既定 `null`）
   - `activeDebuff: { kind: string; sourceBossId?: string } | null`（ステージ跨ぎデバフ。既定 `null`）

#### 安全移行（`parseSave`）
- `schemaVersion` v1〜v5 の既存セーブデータを **クラッシュせず 100% 維持したまま v6 へ移行** すること。
- 移行時、既存の `clearedStages`（全学年横断）に記録されているステージに対応するボスは、過去の達成を無駄にしないよう `bossDex[bossId]` を `{ defeats: 1, bestRank: null, bestRemaining: 0 }` で自動初期化する。
- v6 読み込み時、壊れたフィールドや不正値は個別に既定値へフォールバックし、スロット全体を捨てないこと。

#### 累計戦績の自動更新（`src/core/stats.ts` 等の純粋ロジック）
- 1 プレイ終了時に `PlayResult` とプレイ中カウンター（フィーバー回数・弱点突き成功回数・リベンジ成功回数・会心の論破回数）を受け取り、`stats` と `bossDex` を更新する純粋関数（例：`applyPlayToStats`）を実装する。
- `main.ts` のプレイ終了処理から呼び出し、ステップ 3.0 以降すべてのプレイで自動的に累計戦績とボス図鑑データが蓄積されるようにする。

### 2.2 マルチワールド ＆ スキン差し替えの描画土台
1. **ボス種別の拡張性（`src/core/types.ts`）**
   - `BossVisualKind` を中世 5 体リテラル固定から将来ワールドのボス種別も追加できる型（例：`MedievalBossVisualKind | (string & {})` または `string`）へ整理する。
2. **動的アセットローダー（`src/render/assets.ts`）**
   - `BOSS_FILES` / `BOSS_ATK_FILES` の中世 5 体ハードコードを廃止し、規約 `boss-${visualKind}` / `boss-${visualKind}-atk` で動的解決する。
   - `preloadAssets(worldDefOrDir, ...)` が `WorldDef.stages` のボス一覧（および追加のスキンファイル名）から必要な WebP を動的にプリロードできるようにする（既存の呼び出しとの互換性も維持）。
   - `getLeaderImage(world?, skinFile?)` が、指定されたスキンファイル名（例：`leader-skin-wizard`）を読み込み済みなら返し、未指定・未読込・失敗時は標準 `leader-hero` → Canvas 仮描画へ安全にフォールバックする仕組みを用意する。
   - `preloadLeaderSkin(world, skinFile)` を用意し、装備中スキンを非同期プリロードできるようにする。
3. **ボス固有攻撃エフェクトのレジストリ化（`src/render/bosses/attacks.ts`）**
   - 攻撃描画を `switch` ベタ書きからレジストリ（`Record<string, AttackDrawer>`）へ整理し、新時代のボス種別を 1 行登録で追加可能にする。未登録種別は安全な汎用エネルギー波へフォールバックする。

---

## 3. 操作性改善（ついで修正）：上スワイプ突撃の道中ギミック接触時自動解除
- **背景**：現在、上スワイプ（上フリック）による道中突撃（ダッシュロック）は次のゲート通過まで継続するため、衛兵への突撃やアイテム回収の直後も猛スピードで突っ走り続け、次の問題を読む前に早とちり通過しやすい。
- **仕様変更（`src/render/runnerScene.ts`, `src/input/input.ts`）**：
  - 道中ギミック（衛兵・木柵・大樽・はぐれ村人・まもりの盾）に接触したタイミングでも、**上スワイプによるダッシュロックを自動解除**する。
  - **実行順序に注意**：`hitGimmick` 内で今回の接触判定（`resolveGimmickHit` での `dashed` ボーナス判定・吹き飛ばし演出）を処理した **直後に** 上スワイプのダッシュロックを解除すること（先に解除すると衛兵への突撃ボーナスが効かなくなるため）。
  - 右下「突撃」ボタンの長押し・PC キー長押しは、従来どおり押し続けている間ダッシュ継続とする。

---

## 4. 単体テスト（Vitest）
- `tests/core/save-v6.test.ts`：v1〜v5 → v6 移行（既存クリア済みステージからの `bossDex` 初期引き継ぎ含む）、壊れた v6 データの部分フォールバック、5 枠独立保存。
- `tests/core/stats.test.ts`：`applyPlayToStats` の累計加算、`maxCrowd` / `maxCombo` 更新、`bossDex` の撃破数・最高ランク（`S > A > B > C`）更新、敗北時に `defeats` が増えないこと。
- 上スワイプ突撃の解除条件（ギミック接触時解除）も可能な範囲でテストまたは動作確認を行うこと。

---

## 5. 完了条件
- `npm run typecheck` / `npm run test` / `npm run build` がすべて成功すること。
- `docs/SPEC.md` にステップ 3.0 の仕様（上スワイプ突撃のギミック接触時解除を含む）を追記すること。
- `docs/tasks/README.md` と `docs/ROADMAP.md` の本ステップを `- [x]` に更新し、PR をマージして GitHub Actions のデプロイを確認すること。
