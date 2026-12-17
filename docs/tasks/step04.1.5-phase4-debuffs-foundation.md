# ステップ 4.1.5：Phase 4 後半（World 4〜8）共通土台整備 ＆ 時代大将デバフ全 8 種・神話クリア称号

## 目的
World 4「原始」〜 World 8「EX カオス」の追加を「データ＋素材を足すだけ」で爆速・安全に進められるよう、**画像アセット不要で先に実装できる共通土台**をまとめて整備する。
あわせて、World 3「神話」で抜けていた全 5 ボス撃破称号を補完し、中世・古代・神話の報酬バランスを揃える。

---

## 1. 着手前ルール（必須）
- 着手前に作業ブランチ（例：`feat/step04-1-5-phase4-foundation`）を作成し、`docs/tasks/README.md` と `docs/ROADMAP.md` の本ステップを `- [-]` にして commit / push し、Draft PR を作成すること。
- `CLAUDE.md`・`docs/SPEC.md`・`docs/FUTURE_WORLDS.md`・`docs/UI_DESIGN.md` を確認すること。
- 既存の中世・古代・神話のプレイ体験やテストを壊さないこと。

---

## 2. 実装仕様

### 2.1 時代大将デバフ残り 5 種の実装（全 8 時代ぶん完備）
`src/core/types.ts` の `StageDebuffKind`、`src/core/debuffs.ts`、`src/data/debuffs.ts` を拡張し、World 4〜8 の時代大将デバフ 5 種を先に実装する（まだ該当ワールドが未実装の間は通常プレイでは発動しないが、単体テストで全 8 種の挙動を 100% 保証する）。

1. **`wildRoar`（野生の咆哮／World 4 原始）**
   - 表示：`{ icon: '🦖', label: '野生の咆哮', desc: '道中の 衛兵と 障害物が パワーアップ！' }`
   - 純粋関数：`gimmickExtraPower(kind): number`（`wildRoar` のとき `3`、それ以外は `0`）
   - 接続：`src/main.ts` / `RunnerScene` で `buildRoadGimmicks` に渡す `extraPower` に `gimmickExtraPower(debuff)` を加算する（エンドレスのウェーブ加算と合算）。

2. **`darkness`（暗闇／World 5 地底）**
   - 表示：`{ icon: '🌑', label: '暗闇', desc: 'まわりが くらい！ リーダーの 光を たよりに 進め！' }`
   - 純粋関数：`isDarknessDebuff(kind): boolean`
   - 接続：道中ランナー描画（`src/render/runnerScene.ts`）で `isDarknessDebuff(state.debuff)` が `true` の間、先頭リーダーの位置を中心に明るい円形ランタン光（ラジアルグラデーション）を残し、周囲を半透明の暗い紺黒（最大不透明度 `0.72` 程度）で覆うビネット演出を重ねる。
   - **視認性絶対ルール**：問題文吹き出し・ゲートの 2 択文字・人数バッジ・HUD は暗闇の下に隠さず、常に 100% 鮮明に読めるようにすること（革命フィーバーでデバフを打ち砕いた瞬間にパッと明るくなる演出付き）。

3. **`hacking`（ハッキング／World 6 未来）**
   - 表示：`{ icon: '💻', label: 'ハッキング', desc: '⚡弱点突きゲートが ふえて サイバーノイズが はしる！' }`
   - 純粋関数：
     - `isHackingDebuff(kind): boolean`
     - `applyDebuffToLayout(layout: RoundLayout, kind): RoundLayout`：`hacking` のとき、道中の通常ゲートから 1 か所（通常ステージは index `1`、エンドレスは index `0`。すでに `bonusIndexes` にある場合は空きから 1 つ）を `bonusIndexes` / `hardIndexes` に追加した新しい `RoundLayout` を返す（非破壊）。ハイリスク・ハイリターン（正解で ×2/×1.5、誤答で ÷2/÷1.5）の緊張感を作る。
   - 接続：出陣時の問題生成・`createGame` に `applyDebuffToLayout` を通す。さらに `isHackingDebuff(state.debuff)` が `true` の間、道中ゲート接近時にゲートの枠まわりにシアン＆マゼンタの軽いサイバー走査線演出を重ねる（※文字自体は常に鮮明に読めること）。

