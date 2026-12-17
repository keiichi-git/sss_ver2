# ステップ 4.1：World 3「神話（天空と深淵の試練）」追加

## 目的
Phase 4 の幕開けとして、**World 3：神話「天空と深淵の試練」**（ギリシャ × エジプト × 健全コミカルなクトゥルフ）を追加する。
すでに **`public/assets/myth/` に全 28 枚の専用透過 WebP アセットが完備済み**、さらに時代大将デバフ **「神罰（`divinePunishment`：次ステージの問題がすべて背伸び扱い）」** の純粋ロジックもステップ 3.3.5 で実装済みのため、World 2「古代」と同じデータ駆動構造でスムーズに追加できる。

---

## 1. 着手前ルール（必須）
- 着手前に作業ブランチ（例：`feat/step04-1-world3-myth`）を作成し、`docs/tasks/README.md` と `docs/ROADMAP.md` の本ステップを `- [-]` にして commit / push し、Draft PR を作成すること。
- `CLAUDE.md`・`docs/SPEC.md`・`docs/WORLD_DESIGN.md`・`docs/FUTURE_WORLDS.md`・`docs/UI_DESIGN.md` を確認すること。
- 既存の `src/data/worlds/ancient.ts`・`src/data/bossRelations.ts`・`src/data/rewards.ts`・`src/audio/themes/ancient.ts` の設計に合わせること。

---

## 2. 実装仕様

### 2.1 World 3「神話」データ定義（`src/data/worlds/myth.ts`・`src/data/worlds/index.ts`）
- `id: 'myth'`、`name: '神話'`、`subtitle: '天空と深淵の試練'`
- `bossDebuff: 'divinePunishment'`（天空の主神撃破後、次ステージの問題がすべて背伸び扱いになる固有デバフ **「神罰」** を付与）
- `unlock: { requiresStageId: 'ancient-5', hint: '古代の「黄金のファラオ」をたおすと解放！' }`
- `ui: WorldUiTheme`：
  - `startLabel: 'いざ昇天！'`（または `'いざ進軍！'`）
  - `dashLabel: '神速'`、`dashIconSrc: 'icon-wingbolt.webp'`、`dashBonusLabel: '⚡神速'`
  - `feverLabel: '神話フィーバー！'`
  - `gimmickLabels`: `{ guard: '黄金天界兵', barricade: '雷光結界', barrel: '黄金天球儀', villager: '旅の哲学者', shield: 'イージスの聖盾', treasure: 'お宝袋' }`
  - `assetDir: 'myth'`、`bgmTheme: 'myth'`
  - `atmosphere`: 天空の大理石＆黄金日差し（`fallbackSkyTop: '#38BDF8'`, `fallbackSkyBottom: '#F8FAFC'`, `dustColor: 'rgba(241,245,249,0.7)'`, `moteColor: '#FDE047'`, `sunbeamColor: '255,235,170'`）

#### 神話ボス 5 体（`stages`: `myth-1`〜`myth-5`）
※アセットは `public/assets/myth/boss-{hermes,anubis,athena,cthulhu,zeus}.webp` および `-atk.webp` が配置済み。
`prideHp` は古代よりほんの少し手応えアップ（目安：elem `125 / 150 / 175 / 205 / 240`、jr `130 / 155 / 185 / 215 / 245`。道中 5/7 正解で 2〜3 問撃破できるバランスをテスト保証）。

1. **`myth-1`（雲の門前）：翼の使者**（`id: 'myth-hermes'`, `visualKind: 'hermes'`, `winType: 'flee'`）
   - 称号：`音速のオリンポス伝令神`
   - 登場煽り：`おっと{name}、人間ごときが雲の門を通る気かい？ボクのスピードについてこられるかな！`
   - 勝利（逃亡）：`うわっ、{name}のひらめき速すぎーっ！羽根サンダルで退散だー！`
   - 敗北（挑発）：`ハハッ！{name}、遅い遅い！地上からやり直してきなよ！`
   - 必殺技：`音速ウイングストーム！`／セリフ：`目にも止まらぬぞ{name}！神速の風をくらえ！`
   - 秘密の裏話：`「じつは 羽根サンダルが 勝手に 走り出すことがあって、よく 雲のうえを 通りすぎてしまう。」`

