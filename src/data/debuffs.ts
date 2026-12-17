import type { StageDebuffKind } from '../core/types';

/** デバフの表示名・説明（見た目の文言は data に置く） */
export const DEBUFF_INFO: Record<StageDebuffKind, { icon: string; label: string; desc: string }> = {
  pressure: { icon: '⚠️', label: '重圧', desc: 'ボス戦の せいげん時間が 0.7びょう みじかい' },
  curse: { icon: '☠️', label: '呪い', desc: 'ぜんぶの 制限時間が 0.9ばいに！' },
  divinePunishment: { icon: '⚡', label: '神罰', desc: 'もんだいが ぜんぶ せのび もんだいに！' },
};
