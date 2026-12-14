// 保存データの構造操作と検証（純粋 TS。localStorage は storage/ 側）。
import type { CourseId, PlayResult, SaveData } from './types';
import { ALL_STAGES } from '../data/worlds';

/** v1 マイグレーション時・初期選択の既定ステージ（中世 Stage 1） */
export const DEFAULT_STAGE_ID = 'medieval-1';
const COURSE_IDS: CourseId[] = ['elem4', 'jr3'];

const emptyCleared = (): SaveData['clearedStages'] => ({ elem4: [], jr3: [] });

export function emptySave(): SaveData {
  return { schemaVersion: 2, lastSelection: null, clearedStages: emptyCleared(), history: {} };
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isCourse = (v: unknown): v is CourseId => v === 'elem4' || v === 'jr3';
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

function isPlayResult(v: unknown): v is PlayResult {
  if (!isObj(v)) return false;
  if (!isCourse(v.course) || typeof v.genre !== 'string') return false;
  if (!isNum(v.playedAt) || typeof v.cleared !== 'boolean') return false;
  if (v.rank !== 'S' && v.rank !== 'A' && v.rank !== 'B' && v.rank !== 'C') return false;
  if (!isNum(v.remaining) || !isNum(v.maxCombo) || !isNum(v.asked) || !isNum(v.correct)) return false;
  if (!isNum(v.accuracy) || !Array.isArray(v.subjects)) return false;
  return v.subjects.every(
    (s) => isObj(s) && typeof s.subject === 'string' && isNum(s.asked) && isNum(s.correct),
  );
}

/** 生文字列を安全に SaveData へ。v1 は v2 へ移行。不正・不一致は emptySave。例外を投げない。 */
export function parseSave(raw: string | null): SaveData {
  if (raw === null) return emptySave();
  try {
    const data: unknown = JSON.parse(raw);
    if (!isObj(data) || (data.schemaVersion !== 1 && data.schemaVersion !== 2)) return emptySave();
    const v2 = data.schemaVersion === 2;

    let lastSelection: SaveData['lastSelection'] = null;
    if (data.lastSelection !== null && data.lastSelection !== undefined) {
      const ls = data.lastSelection;
      if (!isObj(ls) || !isCourse(ls.course) || typeof ls.genre !== 'string') return emptySave();
      const stageId = typeof ls.stageId === 'string' && ls.stageId !== '' ? ls.stageId : DEFAULT_STAGE_ID;
      lastSelection = { course: ls.course, genre: ls.genre, stageId };
    }

    const clearedStages = emptyCleared();
    if (v2 && data.clearedStages !== undefined) {
      if (!isObj(data.clearedStages)) return emptySave();
      for (const c of COURSE_IDS) {
        const list = data.clearedStages[c];
        if (list === undefined) continue;
        if (!Array.isArray(list) || !list.every((x) => typeof x === 'string')) return emptySave();
        clearedStages[c] = [...new Set(list as string[])];
      }
    }

    const history: SaveData['history'] = {};
    if (data.history !== undefined) {
      if (!isObj(data.history)) return emptySave();
      for (const [key, entry] of Object.entries(data.history)) {
        if (!isCourse(key)) continue;
        if (!isObj(entry)) return emptySave();
        const latest = entry.latest ?? null;
        const previous = entry.previous ?? null;
        if (latest !== null && !isPlayResult(latest)) return emptySave();
        if (previous !== null && !isPlayResult(previous)) return emptySave();
        history[key] = { latest, previous };
      }
    }
    return { schemaVersion: 2, lastSelection, clearedStages, history };
  } catch {
    return emptySave();
  }
}

/** そのコースの latest を previous に繰り下げ、result を latest にした新しい SaveData */
export function recordPlay(save: SaveData, result: PlayResult): SaveData {
  const cur = save.history[result.course];
  return {
    ...save,
    history: {
      ...save.history,
      [result.course]: { latest: result, previous: cur?.latest ?? null },
    },
  };
}

export function setLastSelection(
  save: SaveData,
  course: CourseId,
  genre: string,
  stageId: string,
): SaveData {
  return { ...save, lastSelection: { course, genre, stageId } };
}

/** ステージクリアを記録（重複なし）。コース別。 */
export function markStageCleared(save: SaveData, course: CourseId, stageId: string): SaveData {
  const cur = save.clearedStages[course] ?? [];
  if (cur.includes(stageId)) return save;
  return { ...save, clearedStages: { ...save.clearedStages, [course]: [...cur, stageId] } };
}

export function isStageCleared(save: SaveData, course: CourseId, stageId: string): boolean {
  return (save.clearedStages[course] ?? []).includes(stageId);
}

/** 最初の未クリアステージ ID。全クリアなら最終ステージ。stageIds は並び順（ALL_STAGES の id 列）。 */
export function nextUnclearedStage(save: SaveData, course: CourseId): string {
  const ids = ALL_STAGES.map((s) => s.id);
  return ids.find((id) => !isStageCleared(save, course, id)) ?? ids[ids.length - 1];
}

/** 直前に保存された latest（recordPlay の前に呼ぶと「前回」になる） */
export function getPrevious(save: SaveData, course: CourseId): PlayResult | null {
  return save.history[course]?.latest ?? null;
}
