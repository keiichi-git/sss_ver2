# SPEC — モブラッシュ！ 〜知恵の大逆襲〜 仕様書

このドキュメントは現在の実装仕様の正（Single Source of Truth）です。ステップ 1.6 で、旧「まなしゅー」時代の記述を整理し 1 本に統合しました。
新機能や仕様変更を実装した際は、Claude Code 側で必ず本ファイルを最新化してください（世界観は `WORLD_DESIGN.md`、画面は `UI_DESIGN.md`、計画は `ROADMAP.md`）。

---

## 1. ゲーム概要
- **タイトル**：モブラッシュ！ 〜知恵の大逆襲〜
- **基本方針**：「遊びが主役、勉強は手段」。学校・試験・教材っぽい演出や文言を避け、「見下してくるエリートや国王を、名もなき群衆が知恵をつけて論破・下克上する」ワクワク感を最優先にする。
- **ジャンル**：2 択クイズ × 群衆ランナー（*Count Masters: Stickman Games* 参考。外観・名称・素材は独自）
- **動作環境**：PC ブラウザ / スマートフォンブラウザ（GitHub Pages 配信）
- **技術スタック**：TypeScript + Vite + Vitest + HTML5 Canvas 2D（奥行きパース付き 2D 描画、外部アセットなし）

---

## 2. ゲームフロー

1. **タイトル画面**：難易度（コース）・ジャンル・ステージを選んで「スタート」。
2. **プレイ画面（ランナー）**：道中ゲート 7 問で群衆を増やし、ボスの城門で 3 問の知恵比べを行う。
3. **リザルト画面**：勝敗・ランク・残存人数・最大コンボ・前回からの分野別変化・おしかった問題メモ。「もう1回」「次のステージ」ですぐ再挑戦できる。

### 2.1 構成
- 1 プレイ＝ **道中ゲート 7 問（`ROAD_GATE_COUNT`）＋ ボス知恵比べ 3 問（`BOSS_QUESTION_COUNT`）＝ 全 10 問**。`questions[0..6]` が道中、`[7..9]` がボス戦。
- hard 難度の位置（`HARD_GATE_INDEXES`）＝ index `3`・`6`（道中 4・7 問目＝⚡ボーナスゲート）と `9`（ボス戦 3 問目。ボス戦では ×2 は無く通常問題と同じ扱い）。
- 難易度＝コース：`elem4`＝`みならい`（hint `小4めやす`）、`jr3`＝`たつじん`（hint `中学めやす`）。ジャンルの内部 ID は教科名（保存互換）、`ミックス`＝表示 `ぜんぶ`。表示ラベルは `src/data/genres.ts`（`GENRE_LABELS`。算数/数学＝`かず`、漢字＝`ことば`、理科＝`ふしぎ`、社会＝`せかい`、英語＝`えいご`）。
- 時代／ステージ／ボスは `src/data/worlds/`（`WorldDef` / `StageDef` / `BossDef`、型は `core/types.ts`）。World 1 `medieval` は 5 ステージ（`medieval-1`〜`medieval-5`、`WORLD_DESIGN.md` §3 準拠）。`worlds/index.ts` に `WORLDS`, `DEFAULT_WORLD`, `getStage(id)`, `nextStage(id)`（最終なら null）, `ALL_STAGES` がある。

### 2.2 群衆とゲート（`src/core/game.ts`）
- 初期人数 `10`、上限 `CROWD_CAP = 500`（描画の人型は最大 80 体、人数バッジに正確な数を表示）。
- 通常ゲート正解：`+15 + min(combo,5)*2`（combo は今回の正解を含む連続数。最大 +25）。不正解：`-8`、combo=0。
- ⚡弱点突きボーナスゲート（道中の hard＝index 3・6）。`GameState.weakness`（プレイヤーが選んだ弱点。内部 ID は従来の genre。`ミックス`＝「ぜんぶ弱点」）で倍率が変わる：
  - 特定の弱点（`weakness !== MIX_GENRE`）：正解 `crowd = min(500, crowd*2)`、不正解 `crowd = floor(crowd/2)`。
  - ぜんぶ弱点（`weakness === MIX_GENRE`）：正解 `crowd = min(500, round(crowd*1.5))`、不正解 `crowd = floor(crowd/1.5)`。
  - 不正解は combo=0。元の人数が 1 のとき結果 0 でゲームオーバー、2 以上なら最低 1 人残る。
  - `createGame(course, questions, stage, weakness = MIX_GENRE)`。`bonusMultiplier(weakness)` は 2 / 1.5 を返す。
  - `GateResult` は `multiplied`（ボーナスゲートの正解）に加え、ボーナスゲート通過時のみ `multiplier`（2 / 1.5）と `bonusLabel`（正解 `×2!!`・`×1.5!!`／不正解 `÷2...`・`÷1.5...`）を持つ（通常ゲートは `multiplier=null`・`bonusLabel=null`）。
- 人数 `<= 0` で `phase='gameover'`・rank `C`・crowd `0`。道中 7 問を終えて生存していれば `phase='bossBattle'`。
- 知恵レベル：`wisdomLevelFor(correctCount)`＝ 0〜1 問 Lv1 ／ 2〜3 問 Lv2 ／ 4〜5 問 Lv3 ／ 6 問以上 Lv4。不正解で下がらない（`correctCount` は道中＋ボス戦の累計）。知恵レベルの役割は「見た目進化」＋「相打ち損耗の軽減（守り）」。`clashLossRate(level)`＝ Lv1 0.30 / Lv2 0.24 / Lv3 0.18 / Lv4 0.12。
- 報酬ラベル `gateRewardLabel(q, roadIndex?, weakness = MIX_GENRE)`：通常 `+15〜`、特定弱点のボーナス `⚡弱点 ×2 / ÷2！`、ぜんぶ弱点のボーナス `⚡弱点 ×1.5 / ÷1.5！`（左右共通。正誤情報を含めない）。
- **ゲートの見た目ルール（重要）**：通過前は左右ゲートを中立色にして、色で正誤が分からないようにする。⚡ゲートは左右ともゴールド枠で区別する（答えは判別不可）。正誤は通過した瞬間のエフェクトで伝える（正解＝緑フラッシュ＋`+N!`／`×2!!`、不正解＝赤フラッシュ＋弾け飛び）。

### 2.2.1 開幕カットインと弱点 UI（ステップ 1.7）
- ステージ開始直後（`RunnerScene.start`）に約 2.3 秒の開幕カットイン（`render/opening.ts` の `OpeningCutin`、phase `opening`）。前半 1.1 秒：ボスが大きく登場し `BossDef.openingLine` で見下す。後半：群衆が拳を突き上げ `BossDef.rallyLine`（例「俺たちの知恵を舐めるな！！」）を叫ぶ。終了後そのままランナー開始。
- スキップ：画面タップ／クリック／`Space`／`Enter`（`InputSource.onTap`）で即スキップ。右下に「タップでスキップ ▶」を控えめに表示。
- ⚡弱点突きゲート接近時の吹き出し上段は `BossDef.weaknessLine`（`{w}`＝弱点の表示名 例「かず」）／ぜんぶ弱点は `allWeaknessLine`。リボンは `⚡弱点突き ×2 / ÷2！`（ぜんぶ弱点は `×1.5 / ÷1.5`）。通過演出：正解 `×2!!` / `×1.5!!`（紙吹雪）、不正解 `÷2...` / `÷1.5...`（赤フラッシュ＋大シェイク＋弾け飛び）。
- 設定モーダル：ラベル `にがて（弱点）`、チップ `ぜんぶ弱点`＋各教科、倍率ガイド 1 行。タイトルのサマリーは `みならい・弱点:かず` 形式。弱点は保存データの `lastSelection.genre` をそのまま使う（スキーマ変更なし）。

### 2.3 ボス知恵比べ（`answerBossQuestion(state, side): BossAnswerResult`）
- `phase==='bossBattle'` のときのみ作用。`questions[gateIndex]`（7,8,9）を解決し `gateIndex+1`。
- 正解（突撃＝相打ち）：combo+1・correctCount+1・知恵レベル更新後、`rawDamage = crowd`（人数＝攻撃力、裏倍率なし）。1 撃上限 `cap = ceil(bossMaxHp * BOSS_SINGLE_HIT_CAP_RATIO(0.5))`、`damage = min(rawDamage, cap)`。`capped = rawDamage > cap && 撃つ前の bossHp > cap`（ボス踏ん張り演出用）。`bossHp = max(0, bossHp-damage)`。相打ち損耗 `crowdLost = min(crowd-1, max(3, floor(crowd * clashLossRate(新レベル))))`、`crowd = max(1, crowd-crowdLost)`（撃破時も最低 1 人生存）。`bossHp<=0` で即 `phase='cleared'`・`outcome='win'`・rank＝`calcRank(損耗後の crowd)`。
- 不正解（ボスの反撃）：`crowdLost = min(crowd, max(5, floor(crowd*0.30)))`。`crowd<=0` で gameover。`capped=false`。
- `BossAnswerResult` は `damage` / `crowdLost` / `capped` を常に返す。
- 3 問終えて `bossHp>0` なら `gameover`・`outcome='lose'`（crowd は生存人数のまま、rank `C`）。
- `calcRank(remaining)`：`>=150` S、`>=70` A、`>=1` B、それ以外 C。
- `createGame(course, questions, stage: StageDef)`：`bossHp = bossMaxHp = stage.boss.prideHp[course]`、`stageId = stage.id`、`wisdomLevel=1`、`correctCount=0`。
- 決着演出：勝利は `winType`（`flee`＝逃亡／`reform`＝改心）、敗北は挑発。ボス表情は `taunt` / `smug` / `hurt` / `lose`。
- バランス目標（シミュレーションテストで保証）：Stage 1〜5 の `prideHp` は単調増加（目安 120→280）。道中 5/7 正解（hard は正解）でボス戦の最初の 2 問正解なら撃破できる。道中で人数が増えず（4/7 未満）ボス全問不正解なら必ず敗北。ステージが上がるほど難しい。

