// ステップ 2.4a：buildQuestionSet の背伸び・受験対策・既存ルール共存（SPEC のみを根拠）
import { describe, expect, it } from 'vitest';
import { mapSubject, nextGrade } from '../../src/core/grades';
import { buildQuestionSet } from '../../src/core/questions';
import { mulberry32 } from '../../src/core/rng';
import { GATE_COUNT, MIX_GENRE } from '../../src/core/types';
import type { CourseId, ExamTier, GateQuestion, Question, RevengeEntry } from '../../src/core/types';
import { QUESTION_BANK } from '../../src/data/allBanks';
import { COURSES } from '../../src/data/courses';
import { FUN_GENRES } from '../../src/data/fun/index';

const GRADES: CourseId[] = ['e1', 'e2', 'e3', 'e4', 'e5', 'e6', 'j1', 'j2', 'j3'];
const STRETCH_IDX = [3, 6, 8, 9];
const seeds = Array.from({ length: 30 }, (_, i) => i + 1);

const bankOf = (key: 'exam-junior' | 'exam-high' | CourseId, subject?: string): Question[] => {
  const b = QUESTION_BANK[key] ?? {};
  return subject ? (b[subject] ?? []) : Object.values(b).flat();
};
const idsOf = (qs: Question[]) => new Set(qs.map((q) => q.id));
const subjectsOf = (c: CourseId) => COURSES[c].subjects.map((s) => s.id);
const isGen = (id: string, c: CourseId) => id.startsWith(`gen-${c}-`);

const build = (
  course: CourseId,
  genre: string,
  seed: number,
  opts?: Parameters<typeof buildQuestionSet>[7],
  focus = true,
  pool: RevengeEntry[] = [],
  revenge = false,
) => buildQuestionSet(course, genre, QUESTION_BANK, mulberry32(seed), focus, pool, revenge, opts);

const entry = (q: Question, i = 1): RevengeEntry => ({
  id: q.id, subject: q.subject, topic: q.topic, difficulty: q.difficulty, missedAt: i,
});

