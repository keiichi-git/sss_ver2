import './style.css';
import './dash.css';
import { loadQuestionBank } from './data/loader';
import { DEFAULT_WORLD, WORLDS, nextStage, worldOfStage } from './data/worlds';
import { applyDebuffToLayout, forcesStretch } from './core/debuffs';
import { roundSetupFor, type RoundSetup } from './core/roundSetup';
import { applyStartItem, consumeEquippedItem, setActiveDebuff, useTapItem } from './core/items';
import { getItemDef, type ItemId } from './data/items';
import type { WorldDef } from './core/types';
import { buildQuestionSet } from './core/questions';
import { createGame } from './core/game';
import { STANDARD_LAYOUT } from './core/types';
import { getPlayerName, setLastSelection, getActiveSlot, getRevengePool } from './core/save';
import type { CourseId, GameState, QuestionBank, SaveData, StageDef } from './core/types';
import { applyPlayOutcome, hasNewRewards, stageOf, type PlayOutcome } from './core/playOutcome';
import { createEndlessFlow, type CurrentSelection } from './app/endlessFlow';
import { createInput } from './input/input';
import { preloadAssets, setActiveLeaderSkin } from './render/assets';
import { equippedSkinDef, equippedTitleLabel } from './core/rewards';
import { DEFAULT_SKIN_ID } from './data/rewards';
import { setRenderTheme } from './render/theme';
import { RunnerScene } from './render/runnerScene';
import { TitleBackdrop } from './render/titleScene';
import { loadSave, writeSave } from './storage/saveStore';
import { createTitleScreen, type AdvancedSelection } from './ui/title';
import { createHud } from './ui/hud';
import { createResultScreen } from './ui/result';
import { createDashButton } from './ui/dashButton';
import { DEBUFF_INFO } from './data/debuffs';
import { toast } from './ui/toast';
import { setupSoundUi } from './ui/soundUi';
import { sound } from './audio/sound';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const stageEl = document.getElementById('stage') as HTMLElement;

let save = loadSave();
let current: CurrentSelection | null = null;
/** 直近に読み込んだ問題バンク（finish 時のリベンジ復元用） */
let lastBank: QuestionBank = {};
let loading = false;
let running = false;
let lastTime = 0;

const hud = createHud((side) => scene.answerBoss(side), () => endless.retreat());
const input = createInput(stageEl);

// 時代テーマ（WorldDef.ui）を描画・UI に反映（ワールド追加はデータ定義だけで切り替わる）
let currentWorld: WorldDef = DEFAULT_WORLD;
let worldUi = currentWorld.ui;

/** 装備中スキンを描画側へ反映（プレイ中・タイトル背景デモ共通） */
function applyEquippedSkin(): void {
  const d = equippedSkinDef(getActiveSlot(save));
  setActiveLeaderSkin(d.id === DEFAULT_SKIN_ID ? null : { world: d.assetWorld, file: d.file, aura: d.auraColor });
}
applyEquippedSkin();

const dashButton = createDashButton(stageEl, worldUi, (held) => input.setDashHeld(held));

/** 時代テーマを切り替える（描画テーマ・出陣ボタン・群衆アイコン・加速ボタン。タイトル BGM は playTitleBgm で） */
function applyWorldTheme(world: WorldDef): void {
  currentWorld = world;
  worldUi = world.ui;
  setRenderTheme(worldUi);
  (document.getElementById('start-btn') as HTMLElement).textContent = worldUi.startLabel;
  (document.getElementById('start-btn') as HTMLElement).dataset.label = worldUi.startLabel;
  (document.getElementById('hud-mob-ico') as HTMLImageElement).src = `./assets/${worldUi.assetDir}/mob-lv2.webp`;
  dashButton.setUi(worldUi);
  backdrop?.resize();
}


const scene = new RunnerScene(canvas, input, {
  onHud: (info) => hud.update(info),
  onFinish: (state, outcome) => finish(state, outcome),
});
const backdrop = new TitleBackdrop(canvas);
applyWorldTheme(currentWorld);

