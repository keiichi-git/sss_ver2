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

// ---- 追記分：マスター配列からの自動生成（既存 ROWS の後ろに連結） ----
type Pair = [jp: string, en: string];

// 各リストは同一カテゴリ内で同義語がないものだけを並べる（誤答が別解にならないように）
const COLORS: Pair[] = [['あお', 'blue'], ['きいろ', 'yellow'], ['くろ', 'black'], ['しろ', 'white'], ['オレンジ色', 'orange'], ['ピンク', 'pink'], ['ちゃいろ', 'brown'], ['はいいろ', 'gray'], ['きんいろ', 'gold'], ['ぎんいろ', 'silver'], ['あか', 'red'], ['みどり', 'green']];
const DAYS: Pair[] = [['月曜日', 'Monday'], ['火曜日', 'Tuesday'], ['水曜日', 'Wednesday'], ['木曜日', 'Thursday'], ['金曜日', 'Friday'], ['土曜日', 'Saturday'], ['日曜日', 'Sunday']];
const MONTHS: Pair[] = [['1月', 'January'], ['2月', 'February'], ['3月', 'March'], ['4月', 'April'], ['5月', 'May'], ['6月', 'June'], ['7月', 'July'], ['8月', 'August'], ['9月', 'September'], ['10月', 'October'], ['11月', 'November'], ['12月', 'December']];
const ANIMALS: Pair[] = [['いぬ', 'dog'], ['ねこ', 'cat'], ['さかな', 'fish'], ['うま', 'horse'], ['うし', 'cow'], ['ぶた', 'pig'], ['ひつじ', 'sheep'], ['ライオン', 'lion'], ['トラ', 'tiger'], ['ぞう', 'elephant'], ['くま', 'bear'], ['パンダ', 'panda'], ['キリン', 'giraffe'], ['しまうま', 'zebra'], ['コアラ', 'koala'], ['カンガルー', 'kangaroo'], ['ペンギン', 'penguin'], ['かえる', 'frog'], ['へび', 'snake'], ['イルカ', 'dolphin'], ['くじら', 'whale'], ['あひる', 'duck'], ['ちょう', 'butterfly'], ['ふくろう', 'owl'], ['きつね', 'fox'], ['りす', 'squirrel'], ['らくだ', 'camel'], ['かば', 'hippo'], ['かめ', 'turtle'], ['たこ', 'octopus'], ['かに', 'crab'], ['さる', 'monkey'], ['うさぎ', 'rabbit']];
const FOODS: Pair[] = [['パン', 'bread'], ['ごはん', 'rice'], ['りんご', 'apple'], ['バナナ', 'banana'], ['ぶどう', 'grapes'], ['いちご', 'strawberry'], ['メロン', 'melon'], ['レモン', 'lemon'], ['もも', 'peach'], ['さくらんぼ', 'cherry'], ['すいか', 'watermelon'], ['トマト', 'tomato'], ['じゃがいも', 'potato'], ['にんじん', 'carrot'], ['たまねぎ', 'onion'], ['きゅうり', 'cucumber'], ['キャベツ', 'cabbage'], ['かぼちゃ', 'pumpkin'], ['とうもろこし', 'corn'], ['サラダ', 'salad'], ['スープ', 'soup'], ['ピザ', 'pizza'], ['ハンバーガー', 'hamburger'], ['サンドイッチ', 'sandwich'], ['スパゲッティ', 'spaghetti'], ['カレーライス', 'curry and rice'], ['アイスクリーム', 'ice cream'], ['クッキー', 'cookie'], ['チョコレート', 'chocolate'], ['プリン', 'pudding'], ['ジュース', 'juice'], ['お茶', 'tea'], ['水', 'water'], ['たまご', 'egg'], ['ケーキ', 'cake']];
const SUBJECTS: Pair[] = [['国語', 'Japanese'], ['理科', 'science'], ['社会', 'social studies'], ['音楽', 'music'], ['図工', 'arts and crafts'], ['体育', 'P.E.'], ['家庭科', 'home economics'], ['英語', 'English'], ['算数', 'math']];

