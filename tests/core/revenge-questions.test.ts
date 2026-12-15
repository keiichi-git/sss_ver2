// ステップ 2.3 buildQuestionSet のリベンジ統合テスト（SPEC のみを根拠）
import { describe, expect, it } from 'vitest';
import { buildQuestionSet } from '../../src/core/questions';
import { mulberry32 } from '../../src/core/rng';
import { GATE_COUNT, MIX_GENRE, REVENGE_MAX_BOSS, REVENGE_MAX_ROAD, ROAD_GATE_COUNT } from '../../src/core/types';
import type { CourseId, GateQuestion, Question, RevengeEntry } from '../../src/core/types';
import { QUESTION_BANK } from '../../src/data/index';

const entry = (q: Question, missedAt = 1): RevengeEntry => ({
  id: q.id, subject: q.subject, topic: q.topic, difficulty: q.difficulty, missedAt,
});
const poolOf = (qs: Question[]) => qs.map((q, i) => entry(q, i + 1));
const seeds = Array.from({ length: 40 }, (_, i) => i + 1);
const kanji = QUESTION_BANK.elem4['漢字'];
const sci = QUESTION_BANK.elem4['理科'];
const soc = QUESTION_BANK.elem4['社会'];
const build = (
  genre: string, seed: number, focus: boolean, pool: RevengeEntry[], enabled = true, course: CourseId = 'elem4',
) => buildQuestionSet(course, genre, QUESTION_BANK, mulberry32(seed), focus, pool, enabled);
const rev = (set: GateQuestion[]) => set.filter((g) => g.isRevenge);
const roadRev = (set: GateQuestion[]) => rev(set.slice(0, ROAD_GATE_COUNT));
const bossRev = (set: GateQuestion[]) => rev(set.slice(ROAD_GATE_COUNT));

