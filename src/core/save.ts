// 保存データの構造操作と検証（純粋 TS。localStorage は storage/ 側）。
import type { BossDexEntry, PlayCounters, PlayerRewards, PlayerStats, Rank, CourseId, Difficulty, ExamMode, ExamTier, LastSelection, PlayResult, Question, RevengeEntry, SaveData, SaveSlot, GateRecord, DailyMissionState } from './types';
import { MAX_REVENGE_PER_COURSE } from './types';
import { COURSE_IDS, migrateCourseId } from './grades';
import { updateRevengePool } from './revenge';
import { applyEndlessStreak, applyPlayToStats, emptyStats } from './stats';
import { normalizeDaily } from './dailyMissions';
import { markBossesSeen, markLoreSeen } from './progression';
import { ALL_STAGES } from '../data/worlds';

/** v1 マイグレーション時・初期選択の既定ステージ（中世 Stage 1） */
export const DEFAULT_STAGE_ID = 'medieval-1';

export const SAVE_SLOT_COUNT = 5;
export const DEFAULT_PLAYER_NAME = 'リーダー';
/** 新しく付ける名前の最大文字数（スマホのタイトル画面で称号つきでも「…」にならない上限・実測 6 字） */
export const MAX_NAME_LENGTH = 6;
/** 旧仕様（10 字）で登録済みの名前は読み込み時に切らない */
const LEGACY_MAX_NAME_LENGTH = 10;

const emptyByCourse = (): Record<CourseId, never[]> =>
  Object.fromEntries(COURSE_IDS.map((c) => [c, []])) as unknown as Record<CourseId, never[]>;
const emptyRevenge = (): SaveSlot['revengePool'] => emptyByCourse();
const emptyCleared = (): SaveSlot['clearedStages'] => emptyByCourse();

/** 名前を整える（前後空白除去・最大文字数・空ならデフォルト名） */
export function normalizeName(name: unknown, maxLength: number = MAX_NAME_LENGTH): string {
  const t = typeof name === 'string' ? [...name.trim()].slice(0, maxLength).join('') : '';
  return t === '' ? DEFAULT_PLAYER_NAME : t;
}

/** 保存済みの名前を復元する（旧仕様の長い名前はそのまま残す） */
const restoreName = (name: unknown): string => normalizeName(name, LEGACY_MAX_NAME_LENGTH);

export function emptySlot(name: string = DEFAULT_PLAYER_NAME): SaveSlot {
  return {
    name: normalizeName(name),
    lastSelection: null,
    clearedStages: emptyCleared(),
    history: {},
    revengePool: emptyRevenge(),
    stats: emptyStats(),
    bossDex: {},
    rewards: { equippedSkin: 'default', equippedTitle: null, seenUnlocks: [] },
    items: {},
    equippedItem: null,
    activeDebuff: null,
  };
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
  return { schemaVersion: 6, activeSlot: active, slots: arr };
}

