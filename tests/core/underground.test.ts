// World 5「地底」データ定義・解放・相関・暗闇・ごほうび・バランス（docs/tasks/step04.7-world5-underground.md）
import { describe, expect, it } from 'vitest';
import { WORLDS, worldOfStage } from '../../src/data/worlds';
import { UNDERGROUND } from '../../src/data/worlds/underground';
import { PREHISTORIC } from '../../src/data/worlds/prehistoric';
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

const BOSS_IDS = ['underground-mole', 'underground-mushroom', 'underground-crystal', 'underground-magma', 'underground-emperor'];
const KINDS = ['mole', 'mushroom', 'crystal', 'magma', 'emperor'];
const WIN_TYPES = ['flee', 'flee', 'reform', 'reform', 'reform'];
const ELEM = [135, 160, 190, 220, 255];
const JR = [140, 165, 195, 225, 260];

describe('underground world data', () => {
  it('WORLDS の 5 番目に登録され、ステージから引ける', () => {
    expect(WORLDS.map((w) => w.id)).toEqual(['medieval', 'ancient', 'myth', 'prehistoric', 'underground', 'future', 'space', 'chaos']);
    for (let i = 1; i <= 5; i++) expect(worldOfStage(`underground-${i}`).id).toBe('underground');
  });
  it('基本情報・UI テーマ', () => {
    expect(UNDERGROUND.name).toBe('地底');
    expect(UNDERGROUND.subtitle).toBe('クリスタル地下帝国');
    expect(UNDERGROUND.bossDebuff).toBe('darkness');
    expect(UNDERGROUND.unlock?.requiresStageId).toBe('prehistoric-5');
    expect(UNDERGROUND.ui).toMatchObject({ startLabel: 'いざ探検へ！', dashLabel: 'ドリル', dashIconSrc: 'icon-pickaxe.webp', dashBonusLabel: '⛏️ドリル', feverLabel: 'クリスタルフィーバー！', assetDir: 'underground', bgmTheme: 'underground' });
    expect(UNDERGROUND.ui.gimmickLabels).toMatchObject({ guard: 'クリスタルゴーレム', barricade: '水晶バリケード', barrel: '巨大ジオード', villager: '迷子の探検家', shield: 'ランタンの盾', treasure: '宝石箱' });
    expect(UNDERGROUND.ui.atmosphere).toMatchObject({ fallbackSkyTop: '#1E1B4B', fallbackSkyBottom: '#312E81', moteColor: '#38BDF8', sunbeamColor: '165,243,252' });
  });
  it('5 ステージ・ボス定義・攻撃エフェクト登録', () => {
    expect(UNDERGROUND.stages).toHaveLength(5);
    UNDERGROUND.stages.forEach((s, i) => {
      const b = s.boss;
      expect(s.id).toBe(`underground-${i + 1}`);
      expect(b.id).toBe(BOSS_IDS[i]);
      expect(b.visualKind).toBe(KINDS[i]);
      expect(b.winType).toBe(WIN_TYPES[i]);
      expect(b.prideHp).toEqual({ elem: ELEM[i], jr: JR[i] });
      expect(b.taunts.length).toBeGreaterThanOrEqual(5);
      for (const k of ['introLine', 'winLine', 'loseLine', 'ultimateName', 'ultimateLine', 'title', 'name', 'secretLore'] as const) expect(b[k], `${b.id}.${k}`).toBeTruthy();
      expect(ATTACK_DRAWERS[b.visualKind], b.visualKind).toBeTypeOf('function');
    });
  });
  it('prideHp は単調増加・原始より手応えアップ', () => {
    for (const lv of ['elem', 'jr'] as const) {
      const hp = UNDERGROUND.stages.map((s) => s.boss.prideHp[lv]);
      for (let i = 1; i < hp.length; i++) expect(hp[i]).toBeGreaterThan(hp[i - 1]);
      expect(UNDERGROUND.stages[4].boss.prideHp[lv]).toBeGreaterThan(PREHISTORIC.stages[4].boss.prideHp[lv]);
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
  it('新規データでは未解放、prehistoric-4 までは未解放', () => {
    expect(isWorldUnlocked(emptySlot(), UNDERGROUND, ALL_STAGES)).toBe(false);
    expect(isWorldUnlocked(slotWith(['prehistoric-1', 'prehistoric-2', 'prehistoric-3', 'prehistoric-4']), UNDERGROUND, ALL_STAGES)).toBe(false);
  });
  it('prehistoric-5 クリア（または図鑑でティラノ撃破）で解放', () => {
    expect(isWorldUnlocked(slotWith(['prehistoric-5']), UNDERGROUND, ALL_STAGES)).toBe(true);
    expect(isWorldUnlocked(slotWith([], ['prehistoric-tyranno']), UNDERGROUND, ALL_STAGES)).toBe(true);
  });
  it('地底ステージは順次解放（Stage1 は常に開く）', () => {
    expect(isStageUnlocked(emptySlot(), UNDERGROUND, 1)).toBe(true);
    expect(isStageUnlocked(emptySlot(), UNDERGROUND, 2)).toBe(false);
    expect(isStageUnlocked(slotWith(['underground-1']), UNDERGROUND, 2)).toBe(true);
    expect(isStageUnlocked(slotWith(['underground-1']), UNDERGROUND, 3)).toBe(false);
    expect(isStageUnlocked(slotWith(['underground-1', 'underground-2', 'underground-3', 'underground-4']), UNDERGROUND, 5)).toBe(true);
  });
});

describe('暗闇・相関', () => {
  it('地底大帝撃破で darkness', () => {
    expect(debuffAfterPlay(WORLDS, 'underground-emperor', true)).toEqual({ kind: 'darkness', sourceBossId: 'underground-emperor' });
    expect(debuffAfterPlay(WORLDS, 'underground-emperor', false)).toBeNull();
    expect(debuffAfterPlay(WORLDS, 'underground-magma', true)).toBeNull();
  });
  const has = (a: string, b: string, tag: string) => BOSS_RELATIONS.some((r) => ((r.a === a && r.b === b) || (r.a === b && r.b === a)) && r.tag === tag);
  it('時代超え 3 組・地底内 2 組', () => {
    expect(has('prehistoric-tyranno', 'underground-emperor', '大地の覇者コンビ')).toBe(true);
    expect(has('myth-cthulhu', 'underground-mushroom', '丸メガネの不思議研究仲間')).toBe(true);
    expect(has('prehistoric-mammoth', 'underground-magma', '氷と炎のもふもふヒゲ親方コンビ')).toBe(true);
    expect(has('underground-mole', 'underground-magma', '鉱山と鍛冶場の職人タッグ')).toBe(true);
    expect(has('underground-crystal', 'underground-emperor', 'クリスタル帝国ロイヤルガード')).toBe(true);
  });
  it('relationsOf と合体援軍', () => {
    expect(relationsOf('underground-emperor').map((r) => r.partnerId).sort()).toEqual(['prehistoric-tyranno', 'underground-crystal']);
    const dex = Object.fromEntries(BOSS_IDS.map((id) => [id, { defeats: 1 }]));
    const ids = reformedAllies(WORLDS, dex, 'underground-mole').map((a) => a.id);
    expect(ids).toContain('underground-magma');
    const ids2 = reformedAllies(WORLDS, dex, 'underground-emperor').map((a) => a.id);
    expect(ids2).toContain('underground-crystal');
    expect(reformedAllies(WORLDS, {}, 'underground-emperor').map((a) => a.id)).not.toContain('underground-crystal');
  });
  it('相関の双方の ID が実在する', () => {
    const ids = new Set(WORLDS.flatMap((w) => w.stages.map((s) => s.boss.id)));
    for (const r of BOSS_RELATIONS) {
      expect(ids.has(r.a), r.a).toBe(true);
      expect(ids.has(r.b), r.b).toBe(true);
    }
  });
});

describe('地底リーダー着せ替え・称号', () => {
  const withDefeated = (ids: string[]) => {
    const s = emptySlot();
    for (const id of ids) s.bossDex[id] = { defeats: 1, bestRank: 'B', bestRemaining: 10 };
    return unlockedSkinIds(s);
  };
  const SK = ['underground-explorer', 'underground-mushroom', 'underground-crystal', 'underground-mole-knight'];
  it('定義があり、未撃破では解放されない', () => {
    for (const id of SK) expect(SKINS.some((d) => d.id === id), id).toBe(true);
    for (const id of SK) expect(withDefeated([])).not.toContain(id);
  });
  it('Stage1→explorer / Stage2→mushroom / Stage3→crystal', () => {
    expect(withDefeated(['underground-mole'])).toContain('underground-explorer');
    expect(withDefeated(['underground-mushroom'])).toContain('underground-mushroom');
    expect(withDefeated(['underground-crystal'])).toContain('underground-crystal');
    expect(withDefeated(['underground-mole'])).not.toContain('underground-crystal');
  });
  it('全 5 ボス撃破で mole-knight（4 体では出ない）', () => {
    expect(withDefeated(BOSS_IDS.slice(0, 4))).not.toContain('underground-mole-knight');
    expect(withDefeated(BOSS_IDS)).toContain('underground-mole-knight');
  });
  it('称号 title-underground-hero は全 5 ボス撃破', () => {
    const t = (ids: string[]) => {
      const s = emptySlot();
      for (const id of ids) s.bossDex[id] = { defeats: 1, bestRank: 'B', bestRemaining: 10 };
      return unlockedTitleIds(s);
    };
    expect(t(BOSS_IDS.slice(0, 4))).not.toContain('title-underground-hero');
    expect(t(BOSS_IDS)).toContain('title-underground-hero');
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
  let st = createGame(course, gates(), UNDERGROUND.stages[idx], weakness);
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

describe('underground balance: 道中 5/7 正解 → ボス 2〜3 問で撃破', () => {
  for (const [wname, weakness] of [['特定弱点', '算数'], ['ぜんぶ弱点', MIX_GENRE]] as const) {
    for (const c of COURSES) {
      UNDERGROUND.stages.forEach((stage, idx) => {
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
