// 「📜 ぼうけんのきろく」モーダル（せんせき／ボス図鑑タブ。3.2 で 🎁 ごほうび タブを TABS に足せる）。
import { getActiveSlot, markBossDexSeen, markBossLoreSeen } from '../core/save';
import { bestSubjects, isBossLoreUnlocked } from '../core/progression';
import { WORLDS } from '../data/worlds';
import { bossIconDataUrl } from '../render/bossIcon';
import { preloadBossSprite } from '../render/assets';
import { relationsOf } from '../core/comboAssist';
import { formatBossLine } from '../core/lines';
import { getPlayerName } from '../core/save';
import { SKINS, TITLES } from '../data/rewards';
import { equipSkin, equipTitle, markRewardsSeen, unlockedSkinIds, unlockedTitleIds } from '../core/rewards';
import { assetUrl } from '../render/assets';
import { todayKey } from '../core/dailyMissions';
import { getDaily } from '../core/save';
import { buildMissionList, shortDate } from './dailyModal';
import type { BossDef, SaveData, SaveSlot, WorldDef } from '../core/types';

export interface RecordsModalOptions {
  getSave: () => SaveData;
  onSaveChange: (save: SaveData) => void;
  /** 開閉・閲覧で NEW 状態が変わったとき */
  onChange: () => void;
}

interface TabDef {
  id: string;
  label: string;
  render: (body: HTMLElement, ctx: TabCtx) => void;
}
interface TabCtx {
  slot: SaveSlot;
  save: SaveData;
  opts: RecordsModalOptions;
  rerender: () => void;
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};

function statsTab(body: HTMLElement, { slot }: TabCtx): void {
  const s = slot.stats;
  const hi = el('div', 'rec-highlights');
  for (const [icon, label, val] of [
    ['🏆', 'しょうり', s.wins],
    ['👥', 'さいだい仲間', s.maxCrowd],
    ['🔥', 'さいだいコンボ', s.maxCombo],
    ['🎺', '革命フィーバー', s.feverCount],
    ['♾️', 'エンドレス最高連覇', s.endlessBestStreak],
  ] as const) {
    const c = el('div', 'rec-card');
    c.append(el('div', 'rec-card-icon', icon), el('div', 'rec-card-val', String(val)), el('div', 'rec-card-label', label));
    hi.appendChild(c);
  }
  body.appendChild(hi);
  const list = el('div', 'rec-list');
  for (const [label, val] of [
    ['ぼうけんの かいすう', s.plays],
    ['せいかいした かず', s.totalCorrect],
    ['⚡会心の論破', s.criticalWins],
    ['🔥リベンジ せいこう', s.revengeWins],
    ['⚡弱点つき かえりうち', s.weaknessWins],
  ] as const) {
    const r = el('div', 'rec-row');
    r.append(el('span', '', label), el('b', '', `${val}`));
    list.appendChild(r);
  }
  body.appendChild(list);
  const best = bestSubjects(s);
  if (best.length > 0) {
    const b = el('div', 'rec-best');
    for (const name of best) b.appendChild(el('span', 'rec-best-badge', `🔥 とくい：${name}`));
    body.appendChild(b);
  }
  if (s.plays === 0) body.appendChild(el('p', 'rec-empty', 'まだ ぼうけんの きろくは ないよ。さいしょの ボスに ちょうせんしよう！'));
}

function dailyTab(body: HTMLElement, { save }: TabCtx): void {
  const date = todayKey(new Date());
  const st = getDaily(save, date);
  body.appendChild(el('div', 'modal-label', `🗓 きょうの ミッション　${shortDate(date)}`));
  body.appendChild(buildMissionList(date, st));
  const n = st.completed.filter(Boolean).length;
  body.appendChild(el('p', 'rec-empty', n >= 3 ? 'ぜんぶ たっせい！ あしたも あたらしい ミッションが くるよ！' : `きょうは ${n} / 3 たっせい！ あそんで ゲットしよう！`));
}

function worldHeading(w: WorldDef): string {
  return `${w.name}：${w.subtitle}`;
}

