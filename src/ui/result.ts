import type { ComparisonResult, GameState, PlayResult } from '../core/types';

export interface ResultData {
  state: GameState;
  result: PlayResult;
  comparison: ComparisonResult;
}

export interface ResultScreen {
  show(data: ResultData): void;
  hide(): void;
  isVisible(): boolean;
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

export function createResultScreen(onRetry: () => void, onBack: () => void): ResultScreen {
  const root = document.getElementById('result-screen') as HTMLElement;
  const scroll = root.querySelector('.result-scroll') as HTMLElement;
  const headline = document.getElementById('result-headline') as HTMLElement;
  const rank = document.getElementById('result-rank') as HTMLElement;
  const remaining = document.getElementById('stat-remaining') as HTMLElement;
  const accuracy = document.getElementById('stat-accuracy') as HTMLElement;
  const comboEl = document.getElementById('stat-combo') as HTMLElement;
  const changes = document.getElementById('result-changes') as HTMLElement;
  const memo = document.getElementById('result-memo') as HTMLElement;

  (document.getElementById('retry-btn') as HTMLButtonElement).addEventListener('click', onRetry);
  (document.getElementById('back-btn') as HTMLButtonElement).addEventListener('click', onBack);

  return {
    show({ state, result, comparison }) {
      const cleared = result.cleared;
      headline.textContent = cleared ? 'BOSS げきは！' : 'ざんねん…';
      headline.className = 'result-headline ' + (cleared ? 'win' : 'lose');
      const r = state.rank ?? result.rank;
      rank.textContent = r;
      rank.className = `rank-badge rank-${r}`;
      remaining.textContent = `${result.remaining}人`;
      accuracy.textContent = pct(result.accuracy);
      comboEl.textContent = String(result.maxCombo);

      changes.textContent = '';
      if (!comparison.hasPrevious) {
        changes.appendChild(el('p', 'note', '初回記録を保存！次から前回との変化が見えるよ'));
      } else {
        if (comparison.accuracyDiffPercent !== null) {
          const d = diffLabel(comparison.accuracyDiffPercent);
          const row = el('div', 'change-row total');
          row.appendChild(el('span', 'change-name', '全体の正答率'));
          row.appendChild(el('span', `change-diff ${d.cls}`, d.text));
          changes.appendChild(row);
        }
        for (const s of comparison.subjects) {
          const row = el('div', 'change-row');
          row.appendChild(el('span', 'change-name', s.subject));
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
      const misses = state.records.filter((x) => !x.isCorrect);
      if (misses.length === 0) {
        memo.appendChild(el('p', 'perfect', 'パーフェクト！'));
      } else {
        for (const m of misses) {
          memo.appendChild(el('p', 'memo-row', `[${m.subject}] ${m.prompt} → ${m.correct}`));
        }
      }

      scroll.scrollTop = 0;
      root.classList.remove('hidden');
      (document.getElementById('retry-btn') as HTMLButtonElement).blur();
    },
    hide: () => root.classList.add('hidden'),
    isVisible: () => !root.classList.contains('hidden'),
  };
}
