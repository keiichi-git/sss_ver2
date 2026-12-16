# ステップ 3.4：World 2「古代（砂漠帝国への逆襲）」追加 ＆ ワールド切替 UI

## 目的
『モブラッシュ！』初の時代拡張として **World 2：古代「砂漠帝国への逆襲」** を追加する。
中世 Stage 5「国王」を撃破すると新時代がアンロックされ、タイトルの切替バーで「中世」と「古代」をシームレスに行き来でき、背景・ボス 5 体・群衆・ゲート・ギミック・BGM・ごほうび着せ替えがすべて古代テーマへ切り替わる体験を実現する。

---

## 1. 着手前ルール（必須）
- 着手前に作業ブランチ（例：`feat/step03-4-world2-ancient`）を作成し、`docs/tasks/README.md` と `docs/ROADMAP.md` の本ステップを `- [-]` にして commit / push し、Draft PR を作成すること。
- `CLAUDE.md`・`docs/SPEC.md`・`docs/WORLD_DESIGN.md`（§9・§10・§11）・`docs/UI_DESIGN.md` を確認すること。
- **アセットの安全なフォールバック**：`public/assets/ancient/` には専用 WebP 素材（`bg-road.webp` ほか）を順次配置する。未配置の画像がある場合もクラッシュせず既存フォールバック（プレースホルダー／中世標準リーダー等）で完全に動作すること。

---

## 2. 実装仕様

### 2.1 World 2「古代」データ定義（`src/data/worlds/ancient.ts`・`src/data/worlds/index.ts`）
- `id: 'ancient'`、`name: '古代'`、`subtitle: '砂漠帝国への逆襲'`
- `ui: WorldUiTheme`：
  - `startLabel: 'いざ進軍！'`
  - `dashLabel: '疾風'`、`dashIconSrc: 'icon-horn.webp'`、`dashBonusLabel: '📯疾風'`
  - `feverLabel: '太陽フィーバー！'`
  - `gimmickLabels`: `{ guard: 'アヌビス衛兵', barricade: '古代石壁', barrel: '巨大石球', villager: '砂漠の旅人', shield: 'ホルスの護符' }`
  - `assetDir: 'ancient'`、`bgmTheme: 'ancient'`
  - `atmosphere`: 黄金の砂漠＆青空（`fallbackSkyTop: '#38BDF8'`, `fallbackSkyBottom: '#FDE68A'`, `dustColor: 'rgba(234,195,120,0.6)'`, `moteColor: '#FDE047'`, `sunbeamColor: '255,215,120'`）

#### 古代ボス 5 体（`stages`: `ancient-1`〜`ancient-5`）
`prideHp` は中世よりほんの少し手応えアップ（目安：elem `120 / 145 / 170 / 200 / 235`、jr `125 / 150 / 180 / 210 / 240`。道中 5/7 正解で 2〜3 問撃破できるバランスをテスト保証）。

1. **`ancient-1`（パピルス通り）：エリート書記官**（`id: 'ancient-scribe'`, `visualKind: 'scribe'`, `winType: 'flee'`）
   - 称号：`王宮パピルス院の秀才`
   - 登場煽り：`フン！{name}ごときがパピルス通りを通る気か？象形文字も読めんくせに！`
   - 勝利（逃亡）：`なっ…{name}に書記官のプライドが論破されただと！？巻物をまとめて退散だー！`
   - 敗北（挑発）：`ハハハ！やはり{name}には早すぎたようだな！砂漠で出直してきな！`
   - 必殺技：`千巻パピルスストーム！`／セリフ：`なめるな{name}！これが王宮書記の知識の嵐だ！`
   - 秘密の裏話：`「じつは じぶんの書いた 象形文字を ときどき 読めなくなって こっそり書きなおしている。」`

2. **`ancient-2`（スフィンクス関所）：砂漠の戦車隊長**（`id: 'ancient-charioteer'`, `visualKind: 'charioteer'`, `winType: 'flee'`）
   - 称号：`熱砂のチャリオット将軍`
   - 登場煽り：`止まれ{name}！わが戦車隊の関所を無知な群れが通れると思うなよ！`
   - 勝利（逃亡）：`ぐわっ！戦車より速い知恵だと！？{name}、おぼえてろー！`
   - 敗北（挑発）：`ガハハ！{name}の群れなど砂煙と消えるがよい！`
   - 必殺技：`熱砂チャリオット突進！`／セリフ：`吹き飛べ{name}！砂漠最速の突撃をくらえ！`
   - 秘密の裏話：`「じつは 戦車に のりすぎると すぐ 乗り物よい するので、こっそり 酔い止めハーブを かんでいる。」`

