import './style.css';
import { QUESTION_BANK } from './data';
import { COURSES } from './data/courses';
import { buildQuestionSet } from './core/questions';
import { createGame } from './core/game';
import { compareResults, summarizeGame } from './core/history';
import { getPrevious, recordPlay, setLastSelection } from './core/save';
import type { CourseId, GameState } from './core/types';
import { createInput } from './input/input';
import { RunnerScene } from './render/runnerScene';
import { loadSave, writeSave } from './storage/saveStore';
import { createTitleScreen } from './ui/title';
import { createHud } from './ui/hud';
import { createResultScreen } from './ui/result';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const stage = document.getElementById('stage') as HTMLElement;

let save = loadSave();
let current: { course: CourseId; genre: string } | null = null;
let running = false;
let lastTime = 0;

const hud = createHud();
const input = createInput(stage);

const scene = new RunnerScene(canvas, input, {
  onHud: (info) => hud.update(info),
  onFinish: (state) => finish(state),
});

const title = createTitleScreen(save.lastSelection, (course, genre) => startGame(course, genre));
const result = createResultScreen(
  () => current && startGame(current.course, current.genre),
  () => backToTitle(),
);

function startGame(course: CourseId, genre: string): void {
  current = { course, genre };
  save = setLastSelection(save, course, genre);
  writeSave(save);
  const questions = buildQuestionSet(course, genre, QUESTION_BANK, Math.random);
  const state = createGame(course, questions, COURSES[course].bossHp);
  title.hide();
  result.hide();
  hud.show();
  scene.resize();
  scene.start(state);
  running = true;
  lastTime = performance.now();
}

function finish(state: GameState): void {
  running = false;
  scene.render();
  scene.stop();
  hud.hide();
  const genre = current?.genre ?? '';
  const playResult = summarizeGame(state, genre, Date.now());
  const previous = getPrevious(save, state.course);
  const comparison = compareResults(playResult, previous);
  save = recordPlay(save, playResult);
  writeSave(save);
  result.show({ state, result: playResult, comparison });
}

function backToTitle(): void {
  result.hide();
  hud.hide();
  title.show();
}

function loop(now: number): void {
  if (running) {
    const raw = (now - lastTime) / 1000;
    lastTime = now;
    scene.update(Math.min(raw, 0.05));
    if (running) scene.render();
  }
  requestAnimationFrame(loop);
}

window.addEventListener('resize', () => scene.resize());
window.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  if (e.repeat) return;
  if ((e.target as HTMLElement | null)?.tagName === 'BUTTON') return; // ボタン自身の標準動作に任せる
  if (title.isVisible()) {
    e.preventDefault();
    title.start();
  } else if (result.isVisible()) {
    e.preventDefault();
    if (current) startGame(current.course, current.genre);
  }
});

scene.resize();
requestAnimationFrame(loop);
