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
  // 神話（時代を超えた相関）
  { a: 'king', b: 'myth-zeus', tag: '玉座と王冠のビッグ3', enemyLine: '玉座を 背負う 者どうし、加勢するぞ！' },
  { a: 'ancient-pharaoh', b: 'myth-zeus', tag: '玉座と王冠のビッグ3', enemyLine: '太陽と 雷の 名にかけて 助太刀だ！' },
  { a: 'ancient-scribe', b: 'myth-cthulhu', tag: '禁断の古文書オタク仲間', enemyLine: 'ふぉっふぉっ、古文書仲間の ピンチじゃな！' },
  { a: 'ancient-queen', b: 'myth-athena', tag: '美と知恵の女神会議', enemyLine: '女神会議の 出番ね。加勢するわ！' },
  { a: 'ancient-pharaoh', b: 'myth-anubis', tag: 'エジプトの旧友タッグ', enemyLine: '旧友の 頼みだ。天秤を 持ってきたぞ！' },
  // 神話内
  { a: 'myth-hermes', b: 'myth-zeus', tag: '天空の伝令＆主神タッグ', enemyLine: '伝令より 速く 駆けつけたぞ！' },
  { a: 'myth-athena', b: 'myth-zeus', tag: 'オリンポスの知恵と雷タッグ', enemyLine: 'お父様、知恵と 雷で いきましょう！' },
  // 原始（時代を超えた相関）
  { a: 'ancient-charioteer', b: 'prehistoric-hunter', tag: '力こそパワー！突撃兄弟', enemyLine: '力こそ パワー！ 突撃なら まかせろ！' },
  { a: 'prehistoric-shaman', b: 'myth-anubis', tag: '儀式と天秤の神秘コンビ', enemyLine: '儀式と 天秤の 力、貸そうぞ！' },
  // 原始内
  { a: 'prehistoric-hunter', b: 'prehistoric-tamer', tag: 'ジャングル狩猟＆恐竜タッグ', enemyLine: '狩りの 相棒の ピンチだ、突撃ーっ！' },
  { a: 'prehistoric-shaman', b: 'prehistoric-tyranno', tag: '聖なる炎の部族タッグ', enemyLine: '聖なる 炎の 名にかけて 加勢するぞ！' },
  { a: 'prehistoric-mammoth', b: 'prehistoric-tyranno', tag: '氷河と火山の二大豪傑', enemyLine: '氷河と 火山、二大豪傑の 出番だ！' },
  // 地底（時代を超えた相関）
  { a: 'prehistoric-tyranno', b: 'underground-emperor', tag: '大地の覇者コンビ', enemyLine: '大地の 覇者、ここに 参上だ！' },
  { a: 'myth-cthulhu', b: 'underground-mushroom', tag: '丸メガネの不思議研究仲間', enemyLine: '不思議な 研究なら おまかせよ！' },
  { a: 'prehistoric-mammoth', b: 'underground-magma', tag: '氷と炎のもふもふヒゲ親方コンビ', enemyLine: '氷と 炎の ヒゲ親方、加勢するぜ！' },
  // 地底内
  { a: 'underground-mole', b: 'underground-magma', tag: '鉱山と鍛冶場の職人タッグ', enemyLine: '職人タッグの 腕前を 見せるぜ！' },
  { a: 'underground-crystal', b: 'underground-emperor', tag: 'クリスタル帝国ロイヤルガード', enemyLine: '帝国の 名にかけて 参る！' },
  // 未来（時代を超えた相関）
  { a: 'elite-student', b: 'future-hacker', tag: '勉強×デジタル攻略コンビ', enemyLine: '勉強も ハックも おまかせだよ！' },
  { a: 'local-lord', b: 'future-ceo', tag: 'お金とビジネス大好き悪友コンビ', enemyLine: 'ハハハ！ 悪友の ピンチなら 投資しよう！' },
  { a: 'underground-crystal', b: 'future-secbot', tag: 'カッチカチ装甲ガード隊', enemyLine: '装甲ガード隊、出動デス！' },
  // 未来内
  { a: 'future-elite', b: 'future-ceo', tag: 'メガ企業の上司＆エリートタッグ', enemyLine: '上司の ピンチだ、アジャイルに 加勢する！' },
  { a: 'future-secbot', b: 'future-ai', tag: 'メガシティ防衛ネットワーク', enemyLine: '防衛ネットワーク、起動シマス！' },
  // 宇宙（時代を超えた相関）
  { a: 'future-ai', b: 'space-emperor', tag: '超知能・銀河同盟', enemyLine: '超知能と 銀河の 力、見せよう！' },
  { a: 'future-elite', b: 'space-alien', tag: 'カタカナ語＆書類チェック同盟', enemyLine: '書類チェックなら おまかせです！' },
  { a: 'ancient-dancer', b: 'space-princess', tag: '時空を超えたステージ衣装仲間', enemyLine: '衣装仲間の ピンチですわ！' },
  { a: 'myth-hermes', b: 'space-pirate', tag: '空と宇宙のスピード自慢コンビ', enemyLine: 'スピードなら 負けねえぜ！' },
  { a: 'future-secbot', b: 'space-admiral', tag: 'カッチカチ装甲ガード隊', enemyLine: '装甲ガード隊、集結だ！' },
  // 宇宙内
  { a: 'space-admiral', b: 'space-emperor', tag: '銀河帝国フラッグシップ艦隊', enemyLine: '旗艦隊、全艦 出撃せよ！' },
  { a: 'space-princess', b: 'space-emperor', tag: '星雲と玉座のロイヤル銀河タッグ', enemyLine: '星雲と 玉座の 名にかけて！' },
  // カオス（時代を超えた相関）
  { a: 'chaos-dreamking', b: 'king', tag: 'お絵かきノートの創造主！？', enemyLine: 'ボクの 落書きの 続きだよ！' },
  { a: 'chaos-dreamking', b: 'myth-zeus', tag: 'お絵かきノートの創造主！？', enemyLine: 'ボクの 落書きの 続きだよ！' },
  { a: 'prehistoric-tamer', b: 'chaos-monster', tag: '恐竜＆怪獣ペット自慢仲間', enemyLine: 'ペット自慢なら 負けないガオ！' },
  { a: 'underground-mole', b: 'chaos-blocks', tag: '掘る＆積み上げる建築コンビ', enemyLine: '建築コンビ、出動だよー！' },
  { a: 'chaos-rabbit', b: 'myth-hermes', tag: '時間に追われる最速ライバル', enemyLine: '急げ急げ、加勢するよ！' },
  { a: 'chaos-catfish', b: 'prince', tag: 'ひみつのネコ好き癒やしコンビ', enemyLine: 'ネコ好き仲間を 助けるにゃ！' },
  // カオス内
  { a: 'chaos-blocks', b: 'chaos-dreamking', tag: 'つみきとクレヨンの夢アトリエ', enemyLine: '夢アトリエ、集合だよー！' },
  { a: 'chaos-monster', b: 'chaos-dreamking', tag: 'お菓子の雲のなかよしタッグ', enemyLine: 'なかよしタッグ、いくガオ！' },
];