2. **`myth-2`（太陽の審判場）：アヌビス審判官**（`id: 'myth-anubis'`, `visualKind: 'anubis'`, `winType: 'flee'`）
   - 称号：`黄金の天秤を司る冥界神`
   - 登場煽り：`止まれ{name}。お前の知恵の重さを、わが黄金の天秤にかけてやろう！`
   - 勝利（逃亡）：`なっ…{name}の知恵が天秤を振り切っただと！？審判やり直しだー！`
   - 敗北（挑発）：`フン、{name}の知恵は羽根より軽いな。出直してくるがよい！`
   - 必殺技：`審判の黄金天秤！`／セリフ：`覚悟せよ{name}！神々の天秤が真実を裁く！`
   - 秘密の裏話：`「じつは 毎朝 ピンと立った ジャッカル耳の お手入れに 1時間 かけているらしい。」`

3. **`myth-3`（知恵の神殿）：知恵の女神**（`id: 'myth-athena'`, `visualKind: 'athena'`, `winType: 'reform'`）
   - 称号：`フクロウを連れた知略の女神`
   - 登場煽り：`まあ{name}、知恵比べで私に挑むとは大胆ね。本物の叡智を見せてあげるわ！`
   - 勝利（改心）：`お見事よ{name}！人の知恵がここまで輝くとは…肩のフクロウも拍手しているわ！`
   - 敗北（挑発）：`ふふ、まだまだね{name}。知恵の道は一日にして成らずよ！`
   - 必殺技：`イージス・知恵の閃光！`／セリフ：`見切れるかしら{name}！女神の奥義を受けなさい！`
   - 秘密の裏話：`「肩に乗っている フクロウの方が、じつは 計算が すこしだけ 速いことは ヒミツらしい。」`

4. **`myth-4`（深淵の星門）：深淵の古き神**（`id: 'myth-cthulhu'`, `visualKind: 'cthulhu'`, `winType: 'reform'`）
   - 称号：`星海の古文書を愛する深淵神`
   - 登場煽り：`ふふふ{name}よ…人間のちっぽけな知恵など、星海の古文書の前では豆粒よ！`
   - 勝利（改心）：`おおっ…{name}の知恵、星の海より深いかも！？ぜひ古文書クラブに入らないかね！`
   - 敗北（挑発）：`ふぉっふぉっふぉ！{name}よ、まだまだ宇宙の真理には早かったな！`
   - 必殺技：`コズミック・星海ウェーブ！`／セリフ：`刮目せよ{name}！深淵の知識がうねるぞー！`
   - 秘密の裏話：`「じつは 眼鏡がくもるのが 悩みで、いつも マントのすそで こっそり 拭いている。」`

5. **`myth-5`（オリンポス玉座）：天空の主神**（`id: 'myth-zeus'`, `visualKind: 'zeus'`, `winType: 'reform'`）
   - 称号：`雷霆を統べるオリンポスの大王`
   - 登場煽り：`よくぞ天空玉座まで登りつめたな{name}！だが主神の知恵と雷を超えることはできぬ！`
   - 勝利（改心）：`ば、バカな…人の知恵が神をも超えただと！？…見事だ{name}、これからは人と神で学び合おう！`
   - 敗北（挑発）：`ハハハハ！天空の玉座は揺るがぬ！何度でも挑んでくるがよい、{name}！`
   - 必殺技：`神罰・アルティメットサンダー！`／セリフ：`ひれ伏せ{name}！オリンポス最強の雷をくらうがよい！`
   - 秘密の裏話：`「じつは 雷の杖を 握りしめすぎて、ときどき 立派な白ヒゲが 静電気で ボンバーになる。」`

