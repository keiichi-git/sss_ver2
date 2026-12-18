# ステップ 4.7：World 5「地底（クリスタル地下帝国）」追加

## 目的
World 4 原始に続く第 5 の時代として、**World 5：地底「クリスタル地下帝国」** を追加する。
すでに **`public/assets/underground/` に全 28 枚の専用透過 WebP アセットが完備済み**（PR #107）、さらに時代大将デバフ **「暗闇（`darkness`：ゲートの文字は近づかないと見えない！光をたよりに進め！）」** のロジック・描画フックもステップ 4.1.5 で実装済みのため、`src/data/worlds/prehistoric.ts` と同じデータ駆動構造でスムーズに追加できる。

---

## 1. 着手前ルール（必須）
- **前提**：PR #107（`public/assets/underground/` 全 28 枚）が `main` にマージ済みであることを確認すること。
- 着手前に作業ブランチ（例：`feat/step04-7-world5-underground`）を作成し、`docs/tasks/README.md` と `docs/ROADMAP.md` の本ステップを `- [-]` にして commit / push し、Draft PR を作成すること。
- `CLAUDE.md`・`docs/SPEC.md`・`docs/WORLD_DESIGN.md`・`docs/FUTURE_WORLDS.md`・`docs/UI_DESIGN.md` を確認すること。
- 既存の `src/data/worlds/prehistoric.ts`・`src/data/bossRelations.ts`・`src/data/rewards.ts`・`src/audio/themes/prehistoric.ts` の設計に合わせること。

---

## 2. 実装仕様

### 2.1 World 5「地底」データ定義（`src/data/worlds/underground.ts`・`src/data/worlds/index.ts`）
- `id: 'underground'`、`name: '地底'`、`subtitle: 'クリスタル地下帝国'`
- `bossDebuff: 'darkness'`（地底大帝撃破後、次の挑戦に「暗闇」を付与）
- `unlock: { requiresStageId: 'prehistoric-5', hint: '原始の「ティラノ大酋長」をたおすと解放！' }`
- `ui: WorldUiTheme`：
  - `startLabel: 'いざ探検へ！'`
  - `dashLabel: 'ドリル'`、`dashIconSrc: 'icon-pickaxe.webp'`、`dashBonusLabel: '⛏️ドリル'`
  - `feverLabel: 'クリスタルフィーバー！'`
  - `gimmickLabels`: `{ guard: 'クリスタルゴーレム', barricade: '水晶バリケード', barrel: '巨大ジオード', villager: '迷子の探検家', shield: 'ランタンの盾', treasure: '宝石箱' }`
  - `assetDir: 'underground'`、`bgmTheme: 'underground'`
  - `atmosphere`: 青紫とエメラルドがきらめく神秘的な地底洞窟（`fallbackSkyTop: '#1E1B4B'`, `fallbackSkyBottom: '#312E81'`, `dustColor: 'rgba(139,92,246,0.45)'`, `moteColor: '#38BDF8'`, `sunbeamColor: '165,243,252'`）

#### 地底ボス 5 体（`stages`: `underground-1`〜`underground-5`）
※アセットは `public/assets/underground/boss-{mole,mushroom,crystal,magma,emperor}.webp` および `-atk.webp` が配置済み（4 体目は `magma` ファイル名に注意）。
`prideHp` は原始よりほんの少し手応えアップ（目安：elem `135 / 160 / 190 / 220 / 255`、jr `140 / 165 / 195 / 225 / 260`。道中 5/7 正解で 2〜3 問撃破できるバランスをテスト保証）。

1. **`underground-1`（鉱山トンネル）：モグラ鉱山長**（`id: 'underground-mole'`, `visualKind: 'mole'`, `winType: 'flee'`）
   - 称号：`黄金のつるはしを振るう鉱山の親方`
   - 登場煽り：`もぐっ！{name}か？この鉱山トンネルはワシが掘った自慢の道だ、かんたんには通さんぞ！`
   - 勝利（逃亡）：`もぐわっ！{name}の知恵、ダイヤモンドより硬いぞ！？穴を掘って退散だー！`
   - 敗北（挑発）：`もぐっふっふ！{name}、まだまだ掘り下げが足りんな！また来いよ！`
   - 必殺技：`メガドリル・トンネル突破！`／セリフ：`いくぞ{name}！黄金つるはしのフルスイングをくらえ！`
   - 秘密の裏話：`「じつは まぶしい光が ちょっとニガテで、地上に出るときは いつも サングラスを かけている。」`

