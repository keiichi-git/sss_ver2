// 端末の音設定（純粋ロジック・DOM 非依存）。仕様は docs/SPEC.md「サウンド」。
export interface AudioSettings {
  muted: boolean;
  bgmEnabled: boolean;
  seEnabled: boolean;
}

/** 最初から音 ON */
export const DEFAULT_AUDIO_SETTINGS: AudioSettings = { muted: false, bgmEnabled: true, seEnabled: true };

/** 保存文字列 → 設定。null・破損 JSON・型違いの項目は既定値で補う */
export function parseAudioSettings(raw: string | null): AudioSettings {
  if (!raw) return { ...DEFAULT_AUDIO_SETTINGS };
  try {
    const o: unknown = JSON.parse(raw);
    if (typeof o !== 'object' || o === null || Array.isArray(o)) return { ...DEFAULT_AUDIO_SETTINGS };
    const r = o as Record<string, unknown>;
    const pick = (k: keyof AudioSettings): boolean => (typeof r[k] === 'boolean' ? (r[k] as boolean) : DEFAULT_AUDIO_SETTINGS[k]);
    return { muted: pick('muted'), bgmEnabled: pick('bgmEnabled'), seEnabled: pick('seEnabled') };
  } catch {
    return { ...DEFAULT_AUDIO_SETTINGS };
  }
}

export function isBgmAudible(s: AudioSettings): boolean {
  return !s.muted && s.bgmEnabled;
}

export function isSeAudible(s: AudioSettings): boolean {
  return !s.muted && s.seEnabled;
}

/** ボス ask の切迫度：残り 2.5 秒以下で 0→1（解答後・ask 以外は 0 を渡すこと） */
export const URGENCY_START_SEC = 2.5;
export function urgencyFor(remainingSec: number): number {
  if (!(remainingSec <= URGENCY_START_SEC)) return 0;
  return Math.min(1, Math.max(0, (URGENCY_START_SEC - remainingSec) / URGENCY_START_SEC));
}

/** 強化鼓動の間隔（秒）：切迫度 0→1 で 0.62→0.32 */
export function heartbeatInterval(urgency: number): number {
  const u = Math.min(1, Math.max(0, urgency));
  return 0.62 - 0.3 * u;
}
