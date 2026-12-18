import { describe, expect, it } from 'vitest';
import {
  ALLY_ASSIST_CHANCE,
  ENEMY_ASSIST_CHANCE,
  relationsOf,
  pickPartner,
  reformedAllies,
  rollTurnAssist,
} from '../../src/core/comboAssist';
import { answerBossQuestion, createGame } from '../../src/core/game';
import { ROAD_GATE_COUNT } from '../../src/core/types';
import type { GameState } from '../../src/core/types';
import { BOSS_RELATIONS } from '../../src/data/bossRelations';
import { WORLDS } from '../../src/data/worlds';
import { makeStage, standardGates } from './helpers';

function boss(over: Partial<GameState> = {}): GameState {
  return {
    ...createGame('e4', standardGates(), makeStage(5000)),
    phase: 'bossBattle',
    gateIndex: ROAD_GATE_COUNT,
    crowd: 40,
    ...over,
  };
}
const partner = { id: 'king', name: '王', tag: 'tag', line: 'line', visualKind: 'king', assetWorld: 'medieval' };
const allies = [{ id: 'noble', name: '貴族', visualKind: 'baron', assetWorld: 'medieval' }, { id: 'lord', name: '領主', visualKind: 'duchess', assetWorld: 'ancient' }];
/** 順番に値を返す rng */
const seq = (...v: number[]) => {
  let i = 0;
  return () => v[Math.min(i++, v.length - 1)];
};

/** 3.3.5 時点の中世内 3 組（古代の相関は 3.4 で追加） */
const MED3 = BOSS_RELATIONS.slice(0, 3);

describe('相関ペア検索', () => {
  it('relationsOf は双方向', () => {
    expect(relationsOf('prince', MED3).map((r) => r.partnerId).sort()).toEqual(['elite-student', 'king']);
    expect(relationsOf('king', MED3).map((r) => r.partnerId)).toEqual(['prince']);
    expect(relationsOf('local-lord', MED3).map((r) => r.partnerId)).toEqual(['noble']);
    expect(relationsOf('noble', MED3).map((r) => r.partnerId)).toEqual(['local-lord']);
    expect(relationsOf('elite-student', MED3).map((r) => r.partnerId)).toEqual(['prince']);
    expect(relationsOf('nobody', MED3)).toEqual([]);
    expect(BOSS_RELATIONS.length).toBe(48);
  });
  it('pickPartner は相棒のボス情報とタグ・セリフを返す', () => {
    const p = pickPartner('king', WORLDS)!;
    expect(p.id).toBe('prince');
    expect(p.tag).toBe('王家の親子タッグ');
    expect(p.name.length).toBeGreaterThan(0);
    expect(pickPartner('nobody', WORLDS)).toBeNull();
  });
  it('pickPartner は visualKind と assetWorld（所属ワールドの assetDir）を持つ', () => {
    const p = pickPartner('king', WORLDS)!;
    const w = WORLDS.find((x) => x.stages.some((s) => s.boss.id === p.id))!;
    expect(p.assetWorld).toBe(w.ui.assetDir);
    expect(p.visualKind).toBe(w.stages.find((s) => s.boss.id === p.id)!.boss.visualKind);
  });
  it('pickPartner は複数候補から rng で選べ、rng 省略時は先頭', () => {
    const multi = BOSS_RELATIONS.map((r) => r.a).filter((id, _i, arr) => relationsOf(id).length > 1 && arr.length > 0)[0];
    const n = relationsOf(multi).length;
    expect(n).toBeGreaterThan(1);
    const first = pickPartner(multi, WORLDS)!;
    const lo = pickPartner(multi, WORLDS, undefined, () => 0)!;
    const hi = pickPartner(multi, WORLDS, undefined, () => 0.999)!;
    expect(lo.id).toBe(first.id);
    expect(hi.id).toBe(relationsOf(multi)[n - 1].partnerId);
    expect(hi.id).not.toBe(lo.id);
  });
});

describe('改心ボス味方', () => {
  it('reform かつ defeats>=1 のみ', () => {
    const dex = { noble: { defeats: 1 }, prince: { defeats: 0 }, 'local-lord': { defeats: 3 } };
    const ids = reformedAllies(WORLDS, dex, 'king').map((a) => a.id);
    expect(ids).toEqual(['noble']); // local-lord は flee、prince は未撃破
  });
  it('戦っている本人は除く・図鑑が空なら空', () => {
    expect(reformedAllies(WORLDS, { king: { defeats: 1 } }, 'king')).toEqual([]);
    expect(reformedAllies(WORLDS, {}, 'king')).toEqual([]);
  });
});

