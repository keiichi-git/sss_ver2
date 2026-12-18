// 時代別 BGM テーマのレジストリ。新しい時代は themes/ に曲を足してここへ登録するだけ。
import { ancient } from './ancient';
import { myth } from './myth';
import { prehistoric } from './prehistoric';
import { underground } from './underground';
import { future } from './future';
import { space } from './space';
import { medieval } from './medieval';
import { chaos } from './chaos';
import type { BgmTheme } from './types';

export type { BgmTheme, Score, Note, JingleRank } from './types';

export const DEFAULT_THEME_ID = 'medieval';

const THEMES: Record<string, BgmTheme> = {
  medieval,
  ancient,
  myth,
  prehistoric,
  underground,
  future,
  space,
  chaos,
};

/** 未知 ID・未指定は medieval にフォールバック */
export function getBgmTheme(id?: string): BgmTheme {
  return (id !== undefined && Object.prototype.hasOwnProperty.call(THEMES, id) ? THEMES[id] : undefined) ?? medieval;
}
