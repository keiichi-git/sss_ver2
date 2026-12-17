// 右下の加速ボタン（文言・アイコンは WorldDef.ui）。道中ランナー中だけ表示し、押している間だけダッシュ ON。
// 押下状態は onHold で外へ伝えるだけ（入力の抽象化は input.ts 側）。

import type { WorldUiTheme } from '../core/types';

export interface DashButton {
  /** 時代が変わったときに文言・アイコンを差し替える */
  setUi(ui: WorldUiTheme): void;
  setVisible(visible: boolean): void;
  dispose(): void;
}

export function createDashButton(stage: HTMLElement, ui: WorldUiTheme, onHold: (held: boolean) => void): DashButton {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.id = 'dash-btn';
  btn.className = 'dash-btn hidden';
  btn.setAttribute('aria-label', ui.dashLabel);
  btn.innerHTML = '<span class="dash-ico"><img alt="" draggable="false"></span><span class="dash-cap"></span>';
  (btn.querySelector('.dash-ico img') as HTMLImageElement).src = `./assets/${ui.assetDir}/${ui.dashIconSrc}`;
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
    setUi(next: WorldUiTheme): void {
      btn.setAttribute('aria-label', next.dashLabel);
      (btn.querySelector('.dash-ico img') as HTMLImageElement).src = `./assets/${next.assetDir}/${next.dashIconSrc}`;
      (btn.querySelector('.dash-cap') as HTMLElement).textContent = next.dashLabel;
    },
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