describe('rollTurnAssist', () => {
  it('相棒も味方もいなければ発生しない', () => {
    const s = rollTurnAssist(boss(), seq(0, 0));
    expect(s.turnAssist).toBeUndefined();
  });
  it('敵側：確率内なら comboAttack か substitute、once per battle', () => {
    expect(ENEMY_ASSIST_CHANCE).toBe(0.45);
    const a = rollTurnAssist(boss({ partner }), seq(0.1, 0.1));
    const b = rollTurnAssist(boss({ partner }), seq(0.1, 0.9));
    expect([a.turnAssist, b.turnAssist].sort()).toEqual(['comboAttack', 'substitute']);
    expect(a.assistUsed?.enemy).toBe(true);
    // 使用済みなら再発動しない
    const again = rollTurnAssist({ ...a, turnAssist: undefined }, seq(0, 0));
    expect(again.turnAssist).toBeUndefined();
  });
  it('敵側：確率外（rng>=0.3）では発生しない', () => {
    const s = rollTurnAssist(boss({ partner }), seq(0.5, 0));
    expect(s.turnAssist).toBeUndefined();
    expect(s.assistUsed?.enemy ?? false).toBe(false);
  });
  it('味方側：確率内なら allyCombo か allyGuard、once per battle', () => {
    expect(ALLY_ASSIST_CHANCE).toBe(0.4);
    const a = rollTurnAssist(boss({ allies }), seq(0.1, 0.1));
    const b = rollTurnAssist(boss({ allies }), seq(0.1, 0.9));
    expect([a.turnAssist, b.turnAssist].sort()).toEqual(['allyCombo', 'allyGuard']);
    expect(a.assistUsed?.ally).toBe(true);
    const again = rollTurnAssist({ ...a, turnAssist: undefined }, seq(0, 0));
    expect(again.turnAssist).toBeUndefined();
  });
  it('味方助っ人発動時は rng で allies から activeAlly を選び、回答後にクリアされる', () => {
    const a = rollTurnAssist(boss({ allies }), seq(0.1, 0.1, 0));
    expect(a.activeAlly?.id).toBe('noble');
    const b = rollTurnAssist(boss({ allies }), seq(0.1, 0.1, 0.99));
    expect(b.activeAlly).toEqual(allies[1]);
    expect(b.activeAlly?.assetWorld).toBe('ancient');
    const cleared = rollTurnAssist({ ...b, assistUsed: { enemy: true, ally: true } }, seq(0, 0, 0));
    expect(cleared.activeAlly).toBeUndefined();
    expect(cleared.turnAssist).toBeUndefined();
  });
  it('両方いる場合は同じターンに併発せず、敵側が優先される', () => {
    const s = rollTurnAssist(boss({ partner, allies }), seq(0.1, 0.1, 0.1, 0.1));
    expect(['comboAttack', 'substitute']).toContain(s.turnAssist);
    expect(s.assistUsed?.ally ?? false).toBe(false);
  });
  it('敵側使用済みなら次のターンに味方側が出られる', () => {
    const s = rollTurnAssist(boss({ partner, allies, assistUsed: { enemy: true, ally: false } }), seq(0.1, 0.1));
    expect(['allyCombo', 'allyGuard']).toContain(s.turnAssist);
  });
  it('両方使用済みなら何も起きない', () => {
    const s = rollTurnAssist(boss({ partner, allies, assistUsed: { enemy: true, ally: true } }), seq(0, 0, 0, 0));
    expect(s.turnAssist).toBeUndefined();
  });
});

describe('ダメージ補正', () => {
  const base = () => answerBossQuestion(boss(), 'left');
  it('allyCombo：正解ダメージ ×1.2', () => {
    const b = base();
    const r = answerBossQuestion(boss({ turnAssist: 'allyCombo' }), 'left');
    expect(r.damage).toBe(Math.round(b.damage * 1.2));
    expect(r.state.turnAssist).toBeUndefined();
  });
  it('substitute：正解ダメージ ×0.8', () => {
    const b = base();
    const r = answerBossQuestion(boss({ turnAssist: 'substitute' }), 'left');
    expect(r.damage).toBe(Math.round(b.damage * 0.8));
    expect(r.state.turnAssist).toBeUndefined();
  });
  const wrong = () => answerBossQuestion(boss(), 'right');
  it('comboAttack：不正解の損耗 ×1.2', () => {
    const b = wrong();
    const r = answerBossQuestion(boss({ turnAssist: 'comboAttack' }), 'right');
    expect(b.crowdLost).toBeGreaterThan(0);
    expect(r.crowdLost).toBe(Math.round(b.crowdLost * 1.2));
    expect(r.state.turnAssist).toBeUndefined();
  });
  it('allyGuard：不正解の損耗 ×0.8', () => {
    const b = wrong();
    const r = answerBossQuestion(boss({ turnAssist: 'allyGuard' }), 'right');
    expect(r.crowdLost).toBe(Math.round(b.crowdLost * 0.8));
  });
  it('正解時の comboAttack・不正解時の substitute は効果なし', () => {
    expect(answerBossQuestion(boss({ turnAssist: 'comboAttack' }), 'left').damage).toBe(base().damage);
    expect(answerBossQuestion(boss({ turnAssist: 'substitute' }), 'right').crowdLost).toBe(wrong().crowdLost);
  });
  it('stagger：次の突撃ダメージ ×0.8 で、解答後に解除', () => {
    const b = base();
    const r = answerBossQuestion(boss({ battleDebuff: 'stagger' }), 'left');
    expect(r.damage).toBe(Math.round(b.damage * 0.8));
    expect(r.state.battleDebuff).toBeUndefined();
  });
});
