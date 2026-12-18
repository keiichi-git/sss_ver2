// ごほうび（リーダー着せ替え・称号）の定義。新ワールドはここへ追記するだけでスキンを増やせる。
export type UnlockCondition =
  | { type: 'always' }
  | { type: 'wins'; n: number }
  | { type: 'totalCorrect'; n: number }
  | { type: 'feverCount'; n: number }
  | { type: 'maxCrowd'; n: number }
  | { type: 'criticalWins'; n: number }
  | { type: 'revengeWins'; n: number }
  | { type: 'endlessBestStreak'; n: number }
  | { type: 'anyRankS' }
  | { type: 'bossDefeated'; bossId: string }
  | { type: 'worldCleared'; worldId: string }
  | { type: 'allWorldsCleared'; mainOnly?: boolean }
  | { type: 'sRankBossCount'; n: number }
  | { type: 'maxCombo'; n: number }
  | { type: 'weaknessWins'; n: number }
  | { type: 'unlockedLoreCount'; n: number }
  | { type: 'dailyAllClears'; n: number };

export interface SkinDef {
  id: string;
  name: string;
  /** 素材ディレクトリ（public/assets/<assetWorld>/<file>.webp） */
  assetWorld: string;
  file: string;
  auraColor: string;
  condition: UnlockCondition;
  /** ロック中に見せる解放条件の文言（やさしい日本語） */
  hint: string;
}

export interface TitleDef {
  id: string;
  label: string;
  condition: UnlockCondition;
  hint: string;
}

export const DEFAULT_SKIN_ID = 'default';

