import { COURSES, COURSE_ORDER } from '../data/courses';
import { availableExamMode, effectiveExamMode } from '../core/grades';
import { GENRE_LABELS, genreLabel as genreLabel2 } from '../data/genres';
import { joinGenre, splitGenre } from '../core/genreSel';
import { ALL_STAGES, DEFAULT_WORLD, WORLDS, worldOfStage } from '../data/worlds';
import { allClearedStageIds, hasNewRecords, isStageUnlocked, isWorldUnlocked, nextChallengeStage } from '../core/progression';
import { equippedSkinDef, equippedTitleLabel, newlyUnlockedRewardIds } from '../core/rewards';
import { assetUrl } from '../render/assets';
import { createItemsModal, equippedItemLabel } from './itemsModal';
import { isDebuffKind } from '../core/debuffs';
import { DEBUFF_INFO } from '../data/debuffs';
import { createRecordsModal } from './recordsModal';
import { createHowToModal } from './howToModal';
import {
  SAVE_SLOT_COUNT,
  createSlot,
  deleteSlot,
  getActiveSlot,
  getPlayerName,
  renameSlot,
  setActiveSlot,
  slotCrownCount,
} from '../core/save';
import { formatBossLine } from '../core/lines';
import { FUN_GENRES } from '../data/fun';
import { bossIconDataUrl } from '../render/bossIcon';
import { MIX_GENRE } from '../core/types';
import type { CourseId, ExamMode, ExamTier, SaveData, StageDef, WorldDef } from '../core/types';

export interface TitleScreen {
  /** タイトルを表示。preferStageId を渡すとそのステージを選択、省略時は次の未クリア */
  show(preferStageId?: string): void;
  hide(): void;
  isVisible(): boolean;
  start(): void;
  /** 読込中などでスタートを押せなくする（「じゅんびちゅう…」表示） */
  setBusy(busy: boolean): void;
  /** 読込失敗などの控えめなエラー表示（null で消す） */
  setError(message: string | null): void;
}

/** 受験・背伸びの設定（onStart / 保存用） */
export interface AdvancedSelection {
  examMode: ExamMode;
  examTier: ExamTier;
  stretchMode: boolean;
}

const TIER_LABELS: { id: ExamTier; label: string; hint: string }[] = [
  { id: 'std', label: '標準', hint: '〜50' },
  { id: 'mid', label: '中堅', hint: '55〜60' },
  { id: 'top', label: '難関', hint: '65〜' },
];
const EXAM_NAMES: Record<ExamMode, { short: string; label: string }> = {
  none: { short: '', label: '' },
  junior: { short: '中受', label: '🎓 中学受験' },
  high: { short: '高受', label: '🎓 高校受験' },
};

export interface TitleOptions {
  getSave: () => SaveData;
  /** 5枠セーブの変更（枠切替・名前変更・削除）を本体へ通知（保存は本体側） */
  onSaveChange: (save: SaveData) => void;
  /** タイトルで見ているワールドが変わった（背景・BGM・テーマの切替用） */
  onWorldChange: (world: WorldDef) => void;
  /** エンドレス連戦で出陣 */
  onStartEndless: (course: CourseId, genre: string, focusMode: boolean, revengeMode: boolean, adv: AdvancedSelection) => void;
  onStart: (course: CourseId, genre: string, stageId: string, focusMode: boolean, revengeMode: boolean, adv: AdvancedSelection) => void;
}