3. **`ancient-3`（太陽の宮廷）：宮廷の踊り子**（`id: 'ancient-dancer'`, `visualKind: 'dancer'`, `winType: 'reform'`）
   - 称号：`砂漠一のスター踊り子`
   - 登場煽り：`あらあら{name}、砂まみれの群れですこと！リズムも知恵も足りませんわよ？`
   - 勝利（改心）：`まあっ…{name}たちの息ぴったりな知恵、見事ですわ！私も応援しますわね！`
   - 敗北（挑発）：`うふふ！{name}、ステップも答えもズレズレですわよ？`
   - 必殺技：`黄金リボンの大旋風！`／セリフ：`見とれていてはダメよ{name}！太陽の舞をうけてみなさい！`
   - 秘密の裏話：`「じつは まいにち 3時間 鏡の前で 決めポーズの れんしゅうを かかさない努力家。」`

4. **`ancient-4`（王家の回廊）：気高き女王**（`id: 'ancient-queen'`, `visualKind: 'queen'`, `winType: 'reform'`）
   - 称号：`ナイルを統べる知略の女王`
   - 登場煽り：`よくぞ王家の回廊まで来たわね{name}。でも本物の教養は、そう簡単には超えられないわ！`
   - 勝利（改心）：`みごとね{name}…。民にこれほどの輝きがあるなら、この国の未来も明るいわね！`
   - 敗北（挑発）：`ふふ、まだまだね{name}。ファラオに会うのは百年早いわ！`
   - 必殺技：`黄金コブラの砂嵐！`／セリフ：`覚悟なさい{name}！女王の本気をお見せするわ！`
   - 秘密の裏話：`「じまんの 宝石よりも、じつは オアシスの 甘いイチジクを 食べているときが いちばん幸せ。」`

5. **`ancient-5`（大ピラミッド王座）：黄金のファラオ**（`id: 'ancient-pharaoh'`, `visualKind: 'pharaoh'`, `winType: 'reform'`）
   - 称号：`太陽の子・絶対皇帝`
   - 登場煽り：`よくぞ大ピラミッドまで来たな{name}！だが太陽の子たる余の知恵に勝てると思うなよ！`
   - 勝利（改心）：`ば、バカな…民の知恵が太陽よりもまぶしいとは！…まいった、これからは皆で帝国を築こう！`
   - 敗北（挑発）：`ハハハハ！永遠のピラミッドは揺るがぬ！何度でも挑んでくるがよい、{name}！`
   - 必殺技：`ピラミッド神罰サンダー！`／セリフ：`ひれ伏せ{name}！三千年の知恵の雷をくらうがよい！`
   - 秘密の裏話：`「黄金の仮面が ピカピカすぎて、ときどき じぶんの顔が 太陽に反射して まぶしいらしい。」`

### 2.2 ワールド解放 ＆ タイトルのワールド切替 UI
- **解放ルール（純粋ロジック `src/core/progression.ts`）**：
  - World 1 `medieval`：初期解放。
  - World 2 `ancient`：**中世 Stage 5（`medieval-5`）を 1 回以上クリア（学年横断）で解放！**
  - 中世 Stage 5 を初撃破したリザルト画面で **`🌍 新たな時代『古代：砂漠帝国への逆襲』が解放された！！`** の祝福バナーを表示する。
- **タイトル画面のワールド切替バー（引き算配置）**：
  - `.map-head` をスリムなワールド切替バー **`[ ◀ ] 中世：王都への逆襲 [ ▶ ]`** に拡張する（縦スペースを増やさずスマホ縦画面を守る）。
  - 未解放のワールドへ切り替えたときは、ステージ一覧にロック表示＋ヒント **`🔒 中世の「国王」をたおすと解放！`** を出し、出陣ボタンを無効化する。
  - ワールドを切り替えると、**タイトル背景のデモ（`bg-road.webp`・空気感・群衆）とタイトル BGM がその時代のものへ即座に切り替わる**！

