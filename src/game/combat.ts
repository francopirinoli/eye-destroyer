// Public barrel re-exporting focused combat modules under ./combat/
export type { CombatBanner, CombatContext } from './combat/types';
export { showBanner } from './combat/types';
export { spawnBomb, spawnPlayerProjectile } from './combat/projectiles';
export { damageEnemy, explodeBomb, hitPlayer } from './combat/damage';
export { activateCentralEye, fireEyeFromSlot } from './combat/weapons';
export { interactRoomFeature, useHeldScroll } from './combat/interactions';
export { updateCombat } from './combat/simulation';
