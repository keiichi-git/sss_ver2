import { COURSES, COURSE_ORDER } from '../data/courses';
import { GENRE_LABELS } from '../data/genres';
import { ALL_STAGES } from '../data/worlds';
import { isStageCleared, nextUnclearedStage } from '../core/save';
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
  onStart: (course: CourseId, genre: string, stageId: string) => void;
}

export function genreLabel(course: CourseId, genre: string): { label: string; hint?: string } {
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

  const init = opts.getSave().lastSelection;
  let course: CourseId = init && COURSES[init.course] ? init.course : COURSE_ORDER[0];
  let genre = init?.genre ?? MIX_GENRE;
  const validGenres = (c: CourseId): string[] => [MIX_GENRE, ...COURSES[c].subjects.map((s) => s.id)];
  if (!validGenres(course).includes(genre)) genre = MIX_GENRE;
  let stageId: string = idOf(nextUnclearedStage(opts.getSave(), course));

  function currentStage(): StageDef {
    return ALL_STAGES.find((s) => s.id === stageId) ?? ALL_STAGES[0];
  }

  function pickTaunt(): void {
    const t = currentStage().boss.taunts;
    foeTaunt.textContent = `「${t[Math.floor(Math.random() * t.length)] ?? ''}」`;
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
    settingsSummary.textContent = `${COURSES[course].label}・弱点:${genreLabel(course, genre).label}`;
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
          genre = MIX_GENRE;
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

  function renderChips(): void {
    chipBox.textContent = '';
    for (const g of validGenres(course)) {
      const def = genreLabel(course, g);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip' + (g === genre ? ' selected' : '');
      b.setAttribute('aria-pressed', String(g === genre));
      b.appendChild(document.createTextNode(g === MIX_GENRE ? 'ぜんぶ弱点' : def.label));
      if (def.hint) {
        const s = document.createElement('small');
        s.textContent = def.hint;
        b.appendChild(s);
      }
      b.addEventListener('click', () => {
        genre = g;
        renderChips();
        renderSummary();
      });
      chipBox.appendChild(b);
    }
  }

  function renderAll(): void {
    renderMap();
    renderFoe();
    renderCourses();
    renderChips();
    renderSummary();
  }

  const closeModal = (): void => modal.classList.add('hidden');
  settingsBtn.addEventListener('click', () => modal.classList.remove('hidden'));
  (document.getElementById('settings-close') as HTMLButtonElement).addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });

  const start = (): void => {
    closeModal();
    opts.onStart(course, genre, stageId);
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
