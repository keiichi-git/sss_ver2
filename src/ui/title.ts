import { COURSES, COURSE_ORDER } from '../data/courses';
import { GENRE_LABELS, genreLabel as genreLabel2 } from '../data/genres';
import { joinGenre, splitGenre } from '../core/genreSel';
import { ALL_STAGES } from '../data/worlds';
import {
  SAVE_SLOT_COUNT,
  createSlot,
  deleteSlot,
  getActiveSlot,
  getPlayerName,
  isStageCleared,
  nextUnclearedStage,
  renameSlot,
  setActiveSlot,
  slotCrownCount,
} from '../core/save';
import { formatBossLine } from '../core/lines';
import { FUN_GENRES } from '../data/fun';
import { bossIconDataUrl } from '../render/bossIcon';
import { MIX_GENRE } from '../core/types';
import type { CourseId, SaveData, StageDef } from '../core/types';

export interface TitleScreen {
  /** タイトルを表示。preferStageId を渡すとそのステージを選択、省略時は次の未クリア */
  show(preferStageId?: string): void;
  hide(): void;
  isVisible(): boolean;
  start(): void;
}

export interface TitleOptions {
  getSave: () => SaveData;
  /** 5枠セーブの変更（枠切替・名前変更・削除）を本体へ通知（保存は本体側） */
  onSaveChange: (save: SaveData) => void;
  onStart: (course: CourseId, genre: string, stageId: string, focusMode: boolean, revengeMode: boolean) => void;
}

export function genreLabel(course: CourseId, genre: string): { label: string; hint?: string } {
  const ids = splitGenre(genre);
  if (ids.length > 1) return { label: ids.map((g) => genreLabel2(course, g)).join('・') };
  const def = GENRE_LABELS[course]?.[genre];
  if (def) return def;
  return { label: genre === MIX_GENRE ? 'ぜんぶ' : genre };
}

function idOf(x: unknown): string {
  return typeof x === 'string' ? x : (x as { id: string }).id;
}

