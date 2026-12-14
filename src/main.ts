import './style.css';
import { QUESTION_BANK } from './data';
import { ALL_STAGES, getStage, nextStage } from './data/worlds';
import { buildQuestionSet } from './core/questions';
import { createGame } from './core/game';
import { compareResults, summarizeGame } from './core/history';
import { getPrevious, markStageCleared, recordPlay, setLastSelection } from './core/save';
import type { CourseId, GameState, StageDef } from './core/types';
import { createInput } from './input/input';
import { preloadAssets } from './render/assets';
import { RunnerScene } from './render/runnerScene';
import { TitleBackdrop } from './render/titleScene';
import { loadSave, writeSave } from './storage/saveStore';
import { createTitleScreen } from './ui/title';
import { createHud } from './ui/hud';
import { createResultScreen } from './ui/result';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const stageEl = document.getElementById('stage') as HTMLElement;

let save = loadSave();
let current: { course: CourseId; genre: string; stageId: string } | null = null;
let running = false;
let lastTime = 0;

const hud = createHud((side) => scene.answerBoss(side));
const input = createInput(stageEl);

const scene = new RunnerScene(canvas, input, {
  onHud: (info) => hud.update(info),
  onFinish: (state, outcome) => finish(state, outcome),
});
const backdrop = new TitleBackdrop(canvas);

const title = createTitleScreen({
  getSave: () => save,
  onStart: (course, genre, stageId) => startGame(course, genre, stageId),
});
const result = createResultScreen(
  () => {
    const n = current ? nextStage(current.stageId) : null;
    if (current && n) startGame(current.course, current.genre, n.id);
  },
  () => current && startGame(current.course, current.genre, current.stageId),
  () => backToTitle(),
);

function stageOf(id: string): StageDef {
  return getStage(id) ?? ALL_STAGES[0];
}

function startGame(course: CourseId, genre: string, stageId: string): void {
  const stage = stageOf(stageId);
  current = { course, genre, stageId: stage.id };
  save = setLastSelection(save, course, genre, stage.id);
  writeSave(save);
  const questions = buildQuestionSet(course, genre, QUESTION_BANK, Math.random);
  const state = createGame(course, questions, stage, genre);
  title.hide();
  result.hide();
  hud.show(stage);
  scene.resize();
  scene.start(state, stage);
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
  if (outcome === 'win') save = markStageCleared(save, state.course, stage.id);
  writeSave(save);
  backdrop.resize();
  result.show({ state, result: playResult, comparison, stage, outcome, next: nextStage(stage.id) });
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
  return (save.clearedStages[current.course] ?? []).includes(current.stageId);
}

function loop(now: number): void {
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  if (running) {
    scene.update(dt);
    if (running) scene.render();
  } else {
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