export const SKINS: SkinDef[] = [
  { id: 'default', name: '反逆の勇者', assetWorld: 'medieval', file: 'leader-hero', auraColor: '#EF4444', condition: { type: 'always' }, hint: 'さいしょから つかえる' },
  { id: 'medieval-wizard', name: '星詠みの魔法使い', assetWorld: 'medieval', file: 'leader-skin-wizard', auraColor: '#6366F1', condition: { type: 'totalCorrect', n: 50 }, hint: 'あわせて 50もん せいかいする' },
  { id: 'medieval-pirate', name: '七つの海の海賊', assetWorld: 'medieval', file: 'leader-skin-pirate', auraColor: '#0D9488', condition: { type: 'feverCount', n: 5 }, hint: '革命フィーバーを 5かい おこす' },
  { id: 'medieval-gold-knight', name: '黄金の革命騎士', assetWorld: 'medieval', file: 'leader-skin-gold-knight', auraColor: '#F59E0B', condition: { type: 'anyRankS' }, hint: 'どれかの ボスに ランクSで かつ' },
  { id: 'medieval-king', name: '王冠の民衆王', assetWorld: 'medieval', file: 'leader-skin-king', auraColor: '#DC2626', condition: { type: 'bossDefeated', bossId: 'king' }, hint: 'ステージ5の 国王を たおす' },
  { id: 'medieval-horse-knight', name: '白馬の騎士', assetWorld: 'medieval', file: 'leader-skin-horse-knight', auraColor: '#2563EB', condition: { type: 'worldCleared', worldId: 'medieval' }, hint: '中世の ボス5人を ぜんいん たおす' },
  { id: 'medieval-general', name: '不屈の連覇将軍', assetWorld: 'medieval', file: 'leader-skin-general', auraColor: '#B91C1C', condition: { type: 'endlessBestStreak', n: 5 }, hint: 'エンドレスで 5れんぱ する' },
  { id: 'ancient-traveler', name: '砂漠の旅人', assetWorld: 'ancient', file: 'leader-skin-traveler', auraColor: '#F59E0B', condition: { type: 'bossDefeated', bossId: 'ancient-scribe' }, hint: '古代 ステージ1の 書記官を たおす' },
  { id: 'ancient-priest', name: '星読みの古代神官', assetWorld: 'ancient', file: 'leader-skin-priest', auraColor: '#6366F1', condition: { type: 'bossDefeated', bossId: 'ancient-dancer' }, hint: '古代 ステージ3の 踊り子を たおす' },
  { id: 'ancient-pharaoh', name: '黄金ファラオの装束', assetWorld: 'ancient', file: 'leader-skin-pharaoh', auraColor: '#FACC15', condition: { type: 'bossDefeated', bossId: 'ancient-pharaoh' }, hint: '古代 ステージ5の ファラオを たおす' },
  { id: 'ancient-camel-knight', name: 'ラクダの砂漠騎士', assetWorld: 'ancient', file: 'leader-skin-camel-knight', auraColor: '#0EA5E9', condition: { type: 'worldCleared', worldId: 'ancient' }, hint: '古代の ボス5人を ぜんいん たおす' },
  { id: 'myth-messenger', name: '翼のメッセンジャー', assetWorld: 'myth', file: 'leader-skin-messenger', auraColor: '#38BDF8', condition: { type: 'bossDefeated', bossId: 'myth-hermes' }, hint: '神話 ステージ1の 翼の使者を たおす' },
  { id: 'myth-sage', name: '神話の大賢者', assetWorld: 'myth', file: 'leader-skin-sage', auraColor: '#10B981', condition: { type: 'bossDefeated', bossId: 'myth-athena' }, hint: '神話 ステージ3の 知恵の女神を たおす' },
  { id: 'myth-abyss', name: '星海の深淵ローブ', assetWorld: 'myth', file: 'leader-skin-abyss', auraColor: '#7C3AED', condition: { type: 'bossDefeated', bossId: 'myth-cthulhu' }, hint: '神話 ステージ4の 深淵の古き神を たおす' },
  { id: 'myth-pegasus-knight', name: 'ペガサスの天界騎士', assetWorld: 'myth', file: 'leader-skin-pegasus-knight', auraColor: '#FDE047', condition: { type: 'worldCleared', worldId: 'myth' }, hint: '神話の ボス5人を ぜんいん たおす' },
  { id: 'prehistoric-hunter', name: '原始ハンター', assetWorld: 'prehistoric', file: 'leader-skin-hunter', auraColor: '#F97316', condition: { type: 'bossDefeated', bossId: 'prehistoric-hunter' }, hint: '原始 ステージ1の 石斧ハンターを たおす' },
  { id: 'prehistoric-shaman', name: '羽根飾りシャーマン', assetWorld: 'prehistoric', file: 'leader-skin-shaman', auraColor: '#EF4444', condition: { type: 'bossDefeated', bossId: 'prehistoric-shaman' }, hint: '原始 ステージ3の 火のシャーマン長老を たおす' },
  { id: 'prehistoric-mammoth', name: 'マンモス毛皮の勇者', assetWorld: 'prehistoric', file: 'leader-skin-mammoth', auraColor: '#38BDF8', condition: { type: 'bossDefeated', bossId: 'prehistoric-mammoth' }, hint: '原始 ステージ4の マンモス族長を たおす' },
  { id: 'prehistoric-tyranno-knight', name: 'ちびティラノの原始騎士', assetWorld: 'prehistoric', file: 'leader-skin-tyranno-knight', auraColor: '#22C55E', condition: { type: 'worldCleared', worldId: 'prehistoric' }, hint: '原始の ボス5人を ぜんいん たおす' },
  { id: 'underground-explorer', name: '地底探検家', assetWorld: 'underground', file: 'leader-skin-explorer', auraColor: '#38BDF8', condition: { type: 'bossDefeated', bossId: 'underground-mole' }, hint: '地底 ステージ1の モグラ鉱山長を たおす' },
  { id: 'underground-mushroom', name: '光るキノコ魔導士', assetWorld: 'underground', file: 'leader-skin-mushroom', auraColor: '#F472B6', condition: { type: 'bossDefeated', bossId: 'underground-mushroom' }, hint: '地底 ステージ2の キノコ賢者を たおす' },
  { id: 'underground-crystal', name: 'クリスタル聖騎士', assetWorld: 'underground', file: 'leader-skin-crystal', auraColor: '#67E8F9', condition: { type: 'bossDefeated', bossId: 'underground-crystal' }, hint: '地底 ステージ3の クリスタル騎士を たおす' },
  { id: 'underground-mole-knight', name: '装甲モグラの地底騎士', assetWorld: 'underground', file: 'leader-skin-mole-knight', auraColor: '#A78BFA', condition: { type: 'worldCleared', worldId: 'underground' }, hint: '地底の ボス5人を ぜんいん たおす' },
  { id: 'future-hacker', name: 'サイバーハッカー', assetWorld: 'future', file: 'leader-skin-hacker', auraColor: '#EC4899', condition: { type: 'bossDefeated', bossId: 'future-elite' }, hint: '未来 ステージ1の 意識高い系エリートを たおす' },
  { id: 'future-patrol', name: 'ネオンパトロール', assetWorld: 'future', file: 'leader-skin-patrol', auraColor: '#3B82F6', condition: { type: 'bossDefeated', bossId: 'future-secbot' }, hint: '未来 ステージ2の 警備ロボット隊長を たおす' },
  { id: 'future-engineer', name: '電脳エンジニア', assetWorld: 'future', file: 'leader-skin-engineer', auraColor: '#22D3EE', condition: { type: 'bossDefeated', bossId: 'future-ceo' }, hint: '未来 ステージ4の メガ企業CEOを たおす' },
  { id: 'future-hoverbike-knight', name: 'ホバーバイクの未来騎士', assetWorld: 'future', file: 'leader-skin-hoverbike-knight', auraColor: '#FACC15', condition: { type: 'worldCleared', worldId: 'future' }, hint: '未来の ボス5人を ぜんいん たおす' },
  { id: 'space-ranger', name: 'スペースレンジャー', assetWorld: 'space', file: 'leader-skin-ranger', auraColor: '#EF4444', condition: { type: 'bossDefeated', bossId: 'space-pirate' }, hint: '宇宙 ステージ1の 宇宙海賊キャプテンを たおす' },
  { id: 'space-nebula', name: '星雲の旅人', assetWorld: 'space', file: 'leader-skin-nebula', auraColor: '#C084FC', condition: { type: 'bossDefeated', bossId: 'space-alien' }, hint: '宇宙 ステージ2の 星間官僚エイリアンを たおす' },
  { id: 'space-admiral', name: '銀河提督', assetWorld: 'space', file: 'leader-skin-admiral', auraColor: '#60A5FA', condition: { type: 'bossDefeated', bossId: 'space-admiral' }, hint: '宇宙 ステージ3の ロボット艦長を たおす' },
  { id: 'space-ufo-knight', name: 'ミニUFOの銀河騎士', assetWorld: 'space', file: 'leader-skin-ufo-knight', auraColor: '#FDE047', condition: { type: 'worldCleared', worldId: 'space' }, hint: '宇宙の ボス5人を ぜんいん たおす' },
  { id: 'chaos-doodle', name: 'お絵かき勇者', assetWorld: 'chaos', file: 'leader-skin-doodle', auraColor: '#F472B6', condition: { type: 'bossDefeated', bossId: 'chaos-catfish' }, hint: 'EXカオス ステージ1の 空飛ぶネコ魚を たおす' },
  { id: 'chaos-pajama', name: 'パジャマ勇者', assetWorld: 'chaos', file: 'leader-skin-pajama', auraColor: '#93C5FD', condition: { type: 'bossDefeated', bossId: 'chaos-blocks' }, hint: 'EXカオス ステージ2の つみき巨人を たおす' },
  { id: 'chaos-onesie', name: 'レインボー怪獣きぐるみ', assetWorld: 'chaos', file: 'leader-skin-onesie', auraColor: '#A78BFA', condition: { type: 'bossDefeated', bossId: 'chaos-monster' }, hint: 'EXカオス ステージ4の クレヨン怪獣を たおす' },
  { id: 'chaos-plane-knight', name: '虹の紙ヒコーキの夢騎士', assetWorld: 'chaos', file: 'leader-skin-plane-knight', auraColor: '#FACC15', condition: { type: 'worldCleared', worldId: 'chaos' }, hint: 'EXカオスの ボス5人を ぜんいん たおす' },
];

