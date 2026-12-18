import type { ComparisonResult, CourseId, GameState, PlayResult, StageDef } from '../core/types';
import { bossIconDataUrl } from '../render/bossIcon';
import { genreLabel } from './title';
import { buildAiAnswerUrl, buildGeminiQuery, formatBossLine } from '../core/lines';
import { WORLDS, worldOfStage } from '../data/worlds';
import { isFunGenre } from '../data/fun';
import { createMiniReview, isAllReviewed, isAnswerShown, showToggle, toggleFlip, toggleHidden, type MiniReviewState } from '../core/miniReview';

export interface ResultData {
  state: GameState;
  result: PlayResult;
  comparison: ComparisonResult;
  stage: StageDef;
  outcome: 'win' | 'lose';
  /** 次のステージ（最終ステージなら null） */
  next: StageDef | null;
  playerName: string;
  /** 装備中の称号（無ければ null） */
  title?: string | null;
  /** 今回あたらしく解放されたごほうびがあるか */
  newRewards?: boolean;
  /** エンドレス連戦の結果（通常ステージは未設定） */
  /** 今回ゲットしたアイテム表示（例：['🔍 虫眼鏡']） */
  gotItems?: string[];
  /** 今回あたらしく解放された時代（例：『古代：砂漠帝国への逆襲』）。無ければ省略 */
  worldUnlocked?: string;
  /** 今回あたらしく達成した今日のミッション */
  daily?: { missions: { icon: string; text: string; reward: string }[]; allClear: boolean; allClearReward: string };
  endless?: { streak: number; newRecord: boolean; triumph: boolean };
}

export interface ResultScreen {
  show(data: ResultData): void;
  hide(): void;
  isVisible(): boolean;
  /** Enter/Space の決定動作（勝ち＋次あり＝つぎの敵へ、それ以外＝もう1回） */
  primary(): void;
}

function pct(v: number): string {
  return `${Math.round(v * 100)}%`;
}