const NUM_WORDS: Record<number, string> = {
  1: 'one', 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six', 7: 'seven', 8: 'eight', 9: 'nine', 10: 'ten',
  11: 'eleven', 12: 'twelve', 13: 'thirteen', 14: 'fourteen', 15: 'fifteen', 16: 'sixteen', 17: 'seventeen',
  18: 'eighteen', 19: 'nineteen', 20: 'twenty', 30: 'thirty', 40: 'forty', 50: 'fifty', 60: 'sixty', 70: 'seventy',
  80: 'eighty', 90: 'ninety', 100: 'one hundred',
};

const pick = <T,>(list: T[], i: number, offset: number): T => list[(i + offset) % list.length];
const mk = (difficulty: Row[0], topic: string, prompt: string, correct: string, distractors: string[]): Row => [difficulty, topic, prompt, correct, distractors];

const EXTRA: Row[] = [];

// 語彙：日本語→英語（normal）／英語→日本語（reverse）
const addVocab = (topic: string, list: Pair[], fwdDiff: (i: number) => Row[0], revDiff: (i: number) => Row[0], offs: [number, number], rev: boolean) => {
  list.forEach(([jp, en], i) => {
    const d1 = pick(list, i, offs[0]);
    const d2 = pick(list, i, offs[1]);
    EXTRA.push(mk(fwdDiff(i), topic, `「${jp}」を英語で！`, en, [d1[1], d2[1]]));
    if (rev) EXTRA.push(mk(revDiff(i), topic, `${en} の意味は？`, jp, [d1[0], d2[0]]));
  });
};

const N = (): Row[0] => 'normal';
const H = (): Row[0] => 'hard';
const everyThird = (i: number): Row[0] => (i % 3 === 0 ? 'hard' : 'normal');

addVocab('色', COLORS, N, N, [3, 7], false);
addVocab('曜日', DAYS, N, N, [2, 4], false);
DAYS.forEach(([jp, en], i) => {
  EXTRA.push(mk(i % 2 === 0 ? 'normal' : 'hard', '曜日', `${en} は何曜日？`, jp, [pick(DAYS, i, 2)[0], pick(DAYS, i, 5)[0]]));
});
addVocab('月', MONTHS, H, H, [3, 7], true);
addVocab('動物', ANIMALS, N, everyThird, [5, 11], false);
ANIMALS.filter((_, i) => i % 4 === 0).forEach(([jp, en], i, arr) => {
  EXTRA.push(mk(i % 3 === 0 ? 'hard' : 'normal', '動物', `${en} の意味は？`, jp, [pick(arr, i, 4)[0], pick(arr, i, 7)[0]]));
});
addVocab('食べ物', FOODS, N, N, [4, 9], false);
FOODS.filter((_, i) => i % 4 === 0).forEach(([jp, en], i, arr) => {
  EXTRA.push(mk(i % 3 === 0 ? 'hard' : 'normal', '食べ物', `${en} の意味は？`, jp, [pick(arr, i, 3)[0], pick(arr, i, 7)[0]]));
});
addVocab('教科', SUBJECTS, N, N, [2, 5], false);
SUBJECTS.forEach(([jp, en], i) => {
  EXTRA.push(mk(i % 2 === 0 ? 'normal' : 'hard', '教科', `${en} は何の教科？`, jp, [pick(SUBJECTS, i, 3)[0], pick(SUBJECTS, i, 6)[0]]));
});

// 数
const NUMS = Object.keys(NUM_WORDS).map(Number).filter((n) => ![60, 70, 80, 90].includes(n));
const near = (n: number): number[] => {
  const out: number[] = [];
  if (n <= 9) out.push(n + 10, n * 10);
  else if (n >= 13 && n <= 19) out.push((n - 10) * 10, n - 10);
  else if (n >= 20 && n <= 90) out.push(n / 10 + 10, n / 10);
  else if (n === 10) out.push(100, 1);
  else if (n === 11) out.push(1, 10);
  else if (n === 12) out.push(2, 20);
  else out.push(10, 1000);
  return out;
};
NUMS.forEach((n) => {
  const hard = n >= 13;
  const [a, b] = near(n);
  const wa = NUM_WORDS[a] ?? String(a);
  const wb = NUM_WORDS[b] ?? (b === 1000 ? 'one thousand' : String(b));
  EXTRA.push(mk(hard ? 'hard' : 'normal', '数', `「${n}」を英語で！`, NUM_WORDS[n], [wa, wb]));
  if (n >= 13 || n === 6 || n === 9) {
    EXTRA.push(mk('hard', '数', `${NUM_WORDS[n]} の数字は？`, String(n), [String(a), String(b)]));
  }
});

