import type { HudInfo } from '../render/runnerScene';

export interface Hud {
  show(): void;
  hide(): void;
  update(info: HudInfo): void;
}

export function createHud(): Hud {
  const root = document.getElementById('hud') as HTMLElement;
  const fill = document.getElementById('progress-fill') as HTMLElement;
  const text = document.getElementById('progress-text') as HTMLElement;
  const combo = document.getElementById('combo') as HTMLElement;
  const card = document.getElementById('question-card') as HTMLElement;
  const subject = document.getElementById('q-subject') as HTMLElement;
  const hard = document.getElementById('q-hard') as HTMLElement;
  const prompt = document.getElementById('q-prompt') as HTMLElement;

  let lastKey = '';
  let lastCombo = 0;

  return {
    show: () => {
      lastKey = '';
      lastCombo = 0;
      root.classList.remove('hidden');
    },
    hide: () => root.classList.add('hidden'),
    update(info) {
      const total = Math.max(1, info.total);
      const passed = Math.min(info.gateIndex, total);
      text.textContent = `${Math.min(passed + 1, total)} / ${total}`;
      fill.style.width = `${(passed / total) * 100}%`;

      if (info.combo >= 2) {
        combo.classList.remove('hidden');
        if (info.combo !== lastCombo) {
          combo.textContent = `${info.combo} コンボ！`;
          combo.classList.remove('pop');
          void combo.offsetWidth;
          combo.classList.add('pop');
        }
      } else {
        combo.classList.add('hidden');
      }
      lastCombo = info.combo;

      const q = info.question;
      if (!q) {
        card.classList.add('hidden');
        lastKey = '';
        return;
      }
      const key = `${q.subject}|${q.difficulty}|${q.prompt}`;
      if (key !== lastKey) {
        lastKey = key;
        subject.textContent = q.subject;
        prompt.textContent = q.prompt;
        const isHard = q.difficulty === 'hard';
        hard.classList.toggle('hidden', !isHard);
        card.classList.toggle('hard', isHard);
      }
      card.classList.remove('hidden');
    },
  };
}
