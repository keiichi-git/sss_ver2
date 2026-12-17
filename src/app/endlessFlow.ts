// エンドレス連戦の進行制御（ウェーブ遷移・凱旋・撤退・精鋭引き継ぎ）。main.ts から切り出し。
// 描画・UI・セーブへのアクセスは deps 経由で受け取り、main 側の状態（save / current / running）は触らず委譲する。
import { WORLDS, ALL_STAGES, worldOfStage } from '../data/worlds';
import { isWorldUnlocked } from '../core/progression';
import { applyDebuffToLayout, forcesStretch } from '../core/debuffs';
import type { RoundSetup } from '../core/roundSetup';
import { buildQuestionSet } from '../core/questions';
import { carryOverCrowd, createEndlessWave, endlessStageFor, streakAtEnd } from '../core/endless';
import { ENDLESS_LAYOUT } from '../core/types';
import type { CourseId, ExamMode, ExamTier, GameState, QuestionBank, SaveData, StageDef } from '../core/types';
import type { ItemId } from '../data/items';
import { compareResults, summarizeGame } from '../core/history';
import { getActiveSlot, getPlayerName, getRevengePool, recordEndlessStreak } from '../core/save';
import { equippedTitleLabel } from '../core/rewards';
import { hasNewRewards, rewardIdSet, stageOf, type PlayOutcome } from '../core/playOutcome';
import { createWaveModal, type WaveModal } from '../ui/waveModal';
import type { ResultData } from '../ui/result';

/** プレイ中の選択（main.ts の current と同形） */
export interface CurrentSelection {
  course: CourseId;
  genre: string;
  stageId: string;
  focusMode: boolean;
  revengeMode: boolean;
  examMode: ExamMode;
  examTier: ExamTier;
  stretchMode: boolean;
}

export interface EndlessRun {
  wave: number;
  prev: GameState | null;
  recentIds: string[];
  weakness: string;
  got: string[];
}

export interface EndlessDeps {
  getSave(): SaveData;
  setSave(s: SaveData): void;
  writeSave(): void;
  getCurrent(): CurrentSelection | null;
  getBank(): QuestionBank;
  isRunning(): boolean;
  setRunning(v: boolean): void;
  roundSetup(stage: StageDef): RoundSetup;
  applyItemAtStart(state: GameState, itemId: ItemId | null): GameState;
  applyWorldTheme(w: (typeof WORLDS)[number]): void;
  hud: { show(stage: StageDef): void; hide(): void };
  scene: { currentState(): GameState | null; resize(): void; start(s: GameState, stage: StageDef, name: string): void; stop(): void };
  backdropResize(): void;
  jingle(kind: 'win' | 'lose', rank: 'S' | 'A' | 'B' | 'C'): void;
  showResult(input: ResultData): void;
  /** 開始時刻（lastTime）をリセット */
  resetClock(): void;
}

/** エンドレスで戦う順：解放済みの時代のボスが順に連なる（古代が解放済みなら中世→古代のオールスター） */
export const endlessStagesFor = (save: SaveData): StageDef[] =>
  WORLDS.filter((w) => isWorldUnlocked(getActiveSlot(save), w, ALL_STAGES)).flatMap((w) => w.stages);

