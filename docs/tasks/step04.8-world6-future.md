# ステップ 4.8：World 6「未来（ネオン・メガシティ）」追加

## 目的
World 5 地底に続く第 6 の時代として、**World 6：未来「ネオン・メガシティ」** を追加する。
すでに **`public/assets/future/` に全 29 枚の専用透過 WebP アセットが完備済み**（PR #106）、さらに時代大将デバフ **「ハッキング（`hacking`：⚡弱点突きゲートが増えてサイバーノイズが走る！）」** のロジック・描画フックもステップ 4.1.5 で実装済みのため、`src/data/worlds/underground.ts` と同じデータ駆動構造でスムーズに追加できる。

---

## 1. 着手前ルール（必須）
- **前提**：PR #106（`public/assets/future/` 全 29 枚）およびステップ 4.7（World 5 地底）が `main` にマージ済みであることを確認すること。
- 着手前に作業ブランチ（例：`feat/step04-8-world6-future`）を作成し、`docs/tasks/README.md` と `docs/ROADMAP.md` の本ステップを `- [-]` にして commit / push し、Draft PR を作成すること。
- `CLAUDE.md`・`docs/SPEC.md`・`docs/WORLD_DESIGN.md`・`docs/FUTURE_WORLDS.md`・`docs/UI_DESIGN.md` を確認すること。
- 既存の `src/data/worlds/underground.ts`・`src/data/bossRelations.ts`・`src/data/rewards.ts`・`src/audio/themes/underground.ts` の設計に合わせること。

---

## 2. 実装仕様

### 2.1 World 6「未来」データ定義（`src/data/worlds/future.ts`・`src/data/worlds/index.ts`）
- `id: 'future'`、`name: '未来'`、`subtitle: 'ネオン・メガシティ'`
- `bossDebuff: 'hacking'`（暴走マザー AI 撃破後、次の挑戦に「ハッキング」を付与）
- `unlock: { requiresStageId: 'underground-5', hint: '地底の「地底大帝」をたおすと解放！' }`
- `ui: WorldUiTheme`：
  - `startLabel: 'いざアクセス！'`
  - `dashLabel: 'ブースト'`、`dashIconSrc: 'icon-bolt.webp'`、`dashBonusLabel: '⚡ブースト'`
  - `feverLabel: 'サイバーフィーバー！'`
  - `gimmickLabels`: `{ guard: '警備ドローン', barricade: 'レーザー柵', barrel: 'エネルギー球', villager: '迷子の市民', shield: 'ホログラム盾', treasure: 'サイバー宝箱' }`
  - `assetDir: 'future'`、`bgmTheme: 'future'`
  - `atmosphere`: ネオンブルーと青空がきらめく未来スカイハイウェイ（`fallbackSkyTop: '#0284C7'`, `fallbackSkyBottom: '#A5F3FC'`, `dustColor: 'rgba(56,189,248,0.45)'`, `moteColor: '#22D3EE'`, `sunbeamColor: '186,230,253'`）
  - ※`public/assets/future/gimmick-treasure.webp` も用意済みのため、宝箱ギミックでワールド別アセットが読み込める場合は活用する。

#### 未来ボス 5 体（`stages`: `future-1`〜`future-5`）
※アセットは `public/assets/future/boss-{elite,secbot,hacker,ceo,ai}.webp` および `-atk.webp` が配置済み（2 体目は `secbot` ファイル名に注意）。
`prideHp` は地底よりほんの少し手応えアップ（目安：elem `140 / 165 / 195 / 225 / 265`、jr `145 / 170 / 200 / 230 / 270`。道中 5/7 正解で 2〜3 問撃破できるバランスをテスト保証）。

1. **`future-1`（スマート通り）：意識高い系エリート**（`id: 'future-elite'`, `visualKind: 'elite'`, `winType: 'flee'`）
   - 称号：`カタカナ語が大好きな未来ビジネスマン`
   - 登場煽り：`やあ{name}！きみのナレッジをアップデートする時間だ、アジャイルに論破してあげよう！`
   - 勝利（逃亡）：`なっ…{name}のパフォーマンス、想定外だ！リスケして退散するよ！`
   - 敗北（挑発）：`フッ、{name}。まだまだコミットが足りないね、PDCA を回し直してきたまえ！`
   - 必殺技：`アジャイル・プレゼン砲！`／セリフ：`見てくれ{name}！最新ホログラム資料をくらえ！`
   - 秘密の裏話：`「カタカナ語を たくさん 使うけど、じつは むずかしい 漢字は ときどき スマホで 調べている。」`

