import { clamp, dist } from '../../engine/math';
import { syncRoomDoorStates } from '../dungeon';
import { progression } from '../progression';
import {
  Direction,
  EyeId,
  Projectile,
  ROOM_COLS,
  ROOM_INNER_H,
  ROOM_INNER_W,
  ROOM_OFFSET_X,
  ROOM_OFFSET_Y,
  ROOM_ROWS,
  RoomData,
  TILE_SIZE,
} from '../types';
import { CombatContext, showBanner } from './types';

let nextProjId = 1;
let nextBombId = 1;

export function spawnBomb(
  ctx: CombatContext,
  x: number,
  y: number,
  fromPlayer = true,
  vx = 0,
  vy = 0,
): void {
  const overlappingOwner =
    fromPlayer && dist(x, y, ctx.player.x, ctx.player.y) < ctx.player.radius + 11;
  ctx.bombs.push({
    id: nextBombId++,
    x,
    y,
    vx,
    vy,
    fuse: 1.5,
    maxFuse: 1.5,
    radius: 8,
    fromPlayer,
    pushGrace: fromPlayer ? 0.14 : 0,
    awaitingOwnerExit: overlappingOwner,
    pushVfxCd: 0,
  });
}

export function getTileAtWorld(
  room: RoomData,
  wx: number,
  wy: number,
): { col: number; row: number; kind: RoomData['tiles'][0][0] } | null {
  const col = Math.floor((wx - ROOM_OFFSET_X) / TILE_SIZE);
  const row = Math.floor((wy - ROOM_OFFSET_Y) / TILE_SIZE);
  if (col < 0 || col >= ROOM_COLS || row < 0 || row >= ROOM_ROWS) return null;
  return { col, row, kind: room.tiles[row][col] };
}

export function revealNearbySecretDoors(
  ctx: CombatContext,
  wx: number,
  wy: number,
  blastRadius: number,
): void {
  const doorCenters: { dir: Direction; x: number; y: number }[] = [
    { dir: 'N', x: ROOM_OFFSET_X + ROOM_INNER_W / 2, y: ROOM_OFFSET_Y },
    { dir: 'S', x: ROOM_OFFSET_X + ROOM_INNER_W / 2, y: ROOM_OFFSET_Y + ROOM_INNER_H },
    { dir: 'W', x: ROOM_OFFSET_X, y: ROOM_OFFSET_Y + ROOM_INNER_H / 2 },
    { dir: 'E', x: ROOM_OFFSET_X + ROOM_INNER_W, y: ROOM_OFFSET_Y + ROOM_INNER_H / 2 },
  ];

  for (const dc of doorCenters) {
    const door = ctx.room.doors[dc.dir];
    if (door && door.secretHidden && dist(wx, wy, dc.x, dc.y) <= blastRadius + 24) {
      door.secretHidden = false;
      door.locked = false;
      syncRoomDoorStates(ctx.room, ctx.floor.rooms);
      progression.recordEvent({ type: 'secret_room_opened' });
      ctx.sound.playPickup(true);
      const isCombatDen = door.targetType === 'secret_combat';
      ctx.particles.spawnBurst(dc.x, dc.y, 18, isCombatDen ? '#ff596c' : '#c77dff', 30, 110, 0.3, 0.65, 3);
      showBanner(
        ctx,
        isCombatDen ? 'HIDDEN GAUNTLET BREACHED!' : 'SECRET VAULT REVEALED',
        isCombatDen ? 'ELITE COMBAT DEN UNSEALED — PREPARE FOR AMBUSH!' : 'HIDDEN TREASURE PASSAGE BREACHED',
        isCombatDen ? '#ff6e7c' : '#d699ff',
        2.2,
      );
    }
  }
}

