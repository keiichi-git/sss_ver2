// 「❓ あそびかた」モーダル。カードは HOWTO_CARDS に足すだけ（3.3.5 で 4 枚目を追記できる）。
export interface HowToCard {
  icon: string;
  title: string;
  lines: string[];
}

export const HOWTO_CARDS: HowToCard[] = [
  {
    icon: '🏃',
    title: 'きほんの あそびかた',
    lines: ['ひだり・みぎに ドラッグ（PC は ←→ / A D）して、ただしい ゲートを とおろう！', 'なかまが ワラワラ ふえて、知恵レベルが アップ！（Lv1 → 4）'],
  },
  {
    icon: '🎺',
    title: '突撃 ＆ 革命フィーバー',
    lines: ['みぎしたの ボタン（うえフリック／Space）で 突撃ダッシュ！', '3れんぞく せいかいで 「革命フィーバー」！ しょうがいぶつを むてきで ふんさい ＆ なかまボーナス！'],
  },
  {
    icon: '⚔️',
    title: 'ボスとの 知恵比べ',
    lines: ['せいげん時間の なかで はやく こたえるほど 大ダメージ！', '1.5びょう いないなら 「⚡会心の論破！！」', '⚡弱点つきや 🔥リベンジを かえりうちにして 大ぎゃくてん！'],
  },
  {
    icon: '🎒',
    title: 'アイテム ＆ デバフ ＆ 合体',
    lines: [
      'クリアや 🎁お宝袋で アイテムを ゲット！ 「もちもの」で 1つ もちこめるよ。プレイ中は 右したの ボタンで つかおう。',
      '大将を たおすと つぎの あそびに デバフ（⚠️重圧など）が！ 革命フィーバーで うちくだこう。',
      'ボスせんでは なかまの ボスが 合体で かけつけることも。かいしんした ボスも 助っ人に きてくれるよ！',
    ],
  },
];

export function createHowToModal(): { open(): void; close(): void } {
  const modal = document.getElementById('howto-modal') as HTMLElement;
  const box = document.getElementById('howto-cards') as HTMLElement;
  const render = (): void => {
    box.textContent = '';
    for (const c of HOWTO_CARDS) {
      const card = document.createElement('section');
      card.className = 'howto-card';
      card.appendChild(Object.assign(document.createElement('h3'), { className: 'howto-title', textContent: `${c.icon} ${c.title}` }));
      for (const l of c.lines) card.appendChild(Object.assign(document.createElement('p'), { textContent: l }));
      box.appendChild(card);
    }
  };
  const close = (): void => modal.classList.add('hidden');
  modal.addEventListener('pointerdown', (e) => e.stopPropagation());
  modal.addEventListener('click', (e) => {
    if (e.target === modal) close();
  });
  (document.getElementById('howto-x') as HTMLButtonElement).addEventListener('click', close);
  return {
    open() {
      render();
      modal.classList.remove('hidden');
    },
    close,
  };
}