export const TITLES: TitleDef[] = [
  { id: 'title-first-win', label: 'はじめての論破', condition: { type: 'wins', n: 1 }, hint: 'はじめて ボスに かつ' },
  { id: 'title-crowd-200', label: '大群衆のカリスマ', condition: { type: 'maxCrowd', n: 200 }, hint: '仲間を 200にん いじょうに ふやす' },
  { id: 'title-fever-master', label: '革命の旗手', condition: { type: 'feverCount', n: 10 }, hint: '革命フィーバーを 10かい おこす' },
  { id: 'title-critical', label: '電光石火の論破王', condition: { type: 'criticalWins', n: 5 }, hint: '⚡会心の論破を 5かい きめる' },
  { id: 'title-revenge', label: '不屈のリベンジャー', condition: { type: 'revengeWins', n: 5 }, hint: '🔥リベンジに 5かい せいこうする' },
  { id: 'title-medieval-hero', label: '王都解放の英雄', condition: { type: 'worldCleared', worldId: 'medieval' }, hint: '中世の ボス5人を ぜんいん たおす' },
  { id: 'title-ancient-hero', label: '砂漠帝国の解放者', condition: { type: 'worldCleared', worldId: 'ancient' }, hint: '古代の ボス5人を ぜんいん たおす' },
  { id: 'title-myth-hero', label: '天空と深淵の覇者', condition: { type: 'worldCleared', worldId: 'myth' }, hint: '神話の ボス5人を ぜんいん たおす' },
  { id: 'title-prehistoric-hero', label: '原始の覇者', condition: { type: 'worldCleared', worldId: 'prehistoric' }, hint: '原始の ボス5人を ぜんいん たおす' },
  { id: 'title-underground-hero', label: '地底帝国の光', condition: { type: 'worldCleared', worldId: 'underground' }, hint: '地底の ボス5人を ぜんいん たおす' },
  { id: 'title-future-hero', label: '未来都市の解放者', condition: { type: 'worldCleared', worldId: 'future' }, hint: '未来の ボス5人を ぜんいん たおす' },
  { id: 'title-space-hero', label: '銀河を駆ける英雄', condition: { type: 'worldCleared', worldId: 'space' }, hint: '宇宙の ボス5人を ぜんいん たおす' },
  { id: 'title-chaos-hero', label: 'お絵かき世界の伝説', condition: { type: 'worldCleared', worldId: 'chaos' }, hint: 'EXカオスの ボス5人を ぜんいん たおす' },
  { id: 'title-all-worlds-master', label: '全8時代を制した知恵の大英雄', condition: { type: 'allWorldsCleared' }, hint: '8つの時代の ボス40人を ぜんいん たおす' },
  { id: 'title-s-rank', label: '伝説のSランカー', condition: { type: 'anyRankS' }, hint: 'どれかの ボスに ランクSで かつ' },
  { id: 'title-all-worlds', label: '七時代を制す大英雄', condition: { type: 'allWorldsCleared', mainOnly: true }, hint: '中世・古代・神話・原始・地底・未来・宇宙の ボスを ぜんいん たおす' },
  { id: 'title-s-master', label: '完全論破の極み', condition: { type: 'sRankBossCount', n: 5 }, hint: '5人の ボスに ランクSで かつ' },
  { id: 'title-endless-10', label: '不滅の十連覇王', condition: { type: 'endlessBestStreak', n: 10 }, hint: 'エンドレスで 10れんぱ する' },
  { id: 'title-combo-10', label: '一閃のパーフェクト脳', condition: { type: 'maxCombo', n: 10 }, hint: '10れんぞく せいかいする' },
  { id: 'title-weakness-20', label: '弱点ハンター', condition: { type: 'weaknessWins', n: 20 }, hint: '⚡弱点突きを あわせて 20かい せいかい' },
  { id: 'title-correct-300', label: '知恵の探究者', condition: { type: 'totalCorrect', n: 300 }, hint: 'あわせて 300もん せいかいする' },
  { id: 'title-lore-collector', label: '裏話マスター', condition: { type: 'unlockedLoreCount', n: 5 }, hint: 'ボスの ひみつの うらばなしを 5人ぶん ひらく' },
  { id: 'title-daily-clear', label: '毎日の挑戦者', condition: { type: 'dailyAllClears', n: 1 }, hint: '今日のミッションを ぜんぶ たっせいする' },
];
