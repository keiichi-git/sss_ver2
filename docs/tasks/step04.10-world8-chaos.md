# ステップ 4.10：World 8 (EX)「カオス（ゆめの落書きワンダーランド）」追加

## 目的
全 8 時代のグランドフィナーレとなるエクストラワールド、**World 8 (EX)：カオス「ゆめの落書きワンダーランド」** を追加する。
子どもがクレヨンや色鉛筆で画用紙に描いたような、ほのぼの＆シュールで楽しい夢の世界として、**`public/assets/chaos/` に全 29 枚の専用クレヨンタッチ透過 WebP アセットが完備済み**、さらに時代大将デバフ **「ゆめうつつ（`chaosDream`：過去 7 時代のデバフのどれかがランダムに発動！）」** のロジックもステップ 4.1.5 で実装済み、`gimmick-treasure.webp` のワールド別宝箱表示も PR #115 で対応済みのため、`src/data/worlds/space.ts` と同じデータ駆動構造でスムーズに追加できる。

---

## 1. 着手前ルール（必須）
- 着手前に作業ブランチ（例：`feat/step04-10-world8-chaos`）を作成し、`docs/tasks/README.md` と `docs/ROADMAP.md` の本ステップを `- [-]` にして commit / push し、Draft PR を作成すること。
- `CLAUDE.md`・`docs/SPEC.md`・`docs/WORLD_DESIGN.md`・`docs/FUTURE_WORLDS.md`・`docs/UI_DESIGN.md` を確認すること。
- 既存の `src/data/worlds/space.ts`・`src/data/bossRelations.ts`・`src/data/rewards.ts`・`src/audio/themes/space.ts` の設計に合わせること。

---

## 2. 実装仕様

### 2.1 World 8 (EX)「カオス」データ定義（`src/data/worlds/chaos.ts`・`src/data/worlds/index.ts`）
- `id: 'chaos'`、`name: 'EXカオス'`（または `'カオス'`）、`subtitle: 'ゆめの落書きワンダーランド'`
- `bossDebuff: 'chaosDream'`（夢の王様撃破後、次の挑戦に「ゆめうつつ」＝過去 7 時代デバフからランダム 1 種を付与）
- `unlock: { requiresStageId: 'space-5', hint: '宇宙の「銀河皇帝」をたおすと解放！' }`
- `ui: WorldUiTheme`：
  - `startLabel: 'ゆめの世界へ！'`
  - `dashLabel: 'びゅーん！'`、`dashIconSrc: 'icon-crayon.webp'`、`dashBonusLabel: '🖍️びゅーん！'`
  - `feverLabel: 'ゆめのフィーバー！'`
  - `gimmickLabels`: `{ guard: '落書き兵隊さん', barricade: '色えんぴつ柵', barrel: '巨大毛糸玉', villager: '落書きのともだち', shield: 'お星さまシール盾', treasure: '虹のプレゼント箱' }`
  - `assetDir: 'chaos'`、`bgmTheme: 'chaos'`
  - `atmosphere`: クレヨン画用紙のパステル虹空（`fallbackSkyTop: '#FEF3C7'`, `fallbackSkyBottom: '#FCE7F3'`, `dustColor: 'rgba(244,114,182,0.4)'`, `moteColor: '#FACC15'`, `sunbeamColor: '254,240,138'`）
  - ※`public/assets/chaos/gimmick-treasure.webp`（虹のプレゼント箱）も配置済みのため、PR #115 のワールド別宝箱アセット表示を適用すること。

#### カオスボス 5 体（`stages`: `chaos-1`〜`chaos-5`）
※アセットは `public/assets/chaos/boss-{catfish,blocks,rabbit,monster,dreamking}.webp` および `-atk.webp` が配置済み（4 体目は `monster` ファイル名に注意）。
`prideHp` は宇宙よりほんの少し手応えアップの最終 EX ステージ設定（目安：elem `150 / 175 / 205 / 240 / 285`、jr `155 / 180 / 210 / 245 / 290`。道中 5/7 正解で 2〜3 問撃破できるバランスをテスト保証）。

1. **`chaos-1`（クレヨン並木）：空飛ぶネコ魚**（`id: 'chaos-catfish'`, `visualKind: 'catfish'`, `winType: 'flee'`）
   - 称号：`虹の羽根で空を泳ぐ不思議なネコ魚`
   - 登場煽り：`にゃぽーん！{name}か？クレヨン並木で泳いでいるボクの邪魔をするにゃ！`
   - 勝利（逃亡）：`にゃぎゃっ！{name}、お魚よりピチピチな頭脳だにゃ！お空の海へ逃げるにゃー！`
   - 敗北（挑発）：`にゃふふっ！{name}、ねむたい夢に引きずりこまれちゃったにゃ！`
   - 必殺技：`にゃんこスプラッシュ！`／セリフ：`ぷしゅーっ！{name}、虹色お魚シャワーをあびるにゃ！`
   - 秘密の裏話：`「空を 飛んでいる ときは じつは お昼寝の 夢を見ていて、たまに 雲の上で 丸くなって 寝ている。」`