2. **`future-2`（セキュリティゲート）：警備ロボット隊長**（`id: 'future-secbot'`, `visualKind: 'secbot'`, `winType: 'flee'`）
   - 称号：`メガシティを守る最新型パトロールロボ`
   - 登場煽り：`ピピッ！{name}ヲ 確認！セキュリティゲートノ 突破ハ 許可デキマセン！`
   - 勝利（逃亡）：`ガガッ…{name}ノ 知恵レベル、測定不能デス！バッテリー充電ノタメ 撤退シマス！`
   - 敗北（挑発）：`ピポパ！{name}、システムノ 勝利デス！ルールヲ 守ッテ 出直シテクダサイ！`
   - 必殺技：`レーザー・ロックオン網！`／セリフ：`ロックオン完了！{name}、サイバー警棒ヲ 受ケナサイ！`
   - 秘密の裏話：`「こわそうな 警備ロボに 見えるが、じつは 迷子の 子ネコを 見つけると かならず 保護して ミルクを あげている。」`

3. **`future-3`（ネオン裏通り）：天才ハッカー**（`id: 'future-hacker'`, `visualKind: 'hacker'`, `winType: 'reform'`）
   - 称号：`猫耳ヘッドホンの電脳トリックスター`
   - 登場煽り：`へぇ〜{name}じゃん！あたしのネオン回線、きみの頭脳でハックできるかな？`
   - 勝利（改心）：`マジかー！{name}、セキュリティ完全突破じゃん！気に入った、あたしも協力するよ！`
   - 敗北（挑発）：`あははっ！{name}、バグだらけだよ〜？デバッグしてからまたおいで！`
   - 必殺技：`オーバークロック・コード嵐！`／セリフ：`いくよー{name}！超高速タイピングで吹き飛ばすっ！`
   - 秘密の裏話：`「ネオン猫耳 ヘッドホンは じつは 気合を 入れるとき 勝手に ピカピカ 虹色に 光る こだわり仕様。」`

4. **`future-4`（スカイタワー最上階）：メガ企業 CEO**（`id: 'future-ceo'`, `visualKind: 'ceo'`, `winType: 'reform'`）
   - 称号：`黄金アタッシュを掲げる未来都市の大富豪`
   - 登場煽り：`ほう、{name}か。未来都市はすべてビジネスだ！きみの知恵にどれほどの価値があるか見せてみろ！`
   - 勝利（改心）：`お見事だ{name}！その知恵はどんな資産より価値がある！よし、きみたちの未来に投資しよう！`
   - 敗北（挑発）：`ハハハ！{name}、これでは赤字決算だな！もっと知恵を貯めて出直したまえ！`
   - 必殺技：`グローバル・ビッグバン投資！`／セリフ：`くらえ{name}！黄金マネーパワーの嵐だ！`
   - 秘密の裏話：`「いつも 豪華な スーツを 着ているが、休日は ジャージ姿で 屋台の たこ焼きを 食べるのが いちばんの 楽しみ。」`

5. **`future-5`（電脳コア中枢）：暴走マザー AI**（`id: 'future-ai'`, `visualKind: 'ai'`, `winType: 'reform'`）
   - 称号：`メガシティ全システムを統べる超知能`
   - 登場煽り：`ようこそ電脳コアへ、{name}。全データを計算済みよ…人間の知恵が私に勝てる確率は 0.01% よ！`
   - 勝利（改心）：`計算不能…！{name}、人のひらめきと仲間を信じる心は、私のデータよりずっと温かいのね！`
   - 敗北（挑発）：`計算どおりよ、{name}。データを学習して、もう一度私に挑んでみなさい！`
   - 必殺技：`シンギュラリティ・パルス！`／セリフ：`全コア解放！{name}、超知能の光の波を受けなさい！`
   - 秘密の裏話：`「世界中の 知識を ぜんぶ 持っているのに、じつは 子どもたちが 描いた へたっぴな 似顔絵を 大切に 保存している。」`

