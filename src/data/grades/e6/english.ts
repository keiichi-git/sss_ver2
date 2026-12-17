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

// ---- 追記分（小6外国語：職業・国・行事・季節・過去形入門・身の回りの表現）----
// 書式: '[!]日本語|English|誤答1|誤答2[|誤答3]'（先頭 ! は hard）。raw は prompt|correct|誤答...
const JE = (ja: string) => `「${ja}」を英語で！`;

function addJE(topic: string, lines: string[]): void {
  for (const line of lines) {
    const hard = line.startsWith('!');
    const [ja, ...rest] = (hard ? line.slice(1) : line).split('|');
    const [correct, ...distractors] = rest;
    ROWS.push([hard ? 'hard' : 'normal', topic, JE(ja), correct, distractors]);
  }
}

function addRaw(topic: string, lines: string[]): void {
  for (const line of lines) {
    const hard = line.startsWith('!');
    const [prompt, correct, ...distractors] = (hard ? line.slice(1) : line).split('|');
    ROWS.push([hard ? 'hard' : 'normal', topic, prompt, correct, distractors]);
  }
}

addJE('職業', [
  '看護師|nurse|doctor|baker',
  '農家|farmer|pilot|singer',
  'パン屋さん|baker|banker|driver',
  '料理人|cook|nurse|pilot',
  '!花屋さん|florist|farmer|teacher',
  '警察官|police officer|firefighter|pilot',
  '!科学者|scientist|artist|dentist',
  '芸術家|artist|actor|athlete',
  '!動物のお医者さん|vet|nurse|chef',
  '歯医者|dentist|dancer|driver',
  '!大工|carpenter|cashier|farmer',
  '!宇宙飛行士|astronaut|artist|driver',
  '!お笑い芸人|comedian|musician|magician',
  '!プログラマー|programmer|teacher|painter',
  '運転手|driver|diver|dryer',
  '!運動選手|athlete|artist|actor',
  'サッカー選手|soccer player|tennis player|golfer',
  '野球選手|baseball player|soccer player|singer',
  '作家|writer|rider|waiter',
  '!カメラマン|photographer|painter|pianist',
  'シェフ|chef|chief|chair',
  'ダンサー|dancer|danger|dinner',
  '!通訳|interpreter|internet|instructor',
  '!まんが家|cartoonist|carpenter|comedian',
  '!弁護士|lawyer|layer|sailor',
  '!会社員|office worker|farm worker|shop owner',
]);

addRaw('夢', [
  'I want to be a nurse.|看護師になりたい|看護師に会いたい|看護師が好き',
  'I want to be a chef.|シェフになりたい|シェフに会いたい|シェフだった',
  'I want to be a vet.|獣医になりたい|獣医に会った|獣医が来る',
  'I want to be a baker.|パン屋さんになりたい|パン屋さんへ行く|パン屋さんだった',
  'I want to be a dancer.|ダンサーになりたい|ダンサーを見た|ダンサーが好き',
  'I want to be a pianist.|ピアニストになりたい|ピアニストに会った|ピアニストを見た',
  'I want to be a farmer.|農家になりたい|農家に行った|農家だった',
  'I want to be a scientist.|科学者になりたい|科学者に会った|科学者が来た',
  'I want to be a singer.|歌手になりたい|歌手に会った|歌手を見た',
  '!What do you want to be?|何になりたい？|何が好き？|何を食べたい？',
  '!Why? の答え「Because ~」は？|〜だから|〜だけど|〜でも',
  "!I'm good at cooking.|料理が得意だ|料理がにがてだ|料理を習う",
  "I'm good at swimming.|泳ぐのが得意だ|泳ぐのがにがてだ|泳ぎに行く",
  'I can play the piano.|ピアノがひける|ピアノがほしい|ピアノを買った',
  'I can run fast.|速く走れる|速く走った|ゆっくり走る',
  '!My dream is to be a vet.|夢は獣医になること|夢は獣医に会うこと|夢は獣医だった',
]);