describe('buildQuestionSet リベンジ', () => {
  const pool = poolOf(kanji);

  it('ON：1 プレイ 10 問で最大 3 問（道中≤2＋ボス≤1）、出現する', () => {
    let total = 0;
    for (const s of seeds) {
      const set = build('漢字', s, true, pool);
      expect(set).toHaveLength(GATE_COUNT);
      expect(roadRev(set).length).toBeLessThanOrEqual(REVENGE_MAX_ROAD);
      expect(bossRev(set).length).toBeLessThanOrEqual(REVENGE_MAX_BOSS);
      expect(rev(set).length).toBeLessThanOrEqual(3);
      total += rev(set).length;
    }
    expect(total).toBeGreaterThan(0);
    // 候補が十分あるなら基本は上限いっぱいまで混ざる
    expect(build('漢字', 1, true, pool).filter((g) => g.isRevenge)).toHaveLength(3);
  });

  it('OFF：リベンジ 0 問・プール無し結果と同一', () => {
    for (const s of seeds) {
      const off = build('漢字', s, true, pool, false);
      expect(rev(off)).toHaveLength(0);
      expect(off).toEqual(buildQuestionSet('elem4', '漢字', QUESTION_BANK, mulberry32(s), true));
    }
  });

  it('空プール：0 問・従来と同じ結果', () => {
    for (const s of seeds) {
      expect(build('漢字', s, true, [])).toEqual(buildQuestionSet('elem4', '漢字', QUESTION_BANK, mulberry32(s), true));
    }
  });

  it('プール未指定でも動く（後方互換）', () => {
    const set = buildQuestionSet('elem4', MIX_GENRE, QUESTION_BANK, mulberry32(3));
    expect(set).toHaveLength(GATE_COUNT);
    expect(rev(set)).toHaveLength(0);
  });

  it('リベンジ問題は記録の問題そのもの（id がプールに含まれ、バンクの正解を持つ）', () => {
    for (const s of seeds) {
      for (const g of rev(build('漢字', s, true, pool))) {
        const src = kanji.find((q) => q.id === g.id);
        expect(src).toBeDefined();
        expect(g.correct).toBe(src!.correct);
        expect(g.prompt).toBe(src!.prompt);
        expect(g[g.correctSide]).toBe(g.correct);
      }
    }
  });

  it('同じ問題 ID の重複なし（全体）', () => {
    for (const s of seeds) {
      const ids = build('漢字', s, true, pool).map((g) => g.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it('集中モード：選択分野の記録だけ。他教科（理科・社会）は混ざらない', () => {
    const mixed = poolOf([...sci, ...soc, ...kanji]);
    for (const s of seeds) {
      const set = build('漢字', s, true, mixed);
      for (const g of set) expect(g.subject).toBe('漢字');
    }
  });

  it('選んでいない分野の記録しか無ければリベンジは 0 問（集中ON）', () => {
    for (const s of seeds) expect(rev(build('漢字', s, true, poolOf(sci)))).toHaveLength(0);
  });

  it('集中OFF：⚡・ボス戦（index 3,6,7,8,9）に未選択教科のリベンジは入らない', () => {
    const mixed = poolOf([...sci, ...soc]);
    for (const s of seeds) {
      const set = build('漢字', s, false, mixed);
      for (const i of [3, 6, 7, 8, 9]) expect(set[i].subject).toBe('漢字');
      for (const g of set) if (g.isRevenge) expect(['理科', '社会']).toContain(g.subject);
    }
  });

  it('未選択（ミックス）：全教科から。リベンジ上限は同じ', () => {
    const mixed = poolOf([...kanji, ...sci, ...soc]);
    for (const s of seeds) {
      const set = build(MIX_GENRE, s, false, mixed);
      expect(rev(set).length).toBeLessThanOrEqual(3);
      expect(roadRev(set).length).toBeLessThanOrEqual(2);
      expect(bossRev(set).length).toBeLessThanOrEqual(1);
    }
  });

  it('他コースの問題 id（バンクに無い知識系 id）は無視される', () => {
    const foreign: RevengeEntry[] = QUESTION_BANK.jr3['英語'].slice(0, 10).map((q, i) => entry(q, i + 1));
    const ghost: RevengeEntry[] = [
      { id: 'no-such-id', subject: '漢字', topic: 'x', difficulty: 'normal', missedAt: 1 },
    ];
    for (const s of seeds) {
      expect(() => build('漢字', s, true, [...foreign, ...ghost])).not.toThrow();
      const set = build('漢字', s, true, [...foreign, ...ghost]);
      expect(rev(set)).toHaveLength(0);
      expect(set.some((g) => g.id === 'no-such-id')).toBe(false);
    }
  });

  it('1 件だけのプールでも重複せず最大 1 問', () => {
    for (const s of seeds) {
      const set = build('漢字', s, true, [entry(kanji[0])]);
      expect(rev(set).length).toBeLessThanOrEqual(1);
      expect(set.filter((g) => g.id === kanji[0].id).length).toBeLessThanOrEqual(1);
    }
  });

  it('左右配置がランダム（見破り防止）：複数シードで左右とも出る', () => {
    const sides = new Set<string>();
    const orders = new Set<string>();
    for (const s of seeds) {
      for (const g of rev(build('漢字', s, true, pool))) {
        sides.add(g.correctSide);
        orders.add(`${g.left}|${g.right}`);
      }
    }
    expect(sides.size).toBe(2);
    expect(orders.size).toBeGreaterThan(5);
  });

  it('同一シードなら決定的', () => {
    expect(build('漢字', 7, true, pool)).toEqual(build('漢字', 7, true, pool));
  });

  it('計算系（算数）：snapshot から復元され isRevenge になる', () => {
    const calc: RevengeEntry = {
      id: 'calc:算数:3+4=?', subject: '算数', topic: '足し算', difficulty: 'normal', missedAt: 1,
      snapshot: { prompt: '3 + 4 = ?', correct: '7', distractors: ['8', '6'] },
    };
    let found = 0;
    for (const s of seeds) {
      const set = build('算数', s, true, [calc]);
      expect(set).toHaveLength(GATE_COUNT);
      for (const g of set) expect(g.subject).toBe('算数');
      for (const g of rev(set)) {
        found++;
        expect(g.prompt).toBe('3 + 4 = ?');
        expect(g.correct).toBe('7');
        expect([g.left, g.right]).toContain('7');
        expect(g[g.correctSide]).toBe('7');
      }
      expect(rev(set).length).toBeLessThanOrEqual(1);
    }
    expect(found).toBeGreaterThan(0);
  });
});