2. **`chaos-2`（つみきの広場）：つみき巨人**（`id: 'chaos-blocks'`, `visualKind: 'blocks'`, `winType: 'flee'`）
   - 称号：`赤・青・黄色のニコニコつみきタワー`
   - 登場煽り：`ガタンゴトン！{name}！つみきの広場でボクより高く知恵を積めるかな？`
   - 勝利（逃亡）：`ガラガラガッシャーン！{name}の知恵に崩されちゃった！つみき拾って帰るよー！`
   - 敗北（挑発）：`カチコチーン！{name}、バランスが足りなかったね！もう一回積んでおいで！`
   - 必殺技：`どっかんつみき崩し！`／セリフ：`いくよー{name}！カラフルつみきをぜんぶ投げるよー！`
   - 秘密の裏話：`「じつは いちばん上の 三角屋根の つみきが お気に入りで、すこしでも ズレると すぐ 鏡で なおしている。」`

3. **`chaos-3`（さかさま時計台）：さかさま時計ウサギ**（`id: 'chaos-rabbit'`, `visualKind: 'rabbit'`, `winType: 'reform'`）
   - 称号：`目覚まし時計を乗せたあわてん坊ウサギ`
   - 登場煽り：`チクタクチクタク！大変だ{name}！もうおやつの時間だよ、早く知恵比べを終わらせよう！`
   - 勝利（改心）：`ジリリリッ！すごーい{name}！時間どおりに大勝利だ！ボクも一緒に応援するよ！`
   - 敗北（挑発）：`チクタク！{name}、タイムオーバーだよ！目覚ましをセットしてまたおいで！`
   - 必殺技：`ジリリリ・タイムワープ！`／セリフ：`ジリリリリー！{name}、数字の嵐で目が回るよー！`
   - 秘密の裏話：`「あたまの上の 目覚まし時計は じつは 毎日 3時の おやつタイムに 鳴るように セットしてある。」`

4. **`chaos-4`（お菓子の雲）：クレヨン怪獣**（`id: 'chaos-monster'`, `visualKind: 'monster'`, `winType: 'reform'`）
   - 称号：`クッキーが大好きな虹色お絵かき怪獣`
   - 登場煽り：`ガオーッ！{name}！お菓子の雲のクッキーはボクのだぞ！知恵比べで守ってみせるガオ！`
   - 勝利（改心）：`がおーん！{name}、つよいし賢いガオ！仲良しのしるしにクッキー半分あげるガオ！`
   - 敗北（挑発）：`ガハハガオ！{name}、クッキーの匂いに気をとられたガオ？また遊ぼうガオ！`
   - 必殺技：`レインボー・ガオービーム！`／セリフ：`ガオーーーッ！{name}、虹色ぐるぐるビームをくらうガオ！`
   - 秘密の裏話：`「こわい 怪獣の ふりを しているが、じつは チョコチップクッキーを 食べるとき かならず 牛乳を そえている。」`

5. **`chaos-5`（お絵かきノートの王座）：夢の王様**（`id: 'chaos-dreamking'`, `visualKind: 'dreamking'`, `winType: 'reform'`）
   - 称号：`すべての時代をノートに描いた夢の王様`
   - 登場煽り：`ようこそお絵かきノートの王座へ、{name}！中世も宇宙も、ぜんぶボクのクレヨンで描いた夢の続きさ！さあ最後の知恵比べだ！`
   - 勝利（改心）：`わあぁっ…すごいよ{name}！キミの知恵と勇気は、ボクのクレヨンでも描ききれない最高の物語だ！ぜんぶの時代をクリアおめでとう！！`
   - 敗北（挑発）：`えへへっ！{name}、夢の世界はまだまだ奥が深いよ！もういちどページをめくって挑んでおいで！`
   - 必殺技：`にじいろラクガキ大爆発！`／セリフ：`えいっ！{name}、虹色クレヨンのフルパワーで世界を塗りかえちゃうぞ！`
   - 秘密の裏話：`「大きな 虹色クレヨンは じつは ちびっこだったころの 宝物で、短くなっても ずっと 大切に 使い続けている。」`

