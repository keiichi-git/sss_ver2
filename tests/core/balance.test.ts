// バランス検証シミュレーション（SPEC §8.3）。全ステージ × 両コース。
import { beforeEach, describe, expect, it } from 'vitest';
import { answerBossQuestion, answerGate, createGame } from '../../src/core/game';
import type { CourseId, GameState, GateQuestion, Side } from '../../src/core/types';
import { GATE_COUNT, HARD_GATE_INDEXES, MIX_GENRE, ROAD_GATE_COUNT } from '../../src/core/types';
import { ALL_STAGES } from '../../src/data/worlds';

const COURSES: CourseId[] = ['elem4', 'jr3'];
// 弱点モード：特定の弱点（⚡×2/÷2）とぜんぶ弱点（⚡×1.5/÷1.5）の両方で検証する
const SPECIFIC = '算数';
let W: string = SPECIFIC;
const MODES: { name: string; weakness: string; minAllCorrect: number; bossNeed: number }[] = [
  { name: '特定弱点 ×2/÷2', weakness: SPECIFIC, minAllCorrect: 300, bossNeed: 2 },
  // ぜんぶ弱点は倍率が控えめな分、最終ボスは 3 問目までに撃破できればよい
  { name: 'ぜんぶ弱点 ×1.5/÷1.5', weakness: MIX_GENRE, minAllCorrect: 200, bossNeed: 3 },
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
      const hp = ALL_STAGES.map((s) => s.boss.prideHp[c]);
      for (let i = 1; i < hp.length; i++) expect(hp[i]).toBeGreaterThan(hp[i - 1]);
    });
  }
});

for (const m of MODES) {
  describe(`${m.name}`, () => {
    beforeEach(() => {
      W = m.weakness;
    });
    describe('balance: 道中 5/7 正解（hard 正解）→ ボス最初の 2 問（ぜんぶ弱点は 3 問）で撃破', () => {
      for (const c of COURSES) {
        ALL_STAGES.forEach((stage, idx) => {
          it(`${c} ${stage.id}`, () => {
            for (const miss of pairs()) {
              const road = playRoad(c, idx, miss);
              if (road.phase !== 'bossBattle') continue; // 序盤の連続ミスで全滅するパターンは対象外
              const end = playBoss(road, [true, true, true].map((_, i) => i < m.bossNeed));
              expect(end.phase, `miss=${miss} crowd=${road.crowd}`).toBe('cleared');
              expect(end.gateIndex).toBeLessThanOrEqual(ROAD_GATE_COUNT + m.bossNeed);
            }
          });
        });
      }
    });

    describe('balance: 道中全問正解は余裕で撃破・高ランク', () => {
      for (const c of COURSES) {
        ALL_STAGES.forEach((stage, idx) => {
          it(`${c} ${stage.id}`, () => {
            const road = playRoad(c, idx, []);
            expect(road.crowd).toBeGreaterThanOrEqual(m.minAllCorrect);
            const end = playBoss(road, [true, true, true]);
            expect(end.phase).toBe('cleared');
            expect(end.rank).toBe('S');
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

    describe('balance: 道中で増えず（3/7 以下）ボス全問不正解なら必ず敗北', () => {
      for (const c of COURSES) {
        ALL_STAGES.forEach((stage, idx) => {
          it(`${c} ${stage.id}`, () => {
            // 通常ゲートを 3 問以上落とす全パターン（hard は正解のまま／落としたパターンも含める）
            const all = [0, 1, 2, 3, 4, 5, 6];
            const subsets: number[][] = [];
            for (let m = 0; m < 1 << all.length; m++) {
              const miss = all.filter((i) => m & (1 << i));
              if (miss.length >= 4) subsets.push(miss); // 正解 3/7 以下
            }
            for (const miss of subsets) {
              const road = playRoad(c, idx, miss);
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