addJE('国', [
  '日本|Japan|Java|Jamaica',
  'アメリカ|the U.S.A.|Austria|Africa',
  'カナダ|Canada|Cuba|Chile',
  'オーストラリア|Australia|Austria|Asia',
  'インド|India|Iraq|Ireland',
  '韓国|Korea|Kenya|Cuba',
  'エジプト|Egypt|Greece|Chile',
  'スペイン|Spain|Sweden|Poland',
  'ペルー|Peru|Cuba|Chile',
  'ロシア|Russia|Romania|Austria',
  'メキシコ|Mexico|Morocco|Malaysia',
  'ケニア|Kenya|Korea|Kuwait',
  'タイ|Thailand|Taiwan|Holland',
  'シンガポール|Singapore|Sweden|Seoul',
  'ニュージーランド|New Zealand|New York|Netherlands',
  'トルコ|Turkey|Tunisia|Taiwan',
  'ギリシャ|Greece|Grease|Greenland',
  'フィンランド|Finland|Poland|Ireland',
  'ネパール|Nepal|Nairobi|Norway',
  '!ベトナム|Vietnam|Venice|Vatican',
  'イギリス|the U.K.|Italy|India',
  '!スイス|Switzerland|Sweden|Swaziland',
  '!アルゼンチン|Argentina|Armenia|Australia',
  '!オランダ|the Netherlands|Denmark|Norway',
  'ノルウェー|Norway|Nigeria|Nepal',
  '!ポルトガル|Portugal|Poland|Peru',
  '台湾|Taiwan|Thailand|Tahiti',
  '!インドネシア|Indonesia|India|Ireland',
  '!フィリピン|the Philippines|Finland|Philadelphia',
  '!モンゴル|Mongolia|Morocco|Mexico',
  '世界|world|word|wall',
  '国|country|county|counter',
  '国旗|flag|flat|flame',
  '地図|map|mop|mat',
]);

addRaw('国', [
  "I'm from Japan.|日本出身です|日本に行きます|日本が好きです",
  'Welcome to Japan.|日本へようこそ|日本に行きたい|日本はどこ？',
  'I want to go to Italy.|イタリアに行きたい|イタリアに行った|イタリアが好き',
  'I want to go to France.|フランスに行きたい|フランスに行った|フランス語を話す',
  'I want to go to Canada.|カナダに行きたい|カナダから来た|カナダに住む',
  '!Why do you want to go?|なぜ行きたいの？|いつ行きたいの？|だれと行くの？',
  'Because I like pizza.|ピザが好きだから|ピザが好きですか？|ピザをください',
  '!Because it is beautiful.|きれいだから|きれいですか？|きれいになった',
  'Pandas live in China.|パンダは中国にすむ|パンダを中国で見た|中国へ行きたい',
  '!Skiing is fun in Canada.|カナダはスキーが楽しい|カナダでスキーをした|カナダへ行く',
  '!Let\'s eat pasta in Italy.|イタリアでパスタを食べよう|イタリアでパスタを作った|イタリアが好き',
  '!Koalas are in Australia.|オーストラリアにコアラがいる|オーストラリアでコアラを見た|オーストラリアへ行く',
]);

addJE('行事', [
  '運動会|sports day|sports shop|school day',
  '!学芸会|school play|school plan|school game',
  '!式典|ceremony|century|celery',
  '卒業|graduation|generation|invitation',
  '遠足|field trip|school party|summer camp',
  '修学旅行|school trip|school lunch|school party',
  '音楽会|music festival|music room|sports festival',
  '文化祭|school festival|summer festival|school lunch',
  'クリスマス|Christmas|Easter|Halloween',
  'ハロウィン|Halloween|Christmas|Easter',
  '誕生日|birthday|holiday|birthplace',
  '!節分|Setsubun|Tanabata|Obon',
  'お正月|New Year\'s Day|New Year\'s Eve|Mother\'s Day',
  '!大みそか|New Year\'s Eve|New Year\'s Day|Christmas Eve',
  '!七夕|Tanabata|Setsubun|Obon',
  '!桜|cherry blossom|cherry pie|cherry jam',
  '花火大会|fireworks show|fireworks shop|flower show',
  'こどもの日|Children\'s Day|Mother\'s Day|Culture Day',
  '母の日|Mother\'s Day|Father\'s Day|Children\'s Day',
  '父の日|Father\'s Day|Mother\'s Day|Children\'s Day',
  'バレンタインデー|Valentine\'s Day|White Day|Mother\'s Day',
  '雪まつり|snow festival|summer festival|star festival',
  '夏休み|summer vacation|summer vocation|winter vacation',
  '冬休み|winter vacation|summer vacation|spring vacation',
  '春休み|spring vacation|summer vacation|winter vacation',
  '給食|school lunch|school bus|school lesson',
  '!マラソン大会|marathon race|marathon shop|marathon room',
  '!合唱コンクール|chorus contest|chorus room|chorus bus',
  '!水泳大会|swimming meet|swimming pool|sleeping meet',
]);

