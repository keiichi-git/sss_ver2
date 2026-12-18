// World 6「未来」データ定義・解放・相関・ハッキング・ごほうび・バランス（docs/tasks/step04.8-world6-future.md）
import { describe, expect, it } from 'vitest';
import { WORLDS, worldOfStage } from '../../src/data/worlds';
import { FUTURE } from '../../src/data/worlds/future';
import { UNDERGROUND as PREV } from '../../src/data/worlds/underground';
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

const BOSS_IDS = ['future-elite', 'future-secbot', 'future-hacker', 'future-ceo', 'future-ai'];
const KINDS = ['elite', 'secbot', 'hacker', 'ceo', 'ai'];
const WIN_TYPES = ['flee', 'flee', 'reform', 'reform', 'reform'];
const ELEM = [140, 165, 195, 225, 265];
const JR = [145, 170, 200, 230, 270];

describe('future world data', () => {
  it('WORLDS の 6 番目に登録され、ステージから引ける', () => {
    expect(WORLDS.map((w) => w.id)).toEqual(['medieval', 'ancient', 'myth', 'prehistoric', 'underground', 'future', 'space', 'chaos']);
    for (let i = 1; i <= 5; i++) expect(worldOfStage(`future-${i}`).id).toBe('future');
  });
  it('基本情報・UI テーマ', () => {
    expect(FUTURE.name).toBe('未来');
    expect(FUTURE.subtitle).toBe('ネオン・メガシティ');
    expect(FUTURE.bossDebuff).toBe('hacking');
    expect(FUTURE.unlock?.requiresStageId).toBe('underground-5');
    expect(FUTURE.ui).toMatchObject({ startLabel: 'いざアクセス！', dashLabel: 'ブースト', dashIconSrc: 'icon-bolt.webp', dashBonusLabel: '⚡ブースト', feverLabel: 'サイバーフィーバー！', assetDir: 'future', bgmTheme: 'future' });
    expect(FUTURE.ui.gimmickLabels).toMatchObject({ guard: '警備ドローン', barricade: 'レーザー柵', barrel: 'エネルギー球', villager: '迷子の市民', shield: 'ホログラム盾', treasure: 'サイバー宝箱' });
    expect(FUTURE.ui.atmosphere).toMatchObject({ fallbackSkyTop: '#0284C7', fallbackSkyBottom: '#A5F3FC', moteColor: '#22D3EE', sunbeamColor: '186,230,253' });
  });
  it('5 ステージ・ボス定義・攻撃エフェクト登録', () => {
    expect(FUTURE.stages).toHaveLength(5);
    FUTURE.stages.forEach((s, i) => {
      const b = s.boss;
      expect(s.id).toBe(`future-${i + 1}`);
      expect(b.id).toBe(BOSS_IDS[i]);
      expect(b.visualKind).toBe(KINDS[i]);
      expect(b.winType).toBe(WIN_TYPES[i]);
      expect(b.prideHp).toEqual({ elem: ELEM[i], jr: JR[i] });
      expect(b.taunts.length).toBeGreaterThanOrEqual(5);
      for (const k of ['introLine', 'winLine', 'loseLine', 'ultimateName', 'ultimateLine', 'title', 'name', 'secretLore'] as const) expect(b[k], `${b.id}.${k}`).toBeTruthy();
      expect(ATTACK_DRAWERS[b.visualKind], b.visualKind).toBeTypeOf('function');
    });
  });
  it('prideHp は単調増加・地底より手応えアップ', () => {
    for (const lv of ['elem', 'jr'] as const) {
      const hp = FUTURE.stages.map((s) => s.boss.prideHp[lv]);
      for (let i = 1; i < hp.length; i++) expect(hp[i]).toBeGreaterThan(hp[i - 1]);
      expect(FUTURE.stages[4].boss.prideHp[lv]).toBeGreaterThan(PREV.stages[4].boss.prideHp[lv]);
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
  it('新規データでは未解放、underground-4 までは未解放', () => {
    expect(isWorldUnlocked(emptySlot(), FUTURE, ALL_STAGES)).toBe(false);
    expect(isWorldUnlocked(slotWith(['underground-1', 'underground-2', 'underground-3', 'underground-4']), FUTURE, ALL_STAGES)).toBe(false);
  });
  it('underground-5 クリア（または図鑑で地底大帝撃破）で解放', () => {
    expect(isWorldUnlocked(slotWith(['underground-5']), FUTURE, ALL_STAGES)).toBe(true);
    expect(isWorldUnlocked(slotWith([], ['underground-emperor']), FUTURE, ALL_STAGES)).toBe(true);
  });
  it('未来ステージは順次解放（Stage1 は常に開く）', () => {
    expect(isStageUnlocked(emptySlot(), FUTURE, 1)).toBe(true);
    expect(isStageUnlocked(emptySlot(), FUTURE, 2)).toBe(false);
    expect(isStageUnlocked(slotWith(['future-1']), FUTURE, 2)).toBe(true);
    expect(isStageUnlocked(slotWith(['future-1']), FUTURE, 3)).toBe(false);
    expect(isStageUnlocked(slotWith(['future-1', 'future-2', 'future-3', 'future-4']), FUTURE, 5)).toBe(true);
  });
});

describe('ハッキング・相関', () => {
  it('暴走マザー AI 撃破で hacking', () => {
    expect(debuffAfterPlay(WORLDS, 'future-ai', true)).toEqual({ kind: 'hacking', sourceBossId: 'future-ai' });
    expect(debuffAfterPlay(WORLDS, 'future-ai', false)).toBeNull();
    expect(debuffAfterPlay(WORLDS, 'future-ceo', true)).toBeNull();
  });
  const has = (a: string, b: string, tag: string) => BOSS_RELATIONS.some((r) => ((r.a === a && r.b === b) || (r.a === b && r.b === a)) && r.tag === tag);
  it('時代超え 3 組・未来内 2 組', () => {
    expect(has('elite-student', 'future-hacker', '勉強×デジタル攻略コンビ')).toBe(true);
    expect(has('local-lord', 'future-ceo', 'お金とビジネス大好き悪友コンビ')).toBe(true);
    expect(has('underground-crystal', 'future-secbot', 'カッチカチ装甲ガード隊')).toBe(true);
    expect(has('future-elite', 'future-ceo', 'メガ企業の上司＆エリートタッグ')).toBe(true);
    expect(has('future-secbot', 'future-ai', 'メガシティ防衛ネットワーク')).toBe(true);
  });
  it('relationsOf と合体援軍', () => {
    expect(relationsOf('future-ai').map((r) => r.partnerId)).toEqual(['future-secbot', 'space-emperor']);
    const dex = Object.fromEntries(BOSS_IDS.map((id) => [id, { defeats: 1 }]));
    const ids = reformedAllies(WORLDS, dex, 'future-elite').map((a) => a.id);
    expect(ids).toContain('future-ceo');
    const ids2 = reformedAllies(WORLDS, dex, 'future-ai').map((a) => a.id);
    expect(ids2).not.toContain('future-secbot'); // 逃亡型は味方にならない
    expect(reformedAllies(WORLDS, {}, 'future-elite').map((a) => a.id)).not.toContain('future-ceo');
  });
  it('相関の双方の ID が実在する', () => {
    const ids = new Set(WORLDS.flatMap((w) => w.stages.map((s) => s.boss.id)));
    for (const r of BOSS_RELATIONS) {
      expect(ids.has(r.a), r.a).toBe(true);
      expect(ids.has(r.b), r.b).toBe(true);
    }
  });
});

describe('未来リーダー着せ替え・称号', () => {
  const withDefeated = (ids: string[]) => {
    const s = emptySlot();
    for (const id of ids) s.bossDex[id] = { defeats: 1, bestRank: 'B', bestRemaining: 10 };
    return unlockedSkinIds(s);
  };
  const SK = ['future-hacker', 'future-patrol', 'future-engineer', 'future-hoverbike-knight'];
  it('定義があり、未撃破では解放されない', () => {
    for (const id of SK) expect(SKINS.some((d) => d.id === id), id).toBe(true);
    for (const id of SK) expect(withDefeated([])).not.toContain(id);
  });
  it('Stage1→hacker / Stage2→patrol / Stage4→engineer', () => {
    expect(withDefeated(['future-elite'])).toContain('future-hacker');
    expect(withDefeated(['future-secbot'])).toContain('future-patrol');
    expect(withDefeated(['future-ceo'])).toContain('future-engineer');
    expect(withDefeated(['future-elite'])).not.toContain('future-engineer');
  });
  it('全 5 ボス撃破で hoverbike-knight（4 体では出ない）', () => {
    expect(withDefeated(BOSS_IDS.slice(0, 4))).not.toContain('future-hoverbike-knight');
    expect(withDefeated(BOSS_IDS)).toContain('future-hoverbike-knight');
  });
  it('称号 title-future-hero は全 5 ボス撃破', () => {
    const t = (ids: string[]) => {
      const s = emptySlot();
      for (const id of ids) s.bossDex[id] = { defeats: 1, bestRank: 'B', bestRemaining: 10 };
      return unlockedTitleIds(s);
    };
    expect(t(BOSS_IDS.slice(0, 4))).not.toContain('title-future-hero');
    expect(t(BOSS_IDS)).toContain('title-future-hero');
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
  let st = createGame(course, gates(), FUTURE.stages[idx], weakness);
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

describe('future balance: 道中 5/7 正解 → ボス 2〜3 問で撃破', () => {
  for (const [wname, weakness] of [['特定弱点', '算数'], ['ぜんぶ弱点', MIX_GENRE]] as const) {
    for (const c of COURSES) {
      FUTURE.stages.forEach((stage, idx) => {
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