export function createTitleScreen(opts: TitleOptions): TitleScreen {
  const root = document.getElementById('title-screen') as HTMLElement;
  const map = document.getElementById('stage-map') as HTMLElement;
  const foeFace = document.getElementById('foe-face') as HTMLImageElement;
  const foeStage = document.getElementById('foe-stage') as HTMLElement;
  const foeName = document.getElementById('foe-name') as HTMLElement;
  const foeTaunt = document.getElementById('foe-taunt') as HTMLElement;
  const startBtn = document.getElementById('start-btn') as HTMLButtonElement;
  const settingsBtn = document.getElementById('settings-btn') as HTMLButtonElement;
  const settingsSummary = document.getElementById('settings-summary') as HTMLElement;
  const modal = document.getElementById('settings-modal') as HTMLElement;
  const courseBox = document.getElementById('course-buttons') as HTMLElement;
  const chipBox = document.getElementById('genre-chips') as HTMLElement;
  const funBox = document.getElementById('fun-chips') as HTMLElement;
  const focusBtn = document.getElementById('focus-toggle') as HTMLButtonElement;
  const revengeBtn = document.getElementById('revenge-toggle') as HTMLButtonElement;
  const playerBtn = document.getElementById('player-btn') as HTMLButtonElement;
  const playerNameEl = document.getElementById('player-name') as HTMLElement;
  const playersModal = document.getElementById('players-modal') as HTMLElement;
  const slotList = document.getElementById('slot-list') as HTMLElement;
  const slotEdit = document.getElementById('slot-edit') as HTMLElement;
  const slotNameInput = document.getElementById('slot-name') as HTMLInputElement;

  const validGenres = (c: CourseId): string[] => [MIX_GENRE, ...COURSES[c].subjects.map((s) => s.id), ...FUN_GENRES];
  let course: CourseId = COURSE_ORDER[0];
  /** 弱点（コース教科）とお遊び分野。それぞれ複数選択でき、互いに排他ではない */
  let weakSel: string[] = [];
  let funSel: string[] = [];
  let focusMode = false;
  let revengeMode = true;
  let stageId = '';

  /** アクティブ枠の前回選択を読み込む */
  function loadSelection(): void {
    const init = getActiveSlot(opts.getSave()).lastSelection;
    course = init && COURSES[init.course] ? init.course : COURSE_ORDER[0];
    const ids = splitGenre(init?.genre ?? MIX_GENRE).filter((g) => validGenres(course).includes(g));
    weakSel = ids.filter((g) => !FUN_GENRES.includes(g));
    funSel = ids.filter((g) => FUN_GENRES.includes(g));
    focusMode = init?.focusMode === true;
    revengeMode = init?.revengeMode !== false;
    stageId = idOf(nextUnclearedStage(opts.getSave(), course));
  }
  loadSelection();
  const currentGenre = (): string => joinGenre([...weakSel, ...funSel]);
  const playerName = (): string => getPlayerName(opts.getSave());

  function currentStage(): StageDef {
    return ALL_STAGES.find((s) => s.id === stageId) ?? ALL_STAGES[0];
  }

  function pickTaunt(): void {
    const t = currentStage().boss.taunts;
    foeTaunt.textContent = `「${formatBossLine(t[Math.floor(Math.random() * t.length)] ?? '', playerName())}」`;
  }

  function renderFoe(): void {
    const st = currentStage();
    foeFace.src = bossIconDataUrl(st.boss.visualKind, 72);
    foeStage.textContent = `ステージ ${st.index}　${st.name}`;
    foeName.textContent = `${st.boss.name}`;
    pickTaunt();
  }

  function renderMap(): void {
    const save = opts.getSave();
    const next = idOf(nextUnclearedStage(save, course));
    map.textContent = '';
    for (const st of ALL_STAGES) {
      const b = document.createElement('button');
      b.type = 'button';
      const cleared = isStageCleared(save, course, st.id);
      b.className = 'stage-node' + (st.id === stageId ? ' selected' : '') + (st.id === next && !cleared ? ' next' : '');
      b.setAttribute('aria-label', `ステージ${st.index} ${st.boss.name}${cleared ? ' クリア済み' : ''}`);
      b.setAttribute('aria-pressed', String(st.id === stageId));
      const img = document.createElement('img');
      img.alt = '';
      img.src = bossIconDataUrl(st.boss.visualKind, 64);
      b.appendChild(img);
      b.appendChild(Object.assign(document.createElement('span'), { className: 'num', textContent: String(st.index) }));
      if (cleared) b.appendChild(Object.assign(document.createElement('span'), { className: 'crown', textContent: '👑' }));
      b.addEventListener('click', () => {
        if (stageId === st.id) return;
        stageId = st.id;
        renderMap();
        renderFoe();
      });
      map.appendChild(b);
    }
  }

  function renderSummary(): void {
    const g = genreLabel(course, currentGenre()).label;
    settingsSummary.textContent = focusMode ? `${COURSES[course].label}・集中:${g}` : `${COURSES[course].label}・弱点:${g}`;
    playerNameEl.textContent = playerName();
  }

  function renderCourses(): void {
    courseBox.textContent = '';
    for (const id of COURSE_ORDER) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'course-btn' + (id === course ? ' selected' : '');
      b.setAttribute('aria-pressed', String(id === course));
      b.appendChild(document.createTextNode(COURSES[id].label));
      const hint = document.createElement('small');
      hint.textContent = COURSES[id].hint;
      b.appendChild(hint);
      b.addEventListener('click', () => {
        if (course !== id) {
          course = id;
          weakSel = [];
          funSel = [];
          stageId = idOf(nextUnclearedStage(opts.getSave(), course));
          renderMap();
          renderFoe();
        }
        renderCourses();
        renderChips();
        renderSummary();
      });
      courseBox.appendChild(b);
    }
  }

  function renderFocus(): void {
    focusBtn.classList.toggle('on', focusMode);
    focusBtn.setAttribute('aria-checked', String(focusMode));
  }

  function renderRevenge(): void {
    revengeBtn.classList.toggle('on', revengeMode);
    revengeBtn.setAttribute('aria-checked', String(revengeMode));
  }

  const toggle = (list: string[], g: string): string[] =>
    list.includes(g) ? list.filter((x) => x !== g) : validGenres(course).filter((x) => x === g || list.includes(x));

  function renderChips(): void {
    chipBox.textContent = '';
    funBox.textContent = '';
    renderFocus();
    renderRevenge();
    for (const g of validGenres(course)) {
      const def = genreLabel(course, g);
      const b = document.createElement('button');
      b.type = 'button';
      const fun = FUN_GENRES.includes(g);
      // ぜんぶ弱点は「教科の弱点を 1 つも選んでいない」状態。お遊びは独立
      const on = g === MIX_GENRE ? weakSel.length === 0 : (fun ? funSel : weakSel).includes(g);
      b.className = 'chip' + (on ? ' selected' : '');
      b.setAttribute('aria-pressed', String(on));
      b.appendChild(document.createTextNode(g === MIX_GENRE ? 'ぜんぶ弱点' : def.label));
      if (def.hint) {
        const s = document.createElement('small');
        s.textContent = def.hint;
        b.appendChild(s);
      }
      b.addEventListener('click', () => {
        if (g === MIX_GENRE) weakSel = [];
        else if (fun) funSel = toggle(funSel, g);
        else weakSel = toggle(weakSel, g);
        renderChips();
        renderSummary();
      });
      (FUN_GENRES.includes(g) ? funBox : chipBox).appendChild(b);
    }
  }

  function renderAll(): void {
    renderMap();
    renderFoe();
    renderCourses();
    renderChips();
    renderSummary();
  }

  revengeBtn.addEventListener('click', () => {
    revengeMode = !revengeMode;
    renderRevenge();
  });

  focusBtn.addEventListener('click', () => {
    focusMode = !focusMode;
    renderFocus();
    renderSummary();
  });

  // ---- プレイヤー（5枠セーブ） ----
  const applySave = (s: SaveData, reload: boolean): void => {
    opts.onSaveChange(s);
    if (reload) {
      loadSelection();
      renderAll();
    } else {
      renderSummary();
      renderFoe();
    }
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

  const closeModal = (): void => modal.classList.add('hidden');
  settingsBtn.addEventListener('click', () => modal.classList.remove('hidden'));
  (document.getElementById('settings-close') as HTMLButtonElement).addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });

  const start = (): void => {
    closeModal();
    opts.onStart(course, currentGenre(), stageId, focusMode, revengeMode);
  };
  startBtn.addEventListener('click', start);

  renderAll();

  return {
    show(preferStageId) {
      const save = opts.getSave();
      stageId = preferStageId && ALL_STAGES.some((s) => s.id === preferStageId) ? preferStageId : idOf(nextUnclearedStage(save, course));
      renderAll();
      root.classList.remove('hidden');
    },
    hide: () => root.classList.add('hidden'),
    isVisible: () => !root.classList.contains('hidden'),
    start,
  };
}
