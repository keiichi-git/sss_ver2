import { describe, expect, it } from 'vitest';
import type { CourseId } from '../../src/core/types';
import { ALL_STAGES, DEFAULT_WORLD, WORLDS, getStage, nextStage } from '../../src/data/worlds';
import { bossLevel } from '../../src/core/grades';

const courses: CourseId[] = ['e4', 'j3'];
const ids = ['medieval-1', 'medieval-2', 'medieval-3', 'medieval-4', 'medieval-5'];

describe('medieval ワールド', () => {
  const medieval = WORLDS.find((w) => w.id === 'medieval');

  it('WORLDS に medieval があり、DEFAULT_WORLD である', () => {
    expect(medieval).toBeDefined();
    expect(DEFAULT_WORLD.id).toBe('medieval');
  });
  it('5 ステージ・ID は medieval-1..5・index は 1..5', () => {
    expect(medieval!.stages).toHaveLength(5);
    expect(medieval!.stages.map((s) => s.id)).toEqual(ids);
    expect(medieval!.stages.map((s) => s.index)).toEqual([1, 2, 3, 4, 5]);
  });
  it('ALL_STAGES はワールドの全ステージを順に含む', () => {
    expect(ALL_STAGES.map((s) => s.id)).toEqual(expect.arrayContaining(ids));
    const med = ALL_STAGES.filter((s) => s.id.startsWith('medieval-'));
    expect(med.map((s) => s.id)).toEqual(ids);
  });
  it('ステージ ID はすべて一意', () => {
    expect(new Set(ALL_STAGES.map((s) => s.id)).size).toBe(ALL_STAGES.length);
  });
  it('各ステージに名前、ボスに名前・セリフがある', () => {
    for (const st of medieval!.stages) {
      expect(st.name.length).toBeGreaterThan(0);
      expect(st.boss.name.length).toBeGreaterThan(0);
      expect(st.boss.stageName.length).toBeGreaterThan(0);
      expect(st.boss.introLine.length).toBeGreaterThan(0);
      expect(st.boss.winLine.length).toBeGreaterThan(0);
      expect(st.boss.loseLine.length).toBeGreaterThan(0);
    }
  });
  it('ボスの visualKind は student/baron/duchess/prince/king の順', () => {
    expect(medieval!.stages.map((s) => s.boss.visualKind)).toEqual([
      'student',
      'baron',
      'duchess',
      'prince',
      'king',
    ]);
  });
  it('開幕カットイン・弱点突きのセリフが全ボスに定義されている', () => {
    for (const st of ALL_STAGES) {
      const b = st.boss;
      expect(b.openingLine.length).toBeGreaterThan(0);
      expect(b.rallyLine.length).toBeGreaterThan(0);
      expect(b.weaknessLine).toContain('{w}');
      expect(b.allWeaknessLine.length).toBeGreaterThan(0);
    }
  });

  it('各ボスの taunts は 6 個以上で空文字なし', () => {
    for (const st of medieval!.stages) {
      expect(st.boss.taunts.length).toBeGreaterThanOrEqual(6);
      for (const t of st.boss.taunts) expect(t.length).toBeGreaterThan(0);
    }
  });
  it('winType: Stage 1,2 は flee、3〜5 は reform', () => {
    expect(medieval!.stages.map((s) => s.boss.winType)).toEqual([
      'flee',
      'flee',
      'reform',
      'reform',
      'reform',
    ]);
  });
  for (const course of courses) {
    it(`prideHp(${course}) は正の数で単調増加`, () => {
      const hps = medieval!.stages.map((s) => s.boss.prideHp[bossLevel(course)]);
      for (const hp of hps) expect(hp).toBeGreaterThan(0);
      for (let i = 1; i < hps.length; i++) expect(hps[i]).toBeGreaterThan(hps[i - 1]);
    });
  }
});

describe('getStage / nextStage', () => {
  it('getStage で ID から引ける', () => {
    for (const id of ids) expect(getStage(id)?.id).toBe(id);
  });
  it('nextStage の連鎖: 中世1〜5→古代1〜5→神話1〜5→原始1〜5→null', () => {
    let cur: ReturnType<typeof nextStage> = getStage('medieval-1') ?? null;
    const seen: string[] = [];
    while (cur) {
      seen.push(cur.id);
      cur = nextStage(cur.id);
    }
    // 中世 5 → 古代 1〜5 → 神話 1〜5 とつながり、原始 5 が最後
    expect(seen).toEqual([...ids, 'ancient-1', 'ancient-2', 'ancient-3', 'ancient-4', 'ancient-5', 'myth-1', 'myth-2', 'myth-3', 'myth-4', 'myth-5', 'prehistoric-1', 'prehistoric-2', 'prehistoric-3', 'prehistoric-4', 'prehistoric-5', 'underground-1', 'underground-2', 'underground-3', 'underground-4', 'underground-5', 'future-1', 'future-2', 'future-3', 'future-4', 'future-5', 'space-1', 'space-2', 'space-3', 'space-4', 'space-5', 'chaos-1', 'chaos-2', 'chaos-3', 'chaos-4', 'chaos-5']);
    expect(nextStage('medieval-5')?.id).toBe('ancient-1');
    expect(nextStage('ancient-5')?.id).toBe('myth-1');
    expect(nextStage('myth-5')?.id).toBe('prehistoric-1');
    expect(nextStage('prehistoric-5')?.id).toBe('underground-1');
    expect(nextStage('underground-5')?.id).toBe('future-1');
    expect(nextStage('future-5')?.id).toBe('space-1');
    expect(nextStage('space-5')?.id).toBe('chaos-1');
    expect(nextStage('chaos-5')).toBeNull();
  });
});
