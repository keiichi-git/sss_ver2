// World 4「原始」データ定義・解放・相関・野生の咆哮・ごほうび・バランス（docs/tasks/step04.6-world4-prehistoric.md）
import { describe, expect, it } from 'vitest';
import { WORLDS, worldOfStage } from '../../src/data/worlds';
import { PREHISTORIC } from '../../src/data/worlds/prehistoric';
import { MYTH } from '../../src/data/worlds/myth';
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

const BOSS_IDS = ['prehistoric-hunter', 'prehistoric-tamer', 'prehistoric-shaman', 'prehistoric-mammoth', 'prehistoric-tyranno'];
const KINDS = ['hunter', 'tamer', 'shaman', 'mammoth', 'tyranno'];
const WIN_TYPES = ['flee', 'flee', 'reform', 'reform', 'reform'];
const ELEM = [130, 155, 180, 210, 245];
const JR = [135, 160, 190, 220, 250];

describe('prehistoric world data', () => {
  it('WORLDS の 4 番目に登録され、ステージから引ける', () => {
    expect(WORLDS.map((w) => w.id)).toEqual(['medieval', 'ancient', 'myth', 'prehistoric', 'underground', 'future', 'space', 'chaos']);
    for (let i = 1; i <= 5; i++) expect(worldOfStage(`prehistoric-${i}`).id).toBe('prehistoric');
  });
  it('基本情報・UI テーマ', () => {
    expect(PREHISTORIC.name).toBe('原始');
    expect(PREHISTORIC.subtitle).toBe('恐竜と火の時代');
    expect(PREHISTORIC.bossDebuff).toBe('wildRoar');
    expect(PREHISTORIC.unlock?.requiresStageId).toBe('myth-5');
    expect(PREHISTORIC.ui).toMatchObject({ startLabel: 'いざ狩りへ！', dashLabel: '猛突進', dashIconSrc: 'icon-drum.webp', dashBonusLabel: '🥁猛突進', feverLabel: '原始フィーバー！', assetDir: 'prehistoric', bgmTheme: 'prehistoric' });
    expect(PREHISTORIC.ui.gimmickLabels).toMatchObject({ guard: 'ラプトル衛兵', barricade: '骨バリケード', barrel: '火山の大岩', villager: '迷子の原始人', shield: 'アンモナイト盾' });
    expect(PREHISTORIC.ui.atmosphere).toMatchObject({ fallbackSkyTop: '#38BDF8', fallbackSkyBottom: '#FDE68A', moteColor: '#FB923C', sunbeamColor: '255,215,140' });
  });
  it('5 ステージ・ボス定義・攻撃エフェクト登録', () => {
    expect(PREHISTORIC.stages).toHaveLength(5);
    PREHISTORIC.stages.forEach((s, i) => {
      const b = s.boss;
      expect(s.id).toBe(`prehistoric-${i + 1}`);
      expect(b.id).toBe(BOSS_IDS[i]);
      expect(b.visualKind).toBe(KINDS[i]);
      expect(b.winType).toBe(WIN_TYPES[i]);
      expect(b.prideHp).toEqual({ elem: ELEM[i], jr: JR[i] });
      expect(b.taunts.length).toBeGreaterThanOrEqual(5);
      for (const k of ['introLine', 'winLine', 'loseLine', 'ultimateName', 'ultimateLine', 'title', 'name', 'secretLore'] as const) expect(b[k], `${b.id}.${k}`).toBeTruthy();
      expect(ATTACK_DRAWERS[b.visualKind], b.visualKind).toBeTypeOf('function');
    });
  });
  it('prideHp は単調増加・神話より手応えアップ', () => {
    for (const lv of ['elem', 'jr'] as const) {
      const hp = PREHISTORIC.stages.map((s) => s.boss.prideHp[lv]);
      for (let i = 1; i < hp.length; i++) expect(hp[i]).toBeGreaterThan(hp[i - 1]);
      expect(PREHISTORIC.stages[4].boss.prideHp[lv]).toBeGreaterThan(MYTH.stages[4].boss.prideHp[lv]);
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
  it('新規データでは未解放、myth-4 までは未解放', () => {
    expect(isWorldUnlocked(emptySlot(), PREHISTORIC, ALL_STAGES)).toBe(false);
    expect(isWorldUnlocked(slotWith(['myth-1', 'myth-2', 'myth-3', 'myth-4']), PREHISTORIC, ALL_STAGES)).toBe(false);
  });
  it('myth-5 クリア（または図鑑でゼウス撃破）で解放', () => {
    expect(isWorldUnlocked(slotWith(['myth-5']), PREHISTORIC, ALL_STAGES)).toBe(true);
    expect(isWorldUnlocked(slotWith([], ['myth-zeus']), PREHISTORIC, ALL_STAGES)).toBe(true);
  });
  it('原始ステージは順次解放（Stage1 は常に開く）', () => {
    expect(isStageUnlocked(emptySlot(), PREHISTORIC, 1)).toBe(true);
    expect(isStageUnlocked(emptySlot(), PREHISTORIC, 2)).toBe(false);
    expect(isStageUnlocked(slotWith(['prehistoric-1']), PREHISTORIC, 2)).toBe(true);
    expect(isStageUnlocked(slotWith(['prehistoric-1']), PREHISTORIC, 3)).toBe(false);
    expect(isStageUnlocked(slotWith(['prehistoric-1', 'prehistoric-2', 'prehistoric-3', 'prehistoric-4']), PREHISTORIC, 5)).toBe(true);
  });
});

describe('野生の咆哮・相関', () => {
  it('ティラノ大酋長撃破で wildRoar', () => {
    expect(debuffAfterPlay(WORLDS, 'prehistoric-tyranno', true)).toEqual({ kind: 'wildRoar', sourceBossId: 'prehistoric-tyranno' });
    expect(debuffAfterPlay(WORLDS, 'prehistoric-tyranno', false)).toBeNull();
    expect(debuffAfterPlay(WORLDS, 'prehistoric-shaman', true)).toBeNull();
  });
  const has = (a: string, b: string, tag: string) => BOSS_RELATIONS.some((r) => ((r.a === a && r.b === b) || (r.a === b && r.b === a)) && r.tag === tag);
  it('時代超え 2 組・原始内 3 組', () => {
    expect(has('ancient-charioteer', 'prehistoric-hunter', '力こそパワー！突撃兄弟')).toBe(true);
    expect(has('prehistoric-shaman', 'myth-anubis', '儀式と天秤の神秘コンビ')).toBe(true);
    expect(has('prehistoric-hunter', 'prehistoric-tamer', 'ジャングル狩猟＆恐竜タッグ')).toBe(true);
    expect(has('prehistoric-shaman', 'prehistoric-tyranno', '聖なる炎の部族タッグ')).toBe(true);
    expect(has('prehistoric-mammoth', 'prehistoric-tyranno', '氷河と火山の二大豪傑')).toBe(true);
  });
  it('relationsOf と合体援軍', () => {
    expect(relationsOf('prehistoric-tyranno').map((r) => r.partnerId).sort()).toEqual(['prehistoric-mammoth', 'prehistoric-shaman', 'underground-emperor']);
    const dex = Object.fromEntries(BOSS_IDS.map((id) => [id, { defeats: 1 }]));
    const ids = reformedAllies(WORLDS, dex, 'prehistoric-hunter').map((a) => a.id);
    expect(ids).not.toContain('prehistoric-tamer'); // 逃亡型は味方にならない
    const ids2 = reformedAllies(WORLDS, dex, 'prehistoric-tyranno').map((a) => a.id);
    expect(ids2).toContain('prehistoric-shaman');
    expect(ids2).toContain('prehistoric-mammoth');
    expect(reformedAllies(WORLDS, {}, 'prehistoric-tyranno').map((a) => a.id)).not.toContain('prehistoric-shaman');
  });
  it('相関の双方の ID が実在する', () => {
    const ids = new Set(WORLDS.flatMap((w) => w.stages.map((s) => s.boss.id)));
    for (const r of BOSS_RELATIONS) {
      expect(ids.has(r.a), r.a).toBe(true);
      expect(ids.has(r.b), r.b).toBe(true);
    }
  });
});

describe('原始リーダー着せ替え・称号', () => {
  const withDefeated = (ids: string[]) => {
    const s = emptySlot();
    for (const id of ids) s.bossDex[id] = { defeats: 1, bestRank: 'B', bestRemaining: 10 };
    return unlockedSkinIds(s);
  };
  const SK = ['prehistoric-hunter', 'prehistoric-shaman', 'prehistoric-mammoth', 'prehistoric-tyranno-knight'];
  it('定義があり、未撃破では解放されない', () => {
    for (const id of SK) expect(SKINS.some((d) => d.id === id), id).toBe(true);
    for (const id of SK) expect(withDefeated([])).not.toContain(id);
  });
  it('Stage1→hunter / Stage3→shaman / Stage4→mammoth', () => {
    expect(withDefeated(['prehistoric-hunter'])).toContain('prehistoric-hunter');
    expect(withDefeated(['prehistoric-shaman'])).toContain('prehistoric-shaman');
    expect(withDefeated(['prehistoric-mammoth'])).toContain('prehistoric-mammoth');
    expect(withDefeated(['prehistoric-hunter'])).not.toContain('prehistoric-mammoth');
  });
  it('全 5 ボス撃破で tyranno-knight（4 体では出ない）', () => {
    expect(withDefeated(BOSS_IDS.slice(0, 4))).not.toContain('prehistoric-tyranno-knight');
    expect(withDefeated(BOSS_IDS)).toContain('prehistoric-tyranno-knight');
  });
  it('称号 title-prehistoric-hero は全 5 ボス撃破', () => {
    const t = (ids: string[]) => {
      const s = emptySlot();
      for (const id of ids) s.bossDex[id] = { defeats: 1, bestRank: 'B', bestRemaining: 10 };
      return unlockedTitleIds(s);
    };
    expect(t(BOSS_IDS.slice(0, 4))).not.toContain('title-prehistoric-hero');
    expect(t(BOSS_IDS)).toContain('title-prehistoric-hero');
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
  let st = createGame(course, gates(), PREHISTORIC.stages[idx], weakness);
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

describe('prehistoric balance: 道中 5/7 正解 → ボス 2〜3 問で撃破', () => {
  for (const [wname, weakness] of [['特定弱点', '算数'], ['ぜんぶ弱点', MIX_GENRE]] as const) {
    for (const c of COURSES) {
      PREHISTORIC.stages.forEach((stage, idx) => {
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
