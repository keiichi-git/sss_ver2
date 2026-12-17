import { ALL_STAGES, DEFAULT_WORLD, WORLDS, worldOfStage } from '../data/worlds';
import { allClearedStageIds, hasNewRecords, isStageUnlocked, isWorldUnlocked, nextChallengeStage } from '../core/progression';
import { equippedSkinDef, equippedTitleLabel, newlyUnlockedRewardIds } from '../core/rewards';
import { assetUrl } from '../render/assets';
import { createItemsModal, equippedItemLabel } from './itemsModal';
import { isDebuffKind } from '../core/debuffs';
import { DEBUFF_INFO } from '../data/debuffs';
import { createRecordsModal } from './recordsModal';
import { createHowToModal } from './howToModal';
import { createSettingsModal, genreLabel } from './settingsModal';
import type { AdvancedSelection } from './settingsModal';
import { createSlotModal } from './slotModal';
import { getActiveSlot, getPlayerName, getDaily, markDailyBannerSeen } from '../core/save';
import { todayKey } from '../core/dailyMissions';
import { createDailyModal } from './dailyModal';
import { formatBossLine } from '../core/lines';
import { bossIconDataUrl } from '../render/bossIcon';
import type { CourseId, SaveData, StageDef, WorldDef } from '../core/types';

// 設定モーダルへ移した型・関数は従来の import 元（title）からも使えるよう再エクスポート
export { genreLabel };
export type { AdvancedSelection };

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


export function createTitleScreen(opts: TitleOptions): TitleScreen {
  const root = document.getElementById('title-screen') as HTMLElement;
  const map = document.getElementById('stage-map') as HTMLElement;
  const foeFace = document.getElementById('foe-face') as HTMLImageElement;
  const foeStage = document.getElementById('foe-stage') as HTMLElement;
  const foeName = document.getElementById('foe-name') as HTMLElement;
  const foeTaunt = document.getElementById('foe-taunt') as HTMLElement;
  const startBtn = document.getElementById('start-btn') as HTMLButtonElement;
  const settingsSummary = document.getElementById('settings-summary') as HTMLElement;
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
  const playerTitleEl = document.getElementById('player-title') as HTMLElement;
  const playerNameEl = document.getElementById('player-name') as HTMLElement;

  let busy = false;
  let stageId = '';
  let mode: 'stage' | 'endless' = 'stage';
  let world: WorldDef = DEFAULT_WORLD;
  const settings = createSettingsModal({
    getSave: opts.getSave,
    onCourseChange: () => {
      renderMap();
      renderFoe();
    },
    onChange: () => renderSummary(),
  });
  /** アクティブ枠の前回選択を読み込む */
  function loadSelection(): void {
    settings.load();
    stageId = nextStageId();
  }
  createSlotModal({
    getSave: opts.getSave,
    onSaveChange: opts.onSaveChange,
    onApplied: (reload) => {
      if (reload) {
        loadSelection();
        renderAll();
      } else {
        renderSummary();
        renderFoe();
      }
      maybeShowDaily();
    },
  });

  const dailyModal = createDailyModal();
  /** 今日のミッションを未確認なら、タイトルに被せて表示（初回起動・日付切替・枠切替で呼ぶ） */
  function maybeShowDaily(): void {
    if (dailyModal.isOpen() || root.classList.contains('hidden')) return;
    const date = todayKey(new Date());
    const st = getDaily(opts.getSave(), date);
    if (st.seenBanner) return;
    dailyModal.show(date, st, () => opts.onSaveChange(markDailyBannerSeen(opts.getSave(), date)));
  }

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
    const { gradeLabel, genreText: g, focusMode, stretchMode } = settings.getSummary();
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

  function renderAll(): void {
    renderWorldBar();
    renderMode();
    renderMap();
    renderFoe();
    settings.renderCourses();
    settings.renderChips();
    renderSummary();
  }

  const start = (): void => {
    if (busy) return;
    settings.close();
    const adv: AdvancedSelection = settings.getAdvanced();
    if (mode === 'endless') {
      opts.onStartEndless(settings.getCourse(), settings.getGenre(), settings.getFocusMode(), settings.getRevengeMode(), adv);
      return;
    }
    opts.onStart(settings.getCourse(), settings.getGenre(), stageId, settings.getFocusMode(), settings.getRevengeMode(), adv);
  };
  startBtn.addEventListener('click', start);

  renderAll();
  maybeShowDaily(); // 起動直後のタイトル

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
      maybeShowDaily();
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