export function createEndlessFlow(d: EndlessDeps) {
  let run: EndlessRun | null = null;
  let lastWaveState: GameState | null = null;
  let lastPersisted: PlayOutcome | null = null;
  const stages = (): StageDef[] => endlessStagesFor(d.getSave());

  /** endlessRun.wave 戦目を開始（2 戦目以降は精鋭引き継ぎ） */
  function startWave(): void {
    const current = d.getCurrent();
    if (!run || !current) return;
    const stage = endlessStageFor(stages(), run.wave);
    const setup = d.roundSetup(stage);
    const layout = applyDebuffToLayout(ENDLESS_LAYOUT, setup.debuff);
    const questions = buildQuestionSet(current.course, current.genre, d.getBank(), Math.random, current.focusMode, getRevengePool(d.getSave(), current.course), current.revengeMode, {
      examMode: current.examMode,
      examTier: current.examTier,
      stretchMode: current.stretchMode,
      layout: applyDebuffToLayout(ENDLESS_LAYOUT, setup.debuff),
      avoidIds: run.recentIds,
      allStretch: forcesStretch(setup.debuff),
    });
    const state = d.applyItemAtStart(
      createEndlessWave(current.course, questions, stage, run.wave, current.genre, run.prev, run.recentIds, { debuff: setup.debuff, layout, partner: setup.partner, allies: setup.allies }),
      setup.itemId,
    );
    waveModal.hide();
    d.applyWorldTheme(worldOfStage(stage.id));
    d.hud.show(stage);
    d.scene.resize();
    d.scene.start(state, stage, getPlayerName(d.getSave()));
    d.setRunning(true);
    d.resetClock();
  }

  /** エンドレスを終えて結果を出す（凱旋・撤退・敗北すべて。そこまでの連覇数は没収しない） */
  function end(state: GameState, streak: number, triumph: boolean, persisted?: PlayOutcome): void {
    const before = getActiveSlot(d.getSave()).stats.endlessBestStreak;
    const rewardIdsBefore = persisted?.rewardIdsBefore ?? rewardIdSet(getActiveSlot(d.getSave()));
    d.setSave(recordEndlessStreak(d.getSave(), streak));
    d.writeSave();
    waveModal.hide();
    d.setRunning(false);
    d.scene.stop();
    d.hud.hide();
    const stage = stageOf(state.stageId);
    const playResult = persisted?.playResult ?? summarizeGame(state, d.getCurrent()?.genre ?? '', Date.now());
    const comparison = persisted?.comparison ?? compareResults(playResult, null);
    d.backdropResize();
    d.jingle(streak > 0 ? 'win' : 'lose', state.rank ?? playResult.rank);
    const save = d.getSave();
    const slotNow = getActiveSlot(save);
    d.showResult({
      state,
      result: playResult,
      comparison,
      stage,
      outcome: streak > 0 ? 'win' : 'lose',
      next: null,
      playerName: getPlayerName(save),
      title: equippedTitleLabel(slotNow),
      newRewards: hasNewRewards(slotNow, rewardIdsBefore),
      endless: { streak, newRecord: streak > before, triumph },
      gotItems: run?.got ?? [],
    });
  }

  const waveModal: WaveModal = createWaveModal({
    onNext: () => {
      if (!run) return;
      const st = lastWaveState;
      run = { ...run, wave: run.wave + 1, prev: st, recentIds: st?.endless?.recentIds ?? run.recentIds };
      startWave();
    },
    onEnd: () => {
      if (run && lastWaveState) end(lastWaveState, streakAtEnd(run.wave, true), true, lastPersisted ?? undefined);
    },
  });

  return {
    isActive: (): boolean => run !== null,
    /** 通常ステージ開始・タイトル復帰でエンドレス進行を破棄 */
    clear(): void {
      run = null;
    },
    hideWaveModal: (): void => waveModal.hide(),
    /** 1 戦目から開始（読み込み・選択保存は呼び出し側で済ませる） */
    begin(genre: string): void {
      run = { wave: 1, prev: null, recentIds: [], weakness: genre, got: [] };
      startWave();
    },
    firstStage: (): StageDef => endlessStageFor(stages(), 1),
    /** 🏳️ 撤退：その時点までの連覇数で安全に終了 */
    retreat(): void {
      const st = d.scene.currentState();
      if (!run || !st || !d.isRunning()) return;
      end(st, streakAtEnd(run.wave, false), false);
    },
    /** 1 戦終了の処理（エンドレス中のみ）。persist は main 側の persistPlay。扱ったら true */
    onFinish(state: GameState, outcome: 'win' | 'lose', persist: () => PlayOutcome): boolean {
      if (!run || !state.endless) return false;
      const p = persist();
      run.got = [...run.got, ...p.gotItems, ...p.daily.missions.map((m) => m.reward), ...(p.daily.allClear ? [p.daily.allClearReward] : [])];
      d.writeSave();
      if (outcome === 'win') {
        // 凱旋チェック：続ける or ここで凱旋
        lastWaveState = state;
        lastPersisted = p;
        const wave = state.endless.wave;
        const nextBoss = endlessStageFor(stages(), wave + 1).boss.name;
        d.jingle('win', state.rank ?? p.playResult.rank);
        d.backdropResize();
        waveModal.show(wave, state.crowd, nextBoss, wave > getActiveSlot(d.getSave()).stats.endlessBestStreak, carryOverCrowd(state.crowd));
        return true;
      }
      end(state, streakAtEnd(state.endless.wave, false), false, p);
      return true;
    },
  };
}