export function resolveSafeMuzzle(
  room: RoomData,
  playerX: number,
  playerY: number,
  tipX: number,
  tipY: number,
  margin = 6.5,
): { x: number; y: number } {
  let mx = clamp(tipX, ROOM_OFFSET_X + margin, ROOM_OFFSET_X + ROOM_INNER_W - margin);
  let my = clamp(tipY, ROOM_OFFSET_Y + margin, ROOM_OFFSET_Y + ROOM_INNER_H - margin);

  // If the tentacle tip sits inside a solid obstacle tile while hugging cover, step back cleanly toward body center
  const bodyX = clamp(playerX, ROOM_OFFSET_X + margin, ROOM_OFFSET_X + ROOM_INNER_W - margin);
  const bodyY = clamp(playerY - 4, ROOM_OFFSET_Y + margin, ROOM_OFFSET_Y + ROOM_INNER_H - margin);
  for (let step = 0; step < 5; step++) {
    const t = getTileAtWorld(room, mx, my);
    if (
      !t ||
      (t.kind !== 'rock' &&
        t.kind !== 'cracked_rock' &&
        t.kind !== 'pillar' &&
        t.kind !== 'turret' &&
        t.kind !== 'sarcophagus' &&
        t.kind !== 'brazier' &&
        t.kind !== 'prism_pillar' &&
        t.kind !== 'spore_bulb' &&
        t.kind !== 'astral_beacon' &&
        t.kind !== 'vigilance_pillar')
    ) {
      break;
    }
    mx = mx + (bodyX - mx) * 0.38;
    my = my + (bodyY - my) * 0.38;
  }
  return { x: mx, y: my };
}

export function spawnPlayerProjectile(
  ctx: CombatContext,
  x: number,
  y: number,
  angle: number,
  speed: number,
  damage: number,
  color: string,
  coreColor: string,
  life: number,
  eyeId: EyeId,
  tier: number,
  bounces: number,
  piercing: boolean,
  knockback: number,
  splinterOnHit = false,
): Projectile {
  const p = ctx.player;
  // Prism-Weaver Refraction Geometry: EVERY non-orbital projectile gains +2 wall bounces & +20% dmg per bounce!
  const prismBonus = p.universalRicochet && eyeId !== 'halo' ? 2 : 0;
  const totalExtraBounces = p.stats.extraBounces + prismBonus;
  const bonusLife = totalExtraBounces > 0 ? 1 + Math.min(0.55, totalExtraBounces * 0.11) : 1;
  // Pale Specter Phase Precision: +25% projectile speed!
  const effSpeed = p.astralMantle && speed > 0 ? speed * 1.25 : speed;
  // Blind Oracle Hive Mind: +35% Gazer summon damage!
  const effDamage = p.broodMastery && eyeId === 'hive' ? damage * 1.35 : damage;
  const baseRadius = p.stats.glassLens ? 5.2 : 3.8;
  const effRadius = (p.capacitorDischargeWindow ?? 0) > 0 ? baseRadius * 1.38 : baseRadius;
  const proj: Projectile = {
    id: nextProjId++,
    fromPlayer: true,
    x,
    y,
    vx: Math.cos(angle) * effSpeed,
    vy: Math.sin(angle) * effSpeed,
    radius: effRadius,
    damage: effDamage,
    color,
    coreColor,
    life: life * bonusLife,
    maxLife: life * bonusLife,
    eyeId,
    tier,
    bouncesLeft: bounces + totalExtraBounces,
    bounceDmgScale: prismBonus > 0 ? 1.2 : undefined,
    piercing: piercing || p.stats.demonIrisPact,
    homing: p.stats.homing,
    ignoreObstacles: p.stats.spectralCornea,
    splinterOnHit,
    knockback: knockback * p.stats.knockbackMult,
    hitEnemyIds: new Set<number>(),
  };
  ctx.projectiles.push(proj);
  return proj;
}

export function spawnPlayerLobProjectile(
  ctx: CombatContext,
  startX: number,
  startY: number,
  targetX: number,
  targetY: number,
  damage: number,
  color: string,
  coreColor: string,
  tier: number,
): Projectile {
  const proj: Projectile = {
    id: nextProjId++,
    fromPlayer: true,
    x: startX,
    y: startY,
    vx: 0,
    vy: 0,
    radius: 5.5,
    damage,
    color,
    coreColor,
    life: 0.62,
    maxLife: 0.62,
    eyeId: 'bile',
    tier,
    bouncesLeft: 0,
    piercing: false,
    homing: false,
    knockback: 40,
    hitEnemyIds: new Set<number>(),
    lobArc: {
      startX,
      startY,
      targetX,
      targetY,
      elapsed: 0,
      duration: 0.56,
      peakHeight: 28,
    },
  };
  ctx.projectiles.push(proj);
  return proj;
}

export function fireEnemyBolt(
  ctx: CombatContext,
  x: number,
  y: number,
  angle: number,
  speed: number,
  color = '#ff4252',
  coreColor = '#fff0f2',
  radius = 4,
  ignoreTile?: { col: number; row: number },
  ignoreObstacles = false,
  bounces = 0,
  lifeOverride?: number,
  halfHearts = 1,
): void {
  const life = lifeOverride ?? (bounces > 0 ? 4.8 : 3.6);
  ctx.projectiles.push({
    id: nextProjId++,
    fromPlayer: false,
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    radius,
    damage: halfHearts,
    color,
    coreColor,
    life,
    maxLife: life,
    bouncesLeft: bounces,
    piercing: false,
    homing: false,
    knockback: 0,
    hitEnemyIds: new Set<number>(),
    magicBullet: true,
    ignoreTile,
    ignoreObstacles,
  });
}

