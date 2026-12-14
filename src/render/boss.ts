// ボス描画の入口。実装は bosses/ 配下（common = 共通部品、<era> = 時代別、index = レジストリと骨格）。
export { drawBoss, drawBossHead, DEFAULT_BOSS_DRAW } from './bosses';
export type { BossExpr, BossDraw } from './bosses';
