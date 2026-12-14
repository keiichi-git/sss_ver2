// 弱点（にがて）の複数選択。内部表現は '+' 区切りの 1 文字列（保存・GameState.weakness 互換）。
import { MIX_GENRE } from './types';

export const GENRE_SEP = '+';

/** 'a+b' → ['a','b']。MIX_GENRE・空文字は [] （＝ぜんぶ弱点） */
export function splitGenre(genre: string): string[] {
  if (genre === MIX_GENRE || genre === '') return [];
  return [...new Set(genre.split(GENRE_SEP).filter((g) => g !== '' && g !== MIX_GENRE))];
}

/** ['a','b'] → 'a+b'。空なら MIX_GENRE */
export function joinGenre(ids: readonly string[]): string {
  const u = [...new Set(ids)];
  return u.length === 0 ? MIX_GENRE : u.join(GENRE_SEP);
}

/** 弱点・お遊びを 1 つでも選んでいるか。未選択（ぜんぶ弱点）なら false（⚡倍率は ×1.5 / ÷1.5） */
export function hasSelection(genre: string): boolean {
  return splitGenre(genre).length > 0;
}
