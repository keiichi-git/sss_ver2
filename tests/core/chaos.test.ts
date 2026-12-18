// World 8 (EX)「カオス」データ定義・解放・相関・ゆめうつつ・ごほうび・バランス（docs/tasks/step04.10-world8-chaos.md）
import { describe, expect, it } from 'vitest';
import { WORLDS, worldOfStage } from '../../src/data/worlds';
import { CHAOS } from '../../src/data/worlds/chaos';
import { SPACE as PREV } from '../../src/data/worlds/space';
import { BOSS_RELATIONS } from '../../src/data/bossRelations';
import { relationsOf, reformedAllies } from '../../src/core/comboAssist';
import { debuffAfterPlay } from '../../src/core/debuffs';
import { isWorldUnlocked, isStageUnlocked } from '../../src/core/progression';
import { ALL_STAGES } from '../../src/data/worlds';
import { SKINS } from '../../src/data/rewards';
import { unlockedSkinIds, unlockedTitleIds } from '../../src/core/rewards';
import { emptySlot } from '../../src/core/save';
import { answerBossQuestion, answerGate, createGame } from '../../src/core/game';
import { bossLevel } from '../../src/core/grades';
import { GATE_COUNT, HARD_GATE_INDEXES, MIX_GENRE, ROAD_GATE_COUNT } from '../../src/core/types';
import type { CourseId, GameState, GateQuestion, Side } from '../../src/core/types';
import { ATTACK_DRAWERS } from '../../src/render/bosses/attacks';

const BOSS_IDS = ['chaos-catfish', 'chaos-blocks', 'chaos-rabbit', 'chaos-monster', 'chaos-dreamking'];
const KINDS = ['catfish', 'blocks', 'rabbit', 'monster', 'dreamking'];
const WIN_TYPES = ['flee', 'flee', 'reform', 'reform', 'reform'];
const ELEM = [150, 175, 205, 240, 285];
const JR = [155, 180, 210, 245, 285];

describe('chaos world data', () => {
  it('WORLDS の 8 番目に登録され、ステージから引ける', () => {
    expect(WORLDS.map((w) => w.id)).toEqual(['medieval', 'ancient', 'myth', 'prehistoric', 'underground', 'future', 'space', 'chaos']);
    for (let i = 1; i <= 5; i++) expect(worldOfStage(`chaos-${i}`).id).toBe('chaos');
  });
  it('基本情報・UI テーマ', () => {
    expect(CHAOS.name).toBe('EXカオス');
    expect(CHAOS.subtitle).toBe('ゆめの落書きワンダーランド');
    expect(CHAOS.extra).toBe(true);
    expect(CHAOS.bossDebuff).toBe('chaosDream');
    expect(CHAOS.unlock?.requiresStageId).toBe('space-5');
    expect(CHAOS.ui).toMatchObject({ startLabel: 'ゆめの世界へ！', dashLabel: 'びゅーん！', dashIconSrc: 'icon-crayon.webp', dashBonusLabel: '🖍️びゅーん！', feverLabel: 'ゆめのフィーバー！', assetDir: 'chaos', bgmTheme: 'chaos' });
    expect(CHAOS.ui.gimmickLabels).toMatchObject({ guard: '落書き兵隊さん', treasure: '虹のプレゼント箱' });
    expect(CHAOS.ui.atmosphere).toMatchObject({ fallbackSkyTop: '#FEF3C7', fallbackSkyBottom: '#FCE7F3', moteColor: '#FACC15' });
  });
  it('5 ステージ・ボス定義・攻撃エフェクト登録', () => {
    expect(CHAOS.stages).toHaveLength(5);
    CHAOS.stages.forEach((s, i) => {
      const b = s.boss;
      expect(s.id).toBe(`chaos-${i + 1}`);
      expect(b.id).toBe(BOSS_IDS[i]);
      expect(b.visualKind).toBe(KINDS[i]);
      expect(b.winType).toBe(WIN_TYPES[i]);
      expect(b.prideHp).toEqual({ elem: ELEM[i], jr: JR[i] });
      expect(b.taunts.length).toBeGreaterThanOrEqual(5);
      for (const k of ['introLine', 'winLine', 'loseLine', 'ultimateName', 'ultimateLine', 'title', 'name', 'secretLore'] as const) expect(b[k], `${b.id}.${k}`).toBeTruthy();
      expect(ATTACK_DRAWERS[b.visualKind], b.visualKind).toBeTypeOf('function');
    });
  });
  it('prideHp は単調増加・宇宙より手応えアップ', () => {
    for (const lv of ['elem', 'jr'] as const) {
      const hp = CHAOS.stages.map((s) => s.boss.prideHp[lv]);
      for (let i = 1; i < hp.length; i++) expect(hp[i]).toBeGreaterThan(hp[i - 1]);
      expect(CHAOS.stages[4].boss.prideHp[lv]).toBeGreaterThan(PREV.stages[4].boss.prideHp[lv]);
    }
  });
});

