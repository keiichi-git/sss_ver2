// World 2「古代」データ定義・相関・ごほうび・バランス（docs/tasks/step03.4-world2-ancient.md §2.1/§2.4/§3）
import { describe, expect, it } from 'vitest';
import { WORLDS, worldOfStage } from '../../src/data/worlds';
import { MEDIEVAL } from '../../src/data/worlds/medieval';
import { ANCIENT } from '../../src/data/worlds/ancient';
import { BOSS_RELATIONS } from '../../src/data/bossRelations';
import { relationsOf, reformedAllies } from '../../src/core/comboAssist';
import { debuffAfterPlay } from '../../src/core/debuffs';
import { SKINS } from '../../src/data/rewards';
import { unlockedSkinIds } from '../../src/core/rewards';
import { emptySlot } from '../../src/core/save';
import { answerBossQuestion, answerGate, createGame } from '../../src/core/game';
import { bossLevel } from '../../src/core/grades';
import { GATE_COUNT, HARD_GATE_INDEXES, MIX_GENRE, ROAD_GATE_COUNT } from '../../src/core/types';
import type { CourseId, GameState, GateQuestion, Side } from '../../src/core/types';

const BOSS_IDS = ['ancient-scribe', 'ancient-charioteer', 'ancient-dancer', 'ancient-queen', 'ancient-pharaoh'];
const KINDS = ['scribe', 'charioteer', 'dancer', 'queen', 'pharaoh'];
const WIN_TYPES = ['flee', 'flee', 'reform', 'reform', 'reform'];
const ELEM = [120, 145, 170, 200, 235];
const JR = [125, 150, 180, 210, 240];

describe('WORLDS / worldOfStage', () => {
  it('WORLDS = [medieval, ancient, myth]', () => {
    expect(WORLDS.map((w) => w.id)).toEqual(['medieval', 'ancient', 'myth', 'prehistoric', 'underground', 'future', 'space', 'chaos']);
    expect(WORLDS[0]).toBe(MEDIEVAL);
    expect(WORLDS[1]).toBe(ANCIENT);
  });
  it('worldOfStage', () => {
    for (let i = 1; i <= 5; i++) {
      expect(worldOfStage(`ancient-${i}`).id).toBe('ancient');
      expect(worldOfStage(`medieval-${i}`).id).toBe('medieval');
    }
  });
});

describe('ancient world data', () => {
  it('基本情報・UI テーマ', () => {
    expect(ANCIENT.id).toBe('ancient');
    expect(ANCIENT.name).toBe('古代');
    expect(ANCIENT.subtitle).toBe('砂漠帝国への逆襲');
    expect(ANCIENT.bossDebuff).toBe('curse');
    expect(ANCIENT.ui.assetDir).toBe('ancient');
    expect(ANCIENT.ui.bgmTheme).toBe('ancient');
    expect(ANCIENT.ui.startLabel).toBe('いざ進軍！');
    expect(ANCIENT.ui.dashLabel).toBe('疾風');
    expect(ANCIENT.ui.dashIconSrc).toBe('icon-horn.webp');
    expect(ANCIENT.ui.dashBonusLabel).toBe('📯疾風');
    expect(ANCIENT.ui.feverLabel).toBe('太陽フィーバー！');
    expect(ANCIENT.ui.gimmickLabels).toMatchObject({ guard: 'アヌビス衛兵', barricade: '古代石壁', barrel: '巨大石球', villager: '砂漠の旅人', shield: 'ホルスの護符' });
    expect(ANCIENT.ui.atmosphere).toMatchObject({
      fallbackSkyTop: '#38BDF8',
      fallbackSkyBottom: '#FDE68A',
      dustColor: 'rgba(234,195,120,0.6)',
      moteColor: '#FDE047',
      sunbeamColor: '255,215,120',
    });
    expect(ANCIENT.unlock?.requiresStageId).toBe('medieval-5');
  });

  it('5 ステージ・ボス定義', () => {
    expect(ANCIENT.stages).toHaveLength(5);
    ANCIENT.stages.forEach((s, i) => {
      const b = s.boss;
      expect(s.id).toBe(`ancient-${i + 1}`);
      expect(s.index).toBe(i + 1);
      expect(b.id).toBe(BOSS_IDS[i]);
      expect(b.visualKind).toBe(KINDS[i]);
      expect(b.winType).toBe(WIN_TYPES[i]);
      expect(b.prideHp.elem).toBe(ELEM[i]);
      expect(b.prideHp.jr).toBe(JR[i]);
      expect(b.secretLore.length).toBeGreaterThan(0);
      expect(b.taunts.length).toBeGreaterThanOrEqual(5);
      for (const k of ['introLine', 'winLine', 'loseLine', 'ultimateName', 'title', 'name'] as const) {
        expect(b[k], `${b.id}.${k}`).toBeTruthy();
      }
    });
  });

  it('prideHp は単調増加', () => {
    for (const lv of ['elem', 'jr'] as const) {
      const hp = ANCIENT.stages.map((s) => s.boss.prideHp[lv]);
      for (let i = 1; i < hp.length; i++) expect(hp[i]).toBeGreaterThan(hp[i - 1]);
    }
  });

  it('古代は同レベル中世より少し手応えアップ（最終ステージ）', () => {
    expect(ANCIENT.stages[4].boss.prideHp.elem).toBeGreaterThan(MEDIEVAL.stages[4].boss.prideHp.elem);
  });
});

