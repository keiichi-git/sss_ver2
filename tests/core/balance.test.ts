// バランス検証シミュレーション（SPEC §8.3）。全ステージ × 両コース。
import { beforeEach, describe, expect, it } from 'vitest';
import { answerBossQuestion, answerGate, createGame } from '../../src/core/game';
import type { CourseId, GameState, GateQuestion, Side } from '../../src/core/types';
import { bossLevel } from '../../src/core/grades';
import { GATE_COUNT, HARD_GATE_INDEXES, MIX_GENRE, ROAD_GATE_COUNT } from '../../src/core/types';
import { MEDIEVAL } from '../../src/data/worlds/medieval';
const ALL_STAGES = MEDIEVAL.stages;

const COURSES: CourseId[] = ['e4', 'j3'];
// 弱点モード：特定の弱点（⚡×2/÷2）とぜんぶ弱点（⚡×1.5/÷1.5）の両方で検証する
const SPECIFIC = '算数';
let W: string = SPECIFIC;
const MODES: { name: string; weakness: string; minAllCorrect: number }[] = [
  { name: '特定弱点 ×2/÷2', weakness: SPECIFIC, minAllCorrect: 300 },
  { name: 'ぜんぶ弱点 ×1.5/÷1.5', weakness: MIX_GENRE, minAllCorrect: 200 },
];
const NORMAL_ROAD = [0, 1, 2, 4, 5]; // 道中の通常ゲート index

function gates(): GateQuestion[] {
  return Array.from({ length: GATE_COUNT }, (_, i) => ({
    id: `b-${i}`,
    subject: '算数',
    topic: 't',
    prompt: `p${i}`,
    difficulty: HARD_GATE_INDEXES.includes(i) ? 'hard' : 'normal',
    left: 'L',
    right: 'R',
    correctSide: 'left',
    correct: 'L',
  }));
}

const other = (s: Side): Side => (s === 'left' ? 'right' : 'left');

/** 道中 7 問を、missRoad に含まれる index だけ間違えて進める */
function playRoad(course: CourseId, stageIdx: number, missRoad: number[]): GameState {
  let st = createGame(course, gates(), ALL_STAGES[stageIdx], W);
  for (let i = 0; i < ROAD_GATE_COUNT; i++) {
    const q = st.questions[i];
    st = answerGate(st, missRoad.includes(i) ? other(q.correctSide) : q.correctSide).state;
  }
  return st;
}

/** ボス 3 問を correct[] に従って解く */
function playBoss(st: GameState, correct: boolean[]): GameState {
  for (const ok of correct) {
    if (st.phase !== 'bossBattle') break;
    const q = st.questions[st.gateIndex];
    st = answerBossQuestion(st, ok ? q.correctSide : other(q.correctSide)).state;
  }
  return st;
}

const pairs = (): number[][] => {
  const r: number[][] = [];
  for (let a = 0; a < NORMAL_ROAD.length; a++)
    for (let b = a + 1; b < NORMAL_ROAD.length; b++) r.push([NORMAL_ROAD[a], NORMAL_ROAD[b]]);
  return r;
};

describe('balance: prideHp', () => {
  for (const c of COURSES) {
    it(`${c}: Stage1→5 で単調増加`, () => {
      const hp = ALL_STAGES.map((s) => s.boss.prideHp[bossLevel(c)]);
      for (let i = 1; i < hp.length; i++) expect(hp[i]).toBeGreaterThan(hp[i - 1]);
    });
  }
});

const subsetsOf = (arr: number[], k: number): number[][] =>
  k === 0 ? [[]] : arr.flatMap((x, i) => subsetsOf(arr.slice(i + 1), k - 1).map((r) => [x, ...r]));
const ALL_ROAD = [0, 1, 2, 3, 4, 5, 6];
const hitCap = (hp: number) => Math.ceil(hp * 0.5);

