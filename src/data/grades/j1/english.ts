import { Question } from '../../../core/types';

type Row = [difficulty: Question['difficulty'], topic: string, prompt: string, correct: string, distractors: string[]];

const ROWS: Row[] = [
  // be動詞
  ['normal', 'be動詞', 'I ( ) a student.', 'am', ['is', 'are']],
  ['normal', 'be動詞', 'You ( ) my friend.', 'are', ['is', 'am']],
  ['normal', 'be動詞', 'She ( ) from Japan.', 'is', ['are', 'am']],
  ['normal', 'be動詞', 'They ( ) happy.', 'are', ['is', 'am']],
  // 一般動詞
  ['normal', '一般動詞', 'I ( ) soccer every day.', 'play', ['plays', 'playing']],
  ['normal', '一般動詞', 'He ( ) a dog.', 'has', ['have', 'haves']],
  ['normal', '一般動詞', 'She ( ) to school.', 'goes', ['go', 'going']],
  ['normal', '一般動詞', 'Tom ( ) TV after dinner.', 'watches', ['watch', 'watchs']],
  // 複数形
  ['normal', '複数形', 'box の複数形は？', 'boxes', ['boxs', 'boxen']],
  ['normal', '複数形', 'child の複数形は？', 'children', ['childs', 'childrens']],
  ['normal', '複数形', 'city の複数形は？', 'cities', ['citys', 'cityes']],
  ['normal', '複数形', 'man の複数形は？', 'men', ['mans', 'mens']],
  // 疑問詞
  ['normal', '疑問詞', '「どこ」を英語で！', 'where', ['when', 'who']],
  ['normal', '疑問詞', '「いつ」を英語で！', 'when', ['where', 'what']],
  ['normal', '疑問詞', '「なぜ」を英語で！', 'why', ['what', 'where']],
  // 命令文
  ['normal', '命令文', '「走るな」を英語で！', 'Don\'t run.', ['Not run.', 'No you run.']],
  // 代名詞
  ['normal', '代名詞', '「彼女の」を英語で！', 'her', ['she', 'him']],
  ['normal', '代名詞', 'Ken is kind. ( ) is tall.', 'He', ['His', 'Him']],
  // 基本単語
  ['normal', '基本単語', '「朝食」を英語で！', 'breakfast', ['lunch', 'dinner']],
  ['normal', '基本単語', '「誕生日」を英語で！', 'birthday', ['holiday', 'weekday']],
  // hard
  ['hard', '複数形', 'knife の複数形は？', 'knives', ['knifes', 'knifs']],
  ['hard', '3単現', 'He ( ) not like milk.', 'does', ['do', 'is']],
  ['hard', '3単現', 'Does she ( ) English?', 'speak', ['speaks', 'speaking']],
  ['hard', '疑問詞', '「いくら」を英語で！', 'how much', ['how many', 'how old']],
  ['hard', '疑問詞', '「だれの」を英語で！', 'whose', ['who', 'which']],
];

export const JR1_ENGLISH: Question[] = ROWS.map(([difficulty, topic, prompt, correct, distractors], i) => ({
  id: `j1-eng-${String(i + 1).padStart(3, '0')}`,
  subject: '英語',
  topic,
  prompt,
  correct,
  distractors,
  difficulty,
}));