describe('BOSS_RELATIONS', () => {
  const has = (a: string, b: string, tag: string) =>
    BOSS_RELATIONS.some((r) => ((r.a === a && r.b === b) || (r.a === b && r.b === a)) && r.tag === tag);
  it('中世×古代 5 組', () => {
    expect(has('elite-student', 'ancient-scribe', '時空のガリ勉・文通仲間')).toBe(true);
    expect(has('local-lord', 'ancient-charioteer', '強欲＆豪快の悪友コンビ')).toBe(true);
    expect(has('noble', 'ancient-queen', '美意識バチバチの扇子ライバル')).toBe(true);
    expect(has('prince', 'ancient-dancer', 'ひみつの推し＆スター関係')).toBe(true);
    expect(has('king', 'ancient-pharaoh', '玉座を背負う好敵手')).toBe(true);
  });
  it('古代内 3 組', () => {
    expect(has('ancient-queen', 'ancient-pharaoh', '砂漠帝国の王室タッグ')).toBe(true);
    expect(has('ancient-dancer', 'ancient-queen', '宮廷の華・師弟コンビ')).toBe(true);
    expect(has('ancient-scribe', 'ancient-charioteer', '頭脳とパワーの凸凹コンビ')).toBe(true);
  });
  it('relationsOf は古代 ID で動く（どちら側でも）', () => {
    const p = (id: string) => relationsOf(id).map((r) => r.partnerId).sort();
    expect(p('ancient-scribe')).toEqual(['ancient-charioteer', 'elite-student', 'myth-cthulhu']);
    expect(p('ancient-queen')).toEqual(['ancient-dancer', 'ancient-pharaoh', 'myth-athena', 'noble']);
    expect(p('ancient-pharaoh')).toEqual(['ancient-queen', 'king', 'myth-anubis', 'myth-zeus']);
    expect(p('king')).toContain('ancient-pharaoh');
    expect(relationsOf('ancient-queen').every((r) => !!r.rel.tag && !!r.rel.enemyLine)).toBe(true);
  });
  it('相関の双方の ID が実在する', () => {
    const ids = new Set(WORLDS.flatMap((w) => w.stages.map((s) => s.boss.id)));
    for (const r of BOSS_RELATIONS) {
      expect(ids.has(r.a), r.a).toBe(true);
      expect(ids.has(r.b), r.b).toBe(true);
    }
  });
});