### 2.2 ボス固有攻撃エフェクト ＆ 神話風オーケストラ BGM
- **攻撃エフェクト（`src/render/bosses/attacks.ts`）**：
  - レジストリへ 5 種追加：`hermes`（音速ウイングリング）／`anubis`（黄金天秤の衝撃波）／`athena`（エメラルド＆金のイージス閃光）／`cthulhu`（紫＆金の星海ギャラクシー波）／`zeus`（天空の黄金＆シアン落雷）。
- **神話風オーケストラ BGM（`src/audio/themes/myth.ts`・`src/audio/themes/index.ts`）**：
  - 荘厳で神々しいハープアルペジオ＋勇壮なストリングス＆金管ファンファーレで、タイトル／道中（神話フィーバー転調）／ボス戦（本気＆鼓動切迫）の `myth` テーマを実装する。

### 2.3 神話リーダー着せ替え 4 種 ＆ 時代を超えたボス相関関係
- **神話リーダー着せ替え 4 種（`src/data/rewards.ts`、全素材 `public/assets/myth/` 配置済み）**：
  - `myth-messenger`（翼のメッセンジャー：`leader-skin-messenger.webp`、条件：神話 Stage 1 撃破）
  - `myth-abyss`（星海の深淵ローブ：`leader-skin-abyss.webp`、条件：神話 Stage 4 撃破）
  - `myth-sage`（神話の大賢者：`leader-skin-sage.webp`、条件：神話 Stage 3 撃破）
  - `myth-pegasus-knight`（ペガサスに乗った天界騎士：`leader-skin-pegasus-knight.webp`、条件：神話の全 5 ボス撃破）
- **ボス相関関係（`src/data/bossRelations.ts` に追記）**：
  - 時代超え：
    - `king` ⇄ `myth-zeus`（玉座と王冠のビッグ3）
    - `ancient-pharaoh` ⇄ `myth-zeus`（玉座と王冠のビッグ3）
    - `ancient-scribe` ⇄ `myth-cthulhu`（禁断の古文書オタク仲間）
    - `ancient-queen` ⇄ `myth-athena`（美と知恵の女神会議）
    - `ancient-pharaoh` ⇄ `myth-anubis`（エジプトの旧友タッグ）
  - 神話内：
    - `myth-hermes` ⇄ `myth-zeus`（天空の伝令＆主神タッグ）
    - `myth-athena` ⇄ `myth-zeus`（オリンポスの知恵と雷タッグ）
- **解放祝福バナー**：古代 Stage 5（`ancient-5`）初撃破時のリザルト画面に **`🌍 新たな時代『神話：天空と深淵の試練』が解放された！！`** を表示。

---

## 3. 単体テスト（Vitest）
- `tests/core/myth.test.ts`（または `worlds.test.ts` 拡張）：
  - World 3 `myth` の 5 ステージ・ボス定義・`prideHp` 単調増加・バランスシミュレーション
  - `ancient-5` クリアで `myth` が解放されること、神話 Stage 1〜5 の順次解放
  - `myth-5`（天空の主神）撃破で `divinePunishment`（神罰：全問背伸び）が付与されること
  - 神話着せ替え 4 種の解放条件・神話相関ペアの合体援軍検索
- `tests/audio/sound-safe.test.ts`：`myth` テーマ切替の安全動作

---

## 4. UI 検品 ＆ 完了条件
- PC 横画面・スマホ縦画面（390×844）でスクショ検品し、ワールド切替（中世 ⇄ 古代 ⇄ 神話）・神話背景・ペガサス騎士装備時のゲート透過・図鑑 3 時代表示に崩れがないことを確認すること。
- `npm run typecheck` / `npm run test` / `npm run build` すべて成功。
- `docs/SPEC.md`・`docs/UI_DESIGN.md` 更新、`docs/tasks/README.md`・`docs/ROADMAP.md` を `- [x]` に更新 → PR マージ → デプロイ確認。
