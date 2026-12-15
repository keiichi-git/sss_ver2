// サウンド公開 API の契約。描画・UI はこの型だけを知ればよい。
export type BgmTrack = 'title' | 'road' | 'boss';

export type SeName =
  | 'click' // ボタンタップ
  | 'bossIntro' // 開幕カットイン：ボス登場ティンパニ
  | 'crowdRally' // 群衆奮起（ホルン気合）
  | 'gateCorrect' // 通常正解（arg=combo）
  | 'gateWeak' // ⚡弱点突き正解
  | 'gateWrong' // ゲート誤答（コミカル低音）
  | 'dash' // 突撃開始（進軍ラッパ）
  | 'evolve' // 知恵レベル進化
  | 'fever' // 革命フィーバー突入
  | 'revenge' // リベンジ成功
  | 'guardWin' // 王宮衛兵 押し勝ち
  | 'guardSmash' // 王宮衛兵 突撃吹き飛ばし
  | 'barricadeHit' // 木柵・大樽ヒット
  | 'barricadeSmash' // フィーバー無敵粉砕
  | 'villager' // はぐれ村人合流
  | 'shieldGet' // まもりの盾獲得
  | 'shieldGuard' // 盾ガード発動
  | 'bossHit' // ボス戦 突撃ヒット
  | 'bossCritical' // ⚡会心の論破
  | 'bossStand' // ボス踏ん張り
  | 'bossCharge' // 本気必殺技チャージ
  | 'bossCounter'; // 反撃被弾

export interface BgmMode {
  fever: boolean; // 道中：革命フィーバー（BPM150・+2半音・高音ハープ＆細かいスネア）
  ultimate: boolean; // ボス：本気必殺技モード（BPM158・16分弦＆ティンパニ増強）
}

/** 画面側が使う窓口（src/audio/sound.ts の `sound`） */
export interface SoundApi {
  /** 最初のユーザー操作で呼ぶ（AudioContext 生成/resume） */
  unlock(): void;
  /** AudioContext が再生状態か（unlock 完了の判定用） */
  isRunning(): boolean;
  getSettings(): import('../core/audioSettings').AudioSettings;
  /** 設定変更（保存・即反映） */
  update(patch: Partial<import('../core/audioSettings').AudioSettings>): void;
  onChange(fn: (s: import('../core/audioSettings').AudioSettings) => void): () => void;
  playBgm(track: BgmTrack, themeId?: string): void;
  stopBgm(): void;
  setBgmMode(mode: Partial<BgmMode>): void;
  /** ボス ask の切迫度 0〜1（0 で解放）。1 フレームごとに呼んでよい */
  setUrgency(u: number): void;
  se(name: SeName, arg?: number): void;
  jingle(kind: 'win' | 'lose', rank?: 'S' | 'A' | 'B' | 'C'): void;
  /** タブが裏に回った／戻った */
  setSuspended(on: boolean): void;
}
