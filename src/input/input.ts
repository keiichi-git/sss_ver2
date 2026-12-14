// 入力の抽象化。ポインタドラッグとキーボードを「目標横位置 axis(-1〜1)」に変換する。
// window へのリスナーはこのファイルだけに置く。

export interface InputSource {
  /** 目標横位置 -1(左)〜1(右) */
  readonly axis: number;
  /** キーボード（←/→・A/D）の「左／右を押した」瞬間イベントを購読する（ボス戦の 2 択用）。戻り値は購読解除 */
  onSide(cb: (side: 'left' | 'right') => void): () => void;
  /** 画面のタップ／クリック、Space・Enter キーの「押した」瞬間イベント（開幕カットインのスキップ用）。戻り値は購読解除 */
  onTap(cb: () => void): () => void;
  dispose(): void;
}

const LEFT_KEYS = ['ArrowLeft', 'a', 'A'];
const RIGHT_KEYS = ['ArrowRight', 'd', 'D'];
const KEY_SPEED = 2.2; // 1 秒あたりの axis 移動量

const clamp1 = (v: number): number => Math.max(-1, Math.min(1, v));

export function createInput(target: HTMLElement): InputSource {
  target.style.touchAction = 'none';
  target.style.userSelect = 'none';
  (target.style as CSSStyleDeclaration & { webkitUserSelect?: string }).webkitUserSelect = 'none';

  let value = 0;
  let dragging = false;
  let left = false;
  let right = false;
  let last = performance.now();
  const sideListeners = new Set<(side: 'left' | 'right') => void>();
  const tapListeners = new Set<() => void>();

  const setFromPointer = (clientX: number): void => {
    const r = target.getBoundingClientRect();
    if (r.width <= 0) return;
    value = clamp1(((clientX - r.left) / r.width) * 2 - 1);
  };

  const onDown = (e: PointerEvent): void => {
    for (const cb of tapListeners) cb();
    dragging = true;
    try {
      target.setPointerCapture(e.pointerId);
    } catch {
      /* 無視 */
    }
    setFromPointer(e.clientX);
  };
  const onMove = (e: PointerEvent): void => {
    if (dragging) setFromPointer(e.clientX);
  };
  const onUp = (): void => {
    dragging = false;
  };
  const onKeyDown = (e: KeyboardEvent): void => {
    if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) for (const cb of tapListeners) cb();
    if (LEFT_KEYS.includes(e.key)) {
      left = true;
      e.preventDefault();
      if (!e.repeat) for (const cb of sideListeners) cb('left');
    } else if (RIGHT_KEYS.includes(e.key)) {
      right = true;
      e.preventDefault();
      if (!e.repeat) for (const cb of sideListeners) cb('right');
    }
  };
  const onKeyUp = (e: KeyboardEvent): void => {
    if (LEFT_KEYS.includes(e.key)) left = false;
    else if (RIGHT_KEYS.includes(e.key)) right = false;
  };
  const onBlur = (): void => {
    left = right = dragging = false;
  };

  target.addEventListener('pointerdown', onDown);
  target.addEventListener('pointermove', onMove);
  target.addEventListener('pointerup', onUp);
  target.addEventListener('pointercancel', onUp);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);

  return {
    get axis(): number {
      const now = performance.now();
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      if (left !== right) value = clamp1(value + (right ? 1 : -1) * KEY_SPEED * dt);
      return value;
    },
    onSide(cb): () => void {
      sideListeners.add(cb);
      return () => {
        sideListeners.delete(cb);
      };
    },
    onTap(cb): () => void {
      tapListeners.add(cb);
      return () => {
        tapListeners.delete(cb);
      };
    },
    dispose(): void {
      sideListeners.clear();
      tapListeners.clear();
      target.removeEventListener('pointerdown', onDown);
      target.removeEventListener('pointermove', onMove);
      target.removeEventListener('pointerup', onUp);
      target.removeEventListener('pointercancel', onUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    },
  };
}