describe('背伸び：勝負どころ 4 問（index 3,6,8,9）が 1 学年上', () => {
  for (const course of GRADES.filter((c) => c !== 'j3')) {
    const target = nextGrade(course)!;
    for (const subject of subjectsOf(course)) {
      const mapped = mapSubject(subject, subjectsOf(target));
      it(`${course}→${target} / ${subject}${mapped ? `（→${mapped}）` : '（読み替え不可＝通常問題）'}`, () => {
        for (const seed of seeds) {
          const set = build(course, subject, seed, { stretchMode: true });
          expect(set).toHaveLength(GATE_COUNT);
          set.forEach((g, i) => {
            if (STRETCH_IDX.includes(i) && mapped) {
              expect(g.isStretch, `#${i}`).toBe(true);
              expect(g.subject).toBe(mapped);
              const fromTarget = idsOf(bankOf(target, mapped)).has(g.id) || isGen(g.id, target);
              expect(fromTarget, `${g.id} は ${target} の問題のはず`).toBe(true);
            } else {
              expect(!!g.isStretch, `#${i}`).toBe(false);
              const own = idsOf(bankOf(course, subject)).has(g.id) || isGen(g.id, course);
              expect(own, `${g.id} は ${course} の問題のはず`).toBe(true);
            }
          });
        }
      });
    }
  }

  it('背伸び OFF（stretchMode false / 未指定）では isStretch が一切付かない', () => {
    for (const seed of seeds) {
      for (const opts of [undefined, {}, { stretchMode: false }])
        for (const g of build('e4', '漢字', seed, opts)) expect(!!g.isStretch).toBe(false);
    }
  });

  it('お遊び分野（ネットミーム・雑学）は背伸びにならない', () => {
    for (const genre of FUN_GENRES)
      for (const seed of seeds) {
        const set = build('e5', genre, seed, { stretchMode: true });
        expect(set).toHaveLength(GATE_COUNT);
        for (const g of set) expect(!!g.isStretch).toBe(false);
      }
  });

  it('ミックス（未選択）でも 10 問・背伸びは index 3,6,8,9 のみ', () => {
    let stretched = 0;
    for (const seed of seeds) {
      const set = build('e4', MIX_GENRE, seed, { stretchMode: true }, false);
      expect(set).toHaveLength(GATE_COUNT);
      set.forEach((g, i) => {
        if (g.isStretch) {
          expect(STRETCH_IDX).toContain(i);
          stretched++;
        }
      });
    }
    expect(stretched).toBeGreaterThan(0);
  });

  it('j3：高校受験パックの難関（top）／自動生成は j3 の数学', () => {
    const top = idsOf(bankOf('exam-high').filter((q) => q.tier === 'top'));
    for (const subject of subjectsOf('j3')) {
      for (const seed of seeds) {
        const set = build('j3', subject, seed, { stretchMode: true });
        expect(set).toHaveLength(GATE_COUNT);
        set.forEach((g, i) => {
          if (STRETCH_IDX.includes(i)) {
            expect(g.isStretch, `${subject} #${i}`).toBe(true);
            expect(top.has(g.id) || isGen(g.id, 'j3'), `${g.id} は exam-high top か数学の自動生成`).toBe(true);
          } else {
            expect(!!g.isStretch).toBe(false);
          }
        });
      }
    }
  });

  it('背伸びでも ID・prompt の重複なし', () => {
    for (const course of GRADES)
      for (const subject of subjectsOf(course))
        for (const seed of seeds.slice(0, 10)) {
          const set = build(course, subject, seed, { stretchMode: true });
          expect(new Set(set.map((g) => g.id)).size).toBe(set.length);
          expect(new Set(set.map((g) => g.prompt)).size).toBe(set.length);
        }
  });

  it('背伸び問題も左右に正解があり、左右配置がランダム', () => {
    const sides = new Set<string>();
    for (const seed of seeds)
      for (const g of build('e5', '理科', seed, { stretchMode: true })) {
        expect(g[g.correctSide]).toBe(g.correct);
        expect(g.left).not.toBe(g.right);
        if (g.isStretch) sides.add(g.correctSide);
      }
    expect(sides).toEqual(new Set(['left', 'right']));
  });
});

