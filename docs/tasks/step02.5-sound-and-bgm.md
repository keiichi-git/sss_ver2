# ステップ 2.5 実装指示書：サウンド全面実装（オーケストラ風 BGM・強化鼓動切迫演出・全 SE・ミュート設定）

## 目的
Phase 2 の総仕上げとして、**外部音声ファイル不要・Web Audio API 合成による「オーケストラ・シンフォニック風」の BGM＆全 SE** を実装する。
オーナーが試聴・承認した **コンサートホール残響・ストリングス合奏・金管（トランペット＋フレンチホルン）・音程つきティンパニ・ハープ・強化版鼓動（BGM ダッキング付き）** の音色レシピ＆楽譜データをそのまま採用し、品質ブレなく仕上げること。

着手前に必ず `CLAUDE.md`、`docs/WORLD_DESIGN.md`（とくに §9）、`docs/UI_DESIGN.md`、`docs/ROADMAP.md`、`docs/SPEC.md` を読み込み、ルールを遵守すること。

---

## 着手時の必須手順（Antigravity 連携）
1. 作業ブランチ（例：`feat/step02-5-sound-and-bgm`）を作成する。
2. **実装を始める前に**、`docs/tasks/README.md` と `docs/ROADMAP.md` のステップ 2.5 を `- [ ]` から **`- [-]`** に更新してコミット・`git push` し、**Draft PR（タイトル例：`[WIP] ステップ2.5：オーケストラ風サウンド全面実装（BGM・鼓動切迫・SE）`）** を作成する。

---

## 実装スコープ

### 1. 端末設定の純粋ロジック＆永続化（`src/core/audioSettings.ts`, `src/storage/audioStore.ts`）
- **純粋ロジック（`src/core/audioSettings.ts`・Vitest 単体テスト必須）**：
  - `AudioSettings = { muted: boolean; bgmEnabled: boolean; seEnabled: boolean }`
  - 初期値（オーナー決定）：**最初から音 ON**（`{ muted: false, bgmEnabled: true, seEnabled: true }`）。
  - `parseAudioSettings(raw: string | null): AudioSettings`（破損 JSON は既定値へフォールバック）。
  - `isBgmAudible(s)`＝`!s.muted && s.bgmEnabled`、`isSeAudible(s)`＝`!s.muted && s.seEnabled`。
- **永続化（`src/storage/audioStore.ts`）**：
  - `localStorage` キー `manashoo.audio` に保存し、次回起動時も設定を維持する（全セーブ枠共通の端末設定）。

### 2. オーケストラ・シンフォニック Web Audio エンジン（`src/audio/synth.ts`）
オーナー試聴・承認済みの以下の音響構成を忠実に実装すること（Web Audio 非対応環境やテスト実行時は例外を投げず安全に no-op）：

- **マスター＆コンサートホール残響バス**：
  - `bgmBus` → `dryBus(0.82)` → `masterGain` → `DynamicsCompressor(threshold: -12, ratio: 4)` → `destination`
  - `ConvolverNode` に 1.45 秒・ステレオ・指数減衰（`decay 2.7` ＋ 1-pole ローパス平滑化）のホール残響インパルス応答を自動生成し、`reverbBus` → `convolver` → `wetGain(0.34)` → `masterGain` へセンド接続。
  - 各楽器は `route(node, reverbSend, isBgm)` で `bgmBus`（SE・鼓動・チック音は `isBgm = false` で直接 `dryBus`）と `reverbBus` へ送る。
- **オーケストラ楽器プリセット（7 種＋鼓動）**：
  1. **金管セクション（`playBrassSection`）**：デチューン 2 音 `sawtooth(1.0, 1.0035)` ＋ 1 オクターブ下のフレンチホルン `triangle(0.5)` → ローパスフィルタ（アタック 0.055s で開く）。`reverbSend: 0.55`。
  2. **ストリングス合奏（`playStringsChord`）**：和音各音に ±0.4% デチューンの `sawtooth`、やわらかいアタック（0.14s）＋温かいローパスフィルタ。`reverbSend: 0.75`。
  3. **スタッカート／トレモロ弦（`playStaccatoString`）**：±0.3% デチューン `sawtooth` ＋ `bandpass(freq*2.2, Q=0.9)`。ボス本気モード＆切迫時に使用。
  4. **コンサートハープ（`playHarp`）**：`triangle` ＋ 速いローパス減衰（4200Hz → 950Hz）。`reverbSend: 0.65`。
  5. **チェロ／コントラバス（`playCelloBass`）**：`sawtooth` ＋ 1 オクターブ下 `triangle` ＋ ローパス（520→220Hz）。
  6. **音程つきティンパニ（`playTimpani`）**：主音／属音 MIDI に対し `base*1.45 → base` へ 0.065s でピッチドロップする `sine`（余韻 0.34s）。
  7. **マーチングスネア＆クラッシュシンバル（`playSnare` / `playCymbal`）**：プリ生成ノイズバッファ＋バンドパス（1700Hz）／ハイパス（4600Hz）。
  8. **★強化版・鼓動（`playHeartbeat(time, intensity)`・オーナーこだわりポイント）**：
     - 鼓動が鳴る瞬間だけ `bgmBus.gain` を一瞬ダッキング（`0.62` へ 25ms で沈め、280ms で `0.95` へ戻す）し、オーケストラの上から「ドッ・クン！」がハッキリ前面に飛び出すようにする。
     - 1 打目（Lub）＋ 125ms 後の 2 打目（Dub・音量 0.8 倍）の 2 連打。
     - 各打は **重低音サイン波（118→42Hz / 96→36Hz）** に加えて、**スマホスピーカーでも胸に響く中低域ボディパンチ（`triangle` 175Hz / 145Hz ＋ ローパス 340Hz）** を重ねる（`isBgm = false`、音量 `Math.min(1.0, 0.72 * intensity)`）。

