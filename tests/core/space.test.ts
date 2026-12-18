// World 7「宇宙」データ定義・解放・相関・ハッキング・ごほうび・バランス（docs/tasks/step04.9-world7-space.md）
import { describe, expect, it } from 'vitest';
import { WORLDS, worldOfStage } from '../../src/data/worlds';
import { SPACE } from '../../src/data/worlds/space';
import { FUTURE as PREV } from '../../src/data/worlds/future';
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

const BOSS_IDS = ['space-pirate', 'space-alien', 'space-admiral', 'space-princess', 'space-emperor'];
const KINDS = ['pirate', 'alien', 'admiral', 'princess', 'emperor'];
const WIN_TYPES = ['flee', 'flee', 'reform', 'reform', 'reform'];
const ELEM = [145, 170, 200, 235, 275];
const JR = [150, 175, 205, 240, 280];

describe('space world data', () => {
  it('WORLDS の 7 番目に登録され、ステージから引ける', () => {
    expect(WORLDS.map((w) => w.id)).toEqual(['medieval', 'ancient', 'myth', 'prehistoric', 'underground', 'future', 'space', 'chaos']);
    for (let i = 1; i <= 5; i++) expect(worldOfStage(`space-${i}`).id).toBe('space');
  });
  it('基本情報・UI テーマ', () => {
    expect(SPACE.name).toBe('宇宙');
    expect(SPACE.subtitle).toBe('銀河帝国からの解放');
    expect(SPACE.bossDebuff).toBe('highGravity');
    expect(SPACE.unlock?.requiresStageId).toBe('future-5');
    expect(SPACE.ui).toMatchObject({ startLabel: 'いざ発進！', dashLabel: 'ワープ', dashIconSrc: 'icon-rocket.webp', dashBonusLabel: '🚀ワープ', feverLabel: 'ギャラクシーフィーバー！', assetDir: 'space', bgmTheme: 'space' });
    expect(SPACE.ui.gimmickLabels).toMatchObject({ guard: '宇宙トルーパー', barricade: '隕石バリケード', barrel: '燃える隕石', villager: '迷子の宇宙飛行士', shield: 'プラズマ盾', treasure: '星雲の宝玉' });
    expect(SPACE.ui.atmosphere).toMatchObject({ fallbackSkyTop: '#0F172A', fallbackSkyBottom: '#4C1D95', moteColor: '#FDE047', sunbeamColor: '224,231,255' });
  });
  it('5 ステージ・ボス定義・攻撃エフェクト登録（emperor はワールド別）', () => {
    expect(SPACE.stages).toHaveLength(5);
    SPACE.stages.forEach((s, i) => {
      const b = s.boss;
      expect(s.id).toBe(`space-${i + 1}`);
      expect(b.id).toBe(BOSS_IDS[i]);
      expect(b.visualKind).toBe(KINDS[i]);
      expect(b.winType).toBe(WIN_TYPES[i]);
      expect(b.prideHp).toEqual({ elem: ELEM[i], jr: JR[i] });
      expect(b.taunts.length).toBeGreaterThanOrEqual(5);
      for (const k of ['introLine', 'winLine', 'loseLine', 'ultimateName', 'ultimateLine', 'title', 'name', 'secretLore'] as const) expect(b[k], `${b.id}.${k}`).toBeTruthy();
      expect(ATTACK_DRAWERS[`space/${b.visualKind}`] ?? ATTACK_DRAWERS[b.visualKind], b.visualKind).toBeTypeOf('function');
    });
    // 地底の emperor と visualKind が同じなので、宇宙側は別の演出を持つ
    expect(ATTACK_DRAWERS['space/emperor']).toBeTypeOf('function');
    expect(ATTACK_DRAWERS['space/emperor']).not.toBe(ATTACK_DRAWERS.emperor);
  });
  it('prideHp は単調増加・未来より手応えアップ', () => {
    for (const lv of ['elem', 'jr'] as const) {
      const hp = SPACE.stages.map((s) => s.boss.prideHp[lv]);
      for (let i = 1; i < hp.length; i++) expect(hp[i]).toBeGreaterThan(hp[i - 1]);
      expect(SPACE.stages[4].boss.prideHp[lv]).toBeGreaterThan(PREV.stages[4].boss.prideHp[lv]);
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
  it('新規データでは未解放、future-4 までは未解放', () => {
    expect(isWorldUnlocked(emptySlot(), SPACE, ALL_STAGES)).toBe(false);
    expect(isWorldUnlocked(slotWith(['future-1', 'future-2', 'future-3', 'future-4']), SPACE, ALL_STAGES)).toBe(false);
  });
  it('future-5 クリア（または図鑑でマザーAI撃破）で解放', () => {
    expect(isWorldUnlocked(slotWith(['future-5']), SPACE, ALL_STAGES)).toBe(true);
    expect(isWorldUnlocked(slotWith([], ['future-ai']), SPACE, ALL_STAGES)).toBe(true);
  });
  it('宇宙ステージは順次解放（Stage1 は常に開く）', () => {
    expect(isStageUnlocked(emptySlot(), SPACE, 1)).toBe(true);
    expect(isStageUnlocked(emptySlot(), SPACE, 2)).toBe(false);
    expect(isStageUnlocked(slotWith(['space-1']), SPACE, 2)).toBe(true);
    expect(isStageUnlocked(slotWith(['space-1']), SPACE, 3)).toBe(false);
    expect(isStageUnlocked(slotWith(['space-1', 'space-2', 'space-3', 'space-4']), SPACE, 5)).toBe(true);
  });
});

describe('高重力・相関', () => {
  it('銀河皇帝撃破で highGravity', () => {
    expect(debuffAfterPlay(WORLDS, 'space-emperor', true)).toEqual({ kind: 'highGravity', sourceBossId: 'space-emperor' });
    expect(debuffAfterPlay(WORLDS, 'space-emperor', false)).toBeNull();
    expect(debuffAfterPlay(WORLDS, 'space-princess', true)).toBeNull();
  });
  const has = (a: string, b: string, tag: string) => BOSS_RELATIONS.some((r) => ((r.a === a && r.b === b) || (r.a === b && r.b === a)) && r.tag === tag);
  it('時代超え 5 組・宇宙内 2 組', () => {
    expect(has('future-ai', 'space-emperor', '超知能・銀河同盟')).toBe(true);
    expect(has('future-elite', 'space-alien', 'カタカナ語＆書類チェック同盟')).toBe(true);
    expect(has('ancient-dancer', 'space-princess', '時空を超えたステージ衣装仲間')).toBe(true);
    expect(has('myth-hermes', 'space-pirate', '空と宇宙のスピード自慢コンビ')).toBe(true);
    expect(has('future-secbot', 'space-admiral', 'カッチカチ装甲ガード隊')).toBe(true);
    expect(has('space-admiral', 'space-emperor', '銀河帝国フラッグシップ艦隊')).toBe(true);
    expect(has('space-princess', 'space-emperor', '星雲と玉座のロイヤル銀河タッグ')).toBe(true);
  });
  it('relationsOf と合体援軍', () => {
    expect(relationsOf('space-emperor').map((r) => r.partnerId).sort()).toEqual(['future-ai', 'space-admiral', 'space-princess']);
    const dex = Object.fromEntries(BOSS_IDS.map((id) => [id, { defeats: 1 }]));
    const ids = reformedAllies(WORLDS, dex, 'space-emperor').map((a) => a.id);
    expect(ids).toContain('space-admiral');
    expect(ids).toContain('space-princess');
    expect(reformedAllies(WORLDS, {}, 'space-emperor').map((a) => a.id)).not.toContain('space-admiral');
  });
  it('相関の双方の ID が実在する', () => {
    const ids = new Set(WORLDS.flatMap((w) => w.stages.map((s) => s.boss.id)));
    for (const r of BOSS_RELATIONS) {
      expect(ids.has(r.a), r.a).toBe(true);
      expect(ids.has(r.b), r.b).toBe(true);
    }
  });
});

describe('宇宙リーダー着せ替え・称号', () => {
  const withDefeated = (ids: string[]) => {
    const s = emptySlot();
    for (const id of ids) s.bossDex[id] = { defeats: 1, bestRank: 'B', bestRemaining: 10 };
    return unlockedSkinIds(s);
  };
  const SK = ['space-ranger', 'space-nebula', 'space-admiral', 'space-ufo-knight'];
  it('定義があり、未撃破では解放されない', () => {
    for (const id of SK) expect(SKINS.some((d) => d.id === id), id).toBe(true);
    for (const id of SK) expect(withDefeated([])).not.toContain(id);
  });
  it('Stage1→ranger / Stage2→nebula / Stage3→admiral', () => {
    expect(withDefeated(['space-pirate'])).toContain('space-ranger');
    expect(withDefeated(['space-alien'])).toContain('space-nebula');
    expect(withDefeated(['space-admiral'])).toContain('space-admiral');
    expect(withDefeated(['space-pirate'])).not.toContain('space-admiral');
  });
  it('全 5 ボス撃破で ufo-knight（4 体では出ない）', () => {
    expect(withDefeated(BOSS_IDS.slice(0, 4))).not.toContain('space-ufo-knight');
    expect(withDefeated(BOSS_IDS)).toContain('space-ufo-knight');
  });
  it('称号 title-space-hero は全 5 ボス撃破', () => {
    const t = (ids: string[]) => {
      const s = emptySlot();
      for (const id of ids) s.bossDex[id] = { defeats: 1, bestRank: 'B', bestRemaining: 10 };
      return unlockedTitleIds(s);
    };
    expect(t(BOSS_IDS.slice(0, 4))).not.toContain('title-space-hero');
    expect(t(BOSS_IDS)).toContain('title-space-hero');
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
  let st = createGame(course, gates(), SPACE.stages[idx], weakness);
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

describe('space balance: 道中 5/7 正解 → ボス 2〜3 問で撃破', () => {
  for (const [wname, weakness] of [['特定弱点', '算数'], ['ぜんぶ弱点', MIX_GENRE]] as const) {
    for (const c of COURSES) {
      SPACE.stages.forEach((stage, idx) => {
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