4. **`highGravity`（高重力／World 7 宇宙）**
   - 表示：`{ icon: '🪐', label: '高重力', desc: '左右の うごきが すこし 重くなる！' }`
   - 純粋関数：`gravityMoveMultiplier(kind): number`（`highGravity` のとき `0.62`、それ以外は `1`）
   - 接続：`src/render/runnerScene.ts` の `followAxis(this.crowdX, target, dt, FOLLOW_RATE * m, FOLLOW_MAX_SPEED * m)` に適用する（操作不能にはせず、ずっしり重い手触りにする）。革命フィーバーで打ち砕いたら即 `1` に戻る。

5. **`chaosDream`（ゆめうつつ／World 8 EX カオス）**
   - 表示：`{ icon: '🌀', label: 'ゆめうつつ', desc: '過去 7 時代の デバフの どれかが ランダムに はつどう！' }`
   - 純粋関数：`resolveEffectiveDebuff(kind: StageDebuffKind | undefined, rng: Rng): StageDebuffKind | undefined`
     - `chaosDream` のとき、`['pressure', 'curse', 'divinePunishment', 'wildRoar', 'darkness', 'hacking', 'highGravity']` から `rng` で 1 つを選んで返す。それ以外はそのまま返す。
   - 接続：`src/core/roundSetup.ts`（または出陣処理）で、`purify`（きよめの水）チェックの後に `resolveEffectiveDebuff` で実効デバフへ展開する（きよめの水を持っていれば `chaosDream` ごと浄化できる）。展開されたときは出陣トーストで「🌀 ゆめうつつ → ○○ がはつどう！」のように表示して分かりやすくする。

### 2.2 神話クリア称号の追加（`src/data/rewards.ts`）
- `TITLES` に World 3「神話」の全 5 ボス撃破称号を追加する（中世 `title-medieval-hero`・古代 `title-ancient-hero` と揃える）：
  - `{ id: 'title-myth-hero', label: '天空と深淵の覇者', condition: { type: 'worldCleared', worldId: 'myth' }, hint: '神話の ボス5人を ぜんいん たおす' }`

---

## 3. 単体テスト（Vitest）
- `tests/core/debuffs.test.ts` を拡張し、全 8 種のデバフを網羅検証すること：
  - `DEBUFF_KINDS` に 8 種すべて含まれ、`DEBUFF_INFO` に全種の表示定義があること
  - `gimmickExtraPower('wildRoar') === 3`、それ以外は `0`
  - `isDarknessDebuff` / `isHackingDebuff` の判定
  - `applyDebuffToLayout(STANDARD_LAYOUT, 'hacking')` で `bonusIndexes` が 1 増えること（元の `STANDARD_LAYOUT` を破壊しないこと）、エンドレスレイアウトでも動作すること
  - `gravityMoveMultiplier('highGravity') < 1`、それ以外は `1`
  - `resolveEffectiveDebuff('chaosDream', rng)` が過去 7 種のいずれかを返し、`chaosDream` 自身は返さないこと
- `tests/core/rewards.test.ts` に `title-myth-hero` が神話 5 ボス撃破で解放されるテストを追加すること。

---

## 4. UI 検品 ＆ 完了条件
- PC 横画面・スマホ縦画面（390×844）で、ごほうび画面（称号一覧に `天空と深淵の覇者` が崩れず表示されること）を確認すること。
- `npm run typecheck` / `npm run test` / `npm run build` すべて成功。
- `docs/SPEC.md` 更新、`docs/tasks/README.md`・`docs/ROADMAP.md` を `- [x]` に更新 → PR マージ → デプロイ確認。
