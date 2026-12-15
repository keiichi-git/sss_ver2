import { ExamTier, Question } from '../../../core/types';

type Row = [tier: ExamTier, topic: string, prompt: string, correct: string, distractors: string[]];

const ROWS: Row[] = [
  ['std', '語形変化', 'child の複数形は？', 'children', ['childs', 'childes', 'childrens']],
  ['std', '語形変化', 'mouse の複数形は？', 'mice', ['mouses', 'mouse', 'meese']],
  ['std', '語形変化', 'good の比較級は？', 'better', ['gooder', 'best', 'more good']],
  ['std', '文法', 'He ( ) soccer yesterday.', 'played', ['play', 'plays', 'playing']],
  ['std', '文法', 'Thank you ( ) your help.', 'for', ['to', 'at', 'of']],
  ['std', '熟語', 'put on の意味は？', '身につける', ['置いておく', '電気を消す', '取り出す']],
  ['std', '英単語', '「野菜」を英語で！', 'vegetable', ['vegetarian', 'vegetation', 'veterinary']],
  ['std', '文法', 'My brother ( ) in Osaka.', 'lives', ['live', 'living', 'lived']],
  ['mid', '語形変化', 'many の比較級は？', 'more', ['manyer', 'most', 'much']],
  ['mid', '語形変化', 'run の過去分詞は？', 'run', ['ran', 'runned', 'running']],
  ['mid', '文法', "I've lived here ( ) 2015.", 'since', ['for', 'from', 'in']],
  ['mid', '文法', 'The girl ( ) sings is Ai.', 'who', ['whose', 'whom', 'which']],
  ['mid', '文法', 'This room ( ) every day.', 'is cleaned', ['cleans', 'is cleaning', 'cleaned']],
  ['mid', '文法', 'I want ( ) a doctor.', 'to be', ['be', 'being', 'to being']],
  ['mid', '熟語', 'in front of の意味は？', '~の前に', ['~の後ろに', '~の中に', '~の代わりに']],
  ['mid', '英単語', '「文化」を英語で！', 'culture', ['custom', 'culinary', 'curtain']],
  ['top', '語形変化', 'break の過去分詞は？', 'broken', ['broke', 'breaked', 'breaken']],
  ['top', '文法', 'If it ( ), I will stay.', 'rains', ['will rain', 'rained', 'rain']],
  ['top', '文法', 'I wish I ( ) a bird.', 'were', ['am', 'will be', 'be']],
  ['top', '熟語', 'be used to doing の意味は？', '~に慣れている', ['~するために使う', '~を使われる', '~を使い果たす']],
  ['top', '文法', 'He is the tallest ( ) us.', 'of', ['in', 'than', 'at']],
  ['top', '熟語', 'make up one\'s mind の意味は？', '決心する', ['化粧をする', '気が変わる', '心配する']],
];

const build = (rows: Row[]): Question[] =>
  rows.map(([tier, topic, prompt, correct, distractors], i) => ({
    id: `xh-eng-${String(i + 1).padStart(3, '0')}`,
    subject: '英語',
    topic,
    prompt,
    correct,
    distractors,
    difficulty: tier === 'top' ? 'hard' : 'normal',
    tier,
  }));

export const HIGH_ENGLISH: Question[] = build(ROWS);
