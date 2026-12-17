import { Question } from '../../core/types';
import { FUN_MEME } from './meme';
import { FUN_TRIVIA } from './trivia';
import { FUN_ANIMALS } from './animals';
import { FUN_WONDERS } from './wonders';

export { FUN_MEME, FUN_TRIVIA, FUN_ANIMALS, FUN_WONDERS };

export const MEME_GENRE = 'ネットミーム';
export const TRIVIA_GENRE = '雑学';
export const ANIMALS_GENRE = 'いきもの';
export const WONDERS_GENRE = 'せかいのふしぎ';
export const FUN_GENRES: readonly string[] = [MEME_GENRE, TRIVIA_GENRE, ANIMALS_GENRE, WONDERS_GENRE];

export const FUN_BANK: Record<string, Question[]> = {
  [MEME_GENRE]: FUN_MEME,
  [TRIVIA_GENRE]: FUN_TRIVIA,
  [ANIMALS_GENRE]: FUN_ANIMALS,
  [WONDERS_GENRE]: FUN_WONDERS,
};

export function isFunGenre(g: string): boolean {
  return FUN_GENRES.includes(g);
}