export function emptySave(): SaveData {
  return fromSlots([emptySlot()], 0);
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

function isPlayResult(v: unknown): v is PlayResult {
  if (!isObj(v)) return false;
  if (migrateCourseId(v.course) === null || typeof v.genre !== 'string') return false;
  if (!isNum(v.playedAt) || typeof v.cleared !== 'boolean') return false;
  if (v.rank !== 'S' && v.rank !== 'A' && v.rank !== 'B' && v.rank !== 'C') return false;
  if (!isNum(v.remaining) || !isNum(v.maxCombo) || !isNum(v.asked) || !isNum(v.correct)) return false;
  if (!isNum(v.accuracy) || !Array.isArray(v.subjects)) return false;
  return v.subjects.every(
    (s) => isObj(s) && typeof s.subject === 'string' && isNum(s.asked) && isNum(s.correct),
  );
}

/** 受験・背伸びの設定。既定値（none / std / false）は省略して保存する（読む側は未設定＝既定扱い） */
const advFields = (examMode: ExamMode, examTier: ExamTier, stretchMode: boolean): Partial<LastSelection> => ({
  ...(examMode !== 'none' ? { examMode } : {}),
  ...(examTier !== 'std' ? { examTier } : {}),
  ...(stretchMode ? { stretchMode } : {}),
});

const withCourse = (r: PlayResult, course: CourseId): PlayResult => (r.course === course ? r : { ...r, course });

/** 1 枠分（v1/v2/v3 共通の形）を検証して SaveSlot へ。不正なら null。 */
function parseSlot(data: Record<string, unknown>, name: string, hasCleared: boolean): SaveSlot | null {
  let lastSelection: LastSelection | null = null;
  if (data.lastSelection !== null && data.lastSelection !== undefined) {
    const ls = data.lastSelection;
    const lsCourse = isObj(ls) ? migrateCourseId(ls.course) : null;
    if (!isObj(ls) || lsCourse === null || typeof ls.genre !== 'string') return null;
    const stageId = typeof ls.stageId === 'string' && ls.stageId !== '' ? ls.stageId : DEFAULT_STAGE_ID;
    lastSelection = {
      course: lsCourse,
      genre: ls.genre,
      stageId,
      focusMode: ls.focusMode === true,
      revengeMode: ls.revengeMode !== false,
      ...advFields(
        ls.examMode === 'junior' || ls.examMode === 'high' ? ls.examMode : 'none',
        ls.examTier === 'mid' || ls.examTier === 'top' ? ls.examTier : 'std',
        ls.stretchMode === true,
      ),
    };
  }

  const clearedStages = emptyCleared();
  if (hasCleared && data.clearedStages !== undefined) {
    if (!isObj(data.clearedStages)) return null;
    for (const [key, list] of Object.entries(data.clearedStages)) {
      const c = migrateCourseId(key);
      if (c === null) continue;
      if (!Array.isArray(list) || !list.every((x) => typeof x === 'string')) return null;
      clearedStages[c] = [...new Set([...clearedStages[c], ...(list as string[])])];
    }
  }

  const history: SaveSlot['history'] = {};
  if (data.history !== undefined) {
    if (!isObj(data.history)) return null;
    for (const [key, entry] of Object.entries(data.history)) {
      const hc = migrateCourseId(key);
      if (hc === null) continue;
      if (!isObj(entry)) return null;
      const latest = entry.latest ?? null;
      const previous = entry.previous ?? null;
      if (latest !== null && !isPlayResult(latest)) return null;
      if (previous !== null && !isPlayResult(previous)) return null;
      history[hc] = { latest: latest && withCourse(latest, hc), previous: previous && withCourse(previous, hc) };
    }
  }
  return {
    name: restoreName(name),
    lastSelection,
    clearedStages,
    history,
    revengePool: parseRevengePool(data.revengePool),
    stats: parseStats(data.stats),
    bossDex: parseBossDex(data.bossDex, clearedStages),
    rewards: parseRewards(data.rewards),
    items: parseItems(data.items),
    equippedItem: typeof data.equippedItem === 'string' ? data.equippedItem : null,
    activeDebuff: parseDebuff(data.activeDebuff),
    ...(isObj(data.daily) && typeof data.daily.date === 'string' ? { daily: normalizeDaily(data.daily, data.daily.date) } : {}),
  };
}

const nonNeg = (v: unknown, d = 0): number => (isNum(v) && v >= 0 ? Math.floor(v) : d);

/** 累計戦績。壊れたフィールドだけ既定値へ（旧バージョンのデータは全部 0） */
function parseStats(raw: unknown): PlayerStats {
  const base = emptyStats();
  if (!isObj(raw)) return base;
  const subjectStats: PlayerStats['subjectStats'] = {};
  if (isObj(raw.subjectStats)) {
    for (const [k, v] of Object.entries(raw.subjectStats)) {
      if (isObj(v) && isNum(v.asked) && isNum(v.correct) && v.asked >= 0 && v.correct >= 0) {
        subjectStats[k] = { asked: Math.floor(v.asked), correct: Math.floor(v.correct) };
      }
    }
  }
  return {
    plays: nonNeg(raw.plays),
    wins: nonNeg(raw.wins),
    totalCorrect: nonNeg(raw.totalCorrect),
    totalAsked: nonNeg(raw.totalAsked),
    maxCrowd: nonNeg(raw.maxCrowd),
    maxCombo: nonNeg(raw.maxCombo),
    feverCount: nonNeg(raw.feverCount),
    weaknessWins: nonNeg(raw.weaknessWins),
    revengeWins: nonNeg(raw.revengeWins),
    criticalWins: nonNeg(raw.criticalWins),
    endlessBestStreak: nonNeg(raw.endlessBestStreak),
    ...(raw.dailyAllClears !== undefined ? { dailyAllClears: nonNeg(raw.dailyAllClears) } : {}),
    subjectStats,
  };
}

const isRank = (v: unknown): v is Rank => v === 'S' || v === 'A' || v === 'B' || v === 'C';

/** ボス図鑑。v6 未満（raw 不在）は、クリア済みステージのボスを defeats:1 で自動初期化する */
function parseBossDex(raw: unknown, cleared: SaveSlot['clearedStages']): Record<string, BossDexEntry> {
  const out: Record<string, BossDexEntry> = {};
  if (isObj(raw)) {
    for (const [id, v] of Object.entries(raw)) {
      if (!isObj(v)) continue;
      const e: BossDexEntry = { defeats: nonNeg(v.defeats), bestRank: isRank(v.bestRank) ? v.bestRank : null, bestRemaining: nonNeg(v.bestRemaining) };
      if (v.seenLore === true) e.seenLore = true;
      out[id] = e;
    }
    return out;
  }
  const clearedIds = new Set<string>();
  for (const c of COURSE_IDS) for (const id of cleared[c] ?? []) clearedIds.add(id);
  for (const st of ALL_STAGES) {
    if (clearedIds.has(st.id)) out[st.boss.id] = { defeats: 1, bestRank: null, bestRemaining: 0 };
  }
  return out;
}

function parseRewards(raw: unknown): PlayerRewards {
  const r = isObj(raw) ? raw : {};
  return {
    equippedSkin: typeof r.equippedSkin === 'string' && r.equippedSkin !== '' ? r.equippedSkin : 'default',
    equippedTitle: typeof r.equippedTitle === 'string' ? r.equippedTitle : null,
    seenUnlocks: Array.isArray(r.seenUnlocks) ? [...new Set(r.seenUnlocks.filter((x): x is string => typeof x === 'string'))] : [],
  };
}

function parseItems(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!isObj(raw)) return out;
  for (const [k, v] of Object.entries(raw)) if (isNum(v) && v > 0) out[k] = Math.floor(v);
  return out;
}

