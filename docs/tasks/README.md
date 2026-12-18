# 実装タスク指示書一覧（Claude Code 向け）

このフォルダには、オーナーと Antigravity（企画ディレクター役）で決定した今後の実装タスク指示書を順番に置いてあります。

## 使い方（オーナー向け）
Claude Code に次のように伝えるだけで、順番に実装を進められます：

> `docs/tasks/step02.6.1-high-exam-questions.md` から `step02.6.4-fun-questions.md` まで順番に実装してください。

## タスク一覧（`[ ]` 未着手 ／ `[-]` 🚧 実装中 ／ `[x]` 完了）

- [x] **ステップ 1**：[step01-mvp.md](step01-mvp.md) — MVP 構築（コアランナー・2コース出題・高レベル乱入・巨大ボス戦・前回比較リザルト・GitHub Pages 自動デプロイ）
- [x] **ステップ 1.5**：[step01.5-mobrush-world.md](step01.5-mobrush-world.md) — 『モブラッシュ！ 〜知恵の大逆襲〜』世界観＆コア体験の全面刷新（中世5ステージ＆時代拡張土台・タイトル刷新・煽り口調吹き出し・群衆インフレ＆4段階進化・ボス3問知恵比べ＆逃亡/改心/挑発演出）
- [x] **ステップ 1.6**：[step01.6-polish-and-refactor.md](step01.6-polish-and-refactor.md) — 土台整理（`boss.ts`/`runnerScene.ts` 分割・`SPEC.md` 統合）＆ 全ジャンル問題文の口調統一
- [x] **ステップ 1.7**：[step01.7-weakness-and-opening.md](step01.7-weakness-and-opening.md) — 弱点突きボーナス（特定弱点 `×2 / ÷2`・ぜんぶ弱点 `×1.5 / ÷1.5`）＆ 開幕の反撃カットイン演出
- [x] **ステップ 1.8**：[step01.8-visual-and-boss-rebalance.md](step01.8-visual-and-boss-rebalance.md) — グラフィック大刷新（案C：デフォルメ駒×2D-HD風ライティング）＆ ボス戦白熱リバランス（相打ち・1撃上限踏ん張り・人数ベースダメージ・増減タメ演出）
- [x] **ステップ 1.9**：[step01.9-visual-assets.md](step01.9-visual-assets.md) — 専用イラスト素材（背景＆ボス5体 WebP）組み込み ＆ 構図（壁縞模様解消・文字収まり）・群衆存在感仕上げ
- [x] **ステップ 1.10**：[step01.10-crowd-gate-assets.md](step01.10-crowd-gate-assets.md) — 群衆（Lv1〜4）＆ 石造りアーチ門（青・オレンジ・金）専用スプライト組み込み
- [x] **ステップ 1.11**：[step01.11-slots-leader-fun.md](step01.11-slots-leader-fun.md) — 5枠セーブ・先頭リーダー＆名前呼び・集中モード・お遊び分野（ネットミーム／雑学＋解説リンク）・人数バッジ足元配置
- [x] **ステップ 1.12**：[step01.12-hero-boss-action.md](step01.12-hero-boss-action.md) — 勇者リーダー＆ボス攻撃モーション5種・ボス戦5秒制限＆スピード倍率（1.2〜0.8倍）・道中ダッシュ・選択肢2行折り返し
- [x] **ステップ 1.13**：[step01.13-cleanup-polish.md](step01.13-cleanup-polish.md) — Phase 1 総仕上げ（旧ベクター描画の大幅ダイエット・時代切り替えテーマ構造・突撃＆ラッパボタン・UI ポリッシュ）
- [x] **ステップ 1.14**：[step01.14-bugle-and-boss-timing.md](step01.14-bugle-and-boss-timing.md) — 専用進軍ラッパイラスト差し替え ＆ ボス突入・1問目表示タイミング修正
- [x] **ステップ 2.1**：[step02.1-road-gimmicks.md](step02.1-road-gimmicks.md) — Phase 2 開幕：道中アクションギミック（王宮衛兵隊・木柵／転がる大樽・はぐれ村人／まもりの盾）＆ 時代別ギミック土台
- [x] **ステップ 2.2**：[step02.2-fever-and-boss-climax.md](step02.2-fever-and-boss-climax.md) — 革命フィーバー（3連続正解＆障害物無敵粉砕）＆ ボス戦クライマックス強化（会心の論破・ボス本気必殺技）
- [x] **ステップ 2.2.1**：[step02.2.1-visibility-and-gimmick-pacing.md](step02.2.1-visibility-and-gimmick-pacing.md) — ゲート接近時の群衆透過 ＆ 道中ギミック＋1.5秒余裕時間調整
- [x] **ステップ 2.3**：[step02.3-revenge-questions.md](step02.3-revenge-questions.md) — リベンジ出題（間違えた問題への雪辱再戦・計算問題対応・成功ボーナス＋5人）＆ 設定画面 ON/OFF 切り替え
- [x] **ステップ 2.4a**：[step02.4a-grades-exam-foundation.md](step02.4a-grades-exam-foundation.md) — 全学年（小1〜中3）・受験対策（偏差値3段階）・背伸び設定（1学年上）・遅延読み込み土台 ＆ 計算自動生成大幅拡充
- [x] **ステップ 2.5**：[step02.5-sound-and-bgm.md](step02.5-sound-and-bgm.md) — サウンド全面実装（オーケストラ風 BGM・強化鼓動切迫・全 SE・ミュート＆個別設定）
- [x] **ステップ 2.6.1**：[step02.6.1-high-exam-questions.md](step02.6.1-high-exam-questions.md) — 問題データ大拡充① 高校受験 4 教科 ＆ 品質自動チェック強化
- [x] **ステップ 2.6.2**：[step02.6.2-jr-grades-questions.md](step02.6.2-jr-grades-questions.md) — 問題データ大拡充② 中学 1〜3 年 全 12 ファイル
- [x] **ステップ 2.6.3**：[step02.6.3-elem-grades-questions.md](step02.6.3-elem-grades-questions.md) — 問題データ大拡充③ 小学 1〜6 年 ＋ 中学受験 全 21 ファイル
- [x] **ステップ 2.6.4**：[step02.6.4-fun-questions.md](step02.6.4-fun-questions.md) — 問題データ大拡充④ お遊び（ネットミーム・雑学）健全ネタ拡充

