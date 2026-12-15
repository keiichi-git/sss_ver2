// ジャンルの表示名（内部 ID は教科名のまま。保存互換）。学年に依らない表。
import type { CourseId } from '../core/types';
import { MIX_GENRE } from '../core/types';
import { splitGenre } from '../core/genreSel';

export const GENRE_LABELS: Record<string, { label: string; hint?: string }> = {
  [MIX_GENRE]: { label: 'ぜんぶ' },
  算数: { label: 'かず', hint: '算数' },
  数学: { label: 'かず', hint: '数学' },
  漢字: { label: 'ことば', hint: '漢字' },
  理科: { label: 'ふしぎ', hint: '理科' },
  生活: { label: 'ふしぎ', hint: '生活' },
  社会: { label: 'せかい', hint: '社会' },
  英語: { label: 'えいご', hint: '英語' },
};

/** 教科（またはミックス）の表示名。未定義の ID はそのまま返す */
export function subjectLabel(subject: string): string {
  return GENRE_LABELS[subject]?.label ?? subject;
}

/** 表示名（未定義の ID はそのまま返す。学年に依らない） */
export function genreLabel(course: CourseId, genre: string): string {
  const ids = splitGenre(genre);
  if (ids.length > 1) return ids.map((g) => genreLabel(course, g)).join('・');
  return subjectLabel(genre);
}

/** 補助ラベル（無ければ空文字） */
export function genreHint(_course: CourseId, genre: string): string {
  return GENRE_LABELS[genre]?.hint ?? '';
}