describe('reformedAllies / debuff', () => {
  it('撃破済みの古代改心ボスが味方になる（逃亡型は含まれない）', () => {
    const dex = Object.fromEntries(BOSS_IDS.map((id) => [id, { defeats: 1 }]));
    const ids = reformedAllies(WORLDS, dex, 'king').map((a) => a.id);
    expect(ids).toEqual(expect.arrayContaining(['ancient-dancer', 'ancient-queen', 'ancient-pharaoh']));
    expect(ids).not.toContain('ancient-scribe');
    expect(ids).not.toContain('ancient-charioteer');
    expect(reformedAllies(WORLDS, dex, 'ancient-queen').map((a) => a.id)).not.toContain('ancient-queen');
    expect(reformedAllies(WORLDS, {}, 'king').map((a) => a.id)).not.toContain('ancient-dancer');
  });
  it('ファラオ撃破で curse', () => {
    expect(debuffAfterPlay(WORLDS, 'ancient-pharaoh', true)).toEqual({ kind: 'curse', sourceBossId: 'ancient-pharaoh' });
    expect(debuffAfterPlay(WORLDS, 'ancient-pharaoh', false)).toBeNull();
    expect(debuffAfterPlay(WORLDS, 'ancient-queen', true)).toBeNull();
  });
});

describe('古代リーダー着せ替え', () => {
  const withDefeated = (ids: string[]) => {
    const s = emptySlot();
    for (const id of ids) s.bossDex[id] = { defeats: 1, bestRank: 'B', bestRemaining: 10 };
    return unlockedSkinIds(s);
  };
  it('定義が存在する', () => {
    for (const id of ['ancient-traveler', 'ancient-priest', 'ancient-pharaoh', 'ancient-camel-knight']) {
      expect(SKINS.some((d) => d.id === id), id).toBe(true);
    }
  });
  it('未撃破では解放されない', () => {
    const u = withDefeated([]);
    for (const id of ['ancient-traveler', 'ancient-priest', 'ancient-pharaoh', 'ancient-camel-knight']) expect(u).not.toContain(id);
  });
  it('書記官 → traveler / 踊り子 → priest / ファラオ → pharaoh', () => {
    expect(withDefeated(['ancient-scribe'])).toContain('ancient-traveler');
    expect(withDefeated(['ancient-scribe'])).not.toContain('ancient-priest');
    expect(withDefeated(['ancient-dancer'])).toContain('ancient-priest');
    expect(withDefeated(['ancient-pharaoh'])).toContain('ancient-pharaoh');
    expect(withDefeated(['ancient-pharaoh'])).not.toContain('ancient-camel-knight');
  });
  it('全 5 ボス撃破で camel-knight（4 体では出ない）', () => {
    expect(withDefeated(BOSS_IDS.slice(0, 4))).not.toContain('ancient-camel-knight');
    expect(withDefeated(BOSS_IDS)).toContain('ancient-camel-knight');
  });
});

// ---- バランス：道中 5/7 正解 → ボス 2〜3 問で撃破（remainingSec≈3 の速答） ----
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
  let st = createGame(course, gates(), ANCIENT.stages[idx], weakness);
  for (let i = 0; i < ROAD_GATE_COUNT; i++) {
    const q = st.questions[i];
    st = answerGate(st, miss.includes(i) ? other(q.correctSide) : q.correctSide).state;
  }
  return st;
}
/** 全問正解で何問目に撃破できるか（撃破不能なら 99） */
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

describe('ancient balance: 道中 5/7 正解 → ボス 2〜3 問で撃破', () => {
  for (const [wname, weakness] of [['特定弱点', '算数'], ['ぜんぶ弱点', MIX_GENRE]] as const) {
    for (const c of COURSES) {
      ANCIENT.stages.forEach((stage, idx) => {
        it(`${wname} ${c} ${stage.id} (HP ${stage.boss.prideHp[bossLevel(c)]})`, () => {
          const counts: Record<string, number> = {};
          for (const miss of pairs) {
            const road = playRoad(c, idx, miss, weakness);
            if (road.phase !== 'bossBattle') continue;
            const n = bossAnswersToWin(road);
            counts[`miss${miss.join(',')}(crowd${road.crowd})`] = n;
            expect(n, `miss=${miss} crowd=${road.crowd}`).toBeGreaterThanOrEqual(2);
            expect(n, `miss=${miss} crowd=${road.crowd}`).toBeLessThanOrEqual(3);
          }
          // eslint-disable-next-line no-console
          console.log(`[ancient-balance] ${wname} ${c} ${stage.id}`, JSON.stringify(counts));
        });
      });
    }
  }
});