const title = createTitleScreen({
  getSave: () => save,
  onSaveChange: (s: SaveData) => {
    save = s;
    writeSave(save);
    applyEquippedSkin();
  },
  onWorldChange: (w) => {
    applyWorldTheme(w);
    sound.playBgm('title', worldUi.bgmTheme);
  },
  onStart: (course, genre, stageId, focusMode, revengeMode, adv) => void startGame(course, genre, stageId, focusMode, revengeMode, adv),
  onStartEndless: (course, genre, focusMode, revengeMode, adv) => void startEndless(course, genre, focusMode, revengeMode, adv),
});
const result = createResultScreen(
  () => {
    const n = current ? nextStage(current.stageId) : null;
    if (current && n) void startGame(current.course, current.genre, n.id, current.focusMode, current.revengeMode, current);
  },
  () => {
    if (!current) return;
    if (endless.isActive()) void startEndless(current.course, current.genre, current.focusMode, current.revengeMode, current);
    else void startGame(current.course, current.genre, current.stageId, current.focusMode, current.revengeMode, current);
  },
  () => backToTitle(),
);

let startTicket = 0;

function roundSetup(stage: StageDef): RoundSetup {
  const setup = roundSetupFor(getActiveSlot(save), stage, WORLDS);
  if (setup.chaosExpanded && setup.debuff) {
    const info = DEBUFF_INFO[setup.debuff];
    toast(`🌀 ゆめうつつ → ${info.icon} ${info.label} がはつどう！`);
  }
  return setup;
}

/** 持ち込みアイテムの出陣時処理：自動系を適用して消費。任意発動系はプレイ中ボタンへ */
let tapItem: ItemId | null = null;
let startSnap: GameState | null = null;
const itemBtnEl = document.getElementById('item-btn') as HTMLButtonElement;
function applyItemAtStart(state: GameState, itemId: ItemId | null): GameState {
  tapItem = null;
  itemBtnEl.classList.add('hidden');
  if (!itemId) {
    startSnap = state;
    return state;
  }
  const def = getItemDef(itemId);
  let next = state;
  if (def?.mode === 'tap') {
    tapItem = itemId;
    (document.getElementById('item-btn-ico') as HTMLElement).textContent = def.icon;
    itemBtnEl.classList.remove('hidden');
  } else {
    next = applyStartItem(state, itemId);
    if (itemId === 'purify') save = setActiveDebuff(save, null);
    if (itemId !== 'reviveOrb') save = consumeEquippedItem(save); // 不思議な玉は復活したときに消費
    writeSave(save);
  }
  startSnap = next;
  return next;
}

for (const ev of ['pointerdown', 'mousedown', 'touchstart']) itemBtnEl.addEventListener(ev, (e) => e.stopPropagation());
itemBtnEl.addEventListener('click', (e) => {
  e.stopPropagation();
  const st = scene.currentState();
  if (!tapItem || !running || !st) return;
  const r = useTapItem(st, tapItem, Math.random);
  if (!r) return;
  scene.patchState(() => r.state);
  const used = getItemDef(tapItem);
  const eff = getItemDef(r.effect);
  scene.announce(used?.id === 'ooparts' ? `🔮 ${eff?.icon ?? ''} ${eff?.name ?? ''}！` : `${used?.icon ?? ''} ${used?.name ?? ''}！`);
  sound.se('shieldGet');
  tapItem = null;
  itemBtnEl.classList.add('hidden');
  save = consumeEquippedItem(save);
  writeSave(save);
});

/** 読み込み中フラグ・チケット管理つきで問題バンクを読む。失敗時は null（エラー表示・タイトル復帰済み） */
async function loadBankFor(course: CourseId, adv: AdvancedSelection): Promise<{ bank: QuestionBank; ticket: number } | null> {
  if (loading) return null;
  loading = true;
  const ticket = ++startTicket;
  title.setBusy(true);
  title.setError(null);
  try {
    const bank = await loadQuestionBank(course, { examMode: adv.examMode, stretchMode: adv.stretchMode });
    loading = false;
    title.setBusy(false);
    return { bank, ticket };
  } catch {
    loading = false;
    title.setBusy(false);
    if (!title.isVisible()) {
      result.hide();
      backToTitle();
    }
    title.setError('もんだいの よみこみに しっぱいしました。もういちど おしてね');
    return null;
  }
}

