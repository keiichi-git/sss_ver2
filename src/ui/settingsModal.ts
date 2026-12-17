// 「設定」モーダル（学年コース・弱点／お遊び分野・集中／リベンジ・受験・背伸び）と、その選択状態。
import { COURSES, COURSE_ORDER } from '../data/courses';
import { availableExamMode, effectiveExamMode } from '../core/grades';
import { GENRE_LABELS, genreLabel as genreLabel2 } from '../data/genres';
import { joinGenre, splitGenre } from '../core/genreSel';
import { getActiveSlot } from '../core/save';
import { FUN_GENRES } from '../data/fun';
import { MIX_GENRE } from '../core/types';
import type { CourseId, ExamMode, ExamTier, SaveData } from '../core/types';

/** 受験・背伸びの設定（onStart / 保存用） */
export interface AdvancedSelection {
  examMode: ExamMode;
  examTier: ExamTier;
  stretchMode: boolean;
}

export const TIER_LABELS: { id: ExamTier; label: string; hint: string }[] = [
  { id: 'std', label: '標準', hint: '〜50' },
  { id: 'mid', label: '中堅', hint: '55〜60' },
  { id: 'top', label: '難関', hint: '65〜' },
];
export const EXAM_NAMES: Record<ExamMode, { short: string; label: string }> = {
  none: { short: '', label: '' },
  junior: { short: '中受', label: '🎓 中学受験' },
  high: { short: '高受', label: '🎓 高校受験' },
};

export function genreLabel(course: CourseId, genre: string): { label: string; hint?: string } {
  const ids = splitGenre(genre);
  if (ids.length > 1) return { label: ids.map((g) => genreLabel2(course, g)).join('・') };
  const def = GENRE_LABELS[genre];
  if (def) return def;
  return { label: genre === MIX_GENRE ? 'ぜんぶ' : genre };
}

export interface SettingsModalOptions {
  getSave: () => SaveData;
  /** 学年コースが変わった（ステージマップ・ボス表示の再描画用） */
  onCourseChange: () => void;
  /** 選択が変わった（サマリ再描画用） */
  onChange: () => void;
}

export interface SettingsModal {
  /** アクティブ枠の前回選択を読み込む */
  load(): void;
  /** 全チップ類を描画 */
  renderChips(): void;
  renderCourses(): void;
  close(): void;
  getCourse(): CourseId;
  getGenre(): string;
  getFocusMode(): boolean;
  getRevengeMode(): boolean;
  getAdvanced(): AdvancedSelection;
  /** サマリ用の学年＋受験ラベルと、弱点／集中の分野名 */
  getSummary(): { gradeLabel: string; genreText: string; focusMode: boolean; stretchMode: boolean };
}

export function createSettingsModal(opts: SettingsModalOptions): SettingsModal {
  const modal = document.getElementById('settings-modal') as HTMLElement;
  const settingsBtn = document.getElementById('settings-btn') as HTMLButtonElement;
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

  function load(): void {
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
  }
  const currentGenre = (): string => joinGenre([...weakSel, ...funSel]);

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
          opts.onCourseChange();
        }
        renderCourses();
        renderChips();
        opts.onChange();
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
        opts.onChange();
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
        opts.onChange();
      });
      (FUN_GENRES.includes(g) ? funBox : chipBox).appendChild(b);
    }
  }

  revengeBtn.addEventListener('click', () => {
    revengeMode = !revengeMode;
    renderRevenge();
  });
  examBtn.addEventListener('click', () => {
    examOn = !examOn;
    renderExam();
    opts.onChange();
  });
  stretchBtn.addEventListener('click', () => {
    stretchMode = !stretchMode;
    renderStretch();
    opts.onChange();
  });
  focusBtn.addEventListener('click', () => {
    focusMode = !focusMode;
    renderFocus();
    opts.onChange();
  });

  // モーダル内の操作はゲーム入力（ステージのドラッグ判定・ポインタ捕捉）へ渡さない（タッチスクロールを妨げないため）
  modal.addEventListener('pointerdown', (e) => e.stopPropagation());
  const close = (): void => modal.classList.add('hidden');
  settingsBtn.addEventListener('click', () => modal.classList.remove('hidden'));
  (document.getElementById('settings-x') as HTMLButtonElement).addEventListener('click', close);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) close();
  });

  load();

  return {
    load,
    renderChips,
    renderCourses,
    close,
    getCourse: () => course,
    getGenre: currentGenre,
    getFocusMode: () => focusMode,
    getRevengeMode: () => revengeMode,
    getAdvanced: () => ({ examMode: examOn ? availableExamMode(course) : 'none', examTier, stretchMode }),
    getSummary: () => {
      const exam = examOn ? availableExamMode(course) : 'none';
      const tier = TIER_LABELS.find((t) => t.id === examTier)?.label ?? '';
      const gradeLabel = exam === 'none' ? COURSES[course].label : `${COURSES[course].label}(${EXAM_NAMES[exam].short}・${tier})`;
      return { gradeLabel, genreText: genreLabel(course, currentGenre()).label, focusMode, stretchMode };
    },
  };
}
