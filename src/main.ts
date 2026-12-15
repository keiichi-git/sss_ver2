import './style.css';
import './dash.css';
import { QUESTION_BANK } from './data';
import { ALL_STAGES, DEFAULT_WORLD, getStage, nextStage } from './data/worlds';
import { allBankQuestions, buildQuestionSet } from './core/questions';
import { createGame } from './core/game';
import { compareResults, summarizeGame } from './core/history';
import { getPlayerName, getPrevious, markStageCleared, recordPlay, setLastSelection, getActiveSlot, getRevengePool, applyRevengeRecords } from './core/save';
import type { CourseId, GameState, SaveData, StageDef } from './core/types';
import { createInput } from './input/input';
import { preloadAssets } from './render/assets';
import { setRenderTheme } from './render/theme';
import { RunnerScene } from './render/runnerScene';
import { TitleBackdrop } from './render/titleScene';
import { loadSave, writeSave } from './storage/saveStore';
import { createTitleScreen } from './ui/title';
import { createHud } from './ui/hud';
import { createResultScreen } from './ui/result';
import { createDashButton } from './ui/dashButton';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const stageEl = document.getElementById('stage') as HTMLElement;

let save = loadSave();
let current: { course: CourseId; genre: string; stageId: string; focusMode: boolean; revengeMode: boolean } | null = null;
let running = false;
let lastTime = 0;

const hud = createHud((side) => scene.answerBoss(side));
const input = createInput(stageEl);

// 時代テーマ（WorldDef.ui）を描画・UI に反映（ワールド追加はデータ定義だけで切り替わる）
const worldUi = DEFAULT_WORLD.ui;
setRenderTheme(worldUi);
(document.getElementById('start-btn') as HTMLElement).textContent = worldUi.startLabel;
(document.getElementById('hud-mob-ico') as HTMLImageElement).src = `./assets/${worldUi.assetDir}/mob-lv2.webp`;
(document.getElementById('player-ico') as HTMLImageElement).src = `./assets/${worldUi.assetDir}/leader-hero.webp`;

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
  },
  onStart: (course, genre, stageId, focusMode, revengeMode) => startGame(course, genre, stageId, focusMode, revengeMode),
});
const result = createResultScreen(
  () => {
    const n = current ? nextStage(current.stageId) : null;
    if (current && n) startGame(current.course, current.genre, n.id, current.focusMode, current.revengeMode);
  },
  () => current && startGame(current.course, current.genre, current.stageId, current.focusMode, current.revengeMode),
  () => backToTitle(),
);

function stageOf(id: string): StageDef {
  return getStage(id) ?? ALL_STAGES[0];
}

function startGame(course: CourseId, genre: string, stageId: string, focusMode: boolean, revengeMode: boolean): void {
  const stage = stageOf(stageId);
  current = { course, genre, stageId: stage.id, focusMode, revengeMode };
  save = setLastSelection(save, course, genre, stage.id, focusMode, revengeMode);
  writeSave(save);
  const questions = buildQuestionSet(course, genre, QUESTION_BANK, Math.random, focusMode, getRevengePool(save, course), revengeMode);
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
  save = recordPlay(save, playResult);
  // リベンジ記録は出題 OFF でも常に更新（間違いを追加・リベンジ正解で卒業）
  save = applyRevengeRecords(save, state.course, state.records, allBankQuestions(state.course, QUESTION_BANK));
  if (outcome === 'win') save = markStageCleared(save, state.course, stage.id);
  writeSave(save);
  backdrop.resize();
  result.show({ state, result: playResult, comparison, stage, outcome, next: nextStage(stage.id), playerName: getPlayerName(save) });
}

function backToTitle(): void {
  running = false;
  result.hide();
  hud.hide();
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
// 専用イラストを裏で読み込む（読み込み前は Canvas 描画でそのまま遊べる）。完了後にタイトルの顔アイコンを描き直す。
void preloadAssets().then(() => {
  if (!running && title.isVisible()) title.show();
});