2. **`underground-2`（光るキノコ林）：キノコ賢者**（`id: 'underground-mushroom'`, `visualKind: 'mushroom'`, `winType: 'flee'`）
   - 称号：`光る胞子を研究するキノコ林の賢者`
   - 登場煽り：`あら{name}、光るキノコ林へようこそ。わたしの不思議な胞子クイズ、解けるかしら？`
   - 勝利（逃亡）：`まあっ…{name}のひらめき、光るキノコよりまぶしいわ！研究ノートをまとめて退散ね！`
   - 敗北（挑発）：`ふふっ、{name}ったら胞子に迷っちゃったみたいね。また挑戦してね！`
   - 必殺技：`キラキラ胞子イリュージョン！`／セリフ：`くるくる舞え！{name}、光の胞子につつまれなさい！`
   - 秘密の裏話：`「あたまの キノコ帽子は じつは 暗やみで ほんのり光るので、夜に 読書するとき すごく べんりらしい。」`

3. **`underground-3`（宝石の回廊）：クリスタル騎士**（`id: 'underground-crystal'`, `visualKind: 'crystal'`, `winType: 'reform'`）
   - 称号：`透き通る水晶鎧の守護騎士`
   - 登場煽り：`止まれ{name}！宝石の回廊を守るこのクリスタル騎士の剣、知恵で受け止められるか！`
   - 勝利（改心）：`みごとだ{name}！お前の澄んだ知恵は、どんな宝石よりも美しい！味方になろう！`
   - 敗北（挑発）：`ふっ、{name}よ。クリスタルのように曇りなき頭脳を磨いて出直してこい！`
   - 必殺技：`プリズム・クリスタル斬り！`／セリフ：`閃け水晶剣！{name}、七色の斬撃を受けてみよ！`
   - 秘密の裏話：`「ピカピカの 水晶ヨロイを たもつため、毎朝 30分 かけて 専用クロスで みがきあげている。」`

4. **`underground-4`（マグマ鍛冶場）：マグマ鍛冶王**（`id: 'underground-magma'`, `visualKind: 'magma'`, `winType: 'reform'`）
   - 称号：`灼熱ハンマーを振るう地底の名匠`
   - 登場煽り：`ガハハ！{name}、マグマ鍛冶場の熱気に耐えられるか？お前の知恵を鍛え直してやるぜ！`
   - 勝利（改心）：`うおおっ！{name}の知恵はマグマよりアツいな！最高の傑作だ、ワシも応援するぜ！`
   - 敗北（挑発）：`ガハハ！{name}、まだまだ鉄がやわらかいぜ！もう一度ハンマーで叩き直しだ！`
   - 必殺技：`マグマ・ギガハンマー！`／セリフ：`うなれ灼熱！{name}、魂こめた一撃をくらえー！`
   - 秘密の裏話：`「ながい オレンジ色の ヒゲを 三つ編みに するのは じつは すごく器用で、5分で しあげられる。」`

5. **`underground-5`（地底玉座）：地底大帝**（`id: 'underground-emperor'`, `visualKind: 'emperor'`, `winType: 'reform'`）
   - 称号：`クリスタル地下帝国を統べる大皇帝`
   - 登場煽り：`よくぞ地底玉座までたどり着いたな{name}！だが深き大地の叡智を統べる余は超えられぬ！`
   - 勝利（改心）：`なんと…地上の小さな知恵が、地底帝国を照らす光になるとは！あっぱれだ{name}！`
   - 敗北（挑発）：`フハハハ！地底の深淵はそうたやすく攻略できぬ！何度でも挑むがよい、{name}！`
   - 必殺技：`エンペラー・クリスタルノヴァ！`／セリフ：`輝け宝石玉座！{name}、帝国最大の閃光をうけよ！`
   - 秘密の裏話：`「宝石コレクションが だいすきだが、じつは いちばんの 宝物は 子どものころ ひろった まん丸の 小石らしい。」`