addRaw('行事', [
  'I like sports day.|運動会が好きだ|運動会が終わった|運動会を見た',
  'I enjoyed the trip.|旅行を楽しんだ|旅行に行く|旅行が楽しみ',
  'I enjoyed sports day.|運動会を楽しんだ|運動会が楽しみ|運動会に行く',
  '!We have a trip in June.|6月に旅行がある|6月に旅行があった|6月に旅行に行きたい',
  '!My best memory is camp.|一番の思い出はキャンプ|一番ほしい物はキャンプ|キャンプは来月',
  '!What is your best memory?|一番の思い出は？|一番好きな色は？|一番ほしい物は？',
  'Sports day is in May.|運動会は5月だ|運動会は5日だ|運動会は明日だ',
  'The party is in August.|パーティーは8月だ|パーティーは8日だ|パーティーは終わった',
]);

addJE('季節・月・曜日', [
  '春|spring|string|summer',
  '夏|summer|sunny|spring',
  '秋|autumn|August|author',
  '冬|winter|winner|window',
  '1月|January|June|July',
  '2月|February|January|March',
  '3月|March|May|Monday',
  '4月|April|August|May',
  '5月|May|March|June',
  '6月|June|July|January',
  '7月|July|June|January',
  '8月|August|April|autumn',
  '!9月|September|December|summer',
  '!10月|October|November|December',
  '!11月|November|September|December',
  '!12月|December|September|November',
  '月曜日|Monday|Sunday|Tuesday',
  '火曜日|Tuesday|Thursday|Saturday',
  '水曜日|Wednesday|Thursday|Friday',
  '木曜日|Thursday|Tuesday|Sunday',
  '金曜日|Friday|Monday|Saturday',
  '土曜日|Saturday|Sunday|Thursday',
  '日曜日|Sunday|Sunny|Monday',
]);

addRaw('季節・月・曜日', [
  'When is your birthday?|誕生日はいつ？|誕生日はどこ？|誕生日はだれ？',
  'My birthday is in May.|誕生日は5月だ|誕生日は5日だ|誕生日は明日だ',
  'I like summer.|夏が好きだ|夏だった|夏に行く',
  '!What season do you like?|何の季節が好き？|何の教科が好き？|何の色が好き？',
  'What day is it today?|今日は何曜日？|今日は何時？|今日はどこ？',
  "It's sunny today.|今日は晴れだ|今日は雨だ|今日は雪だ",
  "It's rainy today.|今日は雨だ|今日は晴れだ|今日は雪だ",
  "It's snowy today.|今日は雪だ|今日は雨だ|今日はくもりだ",
  "How's the weather?|天気はどう？|気分はどう？|時間はどう？",
]);

addJE('過去形', [
  '行った|went|goed|goes',
  '食べた|ate|eated|eats',
  '見た|saw|seed|sees',
  '買った|bought|buyed|buys',
  '楽しんだ|enjoyed|enjoy|enjoies',
  '泳いだ|swam|swimmed|swims',
  '作った|made|maked|makes',
  '訪れた|visited|visit|visits',
  '(テレビを)見た|watched|watch|watches',
  '走った|ran|runned|runs',
  '歌った|sang|singed|sings',
  '!書いた|wrote|writed|writes',
  '!飲んだ|drank|drinked|drinks',
  '!会った|met|meeted|meets',
  '来た|came|comed|comes',
  '!持っていた|had|haved|has',
  '勉強した|studied|studyed|studies',
  '遊んだ|played|playd|plays',
  '!手伝った|helped|help|helps',
  '!(きのう)した|did|doed|does',
]);