### 2.2 ボス固有攻撃エフェクト ＆ おもちゃ箱ファンタジー BGM
- **攻撃エフェクト（`src/render/bosses/attacks.ts`）**：
  - レジストリへ 5 種追加：`catfish`（虹色スプラッシュ＆飛び跳ねる小魚パーティクル）／`blocks`（赤青黄のカラフル積み木＆星シャワー）／`rabbit`（飛び交うカラフル数字＆目覚まし音波リング）／`monster`（虹色ぐるぐるトルネードビーム＆クッキー星）／`dreamking`（巨大虹色クレヨン軌跡のレインボーアーク爆発）。
- **おもちゃ箱＆クレヨン夢世界 BGM（`src/audio/themes/chaos.ts`・`src/audio/themes/index.ts`）**：
  - おもちゃのピアノ・鉄琴（グロッケン）・リコーダー風の跳ねる可愛いメロディ＆楽しい行進リズムで、タイトル／道中（ゆめのフィーバー転調）／ボス戦（ハチャメチャ大合奏）の `chaos` テーマを実装する。

### 2.3 カオスリーダー着せ替え 4 種 ＆ 時代を超えたボス相関関係 ＆ 全 8 時代グランド称号
- **カオスリーダー着せ替え 4 種（`src/data/rewards.ts`、全素材 `public/assets/chaos/` 配置済み）**：
  - `chaos-doodle`（お絵かき勇者：`leader-skin-doodle.webp`、条件：EX カオス Stage 1 撃破）
  - `chaos-pajama`（パジャマ勇者：`leader-skin-pajama.webp`、条件：EX カオス Stage 2 撃破）
  - `chaos-onesie`（レインボー怪獣きぐるみ：`leader-skin-onesie.webp`、条件：EX カオス Stage 4 撃破）
  - `chaos-plane-knight`（虹の紙ヒコーキに乗った夢の騎士：`leader-skin-plane-knight.webp`、条件：EX カオスの全 5 ボス撃破）
- **クリア称号（`src/data/rewards.ts`）**：
  - `title-chaos-hero`（「お絵かき世界の伝説」、条件：EX カオスの全 5 ボス撃破）
  - `title-all-worlds-master`（「全8時代を制した知恵の大英雄」、条件：全 8 ワールド全 40 ステージ制覇）
- **ボス相関関係（`src/data/bossRelations.ts` に追記）**：
  - 時代超え：
    - `chaos-dreamking` ⇄ `king`（お絵かきノートの創造主！？）
    - `chaos-dreamking` ⇄ `myth-zeus`（お絵かきノートの創造主！？）
    - `prehistoric-tamer` ⇄ `chaos-monster`（恐竜＆怪獣ペット自慢仲間）
    - `underground-mole` ⇄ `chaos-blocks`（掘る＆積み上げる建築コンビ）
    - `chaos-rabbit` ⇄ `myth-hermes`（時間に追われる最速ライバル）
    - `chaos-catfish` ⇄ `prince`（中世の王族：ひみつのネコ好き癒やしコンビ）
  - カオス内：
    - `chaos-blocks` ⇄ `chaos-dreamking`（つみきとクレヨンの夢アトリエ）
    - `chaos-monster` ⇄ `chaos-dreamking`（お菓子の雲のなかよしタッグ）
- **解放祝福バナー**：宇宙 Stage 5（`space-5`）初撃破時のリザルト画面に **`🌈 エクストラ時代『EXカオス：ゆめの落書きワンダーランド』が解放された！！`** を表示。

---

## 3. 単体テスト（Vitest）
- `tests/core/chaos.test.ts`：
  - World 8 `chaos` の 5 ステージ・ボス定義・`prideHp` 単調増加・バランスシミュレーション
  - `space-5` クリアで `chaos` が解放されること、カオス Stage 1〜5 の順次解放
  - `chaos-5`（夢の王様）撃破で `chaosDream`（ゆめうつつ）が付与されること
  - カオス着せ替え 4 種＆2 称号・相関ペアの合体援軍検索
- `tests/audio/sound-safe.test.ts`：`chaos` テーマ切替の安全動作

---

## 4. UI 検品 ＆ 完了条件
- PC 横画面・スマホ縦画面（390×844）でスクショ検品し、ワールド切替（全 8 時代のタブ／チップが崩れず操作しやすいこと）・カオス背景・虹の紙ヒコーキ騎士装備時の表示・図鑑全 8 時代（全 40 ボス）表示に崩れがないことを確認すること。
- `npm run typecheck` / `npm run test` / `npm run build` すべて成功。
- `docs/SPEC.md`・`docs/UI_DESIGN.md` 更新、`docs/tasks/README.md`・`docs/ROADMAP.md` を `- [x]` に更新 → PR マージ → デプロイ確認。