### 3. 中世ワールドの楽譜データ ＆ 時代別テーマ構造（`src/audio/themes/medieval.ts`, `src/audio/themes/index.ts`, `src/data/worlds/medieval.ts`）
- `WorldUiTheme` に `bgmTheme?: string`（中世＝`'medieval'`）を追加し、将来の時代切り替え（古代・神話・現代・宇宙）で `themes/` に曲テーマを足すだけで差し替え可能にする。
- **承認済みの中世楽譜データ（64 ステップ＝8 分音符×8 小節ループ）**：
  - **① 道中行進曲「王都への大行進」**（D メジャー・通常 BPM `136`／**革命フィーバー時 BPM `150` ＋ `+2` 半音転調［E メジャー］＋高音ハープ＆細かいスネア追加**）：
    ```ts
    ROAD_LEAD = [
      74,null,78,null, 81,null,81,83,  81,null,78,null, 74,null,null,null,
      79,null,78,null, 76,null,74,null, 76,null,78,null, 81,null,null,null,
      83,null,86,null, 85,null,83,null, 81,null,78,null, 79,null,78,null,
      76,null,78,null, 79,null,81,null, 83,null,85,null, 86,null,null,null,
    ];
    ROAD_BASS = [
      50,null,57,null, 50,null,57,null, 50,null,57,null, 50,null,54,null,
      55,null,50,null, 55,null,50,null, 57,null,52,null, 57,null,55,null,
      59,null,54,null, 59,null,54,null, 55,null,50,null, 55,null,54,null,
      52,null,55,null, 57,null,52,null, 57,null,57,null, 50,null,null,null,
    ];
    ROAD_CHORDS = [
      [62,66,69],[62,66,69],[67,71,74],[69,73,76],
      [71,74,78],[67,71,74],[64,67,71],[69,73,76],
    ];
    ROAD_TIMP = [38, 38, 43, 45, 47, 43, 40, 45];
    ```
  - **② ボス交響曲「王座の決戦」**（D マイナー・通常 BPM `146`／**本気必殺技モード BPM `158`＋16 分刻み弦＆ティンパニ増強**）：
    ```ts
    BOSS_LEAD = [
      74,null,74,77, 81,null,79,null, 77,null,76,null, 74,null,72,null,
      70,null,74,null, 77,null,76,null, 72,null,76,null, 79,null,null,null,
      81,null,81,82, 81,null,79,null, 77,null,79,null, 81,null,84,null,
      82,null,81,null, 79,null,77,null, 76,null,79,null, 81,null,null,null,
    ];
    BOSS_BASS = [
      50,50,50,50, 50,50,53,50, 50,50,50,50, 50,50,48,50,
      46,46,46,46, 46,46,50,46, 48,48,48,48, 48,48,52,48,
      50,50,50,50, 50,50,57,50, 53,53,53,53, 53,53,57,53,
      55,55,55,55, 55,55,58,55, 57,57,57,57, 57,57,55,52,
    ];
    BOSS_CHORDS = [
      [57,62,65],[57,62,65],[58,62,65],[60,64,67],
      [57,62,65],[60,65,69],[58,62,67],[57,61,64],
    ];
    BOSS_TIMP = [38, 38, 34, 36, 38, 41, 43, 45];
    ```
  - **★ボス戦の制限時間切迫連動（3 層演出）**：
    - `ask` フェーズで残り時間 `remainingSec <= 2.5` になると `urgency = (2.5 - remainingSec) / 2.5`（0〜1）が上昇：
      1. **強化鼓動 `playHeartbeat`**：間隔が `0.62s → 0.32s` へ加速しながら鳴り響く（強度 `0.85 + urgency * 0.5`）。
      2. **BGM 加速＋半音じり上がり＋弦トレモロ＋時計チック**：BPM が最大 `+32` 加速し、`urgency > 0.6`（残り約 1 秒）でメロディ＆コード全体が **＋1 半音上昇**、高音弦トレモロ＆残り 2.2 秒以下で時計チック音が重なる。
      3. **回答瞬間の解放**：解答した瞬間に `urgency = 0` にリセットされ、正解・会心の論破の爽快 SE へ一気に解放される！
  - **③ タイトル曲**（D メジャー・ゆったり勇ましい BPM `108` 程度のハープ＆ストリングス＆ホルン中心の軽快な序曲、主張しすぎず心地よいループ）
  - **④ リザルトジングル**：
    - 勝利ファンファーレ（試聴承認済みの `D5-D5-D5-F#5-A5-D6` 金管＋ストリングス和音＋ハープグリッサンド＋ティンパニ＆シンバル。S ランク時はさらに華やかな締め！）
    - 敗北ジングル（悔しくもコミカルで「もう 1 回！」と思える短い下降フレーズ）

