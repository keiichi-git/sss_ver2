// World 3「神話」データ定義・解放・相関・神罰・ごほうび・バランス（docs/tasks/step04.1-world3-myth.md）
import { describe, expect, it } from 'vitest';
import { WORLDS, worldOfStage } from '../../src/data/worlds';
import { MYTH } from '../../src/data/worlds/myth';
import { ANCIENT } from '../../src/data/worlds/ancient';
import { BOSS_RELATIONS } from '../../src/data/bossRelations';
import { relationsOf, reformedAllies } from '../../src/core/comboAssist';
import { debuffAfterPlay } from '../../src/core/debuffs';
import { isWorldUnlocked, isStageUnlocked } from '../../src/core/progression';
import { ALL_STAGES } from '../../src/data/worlds';
import { SKINS } from '../../src/data/rewards';
import { unlockedSkinIds } from '../../src/core/rewards';
import { emptySlot } from '../../src/core/save';
import { answerBossQuestion, answerGate, createGame } from '../../src/core/game';
import { bossLevel } from '../../src/core/grades';
import { GATE_COUNT, HARD_GATE_INDEXES, MIX_GENRE, ROAD_GATE_COUNT } from '../../src/core/types';
import type { CourseId, GameState, GateQuestion, Side } from '../../src/core/types';
import { ATTACK_DRAWERS } from '../../src/render/bosses/attacks';

const BOSS_IDS = ['myth-hermes', 'myth-anubis', 'myth-athena', 'myth-cthulhu', 'myth-zeus'];
const KINDS = ['hermes', 'anubis', 'athena', 'cthulhu', 'zeus'];
const WIN_TYPES = ['flee', 'flee', 'reform', 'reform', 'reform'];
const ELEM = [125, 150, 175, 205, 240];
const JR = [130, 155, 185, 215, 245];