function parseDebuff(raw: unknown): SaveSlot['activeDebuff'] {
  if (!isObj(raw) || typeof raw.kind !== 'string') return null;
  return typeof raw.sourceBossId === 'string' ? { kind: raw.kind, sourceBossId: raw.sourceBossId } : { kind: raw.kind };
}

const isDiff = (v: unknown): v is Difficulty => v === 'normal' || v === 'hard';

/** リベンジ記録を検証して取り込む。壊れた要素だけ捨て、全体は落とさない（v1〜v3 は空） */
function parseRevengePool(raw: unknown): SaveSlot['revengePool'] {
  const out = emptyRevenge();
  if (!isObj(raw)) return out;
  for (const [key, list] of Object.entries(raw)) {
    const c = migrateCourseId(key);
    if (c === null || !Array.isArray(list)) continue;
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
    out[c] = [...out[c], ...entries].sort((a, b) => a.missedAt - b.missedAt).slice(-MAX_REVENGE_PER_COURSE);
  }
  return out;
}

/** 生文字列を安全に SaveData（v6・5 枠）へ。v1/v2 は枠 0 へ、v3〜v5 は各枠をそのまま v6 へ移行（elem4→e4, jr3→j3）。不正は emptySave。例外を投げない。 */
export function parseSave(raw: string | null): SaveData {
  if (raw === null) return emptySave();
  try {
    const data: unknown = JSON.parse(raw);
    if (!isObj(data)) return emptySave();
    if (data.schemaVersion === 1 || data.schemaVersion === 2) {
      const slot = parseSlot(data, DEFAULT_PLAYER_NAME, data.schemaVersion === 2);
      return slot ? fromSlots([slot], 0) : emptySave();
    }
    if ((data.schemaVersion !== 3 && data.schemaVersion !== 4 && data.schemaVersion !== 5 && data.schemaVersion !== 6) || !Array.isArray(data.slots)) return emptySave();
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

/** アクティブ枠の累計戦績を書き換える */
export function withStats(save: SaveData, fn: (s: PlayerStats) => PlayerStats): SaveData {
  return withActive(save, (slot) => ({ ...slot, stats: fn(slot.stats) }));
}

/** アクティブ枠の今日のミッション状態（別の日付・未設定は当日の初期状態） */
export function getDaily(save: SaveData, date: string): DailyMissionState {
  return normalizeDaily(getActiveSlot(save).daily, date);
}

export function setDaily(save: SaveData, daily: DailyMissionState): SaveData {
  return withActive(save, (s) => ({ ...s, daily }));
}

/** タイトルのオーバーレイを確認済みにする */
export function markDailyBannerSeen(save: SaveData, date: string): SaveData {
  return setDaily(save, { ...getDaily(save, date), seenBanner: true });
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

/** その枠のクリア王冠数（全学年を通してクリアしたステージ ID の重複なし数） */
export function slotCrownCount(slot: SaveSlot): number {
  const unique = new Set<string>();
  for (const c of COURSE_IDS) {
    for (const id of slot.clearedStages[c] ?? []) unique.add(id);
  }
  return unique.size;
}

/** 1 プレイ終了時に累計戦績・ボス図鑑を更新（アクティブ枠） */
export function applyPlayStats(
  save: SaveData,
  result: PlayResult,
  extras: { counters?: PlayCounters; revengeWins?: number; bossId?: string | null } = {},
): SaveData {
  return withActive(save, (slot) => {
    const r = applyPlayToStats(slot.stats, slot.bossDex, result, extras);
    return { ...slot, stats: r.stats, bossDex: r.bossDex };
  });
}

/** エンドレスの連覇数を記録（自己ベストを更新するときだけ値が変わる） */
export function recordEndlessStreak(save: SaveData, streak: number): SaveData {
  return withActive(save, (slot) => {
    const stats = applyEndlessStreak(slot.stats, streak);
    return stats === slot.stats ? slot : { ...slot, stats };
  });
}

/** 図鑑を開いた：撃破済みボスを確認済みに（NEW バッジ消し） */
export function markBossDexSeen(save: SaveData): SaveData {
  return withActive(save, markBossesSeen);
}

/** 裏話を読んだ */
export function markBossLoreSeen(save: SaveData, bossId: string): SaveData {
  return withActive(save, (slot) => markLoreSeen(slot, bossId));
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
  adv?: { examMode?: ExamMode; examTier?: ExamTier; stretchMode?: boolean },
): SaveData {
  return withActive(save, (slot) => ({
    ...slot,
    lastSelection: {
      course,
      genre,
      stageId,
      focusMode,
      revengeMode,
      ...advFields(adv?.examMode ?? 'none', adv?.examTier ?? 'std', adv?.stretchMode ?? false),
    },
  }));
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
