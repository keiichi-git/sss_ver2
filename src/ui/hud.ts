import type { HudInfo } from '../render/hudInfo';
import { bossIconDataUrl } from '../render/bossIcon';
import type { Side, StageDef } from '../core/types';
import { isDebuffKind } from '../core/debuffs';
import { DEBUFF_INFO } from '../data/debuffs';
import { wrapChoice } from '../core/textWrap';

export interface Hud {
  show(stage: StageDef): void;
  hide(): void;
  update(info: HudInfo): void;
}

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

/** ボス戦の 2 択ボタンが押されたときのコールバックを渡す */
export function createHud(onBossChoice: (side: Side) => void, onRetreat: () => void = () => undefined): Hud {
  const root = $('hud');
  const fill = $('progress-fill');
  const text = $('progress-text');
  const bossMini = $<HTMLImageElement>('hud-boss-mini');
  const wisdom = $('wisdom-badge');
  const combo = $('combo');
  const endlessBadge = $('endless-badge');
  const debuffBadge = $('hud-debuff');
  const itemBtn = $('item-btn');
  const retreat = $<HTMLButtonElement>('hud-retreat');
  const bossPanel = $('boss-panel');
  const bossRound = $('boss-round');
  const bossHpText = $('boss-hp-text');
  const bossHpFill = $('boss-hp-fill');
  const timerBox = $('boss-timer');
  const timerFill = $('boss-timer-fill');
  const timerText = $('boss-timer-text');
  const tauntRow = $('taunt-row');
  const tauntFace = $<HTMLImageElement>('taunt-face');
  const bubble = $('taunt-bubble');
  const ribbon = $('bonus-ribbon');
  const taunt = $('q-taunt');
  const revengeBadge = $('revenge-badge');
  const stretchBadge = $('stretch-badge');
  const prompt = $('q-prompt');
  const bossLine = $('boss-line');
  const choices = $('boss-choices');
  const left = $<HTMLButtonElement>('choice-left');
  const right = $<HTMLButtonElement>('choice-right');
  const leftText = $('choice-left-text');
  const rightText = $('choice-right-text');

  let lastKey = '';
  let lastTimer = '';

  /** 選択肢を最大 2 行で表示（2 行のときは class で少し小さく） */
  const setChoice = (btn: HTMLElement, el: HTMLElement, text: string): void => {
    const lines = wrapChoice(text);
    el.replaceChildren();
    lines.forEach((l, i) => {
      if (i > 0) el.appendChild(document.createElement('br'));
      el.appendChild(document.createTextNode(l));
    });
    btn.classList.toggle('two-line', lines.length > 1);
  };
  let lastCombo = 0;
  let lastLevel = 1;
  let lastLine: string | null = null;

  const bind = (btn: HTMLButtonElement, side: Side): void => {
    // 下のキャンバス入力（ドラッグ）に伝わらないようにする
    for (const t of ['pointerdown', 'mousedown', 'touchstart']) btn.addEventListener(t, (e) => e.stopPropagation());
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (btn.classList.contains('disabled')) return;
      onBossChoice(side);
      btn.blur();
    });
  };
  for (const t of ['pointerdown', 'mousedown', 'touchstart']) retreat.addEventListener(t, (e) => e.stopPropagation());
  retreat.addEventListener('click', (e) => {
    e.stopPropagation();
    onRetreat();
  });
  bind(left, 'left');
  bind(right, 'right');

  return {
    show(stage) {
      lastKey = '';
      lastTimer = '';
      timerBox.classList.add('idle');
      lastCombo = 0;
      lastLevel = 1;
      lastLine = null;
      const url = bossIconDataUrl(stage.boss.visualKind, 64);
      bossMini.src = url;
      tauntFace.src = url;
      bossLine.classList.add('hidden');
      choices.classList.add('hidden');
      bossPanel.classList.add('hidden');
      root.classList.remove('hidden');
    },
    hide: () => root.classList.add('hidden'),
    update(info) {
      // 進行バー
      const { done, total } = info.roadProgress;
      const t = Math.max(1, total);
      const d = Math.min(done, t);
      text.textContent = `${d} / ${t}`;
      fill.style.width = `${(d / t) * 100}%`;

      // エンドレス連戦表示と撤退ボタン（通常ステージでは隠す）
      endlessBadge.textContent = info.endlessWave ? `♾️ ${info.endlessWave}戦目` : '';
      endlessBadge.classList.toggle('hidden', !info.endlessWave);
      retreat.classList.toggle('hidden', !info.endlessWave);

      itemBtn.classList.toggle('in-boss', info.phase === 'bossBattle');

      // ステージ跨ぎデバフ中の表示（打ち砕くと消える）
      const dInfo = info.debuff && isDebuffKind(info.debuff) ? DEBUFF_INFO[info.debuff] : null;
      debuffBadge.textContent = dInfo ? `${dInfo.icon} ${dInfo.label}中` : '';
      debuffBadge.classList.toggle('hidden', !dInfo);

      // 知恵レベル
      wisdom.textContent = `知恵 Lv.${info.wisdomLevel}`;
      wisdom.classList.toggle('lv3', info.wisdomLevel === 3);
      wisdom.classList.toggle('lv4', info.wisdomLevel === 4);
      if (info.wisdomLevel > lastLevel) {
        wisdom.classList.remove('up');
        void wisdom.offsetWidth;
        wisdom.classList.add('up');
      }
      lastLevel = info.wisdomLevel;

      // コンボ
      if (info.combo >= 2) {
        combo.classList.remove('hidden');
        if (info.combo !== lastCombo) {
          combo.textContent = `${info.combo} コンボ！`;
          combo.classList.remove('pop');
          void combo.offsetWidth;
          combo.classList.add('pop');
        }
      } else {
        combo.classList.add('hidden');
      }
      lastCombo = info.combo;

      // ボス戦パネル
      const boss = info.phase === 'bossBattle' ? info.boss : null;
      bossPanel.classList.toggle('hidden', !boss);
      choices.classList.toggle('hidden', !boss || !info.question);
      if (boss) {
        bossRound.textContent = `知恵比べ ${Math.min(boss.round, boss.totalRounds)} / ${boss.totalRounds}`;
        bossHpText.textContent = `ボスのプライド ${Math.max(0, Math.ceil(boss.hp))}`;
        bossHpFill.style.width = `${Math.max(0, Math.min(1, boss.hp / Math.max(1, boss.maxHp))) * 100}%`;
        left.classList.toggle('disabled', !info.bossChoiceEnabled);
        right.classList.toggle('disabled', !info.bossChoiceEnabled);
        // 押せるようになった瞬間にパッと光らせる（左右同じ演出で答えは分からない）
        left.classList.toggle('ready', info.bossChoiceEnabled);
        right.classList.toggle('ready', info.bossChoiceEnabled);
        left.disabled = !info.bossChoiceEnabled;
        right.disabled = !info.bossChoiceEnabled;
      }

      // 制限時間ゲージ（ask 中のみ。残り 2 秒以下で赤く点滅）
      const bt = boss ? info.bossTimer : null;
      const tkey = bt ? `${bt.remaining}/${bt.limit}/${bt.ultimate ? 1 : 0}` : '';
      if (tkey !== lastTimer) {
        lastTimer = tkey;
        timerBox.classList.toggle('idle', !bt);
        if (bt) {
          timerFill.style.width = `${Math.max(0, Math.min(1, bt.remaining / Math.max(0.1, bt.limit))) * 100}%`;
          timerText.textContent = bt.remaining.toFixed(1);
          const urgent = bt.remaining <= 2;
          timerBox.classList.toggle('urgent', urgent);
          // 本気必殺技：赤紫に発光（残り 2 秒以下は既存の赤点滅を優先）
          timerFill.style.background = bt.ultimate && !urgent ? 'linear-gradient(90deg, #C026D3, #E11D48)' : '';
          timerBox.style.boxShadow = bt.ultimate ? '0 0 10px 2px rgba(217,70,239,.9)' : '';
        } else {
          timerBox.classList.remove('urgent');
          timerFill.style.background = '';
          timerBox.style.boxShadow = '';
        }
      }

      // ボスの大きなセリフ
      if (info.bossLine !== lastLine) {
        lastLine = info.bossLine;
        if (info.bossLine) bossLine.textContent = info.bossLine;
        bossLine.classList.toggle('hidden', !info.bossLine);
        if (info.bossLine) {
          bossLine.style.animation = 'none';
          void bossLine.offsetWidth;
          bossLine.style.animation = '';
        }
      }

      // 煽り吹き出し
      const q = info.question;
      if (!q) {
        tauntRow.classList.add('hidden');
        lastKey = '';
        return;
      }
      const key = `${q.isRevenge}|${q.isStretch}|${q.taunt}|${q.prompt}|${q.bonus}|${q.ribbon}|${q.left}|${q.right}`;
      if (key !== lastKey) {
        lastKey = key;
        revengeBadge.classList.toggle('hidden', !q.isRevenge);
        stretchBadge.classList.toggle('hidden', !q.isStretch);
        taunt.textContent = q.taunt;
        prompt.textContent = q.prompt;
        const plen = Array.from(q.prompt).length;
        prompt.classList.toggle('long', plen > 12 && plen <= 20);
        prompt.classList.toggle('xlong', plen > 20);
        ribbon.textContent = q.ribbon;
        ribbon.classList.toggle('hidden', !q.bonus);
        bubble.classList.toggle('bonus', q.bonus);
        setChoice(left, leftText, q.left);
        setChoice(right, rightText, q.right);
        left.classList.toggle('magnify', q.magnify === 'left');
        right.classList.toggle('magnify', q.magnify === 'right');
      }
      // ボス登場セリフ中は大きなセリフを優先して吹き出しを隠す
      tauntRow.classList.toggle('hidden', !!info.bossLine && !!boss);
    },
  };
}