function el(tag: string, cls: string, text?: string): HTMLElement {
  const e = document.createElement(tag);
  e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function diffLabel(diff: number): { cls: string; text: string } {
  if (diff > 0) return { cls: 'up', text: `↗ +${diff}%` };
  if (diff < 0) return { cls: 'down', text: `↘ ${diff}%` };
  return { cls: 'flat', text: '→ ±0%' };
}

const CONFETTI_COLORS = ['#F59E0B', '#EF4444', '#3B82F6', '#10B981', '#A855F7', '#FDE047'];

export function createResultScreen(onNext: () => void, onRetry: () => void, onBack: () => void): ResultScreen {
  const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
  const root = $('result-screen');
  const scroll = root.querySelector('.result-scroll') as HTMLElement;
  const sheet = root.querySelector('.scroll-sheet') as HTMLElement;
  const bossImg = $<HTMLImageElement>('result-boss');
  const headline = $('result-headline');
  const bossName = $('result-boss-name');
  const bossLine = $('result-boss-line');
  const rank = $('result-rank');
  const remaining = $('stat-remaining');
  const revengeEl = $('result-revenge');
  const rewardsEl = $('result-rewards');
  const titleEl = $('result-title');
  const wisdom = $('stat-wisdom');
  const comboEl = $('stat-combo');
  const changes = $('result-changes');
  const memo = $('result-memo');
  const memoToggle = $<HTMLButtonElement>('memo-toggle');
  const memoPraise = $('memo-praise');
  const nextBtn = $<HTMLButtonElement>('next-btn');
  const retryBtn = $<HTMLButtonElement>('retry-btn');
  const backBtn = $<HTMLButtonElement>('back-btn');

  nextBtn.addEventListener('click', onNext);
  retryBtn.addEventListener('click', onRetry);
  backBtn.addEventListener('click', onBack);

  let canNext = false;
  let review: MiniReviewState = createMiniReview(0);
  let missRows: { row: HTMLElement; btn: HTMLButtonElement; prompt: string; correct: string }[] = [];

  function renderReview(): void {
    memoToggle.textContent = review.hidden ? '👀 答えをぜんぶ見る' : '🙈 答えをかくす';
    memoToggle.setAttribute('aria-pressed', String(review.hidden));
    missRows.forEach((m, i) => {
      const shown = isAnswerShown(review, i);
      m.row.textContent = '';
      m.row.appendChild(el('span', 'memo-q', `${m.prompt} → `));
      m.row.appendChild(shown ? el('span', 'memo-a', m.correct) : el('span', 'memo-chip', 'タップで答えを見る'));
      m.row.appendChild(m.btn);
      m.row.classList.toggle('flippable', review.hidden);
      m.row.classList.toggle('hiding', review.hidden && !shown);
      if (review.hidden) m.row.setAttribute('aria-label', shown ? 'タップで答えをかくす' : 'タップで答えを見る');
      else m.row.removeAttribute('aria-label');
    });
    memoPraise.classList.toggle('hidden', !isAllReviewed(review));
  }

  memoToggle.addEventListener('click', () => {
    review = toggleHidden(review);
    renderReview();
    memoToggle.blur();
  });

  function confetti(): void {
    const box = el('div', 'confetti');
    for (let i = 0; i < 26; i++) {
      const p = document.createElement('i');
      p.style.left = `${Math.random() * 100}%`;
      p.style.background = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
      p.style.animationDelay = `${(Math.random() * 2.4).toFixed(2)}s`;
      p.style.animationDuration = `${(2 + Math.random() * 1.6).toFixed(2)}s`;
      box.appendChild(p);
    }
    sheet.appendChild(box);
  }

  function nameOf(course: CourseId, subject: string): string {
    return genreLabel(course, subject).label;
  }

  function toast(text: string): void {
    const t = el('div', 'toast', text);
    document.body.appendChild(t);
    window.setTimeout(() => t.remove(), 2600);
  }

  function openGemini(rec: { prompt: string; correct: string }): void {
    const q = buildGeminiQuery(rec);
    // 質問入りの検索 URL をブラウザの新規タブで開く。コピーは保険
    try {
      navigator.clipboard?.writeText(q)?.catch(() => undefined);
    } catch {
      // コピーできなくても続行
    }
    toast('けんさく中！新しいタブを見てね');
    const a = document.createElement('a');
    a.href = buildAiAnswerUrl(q);
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.click();
  }

  return {
    show({ state, result, comparison, stage, outcome, next, playerName, title, newRewards, endless, gotItems, worldUnlocked, daily }) {
      const worldEl = $('result-world');
      const isExtra = !!worldUnlocked && WORLDS.some((w) => w.extra && `${w.name}：${w.subtitle}` === worldUnlocked);
      worldEl.textContent = worldUnlocked ? (isExtra ? `🌈 エクストラ時代『${worldUnlocked}』が解放された！！` : `🌍 新たな時代『${worldUnlocked}』が解放された！！`) : '';
      worldEl.classList.toggle('hidden', !worldUnlocked);
      const itemsEl = $('result-items');
      itemsEl.textContent = gotItems && gotItems.length > 0 ? `🎒 アイテム ゲット！ ${gotItems.join(' ・ ')}` : '';
      itemsEl.classList.toggle('hidden', !gotItems || gotItems.length === 0);
      const dailyEl = $('result-daily');
      dailyEl.textContent = '';
      for (const m of daily?.missions ?? []) dailyEl.appendChild(el('div', 'daily-row', `🗓 ミッション達成！ ${m.icon} 🎁 ${m.reward} ゲット！`));
      if (daily?.allClear) dailyEl.appendChild(el('div', 'daily-row all', `🌟 今日のミッション全クリ！ 🎁 ${daily.allClearReward}`));
      dailyEl.classList.toggle('hidden', dailyEl.childElementCount === 0);
      rewardsEl.classList.toggle('hidden', !newRewards);
      titleEl.textContent = title ? `🏅 ${title}` : '';
      titleEl.classList.toggle('hidden', !title);
      const win = outcome === 'win' || (!!endless && endless.streak > 0);
      const finalClear = !endless && win && (next === null || worldOfStage(next.id).id !== worldOfStage(stage.id).id);
      canNext = !endless && win && next !== null;

      sheet.querySelector('.confetti')?.remove();
      if (win) confetti();

      bossImg.src = bossIconDataUrl(stage.boss.visualKind, 64);
      headline.textContent = endless
        ? `🏆 ${endless.streak}連覇！${endless.newRecord ? ' 🎉NEW RECORD!' : ''}`
        : finalClear ? '王国を取りもどした！' : win ? '大逆襲せいこう！' : 'くやしい…！';
      headline.className = 'result-headline ' + (win ? 'win' : 'lose');
      bossName.textContent = endless ? `♾️ エンドレス連戦／${endless.triumph ? '凱旋！' : 'ここまでの 記録を のこしたよ'}` : `ステージ${stage.index} ${stage.name}／${stage.boss.name}`;
      bossLine.textContent = `「${formatBossLine(win ? stage.boss.winLine : stage.boss.loseLine, playerName)}」`;

      const r = state.rank ?? result.rank;
      rank.textContent = r;
      rank.className = `rank-badge rank-${r}`;
      remaining.textContent = `${result.remaining}人`;
      wisdom.textContent = `Lv.${state.wisdomLevel}`;
      comboEl.textContent = String(result.maxCombo);

      const revengeWins = state.records.filter((x) => x.isRevenge && x.isCorrect).length;
      revengeEl.textContent = `🔥 リベンジ成功 ×${revengeWins}`;
      revengeEl.classList.toggle('hidden', revengeWins < 1);

      changes.textContent = '';
      if (!comparison.hasPrevious) {
        changes.appendChild(el('p', 'note', 'はじめての戦績！つぎからは前回との変化が見えるよ'));
      } else {
        if (comparison.accuracyDiffPercent !== null) {
          const d = diffLabel(comparison.accuracyDiffPercent);
          const row = el('div', 'change-row total');
          row.appendChild(el('span', 'change-name', 'ぜんたい'));
          row.appendChild(el('span', `change-diff ${d.cls}`, d.text));
          changes.appendChild(row);
        }
        for (const s of comparison.subjects) {
          const row = el('div', 'change-row');
          row.appendChild(el('span', 'change-name', nameOf(state.course, s.subject)));
          row.appendChild(el('span', 'change-now', pct(s.current)));
          if (s.kind === 'new' || s.diffPercent === null) {
            row.appendChild(el('span', 'change-diff new', 'NEW'));
          } else {
            const d = diffLabel(s.diffPercent);
            row.appendChild(el('span', `change-diff ${d.cls}`, d.text));
          }
          changes.appendChild(row);
        }
      }

      memo.textContent = '';
      const misses = state.records.filter((x) => !x.isCorrect && !isFunGenre(x.subject));
      const fun = state.records.filter((x) => isFunGenre(x.subject));
      if (state.records.every((x) => x.isCorrect)) {
        memo.appendChild(el('p', 'perfect', 'パーフェクト論破！'));
      }
      review = createMiniReview(misses.length);
      missRows = misses.map((m, i) => {
        const row = el('p', 'memo-row miss-row');
        row.addEventListener('click', () => {
          review = toggleFlip(review, i);
          renderReview();
        });
        const btn = el('button', 'gemini-btn', '✨ AIで詳しく') as HTMLButtonElement;
        btn.type = 'button';
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          openGemini(m);
        });
        memo.appendChild(row);
        return { row, btn, prompt: m.prompt, correct: m.correct };
      });
      memoToggle.classList.toggle('hidden', !showToggle(review));
      renderReview();
      if (fun.length > 0) {
        memo.appendChild(el('p', 'memo-sub', '今回出たお遊びネタ'));
        for (const f of fun) {
          const row = el('div', 'memo-row fun-row');
          row.appendChild(el('span', 'memo-text', `${f.isCorrect ? '⭕' : '❌'} ${f.prompt} → ${f.correct}`));
          const btn = el('button', 'gemini-btn', '✨ AIで詳しく') as HTMLButtonElement;
          btn.type = 'button';
          btn.addEventListener('click', () => openGemini(f));
          row.appendChild(btn);
          memo.appendChild(row);
        }
      }

      nextBtn.classList.toggle('hidden', !canNext);
      scroll.scrollTop = 0;
      root.classList.remove('hidden');
      nextBtn.blur();
      retryBtn.blur();
    },
    hide: () => root.classList.add('hidden'),
    isVisible: () => !root.classList.contains('hidden'),
    primary: () => (canNext ? onNext() : onRetry()),
  };
}
