import { describe, expect, it } from 'vitest';
import { buildGeminiQuery, formatBossLine } from '../../src/core/lines';

describe('formatBossLine', () => {
  it('{name} を置換する', () => {
    expect(formatBossLine('フン！{name}ごときが！', 'ハルト')).toBe('フン！ハルトごときが！');
  });
  it('複数個すべて置換する', () => {
    expect(formatBossLine('{name}め、{name}よ', 'A')).toBe('Aめ、Aよ');
  });
  it('{name} が無ければそのまま', () => {
    expect(formatBossLine('おぼえてろー！', 'A')).toBe('おぼえてろー！');
  });
  it('名前に特殊文字（$&等）が入っても素直に入る', () => {
    expect(formatBossLine('{name}!', '$&x')).toBe('$&x!');
  });
});

describe('buildGeminiQuery', () => {
  it('例の文面と一致する', () => {
    expect(buildGeminiQuery({ prompt: '俺の名前を言ってみろ！', correct: 'ジャギ' })).toBe(
      '「俺の名前を言ってみろ！」の答えが「ジャギ」である元ネタや背景をわかりやすく教えて',
    );
  });
  it('prompt と correct を含む文字列', () => {
    const q = buildGeminiQuery({ prompt: 'P-XYZ', correct: 'C-ABC' });
    expect(typeof q).toBe('string');
    expect(q).toContain('P-XYZ');
    expect(q).toContain('C-ABC');
  });
});

import { buildAiAnswerUrl } from '../../src/core/lines';
describe('buildAiAnswerUrl', () => {
  it('質問を URL エンコードして AI モードの URL にする', () => {
    const u = new URL(buildAiAnswerUrl('「A」の答えは？ & B'));
    expect(u.origin + u.pathname).toBe('https://www.google.com/search');
    expect(u.searchParams.get('udm')).toBe('50');
    expect(u.searchParams.get('q')).toBe('「A」の答えは？ & B');
  });
});
