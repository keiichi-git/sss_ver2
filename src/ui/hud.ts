import type { HudInfo } from '../render/hudInfo';
import { bossIconDataUrl } from '../render/bossIcon';
import type { Side, StageDef } from '../core/types';

export interface Hud {
  show(stage: StageDef): void;
  hide(): void;
  update(info: HudInfo): void;
}

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

/** ボス戦の 2 択ボタンが押されたときのコールバックを渡す */
export function createHud(onBossChoice: (side: Side) => void): Hud {
  const root = $('hud');
  const fill = $('progress-fill');
  const text = $('progress-text');
  const bossMini = $<HTMLImageElement>('hud-boss-mini');
  const wisdom = $('wisdom-badge');
  const combo = $('combo');
  const bossPanel = $('boss-panel');
  const bossRound = $('boss-round');
  const bossHpText = $('boss-hp-text');
  const bossHpFill = $('boss-hp-fill');
  const tauntRow = $('taunt-row');
  const tauntFace = $<HTMLImageElement>('taunt-face');
  const bubble = $('taunt-bubble');
  const ribbon = $('bonus-ribbon');
  const taunt = $('q-taunt');
  const prompt = $('q-prompt');
  const bossLine = $('boss-line');
  const choices = $('boss-choices');
  const left = $<HTMLButtonElement>('choice-left');
  const right = $<HTMLButtonElement>('choice-right');
  const leftText = $('choice-left-text');
  const rightText = $('choice-right-text');

  let lastKey = '';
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
  bind(left, 'left');
  bind(right, 'right');

  return {
    show(stage) {
      lastKey = '';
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
      choices.classList.toggle('hidden', !boss);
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
      const key = `${q.taunt}|${q.prompt}|${q.bonus}|${q.ribbon}|${q.left}|${q.right}`;
      if (key !== lastKey) {
        lastKey = key;
        taunt.textContent = q.taunt;
        prompt.textContent = q.prompt;
        ribbon.textContent = q.ribbon;
        ribbon.classList.toggle('hidden', !q.bonus);
        bubble.classList.toggle('bonus', q.bonus);
        leftText.textContent = q.left;
        rightText.textContent = q.right;
      }
      // ボス登場セリフ中は大きなセリフを優先して吹き出しを隠す
      tauntRow.classList.toggle('hidden', !!info.bossLine && !!boss);
    },
  };
}
