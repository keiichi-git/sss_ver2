// 右下の加速ボタン（文言・アイコンは WorldDef.ui）。道中ランナー中だけ表示し、押している間だけダッシュ ON。
// 押下状態は onHold で外へ伝えるだけ（入力の抽象化は input.ts 側）。

import type { WorldUiTheme } from '../core/types';

const ICONS: Record<WorldUiTheme['dashIcon'], string> = {
  // 進軍ラッパ（ホルン）：白抜きシルエット
  bugle:
    '<svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><path fill="#fff" d="M3 12h6l11-6.5v21L9 20H3a1.5 1.5 0 0 1-1.5-1.5v-5A1.5 1.5 0 0 1 3 12zm19.5-2.5a9 9 0 0 1 0 13l-2-1.8a6.4 6.4 0 0 0 0-9.4zm4-3.6a14 14 0 0 1 0 20.2l-2-1.8a11.300 11.300 0 0 0 0-16.6zM10 21l2.2 6.5a1.500 1.500 0 0 1-1.400 2H9a1.500 1.500 0 0 1-1.400-1L5.500 21z"/></svg>',
  bolt: '<svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><path fill="#fff" d="M19 2 6 18h8l-2 12 13-17h-8z"/></svg>',
  rocket:
    '<svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><path fill="#fff" d="M16 2c5 4 7 9 6 16l3 4v4l-5-2h-8l-5 2v-4l3-4c-1-7 1-12 6-16z"/></svg>',
};

export interface DashButton {
  setVisible(visible: boolean): void;
  dispose(): void;
}

export function createDashButton(stage: HTMLElement, ui: WorldUiTheme, onHold: (held: boolean) => void): DashButton {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.id = 'dash-btn';
  btn.className = 'dash-btn hidden';
  btn.setAttribute('aria-label', ui.dashLabel);
  btn.innerHTML = `<span class="dash-ico">${ICONS[ui.dashIcon]}</span><span class="dash-cap"></span>`;
  (btn.querySelector('.dash-cap') as HTMLElement).textContent = ui.dashLabel;
  stage.appendChild(btn);

  let held = false;
  const set = (h: boolean): void => {
    if (held === h) return;
    held = h;
    btn.classList.toggle('on', h);
    onHold(h);
  };
  const stop = (e: Event): void => e.stopPropagation();
  const down = (e: PointerEvent): void => {
    e.stopPropagation();
    e.preventDefault();
    try {
      btn.setPointerCapture(e.pointerId);
    } catch {
      /* 無視 */
    }
    set(true);
  };
  const up = (e: PointerEvent): void => {
    e.stopPropagation();
    set(false);
  };
  btn.addEventListener('pointerdown', down);
  btn.addEventListener('pointerup', up);
  btn.addEventListener('pointercancel', up);
  btn.addEventListener('lostpointercapture', () => set(false));
  btn.addEventListener('pointermove', stop);
  btn.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    setVisible(visible: boolean): void {
      btn.classList.toggle('hidden', !visible);
      if (!visible) set(false);
    },
    dispose(): void {
      set(false);
      btn.remove();
    },
  };
}
