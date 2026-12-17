import './style.css';
import './dash.css';
import { loadQuestionBank } from './data/loader';
import { ALL_STAGES, DEFAULT_WORLD, getStage, nextStage } from './data/worlds';
import { allBankQuestions, buildQuestionSet } from './core/questions';
import { createGame } from './core/game';
import { compareResults, summarizeGame } from './core/history';
import { getPlayerName, getPrevious, markStageCleared, recordPlay, setLastSelection, getActiveSlot, getRevengePool, applyRevengeRecords, applyPlayStats } from './core/save';
import type { CourseId, ExamMode, ExamTier, GameState, QuestionBank, SaveData, StageDef } from './core/types';
import { createInput } from './input/input';
import { preloadAssets, setActiveLeaderSkin } from './render/assets';
import { equippedSkinDef, equippedTitleLabel, unlockedSkinIds, unlockedTitleIds } from './core/rewards';
import { DEFAULT_SKIN_ID } from './data/rewards';
import { setRenderTheme } from './render/theme';
import { RunnerScene } from './render/runnerScene';
import { TitleBackdrop } from './render/titleScene';
import { loadSave, writeSave } from './storage/saveStore';
import { createTitleScreen, type AdvancedSelection } from './ui/title';
import { createHud } from './ui/hud';
import { createResultScreen } from './ui/result';
import { createDashButton } from './ui/dashButton';
import { setupSoundUi } from './ui/soundUi';
import { sound } from './audio/sound';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const stageEl = document.getElementById('stage') as HTMLElement;

let save = loadSave();
let current: { course: CourseId; genre: string; stageId: string; focusMode: boolean; revengeMode: boolean; examMode: ExamMode; examTier: ExamTier; stretchMode: boolean } | null = null;
/** 直近に読み込んだ問題バンク（finish 時のリベンジ復元用） */
let lastBank: QuestionBank = {};
let loading = false;
let running = false;
let lastTime = 0;

const hud = createHud((side) => scene.answerBoss(side));
const input = createInput(stageEl);

// 時代テーマ（WorldDef.ui）を描画・UI に反映（ワールド追加はデータ定義だけで切り替わる）
const worldUi = DEFAULT_WORLD.ui;
setRenderTheme(worldUi);
(document.getElementById('start-btn') as HTMLElement).textContent = worldUi.startLabel;
(document.getElementById('hud-mob-ico') as HTMLImageElement).src = `./assets/${worldUi.assetDir}/mob-lv2.webp`;

/** 装備中スキンを描画側へ反映（プレイ中・タイトル背景デモ共通） */
function applyEquippedSkin(): void {
  const d = equippedSkinDef(getActiveSlot(save));
  setActiveLeaderSkin(d.id === DEFAULT_SKIN_ID ? null : { world: d.assetWorld, file: d.file, aura: d.auraColor });
}
applyEquippedSkin();

const dashButton = createDashButton(stageEl, worldUi, (held) => input.setDashHeld(held));

const scene = new RunnerScene(canvas, input, {
  onHud: (info) => hud.update(info),
  onFinish: (state, outcome) => finish(state, outcome),
});
const backdrop = new TitleBackdrop(canvas);

const title = createTitleScreen({
  getSave: () => save,
  onSaveChange: (s: SaveData) => {
    save = s;
    writeSave(save);
    applyEquippedSkin();
  },
  onStart: (course, genre, stageId, focusMode, revengeMode, adv) => void startGame(course, genre, stageId, focusMode, revengeMode, adv),
});
const result = createResultScreen(
  () => {
    const n = current ? nextStage(current.stageId) : null;
    if (current && n) void startGame(current.course, current.genre, n.id, current.focusMode, current.revengeMode, current);
  },
  () => {
    if (current) void startGame(current.course, current.genre, current.stageId, current.focusMode, current.revengeMode, current);
  },
  () => backToTitle(),
);

function stageOf(id: string): StageDef {
  return getStage(id) ?? ALL_STAGES[0];
}

let startTicket = 0;

async function startGame(course: CourseId, genre: string, stageId: string, focusMode: boolean, revengeMode: boolean, adv: AdvancedSelection): Promise<void> {
  if (loading) return;
  loading = true;
  const ticket = ++startTicket;
  title.setBusy(true);
  title.setError(null);
  let bank: QuestionBank;
  try {
    bank = await loadQuestionBank(course, { examMode: adv.examMode, stretchMode: adv.stretchMode });
  } catch {
    loading = false;
    title.setBusy(false);
    if (!title.isVisible()) {
      result.hide();
      backToTitle();
    }
    title.setError('もんだいの よみこみに しっぱいしました。もういちど おしてね');
    return;
  }
  loading = false;
  title.setBusy(false);
  if (ticket !== startTicket) return; // 読込中にタイトルへ戻った → 開始しない
  lastBank = bank;
  const stage = stageOf(stageId);
  current = { course, genre, stageId: stage.id, focusMode, revengeMode, examMode: adv.examMode, examTier: adv.examTier, stretchMode: adv.stretchMode };
  save = setLastSelection(save, course, genre, stage.id, focusMode, revengeMode, { examMode: adv.examMode, examTier: adv.examTier, stretchMode: adv.stretchMode });
  writeSave(save);
  const questions = buildQuestionSet(course, genre, bank, Math.random, focusMode, getRevengePool(save, course), revengeMode, {
    examMode: adv.examMode,
    examTier: adv.examTier,
    stretchMode: adv.stretchMode,
  });
  const state = createGame(course, questions, stage, genre);
  title.hide();
  result.hide();
  hud.show(stage);
  scene.resize();
  scene.start(state, stage, getPlayerName(save));
  running = true;
  lastTime = performance.now();
}

function finish(state: GameState, outcome: 'win' | 'lose'): void {
  running = false;
  scene.render();
  scene.stop();
  hud.hide();
  const stage = stageOf(state.stageId);
  const genre = current?.genre ?? '';
  const playResult = summarizeGame(state, genre, Date.now());
  const previous = getPrevious(save, state.course);
  const comparison = compareResults(playResult, previous);
  const rewardIdsBefore = new Set([...unlockedSkinIds(getActiveSlot(save)), ...unlockedTitleIds(getActiveSlot(save))]);
  save = recordPlay(save, playResult);
  // リベンジ記録は出題 OFF でも常に更新（間違いを追加・リベンジ正解で卒業）
  save = applyRevengeRecords(save, state.course, state.records, allBankQuestions(state.course, lastBank));
  save = applyPlayStats(save, playResult, {
    counters: state.counters,
    revengeWins: state.records.filter((r) => r.isRevenge && r.isCorrect).length,
    bossId: stage.boss.id,
  });
  if (outcome === 'win') save = markStageCleared(save, state.course, stage.id);
  writeSave(save);
  backdrop.resize();
  sound.jingle(outcome, state.rank ?? playResult.rank);
  const slotNow = getActiveSlot(save);
  const newRewards = [...unlockedSkinIds(slotNow), ...unlockedTitleIds(slotNow)].some((id) => !rewardIdsBefore.has(id));
  result.show({ state, result: playResult, comparison, stage, outcome, next: nextStage(stage.id), playerName: getPlayerName(save), title: equippedTitleLabel(slotNow), newRewards });
}

function backToTitle(): void {
  startTicket++;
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
void preloadAssets().then(() => {
  if (!running && title.isVisible()) title.show();
});
