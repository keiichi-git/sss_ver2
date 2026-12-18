# ステップ 4.9：World 7「宇宙（銀河帝国からの解放）」追加

## 目的
World 6 未来に続く第 7 の時代として、**World 7：宇宙「銀河帝国からの解放」** を追加する。
すでに **`public/assets/space/` に全 29 枚の専用透過 WebP アセットが完備済み**（PR #107）、さらに時代大将デバフ **「高重力（`highGravity`：左右のうごきが少し重くなる！）」** のロジック・操作フックもステップ 4.1.5 で実装済みのため、`src/data/worlds/future.ts` と同じデータ駆動構造でスムーズに追加できる。

---

## 1. 着手前ルール（必須）
- **前提**：PR #107（`public/assets/space/` 全 29 枚）およびステップ 4.8（World 6 未来）が `main` にマージ済みであることを確認すること。
- 着手前に作業ブランチ（例：`feat/step04-9-world7-space`）を作成し、`docs/tasks/README.md` と `docs/ROADMAP.md` の本ステップを `- [-]` にして commit / push し、Draft PR を作成すること。
- `CLAUDE.md`・`docs/SPEC.md`・`docs/WORLD_DESIGN.md`・`docs/FUTURE_WORLDS.md`・`docs/UI_DESIGN.md` を確認すること。
- 既存の `src/data/worlds/future.ts`・`src/data/bossRelations.ts`・`src/data/rewards.ts`・`src/audio/themes/future.ts` の設計に合わせること。

---

## 2. 実装仕様

### 2.1 World 7「宇宙」データ定義（`src/data/worlds/space.ts`・`src/data/worlds/index.ts`）
- `id: 'space'`、`name: '宇宙'`、`subtitle: '銀河帝国からの解放'`
- `bossDebuff: 'highGravity'`（銀河皇帝撃破後、次の挑戦に「高重力」を付与）
- `unlock: { requiresStageId: 'future-5', hint: '未来の「暴走マザーAI」をたおすと解放！' }`
- `ui: WorldUiTheme`：
  - `startLabel: 'いざ発進！'`
  - `dashLabel: 'ワープ'`、`dashIconSrc: 'icon-rocket.webp'`、`dashBonusLabel: '🚀ワープ'`
  - `feverLabel: 'ギャラクシーフィーバー！'`
  - `gimmickLabels`: `{ guard: '宇宙トルーパー', barricade: '隕石バリケード', barrel: '燃える隕石', villager: '迷子の宇宙飛行士', shield: 'プラズマ盾', treasure: '星雲の宝玉' }`
  - `assetDir: 'space'`、`bgmTheme: 'space'`
  - `atmosphere`: 満天の星空と虹色の星間ロード（`fallbackSkyTop: '#0F172A'`, `fallbackSkyBottom: '#4C1D95'`, `dustColor: 'rgba(192,132,252,0.45)'`, `moteColor: '#FDE047'`, `sunbeamColor: '224,231,255'`）
  - ※`public/assets/space/gimmick-treasure.webp` も用意済みのため、宝箱ギミックでワールド別アセットが読み込める場合は活用する。

#### 宇宙ボス 5 体（`stages`: `space-1`〜`space-5`）
※アセットは `public/assets/space/boss-{pirate,alien,admiral,princess,emperor}.webp` および `-atk.webp` が配置済み（3 体目は `admiral` ファイル名に注意）。
`prideHp` は未来よりほんの少し手応えアップ（目安：elem `145 / 170 / 200 / 235 / 275`、jr `150 / 175 / 205 / 240 / 280`。道中 5/7 正解で 2〜3 問撃破できるバランスをテスト保証）。

1. **`space-1`（アステロイド宙域）：宇宙海賊キャプテン**（`id: 'space-pirate'`, `visualKind: 'pirate'`, `winType: 'flee'`）
   - 称号：`銀河を荒らすレーザーサーベルの船長`
   - 登場煽り：`ヨーホー！{name}か？このアステロイド宙域を通るなら、知恵のお宝を置いていきな！`
   - 勝利（逃亡）：`うわっ！{name}、銀河いちばんの切れ者じゃねえか！ワープでずらかるぜー！`
   - 敗北（挑発）：`ガハハ！{name}、宇宙の海は甘くねえぞ！また勝負しに来な！`
   - 必殺技：`メテオ・プラズマ斬り！`／セリフ：`くらえ{name}！炎のレーザーサーベルを一閃だ！`
   - 秘密の裏話：`「じつは 宇宙船の ゆれに すこし 弱くて、ワープの まえには いつも 酔い止めキャンディを なめている。」`