---

## 3. 出題仕様（見破り防止）

### 3.1 コースと教科
- **みならい（`elem4`）**：小 1〜小 4 の既習範囲のみ。ジャンル：ミックス／算数／漢字／理科／社会。
- **たつじん（`jr3`）**：中 1〜中 3 の全範囲。ジャンル：ミックス／数学／英語／理科／社会／漢字。

### 3.2 ハイブリッド出題
1. **計算系（算数・数学）＝ プログラム自動生成**：毎回ランダム生成。ハズレ選択肢は符号ミス・繰り上がりミス・±1〜2・桁違いなどよくある計算ミスで、正解と重複しない。因数分解・二次方程式の解は昇順の正規形で出題（順序違いが実質正解になるのを防止）。
2. **知識系（英語・漢字・理科・社会）＝ 静的データ（`src/data/grades/<学年>/`（学年別・遅延読み込み。ステップ 2.4a））**：各問題は `prompt`（1 行、**20 文字以内**、敵の煽り吹き出しに映える軽快なクイズ口調：「〜はどれ？」「〜のはだれ？」「〜、わかる？」）、`correct`（超短文）、`distractors`（紛らわしい誤答 2〜4 個）、`difficulty`（`normal`｜`hard`）、`subject`、`topic` を持つ。
3. **見破り防止**：正解の左右はランダム／ダミーは `distractors` から毎回抽選／1 プレイ内で同じ問題 ID を重複させない。
4. **弱点（にがて）**：`buildQuestionSet(course, weakness, bank, rng)`。`weakness===ミックス`（ぜんぶ弱点）なら全 10 問を全教科ミックス均等。特定の弱点のときは、⚡弱点突きゲート（index 3, 6）だけ必ずその教科（hard 優先 → 同教科 normal → 自動生成の順にフォールバック）、道中通常ゲート（0,1,2,4,5）とボス戦（7,8,9）は全教科ミックス。
5. ミックスは教科を均等に割り当て。バンク不足時は同教科別難度 → 他教科 → 自動生成の順にフォールバック。

---

## 4. 保存と「前回からの変化点」

- 保存はプレイ完了時（クリア・ゲームオーバー問わず）。キー `manashoo.save`（互換のため継続）、`schemaVersion: 3`（5 枠セーブ）。
- `SaveData = { schemaVersion: 3, activeSlot, slots: (SaveSlot|null)[5] }`、`SaveSlot = { name, lastSelection: {course, genre, stageId, focusMode}|null, clearedStages: Record<CourseId,string[]>, history }`。コース別に latest / previous を保持。v1/v2 は枠 0（名前 `リーダー`）へ自動移行。壊れた JSON・範囲外 activeSlot は最初の有効枠へフォールバック（全枠 null なら枠 0 を生成）。名前は最大 10 文字・空はデフォルト名。`recordPlay` `setLastSelection` `markStageCleared` などはアクティブ枠にだけ作用する。
- `parseSave` は v1 を **クラッシュせず v2 へ移行**（stageId＝`medieval-1`、clearedStages＝空、history 引き継ぎ）。壊れたデータは `emptySave()`。
- `markStageCleared` / `isStageCleared` / `nextUnclearedStage` / `setLastSelection` は `core/save.ts`。`summarizeGame` は `stageId`・`wisdomLevel` を PlayResult に入れる。
- 前回比較（純粋ロジック `src/core/history.ts`）：同コースの前回と分野（`subject`/`topic`）別正答率を比べ、`↗ +XX%` / `↘ -XX%` / `→ ±0%` / `NEW` をリザルトに表示。全体正答率・残存人数の前回比も出す。

---

## 5. 操作
- **タッチ**：画面上のどこでも左右ドラッグで群衆が追従。ボス戦は HUD の 2 択ボタンをタップ。
- **PC**：マウスドラッグ／`←` `→`／`A` `D`。ボス戦も同じキーで選択。タイトル・リザルトは クリック／タップ／`Enter`／`Space`。

---

## 6. アーキテクチャ
- `src/core/`：純粋 TypeScript ロジック（DOM / Canvas / localStorage 非依存・Vitest 対象）。型の契約は `types.ts`。`rng` `generator` `questions` `game` `history` `save`。
- `src/data/`：コース／ジャンル定義・問題データ（`elem4/`, `jr3/`）・時代ワールド（`worlds/`）。
- `src/input/`：タッチ・マウス・キーボードを抽象化。
- `src/storage/`：`localStorage` の薄いラッパー（破損データはフォールバック）。
- `src/ui/`：タイトル・HUD・リザルト（DOM）。
- `src/render/`：Canvas 2D 描画。
  - `runnerScene.ts`：道中進行（ゲート接近・通過判定・群衆追従）と全体オーケストレーション。`BattleHost` を実装し、ボス戦を `BossBattle` に委譲。Phase 2 の SE フック（ゲート通過＝`passGate`、進化＝`levelUpFx`、ボス被弾・勝利＝`BossBattle`）はここと下記に集約。
  - `bossBattle.ts`：ボス戦の演出状態（登場 → 知恵比べ 3 問 → 突撃／反撃 → 逃亡・改心・挑発決着）。
  - `boss.ts`：ボス描画の公開窓口（`drawBoss` / `drawBossHead` / 型）。`bosses/common.ts`（`BossExpr`・`BossDraw`・描画ヘルパー・`BossEra` 型）、`bosses/index.ts`（時代レジストリ `ERAS` と共通の顔・胴体・ディスパッチ）、`bosses/medieval.ts`（中世 5 体の個性）。**新しい時代は `bosses/<era>.ts` を足して `ERAS` に 1 行登録するだけ**。
  - `bossIcon.ts`（DOM 用ミニ顔アイコン、`bossIconDataUrl(kind, size)`）、`titleScene.ts`（`TitleBackdrop`）、`crowd.ts` `gates.ts` `background.ts` `effects.ts` `view.ts` `hudInfo.ts`（HUD 契約 `HudInfo` / `RunnerCallbacks`）。
- `src/main.ts`：エントリ（ゲームループ・`dt = min(rawDt, 0.05)` クランプ・各モジュール接続）。描画解像度は `min(devicePixelRatio, 2)`。キャンバスは `touch-action: none` / `user-select: none`。

