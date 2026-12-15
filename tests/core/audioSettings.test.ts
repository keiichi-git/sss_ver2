import { describe, expect, it } from 'vitest';
import {
  DEFAULT_AUDIO_SETTINGS,
  heartbeatInterval,
  isBgmAudible,
  isSeAudible,
  parseAudioSettings,
  urgencyFor,
} from '../../src/core/audioSettings';

describe('DEFAULT_AUDIO_SETTINGS', () => {
  it('既定は ミュートなし・BGM ON・SE ON', () => {
    expect(DEFAULT_AUDIO_SETTINGS).toEqual({ muted: false, bgmEnabled: true, seEnabled: true });
  });
});

describe('parseAudioSettings', () => {
  it('null は既定値', () => {
    expect(parseAudioSettings(null)).toEqual(DEFAULT_AUDIO_SETTINGS);
  });

  it('破損 JSON は既定値', () => {
    expect(parseAudioSettings('{not json')).toEqual(DEFAULT_AUDIO_SETTINGS);
    expect(parseAudioSettings('')).toEqual(DEFAULT_AUDIO_SETTINGS);
  });

  it('配列・プリミティブ JSON は既定値', () => {
    expect(parseAudioSettings('[]')).toEqual(DEFAULT_AUDIO_SETTINGS);
    expect(parseAudioSettings('[true,false]')).toEqual(DEFAULT_AUDIO_SETTINGS);
    expect(parseAudioSettings('42')).toEqual(DEFAULT_AUDIO_SETTINGS);
    expect(parseAudioSettings('null')).toEqual(DEFAULT_AUDIO_SETTINGS);
  });

  it('型違いの項目だけ既定値で補う', () => {
    const s = parseAudioSettings(JSON.stringify({ muted: 'yes', bgmEnabled: false, seEnabled: 1 }));
    expect(s).toEqual({ muted: false, bgmEnabled: false, seEnabled: true });
  });

  it('欠けた項目は既定値で補う', () => {
    expect(parseAudioSettings('{"muted":true}')).toEqual({ muted: true, bgmEnabled: true, seEnabled: true });
  });

  it('保存値を読み戻せる', () => {
    const saved = { muted: true, bgmEnabled: false, seEnabled: false };
    expect(parseAudioSettings(JSON.stringify(saved))).toEqual(saved);
    const saved2 = { muted: false, bgmEnabled: true, seEnabled: false };
    expect(parseAudioSettings(JSON.stringify(saved2))).toEqual(saved2);
  });

  it('既定値オブジェクトを破壊せず返す', () => {
    const a = parseAudioSettings(null);
    a.muted = true;
    expect(DEFAULT_AUDIO_SETTINGS.muted).toBe(false);
  });
});

describe('isBgmAudible / isSeAudible', () => {
  it('既定では両方鳴る', () => {
    expect(isBgmAudible(DEFAULT_AUDIO_SETTINGS)).toBe(true);
    expect(isSeAudible(DEFAULT_AUDIO_SETTINGS)).toBe(true);
  });

  it('ミュート中はどちらも鳴らない', () => {
    const s = { muted: true, bgmEnabled: true, seEnabled: true };
    expect(isBgmAudible(s)).toBe(false);
    expect(isSeAudible(s)).toBe(false);
  });

  it('BGM だけ OFF なら SE のみ鳴る', () => {
    const s = { muted: false, bgmEnabled: false, seEnabled: true };
    expect(isBgmAudible(s)).toBe(false);
    expect(isSeAudible(s)).toBe(true);
  });

  it('SE だけ OFF なら BGM のみ鳴る', () => {
    const s = { muted: false, bgmEnabled: true, seEnabled: false };
    expect(isBgmAudible(s)).toBe(true);
    expect(isSeAudible(s)).toBe(false);
  });

  it('ミュート＋個別 OFF でも鳴らない', () => {
    const s = { muted: true, bgmEnabled: false, seEnabled: false };
    expect(isBgmAudible(s)).toBe(false);
    expect(isSeAudible(s)).toBe(false);
  });
});

describe('urgencyFor', () => {
  it('残り 2.5 秒超は 0', () => {
    expect(urgencyFor(2.6)).toBe(0);
    expect(urgencyFor(10)).toBe(0);
  });

  it('ちょうど 2.5 秒は 0', () => {
    expect(urgencyFor(2.5)).toBeCloseTo(0, 10);
  });

  it('残り 0 以下は 1（クランプ）', () => {
    expect(urgencyFor(0)).toBe(1);
    expect(urgencyFor(-1)).toBe(1);
  });

  it('中間値は (2.5 - remaining) / 2.5', () => {
    expect(urgencyFor(1.25)).toBeCloseTo(0.5, 10);
    expect(urgencyFor(1)).toBeCloseTo(0.6, 10);
    expect(urgencyFor(2)).toBeCloseTo(0.2, 10);
  });

  it('残りが減るほど単調増加し 0〜1 に収まる', () => {
    let prev = -1;
    for (let r = 3; r >= -0.5; r -= 0.1) {
      const u = urgencyFor(r);
      expect(u).toBeGreaterThanOrEqual(0);
      expect(u).toBeLessThanOrEqual(1);
      expect(u).toBeGreaterThanOrEqual(prev);
      prev = u;
    }
  });
});

describe('heartbeatInterval', () => {
  it('u=0 で 0.62 秒、u=1 で 0.32 秒', () => {
    expect(heartbeatInterval(0)).toBeCloseTo(0.62, 10);
    expect(heartbeatInterval(1)).toBeCloseTo(0.32, 10);
  });

  it('線形補間（u=0.5 で 0.47）', () => {
    expect(heartbeatInterval(0.5)).toBeCloseTo(0.47, 10);
    expect(heartbeatInterval(0.25)).toBeCloseTo(0.545, 10);
  });

  it('範囲外はクランプされる', () => {
    expect(heartbeatInterval(-1)).toBeCloseTo(0.62, 10);
    expect(heartbeatInterval(2)).toBeCloseTo(0.32, 10);
  });
});