2. **`space-2`（銀河税関）：星間官僚エイリアン**（`id: 'space-alien'`, `visualKind: 'alien'`, `winType: 'flee'`）
   - 称号：`ルールと書類にきびしい銀河税関長`
   - 登場煽り：`ストップ！{name}さんですね？銀河通行許可証のチェックと、知恵テストを受けてもらいます！`
   - 勝利（逃亡）：`なんと…全問パーフェクト！書類不備なしです！いそいで本部へ報告に戻りますー！`
   - 敗北（挑発）：`ピッ、不合格です{name}さん！記入もれを直して再提出してください！`
   - 必殺技：`ギャラクシー・ハンコ連打！`／セリフ：`却下却下！{name}さん、銀河ルールのお勉強です！`
   - 秘密の裏話：`「あたまの 2本の 触角は、じつは おいしい プリンを 見つけると うれしくて ピコピコ ゆれてしまう。」`

3. **`space-3`（ワープ防衛線）：ロボット艦長**（`id: 'space-admiral'`, `visualKind: 'admiral'`, `winType: 'reform'`）
   - 称号：`白銀マントをなびかせる銀河艦隊の司令官`
   - 登場煽り：`総員配置につけ！{name}、ワープ防衛線を突破するだけの知略があるか見せてもらおう！`
   - 勝利（改心）：`みごとな指揮だ{name}！銀河艦隊の誇りにかけて、これからはきみたちの味方となろう！`
   - 敗北（挑発）：`フッ、{name}。防衛線の突破はまだ早かったな！作戦を練り直してくるがよい！`
   - 必殺技：`ハイパー・ワープ砲撃！`／セリフ：`全艦一斉射撃！{name}、星の光の弾幕をくぐり抜けよ！`
   - 秘密の裏話：`「白い 提督マントが カッコよく 見えるように、宇宙船の 中で こっそり 扇風機を あてて ポーズを 練習している。」`

4. **`space-4`（星雲の宮殿）：高次元プリンセス**（`id: 'space-princess'`, `visualKind: 'princess'`, `winType: 'reform'`）
   - 称号：`土星の輪の冠を戴く星雲の姫君`
   - 登場煽り：`うふふ、{name}さんですね。星雲の宮殿へようこそ。星々の知恵比べにお付き合いくださる？`
   - 勝利（改心）：`まあ素敵！{name}さんの知恵は、どの銀河よりもきらめいていますわ。喜んで応援いたします！`
   - 敗北（挑発）：`あらあら、{name}さん。星のワルツに目が回ってしまったかしら？またいらしてね！`
   - 必殺技：`スターダスト・ワルツ！`／セリフ：`星くずよ舞い踊れ！{name}さん、銀河の魔法をどうぞ！`
   - 秘密の裏話：`「あたまの上に 浮かんでいる 土星の輪っかは、じつは 寝るとき 枕もとに そっと 置いて 充電している。」`

5. **`space-5`（銀河帝国玉座）：銀河皇帝**（`id: 'space-emperor'`, `visualKind: 'emperor'`, `winType: 'reform'`）
   - 称号：`無数の星々を統べる漆黒と黄金の覇王`
   - 登場煽り：`よくぞ銀河の果てまで来たな{name}！小さな星の知恵が、この銀河帝国に通用すると思うなよ！`
   - 勝利（改心）：`ばかな…小さな星々の知恵が集まれば、銀河すら動かす光となるのか！見事だ{name}！`
   - 敗北（挑発）：`フハハハ！銀河の玉座は永遠なり！何度でも星々をこえて挑んでくるがよい、{name}！`
   - 必殺技：`ビッグバン・ギャラクシー！`／セリフ：`星々よ集え！{name}、宇宙誕生の輝きをくらうがよい！`
   - 秘密の裏話：`「こわそうな 漆黒の カブトを かぶっているが、じつは 星空を ながめながら ココアを 飲むのが だいすき。」`

