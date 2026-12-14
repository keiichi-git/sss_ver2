// ジャンルの表示名（内部 ID は教科名のまま。保存互換）。
import type { CourseId } from '../core/types';
import { MIX_GENRE } from '../core/types';
import { splitGenre } from '../core/genreSel';

export const GENRE_LABELS: Record<CourseId, Record<string, { label: string; hint?: string }>> = {
  elem4: {
    [MIX_GENRE]: { label: 'ぜんぶ' },
    算数: { label: 'かず', hint: '算数' },
    漢字: { label: 'ことば', hint: '漢字' },
    理科: { label: 'ふしぎ', hint: '理科' },
    社会: { label: 'せかい', hint: '社会' },
  },
  jr3: {
    [MIX_GENRE]: { label: 'ぜんぶ' },
    数学: { label: 'かず', hint: '数学' },
    英語: { label: 'えいご', hint: '英語' },
    理科: { label: 'ふしぎ', hint: '理科' },
    社会: { label: 'せかい', hint: '社会' },
    漢字: { label: 'ことば', hint: '漢字' },
  },
};

/** 表示名（未定義の ID はそのまま返す） */
export function genreLabel(course: CourseId, genre: string): string {
  const ids = splitGenre(genre);
  if (ids.length > 1) return ids.map((g) => genreLabel(course, g)).join('・');
  return GENRE_LABELS[course]?.[genre]?.label ?? genre;
}

/** 補助ラベル（無ければ空文字） */
export function genreHint(course: CourseId, genre: string): string {
  return GENRE_LABELS[course]?.[genre]?.hint ?? '';
}
