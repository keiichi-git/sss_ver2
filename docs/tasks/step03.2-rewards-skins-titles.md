# ステップ 3.2：ごほうびコレクション（中世リーダー着せ替え 6 種 ＋ 称号バッジ）

## 目的
プレイを重ねるほど「見た目がカッコよく変わる・自分の肩書きを飾れる」やり込みごほうびを実装する。
- **ごほうび B（主役）**：時代テーマ×中性（ジェンダーレス）デザインの **専用リーダー着せ替え 6 種**（すでに `public/assets/medieval/leader-skin-*.webp` を配置済み！）＋ 連動オーラ色
- **ごほうび A**：プレイヤー名のそばに飾れる **称号バッジ**

---

## 1. 着手前ルール（必須）
- 着手前に作業ブランチ（例：`feat/step03-2-rewards-skins-titles`）を作成し、`docs/tasks/README.md` と `docs/ROADMAP.md` の本ステップを `- [-]` にして commit / push し、Draft PR を作成すること。
- `CLAUDE.md`・`docs/SPEC.md`・`docs/WORLD_DESIGN.md`（§10 リーダー着せ替え原則）・`docs/UI_DESIGN.md` を確認すること。

---

## 2. 実装仕様

### 2.1 スキン＆称号データ定義（`src/data/rewards.ts`・純粋判定 `src/core/rewards.ts`）
将来の新ワールド（古代など）でもデータ追記だけでスキンを増やせるよう、データ駆動で定義する。

#### 中世リーダー着せ替え（初期 1 種 ＋ ごほうび 6 種）
配置済み素材：`public/assets/medieval/<file>.webp`（すべて 320×320 透過・足元揃え・中性デザイン）

| id | name | assetWorld | file | auraColor（任意演出色） | 解放条件 |
|---|---|---|---|---|---|
| `default` | 反逆の勇者 | `medieval` | `leader-hero` | `#EF4444` | 初期解放 |
| `medieval-wizard` | 星詠みの魔法使い | `medieval` | `leader-skin-wizard` | `#6366F1` | `stats.totalCorrect >= 50`（累計正解 50 問） |
| `medieval-pirate` | 七つの海の海賊 | `medieval` | `leader-skin-pirate` | `#0D9488` | `stats.feverCount >= 5`（革命フィーバー累計 5 回） |
| `medieval-gold-knight` | 黄金の革命騎士 | `medieval` | `leader-skin-gold-knight` | `#F59E0B` | いずれかのボスで `bestRank === 'S'` |
| `medieval-king` | 王冠の民衆王 | `medieval` | `leader-skin-king` | `#DC2626` | 中世 Stage 5 国王（`king`）を 1 回以上撃破 |
| `medieval-horse-knight` | 白馬の騎士 | `medieval` | `leader-skin-horse-knight` | `#2563EB` | 中世の全 5 ボスをすべて 1 回以上撃破 |
| `medieval-general` | 不屈の連覇将軍 | `medieval` | `leader-skin-general` | `#B91C1C` | `stats.endlessBestStreak >= 5`（エンドレス 5 連覇。※ステップ 3.3 で達成可能。3.2 時点では条件表示付きロック枠として予告表示） |

#### 称号バッジ（例：6〜8 種・すべて健全でワクワクする冒険称号）
| id | label | 解放条件 |
|---|---|---|
| `title-first-win` | はじめての論破 | `stats.wins >= 1` |
| `title-crowd-200` | 大群衆のカリスマ | `stats.maxCrowd >= 200` |
| `title-fever-master` | 革命の旗手 | `stats.feverCount >= 10` |
| `title-critical` | 電光石火の論破王 | `stats.criticalWins >= 5` |
| `title-revenge` | 不屈のリベンジャー | `stats.revengeWins >= 5` |
| `title-medieval-hero` | 王都解放の英雄 | 中世全 5 ボス撃破 |
| `title-s-rank` | 伝説のSランカー | いずれかのボスでランク S |

#### 純粋ロジック（`src/core/rewards.ts`）
- `unlockedSkinIds(slot)` / `unlockedTitleIds(slot)`：現在の `SaveSlot`（`stats`・`bossDex`）から解放済み ID を純粋計算する。
- `newlyUnlockedRewardIds(slot)`：解放済み ID のうち `slot.rewards.seenUnlocks` に未登録の ID を返す（リザルトでの「🎁 あたらしい ごほうび 解放！」通知＆タイトル `[ 📜 きろく ]` の `NEW` バッジ用）。
- `equipSkin(save, skinId)` / `equipTitle(save, titleId | null)`：解放済みチェック付きでアクティブ枠の `rewards` を更新（未解放 ID は無視）。

### 2.2 プレイ中・タイトル画面への反映
- **プレイ中＆タイトル背景デモ（`src/render/crowd.ts`・`src/render/titleScene.ts`・`src/render/assets.ts`）**：
  - 装備中スキンの透過 WebP を先頭リーダーとして描画する（`preloadLeaderSkin` で非同期読込、未読込時は `leader-hero` へフォールバック）。
  - タイトル画面左上のプレイヤー名チップのアイコンも装備中スキンの丸アイコンに連動させる。
  - 装備中スキンに応じたほのかな足元／背面オーラ（フィーバー時は従来通り金オーラ優先）をさりげなく添える。
  - **視認性厳守**：`medieval-horse-knight` を含め、ゲート接近時の半透明化（ステップ 2.2.1）が標準リーダーと同じく適用され、後ろのゲート選択肢文字を隠さないこと。
- **称号バッジの表示**：
  - 称号を装備している場合、タイトル画面のプレイヤー名チップ横（またはチップ内の 2 行目小さめリボン）およびリザルト画面に称号をさりげなく表示する（スマホ縦幅を圧迫しないこと）。

### 2.3 「📜 ぼうけんのきろく」に `🎁 ごほうび` タブを追加（`src/ui/recordsModal.ts`）
- 既存の `📊 せんせき` / `📖 ボス図鑑` の右に **`🎁 ごほうび`** タブを追加。
- 上段：**リーダー着せ替え**（2 列〜3 列カード。未解放はシルエット＋🔒＋解放条件テキスト、解放済みはタップで即「そうび中！」へ切替＆背景デモのリーダーも即着替え！）
- 下段：**称号バッジ**（タップで装備／解除）
- **リザルト画面の解放通知**：1 プレイ終了時に `newlyUnlockedRewardIds` が 1 件以上あれば、リザルト画面にコンパクトな黄金バナー **`🎁 あたらしい ごほうび を ゲット！（きろく で そうびしよう）`** を表示する。

---

## 3. 単体テスト（Vitest）
- `tests/core/rewards.test.ts`：
  - 各スキン・称号の解放条件境界値テスト
  - 未解放スキンは `equipSkin` で装備できないこと
  - 解放済みスキンの装備・称号の装備／解除（`null`）
  - `newlyUnlockedRewardIds` と `seenUnlocks` の既読管理

---

## 4. UI 検品 ＆ 完了条件
- PC 横画面・スマホ縦画面（390×844）でスクショ検品し、以下を確認すること：
  - `🎁 ごほうび` タブのカード一覧・未解放シルエット・装備切替が美しく見やすいこと
  - **とくに `白馬の騎士` を装備してプレイした際、ゲート接近時の半透明化や人数バッジ配置に崩れ・文字かぶりがないこと**
- `npm run typecheck` / `npm run test` / `npm run build` すべて成功。
- `docs/SPEC.md`・`docs/UI_DESIGN.md` 更新、`docs/tasks/README.md`・`docs/ROADMAP.md` を `- [x]` に更新 → PR マージ → デプロイ確認。