describe('受験対策モード', () => {
  const cases: { course: CourseId; mode: 'junior' | 'high'; key: 'exam-junior' | 'exam-high' }[] = [
    { course: 'e4', mode: 'junior', key: 'exam-junior' },
    { course: 'e6', mode: 'junior', key: 'exam-junior' },
    { course: 'j1', mode: 'high', key: 'exam-high' },
    { course: 'j3', mode: 'high', key: 'exam-high' },
  ];
  const tiers: ExamTier[] = ['std', 'mid', 'top'];

  for (const { course, mode, key } of cases)
    for (const tier of tiers)
      it(`${course} ${mode}/${tier}：選んだ偏差値帯の受験問題が混ざる（確率的）`, () => {
        const subject = subjectsOf(course).find((s) => s !== '算数' && s !== '数学')!;
        const examIds = new Map(bankOf(key, subject).map((q) => [q.id, q]));
        const ownIds = idsOf(bankOf(course, subject));
        let total = 0;
        let fromExam = 0;
        const tierSeen: Record<string, number> = {};
        for (let seed = 1; seed <= 200; seed++) {
          const set = build(course, subject, seed, { examMode: mode, examTier: tier });
          expect(set).toHaveLength(GATE_COUNT);
          for (const g of set) {
            total++;
            const eq = examIds.get(g.id);
            if (eq) {
              fromExam++;
              tierSeen[eq.tier ?? '?'] = (tierSeen[eq.tier ?? '?'] ?? 0) + 1;
              expect(g.subject).toBe(subject);
            } else {
              expect(ownIds.has(g.id), `${g.id} は学年バンクか受験パック`).toBe(true);
            }
          }
        }
        const ratio = fromExam / total;
        expect(ratio, `受験問題の割合 ${ratio}`).toBeGreaterThan(0.15);
        expect(ratio).toBeLessThan(0.9);
        // 選んだ帯が受験問題の大半を占める。他帯が混ざるのは、同一プレイ内の ID 重複排除で
        // 選んだ帯が枯渇したときだけ（SPEC：tier 一致→無ければ他の帯）。top は各教科 6 問と少ないため緩め
        const minShare = tier === 'top' ? 0.8 : 0.95;
        const share = (tierSeen[tier] ?? 0) / fromExam;
        expect(share, `選んだ帯の占有率 ${share}`).toBeGreaterThanOrEqual(minShare);
      });

  it('受験の算数・数学でも 10 問・重複なし・生成問題が混ざる', () => {
    for (const { course, mode } of cases)
      for (const tier of tiers)
        for (const seed of seeds) {
          const subject = course.startsWith('e') ? '算数' : '数学';
          const set = build(course, subject, seed, { examMode: mode, examTier: tier });
          expect(set).toHaveLength(GATE_COUNT);
          expect(new Set(set.map((g) => g.id)).size).toBe(GATE_COUNT);
          for (const g of set) expect(g.subject).toBe(subject);
        }
  });

  it('受験でも重複なし・10 問・ミックス/集中OFF でも成立', () => {
    for (const { course, mode } of cases)
      for (const focus of [true, false])
        for (const genre of [MIX_GENRE, subjectsOf(course)[1]])
          for (const seed of seeds.slice(0, 15)) {
            const set = build(course, genre, seed, { examMode: mode, examTier: 'mid' }, focus);
            expect(set).toHaveLength(GATE_COUNT);
            expect(new Set(set.map((g) => g.id)).size).toBe(GATE_COUNT);
            expect(new Set(set.map((g) => g.prompt)).size).toBe(GATE_COUNT);
          }
  });

  it('使えない受験モード（学年と不一致）は none 扱い＝opts 無しと同一結果', () => {
    const bad: [CourseId, 'junior' | 'high'][] = [['e1', 'junior'], ['e3', 'high'], ['e5', 'high'], ['j2', 'junior']];
    for (const [c, m] of bad)
      for (const seed of seeds)
        expect(build(c, subjectsOf(c)[1], seed, { examMode: m, examTier: 'top' })).toEqual(
          build(c, subjectsOf(c)[1], seed),
        );
  });

  it('受験＋背伸び併用でも壊れない', () => {
    for (const seed of seeds) {
      const set = build('j3', '英語', seed, { examMode: 'high', examTier: 'std', stretchMode: true });
      expect(set).toHaveLength(GATE_COUNT);
      expect(new Set(set.map((g) => g.id)).size).toBe(GATE_COUNT);
      // 受験と背伸びの優先関係は SPEC に明記が無いため、背伸びが勝負どころ以外に付かないことのみ確認
      set.forEach((g, i) => {
        if (g.isStretch) expect(STRETCH_IDX).toContain(i);
      });
    }
  });
});