function dexTab(body: HTMLElement, ctx: TabCtx, openBossId: { v: string | null }): void {
  const { slot } = ctx;
  for (const w of WORLDS) {
    body.appendChild(el('div', 'modal-label', worldHeading(w)));
    const grid = el('div', 'dex-grid');
    for (const st of w.stages) {
      const boss = st.boss;
      const entry = slot.bossDex[boss.id];
      const known = (entry?.defeats ?? 0) >= 1;
      const card = el('button', 'dex-card' + (known ? '' : ' unknown'));
      card.type = 'button';
      const img = el('img', 'dex-face');
      img.alt = '';
      img.width = 56;
      img.height = 56;
      img.src = bossIconDataUrl(boss.visualKind, 64, w.ui.assetDir);
      card.appendChild(img);
      const info = el('div', 'dex-info');
      if (known && entry) {
        info.append(el('div', 'dex-name', boss.name), el('div', 'dex-title', boss.title), el('div', 'dex-meta', `たおした回数 ${entry.defeats}`));
        if (entry.bestRank) card.appendChild(el('span', `dex-rank rank-${entry.bestRank}`, entry.bestRank));
        if (isBossLoreUnlocked(entry) && entry.seenLore !== true) card.appendChild(el('span', 'new-badge', 'NEW'));
        card.addEventListener('click', () => {
          openBossId.v = boss.id;
          ctx.rerender();
        });
      } else {
        info.append(el('div', 'dex-name', '？？？'), el('div', 'dex-title', `ステージ ${st.index} で 待ち構える…`));
        card.setAttribute('aria-disabled', 'true');
      }
      card.appendChild(info);
      grid.appendChild(card);
    }
    body.appendChild(grid);
  }
}

function detailView(body: HTMLElement, ctx: TabCtx, boss: BossDef, close: () => void): void {
  const entry = ctx.slot.bossDex[boss.id];
  const name = getPlayerName(ctx.save);
  const back = el('button', 'btn btn-secondary dex-back', '← ずかんへ');
  back.type = 'button';
  back.addEventListener('click', close);
  body.appendChild(back);
  const head = el('div', 'dex-detail-head');
  const img = el('img', 'dex-face big');
  img.alt = '';
  img.width = 88;
  img.height = 88;
  img.src = bossIconDataUrl(boss.visualKind, 96, worldOfBoss(boss.id)?.ui.assetDir);
  const t = el('div', 'dex-info');
  t.append(el('div', 'dex-name', boss.name), el('div', 'dex-title', boss.title), el('div', 'dex-meta', `たおした回数 ${entry?.defeats ?? 0}　さいこう ${entry?.bestRank ?? '−'}`));
  head.append(img, t);
  body.appendChild(head);
  for (const [label, text] of [
    ['とうじょう', boss.introLine],
    ['やられたとき', boss.winLine],
    ['かったとき', boss.loseLine],
    ['ひっさつわざ', boss.ultimateName],
  ] as const) {
    const r = el('div', 'dex-line');
    r.append(el('small', '', label), el('div', '', `「${formatBossLine(text, name)}」`));
    body.appendChild(r);
  }
  const names = new Map(WORLDS.flatMap((w) => w.stages).map((st) => [st.boss.id, st.boss.name] as const));
  for (const { partnerId, rel } of relationsOf(boss.id)) {
    const r = el('div', 'dex-line');
    r.append(el('small', '', '🤝 つながり'), el('div', '', `${rel.tag}（${names.get(partnerId) ?? '？？？'}）`));
    body.appendChild(r);
  }
  const unlocked = isBossLoreUnlocked(entry);
  const lore = el('div', 'dex-lore' + (unlocked ? ' open' : ''));
  if (unlocked) {
    lore.append(el('small', '', '✨ ひみつの うらばなし'), el('div', '', boss.secretLore));
  } else lore.appendChild(el('div', '', '🔒 3回たおす か ランクSで ヒミツがひらめく！'));
  body.appendChild(lore);
}

/** 解放済みごほうびを確認済みにした SaveData */
function markRewardsSeenSave(save: SaveData): SaveData {
  const slot = getActiveSlot(save);
  const next = markRewardsSeen(slot);
  if (next === slot) return save;
  const slots = [...save.slots];
  slots[save.activeSlot] = next;
  return { ...save, slots };
}

const worldOfBoss = (bossId: string): WorldDef | undefined => WORLDS.find((w) => w.stages.some((s) => s.boss.id === bossId));

