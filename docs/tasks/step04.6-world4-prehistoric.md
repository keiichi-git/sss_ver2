# ステップ 4.6：World 4「原始（恐竜と火の時代）」追加

## 目的
World 1 中世 → World 2 古代 → World 3 神話に続く第 4 の時代として、**World 4：原始「恐竜と火の時代」** を追加する。
すでに **`public/assets/prehistoric/` に全 28 枚の専用透過 WebP アセットが完備済み**、さらに時代大将デバフ **「野生の咆哮（`wildRoar`：道中の衛兵と障害物がパワーアップ）」** のロジックもステップ 4.1.5 で実装済みのため、`src/data/worlds/myth.ts` と同じデータ駆動構造でスムーズに追加できる。

---

## 1. 着手前ルール（必須）
- 着手前に作業ブランチ（例：`feat/step04-6-world4-prehistoric`）を作成し、`docs/tasks/README.md` と `docs/ROADMAP.md` の本ステップを `- [-]` にして commit / push し、Draft PR を作成すること。
- `CLAUDE.md`・`docs/SPEC.md`・`docs/WORLD_DESIGN.md`・`docs/FUTURE_WORLDS.md`・`docs/UI_DESIGN.md` を確認すること。
- 既存の `src/data/worlds/myth.ts`・`src/data/bossRelations.ts`・`src/data/rewards.ts`・`src/audio/themes/myth.ts` の設計に合わせること。

---

## 2. 実装仕様

### 2.1 World 4「原始」データ定義（`src/data/worlds/prehistoric.ts`・`src/data/worlds/index.ts`）
- `id: 'prehistoric'`、`name: '原始'`、`subtitle: '恐竜と火の時代'`
- `bossDebuff: 'wildRoar'`（ティラノ大酋長撃破後、次の挑戦に「野生の咆哮」を付与）
- `unlock: { requiresStageId: 'myth-5', hint: '神話の「天空の主神」をたおすと解放！' }`
- `ui: WorldUiTheme`：
  - `startLabel: 'いざ狩りへ！'`（または `'いざ進軍！'`）
  - `dashLabel: '猛突進'`、`dashIconSrc: 'icon-drum.webp'`、`dashBonusLabel: '🥁猛突進'`
  - `feverLabel: '原始フィーバー！'`
  - `gimmickLabels`: `{ guard: 'ラプトル衛兵', barricade: '骨バリケード', barrel: '火山の大岩', villager: '迷子の原始人', shield: 'アンモナイト盾', treasure: 'お宝袋' }`
  - `assetDir: 'prehistoric'`、`bgmTheme: 'prehistoric'`
  - `atmosphere`: 緑の原始ジャングル＆赤い火山の温かな日差し（`fallbackSkyTop: '#38BDF8'`, `fallbackSkyBottom: '#FDE68A'`, `dustColor: 'rgba(180,140,95,0.6)'`, `moteColor: '#FB923C'`, `sunbeamColor: '255,215,140'`）

#### 原始ボス 5 体（`stages`: `prehistoric-1`〜`prehistoric-5`）
※アセットは `public/assets/prehistoric/boss-{hunter,tamer,shaman,mammoth,tyranno}.webp` および `-atk.webp` が配置済み。
`prideHp` は神話よりほんの少し手応えアップ（目安：elem `130 / 155 / 180 / 210 / 245`、jr `135 / 160 / 190 / 220 / 250`。道中 5/7 正解で 2〜3 問撃破できるバランスをテスト保証）。

1. **`prehistoric-1`（石器の小道）：威張る石斧ハンター**（`id: 'prehistoric-hunter'`, `visualKind: 'hunter'`, `winType: 'flee'`）
   - 称号：`石斧じまんの荒くれハンター`
   - 登場煽り：`ウホッ！{name}か？ひ弱な連中が石器の小道を通れると思うなよ！`
   - 勝利（逃亡）：`ぐわっ、{name}の知恵のほうが石斧より硬いだと！？退散だー！`
   - 敗北（挑発）：`ガハハ！{name}、まだまだ鍛え方が足りんな！出直してこい！`
   - 必殺技：`岩砕き・大石斧スマッシュ！`／セリフ：`くらえ{name}！オレ自慢の石斧をうけてみろ！`
   - 秘密の裏話：`「じまんの石斧は じつは すごく重くて、だれも見ていないときに 両手でヨイショと もちあげている。」`

