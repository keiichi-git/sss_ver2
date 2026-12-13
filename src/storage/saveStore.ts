// localStorage への薄い永続化レイヤ（計算ロジックは core/save.ts）
import { emptySave, parseSave } from '../core/save';
import type { SaveData } from '../core/types';

const KEY = 'manashoo.save';

export function loadSave(): SaveData {
  try {
    return parseSave(localStorage.getItem(KEY));
  } catch {
    return emptySave();
  }
}

export function writeSave(s: SaveData): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // 保存できなくてもゲームは続行
  }
}