export function genreLabel(course: CourseId, genre: string): { label: string; hint?: string } {
  const ids = splitGenre(genre);
  if (ids.length > 1) return { label: ids.map((g) => genreLabel2(course, g)).join('・') };
  const def = GENRE_LABELS[genre];
  if (def) return def;
  return { label: genre === MIX_GENRE ? 'ぜんぶ' : genre };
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
  const examSection = document.getElementById('exam-section') as HTMLElement;
  const examBtn = document.getElementById('exam-toggle') as HTMLButtonElement;
  const examLabel = document.getElementById('exam-label') as HTMLElement;
  const tierBox = document.getElementById('exam-tiers') as HTMLElement;
  const stretchBtn = document.getElementById('stretch-toggle') as HTMLButtonElement;
  const errorEl = document.getElementById('title-error') as HTMLElement;
  const recordsNew = document.getElementById('records-new') as HTMLElement;
  const recordsModal = createRecordsModal({
    getSave: opts.getSave,
    onSaveChange: opts.onSaveChange,
    onChange: () => {
      renderSummary();
      renderMap();
    },
  });
  const howToModal = createHowToModal();
  const itemsModal = createItemsModal({
    getSave: opts.getSave,
    onSaveChange: opts.onSaveChange,
    onChange: () => renderSummary(),
  });
  (document.getElementById('items-btn') as HTMLButtonElement).addEventListener('click', () => itemsModal.open());
  (document.getElementById('records-btn') as HTMLButtonElement).addEventListener('click', () => recordsModal.open());
  (document.getElementById('howto-btn') as HTMLButtonElement).addEventListener('click', () => howToModal.open());
  const playerBtn = document.getElementById('player-btn') as HTMLButtonElement;
  const playerTitleEl = document.getElementById('player-title') as HTMLElement;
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
  let examOn = false;
  let examTier: ExamTier = 'std';
  let stretchMode = false;
  let busy = false;
  let stageId = '';
  let mode: 'stage' | 'endless' = 'stage';

  /** アクティブ枠の前回選択を読み込む */
  function loadSelection(): void {
    const init = getActiveSlot(opts.getSave()).lastSelection;
    course = init && COURSES[init.course] ? init.course : COURSE_ORDER[0];
    const ids = splitGenre(init?.genre ?? MIX_GENRE).filter((g) => validGenres(course).includes(g));
    weakSel = ids.filter((g) => !FUN_GENRES.includes(g));
    funSel = ids.filter((g) => FUN_GENRES.includes(g));
    focusMode = init?.focusMode === true;
    revengeMode = init?.revengeMode !== false;
    examOn = effectiveExamMode(course, init?.examMode) !== 'none';
    examTier = TIER_LABELS.some((t) => t.id === init?.examTier) ? (init?.examTier as ExamTier) : 'std';
    stretchMode = init?.stretchMode === true;
    stageId = nextStageId();
  }
  let world: WorldDef = DEFAULT_WORLD;
  const worldOpen = (w: WorldDef = world): boolean => isWorldUnlocked(getActiveSlot(opts.getSave()), w, ALL_STAGES);
  const nextStageId = (): string => (worldOpen() ? nextChallengeStage(getActiveSlot(opts.getSave()), world).id : world.stages[0].id);
  /** 遊べる中で次に挑む時代（最後に解放された、未クリアのステージがある時代）を選ぶ */
  const bestWorld = (): WorldDef => {
    const slot = getActiveSlot(opts.getSave());
    const cleared = allClearedStageIds(slot, ALL_STAGES);
    const open = WORLDS.filter((w) => isWorldUnlocked(slot, w, ALL_STAGES));
    return open.find((w) => w.stages.some((st) => !cleared.has(st.id))) ?? open[open.length - 1] ?? DEFAULT_WORLD;
  };
  loadSelection();
  const currentGenre = (): string => joinGenre([...weakSel, ...funSel]);
  const playerName = (): string => getPlayerName(opts.getSave());

  function currentStage(): StageDef {
    return world.stages.find((s) => s.id === stageId) ?? world.stages[0];
  }

  function pickTaunt(): void {
    const t = currentStage().boss.taunts;
    foeTaunt.textContent = `「${formatBossLine(t[Math.floor(Math.random() * t.length)] ?? '', playerName())}」`;
  }

  function renderFoe(): void {
    const st = currentStage();
    const open = worldOpen();
    foeFace.src = bossIconDataUrl(st.boss.visualKind, 72);
    foeFace.style.filter = open ? '' : 'brightness(0) opacity(.5)';
    foeStage.textContent = open ? `ステージ ${st.index}　${st.name}` : `🔒 ${world.unlock?.hint ?? ''}`;
    foeName.textContent = open ? `${st.boss.name}` : '？？？';
    if (open) pickTaunt();
    else foeTaunt.textContent = '';
  }

  function renderWorldBar(): void {
    const label = document.getElementById('world-name') as HTMLElement;
    label.textContent = `${worldOpen() ? '' : '🔒 '}${world.name}：${world.subtitle}`;
    const idx = WORLDS.indexOf(world);
    (document.getElementById('world-prev') as HTMLButtonElement).disabled = idx <= 0;
    (document.getElementById('world-next') as HTMLButtonElement).disabled = idx >= WORLDS.length - 1;
  }
  const moveWorld = (d: number): void => {
    const nw = WORLDS[WORLDS.indexOf(world) + d];
    if (!nw) return;
    world = nw;
    stageId = nextStageId();
    opts.onWorldChange(world);
    renderAll();
  };
  (document.getElementById('world-prev') as HTMLElement).addEventListener('click', () => moveWorld(-1));
  (document.getElementById('world-next') as HTMLElement).addEventListener('click', () => moveWorld(1));

  function renderMode(): void {
    const endless = mode === 'endless';
    for (const [id, on] of [['mode-stage', !endless], ['mode-endless', endless]] as const) {
      const b = document.getElementById(id) as HTMLElement;
      b.classList.toggle('selected', on);
      b.setAttribute('aria-selected', String(on));
    }
    map.classList.toggle('hidden', endless);
    (document.getElementById('world-bar') as HTMLElement).classList.toggle('hidden', endless);
    (document.getElementById('foe-card') as HTMLElement).classList.toggle('hidden', endless);
    (document.getElementById('endless-card') as HTMLElement).classList.toggle('hidden', !endless);
    const best = getActiveSlot(opts.getSave()).stats.endlessBestStreak;
    (document.getElementById('endless-best') as HTMLElement).textContent = best > 0 ? `じこベスト ${best}連覇` : 'まだ きろくなし';
    (document.getElementById('endless-goal') as HTMLElement).textContent = `「つぎの もくひょう：${best + 1}連覇！」`;
  }
  (document.getElementById('mode-stage') as HTMLElement).addEventListener('click', () => {
    mode = 'stage';
    renderMode();
  });
  (document.getElementById('mode-endless') as HTMLElement).addEventListener('click', () => {
    mode = 'endless';
    renderMode();
  });

  function renderMap(): void {
    const slot = getActiveSlot(opts.getSave());
    const cleared = allClearedStageIds(slot, ALL_STAGES);
    const next = nextStageId();
    const wOpen = worldOpen();
    startBtn.disabled = busy || (!wOpen && mode === 'stage');
    map.textContent = '';
    for (const st of world.stages) {
      const b = document.createElement('button');
      b.type = 'button';
      const isCleared = cleared.has(st.id);
      const unlocked = wOpen && isStageUnlocked(slot, world, st.index);
      b.className =
        'stage-node' + (st.id === stageId ? ' selected' : '') + (st.id === next && !isCleared ? ' next' : '') + (unlocked ? '' : ' locked');
      b.disabled = !unlocked;
      b.setAttribute('aria-label', unlocked ? `ステージ${st.index} ${st.boss.name}${isCleared ? ' クリア済み' : ''}` : `ステージ${st.index} ロック中`);
      b.setAttribute('aria-pressed', String(st.id === stageId));
      const img = document.createElement('img');
      img.alt = '';
      img.src = bossIconDataUrl(st.boss.visualKind, 64);
      b.appendChild(img);
      b.appendChild(Object.assign(document.createElement('span'), { className: 'num', textContent: String(st.index) }));
      if (!unlocked) b.appendChild(Object.assign(document.createElement('span'), { className: 'lock', textContent: '🔒' }));
      else if (isCleared) {
        const sRank = slot.bossDex[st.boss.id]?.bestRank === 'S';
        b.appendChild(Object.assign(document.createElement('span'), { className: 'crown' + (sRank ? ' crown-s' : ''), textContent: sRank ? '👑S' : '👑' }));
      }
      b.addEventListener('click', () => {
        if (stageId === st.id || !unlocked) return;
        stageId = st.id;
        renderMap();
        renderFoe();
      });
      map.appendChild(b);
    }
  }

  function renderSummary(): void {
    const g = genreLabel(course, currentGenre()).label;
    const exam = examOn ? availableExamMode(course) : 'none';
    const tier = TIER_LABELS.find((t) => t.id === examTier)?.label ?? '';
    const gradeLabel = exam === 'none' ? COURSES[course].label : `${COURSES[course].label}(${EXAM_NAMES[exam].short}・${tier})`;
    const parts = [gradeLabel];
    // 弱点が「ぜんぶ」で集中でもない場合も `弱点:ぜんぶ` を出す（仕様の例どおり）。背伸びは末尾に付ける
    parts.push(focusMode ? `集中:${g}` : `弱点:${g}`);
    if (stretchMode) parts.push('背伸び');
    settingsSummary.textContent = parts.join('・');
    playerNameEl.textContent = playerName();
    const slot = getActiveSlot(opts.getSave());
    recordsNew.classList.toggle('hidden', !(hasNewRecords(slot) || newlyUnlockedRewardIds(slot).length > 0));
    (document.getElementById('items-label') as HTMLElement).textContent = equippedItemLabel(opts.getSave());
    const dbf = slot.activeDebuff;
    const dbfEl = document.getElementById('debuff-badge') as HTMLElement;
    const dInfo = dbf && isDebuffKind(dbf.kind) ? DEBUFF_INFO[dbf.kind] : null;
    dbfEl.textContent = dInfo ? `${dInfo.icon} ${dInfo.label}中` : '';
    dbfEl.classList.toggle('hidden', !dInfo);
    const label = equippedTitleLabel(slot);
    playerTitleEl.textContent = label ? `🏅 ${label}` : '';
    playerTitleEl.classList.toggle('hidden', !label);
    const sk = equippedSkinDef(slot);
    (document.getElementById('player-ico') as HTMLImageElement).src = assetUrl(sk.assetWorld, sk.file);
  }

  function renderCourses(): void {
    courseBox.textContent = '';
    for (const id of COURSE_ORDER) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'course-btn' + (id === course ? ' selected' : '');
      b.setAttribute('aria-pressed', String(id === course));
      b.textContent = COURSES[id].label;
      b.addEventListener('click', () => {
        if (course !== id) {
          course = id;
          // 弱点は新学年に存在する教科だけ維持。受験は新学年で使えなければ OFF
          const valid = validGenres(course);
          weakSel = weakSel.filter((g) => valid.includes(g));
          funSel = funSel.filter((g) => valid.includes(g));
          if (availableExamMode(course) === 'none') examOn = false;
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

  function renderExam(): void {
    const mode = availableExamMode(course);
    examSection.classList.toggle('hidden', mode === 'none');
    if (mode === 'none') return;
    examLabel.textContent = EXAM_NAMES[mode].label;
    examBtn.classList.toggle('on', examOn);
    examBtn.setAttribute('aria-checked', String(examOn));
    tierBox.classList.toggle('hidden', !examOn);
    tierBox.textContent = '';
    for (const t of TIER_LABELS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip' + (t.id === examTier ? ' selected' : '');
      b.setAttribute('aria-pressed', String(t.id === examTier));
      b.appendChild(document.createTextNode(t.label));
      b.appendChild(Object.assign(document.createElement('small'), { textContent: t.hint }));
      b.addEventListener('click', () => {
        examTier = t.id;
        renderExam();
        renderSummary();
      });
      tierBox.appendChild(b);
    }
  }

  function renderStretch(): void {
    stretchBtn.classList.toggle('on', stretchMode);
    stretchBtn.setAttribute('aria-checked', String(stretchMode));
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
    renderExam();
    renderStretch();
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
    renderWorldBar();
    renderMode();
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

  examBtn.addEventListener('click', () => {
    examOn = !examOn;
    renderExam();
    renderSummary();
  });
  stretchBtn.addEventListener('click', () => {
    stretchMode = !stretchMode;
    renderStretch();
    renderSummary();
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

  // モーダル内の操作はゲーム入力（ステージのドラッグ判定・ポインタ捕捉）へ渡さない（タッチスクロールを妨げないため）
  for (const m of [modal, playersModal]) m.addEventListener('pointerdown', (e) => e.stopPropagation());
  const closeModal = (): void => modal.classList.add('hidden');
  settingsBtn.addEventListener('click', () => modal.classList.remove('hidden'));
  (document.getElementById('settings-x') as HTMLButtonElement).addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });

  const start = (): void => {
    if (busy) return;
    closeModal();
    const examMode: ExamMode = examOn ? availableExamMode(course) : 'none';
    if (mode === 'endless') {
      opts.onStartEndless(course, currentGenre(), focusMode, revengeMode, { examMode, examTier, stretchMode });
      return;
    }
    opts.onStart(course, currentGenre(), stageId, focusMode, revengeMode, { examMode, examTier, stretchMode });
  };
  startBtn.addEventListener('click', start);

  renderAll();

  return {
    show(preferStageId) {
      const save = opts.getSave();
      const slot = getActiveSlot(save);
      const pref = ALL_STAGES.find((s) => s.id === preferStageId);
      const nextW = pref ? worldOfStage(pref.id) : bestWorld();
      world = nextW;
      opts.onWorldChange(world); // 本体のテーマ・BGM をタイトルで見ている時代に合わせる
      stageId = pref && worldOpen() && isStageUnlocked(slot, world, pref.index) ? pref.id : nextStageId();
      renderAll();
      root.classList.remove('hidden');
    },
    hide: () => root.classList.add('hidden'),
    isVisible: () => !root.classList.contains('hidden'),
    start,
    setBusy(b) {
      busy = b;
      startBtn.disabled = b || (!worldOpen() && mode === 'stage');
      startBtn.dataset.label ??= startBtn.textContent ?? '';
      startBtn.textContent = b ? 'じゅんびちゅう…' : (startBtn.dataset.label ?? '');
    },
    setError(message) {
      errorEl.textContent = message ?? '';
      errorEl.classList.toggle('hidden', !message);
    },
  };
}
