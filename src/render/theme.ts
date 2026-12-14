// 描画側が参照する「いまの時代」の UI テーマ。main が setRenderTheme(world.ui) で差し替える。
// ワールドを増やしても描画コードに worldId 分岐は書かず、WorldDef.ui のデータだけで切り替わる。
import type { WorldUiTheme } from '../core/types';

const FALLBACK: WorldUiTheme = {
  startLabel: 'スタート',
  dashLabel: 'ダッシュ',
  dashIconSrc: 'icon-bugle.webp',
  dashBonusLabel: '⚡ダッシュ',
  assetDir: 'medieval',
  atmosphere: {
    fallbackSkyTop: '#8EC9F0',
    fallbackSkyBottom: '#F6E7C1',
    dustColor: 'rgba(214,190,150,0.55)',
    moteColor: '#FFD98A',
    sunbeamColor: '255,226,150',
  },
};

let current: WorldUiTheme = FALLBACK;

export function setRenderTheme(ui: WorldUiTheme): void {
  current = ui;
}
export function getRenderTheme(): WorldUiTheme {
  return current;
}
