// セリフ・外部リンク用の純粋ヘルパー（DOM 非依存）。

/** セリフ中の {name} をプレイヤー名に置換する */
export function formatBossLine(template: string, playerName: string): string {
  return template.split('{name}').join(playerName);
}

export const GEMINI_URL = 'https://gemini.google.com/app';

/** Google 検索の AI モード（Gemini 搭載）を質問入り・自動実行で開く URL。ブラウザで即回答が出る */
export function buildAiAnswerUrl(query: string): string {
  return `https://www.google.com/search?udm=50&q=${encodeURIComponent(query)}`;
}

/** Gemini へ貼り付ける質問文を作る */
export function buildGeminiQuery(record: { prompt: string; correct: string }): string {
  return `「${record.prompt}」の答えが「${record.correct}」である元ネタや背景をわかりやすく教えて`;
}
