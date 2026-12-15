// 音まわりの UI（ミュートボタン・BGM/効果音トグル）。状態は sound に集約し、ここは表示と入力だけ。
import { sound } from '../audio/sound';

/** `.mute-btn`（タイトル・HUD）と設定モーダルのトグルを音設定に同期させる */
export function setupSoundUi(): void {
  const muteBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('.mute-btn'));
  const bgmBtn = document.getElementById('bgm-toggle') as HTMLButtonElement | null;
  const seBtn = document.getElementById('se-toggle') as HTMLButtonElement | null;

  const sync = (): void => {
    const s = sound.getSettings();
    for (const b of muteBtns) {
      b.textContent = s.muted ? '🔇' : '🔊';
      b.classList.toggle('off', s.muted);
      b.setAttribute('aria-pressed', String(s.muted));
    }
    for (const [b, on] of [[bgmBtn, s.bgmEnabled], [seBtn, s.seEnabled]] as const) {
      if (!b) continue;
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', String(on));
    }
  };

  for (const b of muteBtns) {
    b.addEventListener('click', () => {
      sound.update({ muted: !sound.getSettings().muted });
    });
  }
  bgmBtn?.addEventListener('click', () => sound.update({ bgmEnabled: !sound.getSettings().bgmEnabled }));
  seBtn?.addEventListener('click', () => {
    sound.update({ seEnabled: !sound.getSettings().seEnabled });
  });
  sound.onChange(sync);
  sync();
}