### 2.2 ボス固有攻撃エフェクト ＆ 地底ファンタジー BGM
- **攻撃エフェクト（`src/render/bosses/attacks.ts`）**：
  - レジストリへ 5 種追加：`mole`（黄金つるはしの岩砕きスパーク波）／`mushroom`（ピンク＆シアンのキラキラ胞子渦）／`crystal`（水色プリズム水晶の十字斬撃）／`magma`（溶岩ハンマーの灼熱ショックウェーブ）／`emperor`（紫＆黄金のクリスタルノヴァ放射光）。
- **地底風ファンタジー BGM（`src/audio/themes/underground.ts`・`src/audio/themes/index.ts`）**：
  - 神秘的なマリンバ・クリスタルベルの高音アルペジオ＋重厚な低音ベース＆パーカッションで、タイトル／道中（クリスタルフィーバー転調）／ボス戦（重厚＆切迫）の `underground` テーマを実装する。

### 2.3 地底リーダー着せ替え 4 種 ＆ 時代を超えたボス相関関係 ＆ クリア称号
- **地底リーダー着せ替え 4 種（`src/data/rewards.ts`、全素材 `public/assets/underground/` 配置済み）**：
  - `underground-explorer`（地底探検家：`leader-skin-explorer.webp`、条件：地底 Stage 1 撃破）
  - `underground-mushroom`（光るキノコ魔導士：`leader-skin-mushroom.webp`、条件：地底 Stage 2 撃破）
  - `underground-crystal`（クリスタル聖騎士：`leader-skin-crystal.webp`、条件：地底 Stage 3 撃破）
  - `underground-mole-knight`（装甲モグラに乗った地底騎士：`leader-skin-mole-knight.webp`、条件：地底の全 5 ボス撃破）
- **地底クリア称号（`src/data/rewards.ts`）**：`title-underground-hero`（「地底帝国の光」、条件：地底の全 5 ボス撃破）
- **ボス相関関係（`src/data/bossRelations.ts` に追記）**：
  - 時代超え：
    - `prehistoric-tyranno` ⇄ `underground-emperor`（大地の覇者コンビ）
    - `myth-cthulhu` ⇄ `underground-mushroom`（丸メガネの不思議研究仲間）
    - `prehistoric-mammoth` ⇄ `underground-magma`（氷と炎のもふもふヒゲ親方コンビ）
  - 地底内：
    - `underground-mole` ⇄ `underground-magma`（鉱山と鍛冶場の職人タッグ）
    - `underground-crystal` ⇄ `underground-emperor`（クリスタル帝国ロイヤルガード）
- **解放祝福バナー**：原始 Stage 5（`prehistoric-5`）初撃破時のリザルト画面に **`🌍 新たな時代『地底：クリスタル地下帝国』が解放された！！`** を表示。

---

## 3. 単体テスト（Vitest）
- `tests/core/underground.test.ts`：
  - World 5 `underground` の 5 ステージ・ボス定義・`prideHp` 単調増加・バランスシミュレーション
  - `prehistoric-5` クリアで `underground` が解放されること、地底 Stage 1〜5 の順次解放
  - `underground-5`（地底大帝）撃破で `darkness`（暗闇）が付与されること
  - 地底着せ替え 4 種＆称号・相関ペアの合体援軍検索
- `tests/audio/sound-safe.test.ts`：`underground` テーマ切替の安全動作

---

## 4. UI 検品 ＆ 完了条件
- PC 横画面・スマホ縦画面（390×844）でスクショ検品し、ワールド切替（5 時代）・地底背景・装甲モグラ騎士装備時の表示・図鑑 5 時代表示に崩れがないことを確認すること。
- `npm run typecheck` / `npm run test` / `npm run build` すべて成功。
- `docs/SPEC.md`・`docs/UI_DESIGN.md` 更新、`docs/tasks/README.md`・`docs/ROADMAP.md` を `- [x]` に更新 → PR マージ → デプロイ確認。
