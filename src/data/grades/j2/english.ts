import { Question } from '../../../core/types';

type Row = [difficulty: Question['difficulty'], topic: string, prompt: string, correct: string, distractors: string[]];

const ROWS: Row[] = [
  ['normal', '過去形', 'study の過去形は？', 'studied', ['studyed', 'studid']],
  ['normal', '過去形', 'make の過去形は？', 'made', ['maked', 'makes']],
  ['normal', '過去形', 'have の過去形は？', 'had', ['haved', 'has']],
  ['normal', '過去形', 'I ( ) soccer yesterday.', 'played', ['play', 'plays']],
  ['normal', '進行形', 'She is ( ) a book now.', 'reading', ['read', 'reads']],
  ['normal', '進行形', 'run を ing 形にすると？', 'running', ['runing', 'runs']],
  ['normal', '進行形', 'They are ( ) lunch.', 'eating', ['eat', 'ate']],
  ['normal', '未来', 'I ( ) go to Kyoto soon.', 'will', ['was', 'did']],
  ['normal', '未来', 'It is going ( ) rain.', 'to', ['for', 'of']],
  ['normal', '助動詞', '( ) you help me?', 'Can', ['Are', 'Is']],
  ['normal', '助動詞', '「~しなければならない」は？', 'must', ['can', 'may']],
  ['normal', '不定詞', 'I want ( ) a doctor.', 'to be', ['be', 'being']],
  ['normal', '動名詞', 'I like ( ) pictures.', 'drawing', ['draw', 'drew']],
  ['normal', '比較', 'Tom is ( ) than Ken.', 'taller', ['tall', 'tallest']],
  ['normal', '比較', 'big の最上級は？', 'biggest', ['bigger', 'more big']],
  ['normal', '受け身', 'This room is ( ) daily.', 'cleaned', ['clean', 'cleaning']],
  ['hard', '過去形', 'swim の過去形は？', 'swam', ['swum', 'swimmed']],
  ['hard', '比較', 'good の比較級は？', 'better', ['gooder', 'more good']],
  ['hard', '比較', 'beautiful の最上級は？', 'most beautiful', ['beautifulest', 'more beautiful']],
  ['hard', '受け身', 'Spanish ( ) in Mexico.', 'is spoken', ['speaks', 'is speak']],
  ['hard', '不定詞', 'I went there ( ) a book.', 'to buy', ['buy', 'buying']],
  ['hard', '動名詞', 'Thank you for ( ) me.', 'helping', ['help', 'helped']],
];

export const JR2_ENGLISH: Question[] = ROWS.map(([difficulty, topic, prompt, correct, distractors], i) => ({
  id: `j2-eng-${String(i + 1).padStart(3, '0')}`,
  subject: '英語',
  topic,
  prompt,
  correct,
  distractors,
  difficulty,
}));