describe('既存ルールとの共存（リベンジ・集中・重複）', () => {
  const kanji = QUESTION_BANK.e4!['漢字'];
  const pool = kanji.map((q, i) => entry(q, i + 1));

  it('リベンジ ON＋背伸び：リベンジ問題は isRevenge 優先で背伸びにならない', () => {
    let rev = 0;
    for (const seed of seeds) {
      const set = build('e4', '漢字', seed, { stretchMode: true }, true, pool, true);
      expect(set).toHaveLength(GATE_COUNT);
      set.forEach((g, i) => {
        if (g.isRevenge) {
          rev++;
          expect(!!g.isStretch, `#${i}`).toBe(false);
          expect(idsOf(kanji).has(g.id)).toBe(true);
        } else if (STRETCH_IDX.includes(i)) {
          expect(g.isStretch, `#${i}`).toBe(true);
        } else {
          expect(!!g.isStretch).toBe(false);
        }
      });
      expect(set.filter((g) => g.isRevenge).length).toBeLessThanOrEqual(3);
      expect(new Set(set.map((g) => g.id)).size).toBe(GATE_COUNT);
      expect(new Set(set.map((g) => g.prompt)).size).toBe(GATE_COUNT);
    }
    expect(rev).toBeGreaterThan(0);
  });

  it('リベンジ ON＋受験：リベンジ上限（道中2＋ボス1）・重複なし・10 問', () => {
    for (const seed of seeds) {
      const set = build('e5', '漢字', seed, { examMode: 'junior', examTier: 'mid' }, true, pool, true);
      expect(set).toHaveLength(GATE_COUNT);
      expect(set.slice(0, 7).filter((g) => g.isRevenge).length).toBeLessThanOrEqual(2);
      expect(set.slice(7).filter((g) => g.isRevenge).length).toBeLessThanOrEqual(1);
      expect(new Set(set.map((g) => g.id)).size).toBe(GATE_COUNT);
    }
  });

  it('背伸び＋受験＋リベンジ全部入りでも 10 問・重複なし', () => {
    for (const course of ['e4', 'e6', 'j1', 'j3'] as CourseId[])
      for (const seed of seeds) {
        const subject = subjectsOf(course)[1];
        const mode = course.startsWith('e') ? 'junior' : 'high';
        const own = bankOf(course, subject).map((q, i) => entry(q, i + 1));
        const set = build(course, subject, seed, { examMode: mode, examTier: 'top', stretchMode: true }, true, own, true);
        expect(set).toHaveLength(GATE_COUNT);
        expect(new Set(set.map((g) => g.id)).size).toBe(GATE_COUNT);
        expect(new Set(set.map((g) => g.prompt)).size).toBe(GATE_COUNT);
        for (const g of set) if (g.isRevenge) expect(!!g.isStretch).toBe(false);
      }
  });

  it('集中モード OFF でも背伸びは index 3,6,8,9 のみ（それ以外は付かない）', () => {
    for (const seed of seeds) {
      const set = build('e5', '理科', seed, { stretchMode: true }, false);
      set.forEach((g: GateQuestion, i) => {
        if (g.isStretch) expect(STRETCH_IDX).toContain(i);
      });
    }
  });
});

describe('opts 省略時の従来互換', () => {
  const genres: [CourseId, string, boolean][] = [
    ['e4', '漢字', true],
    ['e4', MIX_GENRE, false],
    ['e4', '算数', true],
    ['j3', '英語', true],
    ['j3', '数学', false],
    ['e1', '生活', true],
    ['e6', 'ネットミーム', true],
  ];
  it('opts 無し／{} ／全 OFF が同一結果', () => {
    for (const [c, g, f] of genres)
      for (const seed of seeds) {
        const a = build(c, g, seed, undefined, f);
        expect(build(c, g, seed, {}, f)).toEqual(a);
        expect(build(c, g, seed, { examMode: 'none', stretchMode: false }, f)).toEqual(a);
        expect(build(c, g, seed, { examMode: 'none', examTier: 'top', stretchMode: false }, f)).toEqual(a);
      }
  });
  it('opts 無しでは isStretch が付かず 10 問・重複なし', () => {
    for (const [c, g, f] of genres)
      for (const seed of seeds) {
        const set = build(c, g, seed, undefined, f);
        expect(set).toHaveLength(GATE_COUNT);
        expect(new Set(set.map((x) => x.id)).size).toBe(GATE_COUNT);
        for (const x of set) expect(!!x.isStretch).toBe(false);
      }
  });
  it('7 引数以下の呼び出し（後方互換）でも動く', () => {
    const set = buildQuestionSet('e4', '漢字', QUESTION_BANK, mulberry32(3));
    expect(set).toHaveLength(GATE_COUNT);
    const set2 = buildQuestionSet('e4', '漢字', QUESTION_BANK, mulberry32(3), true, [], true);
    expect(set2).toHaveLength(GATE_COUNT);
  });
});