addRaw('過去形', [
  'I went to the sea.|海に行った|海に行く|海に行きたい',
  'I ate watermelon.|スイカを食べた|スイカを食べる|スイカが好き',
  'I saw fireworks.|花火を見た|花火を見る|花火が好き',
  'I enjoyed camping.|キャンプを楽しんだ|キャンプを楽しむ|キャンプに行く',
  'I played soccer.|サッカーをした|サッカーをする|サッカーが好き',
  'I visited Kyoto.|京都を訪れた|京都を訪れる|京都に住む',
  'I bought a hat.|帽子を買った|帽子を買う|帽子がほしい',
  'I made curry.|カレーを作った|カレーを作る|カレーが好き',
  'I swam in the sea.|海で泳いだ|海で泳ぐ|海で遊ぶ',
  'I sang a song.|歌を歌った|歌を歌う|歌が好き',
  'I watched TV.|テレビを見た|テレビを見る|テレビを買う',
  'I studied English.|英語を勉強した|英語を勉強する|英語が好き',
  '!I met my friend.|友だちに会った|友だちに会う|友だちと遊ぶ',
  '!I wrote a letter.|手紙を書いた|手紙を書く|手紙をもらう',
  'I had fun.|楽しかった|楽しみだ|楽しくない',
  'It was delicious.|おいしかった|おいしそうだ|おいしくない',
  'It was beautiful.|きれいだった|きれいになる|きれいではない',
  'It was exciting.|わくわくした|わくわくする|わくわくしない',
  '!Yesterday, I ( ) curry.|ate|eat|eats',
  '!Last week, I ( ) a film.|saw|see|sees',
  '!Last year, I ( ) Kyoto.|visited|visit|visits',
  '!Yesterday, I ( ) soccer.|played|play|plays',
  '!Last summer, I ( ) a hat.|bought|buy|buys',
  'Where did you go?|どこに行ったの？|どこに行くの？|どこにいるの？',
  'What did you eat?|何を食べたの？|何を食べたい？|何が好き？',
  'What did you see?|何を見たの？|何を見たい？|何が見える？',
  'What did you buy?|何を買ったの？|何を買いたい？|何がほしい？',
  'What did you do?|何をしたの？|何がしたい？|何が好き？',
  '!Who did you meet?|だれに会ったの？|だれに会いたい？|だれと行く？',
  '!When did you go?|いつ行ったの？|いつ行くの？|どこへ行ったの？',
  '!How was your vacation?|休みはどうだった？|休みはいつ？|休みは何をする？',
  'Did you enjoy it?|楽しんだ？|楽しみ？|楽しくない？',
  'Did you swim? 「はい」は？|Yes, I did.|Yes, I do.|Yes, I am.',
  'Did you go? 「いいえ」は？|No, I didn\'t.|No, I don\'t.|No, I\'m not.',
]);

addJE('表現', [
  'ありがとう|Thank you.|Thank me.|Excuse me.',
  'ごめんなさい|I\'m sorry.|I\'m hungry.|I\'m happy.',
  'こんにちは|Hello.|Good night.|Good-bye.',
  'またね|See you.|Good night.|Good luck.',
  'がんばって|Good luck!|Good night!|Good job!',
  'おなかがすいた|I\'m hungry.|I\'m angry.|I\'m thirsty.',
  'のどがかわいた|I\'m thirsty.|I\'m hungry.|I\'m tired.',
  'つかれた|I\'m tired.|I\'m hungry.|I\'m happy.',
  'ねむい|I\'m sleepy.|I\'m slippery.|I\'m hungry.',
  'ただいま|I\'m home.|Good-bye.|I\'m sorry.',
  'いくらですか|How much is it?|How many?|How old is it?',
  'ここはどこ|Where am I?|Who am I?|What am I?',
  'どうぞ|Here you are.|Where are you?|How are you?',
  '入ってもいい？|May I come in?|May I go out?|Can you come?',
  'わかりません|I don\'t know.|I don\'t eat.|I don\'t run.',
  '手伝って|Help me!|Hold me!|Thank me!',
  '座って|Sit down.|Stand up.|Come in.',
  '立って|Stand up.|Sit down.|Look up.',
  '静かに|Be quiet.|Be careful.|Be happy.',
  '気をつけて|Be careful.|Be quiet.|Be kind.',
  'お誕生日おめでとう|Happy birthday!|Happy New Year!|Good luck!',
  'あけましておめでとう|Happy New Year!|Happy birthday!|Good luck!',
  'おやすみ|Good night.|Good morning.|Good afternoon.',
  '私も|Me too.|Me two.|You too.',
  'だいじょうぶ？|Are you OK?|Are you here?|Are you hot?',
  'かっこいい|Cool!|Cold!|Cook!',
  '!楽しかった|I had fun.|I have fun.|I\'ll have fun.',
  '!いつ？|When?|Where?|Who?',
]);