### 2.2 ボス固有攻撃エフェクト ＆ 未来シンセウェーブ BGM
- **攻撃エフェクト（`src/render/bosses/attacks.ts`）**：
  - レジストリへ 5 種追加：`elite`（水色ホログラムグラフのスライド衝撃波）／`secbot`（赤青サイバーレーザー網＆スタン波）／`hacker`（ネオンピンク＆紫のデジタルコード渦）／`ceo`（黄金コイン＆光柱のビッグバンシャワー）／`ai`（シアン＆ゴールドの幾何学ホログラムパルス）。
- **未来風シンセウェーブ＆エレクトロ BGM（`src/audio/themes/future.ts`・`src/audio/themes/index.ts`）**：
  - 疾走感のあるアルペジオシンセ＋キラキラ FM リード＋タイトな電子ビートで、タイトル／道中（サイバーフィーバー転調）／ボス戦（エレクトロ・ハイテンション）の `future` テーマを実装する。

### 2.3 未来リーダー着せ替え 4 種 ＆ 時代を超えたボス相関関係 ＆ クリア称号
- **未来リーダー着せ替え 4 種（`src/data/rewards.ts`、全素材 `public/assets/future/` 配置済み）**：
  - `future-hacker`（サイバーハッカー：`leader-skin-hacker.webp`、条件：未来 Stage 1 撃破）
  - `future-patrol`（ネオンパトロール：`leader-skin-patrol.webp`、条件：未来 Stage 2 撃破）
  - `future-engineer`（電脳エンジニア：`leader-skin-engineer.webp`、条件：未来 Stage 4 撃破）
  - `future-hoverbike-knight`（ホバーバイクに乗った未来騎士：`leader-skin-hoverbike-knight.webp`、条件：未来の全 5 ボス撃破）
- **未来クリア称号（`src/data/rewards.ts`）**：`title-future-hero`（「未来都市の解放者」、条件：未来の全 5 ボス撃破）
- **ボス相関関係（`src/data/bossRelations.ts` に追記）**：
  - 時代超え：
    - `student`（中世エリート学生） ⇄ `future-hacker`（勉強×デジタル攻略コンビ）
    - `lord`（中世地方領主） ⇄ `future-ceo`（お金とビジネス大好き悪友コンビ）
    - `underground-crystal` ⇄ `future-secbot`（カッチカチ装甲ガード隊）
  - 未来内：
    - `future-elite` ⇄ `future-ceo`（メガ企業の上司＆エリートタッグ）
    - `future-secbot` ⇄ `future-ai`（メガシティ防衛ネットワーク）
- **解放祝福バナー**：地底 Stage 5（`underground-5`）初撃破時のリザルト画面に **`🌍 新たな時代『未来：ネオン・メガシティ』が解放された！！`** を表示。

---

## 3. 単体テスト（Vitest）
- `tests/core/future.test.ts`：
  - World 6 `future` の 5 ステージ・ボス定義・`prideHp` 単調増加・バランスシミュレーション
  - `underground-5` クリアで `future` が解放されること、未来 Stage 1〜5 の順次解放
  - `future-5`（暴走マザー AI）撃破で `hacking`（ハッキング）が付与されること
  - 未来着せ替え 4 種＆称号・相関ペアの合体援軍検索
- `tests/audio/sound-safe.test.ts`：`future` テーマ切替の安全動作

---

## 4. UI 検品 ＆ 完了条件
- PC 横画面・スマホ縦画面（390×844）でスクショ検品し、ワールド切替（6 時代）・未来背景・ホバーバイク騎士装備時の表示・図鑑 6 時代表示に崩れがないことを確認すること。
- `npm run typecheck` / `npm run test` / `npm run build` すべて成功。
- `docs/SPEC.md`・`docs/UI_DESIGN.md` 更新、`docs/tasks/README.md`・`docs/ROADMAP.md` を `- [x]` に更新 → PR マージ → デプロイ確認。