export function createRecordsModal(opts: RecordsModalOptions): { open(): void; close(): void } {
  const modal = document.getElementById('records-modal') as HTMLElement;
  const tabBar = document.getElementById('records-tabs') as HTMLElement;
  const body = document.getElementById('records-body') as HTMLElement;
  const openBoss = { v: null as string | null };
  let tab = 'stats';
  const TABS: TabDef[] = [
    { id: 'stats', label: '📊 せんせき', render: (b, c) => statsTab(b, c) },
    { id: 'dex', label: '📖 ずかん', render: (b, c) => renderDex(b, c) },
    { id: 'rewards', label: '🎁 ごほうび', render: (b, c) => renderRewards(b, c) },
    { id: 'daily', label: '🗓 きょう', render: (b, c) => dailyTab(b, c) },
  ];

  const change = (s: SaveData): void => {
    opts.onSaveChange(s);
    opts.onChange();
  };

  function renderDex(b: HTMLElement, ctx: TabCtx): void {
    const boss = openBoss.v ? WORLDS.flatMap((w) => w.stages).find((s) => s.boss.id === openBoss.v)?.boss : undefined;
    if (boss) {
      detailView(b, ctx, boss, () => {
        openBoss.v = null;
        render();
      });
      if (isBossLoreUnlocked(ctx.slot.bossDex[boss.id]) && ctx.slot.bossDex[boss.id]?.seenLore !== true) {
        change(markBossLoreSeen(ctx.save, boss.id)); // 次回描画から NEW は消える（この表示はそのまま）
      }
    } else dexTab(b, ctx, openBoss);
  }

  function renderRewards(b: HTMLElement, ctx: TabCtx): void {
    const slot = ctx.slot;
    const skins = new Set(unlockedSkinIds(slot));
    const titles = new Set(unlockedTitleIds(slot));
    b.appendChild(el('div', 'modal-label', 'リーダーの きがえ'));
    const grid = el('div', 'rw-grid');
    for (const d of SKINS) {
      const open = skins.has(d.id);
      const equipped = open && slot.rewards.equippedSkin === d.id;
      const card = el('button', 'rw-skin' + (open ? '' : ' locked') + (equipped ? ' equipped' : ''));
      card.type = 'button';
      const img = el('img');
      img.alt = '';
      img.width = 84;
      img.height = 84;
      img.src = assetUrl(d.assetWorld, d.file);
      card.append(img, el('div', 'rw-name', open ? d.name : '？？？'), el('div', 'rw-sub', open ? (equipped ? '✨ そうび中！' : 'タップで そうび') : d.hint));
      if (!open) card.appendChild(el('span', 'lockmark', '🔒'));
      else card.addEventListener('click', () => {
        if (equipped) return;
        change(equipSkin(opts.getSave(), d.id));
        render();
      });
      grid.appendChild(card);
    }
    b.appendChild(grid);
    b.appendChild(el('div', 'modal-label', 'しょうごう'));
    const list = el('div', 'rw-list');
    const mk = (label: string, sub: string, cls: string, onClick: (() => void) | null): void => {
      const t = el('button', 'rw-title ' + cls);
      t.type = 'button';
      const x = el('span');
      x.append(document.createTextNode(label), el('small', '', sub));
      t.appendChild(x);
      if (onClick) t.addEventListener('click', onClick);
      list.appendChild(t);
    };
    mk('しょうごう なし', slot.rewards.equippedTitle === null ? '✨ そうび中！' : 'タップで はずす', slot.rewards.equippedTitle === null ? 'equipped' : '', () => {
      change(equipTitle(opts.getSave(), null));
      render();
    });
    for (const d of TITLES) {
      const open = titles.has(d.id);
      const equipped = open && slot.rewards.equippedTitle === d.id;
      mk(
        open ? `🏅 ${d.label}` : '？？？',
        open ? (equipped ? '✨ そうび中！ （タップで はずす）' : 'タップで そうび') : d.hint,
        open ? (equipped ? 'equipped' : '') : 'locked',
        open ? () => {
          change(equipTitle(opts.getSave(), equipped ? null : d.id));
          render();
        } : null,
      );
    }
    b.appendChild(list);
  }

  function render(): void {
    const save = opts.getSave();
    tabBar.textContent = '';
    for (const t of TABS) {
      const b = el('button', 'tab-btn' + (t.id === tab ? ' selected' : ''), t.label);
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(t.id === tab));
      b.addEventListener('click', () => {
        tab = t.id;
        openBoss.v = null;
        render();
      });
      tabBar.appendChild(b);
    }
    body.textContent = '';
    const def = TABS.find((t) => t.id === tab) ?? TABS[0];
    def.render(body, { slot: getActiveSlot(save), save, opts, rerender: render });
    if (tab === 'dex' && !openBoss.v) {
      const seen = markBossDexSeen(save);
      if (seen !== save) change(seen);
    }
    if (tab === 'rewards') {
      const seen = markRewardsSeenSave(save);
      if (seen !== save) change(seen); // 表示は今のまま、次回から NEW が消える
    }
  }

  const close = (): void => {
    modal.classList.add('hidden');
    opts.onChange();
  };
  modal.addEventListener('pointerdown', (e) => e.stopPropagation());
  modal.addEventListener('click', (e) => {
    if (e.target === modal) close();
  });
  (document.getElementById('records-x') as HTMLButtonElement).addEventListener('click', close);
  return {
    open() {
      openBoss.v = null;
      render();
      modal.classList.remove('hidden');
      // 現在のワールド以外のボス絵はまだ読み込まれていないので、先読みしてからアイコンを描き直す
      void Promise.all(WORLDS.flatMap((w) => w.stages.map((st) => preloadBossSprite(w.ui.assetDir, st.boss.visualKind)))).then(() => {
        if (!modal.classList.contains('hidden') && tab === 'dex') render();
      });
    },
    close,
  };
}
