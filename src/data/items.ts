// ストックアイテム全 10 種の定義。
export type ItemId = 'purify' | 'shield' | 'hourglass' | 'reviveOrb' | 'horn' | 'torch' | 'magnifier' | 'scroll' | 'weakMemo' | 'ooparts';
export type ItemMode = 'auto' | 'tap';

export interface ItemDef {
  id: ItemId;
  icon: string;
  name: string;
  mode: ItemMode;
  desc: string;
  hint: string; // 入手ヒント
  rare?: boolean;
}

export const ITEMS: ItemDef[] = [
  { id: 'purify', icon: '🧪', name: 'きよめの水', mode: 'auto', desc: 'ついている デバフを その場で はらう！', hint: 'ステージクリアや お宝袋で ゲット' },
  { id: 'shield', icon: '🛡️', name: '黄金の大盾', mode: 'auto', desc: 'さいしょから 「まもりの盾」を 1まい もって スタート！', hint: 'ステージクリアや お宝袋で ゲット' },
  { id: 'hourglass', icon: '⏳', name: '時の砂時計', mode: 'auto', desc: 'ボスせんの せいげん時間が 1.5びょう のびる！', hint: 'ステージクリアや お宝袋で ゲット' },
  { id: 'reviveOrb', icon: '💎', name: '不思議な玉', mode: 'auto', desc: 'ちからつきても 1かいだけ ボスせんの まえから やりなおし！', hint: 'とても レア！ Sランククリアで でやすい', rare: true },
  { id: 'horn', icon: '📯', name: '援軍の角笛', mode: 'tap', desc: 'なかま 25にんが かけつけて ごうりゅう！', hint: 'ステージクリアや お宝袋で ゲット' },
  { id: 'torch', icon: '🔥', name: '闘志のたいまつ', mode: 'tap', desc: 'つぎの せいかい 1かいだけ ふえる人数が 2ばい！', hint: 'ステージクリアや お宝袋で ゲット' },
  { id: 'magnifier', icon: '🔍', name: '虫眼鏡', mode: 'tap', desc: 'つぎの 1もんだけ ただしい こたえが ピカッと ひかる！', hint: 'ステージクリアや お宝袋で ゲット' },
  { id: 'scroll', icon: '📜', name: '秘伝書', mode: 'tap', desc: 'リーダーが ぶんしん！ ボスせんの こうげきが 2ばい！', hint: 'ステージクリアや お宝袋で ゲット' },
  { id: 'weakMemo', icon: '📝', name: '敵の弱みメモ', mode: 'tap', desc: 'つぎの ボスもんだいに せいかいで かならず 会心の論破！（まちがえると きえる）', hint: 'ステージクリアや お宝袋で ゲット' },
  { id: 'ooparts', icon: '🔮', name: 'オーパーツ', mode: 'tap', desc: 'ふしぎな ちから！ ほかの アイテムの こうかが ランダムで 1つ はつどう！', hint: 'レア！ Sランククリアで でやすい', rare: true },
];

export const ITEM_IDS: readonly ItemId[] = ITEMS.map((i) => i.id);
export const getItemDef = (id: string): ItemDef | undefined => ITEMS.find((i) => i.id === id);