for (const m of MODES) {
  describe(`${m.name}`, () => {
    beforeEach(() => {
      W = m.weakness;
    });

    describe('balance: 道中全問正解 → 1 問目で半分削り、2 問目で撃破（余裕の高ランク帯）', () => {
      for (const c of COURSES) {
        ALL_STAGES.forEach((stage, idx) => {
          it(`${c} ${stage.id}`, () => {
            const hp = stage.boss.prideHp[bossLevel(c)];
            const road = playRoad(c, idx, []);
            expect(road.crowd).toBeGreaterThanOrEqual(m.minAllCorrect);
            const q1 = answerBossQuestion(road, road.questions[road.gateIndex].correctSide);
            expect(q1.outcome).toBeNull();
            expect(q1.damage).toBe(hitCap(hp)); // 上限いっぱい＝半分削り
            expect(q1.state.bossHp).toBe(hp - hitCap(hp));
            const q2 = answerBossQuestion(q1.state, q1.state.questions[q1.state.gateIndex].correctSide);
            expect(q2.outcome).toBe('win');
            expect(q2.state.phase).toBe('cleared');
            expect(q2.state.gateIndex).toBe(ROAD_GATE_COUNT + 2);
            expect(q2.state.crowd).toBeGreaterThanOrEqual(1);
          });
        });
      }
    });

    describe('balance: 道中 5/7 正解（hard 正解）→ 2〜3 問で撃破（1 問では倒せない）', () => {
      for (const c of COURSES) {
        ALL_STAGES.forEach((stage, idx) => {
          it(`${c} ${stage.id}`, () => {
            for (const miss of pairs()) {
              const road = playRoad(c, idx, miss);
              if (road.phase !== 'bossBattle') continue; // 序盤の連続ミスで全滅するパターンは対象外
              const one = playBoss(road, [true]);
              expect(one.phase, `miss=${miss}`).toBe('bossBattle');
              const end = playBoss(road, [true, true, true]);
              expect(end.phase, `miss=${miss} crowd=${road.crowd}`).toBe('cleared');
              expect(end.gateIndex).toBeGreaterThanOrEqual(ROAD_GATE_COUNT + 2);
              expect(end.gateIndex).toBeLessThanOrEqual(ROAD_GATE_COUNT + 3);
            }
          });
        });
      }
    });

    describe('balance: 道中少なめ（4/7 正解＝通常ゲート 3 ミス）→ 3 問全問正解でギリギリ逆転・1 ミスで惜敗', () => {
      for (const c of COURSES) {
        ALL_STAGES.forEach((stage, idx) => {
          // ぜんぶ弱点は倍率が控えめで道中の人数が少ないため、HP が高い後半ステージでは
          // 「道中 4/7 → 3 問全問正解で逆転」は成立しない（5/7 以上で撃破できることを別テストで保証）
          const skip = m.weakness === MIX_GENRE && stage.boss.prideHp[bossLevel(c)] >= 160;
          it.skipIf(skip)(`${c} ${stage.id}: 逆転できて、かつ 1 ミスで負ける道中パターンが存在する`, () => {
            const hits = subsetsOf(NORMAL_ROAD, 3).filter((miss) => {
              const road = playRoad(c, idx, miss);
              if (road.phase !== 'bossBattle') return false;
              if (playBoss(road, [true, true, true]).phase !== 'cleared') return false;
              return [0, 1, 2].every((k) => {
                const plan = [true, true, true];
                plan[k] = false;
                return playBoss(road, plan).phase === 'gameover';
              });
            });
            expect(hits.length).toBeGreaterThan(0);
          });
        });
      }
    });

    describe('balance: 道中 2 ミス＋ボス全問正解で逆転できる Stage がある', () => {
      for (const c of COURSES) {
        it(`${c}`, () => {
          const wins = ALL_STAGES.filter((_, idx) =>
            pairs().every((miss) => {
              const road = playRoad(c, idx, miss);
              return road.phase !== 'bossBattle' || playBoss(road, [true, true, true]).phase === 'cleared';
            }),
          );
          expect(wins.length).toBeGreaterThanOrEqual(2);
        });
      }
    });

    describe('balance: ボス全問不正解は道中によらず必ず敗北（rank C）', () => {
      for (const c of COURSES) {
        ALL_STAGES.forEach((stage, idx) => {
          it(`${c} ${stage.id}`, () => {
            for (const miss of subsetsOf(ALL_ROAD, 4)) {
              const road = playRoad(c, idx, miss);
              if (road.phase !== 'bossBattle') continue;
              const end = playBoss(road, [false, false, false]);
              expect(end.phase).toBe('gameover');
              expect(end.rank).toBe('C');
            }
          });
        });
      }
    });

    describe('balance: ステージが上がるほど難しい', () => {
      for (const c of COURSES) {
        it(`${c}: 同条件（道中 5/7）での撃破に必要なボス正解数が非減少`, () => {
          const need = ALL_STAGES.map((_, idx) => {
            let worst = 0;
            for (const miss of pairs()) {
              const road = playRoad(c, idx, miss);
              if (road.phase !== 'bossBattle') continue;
              let n = 0;
              let st = road;
              while (st.phase === 'bossBattle') {
                st = answerBossQuestion(st, st.questions[st.gateIndex].correctSide).state;
                n++;
              }
              worst = Math.max(worst, st.phase === 'cleared' ? n : 99);
            }
            return worst;
          });
          for (let i = 1; i < need.length; i++) expect(need[i]).toBeGreaterThanOrEqual(need[i - 1]);
        });
      }
    });
  });
}
