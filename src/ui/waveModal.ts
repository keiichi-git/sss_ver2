/** エンドレスの凱旋チェック（続ける／ここで凱旋）モーダル */
export interface WaveModal {
  show(wave: number, remaining: number, nextBoss: string, newRecord: boolean, nextCrowd: number): void;
  hide(): void;
}

export function createWaveModal(cb: { onNext: () => void; onEnd: () => void }): WaveModal {
  const modal = document.getElementById('wave-modal') as HTMLElement;
  modal.addEventListener('pointerdown', (e) => e.stopPropagation());
  document.getElementById('wave-next')?.addEventListener('click', cb.onNext);
  document.getElementById('wave-end')?.addEventListener('click', cb.onEnd);
  return {
    show(wave, remaining, nextBoss, newRecord, nextCrowd) {
      (document.getElementById('wave-title') as HTMLElement).textContent = `🏆 ${wave} 連覇 達成！！`;
      (document.getElementById('wave-record') as HTMLElement).classList.toggle('hidden', !newRecord);
      (document.getElementById('wave-info') as HTMLElement).textContent = `のこり ${remaining}人。つぎの あいては ${nextBoss}！\n（つぎは 精鋭 ${nextCrowd}人で スタート。知恵レベル・コンボ・盾は そのまま！）`;
      (document.getElementById('wave-next') as HTMLElement).textContent = `🔥 つぎの敵へ！（${wave + 1}連覇に挑戦）`;
      modal.classList.remove('hidden');
    },
    hide: () => modal.classList.add('hidden'),
  };
}