/** エンドレス連戦を 1 戦目から始める */
async function startEndless(course: CourseId, genre: string, focusMode: boolean, revengeMode: boolean, adv: AdvancedSelection): Promise<void> {
  const loaded = await loadBankFor(course, adv);
  if (!loaded) return;
  lastBank = loaded.bank;
  if (loaded.ticket !== startTicket) return;
  const first = endless.firstStage();
  current = { course, genre, stageId: first.id, focusMode, revengeMode, examMode: adv.examMode, examTier: adv.examTier, stretchMode: adv.stretchMode };
  save = setLastSelection(save, course, genre, current.stageId, focusMode, revengeMode, { examMode: adv.examMode, examTier: adv.examTier, stretchMode: adv.stretchMode });
  writeSave(save);
  title.hide();
  result.hide();
  endless.begin(genre);
}

/** 1 戦ぶんの結果を保存へ反映（通常プレイと同じ。markCleared=false のエンドレスではステージ解放の王冠だけ付けない） */
function persistPlay(state: GameState, outcome: 'win' | 'lose', markCleared: boolean): PlayOutcome {
  const o = applyPlayOutcome(save, state, outcome, markCleared, { genre: current?.genre ?? '', bank: lastBank, now: Date.now(), rng: Math.random });
  save = o.save;
  return o;
}

const endless = createEndlessFlow({
  getSave: () => save,
  setSave: (s) => { save = s; },
  writeSave: () => writeSave(save),
  getCurrent: () => current,
  getBank: () => lastBank,
  isRunning: () => running,
  setRunning: (v) => { running = v; },
  roundSetup,
  applyItemAtStart,
  applyWorldTheme,
  hud,
  scene,
  backdropResize: () => backdrop.resize(),
  jingle: (kind, rank) => sound.jingle(kind, rank),
  showResult: (d) => result.show(d),
  resetClock: () => { lastTime = performance.now(); },
});

async function startGame(course: CourseId, genre: string, stageId: string, focusMode: boolean, revengeMode: boolean, adv: AdvancedSelection): Promise<void> {
  const loaded = await loadBankFor(course, adv);
  if (!loaded) return;
  const bank = loaded.bank;
  if (loaded.ticket !== startTicket) return; // 読込中にタイトルへ戻った → 開始しない
  lastBank = bank;
  const stage = stageOf(stageId);
  endless.clear();
  current = { course, genre, stageId: stage.id, focusMode, revengeMode, examMode: adv.examMode, examTier: adv.examTier, stretchMode: adv.stretchMode };
  save = setLastSelection(save, course, genre, stage.id, focusMode, revengeMode, { examMode: adv.examMode, examTier: adv.examTier, stretchMode: adv.stretchMode });
  writeSave(save);
  const setup = roundSetup(stage);
  const questions = buildQuestionSet(course, genre, bank, Math.random, focusMode, getRevengePool(save, course), revengeMode, {
    examMode: adv.examMode,
    examTier: adv.examTier,
    stretchMode: adv.stretchMode,
    allStretch: forcesStretch(setup.debuff),
    layout: applyDebuffToLayout(STANDARD_LAYOUT, setup.debuff),
  });
  const state = applyItemAtStart(
    createGame(course, questions, stage, genre, { debuff: setup.debuff, layout: applyDebuffToLayout(STANDARD_LAYOUT, setup.debuff), partner: setup.partner, allies: setup.allies }),
    setup.itemId,
  );
  title.hide();
  result.hide();
  applyWorldTheme(worldOfStage(stage.id));
  hud.show(stage);
  scene.resize();
  scene.start(state, stage, getPlayerName(save));
  running = true;
  lastTime = performance.now();
}

