import { Question } from '../../../core/types';

type Row = [difficulty: Question['difficulty'], topic: string, prompt: string, correct: string, distractors: string[]];

const ROWS: Row[] = [
  // 国・行きたい国
  ['normal', '国', '「イタリア」を英語で！', 'Italy', ['Ireland', 'Iceland']],
  ['normal', '国', '「ブラジル」を英語で！', 'Brazil', ['Brazle', 'Britain']],
  ['normal', '国', '「中国」を英語で！', 'China', ['Chaina', 'Korea']],
  ['normal', '国', '「ドイツ」を英語で！', 'Germany', ['German', 'Jermany']],
  ['normal', '国', '「フランス」を英語で！', 'France', ['French', 'Franse']],
  // 夏休み
  ['normal', '夏休み', '「花火」を英語で！', 'fireworks', ['flowers', 'firewood']],
  ['normal', '夏休み', '「泳ぐ」を英語で！', 'swim', ['sing', 'swing']],
  ['normal', '夏休み', '「夏祭り」を英語で！', 'summer festival', ['winter festival', 'summer school']],
  // 将来の夢
  ['normal', '夢', '「医者」を英語で！', 'doctor', ['dentist', 'teacher']],
  ['normal', '夢', '「歌手」を英語で！', 'singer', ['dancer', 'signer']],
  ['normal', '夢', '「先生」を英語で！', 'teacher', ['student', 'doctor']],
  ['normal', '夢', 'I want to be a pilot.', 'パイロットになりたい', ['パイロットだ', 'パイロットが好き']],
  // 道案内
  ['normal', '道案内', '「右に曲がって」を英語で！', 'Turn right.', ['Turn left.', 'Go straight.']],
  ['normal', '道案内', '「まっすぐ行って」を英語で！', 'Go straight.', ['Turn left.', 'Stop.']],
  ['normal', '道案内', '「図書館」を英語で！', 'library', ['liberty', 'bookstore']],
  ['normal', '道案内', '「公園」を英語で！', 'park', ['pork', 'path']],
  ['normal', '道案内', '「病院」を英語で！', 'hospital', ['hotel', 'house']],
  // 簡単な表現
  ['normal', '表現', 'Do you like cats? 「はい」は？', 'Yes, I do.', ['Yes, I am.', 'No, I do.']],
  ['normal', '表現', 'What\'s your name? の意味は？', '名前は？', ['年れいは？', '好きな色は？']],
  ['normal', '表現', 'How old are you? の意味は？', '何才ですか？', ['何時ですか？', 'どこですか？']],
  // hard
  ['hard', '道案内', '「博物館」を英語で！', 'museum', ['mouse', 'music']],
  ['hard', '道案内', 'Turn left at the corner.', '角を左に曲がって', ['角を右に曲がって', '左をまっすぐ行って']],
  ['hard', '表現', 'Where do you want to go?', 'どこに行きたい？', ['いつ行きたい？', 'だれと行く？']],
  ['hard', '夢', '「消防士」を英語で！', 'firefighter', ['farmer', 'fisher']],
  ['hard', '表現', 'Can you swim? の意味は？', '泳げる？', ['泳ぎたい？', '泳いだ？']],
];

export const ELEM6_ENGLISH: Question[] = ROWS.map(([difficulty, topic, prompt, correct, distractors], i) => ({
  id: `e6-eng-${String(i + 1).padStart(3, '0')}`,
  subject: '英語',
  topic,
  prompt,
  correct,
  distractors,
  difficulty,
}));