describe('myth world data', () => {
  it('WORLDS の 3 番目に登録され、ステージから引ける', () => {
    expect(WORLDS.map((w) => w.id)).toEqual(['medieval', 'ancient', 'myth', 'prehistoric', 'underground', 'future', 'space', 'chaos']);
    for (let i = 1; i <= 5; i++) expect(worldOfStage(`myth-${i}`).id).toBe('myth');
  });
  it('基本情報・UI テーマ', () => {
    expect(MYTH.name).toBe('神話');
    expect(MYTH.subtitle).toBe('天空と深淵の試練');
    expect(MYTH.bossDebuff).toBe('divinePunishment');
    expect(MYTH.unlock?.requiresStageId).toBe('ancient-5');
    expect(MYTH.ui).toMatchObject({ startLabel: 'いざ昇天！', dashLabel: '神速', dashIconSrc: 'icon-wingbolt.webp', dashBonusLabel: '⚡神速', feverLabel: '神話フィーバー！', assetDir: 'myth', bgmTheme: 'myth' });
    expect(MYTH.ui.gimmickLabels).toMatchObject({ guard: '黄金天界兵', barricade: '雷光結界', barrel: '黄金天球儀', villager: '旅の哲学者', shield: 'イージスの聖盾' });
    expect(MYTH.ui.atmosphere).toMatchObject({ fallbackSkyTop: '#38BDF8', fallbackSkyBottom: '#F8FAFC', moteColor: '#FDE047', sunbeamColor: '255,235,170' });
  });
  it('5 ステージ・ボス定義・攻撃エフェクト登録', () => {
    expect(MYTH.stages).toHaveLength(5);
    MYTH.stages.forEach((s, i) => {
      const b = s.boss;
      expect(s.id).toBe(`myth-${i + 1}`);
      expect(b.id).toBe(BOSS_IDS[i]);
      expect(b.visualKind).toBe(KINDS[i]);
      expect(b.winType).toBe(WIN_TYPES[i]);
      expect(b.prideHp).toEqual({ elem: ELEM[i], jr: JR[i] });
      expect(b.taunts.length).toBeGreaterThanOrEqual(5);
      for (const k of ['introLine', 'winLine', 'loseLine', 'ultimateName', 'ultimateLine', 'title', 'name', 'secretLore'] as const) expect(b[k], `${b.id}.${k}`).toBeTruthy();
      expect(ATTACK_DRAWERS[b.visualKind], b.visualKind).toBeTypeOf('function');
    });
  });
  it('prideHp は単調増加・古代より手応えアップ', () => {
    for (const lv of ['elem', 'jr'] as const) {
      const hp = MYTH.stages.map((s) => s.boss.prideHp[lv]);
      for (let i = 1; i < hp.length; i++) expect(hp[i]).toBeGreaterThan(hp[i - 1]);
      expect(MYTH.stages[4].boss.prideHp[lv]).toBeGreaterThan(ANCIENT.stages[4].boss.prideHp[lv]);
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
  it('新規データでは未解放、ancient-4 までは未解放', () => {
    expect(isWorldUnlocked(emptySlot(), MYTH, ALL_STAGES)).toBe(false);
    expect(isWorldUnlocked(slotWith(['ancient-1', 'ancient-2', 'ancient-3', 'ancient-4']), MYTH, ALL_STAGES)).toBe(false);
  });
  it('ancient-5 クリア（または図鑑でファラオ撃破）で解放', () => {
    expect(isWorldUnlocked(slotWith(['ancient-5']), MYTH, ALL_STAGES)).toBe(true);
    expect(isWorldUnlocked(slotWith([], ['ancient-pharaoh']), MYTH, ALL_STAGES)).toBe(true);
  });
  it('神話ステージは順次解放（Stage1 は常に開く）', () => {
    expect(isStageUnlocked(emptySlot(), MYTH, 1)).toBe(true);
    expect(isStageUnlocked(emptySlot(), MYTH, 2)).toBe(false);
    expect(isStageUnlocked(slotWith(['myth-1']), MYTH, 2)).toBe(true);
    expect(isStageUnlocked(slotWith(['myth-1']), MYTH, 3)).toBe(false);
    expect(isStageUnlocked(slotWith(['myth-1', 'myth-2', 'myth-3', 'myth-4']), MYTH, 5)).toBe(true);
  });
});

describe('神罰・相関', () => {
  it('天空の主神撃破で divinePunishment', () => {
    expect(debuffAfterPlay(WORLDS, 'myth-zeus', true)).toEqual({ kind: 'divinePunishment', sourceBossId: 'myth-zeus' });
    expect(debuffAfterPlay(WORLDS, 'myth-zeus', false)).toBeNull();
    expect(debuffAfterPlay(WORLDS, 'myth-athena', true)).toBeNull();
  });
  const has = (a: string, b: string, tag: string) => BOSS_RELATIONS.some((r) => ((r.a === a && r.b === b) || (r.a === b && r.b === a)) && r.tag === tag);
  it('時代超え 5 組・神話内 2 組', () => {
    expect(has('king', 'myth-zeus', '玉座と王冠のビッグ3')).toBe(true);
    expect(has('ancient-pharaoh', 'myth-zeus', '玉座と王冠のビッグ3')).toBe(true);
    expect(has('ancient-scribe', 'myth-cthulhu', '禁断の古文書オタク仲間')).toBe(true);
    expect(has('ancient-queen', 'myth-athena', '美と知恵の女神会議')).toBe(true);
    expect(has('ancient-pharaoh', 'myth-anubis', 'エジプトの旧友タッグ')).toBe(true);
    expect(has('myth-hermes', 'myth-zeus', '天空の伝令＆主神タッグ')).toBe(true);
    expect(has('myth-athena', 'myth-zeus', 'オリンポスの知恵と雷タッグ')).toBe(true);
  });
  it('relationsOf と合体援軍', () => {
    expect(relationsOf('myth-zeus').map((r) => r.partnerId).sort()).toEqual(['ancient-pharaoh', 'chaos-dreamking', 'king', 'myth-athena', 'myth-hermes']);
    const dex = Object.fromEntries(BOSS_IDS.map((id) => [id, { defeats: 1 }]));
    const ids = reformedAllies(WORLDS, dex, 'ancient-pharaoh').map((a) => a.id);
    expect(ids).toContain('myth-zeus');
    expect(ids).not.toContain('myth-anubis'); // 逃亡型は味方にならない
    expect(reformedAllies(WORLDS, {}, 'ancient-pharaoh').map((a) => a.id)).not.toContain('myth-zeus');
  });
  it('相関の双方の ID が実在する', () => {
    const ids = new Set(WORLDS.flatMap((w) => w.stages.map((s) => s.boss.id)));
    for (const r of BOSS_RELATIONS) {
      expect(ids.has(r.a), r.a).toBe(true);
      expect(ids.has(r.b), r.b).toBe(true);
    }
  });
});

describe('神話リーダー着せ替え', () => {
  const withDefeated = (ids: string[]) => {
    const s = emptySlot();
    for (const id of ids) s.bossDex[id] = { defeats: 1, bestRank: 'B', bestRemaining: 10 };
    return unlockedSkinIds(s);
  };
  const MYTH_SKINS = ['myth-messenger', 'myth-abyss', 'myth-sage', 'myth-pegasus-knight'];
  it('定義があり、未撃破では解放されない', () => {
    for (const id of MYTH_SKINS) expect(SKINS.some((d) => d.id === id), id).toBe(true);
    for (const id of MYTH_SKINS) expect(withDefeated([])).not.toContain(id);
  });
  it('Stage1→messenger / Stage3→sage / Stage4→abyss', () => {
    expect(withDefeated(['myth-hermes'])).toContain('myth-messenger');
    expect(withDefeated(['myth-athena'])).toContain('myth-sage');
    expect(withDefeated(['myth-cthulhu'])).toContain('myth-abyss');
    expect(withDefeated(['myth-hermes'])).not.toContain('myth-abyss');
  });
  it('全 5 ボス撃破で pegasus-knight（4 体では出ない）', () => {
    expect(withDefeated(BOSS_IDS.slice(0, 4))).not.toContain('myth-pegasus-knight');
    expect(withDefeated(BOSS_IDS)).toContain('myth-pegasus-knight');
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
  let st = createGame(course, gates(), MYTH.stages[idx], weakness);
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

describe('myth balance: 道中 5/7 正解 → ボス 2〜3 問で撃破', () => {
  for (const [wname, weakness] of [['特定弱点', '算数'], ['ぜんぶ弱点', MIX_GENRE]] as const) {
    for (const c of COURSES) {
      MYTH.stages.forEach((stage, idx) => {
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
