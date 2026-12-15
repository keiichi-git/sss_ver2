// 保存データの構造操作と検証（純粋 TS。localStorage は storage/ 側）。
import type { CourseId, Difficulty, LastSelection, PlayResult, Question, RevengeEntry, SaveData, SaveSlot, GateRecord } from './types';
import { MAX_REVENGE_PER_COURSE } from './types';
import { updateRevengePool } from './revenge';
import { ALL_STAGES } from '../data/worlds';

/** v1 マイグレーション時・初期選択の既定ステージ（中世 Stage 1） */
export const DEFAULT_STAGE_ID = 'medieval-1';
const COURSE_IDS: CourseId[] = ['elem4', 'jr3'];

export const SAVE_SLOT_COUNT = 5;
export const DEFAULT_PLAYER_NAME = 'リーダー';
export const MAX_NAME_LENGTH = 10;

const emptyRevenge = (): SaveSlot['revengePool'] => ({ elem4: [], jr3: [] });
const emptyCleared = (): SaveSlot['clearedStages'] => ({ elem4: [], jr3: [] });

/** 名前を整える（前後空白除去・最大文字数・空ならデフォルト名） */
export function normalizeName(name: unknown): string {
  const t = typeof name === 'string' ? [...name.trim()].slice(0, MAX_NAME_LENGTH).join('') : '';
  return t === '' ? DEFAULT_PLAYER_NAME : t;
}

export function emptySlot(name: string = DEFAULT_PLAYER_NAME): SaveSlot {
  return { name: normalizeName(name), lastSelection: null, clearedStages: emptyCleared(), history: {}, revengePool: emptyRevenge() };
}

function fromSlots(slots: (SaveSlot | null)[], activeSlot: number): SaveData {
  const arr: (SaveSlot | null)[] = Array.from({ length: SAVE_SLOT_COUNT }, (_, i) => slots[i] ?? null);
  let active = Number.isInteger(activeSlot) ? activeSlot : 0;
  if (active < 0 || active >= SAVE_SLOT_COUNT || arr[active] === null) {
    active = arr.findIndex((x) => x !== null);
    if (active < 0) {
      arr[0] = emptySlot();
      active = 0;
    }
  }
  return { schemaVersion: 4, activeSlot: active, slots: arr };
}

