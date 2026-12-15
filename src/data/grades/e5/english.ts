import { Question } from '../../../core/types';

type Row = [difficulty: Question['difficulty'], topic: string, prompt: string, correct: string, distractors: string[]];

const ROWS: Row[] = [
  // あいさつ
  ['normal', 'あいさつ', '「ありがとう」を英語で！', 'thank you', ['sorry', 'hello']],
  ['normal', 'あいさつ', '「おはよう」を英語で！', 'good morning', ['good night', 'good bye']],
  ['normal', 'あいさつ', '「ごめんなさい」を英語で！', 'sorry', ['please', 'thank you']],
  ['normal', 'あいさつ', '「お元気ですか？」を英語で！', 'how are you?', ['who are you?', 'where are you?']],
  // 数
  ['normal', '数', '「7」を英語で！', 'seven', ['eleven', 'six']],
  ['normal', '数', '「12」を英語で！', 'twelve', ['twenty', 'two']],
  ['normal', '数', 'eight の数字は？', '8', ['18', '80']],
  // 色
  ['normal', '色', '「あか」を英語で！', 'red', ['pink', 'blue']],
  ['normal', '色', '「みどり」を英語で！', 'green', ['gray', 'black']],
  // 曜日・月
  ['normal', '曜日', '「月曜日」を英語で！', 'Monday', ['Sunday', 'Tuesday']],
  ['normal', '曜日', '「金曜日」を英語で！', 'Friday', ['Thursday', 'Saturday']],
  ['normal', '月', '「1月」を英語で！', 'January', ['June', 'July']],
  // 動物・食べ物
  ['normal', '動物', '「さる」を英語で！', 'monkey', ['donkey', 'turkey']],
  ['normal', '動物', '「うさぎ」を英語で！', 'rabbit', ['rat', 'bird']],
  ['normal', '食べ物', '「牛乳」を英語で！', 'milk', ['juice', 'tea']],
  ['normal', '食べ物', '「たまご」を英語で！', 'egg', ['rice', 'cake']],
  // 教科・職業
  ['normal', '教科', '「算数」を英語で！', 'math', ['music', 'art']],
  ['normal', '職業', '「先生」を英語で！', 'teacher', ['doctor', 'farmer']],
  // 身近な語・疑問文
  ['normal', '身近な語', '「つくえ」を英語で！', 'desk', ['dish', 'disk']],
  ['normal', '疑問文', '「これは何？」を英語で！', 'what is this?', ['who is this?', 'where is this?']],
  // hard
  ['hard', '数', '「13」を英語で！', 'thirteen', ['thirty', 'thirsty']],
  ['hard', '色', '「むらさき」を英語で！', 'purple', ['pink', 'brown']],
  ['hard', '曜日', '「水曜日」を英語で！', 'Wednesday', ['Tuesday', 'Thursday']],
  ['hard', '身近な語', '「かさ」を英語で！', 'umbrella', ['uniform', 'banana']],
  ['hard', '月', '「8月」を英語で！', 'August', ['April', 'October']],
];

export const ELEM5_ENGLISH: Question[] = ROWS.map(([difficulty, topic, prompt, correct, distractors], i) => ({
  id: `e5-eng-${String(i + 1).padStart(3, '0')}`,
  subject: '英語',
  topic,
  prompt,
  correct,
  distractors,
  difficulty,
}));