### Phase 3（やり込み・エンドレス・新時代拡張）
- [x] **ステップ 3.0**：[step03.0-phase3-foundation.md](step03.0-phase3-foundation.md) — Phase 3 共通土台整備（累計戦績スキーマ v6 ＋ マルチワールド＆スキン動的アセット土台）
- [x] **ステップ 3.1**：[step03.1-records-and-boss-dex.md](step03.1-records-and-boss-dex.md) — 冒険の記録 ＆ ボス撃破図鑑（秘密の裏話）＆ ステージ順次解放
- [x] **ステップ 3.2**：[step03.2-rewards-skins-titles.md](step03.2-rewards-skins-titles.md) — ごほうびコレクション（中世中性リーダー着せ替え 6 種 ＋ 称号バッジ）
- [x] **ステップ 3.3**：[step03.3-endless-mode.md](step03.3-endless-mode.md) — エンドレスモード（道中 5 問＋ボス 1 体・任意凱旋＆精鋭引き継ぎ・連覇記録）
- [x] **ステップ 3.3.5**：[step03.3.5-debuffs-items-combo.md](step03.3.5-debuffs-items-combo.md) — バトル大進化（時代大将デバフ・ストックアイテム 10 種・相関合体＆改心援護）
- [x] **ステップ 3.4**：[step03.4-world2-ancient.md](step03.4-world2-ancient.md) — World 2「古代（砂漠帝国への逆襲）」追加 ＆ ワールド切替 UI・オリエンタル調 BGM・古代着せ替え 4 種

