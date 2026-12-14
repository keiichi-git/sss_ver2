// 弱点（にがて）の複数選択。内部表現は '+' 区切りの 1 文字列（保存・GameState.weakness 互換）。
import { MIX_GENRE } from './types';
import { isFunGenre } from '../data/fun';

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

/** 弱点（コース教科）として選ばれた ID のみ（お遊びを除く） */
export function weakSubjectIds(genre: string): string[] {
  return splitGenre(genre).filter((g) => !isFunGenre(g));
}

/** 弱点を 1 つ以上選んでいるか。お遊びだけ・未選択は false（＝ぜんぶ弱点扱い。⚡倍率は ×1.5 / ÷1.5） */
export function hasWeakSubject(genre: string): boolean {
  return weakSubjectIds(genre).length > 0;
}
