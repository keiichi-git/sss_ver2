import { Question } from '../../../core/types';

type Row = [topic: string, prompt: string, correct: string, distractors: string[]];

const NORMAL: Row[] = [
  ['英単語', '「図書館」を英語で！', 'library', ['bookstore', 'liberty', 'laboratory']],
  ['英単語', '「宿題」を英語で！', 'homework', ['housework', 'homeroom', 'homestay']],
  ['英単語', '「天気」を英語で！', 'weather', ['whether', 'water', 'wealth']],
  ['英単語', '「環境」を英語で！', 'environment', ['equipment', 'entertainment', 'experiment']],
  ['英単語', '「冒険」を英語で！', 'adventure', ['advantage', 'advertise', 'advice']],
  ['英単語', '「意見」を英語で！', 'opinion', ['option', 'onion', 'operation']],
  ['不規則動詞', 'go の過去形は？', 'went', ['goed', 'gone', 'goes']],
  ['不規則動詞', 'eat の過去形は？', 'ate', ['eated', 'eaten', 'eats']],
  ['不規則動詞', 'see の過去分詞は？', 'seen', ['saw', 'seed', 'sees']],
  ['不規則動詞', 'buy の過去形は？', 'bought', ['buyed', 'brought', 'boughten']],
  ['不規則動詞', 'write の過去分詞は？', 'written', ['wrote', 'writed', 'writes']],
  ['熟語', 'look for の意味は？', '探す', ['見つめる', '~に似ている', '世話をする']],
  ['熟語', 'be good at の意味は？', '~が得意だ', ['~が好きだ', '~に良い', '~が苦手だ']],
  ['熟語', 'take care of の意味は？', '世話をする', ['気をつける', '連れていく', '取りあげる']],
  ['熟語', 'a lot of の意味は？', 'たくさんの', ['少しの', '最後の', '大きな']],
  ['文法', 'He ( ) a student.', 'is', ['are', 'am', 'be']],
  ['文法', 'I ( ) tennis every day.', 'play', ['plays', 'playing', 'played']],
  ['文法', 'She ( ) to school.', 'goes', ['go', 'going', 'gone']],
  ['文法', 'There ( ) two dogs.', 'are', ['is', 'am', 'be']],
];

const HARD: Row[] = [
  ['不規則動詞', 'teach の過去形は？', 'taught', ['teached', 'thought', 'tought']],
  ['熟語', 'give up の意味は？', 'あきらめる', ['与える', '立ちあがる', '見送る']],
  ['熟語', 'look forward to の意味は？', '楽しみに待つ', ['前を見る', '探しに行く', '期待を裏切る']],
  ['文法', 'I have ( ) Tokyo twice.', 'been to', ['gone to', 'went to', 'be to']],
  ['文法', 'This book ( ) by him.', 'was written', ['wrote', 'was wrote', 'is write']],
  ['文法', 'I enjoy ( ) music.', 'listening to', ['to listen to', 'listen to', 'listened to']],
  ['文法', 'He is taller ( ) me.', 'than', ['then', 'that', 'as']],
];

const build = (rows: Row[], difficulty: Question['difficulty'], offset: number): Question[] =>
  rows.map(([topic, prompt, correct, distractors], i) => ({
    id: `j3-eng-${String(offset + i + 1).padStart(3, '0')}`,
    subject: '英語',
    topic,
    prompt,
    correct,
    distractors,
    difficulty,
  }));

const EXTRA_NORMAL: Row[] = [
  ['英単語', '「経験」を英語で！', 'experience', ['experiment', 'expert', 'express']],
  ['英単語', '「約束」を英語で！', 'promise', ['problem', 'provide', 'protect']],
  ['不規則動詞', 'make の過去形は？', 'made', ['maked', 'maid', 'makes']],
  ['不規則動詞', 'take の過去分詞は？', 'taken', ['took', 'taked', 'takes']],
  ['熟語', 'get up の意味は？', '起きる', ['乗る', '着く', '立ち去る']],
  ['熟語', 'be interested in の意味は？', '~に興味がある', ['~に入っている', '~に興奮する', '~に参加する']],
  ['文法', 'I ( ) lunch now.', 'am eating', ['eat', 'eaten', 'ate']],
  ['文法', '( ) you like cats?', 'Do', ['Are', 'Does', 'Is']],
];

const EXTRA_HARD: Row[] = [
  ['不規則動詞', 'swim の過去形は？', 'swam', ['swum', 'swimmed', 'swimed']],
  ['熟語', 'run out of の意味は？', '~を使い果たす', ['~から逃げる', '~を走り抜ける', '~に出くわす']],
  ['文法', 'I have ( ) here for ages.', 'lived', ['live', 'living', 'lives']],
  ['文法', 'The book ( ) I bought.', 'that', ['what', 'who', 'whose']],
];

export const JR3_ENGLISH: Question[] = [
  ...build(NORMAL, 'normal', 0),
  ...build(HARD, 'hard', NORMAL.length),
  ...build(EXTRA_NORMAL, 'normal', NORMAL.length + HARD.length),
  ...build(EXTRA_HARD, 'hard', NORMAL.length + HARD.length + EXTRA_NORMAL.length),
];