// あいさつ・やりとり
const GREETINGS: Row[] = [
  mk('normal', 'あいさつ', '「おやすみ」を英語で！', 'good night', ['good morning', 'thank you']),
  mk('normal', 'あいさつ', '「こんばんは」を英語で！', 'good evening', ['good morning', 'good night']),
  mk('normal', 'あいさつ', '「こんにちは」を英語で！', 'hello', ['sorry', 'good night']),
  mk('normal', 'あいさつ', '「さようなら」を英語で！', 'good bye', ['hello', 'thank you']),
  mk('normal', 'あいさつ', '「またね」を英語で！', 'see you', ['good morning', 'good night']),
  mk('normal', 'あいさつ', '「はい」を英語で！', 'yes', ['no', 'please']),
  mk('normal', 'あいさつ', '「いいえ」を英語で！', 'no', ['yes', 'hello']),
  mk('normal', 'あいさつ', '「お願いします」を英語で！', 'please', ['sorry', 'good bye']),
  mk('normal', 'あいさつ', '「元気です」を英語で！', "I'm fine", ["I'm sorry", "I'm Ken"]),
  mk('normal', 'あいさつ', 'Thank you. への返事は？', "You're welcome.", ['Good night.', 'See you.']),
  mk('normal', 'すき', '「わたしは犬がすきです」を英語で！', 'I like dogs', ['I like cats', 'I have dogs']),
  mk('normal', 'すき', '「わたしは赤がすきです」を英語で！', 'I like red', ['I like blue', 'I have red']),
  mk('normal', 'すき', 'Do you like pizza? 「はい」', 'Yes, I do.', ['Yes, I can.', "No, I don't."]),
  mk('normal', 'すき', 'Do you like cake? 「いいえ」', "No, I don't.", ['Yes, I do.', 'Yes, I can.']),
];
EXTRA.push(...GREETINGS);

// can
const CAN: [string, string, string][] = [
  ['泳げます', 'swim', '泳げません'],
  ['走れます', 'run', '走れません'],
  ['とべます', 'jump', 'とべません'],
  ['歌えます', 'sing', '歌えません'],
  ['おどれます', 'dance', 'おどれません'],
  ['料理できます', 'cook', '料理できません'],
  ['スキーができます', 'ski', 'スキーができません'],
  ['スケートができます', 'skate', 'スケートができません'],
  ['書けます', 'write', '書けません'],
  ['読めます', 'read', '読めません'],
];
CAN.slice(0, 7).forEach(([jp, en, ng], i) => {
  const other = pick(CAN, i, 3);
  const other2 = pick(CAN, i, 6);
  EXTRA.push(mk('normal', 'can', `「わたしは${jp}」を英語で！`, `I can ${en}`, [`I can't ${en}`, `I can ${other[1]}`]));
  EXTRA.push(mk(i % 3 === 0 ? 'hard' : 'normal', 'can', `「わたしは${ng}」を英語で！`, `I can't ${en}`, [`I can ${en}`, `I can't ${other2[1]}`]));
  EXTRA.push(mk('hard', 'can', `I can ${en}. の意味は？`, `わたしは${jp}`, [`わたしは${ng}`, `わたしは${other[0]}`]));
  EXTRA.push(mk('normal', 'can', `「あなたは${jp.replace('ます', 'ますか？')}」を英語で！`, `can you ${en}?`, [`can I ${en}?`, `do you ${en}?`]));
});
EXTRA.push(mk('normal', 'can', 'Can you swim? 「はい」', 'Yes, I can.', ["No, I can't.", 'Yes, I do.']));
EXTRA.push(mk('normal', 'can', 'Can you sing? 「いいえ」', "No, I can't.", ['Yes, I can.', "No, I don't."]));
EXTRA.push(mk('normal', 'can', 'Can you run? 「はい」', 'Yes, I can.', ["No, I can't.", 'Yes, I am.']));
EXTRA.push(mk('hard', 'can', 'Can you cook? 「いいえ」', "No, I can't.", ['Yes, I can.', "No, I don't."]));

