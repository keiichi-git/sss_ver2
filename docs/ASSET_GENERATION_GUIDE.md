# GCP Vertex AI アセット一括生成ガイド

『モブラッシュ！』のワールド用イラスト（28 枚セット）を、**Google Cloud Vertex AI（Gemini 画像生成モデル）＋ 2×2 グリッド自動切り出し**で低コストかつ画風を統一して生成するための手順書です。  
※**イラストアセットの生成・検品・配置は Antigravity（企画・アート担当）側が行います**（Claude Code は配置済みアセットの組み込みのみ担当します）。

---

## 1. 事前準備

### GCP 設定
- **使用プロジェクト ID**：環境変数 `GCP_PROJECT_ID` または `--project <YOUR_GCP_PROJECT_ID>` で指定（課金有効・Vertex AI API `aiplatform.googleapis.com` 有効化済みのプロジェクト）
- **リージョン**：`global`
- **推奨モデル**：`gemini-3.1-flash-image`（高速・低コスト・2K/4K対応・画風一貫性◎）
  - ※ネイティブ透過や 8K が必要な場合は `gemini-nano-banana-3` を指定可能

### Python 依存パッケージ
```bash
pip install google-genai pillow
```

### 認証
- **Antigravity リモート環境**：Google Cloud プラグイン（`google-cloud-agy-remote-beta`）を接続すれば自動認証されます（トークンファイルを自動検出）。
- **ローカル環境**：`gcloud auth application-default login` を一度実行すれば自動認証されます。

---

## 2. トークン節約のベストプラクティス（2×2 グリッド生成）

Gemini の画像生成モデルは**出力解像度ごとの固定トークン課金**のため、1 枚ずつ生成するより **2×2 グリッド（2K = 2048×2048）で 4 アセットを 1 枚にまとめて生成**する方が **トークン消費を約 1/4 に圧縮**でき、さらに画風・線画・塗りの統一感も大幅に向上します。

- 1 セルあたり `1024×1024px` で描かれるため、最終サイズ（`512×512` 〜 `160×160`）へ縮小する際にエッジが非常に滑らかになります。
- **ワールド全 28 枚の推奨バッチ割り（計 8 API コール）**：
  1. 背景 `bg-road.webp`（`mode: "single"`, `aspect_ratio: "9:16"`, `transparent: false`, `720×1280`）
  2. ボス通常立ち絵 4 体（2×2）
  3. ボス通常 1 体 ＋ 攻撃ポーズ 3 体（2×2、通常立ち絵を参照画像に渡す）
  4. ボス攻撃ポーズ 2 体 ＋ ラプトル等衛兵 1 体 ＋ 予備（2×2）
  5. モブ Lv1〜Lv4（2×2、`public/assets/myth/mob-lv1.webp` 等を参照）
  6. リーダー通常 ＋ 着せ替えスキン 3 種（2×2、`public/assets/myth/leader-hero.webp` を参照）
  7. 騎乗スキン 1 種 ＋ ゲート 3 種（青・橙・金）（2×2）
  8. ギミック 3 種（バリケード・転がり障害物・盾）＋ 加速アイコン 1 種（2×2）

---

## 3. 実行方法

### プリセット JSON から全バッチ生成
```bash
python3 scripts/generate_assets.py scripts/presets/prehistoric.json
```

### 特定のバッチだけ生成（またはリテイク）
```bash
python3 scripts/generate_assets.py scripts/presets/prehistoric.json batch1_boss_atk_guard
```

### 生成済みシートから再切り出しのみ（API 課金なし）
境界の余白調整（`--trim-margin`）だけやり直したい場合：
```bash
python3 scripts/generate_assets.py scripts/presets/prehistoric.json batch1_boss_atk_guard --reslice --trim-margin 4
```

### 別モデル・別プロジェクトで実行する場合
```bash
python3 scripts/generate_assets.py scripts/presets/underground.json \
  --project <YOUR_GCP_PROJECT_ID> \
  --model gemini-3.1-flash-image
```

---

## 4. ワールド標準アセット 28 枚のサイズ・形式一覧

| 種別 | ファイル名 | サイズ | 形式 | 向き・備考 |
| :--- | :--- | :--- | :--- | :--- |
| 背景 | `bg-road.webp` | `720×1280` | RGB WebP | 縦長 9:16、奥へ続く道 |
| ボス通常 (×5) | `boss-<kind>.webp` | `512×512` | RGBA WebP | 正面立ち絵・頭シルエット差別化 |
| ボス攻撃 (×5) | `boss-<kind>-atk.webp` | `512×512` | RGBA WebP | 通常立ち絵を参照画像にして生成 |
| ゲート (×3) | `gate-blue/orange/gold.webp` | `512×512` | RGBA WebP | 正面アーチ＋発光ポータル |
| ギミック | `gimmick-barricade.webp` | `384×384` | RGBA WebP | 斜め前向き障害物 |
| ギミック | `gimmick-guard.webp` / `gimmick-barrel.webp` | `320×320` | RGBA WebP | 衛兵は正面／転がり系は回転感 |
| ギミック | `gimmick-shield.webp` | `256×256` | RGBA WebP | 正面の盾アイコン |
| リーダー＆スキン (×5) | `leader-hero.webp`, `leader-skin-*.webp` | `320×320` | RGBA WebP | **後ろ姿**・右手に旗（4種目は騎乗） |
| モブ (×4) | `mob-lv1.webp` 〜 `mob-lv4.webp` | `256×256` | RGBA WebP | **後ろ姿**・丸頭デフォルメ |
| 加速アイコン | `icon-<dash>.webp` | `160×160` | RGBA WebP | UI ボタン用アイコン |

---

## 5. 新しいワールド（World 5 地底以降）を作る手順

1. `docs/FUTURE_WORLDS.md` で対象ワールドのボス・ギミック・スキン仕様を確認する。
2. `scripts/presets/prehistoric.json` をコピーして `scripts/presets/<world>.json` を作成し、プロンプトとファイル名を書き換える。
3. `python3 scripts/generate_assets.py scripts/presets/<world>.json` を実行する（複数バッチを並列実行すると高速）。
4. 生成された WebP を目視検品し、崩れやはみ出しがあれば該当バッチまたは単体（`mode: "single"`）でリテイクする。
5. `docs/FUTURE_WORLDS.md` のアセット進捗を更新し、作業ブランチでコミット＆PR を作成する。