## 補遺：ステップ 1.8 の見た目と演出
- 群衆は「◯の頭＋逆三角マント＋太い濃い輪郭線(#1E293B)＋2トーン陰影」のデフォルメ駒（`render/crowd.ts`）。知恵 Lv1〜4 で衣装が進化（Lv4 は王冠＋金のオーラ）。足元に右下へ落ち影、走行中は土埃。ボス 5 体も同じ輪郭・陰影・落ち影で統一（`render/bosses/`）。
- 背景（`render/background.ts`）はオフスクリーンキャッシュ（空・遠景・地面・光の筋）。石畳・石壁・かがり火・光の粒。ゲート（`render/gates.ts`）は石造りアーチ＋発光ポータル（左=シアン／右=オレンジ／⚡=ゴールド、色で正誤は分からない）。
- 人数増減のタメ（`runnerScene.ts` `startTame`）：増加＝0.09 秒（⚡は 0.16 秒）光が集まる→解放で湧き出し・バッジ弾み。減少＝0.10 秒（⚡÷・ボス反撃は 0.16 秒）のヒットストップ＋シェイク＋赤ビネット＋吹き飛び。
- ボス戦（`bossBattle.ts`）：突撃で黄色 `-ダメージ`＋赤 `-相打ち損耗`。`capped` のときボスが踏ん張り「ぐぬぬっ…まだ倒れんぞ！」＋衝撃波。
- `prideHp`：elem4 110/135/160/190/225、jr3 115/140/170/200/229（ぜんぶ弱点で道中 5/7 でも 3 問以内に撃破できる上限 229 以内）。ぜんぶ弱点の後半ステージは道中 4/7 からの逆転は成立しない（テストでは対象外）。

## 補遺：ステップ 1.9 専用イラスト素材の組み込み

- **素材**：`public/assets/<worldId>/`（現在は `medieval`）に `bg-road.webp`（9:16 背景）と `boss-{student,baron,duchess,prince,king}.webp`（透過 512×512・足元揃え）。`./assets/...` の相対パスで読み込み（GitHub Pages のサブパスで可）。
- **ローダー**：`src/render/assets.ts`。`preloadAssets()` で非同期に読み込み、`getBackground()` / `getBossImage(kind)` は未読み込み・失敗時に `null` を返す。`null` の間は従来の Canvas 描画（背景・ベクターボス・顔アイコン）にフォールバックし、クラッシュしない。
- **背景**：`bg-road.webp` をカバー描画（王城の門の高さを消失点 `horizon = h*0.235` に合わせる）。その上に流れる石畳の明暗の帯・スピードライン・斜め光の揺らぎ・光の粒を重ねて走行感を出す。素材使用時は旧石畳タイル／石壁／ボス城門は描かない。
- **群衆・ゲート素材（ステップ1.10）**：`mob-lv1..4.webp`（256px・背後走り姿・足元揃え）と `gate-{blue,orange,gold}.webp`（512px・石造りアーチ門）。`getMobImage(level)` / `getGateImage(kind)` が未読み込み時 `null` を返し、その間は従来の Canvas 描画へフォールバックする。群衆は 1 体ごとに位相をずらしたバウンス・±5°の傾き・スカッシュ＆ストレッチ・足運びに合わせた左右反転で走らせる（落ち影・土埃・Lv4 オーラ/輝きは維持）。ゲートは左=青／右=オレンジ（⚡弱点突きは左右とも金）で、選択肢文字は発光ポータル中央に収め、通過時の緑/赤フラッシュもポータル内に重ねる（通過前に正誤は判別できない）。
- **ボス**：`src/render/bosses/sprite.ts` が立ち絵を足元基準で描き、呼吸の伸縮・バウンス・被弾（白／赤フラッシュ・傾き・シェイク・星と汗）・踏ん張り（`brace`：沈み込み＋衝撃波リング）・逃亡（汗・土埃・スピード線）・改心（白旗・キラキラ）・ドヤ顔（揺れ＋きらめき）を付ける。
- **顔アイコン**：`bossIcon.ts` が立ち絵の顔〜上半身を丸アイコンに切り出す（未読み込み時はベクター版。フォールバック版はキャッシュしない）。
- **ゲート**：画面に出すのは「今のゲート」と「次のゲート（半透明・報酬リボンなし）」の 2 つのみ。画面端まで伸びる城壁は廃止し、2 連アーチ門のみ。選択肢文字はパネル幅の 78% に収める。
- **群衆**：基準サイズを約 1.37 倍（`20.5*u`）、大人数時の縮小下限 0.62、頭にスペキュラ、落ち影を強めに。

## ステップ 1.11 追加仕様
- **5 枠セーブ UI**：タイトル上部の `👤 名前` チップ → 「プレイヤーをえらぶ」モーダル（5 枠一覧＋👑 数、空き枠は `＋ あたらしく作る`、名前変更、削除［確認あり］）。切替でステージ進捗・設定も切り替わる。
- **リーダー＆名前呼び**：群衆の先頭に 1.28 倍のリーダー（ステップ 1.12 で専用の勇者スプライト `leader-hero.webp` に差し替え。未読込時は Canvas の仮描画。1.12 以降の倍率は下記）。ボスのセリフ・煽りの `{name}` を `formatBossLine`（`src/core/lines.ts`）でプレイヤー名へ置換。
- **人数バッジ**は群衆の足元側（下端のすぐ下、画面下端でクランプ）。
- **集中モード**：設定のトグル（枠ごとに保存）。ON ＋特定分野なら 10 問すべてその分野のみ。`ぜんぶ弱点`なら全ミックスのまま。`buildQuestionSet(course, genre, bank, rng, focusMode)`。
- **お遊び分野**：`ネットミーム`・`雑学`（`src/data/fun/`、難易度共通、各 20 問以上）。ぜんぶ弱点には混ざらず、弱点／集中モードで選ぶ。リザルトの「今回出たお遊びネタ」に `✨ AIで詳しく`（質問入りの Google 通常検索 URL（`buildAiAnswerUrl`。AI モード `udm=50` は実機で質問が落ちたため不使用）を新規タブで開く。質問文はコピーも保険で実施）。
- **複数選択（1.11 追加修正）**：弱点は教科チップを複数選択可（`ぜんぶ弱点`は教科を 1 つも選んでいない状態で、教科を選ぶと外れる）。お遊び（ネットミーム／雑学）も複数選択でき、弱点とは排他でない。内部表現は `+` 区切りの genre 文字列（`src/core/genreSel.ts`：`splitGenre` / `joinGenre`。保存・`GameState.weakness` 互換）。⚡ゲート（3・6）は選択分野から重複なく割り当て、集中モード ON なら全 10 問が選択分野のみ。⚡倍率は何か選べば ×2 / ÷2、未選択（ぜんぶ弱点）は ×1.5 / ÷1.5。弱点の説明は弱点チップのすぐ下、集中モードの補足文は廃止。
- **出題ルール（確定版・K1 承認）**：「選んだもの（弱点＋お遊び）から出す。何も選んでいないときだけ全教科」。⚡弱点突きゲート（3・6）とボス戦（7〜9）は選択分野（未選択なら全教科）から。通常の道中ゲート（0,1,2,4,5）は集中 OFF＝全教科＋選んだお遊び／ON＝選択分野（未選択なら全教科）。⚡倍率は何か 1 つでも選べば ×2 / ÷2、未選択のみ ×1.5 / ÷1.5（`hasSelection`）。上の「集中モード」「複数選択」の記述はこの確定版が優先。

## ステップ 1.12 追加仕様（勇者リーダー・ボス攻撃・スピード倍率・ダッシュ）
- **勇者リーダー**：`leader-hero.webp` を群衆の最後（最前面）に、中心より手前（`LEADER_FRONT`）へ大きく（`LEADER_SCALE`）描く。足元の落ち影と走り揺れ付き。画像未読込は Canvas 仮描画へフォールバック。
- **ボス戦の制限時間**：1 問 `BOSS_TIME_LIMIT = 5.0` 秒（本気必殺技中は 4.5 秒。ask フェーズのみ進行）。DOM のゲージ（残り 2 秒以下で赤く点滅）。時間切れ＝不正解扱いで固有攻撃（`answerBossQuestion(state, 'timeout')`、`timedOut: true`）。
- **回答スピード倍率**：`bossSpeedMultiplier(remainingSec, limit)`＝残り割合を 0.80〜1.20 に線形マップし 0.05 刻み。正解ダメージ＝`min(round(人数 × 倍率), 1 撃上限)`（`rawDamage` / `speedMult` を返す）。×1.0 超は派手な `⚡スピード` 演出、未満は `おそい…` の控えめ演出。出題ルール・⚡倍率（PR #25）は不変。
- **ボス固有攻撃**：ask 中、残り時間に応じて奥→手前へ迫る攻撃を Canvas 描画（`src/render/bosses/attacks.ts`：学生＝本、領主＝体当たり、貴族＝風の刃、王族＝斬撃波、国王＝雷）。誤答／時間切れで `boss-{kind}-atk.webp` に切り替え（`getBossAttackImage`）、ヒットストップ＋シェイク＋赤フラッシュ。
- **道中ダッシュ**：速度 `DASH_SPEED = 2.8` 倍。操作は右下 ⏩ 長押し／上フリック（45px 以上・縦が横の 1.5 倍以上、次のゲート通過まで）／PC の ↑・W・Space 長押し。`answerGate(state, side, { dashed })`：通常正解 +5、⚡正解 +10（倍率後）、通常不正解は -8 → -12、⚡不正解は倍率のまま。結果に `dashed` / `dashBonus`。ボス戦では無効。
- **選択肢の 2 行折り返し**：5 文字以上は `wrapChoice`（`src/core/textWrap.ts`、助詞・記号・中央で分割）で最大 2 行。ゲートは暗い角丸帯付き、ボス戦ボタンは DOM で折り返し。奥ゲートは石門シルエットのみで、文字は手前を通過した瞬間にフェードイン。長い問題文は文字を縮めて 1 行に収める。

## 操作の感度調整（ステップ 1.12 追加修正）
- 左右ドラッグは「押した位置からの相対移動」（`dragToAxis`）。押した瞬間は動かず、押下点から 8px（`DRAG_DEAD_ZONE_PX`）までは無視、約 0.35 画面幅の移動で axis が 1 動く。群衆の追従は `followAxis`（時定数 `FOLLOW_RATE=9`・最大速度 `FOLLOW_MAX_SPEED=3.0` axis/秒）。縦方向が支配的な動きの間は横操作を無視する。
- 上フリック（ダッシュ）は 60px 以上・縦が横の 2 倍以上・300ms 以内。
- 数値は `src/data/controls.ts`、変換ロジックは `src/core/dragControl.ts`（単体テストあり）。

## ステップ 1.13 追加仕様（時代テーマ構造・描画ダイエット・UI ポリッシュ）
- `WorldDef.ui: WorldUiTheme`（`core/types.ts`）：`startLabel`／`dashLabel`／`dashIcon`（`'bugle'|'bolt'|'rocket'`）／`dashBonusLabel`／`assetDir`／`atmosphere`（`fallbackSkyTop/Bottom`, `dustColor`, `moteColor`, `sunbeamColor`）。中世は「いざ出陣！」／「突撃」＋ラッパ(`bugle`)／`🎺突撃`。
- 描画側は `src/render/theme.ts` の `setRenderTheme(world.ui)`（main が起動時に呼ぶ）を介して参照。素材パスは `assetDir`、`assets.ts` に worldId のベタ書き無し。ワールド追加は `data/worlds/` のデータ定義のみで UI 文言・アイコン・素材・空気感が切り替わる。
- 旧ベクター描画（王城・家並み・石畳・ポンチョ群衆・石造り門・コード描画ボス）を撤去し、WebP 未読込時は簡素なプレースホルダー（空＋道グラデ／丸＋三角シルエット／角丸ゲート／色付きローブ）のみ。`bosses/medieval.ts` は削除。
- 加速ボタンは白 SVG アイコン＋白文字（茶縁取り）の「突撃」。プレイ中の進捗横アイコンは `mob-lv2.webp`、プレイヤー切替は `leader-hero.webp` の丸アイコン（OS 絵文字を廃止）。問題文 `#q-prompt` は中央寄せ。ファビコン `./favicon.png`。
- タイトルはロゴ→ステージカードを上に詰め、群衆＆リーダーが隠れない縦配置（`max-height:760px` ではカード見出しを省略）。

## ステップ 1.14 追加仕様（ラッパ画像・ボス戦の表示タイミング）
- 突撃ボタンのアイコンは `WorldDef.ui.dashIconSrc`（`public/assets/<assetDir>/` 内のファイル名。中世は `icon-bugle.webp`）。ボタンは濃青背景＋金縁。
- 7 問目通過後の `approach`、およびボス登場演出 `intro` の間は、問題吹き出し・左右 2 択・制限時間タイマーをすべて非表示。`ask` に入った瞬間に同時に表示し、タイマーもそこからカウント開始（2・3 問目も同様）。
- リザルトの戻るボタン文言は「タイトルへもどる」。

## ステップ 2.1 追加仕様（道中アクションギミック）

純粋ロジックは `src/core/gimmicks.ts`（型は `types.ts`）。盾ガードは `game.ts`。

### 種類と数値（ステージ s = 1〜5）
| kind | 意味 | power |
|---|---|---|
| `guard` | 王宮衛兵隊 | 6 + (s-1)*2（6/8/10/12/14） |
| `barricade` | トゲ付き木柵 | 5 + floor((s-1)/2)（5/5/6/6/7） |
| `barrel` | 転がる大樽（`rolling: true`） | 6 + floor((s-1)/2)（6/6/7/7/8） |
| `villager` | はぐれ村人（人数合流） | 6 + min(4, s)（7/8/9/10/10） |
| `shield` | まもりの盾 | 5（すでに盾所持時のボーナス人数） |

`lane`：-1＝左 / 0＝中央 / 1＝右。レーン中心 `laneX = lane * 0.58`（群衆 axis と同座標）。

### 出現（`buildRoadGimmicks(stageIndex, rng)`）
- 出現区間は「ゲート通過直後」だけ（`afterGateIndex`）。ステージ 1〜2＝[1,3,5]、3〜5＝[1,2,4,5]。最終ゲート（6）直後には出さない。
- 区間ごとのパターン：①衛兵 vs 村人 ②木柵 vs 盾 ③中央の大樽 ④衛兵単独。最初の区間は①。盾は 1 プレイ最大 2 個。
- 同じ区間の全レーンをダメージ障害物で塞がない（必ず空きレーンかご褒美レーンがある）。
- 同じ seed の rng で同じ結果（決定的）。

### 当たり判定（`gimmickHit(axis, g)`）
`|axis - laneX(lane)| < 幅`。障害物（guard/barricade/barrel）＝0.34、ご褒美（villager/shield）＝0.44。

### 衝突解決（`resolveGimmickHit(state, gimmick, {dashed?, feverActive?})`、非破壊）
- villager：`crowd = min(500, crowd + power)`。
- shield：未所持なら `shieldActive=true`（delta 0）。所持済みなら `crowd + power(5)`（`bonusConverted`）。
- guard：feverActive＝無傷で `smashed`／盾あり＝盾が割れて無傷突破（`shieldBlocked`+`smashed`）／盾なし：`crowd >= power` なら `loss = ceil(power*0.5)`（突撃中は `ceil(power*0.25)`）、最低 1 人生存・`smashed`／`crowd < power` なら `crowd - power`、0 以下で gameover・rank C。
- barricade / barrel：feverActive＝無傷粉砕／盾あり＝盾が割れて無傷（`shieldBlocked`）／盾なし：`crowd - power`、0 以下で gameover・rank C。
- phase が running 以外なら何もしない。

### まもりの盾（`GameState.shieldActive`、初期 false）
- 次の 1 回のダメージを完全ガードして割れる。
- 道中ゲート誤答（⚡・突撃の早とちり含む）：人数減少なし（delta 0）・`shieldBlocked`・コンボは 0。
- ボス戦の誤答／時間切れ：`crowdLost = 0`・`shieldBlocked`。正解時の相打ち損耗では消費しない。

### 描画・進行
- アクション区間（ゲート通過 → ギミック通過直後）は問題吹き出し・選択肢を出さず（HUD の question を null）、画面に「突破せよ！」の 1 行のみ。区間を抜けたら次の問題を出す。
- 描画は `src/render/gimmicks.ts`、素材は `gimmick-guard/barricade/barrel/shield.webp`（barrel・shield 未配置時は Canvas 描画）。村人は `mob-lv1.webp`。
- 盾装備中は群衆まわりに青いバリアリング。割れたら破片＋「🛡️ガード！」。突撃で衛兵を押し潰したら「💥突破！」＋ヒットストップ。

## ステップ 2.2 追加仕様（革命フィーバー・会心の論破・ボス本気必殺技）

- **革命フィーバー**：`isFeverActive(combo)`＝ `combo >= FEVER_COMBO_THRESHOLD(3)`。誤答／ボス誤答／時間切れ（盾ガード含む）で `combo=0` になり解除。`answerGate` の正解で `newCombo>=3` のとき人数を上乗せ（通常 `FEVER_BONUS=5`、⚡弱点突きは倍率適用後に `FEVER_BONUS_WEAK=10`、いずれも `CROWD_CAP` まで）。`GateResult` に `feverActive` / `feverStarted`（`prevCombo<3 && newCombo>=3`）/ `feverBonus`。道中ギミックは `resolveGimmickHit(..., { feverActive })` で無敵粉砕。
- **会心の論破**：`isCriticalAnswer(remaining, limit)`＝ `remaining>0 && limit-remaining<=1.5`（通常 5.0 秒／本気 4.5 秒どちらも所要 1.5 秒以内）。会心の正解は `rawDamage=round(crowd*speedMult*1.25)`、1 撃上限 `BOSS_CRITICAL_HIT_CAP_RATIO=0.60`、相打ち損耗は `max(1, floor(baseLoss*0.5))`。`BossAnswerResult.critical`。
- **ボス本気必殺技**：`isBossUltimate(state)`＝ bossBattle 中で `bossHp<=bossMaxHp*0.5` または `gateIndex===9`。`bossTimeLimitFor(state)`＝ 通常 `BOSS_TIME_LIMIT=5.0`／本気 `BOSS_ULTIMATE_TIME_LIMIT=4.5`。本気ターンの誤答・時間切れは盾なしで `crowdLost=min(crowd, max(10, floor(crowd*0.5)))`、盾ありはノーダメージ（`shieldBlocked`）。`BossAnswerResult.ultimate`。
- **データ**：`WorldUiTheme.feverLabel`（中世＝「革命フィーバー！」）、`BossDef.ultimateName` / `ultimateLine`（`{name}` 置換）。中世 5 体に設定済み。
- **演出**：道中＝発動ポップアップ 0.85 秒・左右フチの金光・群衆／リーダーの金オーラ・粉砕「💥粉砕！」＋ヒットストップ（`runnerScene.ts` / `crowd.ts`）。ボス戦＝本気時の赤紫オーラ・赤金リボン「🔥 必殺！技名」・決めセリフ・攻撃 1.6 倍＆発光・制限ゲージ発光・「🛡️必殺ガード！！」、会心＝白フラッシュ＋「⚡会心の論破！！」バナー＋雷撃（`bossBattle.ts` / `bosses/attacks.ts` / `ui/hud.ts`）。

## ステップ 2.2.1 追加仕様（ゲート文字の視認性・ギミック余裕時間）

純粋ロジックは `src/core/pacing.ts`（テスト: `tests/core/pacing.test.ts`）。
- **群衆透過**：手前のアクティブゲートまでの距離 `d` が 6.0 以上で不透明 1.0、`6.0 → 3.5` で滑らかに **0.4** まで下がり、通過（`d<=0`／次ゲートへ切替）で約 0.15 秒かけて 1.0 に戻る（`crowdAlphaTarget` / `stepCrowdAlpha`）。対象は群衆・勇者リーダー・盾バリア・フィーバーオーラ。人数バッジは常に不透明。描画順は変更しない（ゲート→群衆）。
- **ゲート文字位置**：`SPR.portalCy` 0.66 → 0.60。
- **ギミック先行描画**：アクティブゲート通過前から、直後のギミックを `d = gz(i) + GIMMICK_LEAD - travel` に描画（距離 42 から 6 かけてフェードイン）。描画順＝奥のギミック → ゲート → 手前のギミック → 群衆。当たり判定・「突破せよ！」・HUD 非表示は通過後のアクティブ区間のみ。
- **余裕時間**：`GIMMICK_LEAD` 4.4 → **6.2**。ギミック区間 1 つごとに以降のゲートを `ACTION_EXTRA_DIST = 3.75`（1.5 秒ぶん）奥へずらす（`gateExtraOffset`）。ゲート間隔 11.25（問題を読む約 4.5 秒）は削らない。ボス位置は `gz(最終ゲート) + BOSS_GAP` なので自然に連動。ボス戦バランスは変更なし。

## ステップ 2.3 追加仕様（リベンジ出題＝雪辱再戦）

### セーブ（schemaVersion 4）
- `SaveSlot.revengePool: Record<CourseId, RevengeEntry[]>`（コース別・1 コース最大 `MAX_REVENGE_PER_COURSE = 30` 件）。`LastSelection.revengeMode?: boolean`（未設定＝ON）。
- `RevengeEntry = { id, subject, topic, difficulty, snapshot?: {prompt, correct, distractors}, missedAt }`。知識系は `id`＝バンクの `Question.id`（snapshot なし）。自動生成問題（算数・数学）は `id = "calc:<教科>:<空白除去した問題文>"` ＋ snapshot（`distractors` に今回選んだ誤答を含む）。
- `parseSave`：v1/v2/v3 → v4（枠・名前・クリア・履歴・lastSelection は維持。`revengePool` は `{elem4: [], jr3: []}`、`revengeMode` は true）。v4 の壊れたリベンジ要素は個別に捨て、全体は落とさない。
- `updateRevengePool(pool, records, bankQuestions?, now?)`（`src/core/revenge.ts`・非破壊）：不正解→追加（同キーは `missedAt` 更新）／正解→同キーを卒業（削除）／上限超過は `missedAt` の古い順に削除。`bankQuestions` に id がある記録は知識系、無ければ計算系として snapshot 保存。
- `applyRevengeRecords(save, course, records, bankQuestions?, now?)`：アクティブ枠の該当コースを更新。リベンジ OFF 中のプレイでも呼ぶ（記録・卒業は静かに更新）。

### 出題（`buildQuestionSet(course, genre, bank, rng, focusMode=false, revengePool=[], revengeEnabled=true)`）
- 既存ルール（選んだ弱点＋お遊びから出す／未選択のみ全教科／集中 OFF は通常ゲートに全教科）は変えない。各スロットの教科・難度を先に確定し、その教科に一致する記録だけを差し込む（難度一致を優先。無ければ同教科の別難度）。
- 上限：1 プレイ最大 3 問（道中 index 0〜6 で最大 2、ボス 7〜9 で最大 1）。OFF／記録なし＝0 問（rng を消費せず従来と同一結果）。同じ問題の重複なし。バンクに無い知識系 id は無視。
- リベンジ問題も `toGateQuestion` を通すので左右・ハズレは毎回ランダム。`GateQuestion.isRevenge = true`、`GateRecord.isRevenge = true`。

### ボーナス
- `answerGate`：`isRevenge` 問題に正解すると通常増加に加えて `REVENGE_BONUS = 5` 人（`CROWD_CAP` で頭打ち）。`GateResult.revengeCleared` / `revengeBonus`（実際に増えた人数。不正解・通常問題は false / 0）。
- `answerBossQuestion`：`BossAnswerResult.revengeCleared`（正解かつリベンジ問題）。ダメージ計算は変えない。

## ステップ 2.4a 追加仕様（全学年・受験対策・背伸び・遅延読み込み）

### 学年（`CourseId`）と教科（`src/data/courses.ts`）
- `CourseId = 'e1'|'e2'|'e3'|'e4'|'e5'|'e6'|'j1'|'j2'|'j3'`（表示 `小1`〜`小6`／`中1`〜`中3`、`COURSE_ORDER` はこの順）。旧 `elem4`→`e4`、`jr3`→`j3`。純粋ヘルパーは `src/core/grades.ts`（`COURSE_IDS` `migrateCourseId` `bossLevel` `availableExamMode` `effectiveExamMode` `examBankKey` `nextGrade` `stretchTarget` `mapSubject`）。
- 教科（先頭が自動生成）：e1/e2＝算数・漢字・生活（表示 `ふしぎ`）／e3/e4＝算数・漢字・理科・社会／e5/e6＝算数・漢字・理科・社会・英語／j1〜j3＝数学・英語・理科・社会・漢字。`CourseDef.label` は `小1`…`中3`、`hint` は空文字可。
- ボスプライド：`BossDef.prideHp = { elem, jr }`（elem＝小1〜6：110/135/160/190/225、jr＝中1〜3：115/140/170/200/229。従来の elem4/jr3 値）。`createGame` は `prideHp[bossLevel(course)]`。

### セーブ（schemaVersion 5）
- `LastSelection` に `examMode?`（既定 `'none'`）`examTier?`（既定 `'std'`）`stretchMode?`（既定 false）。`setLastSelection(save, course, genre, stageId, focusMode=false, revengeMode=true, adv?: {examMode?, examTier?, stretchMode?})`。
- `parseSave`：v1〜v5 すべてを v5 へ。`elem4`→`e4`、`jr3`→`j3` を `lastSelection.course`・`clearedStages`・`history`（キーと `PlayResult.course`）・`revengePool` のすべてで置換し、進捗・履歴・リベンジ・名前を完全維持。未知のコースキーは無視。`clearedStages` / `revengePool` は 9 学年ぶんのキーを持つ（無い学年は空配列）。壊れた要素は個別に捨てる。`examMode`/`examTier` が不正値なら既定へ。

### 遅延読み込み（`src/data/loader.ts`）
- 学年別問題は `src/data/grades/<id>/index.ts`（default export ＝ `Record<教科ID, Question[]>`）、受験パックは `src/data/exams/junior/index.ts` / `src/data/exams/high/index.ts`（`Question.tier` つき）。
- `loadQuestionBank(course, { examMode?, stretchMode? }): Promise<QuestionBank>`：現在学年＋（背伸び ON なら `stretchTarget(course)` の学年／受験パック）＋（受験 ON なら該当受験パック）だけを動的 `import()` し、モジュール単位でキャッシュする。`QuestionBank = Partial<Record<BankKey, Record<string, Question[]>>>`、`BankKey = CourseId | 'exam-junior' | 'exam-high'`。
- テスト専用の同期版 `src/data/allBanks.ts`（`QUESTION_BANK` に全バンクを静的 import）。**本体（main.ts 等）は import しない**（import するとチャンク分割が無効になる）。
- 既存問題 ID（`e4-kanji-001`、`j3-eng-001`、`meme-01` 等）は不変。追加分は既存 ID の後ろに連番で追記。

### 計算自動生成（`generateMathQuestion(course, difficulty, rng, serial, exam?: {mode: ExamMode; tier: ExamTier})`）
- 全 9 学年の指導要領準拠パターン（normal＝その学年の基本、hard＝応用）。id は `gen-<course>-<serial>`（受験生成も `gen-` 始まり）、教科は `算数`（e1〜e6）／`数学`（j1〜j3）。1 行 25 文字以内の問題文、`distractors` は正解と重複せず 3 個、よくある計算ミス由来。`exam` 指定（mode が `none` でない）なら偏差値帯に応じた受験向けパターン（junior：植木算・つるかめ算入門・旅人算入門・割合/食塩水入門・約数の個数ほか／high：計算の工夫・連立/二次方程式・確率・図形角の応用ほか）で生成。全学年×normal/hard×受験(junior/high)×3 帯が例外なく生成できること。

### 出題（`buildQuestionSet(course, genre, bank, rng, focusMode=false, revengePool=[], revengeEnabled=true, opts?: {examMode?, examTier?, stretchMode?})`）
- `opts` 省略時は従来と完全に同一の結果（rng 消費順も同じ）。`examMode` は `effectiveExamMode(course, …)` で無効なら none 扱い。
- **背伸び**（`stretchMode` ON）：index `3, 6, 8, 9` を `stretchTarget(course)` の学年の問題に置き換え、`GateQuestion.isStretch = true`（`GateRecord` には不要）。教科は `mapSubject` で読み替え、読み替え不可・お遊び教科・バンク不足のスロットは通常問題にフォールバック。j3 は高校受験パック `top` 帯の知識問題／自動生成（`exam {high, top}`）。リベンジ差し込みスロットはリベンジを優先（背伸びにしない）。
- **受験対策**（examMode≠none）：選んだ偏差値帯（`tier` 一致→無ければ他の帯→無ければ学年バンク）の受験パック問題と受験用自動計算を、各スロットで約 50% の確率で優先して混ぜる。弱点・お遊び・集中モード・リベンジの既存ルールは維持（教科の割当は従来どおり）。
- 重複排除（ID・prompt）は背伸び・受験を含め全体で適用。リベンジ記録の復元は読み込み済みの全バンクから探す（背伸び・受験で出た知識問題も復元できる）。`allBankQuestions(course, bank)` は読み込み済み全バンク＋お遊びを返す。

### UI
- 設定モーダル：学年チップ（小1〜小6／中1〜中3 の 2 段）→ にがて（その学年の教科に自動切替）→ 受験対策トグル（小4〜6＝中学受験／中1〜3＝高校受験。小1〜3 は非表示）→ ON で偏差値 3 段階（標準 〜50／中堅 55〜60／難関 65〜）→ 集中モード・🔥リベンジ・🚀背伸び（1学年上）トグル → 最下部に `※文部科学省 学習指導要領（平成29・30年告示）参考`。タイトルの設定サマリー 1 行は `小4・弱点:ぜんぶ`、`小6(中受・中堅)・背伸び` のように現在設定を示す。背伸び問題には吹き出しに `🚀背伸び` バッジ。

## ステップ 2.5 追加仕様（サウンド）
- 音は外部ファイル不要の **Web Audio 合成**（`src/audio/`）。BGM はタイトル／道中（革命フィーバー時 BPM150＋2半音転調）／ボス（本気必殺技 BPM158）、勝敗ジングル、全 SE。時代ごとの楽譜は `src/audio/themes/<id>.ts`、`WorldUiTheme.bgmTheme` で選択。
- **端末設定** `AudioSettings = { muted, bgmEnabled, seEnabled }`（`src/core/audioSettings.ts`）。初期値は `{ muted:false, bgmEnabled:true, seEnabled:true }`。`parseAudioSettings(raw|null)` は null・破損 JSON・型違いの項目を既定値で補う。`isBgmAudible(s)=!muted&&bgmEnabled`、`isSeAudible(s)=!muted&&seEnabled`。`localStorage` キー `manashoo.audio` に保存（全セーブ枠共通）。
- **ボス切迫度** `urgencyFor(remainingSec)`（`src/core/audioSettings.ts`）：残り 2.5 秒以下で `(2.5 - remaining)/2.5` を 0〜1 にクランプ（残り>2.5 や ask 以外は 0）。鼓動間隔 `heartbeatInterval(u)` は 0.62s→0.32s の線形、BGM BPM 加速 `+32*u`、`u>0.6` で +1 半音。
- UI：タイトル右上とプレイ HUD 右上に 🔊/🔇 ミュート丸ボタン。設定モーダル最下部（リベンジの下）に「🎵 BGM」「🔔 効果音」トグル。最初の `pointerdown`/`keydown` で `unlock`、タブが裏に回ると BGM 停止・復帰で再開。AudioContext 不在・テスト環境では全 API が no-op。

## ステップ 3.0 追加仕様（Phase 3 共通土台）
- **セーブ v6**（`schemaVersion: 6`）：`SaveSlot` に `stats: PlayerStats`（plays/wins/totalCorrect/totalAsked/maxCrowd/maxCombo/feverCount/weaknessWins/revengeWins/criticalWins/endlessBestStreak/subjectStats）、`bossDex`（キー＝`BossDef.id`。defeats/bestRank/bestRemaining/seenLore?）、`rewards`（equippedSkin='default'/equippedTitle/seenUnlocks）、`items`/`equippedItem`/`activeDebuff`（3.3.5 用の受け皿）を追加。
- **安全移行**：v1〜v5 は全データ維持のまま v6 へ。v6 未満では `clearedStages` のステージに対応するボスを `bossDex[bossId] = {defeats:1, bestRank:null, bestRemaining:0}` で初期化。v6 の壊れたフィールドは個別に既定値へ（スロットは捨てない）。
- **累計戦績**（`src/core/stats.ts` `applyPlayToStats` / `save.ts` `applyPlayStats`）：1 プレイ終了時に呼び、戦績と図鑑を更新。`maxCrowd` は残存人数、図鑑は勝利時のみ defeats+1・最高ランク（S>A>B>C）・最大残存人数を更新（敗北では増えない）。プレイ中カウンター `GameState.counters`（feverCount／weaknessWins＝⚡弱点突きゲート正解／criticalWins）を core が数え、リベンジ成功は records から集計。
- **描画土台**：`BossVisualKind` は文字列拡張可。ボス素材は規約 `boss-<kind>` / `boss-<kind>-atk`。`preloadAssets(WorldDef|dir, timeout, extraFiles)`、`getLeaderImage(world, skinFile?)`（未読込→`leader-hero`→Canvas）、`preloadLeaderSkin`。ボス攻撃は `ATTACK_DRAWERS` レジストリ（未登録は汎用エネルギー波）。ボス顔アイコンも未登録種別は既定の切り出し・背景色で代用。
- **上スワイプ突撃**：道中ギミック（衛兵・木柵・大樽・村人・盾）に接触すると、判定・ボーナス処理の直後にダッシュロックを解除。突撃ボタン／キー長押しは押している間継続。

## ステップ 3.1 追加仕様（冒険の記録・ボス図鑑・ステージ順次解放）
- **順次解放**（`src/core/progression.ts`）：クリア判定は全学年横断（`allClearedStageIds`＝`clearedStages` の和集合＋`bossDex` で撃破済みのボスのステージ）。Stage 1 は常に解放、Stage n は n-1 クリアで解放（`isStageUnlocked`）。初期選択は `nextChallengeStage`（解放済みの最初の未クリア。全クリアなら最終）。
- タイトルのステージ地図：未解放＝`disabled`・グレー＋🔒／次の挑戦先＝バウンド／クリア＝👑（図鑑の最高ランクが S なら 👑S の光る王冠）。
- **ボスの裏話**：`BossDef.secretLore`。`isBossLoreUnlocked`＝撃破 3 回以上 または 最高ランク S。
- **NEW 判定**：撃破済みボスで `rewards.seenUnlocks` に `boss:<id>` が無い、または裏話が解放済みで `seenLore` が未読 → 「📜 きろく」に NEW。図鑑タブを開くと撃破ボスが確認済み、詳細で裏話を読むと `seenLore`。
- **UI**：タイトルの `[👤 名前] [📜 きろく]` 横並び、下段 `[⚙ せってい] [❓] [🔊]`。`src/ui/recordsModal.ts`（📊 せんせき＝4 ハイライト＋一覧＋「🔥 とくい」（5 問以上・正答率上位 2 分野）／📖 ボス図鑑＝未撃破は ？？？＋ヒント、撃破済みはカードと詳細）。`TABS` 配列にタブを足せば 3.2 の 🎁 を追加可能。`src/ui/howToModal.ts` の `HOWTO_CARDS` に追記すれば 4 枚目以降を追加可能。

## ステップ 3.2 追加仕様（ごほうび：リーダー着せ替え・称号）
- データ駆動：`src/data/rewards.ts`（`SKINS` 7 種＝標準＋中世 6、`TITLES` 7 種。解放条件は `UnlockCondition` の判別共用体＝累計正解・フィーバー回数・ランク S・特定ボス撃破・ワールド全ボス撃破・エンドレス連覇 など）。新ワールドはここへ追記するだけ。
- 純粋ロジック `src/core/rewards.ts`：`unlockedSkinIds` / `unlockedTitleIds` / `newlyUnlockedRewardIds`（初期スキンは通知しない）/ `markRewardsSeen` / `equipSkin` / `equipTitle(null で解除)`（未解放 ID は無視）。`equippedSkinDef` は未解放や不明 ID なら標準スキンへ。
- 反映：`render/assets.ts` の `setActiveLeaderSkin`（`getLeaderImage()` が自動参照。未読込→標準 `leader-hero`→Canvas）。標準以外のスキンは足元にほのかなオーラ（`auraColor`）。タイトルのプレイヤーチップは装備スキンの顔と称号（2 行目）に連動。リザルトに称号と、新規解放時の金バナー「🎁 あたらしい ごほうび を ゲット！」。
- 「📜 きろく」に `🎁 ごほうび` タブ（スキン 2 列カード＝未解放はシルエット＋🔒＋解放条件、タップで即装備／称号は装備・解除）。解放済みで未確認のごほうびがあると 📜 に NEW。エンドレス連覇将軍は 3.3 まで条件表示付きロック。

## ステップ 3.3 追加仕様（エンドレス連戦）
- **ウェーブ**（`src/core/endless.ts`）：1 ウェーブ＝道中 5 問（`ENDLESS_LAYOUT.roadGates`）＋ボス 3 問＝8 問。⚡弱点突きは道中 index 2・4（hard は 2・4・7）、ギミックは index 1・3 の直後。`RoundLayout`（types.ts）で問題配置を抽象化し、`buildQuestionSet(opts.layout, opts.avoidIds)`・`buildRoadGimmicks(…, layout, extraPower)`・`GameState.layout/endless`・`roadGatesOf(state)` が通常（STANDARD_LAYOUT）／エンドレスを切替える（通常ステージの挙動は不変）。
- **ボス順**：全ワールドのステージボスを順にループ（`endlessStageFor`）。
- **凱旋チェック**：ボス撃破で `#wave-modal`（「N連覇 達成！」＋新記録表示）→「🔥 つぎの敵へ！」か「🏆 ここで凱旋！」。次ウェーブの開始人数は `carryOverCrowd(remaining)＝10＋min(20, ⌊残り/10⌋)`（10〜30）。知恵レベル（正解数）・コンボ・盾は引き継ぐ。
- **段階的な手応え**（`endlessScaling(wave)`）：6 戦目〜ボス HP ×(1＋min(0.6, (w−5)×0.08))、制限時間 5.0/4.5 秒を 1 戦ごと −0.1（下限 4.0/3.6）、衛兵・木柵・大樽のパワー＋min(6,⌊(w−4)/2⌋)。直近 30 問の ID を `avoidIds` で避ける（※自動生成の算数問題は ID が連番で重複し得るため回避対象外になる場合あり）。
- **撤退・敗北でも没収なし**：HUD 右上の「🏳️ 撤退」、全滅、凱旋のいずれでも `streakAtEnd` の連覇数を `stats.endlessBestStreak`（最大値のみ更新）に記録。各ウェーブは通常プレイ同様に戦績・ボス図鑑・リベンジ記録へ反映（ステージ王冠の `clearedStages` は更新しない）。撤退時の「その途中ウェーブ」の戦績は集計しない。5 連覇でスキン「不屈の連覇将軍」解放。
- **UI**：タイトルのモードピル `[🏰 ステージ][♾️ エンドレス]`（エンドレス時は自己ベストカード）、プレイ HUD に `♾️ N戦目`、リザルトは「🏆 N連覇！（NEW RECORD）」、きろくの せんせき に「♾️ エンドレス最高連覇」。

## ステップ 3.3.5 追加仕様（バトル大進化）
- **ステージ跨ぎデバフ**（`src/core/debuffs.ts`、`WorldDef.bossDebuff`）：時代の大将（最終ステージのボス）を倒すと `slot.activeDebuff` が付き、次の 1 プレイ（通常・エンドレス各ウェーブ）に効く。重圧＝ボス戦制限時間 −0.7 秒（下限 2.5 秒）／呪い＝×0.9（道中の迫る速さ 1/0.9）／神の試練＝全問を背伸び扱い（`buildQuestionSet` の `allStretch`）。最大 1 個（上書き）、1 プレイ完了（勝敗問わず）で消滅、きよめの水で解除、革命フィーバー突入で「打ち砕き」解除＋10 人。バトル中デバフ `stagger`（必殺技を受けると次の突撃ダメージ ×0.8・1 ターン）。中世の大将（国王）＝重圧。※砂煙などのバトル中デバフ演出は未実装（`stagger` のみ）。
  - **Phase 4 土台（step 4.1.5）**：時代大将デバフを全 8 種に拡張（World 4〜8 は未実装のため通常プレイでは未発動・単体テストで保証）。野生の咆哮 `wildRoar`＝道中ギミックの追加パワー +3（`gimmickExtraPower`）／暗闇 `darkness`＝リーダー中心のランタン光以外を暗く覆い、ゲートの選択肢文字は遠いうちは見えず、距離 `DARKNESS_REVEAL_START`(10) 以下で見え始め `DARKNESS_REVEAL_FULL`(5) 以下で 100% 鮮明（`darknessTextVisibility`。問題文・HUD・人数バッジは常に鮮明）／ハッキング `hacking`＝`applyDebuffToLayout` で道中ゲート 1 か所（通常 index 1・エンドレス index 0・既に⚡なら空き）を⚡弱点突き化＋ゲート枠にシアン/マゼンタ走査線／高重力 `highGravity`＝左右追従速度 ×0.62（`gravityMoveMultiplier`）／ゆめうつつ `chaosDream`＝`roundSetupFor` できよめの水判定の後に過去 7 種のいずれかへ展開（`resolveEffectiveDebuff`、出陣トーストで通知）。称号 `title-myth-hero`「天空と深淵の覇者」（神話 5 ボス撃破）を追加。
- **ストックアイテム 10 種**（`src/data/items.ts`・`src/core/items.ts`）：各最大 5 個、持ち込み 1 枠（`equippedItem`）。自動系（きよめの水・黄金の大盾・時の砂時計）は出陣時に適用して消費、💎不思議な玉は敗北時に 1 回だけ「そのバトルの最初から」復活して消費（※開始時点への巻き戻し）。任意系（角笛 +25 人・たいまつ・虫眼鏡・秘伝書＝分身＋攻撃 2 倍・敵の弱みメモ・オーパーツ＝ランダム発動）はプレイ中、突撃ボタン上の 1 ボタンで使用し消費。入手＝クリア報酬 1 個（S ランクはレア確率アップ）＋道中ギミック `treasure`（🎁 お宝袋）を拾って勝利したぶん。
- **相関・合体援軍**（`src/data/bossRelations.ts`・`src/core/comboAssist.ts`）：相関ペアは中世 3 組（prince⇄king／local-lord⇄noble／elite-student⇄prince）。ボス戦の各ターン開始に、敵側（30%・1 バトル最大 1 回）で合体攻撃（誤答時の損耗 ×1.2）／変わり身（正解ダメージ ×0.8）、味方側＝撃破済みの改心ボス（25%・最大 1 回）で合体突撃（×1.2）／身代わりガード（損耗 ×0.8）。同ターンは敵側優先。ボス図鑑の詳細に「🤝 つながり」を表示。
- **UI**：タイトルに `🎒 もちもの` チップ（デバフ中バッジ付き）とモーダル（全 10 種・持ち込み・きよめ）、プレイ HUD にデバフバッジと任意アイテム 1 ボタン、あそびかた 4 枚目カード、リザルトに「🎒 アイテム ゲット！」。

## ステップ 3.4 追加仕様（World 2 古代）
- `src/data/worlds/ancient.ts`：`ANCIENT`（5 ステージ・ボス 5 体：書記官／戦車隊長／踊り子／女王／ファラオ、`bossDebuff: 'curse'`）。`prideHp` は小4 120→235／中3 125→240 で単調増加。バランス検証は `tests/core/ancient.test.ts`（road 5/7 正解で 2〜3 問、全弱点モードのステージ5はやや厳しめで最大 3 問）。
- 解放：`WorldDef.unlock.requiresStageId`（`medieval-5` クリア）。判定は `isWorldUnlocked(slot, world, allStages)`（core/progression.ts）。`WORLDS=[MEDIEVAL, ANCIENT]`、`worldOfStage(stageId)`。ステージ順次解放は従来どおり。`nextStage('medieval-5')` は `ancient-1`。
- 相関データ `bossRelations` は 11 組（中世 3＋時代またぎ 5＋古代 3）。`relationsOf(id, relations?)`。
- ごほうび：古代スキン 4 種（旅人／神官／ファラオ／ラクダ騎士）＋称号 1。リーダー画像は装備スキンの `assetWorld` から読み込む（時代をまたいで使用可）。
- BGM：`audio/themes/ancient.ts`（D フリジアン・ドミナント）。ボス攻撃演出 5 種は `ATTACK_DRAWERS` に登録。
- エンドレスの出題プールは解放済み時代のステージすべて。リザルトに時代解放バナー。
- 未検証：古代ボス攻撃演出の実機確認、BGM の聴感、実機 60fps。

## 蘇生（💎不思議な玉）の戻り先の変更
- ボス戦で力尽きた場合は「ボス戦の直前（ボス到達時点の群衆・コンボ）」から再開（`RunnerScene.startAtBoss` / `bossSnapshot`）。道中のゲートで力尽きた場合のみ従来どおりラウンドの最初へ。3.3.5 の既知制限（ラウンド最初へ巻き戻る）を解消。

## コード整理（動作変更なし）
- `DEBUFF_INFO` を `src/data/debuffs.ts` へ、ラウンド出陣時の持ち込み決定を純粋関数 `core/roundSetup.ts`（`roundSetupFor`）へ、トーストと凱旋モーダルを `ui/toast.ts` / `ui/waveModal.ts` へ分離。`main.ts` は 516→約 485 行。
- （ステップ4.2で対応済み）エンドレス進行と `persistPlay` の切り出し。`core/items.ts` の switch は短く用途が別のため現状維持。

### ステップ4.2 コード大掃除（動作不変）
- `main.ts` 492→366 行：結果集計・報酬・解放を純粋関数 `core/playOutcome.ts`（`applyPlayOutcome`）へ、エンドレス進行を `app/endlessFlow.ts` へ分離。
- `render/runnerScene.ts` 975→491 行：`runnerEffects.ts`（スピード線・ゲート行・群衆レイヤ等）、`runnerOverlays.ts`（ゲート／ギミック結果演出）、`roadGimmickRunner.ts`（道中ギミック状態）、`runnerHud.ts`（HUD 通知）へ分離。暗闇デバフ描画は `runnerScene.ts` に残置。
- `render/bossBattle.ts` 679→450 行：描画を `bossBattleDraw.ts` へ分離。
- `ui/title.ts` 549→292 行：`settingsModal.ts`・`slotModal.ts` へ分離。

## 仕様確認：エンドレス中のデバフ
- エンドレスの途中で時代の大将（各時代の最終ボス）を倒した場合も、通常ステージと同じく次の 1 戦にデバフが付く（エンドレスの緊張感のための意図した仕様。オーナー承認済み）。デバフは 1 戦で消える。

## ステップ 4.1 追加仕様（World 3 神話「天空と深淵の試練」）
- `src/data/worlds/myth.ts`：`MYTH`（5 ステージ・ボス 5 体：翼の使者／アヌビス審判官／知恵の女神／深淵の古き神／天空の主神、`bossDebuff: 'divinePunishment'`＝神の試練）。`prideHp` は小4 125→240／中3 130→245。バランス検証は `tests/core/myth.test.ts`。
- 解放：`ancient-5`（黄金のファラオ）クリア。`WORLDS=[MEDIEVAL, ANCIENT, MYTH]`。`nextStage('ancient-5')` は `myth-1`、`myth-5` が最終。解放時のリザルト祝福バナーは既存の汎用処理（`worldUnlocked`）を再利用。
- 相関データ `bossRelations` は 18 組（時代またぎ＋神話 7 組を追加）。
- ごほうび：神話スキン 4 種（翼のメッセンジャー＝Stage1／神話の大賢者＝Stage3／星海の深淵ローブ＝Stage4／ペガサスの天界騎士＝全 5 体撃破）。
- BGM：`audio/themes/myth.ts`（D メジャー）。ボス攻撃演出 5 種（hermes/anubis/athena/cthulhu/zeus）を `ATTACK_DRAWERS` に登録。顔アイコンは `bossIcon.ts` に切り出し位置・背景色を登録。
- 未検証：神話ボス戦・攻撃演出の実画面確認、BGM の聴感、実機 60fps。

## ステップ4.3 今日のミッション（デイリー目標）
- `core/dailyMissions.ts`（日付文字列から決定的に 3 枠＝やさしい／ふつう／ちょうせん＋全クリボーナスを生成、`applyPlayToDaily` で進捗・二重付与防止）、データは `data/dailyMissions.ts`。報酬は達成した瞬間に自動でストックへ（上限 5 個は `addItemToSave` が丸める）。実在 ID：`magnifier`／`shield`／`reviveOrb`（旧仕様書の `magnify`／`greatShield`／`revive` はこれらに対応）。
- `SaveSlot.daily?`（schema v6 のまま任意項目。別の日付・破損は当日の初期状態）。エンドレスはウェーブごとに加算（`state.endless` で判定）。
- UI：タイトルに被せる `ui/dailyModal.ts`（日付が変わった／未確認のとき 1 日 1 回）、きろくに「🗓 きょう」タブ（タブ名「📖 ボス図鑑」は「📖 ずかん」に短縮）、リザルトに達成バナー。

## ステップ4.3.5 神の試練＆助っ人演出
- デバフ表示名「神罰」→「神の試練」（内部 ID `divinePunishment` は据え置き。必殺技名の「神罰」は残す）。
- 敵の合体攻撃／変わり身 45%（旧30%）、味方助っ人 40%（旧25%）。`partner`/`allies` に `visualKind`・`assetWorld`、`activeAlly` を追加。相棒候補が複数なら rng で選出。
- 描画：`render/assets.ts` に `preloadBossSprite`/`getBossSprite`（他時代の立ち絵先読み）。相棒ボスはメインボスの隣、改心助っ人は群衆の隣へスライドイン＋常時バナー（`bossBattleDraw.ts`）。

## ステップ4.4 やり込み称号＆ミニ復習
- 称号 8 種追加（計 17）：`UnlockCondition` に `allWorldsCleared`／`sRankBossCount`／`maxCombo`／`weaknessWins`／`unlockedLoreCount`／`dailyAllClears` を追加。`PlayerStats.dailyAllClears?`（任意・未設定は 0 扱い）は今日のミッション全クリ時に `applyPlayOutcome` が加算。
- リザルト「おしかった知恵メモ」：`🙈 答えをかくす`⇄`👀 答えをぜんぶ見る`。状態管理は純粋関数 `core/miniReview.ts`。初期は答え表示、0 件ならボタン非表示、全問めくると称賛文。

## ステップ4.5 お遊び新ジャンル＆問題バンク2周目拡充
- お遊びジャンル `いきもの`（`data/fun/animals.ts`、約90問）・`せかいのふしぎ`（`data/fun/wonders.ts`、約100問）を追加。`FUN_GENRES` / `FUN_BANK` に登録するだけで設定チップ・出題・集中モード・リベンジに連動する。
- 問題バンク追記（既存行は不変、末尾追記のみ）：小4〜6・中1〜3 の主要教科各 +25 問前後、中学受験・高校受験の各教科 +24 問（std/mid/top 各 8）。AI による事実・答えの一意性レビュー済み（人間の目視確認は未実施）。

## ステップ 4.6 追加仕様（World 4 原始「恐竜と火の時代」）
- `src/data/worlds/prehistoric.ts`：`PREHISTORIC`（5 ステージ・ボス 5 体：石斧ハンター／恐竜調教師／火のシャーマン長老／マンモス族長／ティラノ大酋長、`bossDebuff: 'wildRoar'`＝野生の咆哮）。`prideHp` は小4 130→245／中3 135→250。バランス検証は `tests/core/prehistoric.test.ts`。
- 解放：`myth-5`（天空の主神）クリア。`WORLDS=[MEDIEVAL, ANCIENT, MYTH, PREHISTORIC]`。`nextStage('myth-5')` は `prehistoric-1`、`prehistoric-5` が最終。解放バナーは既存の汎用処理。
- 相関データ `bossRelations` は 23 組（時代またぎ 2＋原始内 3 を追加）。
- ごほうび：原始スキン 4 種（原始ハンター＝Stage1／羽根飾りシャーマン＝Stage3／マンモス毛皮の勇者＝Stage4／ちびティラノの原始騎士＝全 5 体撃破）、称号 `title-prehistoric-hero`「原始の覇者」。`title-all-worlds` は「四時代を制す大英雄」へ文言更新（全時代クリア条件は従来どおり）。
- BGM：`audio/themes/prehistoric.ts`（A マイナー・ペンタトニック、ティンパニ連打）。ボス攻撃演出 5 種（hunter/tamer/shaman/mammoth/tyranno）を `ATTACK_DRAWERS` に登録、顔アイコンは `bossIcon.ts` に登録。
- 未検証：原始ボス戦・攻撃演出の実画面確認、BGM の聴感、実機 60fps。

## ステップ 4.7 追加仕様（World 5 地底「クリスタル地下帝国」）
- `src/data/worlds/underground.ts`：`UNDERGROUND`（5 ステージ・ボス 5 体：モグラ鉱山長／キノコ賢者／クリスタル騎士／マグマ鍛冶王／地底大帝、`bossDebuff: 'darkness'`＝暗闇）。`prideHp` は小4 135→255／中3 140→260。バランス検証は `tests/core/underground.test.ts`。
- 解放：`prehistoric-5`（ティラノ大酋長）クリア。`WORLDS=[MEDIEVAL, ANCIENT, MYTH, PREHISTORIC, UNDERGROUND]`。`nextStage('prehistoric-5')` は `underground-1`、`underground-5` が最終。解放バナーは既存の汎用処理。
- 相関データ `bossRelations` は 28 組（時代またぎ 3＋地底内 2 を追加）。
- ごほうび：地底スキン 4 種（地底探検家＝Stage1／光るキノコ魔導士＝Stage2／クリスタル聖騎士＝Stage3／装甲モグラの地底騎士＝全 5 体撃破）、称号 `title-underground-hero`「地底帝国の光」。`title-all-worlds` は「五時代を制す大英雄」へ文言更新。
- BGM：`audio/themes/underground.ts`（D マイナー系、クリスタルベル風アルペジオ）。ボス攻撃演出 5 種（mole/mushroom/crystal/magma/emperor）を `ATTACK_DRAWERS` に登録、顔アイコンは `bossIcon.ts` に登録。
- 未検証：地底ボス戦の実画面（攻撃演出は単体描画のみ確認）、BGM の聴感、実機 60fps。

## ステップ 4.8 追加仕様（World 6 未来「ネオン・メガシティ」）
- `src/data/worlds/future.ts`：`FUTURE`（5 ステージ・ボス 5 体：意識高い系エリート／警備ロボット隊長／天才ハッカー／メガ企業 CEO／暴走マザー AI、`bossDebuff: 'hacking'`＝ハッキング）。`prideHp` は小4 140→265／中3 145→270。バランス検証は `tests/core/future.test.ts`。
- 解放：`underground-5`（地底大帝）クリア。`WORLDS` の末尾に `FUTURE`。`nextStage('underground-5')` は `future-1`、`future-5` が最終。
- 相関データ `bossRelations` は 33 組（時代またぎ 3＋未来内 2 を追加。中世側の ID は `elite-student` / `local-lord`）。
- ごほうび：未来スキン 4 種（サイバーハッカー＝Stage1／ネオンパトロール＝Stage2／電脳エンジニア＝Stage4／ホバーバイクの未来騎士＝全 5 体撃破）、称号 `title-future-hero`「未来都市の解放者」。`title-all-worlds` は「六時代を制す大英雄」へ文言更新。
- BGM：`audio/themes/future.ts`（E マイナー系シンセウェーブ）。ボス攻撃演出 5 種（elite/secbot/hacker/ceo/ai）を `ATTACK_DRAWERS` に登録、顔アイコンは `bossIcon.ts`。
- 未検証：未来ボス戦の実画面（攻撃演出は単体描画のみ確認）、BGM の聴感、実機 60fps、`gimmick-treasure.webp` のワールド別読み込み（既存コードに宝箱のワールド別読み込み経路が無いため未対応）。

## ステップ 4.9 追加仕様（World 7 宇宙「銀河帝国からの解放」）
- `src/data/worlds/space.ts`：`SPACE`（5 ステージ・ボス 5 体：宇宙海賊キャプテン／星間官僚エイリアン／ロボット艦長／高次元プリンセス／銀河皇帝、`bossDebuff: 'highGravity'`＝高重力）。`prideHp` は小4 145→275／中3 150→280。バランス検証は `tests/core/space.test.ts`。
- 解放：`future-5`（暴走マザーAI）クリア。`WORLDS` の末尾に `SPACE`。`nextStage('future-5')` は `space-1`、`space-5` が最終。
- 相関データ `bossRelations` は 40 組（時代またぎ 5＋宇宙内 2 を追加）。
- ごほうび：宇宙スキン 4 種（スペースレンジャー＝Stage1／星雲の旅人＝Stage2／銀河提督＝Stage3／ミニUFOの銀河騎士＝全 5 体撃破）、称号 `title-space-hero`「銀河を駆ける英雄」。`title-all-worlds` は「七時代を制す大英雄」へ文言更新。
- **visualKind 衝突の対処**：宇宙の銀河皇帝は素材名の規約上 `visualKind: 'emperor'`（地底大帝と同じ）。攻撃演出と顔アイコンの背景色は `'<assetDir>/<visualKind>'`（例：`space/emperor`）を先に引き、無ければ `<visualKind>` を使う。`drawBossAttack` に末尾引数 `world` を追加。
- BGM：`audio/themes/space.ts`（G マイナー系スペースオペラ）。ボス攻撃演出 5 種（pirate/alien/admiral/princess/space-emperor）。
- 未検証：宇宙ボス戦の実画面（攻撃演出は単体描画のみ確認）、BGM の聴感、実機 60fps、`gimmick-treasure.webp` のワールド別読み込み（既存コードに経路が無く未対応）。

## 宝箱のワールド別アセット
- `gimmick-treasure.webp` を他ギミックと同様に `preloadAssets` で読み込み、`drawGimmick` の `treasure` は `getGimmickImage('treasure')` があればそれを描画、無いワールド（中世〜地底）は従来の🎁お宝袋を描画する。未来＝サイバー宝箱、宇宙＝星雲の宝玉。

## ステップ 4.10 追加仕様（World 8 (EX) カオス「ゆめの落書きワンダーランド」）
- `src/data/worlds/chaos.ts`：`CHAOS`（`extra: true`＝エクストラ時代。5 ステージ・ボス 5 体：空飛ぶネコ魚／つみき巨人／さかさま時計ウサギ／クレヨン怪獣／夢の王様、`bossDebuff: 'chaosDream'`＝ゆめうつつ）。`prideHp` は小4 150→285／中3 155→285（バランス検証は `tests/core/chaos.test.ts`）。
  - 最終ボスの中3 `prideHp` は、指示書の目安 290 では「全部弱点・道中 5/7 正解」の一部パターンで撃破が間に合わないため 285 にした（宇宙 280 より高い）。
- 解放：`space-5`（銀河皇帝）クリア。`WORLDS` の末尾に `CHAOS`（全 8 時代・全 40 ステージ）。`nextStage('space-5')` は `chaos-1`、`chaos-5` が最終。
- `WorldDef.extra`：EX 時代の印。称号 `title-all-worlds`（七時代）は `allWorldsCleared` に `mainOnly: true` を付けて EX を除外（文言どおり「七時代」のまま）。EX を含む全 8 時代制覇は新称号 `title-all-worlds-master`「全8時代を制した知恵の大英雄」。
- 相関データ `bossRelations` は 48 組（時代またぎ 6＋カオス内 2）。
- ごほうび：カオススキン 4 種（お絵かき勇者＝Stage1／パジャマ勇者＝Stage2／レインボー怪獣きぐるみ＝Stage4／虹の紙ヒコーキの夢騎士＝全 5 体撃破）、称号 `title-chaos-hero`「お絵かき世界の伝説」。
- 解放祝福：EX 時代が解放された時、リザルトに「🌈 エクストラ時代『…』が解放された！！」を表示（通常時代は 🌍 の従来文言）。
- BGM：`audio/themes/chaos.ts`（C 長調のおもちゃ箱ファンタジー）。ボス攻撃演出 5 種（catfish/blocks/rabbit/monster/dreamking）。
- 未検証：BGM の聴感、実機 60fps、`gimmick-treasure.webp` のワールド別読み込み（宝箱ギミックが道中に出る場面は未確認）。