addRaw('表現', [
  'Where is the library?|図書館はどこ？|図書館は大きい？|図書館に行く？',
  'Where is the hospital?|病院はどこ？|病院に行った？|病院は大きい？',
  "What's your dream?|夢は何？|名前は何？|年れいは？",
  'I like to read books.|本を読むのが好きだ|本を読んだ|本を買いたい',
  'I want to see pandas.|パンダが見たい|パンダを見た|パンダが好き',
  'Let\'s go to the park.|公園に行こう|公園に行った|公園はどこ？',
  'Let\'s play soccer.|サッカーをしよう|サッカーをした|サッカーが好き',
  'Let\'s sing together.|いっしょに歌おう|いっしょに歌った|いっしょに行く',
  "Don't run.|走らないで|走ってね|走った",
  "Don't touch.|さわらないで|さわってね|さわった",
  "Don't be late.|遅れないで|遅れてもいい|遅れた",
  'Do you have a pen?|ペンを持ってる？|ペンを買う？|ペンをかす？',
  '!Can I have water, please?|水をもらえますか？|水を買えますか？|水を飲みましたか？',
  "!I'd like pizza.|ピザをください|ピザを作った|ピザはどこ？",
  '!What would you like?|何にしますか？|何時ですか？|どこにいますか？',
  '!Whose bag is this?|これはだれのかばん？|これはどこのかばん？|これはいくらのかばん？',
  'Who is this?|この人はだれ？|この人はどこ？|この人は何才？',
  '!Why do you like soccer?|なぜサッカーが好き？|いつサッカーをする？|サッカーはどこ？',
  '!Because it is fun.|楽しいから|楽しいですか？|楽しかった',
  'Can you play the piano?|ピアノがひける？|ピアノを買う？|ピアノが好き？',
]);

addJE('学校・身の回り', [
  '国語|Japanese|Japan|Jaguar',
  '算数|math|mat|map',
  '理科|science|silence|sentence',
  '社会|social studies|social media|school studies',
  '体育|P.E.|T.V.|A.B.C.',
  '音楽|music|museum|mouse',
  '図工|arts and crafts|arts and cards|art and cooking',
  '家庭科|home economics|home room|house work',
  '教室|classroom|class lunch|clothes room',
  '体育館|gym|gem|jam',
  '音楽室|music room|music class|muse room',
  '校庭|playground|play room|player',
  '!理科室|science room|science class|silence room',
  '!吹奏楽部|brass band|brass shop|bread band',
  '!陸上競技|track and field|truck and field|trick and field',
  'テニス部|tennis team|tennis court|tennis room',
  'バスケットボール部|basketball team|basketball room|baseball team',
  '!卓球|table tennis|table soccer|tennis court',
  'かさ|umbrella|umpire|uniform',
  'くつ|shoes|shows|shops',
  'はさみ|scissors|sisters|scooters',
  'じょうぎ|ruler|rooster|rubber',
  '消しゴム|eraser|easier|eater',
  'めがね|glasses|glass|grasses',
  'ノート|notebook|nose|notice',
  'ハンカチ|handkerchief|handbag|handle',
  'リュックサック|backpack|bookshelf|bagpipe',
  '水とう|water bottle|water bucket|water bath',
  'えんぴつ|pencil|pen case|pen',
  '!のり|glue|globe|clue',
]);

addJE('食べ物', [
  'カレーライス|curry and rice|curry and bread|rice and cake',
  'ハンバーガー|hamburger|hamster|hammer',
  'サンドイッチ|sandwich|sandal|sand witch',
  'ステーキ|steak|stake|stick',
  'サラダ|salad|salary|salmon',
  'ピザ|pizza|pasta|pie',
  'パンケーキ|pancake|cupcake|pan',
  'アイスクリーム|ice cream|ice cube|ice rink',
  'おにぎり|rice ball|rice bowl|rice field',
  '焼きそば|fried noodles|fried rice|fried fish',
  'みそ汁|miso soup|mini soup|miso salad',
  '牛乳|milk|mild|silk',
  'たまご|egg|eagle|edge',
  'ぶどう|grapes|grass|grapefruit',
  'すいか|watermelon|lemon|peach',
  'いちご|strawberry|blueberry|cherry',
  'きゅうり|cucumber|cabbage|cupboard',
  'にんじん|carrot|carpet|cabbage',
  'たまねぎ|onion|union|orange',
  '!ピーマン|green pepper|green peas|green tea',
  '!ほうれん草|spinach|spice|spider',
  '!かぼちゃ|pumpkin|pancake|pepper',
]);