2. **`prehistoric-2`（シダの森）：恐竜調教師**（`id: 'prehistoric-tamer'`, `visualKind: 'tamer'`, `winType: 'flee'`）
   - 称号：`ちび恐竜を従える森の調教師`
   - 登場煽り：`ふふっ{name}、シダの森は恐竜たちの縄張りよ！知恵比べで追い返してあげる！`
   - 勝利（逃亡）：`まあっ…{name}に完敗なんて！ほらチビちゃん、いったん引きあげるわよ！`
   - 敗北（挑発）：`うふふ！{name}、うちのチビ恐竜のほうが賢いみたいね！`
   - 必殺技：`トリケラ・リーフチャージ！`／セリフ：`いくわよチビちゃん！{name}を吹き飛ばして！`
   - 秘密の裏話：`「相棒の ミニ・トリケラトプスには 毎日 3回 おなかを ナデナデしないと すねてしまうらしい。」`

3. **`prehistoric-3`（たき火の広場）：火のシャーマン長老**（`id: 'prehistoric-shaman'`, `visualKind: 'shaman'`, `winType: 'reform'`）
   - 称号：`聖なる炎を守る羽根飾り長老`
   - 登場煽り：`ほう{name}よ、聖なる火の知恵に挑むか？まだまだ青い若者には早いのう！`
   - 勝利（改心）：`おおっ…{name}の知恵は聖火よりも熱いな！見直したぞ、応援しよう！`
   - 敗北（挑発）：`フォッフォッフォ！{name}よ、炎のまえでじっくり考え直してくるがよい！`
   - 必殺技：`聖火・トーテムリング！`／セリフ：`燃え上がれ！{name}、太古の炎の知恵をくらえ！`
   - 秘密の裏話：`「じつは 頭のカラフルな羽根飾りが お気に入りすぎて、毎晩 1本ずつ くしで とかしている。」`

4. **`prehistoric-4`（氷河の谷）：マンモス族長**（`id: 'prehistoric-mammoth'`, `visualKind: 'mammoth'`, `winType: 'reform'`）
   - 称号：`大牙を掲げる氷河の豪傑`
   - 登場煽り：`おおっ{name}！この氷河の谷をこえる度胸と知恵があるか試してやろう！`
   - 勝利（改心）：`ガハハハ！みごとだ{name}！お前たちの知恵、マンモスよりでっかいぜ！`
   - 敗北（挑発）：`ガハハ！{name}、氷河の風に吹き飛ばされたな！また来いよ！`
   - 必殺技：`氷河砕き・マンモスクラブ！`／セリフ：`うなるぜ{name}！氷河いちばんの豪腕をくらえ！`
   - 秘密の裏話：`「もふもふの マンモス毛皮フードが あたたかすぎて、会議のとき いつも うとうとしてしまう。」`

5. **`prehistoric-5`（火山の頂）：ティラノ大酋長**（`id: 'prehistoric-tyranno'`, `visualKind: 'tyranno'`, `winType: 'reform'`）
   - 称号：`火山と恐竜を統べる原始の大王`
   - 登場煽り：`よくぞ火山の頂まで来たな{name}！だが原始の覇者たるオレの知恵はこえられん！`
   - 勝利（改心）：`うおおっ…{name}の知恵、噴火よりすさまじいぜ！まいった、これからは仲間だ！`
   - 敗北（挑発）：`ガハハハ！恐竜の王は負けねえ！何度でも挑んでこい、{name}！`
   - 必殺技：`大噴火・ティラノファイヤースピア！`／セリフ：`吠えろ火山！{name}、これが原始最強の一撃だ！`
   - 秘密の裏話：`「じつは 辛い食べものが すこしニガテで、火山クッキングのときは いつも 甘口を たのんでいる。」`

