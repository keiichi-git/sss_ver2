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
];
