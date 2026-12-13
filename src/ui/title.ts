import { COURSES, COURSE_ORDER } from '../data/courses';
import { MIX_GENRE } from '../core/types';
import type { CourseId } from '../core/types';

export interface TitleScreen {
  show(): void;
  hide(): void;
  isVisible(): boolean;
  start(): void;
}

export function createTitleScreen(
  initial: { course: CourseId; genre: string } | null,
  onStart: (course: CourseId, genre: string) => void,
): TitleScreen {
  const root = document.getElementById('title-screen') as HTMLElement;
  const courseBox = document.getElementById('course-buttons') as HTMLElement;
  const chipBox = document.getElementById('genre-chips') as HTMLElement;
  const startBtn = document.getElementById('start-btn') as HTMLButtonElement;

  let course: CourseId = initial && COURSES[initial.course] ? initial.course : COURSE_ORDER[0];
  let genre = initial?.genre ?? MIX_GENRE;
  const validGenres = (c: CourseId): string[] => [MIX_GENRE, ...COURSES[c].subjects.map((s) => s.id)];
  if (!validGenres(course).includes(genre)) genre = MIX_GENRE;

  function renderCourses(): void {
    courseBox.textContent = '';
    for (const id of COURSE_ORDER) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'course-btn' + (id === course ? ' selected' : '');
      b.textContent = COURSES[id].label;
      b.setAttribute('aria-pressed', String(id === course));
      b.addEventListener('click', () => {
        if (course !== id) {
          course = id;
          genre = MIX_GENRE;
        }
        renderCourses();
        renderChips();
      });
      courseBox.appendChild(b);
    }
  }

  function renderChips(): void {
    chipBox.textContent = '';
    for (const g of validGenres(course)) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip' + (g === genre ? ' selected' : '');
      b.textContent = g;
      b.setAttribute('aria-pressed', String(g === genre));
      b.addEventListener('click', () => {
        genre = g;
        renderChips();
      });
      chipBox.appendChild(b);
    }
  }

  renderCourses();
  renderChips();

  const start = (): void => onStart(course, genre);
  startBtn.addEventListener('click', start);

  return {
    show: () => root.classList.remove('hidden'),
    hide: () => root.classList.add('hidden'),
    isVisible: () => !root.classList.contains('hidden'),
    start,
  };
}