### 2.2 ボス固有攻撃エフェクト ＆ スペースオペラ BGM
- **攻撃エフェクト（`src/render/bosses/attacks.ts`）**：
  - レジストリへ 5 種追加：`pirate`（炎＆プラズマの赤いレーザー三日月斬撃）／`alien`（水色の銀河ハンコ＆ホログラム弾幕）／`admiral`（金＆青のツインスター・レーザー砲）／`princess`（ピンク＆紫のスターダスト渦と流れ星）／`emperor`（紫＆黄金のビッグバン星雲爆発波）。
- **壮大なスペースオペラ BGM（`src/audio/themes/space.ts`・`src/audio/themes/index.ts`）**：
  - 宇宙を駆ける壮大なブラスファンファーレ＋キラキラ星屑シンセ＋ティンパニで、タイトル／道中（ギャラクシーフィーバー転調）／ボス戦（銀河決戦オーケストラ）の `space` テーマを実装する。

### 2.3 宇宙リーダー着せ替え 4 種 ＆ 時代を超えたボス相関関係 ＆ クリア称号
- **宇宙リーダー着せ替え 4 種（`src/data/rewards.ts`、全素材 `public/assets/space/` 配置済み）**：
  - `space-ranger`（スペースレンジャー：`leader-skin-ranger.webp`、条件：宇宙 Stage 1 撃破）
  - `space-nebula`（星雲の旅人：`leader-skin-nebula.webp`、条件：宇宙 Stage 2 撃破）
  - `space-admiral`（銀河提督：`leader-skin-admiral.webp`、条件：宇宙 Stage 3 撃破）
  - `space-ufo-knight`（ミニ UFO に乗った銀河騎士：`leader-skin-ufo-knight.webp`、条件：宇宙の全 5 ボス撃破）
- **宇宙クリア称号（`src/data/rewards.ts`）**：`title-space-hero`（「銀河を駆ける英雄」、条件：宇宙の全 5 ボス撃破）
- **ボス相関関係（`src/data/bossRelations.ts` に追記）**：
  - 時代超え：
    - `future-ai` ⇄ `space-emperor`（超知能・銀河同盟）
    - `future-elite` ⇄ `space-alien`（カタカナ語＆書類チェック同盟）
    - `ancient-dancer` ⇄ `space-princess`（時空を超えたステージ衣装仲間）
    - `myth-hermes` ⇄ `space-pirate`（空と宇宙のスピード自慢コンビ）
    - `future-secbot` ⇄ `space-admiral`（カッチカチ装甲ガード隊）
  - 宇宙内：
    - `space-admiral` ⇄ `space-emperor`（銀河帝国フラッグシップ艦隊）
    - `space-princess` ⇄ `space-emperor`（星雲と玉座のロイヤル銀河タッグ）
- **解放祝福バナー**：未来 Stage 5（`future-5`）初撃破時のリザルト画面に **`🌍 新たな時代『宇宙：銀河帝国からの解放』が解放された！！`** を表示。

---

## 3. 単体テスト（Vitest）
- `tests/core/space.test.ts`：
  - World 7 `space` の 5 ステージ・ボス定義・`prideHp` 単調増加・バランスシミュレーション
  - `future-5` クリアで `space` が解放されること、宇宙 Stage 1〜5 の順次解放
  - `space-5`（銀河皇帝）撃破で `highGravity`（高重力）が付与されること
  - 宇宙着せ替え 4 種＆称号・相関ペアの合体援軍検索
- `tests/audio/sound-safe.test.ts`：`space` テーマ切替の安全動作

---

## 4. UI 検品 ＆ 完了条件
- PC 横画面・スマホ縦画面（390×844）でスクショ検品し、ワールド切替（7 時代・横スクロールや折り返し崩れがないこと）・宇宙背景・ミニ UFO 騎士装備時の表示・図鑑 7 時代表示に崩れがないことを確認すること。
- `npm run typecheck` / `npm run test` / `npm run build` すべて成功。
- `docs/SPEC.md`・`docs/UI_DESIGN.md` 更新、`docs/tasks/README.md`・`docs/ROADMAP.md` を `- [x]` に更新 → PR マージ → デプロイ確認。