function finish(state: GameState, outcome: 'win' | 'lose'): void {
  // 💎不思議な玉：力尽きても一度だけ、ボス戦の直前から復活（道中で力尽きた場合のみラウンドの最初へ）
  if (outcome === 'lose' && state.itemFx?.revive && startSnap && getActiveSlot(save).equippedItem === 'reviveOrb') {
    save = consumeEquippedItem(save);
    writeSave(save);
    const bossSnap = scene.bossSnapshot();
    const base = bossSnap ?? startSnap;
    const snap: GameState = { ...base, itemFx: { ...base.itemFx, revive: false } };
    startSnap = snap;
    if (bossSnap) scene.startAtBoss(snap, stageOf(snap.stageId), getPlayerName(save));
    else scene.start(snap, stageOf(snap.stageId), getPlayerName(save));
    toast('💎 不思議な玉で ふっかつ！ もういちど！');
    return;
  }
  running = false;
  scene.render();
  scene.stop();
  hud.hide();
  if (endless.onFinish(state, outcome, () => persistPlay(state, outcome, false))) return;
  const { stage, playResult, comparison, rewardIdsBefore, gotItems, worldUnlocked, daily } = persistPlay(state, outcome, true);
  writeSave(save);
  backdrop.resize();
  sound.jingle(outcome, state.rank ?? playResult.rank);
  const slotNow = getActiveSlot(save);
  result.show({ state, result: playResult, comparison, stage, outcome, next: nextStage(stage.id), playerName: getPlayerName(save), title: equippedTitleLabel(slotNow), newRewards: hasNewRewards(slotNow, rewardIdsBefore), gotItems, worldUnlocked, daily });
}

function backToTitle(): void {
  startTicket++;
  endless.clear();
  endless.hideWaveModal();
  running = false;
  result.hide();
  hud.hide();
  sound.setUrgency(0);
  sound.playBgm('title', worldUi.bgmTheme);
  backdrop.resize();
  title.show(current?.stageId && !isCleared() ? current.stageId : undefined);
}

function isCleared(): boolean {
  if (!current) return false;
  return (getActiveSlot(save).clearedStages[current.course] ?? []).includes(current.stageId);
}

function loop(now: number): void {
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  if (running) {
    scene.update(dt);
    if (running) scene.render();
    dashButton.setVisible(running && scene.canDash());
  } else {
    dashButton.setVisible(false);
    backdrop.update(dt);
    backdrop.render();
  }
  requestAnimationFrame(loop);
}

window.addEventListener('resize', () => (running ? scene.resize() : backdrop.resize()));
window.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  if (e.repeat) return;
  if ((e.target as HTMLElement | null)?.tagName === 'BUTTON') return; // ボタン自身の標準動作に任せる
  if (!document.getElementById('settings-modal')?.classList.contains('hidden')) return;
  if (!document.getElementById('players-modal')?.classList.contains('hidden')) return;
  if ((e.target as HTMLElement | null)?.tagName === 'INPUT') return;
  if (title.isVisible()) {
    e.preventDefault();
    title.start();
  } else if (result.isVisible()) {
    e.preventDefault();
    result.primary();
  }
});

backdrop.resize();
lastTime = performance.now();
requestAnimationFrame(loop);

// ---- サウンド ----
setupSoundUi();
sound.playBgm('title', worldUi.bgmTheme); // 最初の操作で unlock されると鳴り始める
// iOS Safari 対策：pointerup/touchend/click でも解除を試み、実際に再生状態になるまで外さない
const unlockEvents = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'] as const;
const unlockSound = (): void => {
  sound.unlock();
  setTimeout(() => {
    if (sound.isRunning()) for (const ev of unlockEvents) window.removeEventListener(ev, unlockSound, true);
  }, 300);
};
for (const ev of unlockEvents) window.addEventListener(ev, unlockSound, true);
// ボタンタップ音（全画面共通）
document.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement | null)?.closest('button');
  if (b && !b.classList.contains('mute-btn') && !b.classList.contains('choice') && !b.classList.contains('dash-btn')) sound.se('click');
}, true);
// タブが裏に回ったら止め、戻ったら再開
document.addEventListener('visibilitychange', () => sound.setSuspended(document.hidden));
// 専用イラストを裏で読み込む（読み込み前は Canvas 描画でそのまま遊べる）。完了後にタイトルの顔アイコンを描き直す。
for (const w of WORLDS) if (w !== DEFAULT_WORLD) void preloadAssets(w);
void preloadAssets(DEFAULT_WORLD).then(() => {
  if (!running && title.isVisible()) title.show();
});
