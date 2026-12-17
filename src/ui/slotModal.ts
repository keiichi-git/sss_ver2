// 「プレイヤー（5枠セーブ）」モーダル。枠の切替・新規作成・名前変更・削除を担当する。
import {
  SAVE_SLOT_COUNT,
  createSlot,
  deleteSlot,
  getPlayerName,
  renameSlot,
  setActiveSlot,
  slotCrownCount,
} from '../core/save';
import type { SaveData } from '../core/types';

export interface SlotModalOptions {
  getSave: () => SaveData;
  /** 5枠セーブの変更を本体へ通知（保存は本体側） */
  onSaveChange: (save: SaveData) => void;
  /** セーブ変更後に呼ぶ。reload=true なら枠が替わった／消えたので前回選択から読み直す */
  onApplied: (reload: boolean) => void;
}

export function createSlotModal(opts: SlotModalOptions): void {
  const playerBtn = document.getElementById('player-btn') as HTMLButtonElement;
  const playersModal = document.getElementById('players-modal') as HTMLElement;
  const slotList = document.getElementById('slot-list') as HTMLElement;
  const slotEdit = document.getElementById('slot-edit') as HTMLElement;
  const slotNameInput = document.getElementById('slot-name') as HTMLInputElement;

  const applySave = (s: SaveData, reload: boolean): void => {
    opts.onSaveChange(s);
    opts.onApplied(reload);
    renderSlots();
  };

  function renderSlots(): void {
    const save = opts.getSave();
    slotList.textContent = '';
    for (let i = 0; i < SAVE_SLOT_COUNT; i++) {
      const slot = save.slots[i];
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'slot-row' + (i === save.activeSlot ? ' active' : '') + (slot ? '' : ' empty');
      if (slot) {
        b.appendChild(Object.assign(document.createElement('span'), { className: 'slot-name-text', textContent: slot.name }));
        b.appendChild(Object.assign(document.createElement('span'), { className: 'slot-crowns', textContent: `👑 ${slotCrownCount(slot)}` }));
        b.addEventListener('click', () => {
          applySave(setActiveSlot(opts.getSave(), i), true);
        });
      } else {
        b.appendChild(Object.assign(document.createElement('span'), { className: 'slot-name-text', textContent: '＋ あたらしく作る' }));
        b.addEventListener('click', () => {
          applySave(createSlot(opts.getSave(), i), true);
        });
      }
      slotList.appendChild(b);
    }
    slotEdit.classList.remove('hidden');
    if (document.activeElement !== slotNameInput) slotNameInput.value = getPlayerName(opts.getSave());
  }

  playerBtn.addEventListener('click', () => {
    renderSlots();
    playersModal.classList.remove('hidden');
  });
  (document.getElementById('players-close') as HTMLButtonElement).addEventListener('click', () => {
    playersModal.classList.add('hidden');
  });
  playersModal.addEventListener('click', (e) => {
    if (e.target === playersModal) playersModal.classList.add('hidden');
  });
  const doRename = (): void => {
    const s = opts.getSave();
    applySave(renameSlot(s, s.activeSlot, slotNameInput.value), false);
    slotNameInput.value = getPlayerName(opts.getSave());
  };
  (document.getElementById('slot-rename') as HTMLButtonElement).addEventListener('click', doRename);
  slotNameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      doRename();
    }
  });
  (document.getElementById('slot-delete') as HTMLButtonElement).addEventListener('click', () => {
    const s = opts.getSave();
    const name = getPlayerName(s);
    if (!window.confirm(`「${name}」のデータをけします。よろしいですか？`)) return;
    slotNameInput.blur();
    applySave(deleteSlot(s, s.activeSlot), true);
    slotNameInput.value = getPlayerName(opts.getSave());
  });

  // モーダル内の操作はゲーム入力（ステージのドラッグ判定・ポインタ捕捉）へ渡さない（タッチスクロールを妨げないため）
  playersModal.addEventListener('pointerdown', (e) => e.stopPropagation());
}