### 2.3 ボス固有攻撃エフェクト ＆ オリエンタル調オーケストラ BGM
- **固有攻撃エフェクト（`src/render/bosses/attacks.ts`）**：
  - ステップ 3.0 の攻撃レジストリへ 5 種を登録：`scribe`（巻物ストーム）／`charioteer`（砂塵突進）／`dancer`（黄金リボン旋風）／`queen`（黄金砂嵐）／`pharaoh`（ピラミッド黄金雷）。
- **オリエンタル調オーケストラ BGM（`src/audio/themes/ancient.ts`・`src/audio/themes/index.ts`）**：
  - 中世と同じオーケストラ・シンフォニック Web Audio 合成を使い、アラビア音階（ハーモニックマイナー／フリジアン系）・打楽器リズム・金管＆ストリングスで、タイトル／道中（太陽フィーバー転調）／ボス戦（本気＆鼓動切迫）の古代テーマを実装する。

### 2.4 図鑑・エンドレス・古代リーダー着せ替え 4 種の連動
- **ボス図鑑**：ワールド見出しごとに「中世（5 体）」「古代（5 体）」が自動表示される。
- **エンドレスモード**：古代が解放済みなら、選択中ワールドのボス 5 体がループ（または 6 戦目以降に古代ボスも登場するオールスター連戦）として連動。
- **古代リーダー着せ替え 4 種（すべて中性デザイン、`src/data/rewards.ts`）**：
  - `ancient-traveler`（砂漠の旅人：`leader-skin-traveler.webp`、条件：古代 Stage 1 撃破）
  - `ancient-priest`（星読みの古代神官：`leader-skin-priest.webp`、条件：古代 Stage 3 撃破）
  - `ancient-pharaoh`（黄金ファラオの装束：`leader-skin-pharaoh.webp`、条件：古代 Stage 5 ファラオ撃破）
  - `ancient-camel-knight`（ラクダに乗った砂漠の騎士：`leader-skin-camel-knight.webp`、条件：古代の全 5 ボス撃破）
- **ステップ 3.3.5 連動（古代固有デバフ ＆ 時代を超えた相関合体）**：
  - `ANCIENT.bossDebuff = 'curse'`（黄金のファラオ撃破で次ステージの制限時間がすべて **0.9 倍** になる固有デバフ「呪い」を付与）。
  - `src/data/bossRelations.ts` に **中世×古代の時代を超えた相関ペア 5 組＋古代内 3 組** を登録し、ボス戦での合体攻撃／変わり身援軍＆図鑑タグを解禁する：
    1. `elite-student` ⇄ `ancient-scribe`（時空のガリ勉・文通仲間）
    2. `local-lord` ⇄ `ancient-charioteer`（強欲＆豪快の悪友コンビ）
    3. `noble` ⇄ `ancient-queen`（美意識バチバチの扇子ライバル）
    4. `royal-prince` ⇄ `ancient-dancer`（ひみつの推し＆スター関係）
    5. `king` ⇄ `ancient-pharaoh`（玉座を背負う好敵手）
    6. 古代内：`ancient-queen` ⇄ `ancient-pharaoh`（砂漠帝国の王室タッグ）／`ancient-dancer` ⇄ `ancient-queen`（宮廷の華・師弟コンビ）／`ancient-scribe` ⇄ `ancient-charioteer`（頭脳とパワーの凸凹コンビ）

---

## 3. 単体テスト（Vitest）
- `tests/core/worlds.test.ts`：World 2 `ancient` の 5 ステージ・ボス定義・`prideHp` 単調増加・バランスシミュレーション（道中 5/7 正解で 2〜3 問撃破可能）。
- `tests/core/progression.test.ts`：中世 Stage 5 クリアで `ancient` が解放されること、古代 Stage 1〜5 の順次解放。
- `tests/audio/sound-safe.test.ts`：`ancient` テーマ切替時に AudioContext 不在でも安全に動作すること。

---

## 4. UI 検品 ＆ 完了条件
- PC 横画面・スマホ縦画面（390×844）でスクショ検品し、ワールド切替バー・古代背景・古代ボス戦・図鑑 2 時代表示のレイアウト崩れがないことを確認すること。
- `npm run typecheck` / `npm run test` / `npm run build` すべて成功。
- `docs/SPEC.md`・`docs/UI_DESIGN.md` 更新、`docs/tasks/README.md`・`docs/ROADMAP.md` を `- [x]` に更新 → PR マージ → デプロイ確認。