### 4. 全効果音（SE）の接続（`src/audio/se.ts`, `src/render/runnerScene.ts`, `src/render/bossBattle.ts`, `src/ui/`）
- **UI**：ボタンタップ（軽快な木／ハープ系クリック）
- **開幕カットイン**：ボス登場ティンパニ「ドン！」、群衆奮起の短いホルン気合音
- **道中ゲート**：
  - 通常正解：コンボ数に応じて D メジャー音階（`[62,64,66,67,69,71,73,74]`）を半音・全音ステップで駆け上がるハープ＋金管チャイム！
  - ⚡弱点突き正解：豪華な上昇アルペジオ＋シンバル
  - ゲート誤答：コミカルな低音弾け音（ブザーっぽくない）
- **突撃（ダッシュ）**：進軍ラッパ `D5-F#5-A5-D6`＋ティンパニ＆シンバル（長押し連打で鳴りすぎないよう開始時 1 回鳴らす）
- **進化・フィーバー・リベンジ**：知恵レベル進化（キラキラ上昇ハープ）、革命フィーバー突入（燃え上がる金管＆シンバル）、🔥リベンジ成功（スカッとする雪辱キメ音）
- **道中ギミック**：王宮衛兵 押し勝ち／突撃吹き飛ばし、木柵・大樽ヒット／フィーバー無敵粉砕、はぐれ村人合流（ポンポンポン！）、まもりの盾獲得（シャキーン！）、盾ガード発動（パリン！と防ぐクリスタル音）
- **ボス戦**：突撃ヒット（ティンパニ＆ブラス）、**⚡会心の論破！！**（雷撃＆大金管和音＋シンバル）、ボス踏ん張り、本気必殺技チャージ＆反撃被弾

### 5. UI ＆ ブラウザマナー（`index.html`, `src/ui/title.ts`, `src/ui/hud.ts`, `src/main.ts`）
- **ワンタップ `🔊 / 🔇` ミュートボタン**：
  - タイトル画面の右上（または既存ヘッダーに自然に収まる位置）と、プレイ画面（HUD）の右上に、操作の邪魔にならない丸いミュートボタンを配置。
- **設定モーダル**：
  - 「🎵 BGM」「🔔 効果音」の個別 ON/OFF トグルを追加（変更は即座に反映＆`localStorage` 保存）。
- **自動再生制限＆バックグラウンド停止**：
  - 最初のユーザー操作（`pointerdown` / `keydown`）で `sound.unlock()` を呼び、タイトル BGM 等を自然に開始。
  - `document.addEventListener('visibilitychange', ...)` でタブが裏に回ったら即座に BGM・タイマー音を停止し、復帰したら再開する。

---

## 完了条件・検品手順
1. `src/core/audioSettings.ts`（既定 ON・パース・破損フォールバック・`isBgmAudible`/`isSeAudible`）および `src/audio/` の安全動作（AudioContext 不在環境でも例外を出さないこと）の Vitest 単体テストを追加し、`npm run typecheck` / `npm run test` / `npm run build` がすべて成功すること。
2. ゲームデザイナー担当が PC（横長）とスマホ（縦長 390×844 目安）で、以下をスクリーンショット検品すること：
   - タイトル画面・プレイ画面の `🔊/🔇` ボタンが既存のロゴ・プレイヤー切替・進捗バー・吹き出しと重ならず綺麗に収まっていること
   - 設定モーダルの BGM / 効果音トグルがスマホ画面で見やすく収まっていること
3. 実装に合わせて `docs/SPEC.md`（および `docs/UI_DESIGN.md`）を最新化し、`docs/tasks/README.md` と `docs/ROADMAP.md` のステップ 2.5 を `- [x]` に更新すること。
4. PR を Ready にして `main` へマージし、GitHub Actions（`Deploy to GitHub Pages`）のビルド・デプロイ成功を確認してオーナーへ日本語で報告すること。