### Phase 4（さらなる時代拡張・やり込み＆土台強化）
- [x] **ステップ 4.1**：[step04.1-world3-myth.md](step04.1-world3-myth.md) — World 3「神話（天空と深淵の試練）」追加（アセット全 28 枚完備・神罰デバフ・神話 BGM・ペガサス騎乗含む着せ替え 4 種）
- [x] **ステップ 4.1.5**：[step04.1.5-phase4-debuffs-foundation.md](step04.1.5-phase4-debuffs-foundation.md) — Phase 4 後半（World 4〜8）共通土台整備（時代大将デバフ残り 5 種＝全 8 種完備・神話クリア称号）
- [x] **ステップ 4.2**：[step04.2-code-cleanup-refactor.md](step04.2-code-cleanup-refactor.md) — コード大掃除 ＆ 土台ダイエット（`main.ts`・`runnerScene.ts`・`bossBattle.ts`・`title.ts` 動作不変リファクタリング）
- [x] **ステップ 4.3**：[step04.3-daily-missions.md](step04.3-daily-missions.md) — 「🗓 今日のミッション（デイリー目標）」実装（初回タイトル派手オーバーレイ＋OKで通常タイトル＋きろくタブ再確認＋アイテム報酬）
- [x] **ステップ 4.3.5**：[step04.3.5-trial-name-and-assist-visuals.md](step04.3.5-trial-name-and-assist-visuals.md) — デバフ名「神の試練」変更 ＆ 合体技・助っ人「隣に並んで参戦」演出＆発生率アップ
- [x] **ステップ 4.4**：[step04.4-titles-and-review.md](step04.4-titles-and-review.md) — やり込み称号 8 種追加 ＆ リザルト「おしかった問題」ミニ復習強化（答えをかくす＆個別めくり）
- [x] **ステップ 4.5**：[step04.5-fun-genres-and-questions.md](step04.5-fun-genres-and-questions.md) — お遊び新ジャンル 2 種（いきもの／せかいのふしぎ）＆ 問題バンク 2 周目拡充
- [x] **ステップ 4.6**：[step04.6-world4-prehistoric.md](step04.6-world4-prehistoric.md) — World 4「原始（恐竜と火の時代）」追加（アセット全 28 枚完備・野生の咆哮デバフ・トライバル BGM・ちびティラノ騎乗含む着せ替え 4 種）
- [x] **ステップ 4.7**：[step04.7-world5-underground.md](step04.7-world5-underground.md) — World 5「地底（クリスタル地下帝国）」追加（アセット全 28 枚完備・暗闇デバフ・地底ファンタジー BGM・装甲モグラ騎乗含む着せ替え 4 種）
- [x] **ステップ 4.8**：[step04.8-world6-future.md](step04.8-world6-future.md) — World 6「未来（ネオン・メガシティ）」追加（アセット全 29 枚完備・ハッキングデバフ・シンセウェーブ BGM・ホバーバイク騎乗含む着せ替え 4 種）
- [x] **ステップ 4.9**：[step04.9-world7-space.md](step04.9-world7-space.md) — World 7「宇宙（銀河帝国からの解放）」追加（アセット全 29 枚完備・高重力デバフ・スペースオペラ BGM・ミニ UFO 騎乗含む着せ替え 4 種）
- [ ] **ステップ 4.10**：[step04.10-world8-chaos.md](step04.10-world8-chaos.md) — World 8 (EX)「カオス（ゆめの落書きワンダーランド）」追加（クレヨンタッチアセット全 29 枚完備・ゆめうつつデバフ・おもちゃ箱 BGM・虹の紙ヒコーキ騎乗含む着せ替え 4 種・全 8 時代制覇称号）

---

## Claude Code 向け共通ルール
- **着手時のステータス共有（必須）**：実装を始める前に、まず作業ブランチで本ファイル（および `docs/ROADMAP.md`）の該当タスクを `- [ ]` から **`- [-]`（実装中）** に変更してコミット・`git push` し、**Draft PR（下書き PR、またはタイトル先頭 `[WIP]` のオープン PR）** を作成すること。これにより企画ディレクター（Antigravity）が進行状況を検知し競合を回避する。
- 着手前に `CLAUDE.md`・`docs/SPEC.md`・`docs/UI_DESIGN.md` を必ず確認すること。
- 純粋ロジックは `src/core/` に分離し、Vitest の単体テストを追加すること。
- 実装完了時は `docs/SPEC.md`（および必要なら `docs/UI_DESIGN.md`）を更新し、本ファイルと `docs/ROADMAP.md` の該当タスクを **`- [x]`** に更新したうえで、`npm run typecheck` / `npm run test` / `npm run build` 成功 → PR マージ → GitHub Actions のデプロイ確認まで行うこと。