addJE('気持ち・様子', [
  '楽しい|fun|run|sun',
  'わくわくする|exciting|exiting|expensive',
  'おいしい|delicious|dangerous|difficult',
  'きれいな|beautiful|beautifully|bottle',
  'むずかしい|difficult|different|delicious',
  'かんたんな|easy|east|eat',
  'うれしい|happy|hungry|hairy',
  '悲しい|sad|sat|sand',
  '大きい|big|bag|bug',
  '小さい|small|smell|smile',
  '!おもしろい|interesting|interested|internet',
  '!すばらしい|wonderful|wonder|wander',
  '!めずらしい|unusual|usual|useful',
  '!有名な|famous|farmer|fancy',
]);

addRaw('表現', [
  "I'm hungry. の意味は？|おなかがすいた|のどがかわいた|つかれた",
  "I'm thirsty. の意味は？|のどがかわいた|おなかがすいた|ねむい",
  'See you later. の意味は？|またあとで|はじめまして|おやすみ',
  'Here you are. の意味は？|はい、どうぞ|ここはどこ？|あなたはだれ？',
  'Good job! の意味は？|よくやった！|おやすみ！|さようなら！',
  'Take care. の意味は？|気をつけてね|おめでとう|ごめんね',
  'Me too. の意味は？|私もです|私だけです|私はちがう',
  '!How are you? の意味は？|お元気ですか？|いくらですか？|何才ですか？',
  '!Nice to meet you. の意味は？|はじめまして|ひさしぶり|ありがとう',
  '!See you tomorrow. の意味は？|また明日|おはよう|ごちそうさま',
]);

// ---- step04.5 追記分（お遊び：動物・乗り物・自然・遊び）----
addJE('動物', [
  'ライオン|lion|line|lemon',
  'ゾウ|elephant|elevator|eagle',
  'ペンギン|penguin|pigeon|pencil',
  'イルカ|dolphin|doll|donkey',
  'サル|monkey|money|mouse',
  '!キリン|giraffe|graph|gorilla',
  '!カンガルー|kangaroo|koala|cockroach',
  '!ウサギ|rabbit|robot|rocket',
]);

addJE('乗り物', [
  '飛行機|airplane|airport|train',
  '船|ship|sheep|shop',
  '!ロケット|rocket|pocket|racket',
  '自転車|bicycle|motorcycle|tricycle',
]);

addJE('自然', [
  '虹|rainbow|rain|snowman',
  '山|mountain|fountain|moon',
  '星|star|stair|start',
  '!火山|volcano|valley|island',
  '雲|cloud|clown|clock',
]);

addRaw('表現', [
  'Look at the rainbow!|虹を見て！|星を見て！|山を見て！',
  'I like lions.|ライオンが好きだ|ゾウが好きだ|サルが好きだ',
  'I can swim fast.|速く泳げる|速く走れる|高くとべる',
  "Let's play a game.|ゲームをしよう|歌を歌おう|海へ行こう",
  'I want to ride a ship.|船に乗りたい|飛行機に乗りたい|馬に乗りたい',
  '!What animal do you like?|何の動物が好き？|何の色が好き？|何の教科が好き？',
  "!Let's go to the zoo.|動物園に行こう|水族館に行こう|公園に行こう",
  '!I want to see a volcano.|火山が見たい|山にのぼりたい|海で泳ぎたい',
]);

export const ELEM6_ENGLISH: Question[] = ROWS.map(([difficulty, topic, prompt, correct, distractors], i) => ({
  id: `e6-eng-${String(i + 1).padStart(3, '0')}`,
  subject: '英語',
  topic,
  prompt,
  correct,
  distractors,
  difficulty,
}));
