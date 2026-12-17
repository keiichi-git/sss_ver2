import type { StageDebuffKind } from '../core/types';

/** デバフの表示名・説明（見た目の文言は data に置く） */
export const DEBUFF_INFO: Record<StageDebuffKind, { icon: string; label: string; desc: string }> = {
  pressure: { icon: '⚠️', label: '重圧', desc: 'ボス戦の せいげん時間が 0.7びょう みじかい' },
  curse: { icon: '☠️', label: '呪い', desc: 'ぜんぶの 制限時間が 0.9ばいに！' },
  divinePunishment: { icon: '⚡', label: '神の試練', desc: 'もんだいが ぜんぶ せのび もんだいに！' },
  wildRoar: { icon: '🦖', label: '野生の咆哮', desc: '道中の 衛兵と 障害物が パワーアップ！' },
  darkness: { icon: '🌑', label: '暗闇', desc: 'ゲートの 文字は ちかづかないと 見えない！ 光を たよりに 進め！' },
  hacking: { icon: '💻', label: 'ハッキング', desc: '⚡弱点突きゲートが ふえて サイバーノイズが はしる！' },
  highGravity: { icon: '🪐', label: '高重力', desc: '左右の うごきが すこし 重くなる！' },
  chaosDream: { icon: '🌀', label: 'ゆめうつつ', desc: '過去 7 時代の デバフの どれかが ランダムに はつどう！' },
};