describe('解放', () => {
  const slotWith = (cleared: string[] = [], defeated: string[] = []) => {
    const s = emptySlot();
    s.clearedStages.e4 = cleared;
    for (const id of defeated) s.bossDex[id] = { defeats: 1, bestRank: 'B', bestRemaining: 10 };
    return s;
  };
  it('space-4 までは未解放、space-5 クリア（または銀河皇帝撃破）で解放', () => {
    expect(isWorldUnlocked(emptySlot(), CHAOS, ALL_STAGES)).toBe(false);
    expect(isWorldUnlocked(slotWith(['space-1', 'space-2', 'space-3', 'space-4']), CHAOS, ALL_STAGES)).toBe(false);
    expect(isWorldUnlocked(slotWith(['space-5']), CHAOS, ALL_STAGES)).toBe(true);
    expect(isWorldUnlocked(slotWith([], ['space-emperor']), CHAOS, ALL_STAGES)).toBe(true);
  });
  it('カオスステージは順次解放', () => {
    expect(isStageUnlocked(emptySlot(), CHAOS, 1)).toBe(true);
    expect(isStageUnlocked(emptySlot(), CHAOS, 2)).toBe(false);
    expect(isStageUnlocked(slotWith(['chaos-1']), CHAOS, 2)).toBe(true);
    expect(isStageUnlocked(slotWith(['chaos-1', 'chaos-2', 'chaos-3', 'chaos-4']), CHAOS, 5)).toBe(true);
  });
});

describe('ゆめうつつ・相関', () => {
  it('夢の王様撃破で chaosDream', () => {
    expect(debuffAfterPlay(WORLDS, 'chaos-dreamking', true)).toEqual({ kind: 'chaosDream', sourceBossId: 'chaos-dreamking' });
    expect(debuffAfterPlay(WORLDS, 'chaos-dreamking', false)).toBeNull();
    expect(debuffAfterPlay(WORLDS, 'chaos-monster', true)).toBeNull();
  });
  const has = (a: string, b: string, tag: string) => BOSS_RELATIONS.some((r) => ((r.a === a && r.b === b) || (r.a === b && r.b === a)) && r.tag === tag);
  it('時代超え 6 組・カオス内 2 組', () => {
    expect(has('chaos-dreamking', 'king', 'お絵かきノートの創造主！？')).toBe(true);
    expect(has('chaos-dreamking', 'myth-zeus', 'お絵かきノートの創造主！？')).toBe(true);
    expect(has('prehistoric-tamer', 'chaos-monster', '恐竜＆怪獣ペット自慢仲間')).toBe(true);
    expect(has('underground-mole', 'chaos-blocks', '掘る＆積み上げる建築コンビ')).toBe(true);
    expect(has('chaos-rabbit', 'myth-hermes', '時間に追われる最速ライバル')).toBe(true);
    expect(has('chaos-catfish', 'prince', 'ひみつのネコ好き癒やしコンビ')).toBe(true);
    expect(has('chaos-blocks', 'chaos-dreamking', 'つみきとクレヨンの夢アトリエ')).toBe(true);
    expect(has('chaos-monster', 'chaos-dreamking', 'お菓子の雲のなかよしタッグ')).toBe(true);
  });
  it('relationsOf と合体援軍', () => {
    expect(relationsOf('chaos-dreamking').map((r) => r.partnerId).sort()).toEqual(['chaos-blocks', 'chaos-monster', 'king', 'myth-zeus']);
    const dex = Object.fromEntries(BOSS_IDS.map((id) => [id, { defeats: 1 }]));
    const ids = reformedAllies(WORLDS, dex, 'chaos-dreamking').map((a) => a.id);
    expect(ids).not.toContain('chaos-blocks'); // つみき巨人は逃亡タイプなので援軍にならない
    expect(ids).toContain('chaos-monster');
  });
  it('相関の双方の ID が実在する', () => {
    const ids = new Set(WORLDS.flatMap((w) => w.stages.map((s) => s.boss.id)));
    for (const r of BOSS_RELATIONS) {
      expect(ids.has(r.a), r.a).toBe(true);
      expect(ids.has(r.b), r.b).toBe(true);
    }
  });
});

