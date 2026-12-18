// 今日のミッション：タイトルに被せる派手なオーバーレイ（毎日の初回だけ）。ロジックは core/dailyMissions.ts。
import { dailyPlanFor } from '../core/dailyMissions';
import { getItemDef } from '../data/items';
import { TIER_LABELS } from '../data/dailyMissions';
import type { DailyMissionState } from '../core/types';

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};

/** 'YYYY-MM-DD' → '12/17' */
export function shortDate(date: string): string {
  const [, m, d] = date.split('-');
  return `${Number(m)}/${Number(d)}`;
}

/** 3 枠のミッションカード＋全クリ枠を組み立てる（オーバーレイ・きろくタブ共通） */
export function buildMissionList(date: string, state: DailyMissionState): HTMLElement {
  const plan = dailyPlanFor(date);
  const list = el('div', 'dm-list');
  plan.missions.forEach((m, i) => {
    const done = state.completed[i];
    const goal = m.def.goal;
    const prog = Math.min(goal, state.progress[i] ?? 0);
    const reward = getItemDef(m.reward);
    const card = el('div', 'dm-card' + (done ? ' done' : ''));
    card.appendChild(el('div', 'dm-tier t' + (i + 1), TIER_LABELS[i]));
    const main = el('div', 'dm-main');
    main.append(el('span', 'dm-ico', m.def.icon), el('span', 'dm-text', m.def.text));
    card.appendChild(main);
    const bar = el('div', 'dm-bar');
    const fill = el('i');
    fill.style.width = `${Math.round((prog / goal) * 100)}%`;
    bar.appendChild(fill);
    bar.appendChild(el('b', '', done ? '✅ たっせい！' : `${prog} / ${goal}`));
    card.appendChild(bar);
    card.appendChild(el('div', 'dm-reward', `🎁 ${reward?.icon ?? ''} ${reward?.name ?? m.reward}`));
    list.appendChild(card);
  });
  const ac = getItemDef(plan.allClearReward);
  const all = el('div', 'dm-all' + (state.allClearClaimed ? ' done' : ''));
  all.append(
    el('div', 'dm-all-main', state.allClearClaimed ? '🌟 ぜんぶ たっせい！ ゲットずみ！' : '🌟 ぜんぶ達成で レアアイテム +1！'),
    el('small', '', `${ac?.icon ?? ''} ${ac?.name ?? plan.allClearReward}`),
  );
  list.appendChild(all);
  return list;
}

export interface DailyModal {
  /** 表示する（閉じたら onClose） */
  show(date: string, state: DailyMissionState, onClose: () => void): void;
  isOpen(): boolean;
}

export function createDailyModal(): DailyModal {
  const host = document.getElementById('stage') ?? document.body;
  const root = el('div', 'dm-overlay hidden');
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  host.appendChild(root);
  let onClose: (() => void) | null = null;

  const close = (): void => {
    if (root.classList.contains('hidden')) return;
    root.classList.add('hidden');
    root.textContent = '';
    window.removeEventListener('keydown', onKey, true);
    const cb = onClose;
    onClose = null;
    cb?.();
  };
  function onKey(e: KeyboardEvent): void {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    e.stopPropagation(); // 背面のタイトル（出陣）へ伝えない
    if (!e.repeat) close();
  }
  root.addEventListener('pointerdown', (e) => e.stopPropagation());

  return {
    show(date, state, cb) {
      onClose = cb;
      root.textContent = '';
      const card = el('div', 'dm-card-main');
      // 降る装飾は専用の切り抜きレイヤーに入れる（スクロール領域を伸縮させてカードの大きさがゆれるのを防ぐ）
      const sparks = el('div', 'dm-sparks');
      for (let i = 0; i < 14; i++) {
        const s = el('i', 'dm-spark', i % 3 === 0 ? '✨' : i % 3 === 1 ? '⭐' : '🎊');
        s.style.left = `${(i * 7.3 + 4) % 96}%`;
        s.style.animationDelay = `${((i * 0.37) % 2.6).toFixed(2)}s`;
        s.style.animationDuration = `${(2.4 + (i % 4) * 0.5).toFixed(1)}s`;
        sparks.appendChild(s);
      }
      card.appendChild(sparks);
      const head = el('div', 'dm-head');
      head.append(el('div', 'dm-title', '🗓 きょうの ミッション！'), el('div', 'dm-date', shortDate(date)));
      card.append(head, buildMissionList(date, state));
      const ok = el('button', 'btn btn-primary dm-ok', 'OK！ さあ挑戦！');
      ok.type = 'button';
      ok.addEventListener('click', close);
      card.appendChild(ok);
      root.appendChild(card);
      root.classList.remove('hidden');
      window.addEventListener('keydown', onKey, true);
      ok.focus({ preventScroll: true });
    },
    isOpen: () => !root.classList.contains('hidden'),
  };
}