export function fireEnemyAcidLob(
  ctx: CombatContext,
  sx: number,
  sy: number,
  tx: number,
  ty: number,
  poolKind: 'slime' | 'napalm' | 'spore' = 'slime',
): void {
  const isFire = poolKind === 'napalm';
  const isSpore = poolKind === 'spore';
  ctx.projectiles.push({
    id: nextProjId++,
    fromPlayer: false,
    x: sx,
    y: sy,
    vx: 0,
    vy: 0,
    radius: 5,
    damage: 1,
    color: isFire ? '#ff7733' : isSpore ? '#e65cb8' : '#4de05e',
    coreColor: isFire ? '#fff2a6' : isSpore ? '#d9ff8c' : '#e6ffdb',
    life: 0.9,
    maxLife: 0.9,
    bouncesLeft: 0,
    piercing: false,
    homing: false,
    knockback: 0,
    hitEnemyIds: new Set<number>(),
    lobArc: {
      startX: sx,
      startY: sy,
      targetX: clamp(tx, ROOM_OFFSET_X + 20, ROOM_OFFSET_X + ROOM_INNER_W - 20),
      targetY: clamp(ty, ROOM_OFFSET_Y + 20, ROOM_OFFSET_Y + ROOM_INNER_H - 20),
      elapsed: 0,
      duration: 0.72,
      peakHeight: 36,
      poolKind,
    },
  });
}

/** Depth VII Chronomancer: fires a golden time-freeze bolt that glides out, freezes mid-air 0.45s, then snaps at the player! */
export function fireTimeFreezeBolt(
  ctx: CombatContext,
  x: number,
  y: number,
  angle: number,
  speed = 148,
): void {
  ctx.projectiles.push({
    id: nextProjId++,
    fromPlayer: false,
    x,
    y,
    vx: Math.cos(angle) * (speed * 0.8),
    vy: Math.sin(angle) * (speed * 0.8),
    radius: 4.3,
    damage: 1,
    color: '#ffe382',
    coreColor: '#ffffff',
    life: 3.6,
    maxLife: 3.6,
    bouncesLeft: 0,
    piercing: false,
    homing: false,
    knockback: 0,
    hitEnemyIds: new Set<number>(),
    magicBullet: true,
    timeFreeze: {
      phase: 'out',
      timer: 0.34,
      speed,
    },
  });
}

/** Depth VIII Death Kiss: fires a vampiric crimson blood orb that heals the caster if it drains the Beholder! */
export function fireVampiricBolt(
  ctx: CombatContext,
  x: number,
  y: number,
  angle: number,
  speed: number,
  ownerId: number,
): void {
  ctx.projectiles.push({
    id: nextProjId++,
    fromPlayer: false,
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    radius: 4.3,
    damage: 1,
    color: '#d91e36',
    coreColor: '#ffcbd2',
    life: 3.4,
    maxLife: 3.4,
    bouncesLeft: 0,
    piercing: false,
    homing: false,
    knockback: 0,
    hitEnemyIds: new Set<number>(),
    magicBullet: true,
    vampiricOwnerId: ownerId,
  });
}

/** Depth VII Starlight Moth: drops a hovering cosmic star-dust mine that pops into 4 crisp starlight sparks! */
export function fireStarDustMine(ctx: CombatContext, x: number, y: number, life = 1.45): void {
  ctx.projectiles.push({
    id: nextProjId++,
    fromPlayer: false,
    x: clamp(x, ROOM_OFFSET_X + 16, ROOM_OFFSET_X + ROOM_INNER_W - 16),
    y: clamp(y, ROOM_OFFSET_Y + 16, ROOM_OFFSET_Y + ROOM_INNER_H - 16),
    vx: 0,
    vy: 0,
    radius: 5.2,
    damage: 1,
    color: '#d996ff',
    coreColor: '#fff5b8',
    life,
    maxLife: life,
    bouncesLeft: 0,
    piercing: false,
    homing: false,
    knockback: 0,
    hitEnemyIds: new Set<number>(),
    magicBullet: true,
    starMine: true,
  });
}