describe('カオスリーダー着せ替え・称号', () => {
  const slotOf = (ids: string[]) => {
    const s = emptySlot();
    for (const id of ids) s.bossDex[id] = { defeats: 1, bestRank: 'B', bestRemaining: 10 };
    return s;
  };
  it('Stage1→doodle / Stage2→pajama / Stage4→onesie', () => {
    expect(unlockedSkinIds(slotOf([]))).not.toContain('chaos-doodle');
    expect(unlockedSkinIds(slotOf(['chaos-catfish']))).toContain('chaos-doodle');
    expect(unlockedSkinIds(slotOf(['chaos-blocks']))).toContain('chaos-pajama');
    expect(unlockedSkinIds(slotOf(['chaos-monster']))).toContain('chaos-onesie');
    expect(unlockedSkinIds(slotOf(['chaos-catfish']))).not.toContain('chaos-onesie');
  });
  it('全 5 ボス撃破で plane-knight と title-chaos-hero', () => {
    expect(SKINS.some((d) => d.id === 'chaos-plane-knight')).toBe(true);
    expect(unlockedSkinIds(slotOf(BOSS_IDS.slice(0, 4)))).not.toContain('chaos-plane-knight');
    expect(unlockedSkinIds(slotOf(BOSS_IDS))).toContain('chaos-plane-knight');
    expect(unlockedTitleIds(slotOf(BOSS_IDS.slice(0, 4)))).not.toContain('title-chaos-hero');
    expect(unlockedTitleIds(slotOf(BOSS_IDS))).toContain('title-chaos-hero');
  });
});

// ---- バランス：道中 5/7 正解 → ボス 2〜3 問で撃破 ----
const COURSES: CourseId[] = ['e4', 'j3'];
const NORMAL_ROAD = [0, 1, 2, 4, 5];
const other = (s: Side): Side => (s === 'left' ? 'right' : 'left');
function gates(): GateQuestion[] {
  return Array.from({ length: GATE_COUNT }, (_, i) => ({
    id: `b-${i}`, subject: '算数', topic: 't', prompt: `p${i}`,
    difficulty: HARD_GATE_INDEXES.includes(i) ? 'hard' : 'normal',
    left: 'L', right: 'R', correctSide: 'left', correct: 'L',
  }));
}
function playRoad(course: CourseId, idx: number, miss: number[], weakness: string): GameState {
  let st = createGame(course, gates(), CHAOS.stages[idx], weakness);
  for (let i = 0; i < ROAD_GATE_COUNT; i++) {
    const q = st.questions[i];
    st = answerGate(st, miss.includes(i) ? other(q.correctSide) : q.correctSide).state;
  }
  return st;
}
function bossAnswersToWin(road: GameState): number {
  let st = road;
  let n = 0;
  while (st.phase === 'bossBattle') {
    st = answerBossQuestion(st, st.questions[st.gateIndex].correctSide, 3).state;
    n++;
  }
  return st.phase === 'cleared' ? n : 99;
}
const pairs: number[][] = [];
for (let a = 0; a < NORMAL_ROAD.length; a++) for (let b = a + 1; b < NORMAL_ROAD.length; b++) pairs.push([NORMAL_ROAD[a], NORMAL_ROAD[b]]);

describe('chaos balance: 道中 5/7 正解 → ボス 2〜3 問で撃破', () => {
  for (const [wname, weakness] of [['特定弱点', '算数'], ['ぜんぶ弱点', MIX_GENRE]] as const) {
    for (const c of COURSES) {
      CHAOS.stages.forEach((stage, idx) => {
        it(`${wname} ${c} ${stage.id} (HP ${stage.boss.prideHp[bossLevel(c)]})`, () => {
          for (const miss of pairs) {
            const road = playRoad(c, idx, miss, weakness);
            if (road.phase !== 'bossBattle') continue;
            const n = bossAnswersToWin(road);
            expect(n, `miss=${miss} crowd=${road.crowd}`).toBeGreaterThanOrEqual(2);
            expect(n, `miss=${miss} crowd=${road.crowd}`).toBeLessThanOrEqual(3);
          }
        });
      });
    }
  }
});
