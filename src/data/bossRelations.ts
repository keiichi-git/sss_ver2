// ボス相関関係（時代を超えて追記するだけで合体援軍が自動発動する）。
export interface BossRelation {
  a: string;
  b: string;
  tag: string;
  /** 相棒が駆けつけたときの敵側セリフ */
  enemyLine: string;
}

export const BOSS_RELATIONS: BossRelation[] = [
  { a: 'prince', b: 'king', tag: '王家の親子タッグ', enemyLine: '父上！ ともに この者どもを！' },
  { a: 'local-lord', b: 'noble', tag: 'お屋敷の税金＆お茶会仲間', enemyLine: 'あら、わたくしも お手伝いしますわ！' },
  { a: 'elite-student', b: 'prince', tag: '王立学院の優等生＆王子', enemyLine: '学院の よしみだ。加勢するぞ！' },
  // 中世 × 古代（時代を超えた相関）
  { a: 'elite-student', b: 'ancient-scribe', tag: '時空のガリ勉・文通仲間', enemyLine: '時代をこえた 知恵くらべ、手伝うぞ！' },
  { a: 'local-lord', b: 'ancient-charioteer', tag: '強欲＆豪快の悪友コンビ', enemyLine: 'ガハハ！ 悪友の ピンチと聞いて 来たぞ！' },
  { a: 'noble', b: 'ancient-queen', tag: '美意識バチバチの扇子ライバル', enemyLine: 'あなたには まけませんわよ！ ごいっしょに！' },
  { a: 'prince', b: 'ancient-dancer', tag: 'ひみつの推し＆スター関係', enemyLine: 'ふふっ、ひみつの 応援に 来ましたわ！' },
  { a: 'king', b: 'ancient-pharaoh', tag: '玉座を背負う好敵手', enemyLine: '同じ 玉座を せおう 者として 加勢しよう！' },
  // 古代内
  { a: 'ancient-queen', b: 'ancient-pharaoh', tag: '砂漠帝国の王室タッグ', enemyLine: '王室の 名にかけて 加勢するわ！' },
  { a: 'ancient-dancer', b: 'ancient-queen', tag: '宮廷の華・師弟コンビ', enemyLine: '師匠の ためにも 見せ場ですわ！' },
  { a: 'ancient-scribe', b: 'ancient-charioteer', tag: '頭脳とパワーの凸凹コンビ', enemyLine: 'ここは 頭脳と パワーで いこう！' },
];
