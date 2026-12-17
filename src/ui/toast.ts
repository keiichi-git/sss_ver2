/** 画面下に短いメッセージを一瞬出す */
export function toast(text: string): void {
  const t = Object.assign(document.createElement('div'), { className: 'toast', textContent: text });
  document.body.appendChild(t);
  window.setTimeout(() => t.remove(), 2600);
}
