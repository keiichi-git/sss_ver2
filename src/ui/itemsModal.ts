// 「🎒 もちもの」モーダル：全 10 種のストック一覧・持ち込み選択・デバフのきよめ。
import { getActiveSlot } from '../core/save';
import { equipItem, isItemId, purifyDebuff } from '../core/items';
import { isDebuffKind } from '../core/debuffs';
import { DEBUFF_INFO } from '../data/debuffs';
import { ITEMS, getItemDef } from '../data/items';
import type { SaveData } from '../core/types';

export interface ItemsModalOptions {
  getSave: () => SaveData;
  onSaveChange: (save: SaveData) => void;
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};

/** タイトルの持ち込みチップ用の表記 例: `🎒 🔍 虫眼鏡 (×2)` */
export function equippedItemLabel(save: SaveData): string {
  const s = getActiveSlot(save);
  const def = s.equippedItem ? getItemDef(s.equippedItem) : undefined;
  return def ? `🎒 ${def.icon} ${def.name} (×${s.items[def.id] ?? 0})` : '🎒 もちもの：なし';
}

export function createItemsModal(opts: ItemsModalOptions & { onChange: () => void }): { open(): void; close(): void } {
  const modal = document.getElementById('items-modal') as HTMLElement;
  const body = document.getElementById('items-body') as HTMLElement;

  const change = (s: SaveData): void => {
    opts.onSaveChange(s);
    opts.onChange();
    render();
  };

  function render(): void {
    const save = opts.getSave();
    const slot = getActiveSlot(save);
    body.textContent = '';
    if (slot.activeDebuff && isDebuffKind(slot.activeDebuff.kind)) {
      const info = DEBUFF_INFO[slot.activeDebuff.kind];
      const box = el('div', 'debuff-banner');
      box.append(el('div', '', `${info.icon} いま「${info.label}」が ついています！`), el('div', '', info.desc));
      if ((slot.items.purify ?? 0) > 0) {
        const b = el('button', 'btn btn-primary', `🧪 きよめの水で はらう（×${slot.items.purify}）`);
        b.type = 'button';
        b.addEventListener('click', () => change(purifyDebuff(opts.getSave())));
        box.appendChild(b);
      } else box.appendChild(el('div', '', '（1かい あそぶか、革命フィーバーで うちくだこう！）'));
      body.appendChild(box);
    }
    const none = el('button', 'btn btn-secondary', 'もちこまない');
    none.type = 'button';
    none.addEventListener('click', () => change(equipItem(opts.getSave(), null)));
    body.appendChild(none);
    const grid = el('div', 'item-grid');
    for (const d of ITEMS) {
      const n = slot.items[d.id] ?? 0;
      const equipped = slot.equippedItem === d.id && n > 0;
      const card = el('button', 'item-card' + (n === 0 ? ' empty' : '') + (equipped ? ' equipped' : ''));
      card.type = 'button';
      const info = el('div', 'item-body');
      const name = el('div', 'item-name', d.name);
      name.append(el('span', 'item-count', `×${n}`), el('span', 'item-badge' + (d.mode === 'auto' ? ' auto' : ''), d.mode === 'auto' ? '✨ じどう' : '👆 プレイ中にタップ'));
      info.append(name, el('div', 'item-desc', d.desc));
      info.appendChild(el('div', 'item-state', n === 0 ? d.hint : equipped ? '✅ つぎのバトルに もちこむ' : 'タップで もちこむ'));
      card.append(el('div', 'item-ico', d.icon), info);
      if (n > 0 && isItemId(d.id)) card.addEventListener('click', () => change(equipItem(opts.getSave(), equipped ? null : d.id)));
      grid.appendChild(card);
    }
    body.appendChild(grid);
  }

  const close = (): void => {
    modal.classList.add('hidden');
    opts.onChange();
  };
  modal.addEventListener('pointerdown', (e) => e.stopPropagation());
  modal.addEventListener('click', (e) => {
    if (e.target === modal) close();
  });
  (document.getElementById('items-x') as HTMLButtonElement).addEventListener('click', close);
  return {
    open() {
      render();
      modal.classList.remove('hidden');
    },
    close,
  };
}