### 2.2 ボス固有攻撃エフェクト ＆ 原始トライバル・オーケストラ BGM
- **攻撃エフェクト（`src/render/bosses/attacks.ts`）**：
  - レジストリへ 5 種追加：`hunter`（石斧衝撃波＆飛散岩）／`tamer`（緑のリーフウィンド突進）／`shaman`（オレンジ炎のトーテムリング）／`mammoth`（氷青の氷河クラッシュ波）／`tyranno`（溶岩＆大噴火ファイヤーウェーブ）。
- **原始風オーケストラ BGM（`src/audio/themes/prehistoric.ts`・`src/audio/themes/index.ts`）**：
  - 力強いトライバル打楽器（ティンパニ＆タム連打）＋原始的な五音音階（ペンタトニック）の勇壮な金管＆ストリングスで、タイトル／道中（原始フィーバー転調）／ボス戦（本気＆鼓動切迫）の `prehistoric` テーマを実装する。

### 2.3 原始リーダー着せ替え 4 種 ＆ 時代を超えたボス相関関係 ＆ クリア称号
- **原始リーダー着せ替え 4 種（`src/data/rewards.ts`、全素材 `public/assets/prehistoric/` 配置済み）**：
  - `prehistoric-hunter`（原始ハンター：`leader-skin-hunter.webp`、条件：原始 Stage 1 撃破）
  - `prehistoric-shaman`（羽根飾りシャーマン：`leader-skin-shaman.webp`、条件：原始 Stage 3 撃破）
  - `prehistoric-mammoth`（マンモス毛皮の勇者：`leader-skin-mammoth.webp`、条件：原始 Stage 4 撃破）
  - `prehistoric-tyranno-knight`（ちびティラノに乗った原始騎士：`leader-skin-tyranno-knight.webp`、条件：原始の全 5 ボス撃破）
- **原始クリア称号（`src/data/rewards.ts`）**：`title-prehistoric-hero`（「原始の覇者」、条件：原始の全 5 ボス撃破）
- **ボス相関関係（`src/data/bossRelations.ts` に追記）**：
  - 時代超え：
    - `ancient-charioteer` ⇄ `prehistoric-hunter`（力こそパワー！突撃兄弟）
    - `prehistoric-shaman` ⇄ `myth-anubis`（儀式と天秤の神秘コンビ）
  - 原始内：
    - `prehistoric-hunter` ⇄ `prehistoric-tamer`（ジャングル狩猟＆恐竜タッグ）
    - `prehistoric-shaman` ⇄ `prehistoric-tyranno`（聖なる炎の部族タッグ）
    - `prehistoric-mammoth` ⇄ `prehistoric-tyranno`（氷河と火山の二大豪傑）
- **解放祝福バナー**：神話 Stage 5（`myth-5`）初撃破時のリザルト画面に **`🌍 新たな時代『原始：恐竜と火の時代』が解放された！！`** を表示。

---

## 3. 単体テスト（Vitest）
- `tests/core/prehistoric.test.ts`：
  - World 4 `prehistoric` の 5 ステージ・ボス定義・`prideHp` 単調増加・バランスシミュレーション
  - `myth-5` クリアで `prehistoric` が解放されること、原始 Stage 1〜5 の順次解放
  - `prehistoric-5`（ティラノ大酋長）撃破で `wildRoar`（野生の咆哮）が付与されること
  - 原始着せ替え 4 種＆称号・相関ペアの合体援軍検索
- `tests/audio/sound-safe.test.ts`：`prehistoric` テーマ切替の安全動作

---

## 4. UI 検品 ＆ 完了条件
- PC 横画面・スマホ縦画面（390×844）でスクショ検品し、ワールド切替（中世 ⇄ 古代 ⇄ 神話 ⇄ 原始）・原始背景・ちびティラノ騎士装備時のゲート透過・図鑑 4 時代表示に崩れがないことを確認すること。
- `npm run typecheck` / `npm run test` / `npm run build` すべて成功。
- `docs/SPEC.md`・`docs/UI_DESIGN.md` 更新、`docs/tasks/README.md`・`docs/ROADMAP.md` を `- [x]` に更新 → PR マージ → デプロイ確認。
