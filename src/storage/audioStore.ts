// 音設定の localStorage 永続化（全セーブ枠共通の端末設定）。
import { parseAudioSettings, type AudioSettings } from '../core/audioSettings';

export const AUDIO_KEY = 'manashoo.audio';

export function loadAudioSettings(): AudioSettings {
  try {
    return parseAudioSettings(localStorage.getItem(AUDIO_KEY));
  } catch {
    return parseAudioSettings(null);
  }
}

export function saveAudioSettings(s: AudioSettings): void {
  try {
    localStorage.setItem(AUDIO_KEY, JSON.stringify(s));
  } catch {
    /* 保存できなくても遊びは続行 */
  }
}