const seen = new Set(ROWS.map((r) => r[2]));
for (const r of EXTRA) {
  if (seen.has(r[2])) continue;
  seen.add(r[2]);
  ROWS.push(r);
}

// ---- ステップ4.5 追記分（末尾に追加。ID順を変えない） ----
const MORE: Row[] = [
  ['normal', '家族', '「お母さん」を英語で！', 'mother', ['father', 'brother']],
  ['normal', '家族', '「兄・弟」を英語で！', 'brother', ['sister', 'mother']],
  ['normal', '家族', '「おばあさん」を英語で！', 'grandmother', ['grandfather', 'sister']],
  ['normal', '天気', '「晴れ」を英語で！', 'sunny', ['rainy', 'snowy']],
  ['normal', '天気', '「雨の」を英語で！', 'rainy', ['sunny', 'cloudy']],
  ['normal', '天気', '「くもり」を英語で！', 'cloudy', ['snowy', 'sunny']],
  ['hard', '天気', '「雪の」を英語で！', 'snowy', ['windy', 'rainy']],
  ['normal', '乗り物', '「電車」を英語で！', 'train', ['bus', 'bike']],
  ['normal', '乗り物', '「自転車」を英語で！', 'bike', ['car', 'ship']],
  ['normal', '乗り物', '「飛行機」を英語で！', 'plane', ['train', 'boat']],
  ['normal', '体', '「目」を英語で！', 'eye', ['ear', 'nose']],
  ['normal', '体', '「手」を英語で！', 'hand', ['head', 'leg']],
  ['normal', '体', '「耳」を英語で！', 'ear', ['eye', 'mouth']],
  ['normal', '身近な語', '「えんぴつ」を英語で！', 'pencil', ['eraser', 'ruler']],
  ['normal', '身近な語', '「本」を英語で！', 'book', ['bag', 'box']],
  ['hard', '身近な語', '「消しゴム」を英語で！', 'eraser', ['pencil', 'ruler']],
  ['hard', '身近な語', '「いす」を英語で！', 'chair', ['desk', 'door']],
  ['normal', '場所', '「学校」を英語で！', 'school', ['park', 'house']],
  ['normal', '場所', '「公園」を英語で！', 'park', ['school', 'zoo']],
  ['hard', '場所', '「図書館」を英語で！', 'library', ['station', 'hospital']],
  ['normal', '疑問文', '「あなたはだれ？」を英語で！', 'who are you?', ['what are you?', 'where are you?']],
  ['normal', '疑問文', '「彼はだれ？」を英語で！', 'Who is he?', ['What is he?', 'Where is he?']],
  ['hard', '疑問文', 'What color is it? の意味は？', 'それは何色？', ['それは何？', 'それはだれ？']],
  ['hard', '疑問文', 'Where is the park? の意味は？', '公園はどこ？', ['公園は何？', '公園はだれ？']],
  ['hard', 'あいさつ', 'Nice to meet you. の意味は？', 'はじめまして', ['またね', 'おやすみ']],
];
for (const r of MORE) {
  if (seen.has(r[2])) continue;
  seen.add(r[2]);
  ROWS.push(r);
}

export const ELEM5_ENGLISH: Question[] = ROWS.map(([difficulty, topic, prompt, correct, distractors], i) => ({
  id: `e5-eng-${String(i + 1).padStart(3, '0')}`,
  subject: '英語',
  topic,
  prompt,
  correct,
  distractors,
  difficulty,
}));
