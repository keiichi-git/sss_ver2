// 保存データの構造操作と検証（純粋 TS。localStorage は storage/ 側）。
import type { CourseId, PlayResult, SaveData } from './types';

export function emptySave(): SaveData {
  return { schemaVersion: 1, lastSelection: null, history: {} };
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

/** 生文字列を安全に SaveData へ。不正・不一致は emptySave。例外を投げない。 */
export function parseSave(raw: string | null): SaveData {
  if (raw === null) return emptySave();
  try {
    const data: unknown = JSON.parse(raw);
    if (!isObj(data) || data.schemaVersion !== 1) return emptySave();

    let lastSelection: SaveData['lastSelection'] = null;
    if (data.lastSelection !== null && data.lastSelection !== undefined) {
      const ls = data.lastSelection;
      if (!isObj(ls) || !isCourse(ls.course) || typeof ls.genre !== 'string') return emptySave();
      lastSelection = { course: ls.course, genre: ls.genre };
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
    return { schemaVersion: 1, lastSelection, history };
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

export function setLastSelection(save: SaveData, course: CourseId, genre: string): SaveData {
  return { ...save, lastSelection: { course, genre } };
}

/** 直前に保存された latest（recordPlay の前に呼ぶと「前回」になる） */
export function getPrevious(save: SaveData, course: CourseId): PlayResult | null {
  return save.history[course]?.latest ?? null;
}
