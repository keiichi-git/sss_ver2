import { Question } from '../../core/types';
import { FUN_MEME } from './meme';
import { FUN_TRIVIA } from './trivia';

export { FUN_MEME, FUN_TRIVIA };

export const MEME_GENRE = 'ネットミーム';
export const TRIVIA_GENRE = '雑学';
export const FUN_GENRES: readonly string[] = [MEME_GENRE, TRIVIA_GENRE];

export const FUN_BANK: Record<string, Question[]> = {
  [MEME_GENRE]: FUN_MEME,
  [TRIVIA_GENRE]: FUN_TRIVIA,
};

export function isFunGenre(g: string): boolean {
  return FUN_GENRES.includes(g);
}