export function emptySave(): SaveData {
  return fromSlots([emptySlot()], 0);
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

/** 1 枠分（v1/v2/v3 共通の形）を検証して SaveSlot へ。不正なら null。 */
function parseSlot(data: Record<string, unknown>, name: string, hasCleared: boolean): SaveSlot | null {
  let lastSelection: LastSelection | null = null;
  if (data.lastSelection !== null && data.lastSelection !== undefined) {
    const ls = data.lastSelection;
    if (!isObj(ls) || !isCourse(ls.course) || typeof ls.genre !== 'string') return null;
    const stageId = typeof ls.stageId === 'string' && ls.stageId !== '' ? ls.stageId : DEFAULT_STAGE_ID;
    lastSelection = {
      course: ls.course,
      genre: ls.genre,
      stageId,
      focusMode: ls.focusMode === true,
      revengeMode: ls.revengeMode !== false,
    };
  }

  const clearedStages = emptyCleared();
  if (hasCleared && data.clearedStages !== undefined) {
    if (!isObj(data.clearedStages)) return null;
    for (const c of COURSE_IDS) {
      const list = data.clearedStages[c];
      if (list === undefined) continue;
      if (!Array.isArray(list) || !list.every((x) => typeof x === 'string')) return null;
      clearedStages[c] = [...new Set(list as string[])];
    }
  }

  const history: SaveSlot['history'] = {};
  if (data.history !== undefined) {
    if (!isObj(data.history)) return null;
    for (const [key, entry] of Object.entries(data.history)) {
      if (!isCourse(key)) continue;
      if (!isObj(entry)) return null;
      const latest = entry.latest ?? null;
      const previous = entry.previous ?? null;
      if (latest !== null && !isPlayResult(latest)) return null;
      if (previous !== null && !isPlayResult(previous)) return null;
      history[key] = { latest, previous };
    }
  }
  return { name: normalizeName(name), lastSelection, clearedStages, history, revengePool: parseRevengePool(data.revengePool) };
}

const isDiff = (v: unknown): v is Difficulty => v === 'normal' || v === 'hard';

/** リベンジ記録を検証して取り込む。壊れた要素だけ捨て、全体は落とさない（v1〜v3 は空） */
function parseRevengePool(raw: unknown): SaveSlot['revengePool'] {
  const out = emptyRevenge();
  if (!isObj(raw)) return out;
  for (const c of COURSE_IDS) {
    const list = raw[c];
    if (!Array.isArray(list)) continue;
    const seen = new Set<string>();
    const entries: RevengeEntry[] = [];
    for (const e of list) {
      if (!isObj(e) || typeof e.id !== 'string' || typeof e.subject !== 'string' || typeof e.topic !== 'string') continue;
      if (!isDiff(e.difficulty) || !isNum(e.missedAt) || seen.has(e.id)) continue;
      const entry: RevengeEntry = { id: e.id, subject: e.subject, topic: e.topic, difficulty: e.difficulty, missedAt: e.missedAt };
      if (e.snapshot !== undefined) {
        const sn = e.snapshot;
        if (!isObj(sn) || typeof sn.prompt !== 'string' || typeof sn.correct !== 'string') continue;
        if (!Array.isArray(sn.distractors) || !sn.distractors.every((d) => typeof d === 'string')) continue;
        entry.snapshot = { prompt: sn.prompt, correct: sn.correct, distractors: sn.distractors as string[] };
      }
      seen.add(e.id);
      entries.push(entry);
    }
    out[c] = entries.sort((a, b) => a.missedAt - b.missedAt).slice(-MAX_REVENGE_PER_COURSE);
  }
  return out;
}

/** 生文字列を安全に SaveData（v4・5 枠）へ。v1/v2 は枠 0 へ、v3 は各枠をそのまま v4 へ移行。不正は emptySave。例外を投げない。 */
export function parseSave(raw: string | null): SaveData {
  if (raw === null) return emptySave();
  try {
    const data: unknown = JSON.parse(raw);
    if (!isObj(data)) return emptySave();
    if (data.schemaVersion === 1 || data.schemaVersion === 2) {
      const slot = parseSlot(data, DEFAULT_PLAYER_NAME, data.schemaVersion === 2);
      return slot ? fromSlots([slot], 0) : emptySave();
    }
    if ((data.schemaVersion !== 3 && data.schemaVersion !== 4) || !Array.isArray(data.slots)) return emptySave();
    const slots: (SaveSlot | null)[] = [];
    for (let i = 0; i < SAVE_SLOT_COUNT; i++) {
      const raw = data.slots[i];
      if (!isObj(raw)) {
        slots.push(null);
        continue;
      }
      slots.push(parseSlot(raw, typeof raw.name === 'string' ? raw.name : '', true));
    }
    return fromSlots(slots, isNum(data.activeSlot) ? data.activeSlot : 0);
  } catch {
    return emptySave();
  }
}

// ---- 枠の操作 ----
export function getActiveSlot(save: SaveData): SaveSlot {
  return save.slots[save.activeSlot] ?? emptySlot();
}

export function getPlayerName(save: SaveData): string {
  return getActiveSlot(save).name;
}

function withActive(save: SaveData, fn: (s: SaveSlot) => SaveSlot): SaveData {
  const slots = [...save.slots];
  slots[save.activeSlot] = fn(getActiveSlot(save));
  return { ...save, slots };
}

export function setActiveSlot(save: SaveData, index: number): SaveData {
  if (!Number.isInteger(index) || index < 0 || index >= SAVE_SLOT_COUNT || save.slots[index] === null) return save;
  return { ...save, activeSlot: index };
}

/** 空き枠に新規作成して切り替える。既に使用中・範囲外なら変更なし。 */
export function createSlot(save: SaveData, index: number, name: string = DEFAULT_PLAYER_NAME): SaveData {
  if (!Number.isInteger(index) || index < 0 || index >= SAVE_SLOT_COUNT || save.slots[index] !== null) return save;
  const slots = [...save.slots];
  slots[index] = emptySlot(name);
  return { ...save, slots, activeSlot: index };
}

export function renameSlot(save: SaveData, index: number, name: string): SaveData {
  const cur = save.slots[index];
  if (!cur) return save;
  const slots = [...save.slots];
  slots[index] = { ...cur, name: normalizeName(name) };
  return { ...save, slots };
}

/** 枠を削除。アクティブ枠なら他の枠へ。全部消えたら枠 0 を初期生成。 */
export function deleteSlot(save: SaveData, index: number): SaveData {
  if (!Number.isInteger(index) || index < 0 || index >= SAVE_SLOT_COUNT || save.slots[index] === null) return save;
  const slots = [...save.slots];
  slots[index] = null;
  return fromSlots(slots, save.activeSlot);
}

/** その枠のクリア王冠数（全コース合計） */
export function slotCrownCount(slot: SaveSlot): number {
  return COURSE_IDS.reduce((n, c) => n + (slot.clearedStages[c]?.length ?? 0), 0);
}

/** そのコースの latest を previous に繰り下げ、result を latest にした新しい SaveData */
export function recordPlay(save: SaveData, result: PlayResult): SaveData {
  return withActive(save, (slot) => {
    const cur = slot.history[result.course];
    return {
      ...slot,
      history: { ...slot.history, [result.course]: { latest: result, previous: cur?.latest ?? null } },
    };
  });
}

export function setLastSelection(
  save: SaveData,
  course: CourseId,
  genre: string,
  stageId: string,
  focusMode: boolean = false,
  revengeMode: boolean = true,
): SaveData {
  return withActive(save, (slot) => ({ ...slot, lastSelection: { course, genre, stageId, focusMode, revengeMode } }));
}

/** アクティブ枠のリベンジ記録を今回のプレイ記録で更新（間違い追加・正解で卒業）。OFF 中でも呼ぶ。 */
export function applyRevengeRecords(
  save: SaveData,
  course: CourseId,
  records: readonly GateRecord[],
  bankQuestions?: readonly Question[],
  now: number = Date.now(),
): SaveData {
  return withActive(save, (slot) => ({
    ...slot,
    revengePool: { ...slot.revengePool, [course]: updateRevengePool(slot.revengePool[course] ?? [], records, bankQuestions, now) },
  }));
}

export function getRevengePool(save: SaveData, course: CourseId): RevengeEntry[] {
  return getActiveSlot(save).revengePool[course] ?? [];
}

/** ステージクリアを記録（重複なし）。コース別。 */
export function markStageCleared(save: SaveData, course: CourseId, stageId: string): SaveData {
  const cur = getActiveSlot(save).clearedStages[course] ?? [];
  if (cur.includes(stageId)) return save;
  return withActive(save, (slot) => ({
    ...slot,
    clearedStages: { ...slot.clearedStages, [course]: [...cur, stageId] },
  }));
}

export function isStageCleared(save: SaveData, course: CourseId, stageId: string): boolean {
  return (getActiveSlot(save).clearedStages[course] ?? []).includes(stageId);
}

/** 最初の未クリアステージ ID。全クリアなら最終ステージ。stageIds は並び順（ALL_STAGES の id 列）。 */
export function nextUnclearedStage(save: SaveData, course: CourseId): string {
  const ids = ALL_STAGES.map((s) => s.id);
  return ids.find((id) => !isStageCleared(save, course, id)) ?? ids[ids.length - 1];
}

/** 直前に保存された latest（recordPlay の前に呼ぶと「前回」になる） */
export function getPrevious(save: SaveData, course: CourseId): PlayResult | null {
  return getActiveSlot(save).history[course]?.latest ?? null;
}
