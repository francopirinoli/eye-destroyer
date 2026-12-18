import { spawnEnemy } from '../../content/enemies';
import { getEyeStatusProcChance } from '../../content/eyes';
import { angleBetween, angleDiff, clamp, dist } from '../../engine/math';
import {
  addCentralMotes,
  damagePlayer,
  getEffectiveDamageMult,
  getSynergyPower,
  hasSynergy,
} from '../beholder';
import {
  makePedestal,
  makePickup,
  pickEyeFromPool,
  pickFoodRelicFromPool,
  pickRelicFromPool,
  pickScrollFromPool,
  unlockGuildhallBossDoor,
  unlockLochBossIsland,
} from '../dungeon';
import { progression } from '../progression';
import {
  Enemy,
  EyeId,
  LiveBomb,
  MAX_FLOOR_LEVEL,
  Projectile,
  ROOM_COLS,
  ROOM_INNER_H,
  ROOM_INNER_W,
  ROOM_OFFSET_X,
  ROOM_OFFSET_Y,
  ROOM_ROWS,
  TILE_SIZE,
} from '../types';
import {
  fireEnemyBolt,
  getTileAtWorld,
  revealNearbySecretDoors,
  spawnPlayerProjectile,
} from './projectiles';
import { CombatContext, showBanner } from './types';

/** Detonates an explosive powder barrel at arbitrary world coordinates (handles chain blasts, tiles, enemies & secret walls!). */
export function detonateBarrelAt(ctx: CombatContext, bx: number, by: number): void {
  const blastR = 56;

  ctx.sound.playBombExplode();
  ctx.shake = Math.max(ctx.shake, 7.5);
  ctx.hitStop = Math.max(ctx.hitStop, 0.032);
  ctx.particles.spawnShockwave(bx, by, blastR, '#ff7733', 0.3);
  ctx.particles.spawnBurst(bx, by, 26, '#ff6a2b', 45, 165, 0.25, 0.58, 3);
  ctx.particles.spawnBurst(bx, by, 14, '#ffe678', 25, 95, 0.2, 0.45, 2);
  ctx.particles.addDecal(ctx.room.decals, bx, by, 'crater', '#1a1118', 16);

  // Chain reaction with adjacent tile barrels, urns & cracked rocks!
  for (let r = 0; r < ROOM_ROWS; r++) {
    for (let c = 0; c < ROOM_COLS; c++) {
      const tx = ROOM_OFFSET_X + c * TILE_SIZE + TILE_SIZE / 2;
      const ty = ROOM_OFFSET_Y + r * TILE_SIZE + TILE_SIZE / 2;
      if (dist(bx, by, tx, ty) <= blastR) {
        if (ctx.room.tiles[r][c] === 'barrel') {
          detonateBarrel(ctx, c, r);
        } else {
          breakTile(ctx, c, r, true);
        }
      }
    }
  }

  // Chain reaction with any dynamic pushable barrels within blast radius!
  detonateBarrelsInRadius(ctx, bx, by, blastR);

  revealNearbySecretDoors(ctx, bx, by, blastR);

  for (const e of ctx.room.enemies) {
    if (e.hp <= 0) continue;
    if (dist(bx, by, e.x, e.y) <= blastR + e.radius) {
      damageEnemy(ctx, e, 54, '#ff8c38', angleBetween(bx, by, e.x, e.y), 165);
      if (e.hp <= 0) {
        progression.recordEvent({ type: 'explosion_kill' });
      }
    }
  }

  if (!ctx.player.explosionImmune && dist(bx, by, ctx.player.x, ctx.player.y) <= blastR * 0.68) {
    hitPlayer(ctx, 2);
  }
}

/** Detonates all dynamic pushable powder barrels within `radius` of `(wx, wy)`. */
export function detonateBarrelsInRadius(ctx: CombatContext, wx: number, wy: number, radius: number): void {
  const barrels = ctx.room.barrels;
  if (!barrels || barrels.length === 0) return;
  const triggered: { x: number; y: number }[] = [];
  for (let i = barrels.length - 1; i >= 0; i--) {
    const bar = barrels[i];
    if (dist(wx, wy, bar.x, bar.y) <= radius + bar.radius) {
      triggered.push({ x: bar.x, y: bar.y });
      barrels.splice(i, 1);
    }
  }
  for (const pos of triggered) {
    detonateBarrelAt(ctx, pos.x, pos.y);
  }
}

export function detonateBarrel(ctx: CombatContext, col: number, row: number): void {
  const bx = ROOM_OFFSET_X + col * TILE_SIZE + TILE_SIZE / 2;
  const by = ROOM_OFFSET_Y + row * TILE_SIZE + TILE_SIZE / 2;
  if (ctx.room.tiles[row][col] === 'barrel') {
    ctx.room.tiles[row][col] = 'floor';
    detonateBarrelAt(ctx, bx, by);
    return;
  }
  // Fallback: if a dynamic barrel occupies this cell, detonate it cleanly
  if (ctx.room.barrels && ctx.room.barrels.length > 0) {
    const idx = ctx.room.barrels.findIndex((b) => dist(b.x, b.y, bx, by) <= TILE_SIZE * 0.65);
    if (idx !== -1) {
      const [bar] = ctx.room.barrels.splice(idx, 1);
      detonateBarrelAt(ctx, bar.x, bar.y);
    }
  }
}

/** Depth I Tallow Fire-Brazier: erupts in scorching amber embers that Ignite nearby enemies AND scorch careless Beholders! */
export function detonateBrazier(ctx: CombatContext, col: number, row: number): void {
  if (ctx.room.tiles[row][col] !== 'brazier') return;
  ctx.room.tiles[row][col] = 'floor';
  const bx = ROOM_OFFSET_X + col * TILE_SIZE + TILE_SIZE / 2;
  const by = ROOM_OFFSET_Y + row * TILE_SIZE + TILE_SIZE / 2;
  const blastR = 60;

  ctx.sound.playHit(true);
  ctx.shake = Math.max(ctx.shake, 4.0);
  ctx.particles.spawnShockwave(bx, by, blastR, '#ff9c38', 0.28);
  ctx.particles.spawnBurst(bx, by, 20, '#ff7726', 35, 135, 0.2, 0.48, 3);
  ctx.particles.spawnBurst(bx, by, 10, '#fff29e', 20, 85, 0.16, 0.38, 2);
  ctx.particles.addDecal(ctx.room.decals, bx, by, 'scorch', '#261414', 14);
  ctx.particles.spawnText(bx, by - 14, 'BLAZING COALS!', '#ffba52', 0.75);
  scorchMyceliumInRadius(ctx, bx, by, blastR);

  const dmgMult = getEffectiveDamageMult(ctx.player);
  for (const e of ctx.room.enemies) {
    if (e.hp <= 0) continue;
    if (dist(bx, by, e.x, e.y) <= blastR + e.radius) {
      damageEnemy(ctx, e, 26 * dmgMult, '#ff8833', angleBetween(bx, by, e.x, e.y), 95, 'cinder');
      e.igniteTimer = Math.max(e.igniteTimer, 3.6);
      e.igniteDps = Math.max(e.igniteDps, 8 * dmgMult);
    }
  }

  // Symmetric coal blast: standing point-blank when shattering a lit brazier scorches the Beholder too!
  if (!ctx.player.explosionImmune && dist(bx, by, ctx.player.x, ctx.player.y) <= blastR * 0.65 + ctx.player.radius) {
    hitPlayer(ctx, 1);
  }
}

/** Depth I Crypt Sarcophagus: shatters lid — awakens a fragile Skeleton Crawler during combat OR spills buried loot! */
export function openSarcophagus(
  ctx: CombatContext,
  col: number,
  row: number,
  allowSkeletonSpawn: boolean,
): void {
  if (ctx.room.tiles[row][col] !== 'sarcophagus') return;
  ctx.room.tiles[row][col] = 'floor';
  const cx = ROOM_OFFSET_X + col * TILE_SIZE + TILE_SIZE / 2;
  const cy = ROOM_OFFSET_Y + row * TILE_SIZE + TILE_SIZE / 2;

  ctx.sound.playUrnBreak();
  ctx.particles.spawnBurst(cx, cy, 14, '#a6998a', 25, 95, 0.2, 0.48, 3, 110);
  ctx.particles.spawnBurst(cx, cy, 8, '#ebe1cc', 20, 75, 0.16, 0.36, 2);
  ctx.particles.addDecal(ctx.room.decals, cx, cy, 'bone', '#574e45', 12);

  if (allowSkeletonSpawn && !ctx.room.cleared && ctx.room.enemies.length < 7 && ctx.rng.chance(0.55)) {
    const skel = spawnEnemy('crawler', cx, cy, ctx.floor.level, 'none', ctx.rng);
    skel.hp = Math.max(12, Math.round(skel.hp * 0.65));
    skel.maxHp = skel.hp;
    skel.spawnTimer = 0.45;
    ctx.room.enemies.push(skel);
    ctx.particles.spawnShockwave(cx, cy, 26, '#e8dcc4', 0.24);
    ctx.particles.spawnText(cx, cy - 14, 'AWAKENED!', '#f5e8cc', 0.75);
  } else if (ctx.rng.chance(0.28)) {
    const roll = ctx.rng.next();
    const drop = roll < 0.6 ? 'tooth' : roll < 0.85 ? 'half_heart' : 'charge_mote';
    ctx.room.pickups.push(
      makePickup(drop, cx, cy, ctx.rng.range(-24, 24), ctx.rng.range(-24, 24), undefined, undefined, ctx.rng),
    );
    ctx.particles.spawnText(cx, cy - 14, 'CRYPT SPOILS!', '#ffe580', 0.75);
  }
}

/** Depth VI Volatile Spore Bulb: pops into a blinding toxic spore cloud harming & blinding BOTH foes and player! */
export function popSporeBulb(ctx: CombatContext, col: number, row: number): void {
  if (ctx.room.tiles[row][col] !== 'spore_bulb') return;
  ctx.room.tiles[row][col] = 'floor';
  const cx = ROOM_OFFSET_X + col * TILE_SIZE + TILE_SIZE / 2;
  const cy = ROOM_OFFSET_Y + row * TILE_SIZE + TILE_SIZE / 2;
  const cloudR = 44;

  ctx.sound.playHit(true);
  ctx.shake = Math.max(ctx.shake, 3.2);
  ctx.particles.spawnShockwave(cx, cy, cloudR, '#e65cb8', 0.28);
  ctx.particles.spawnBurst(cx, cy, 18, '#a3ff57', 26, 105, 0.2, 0.5, 3);
  ctx.particles.spawnBurst(cx, cy, 14, '#f576d1', 20, 90, 0.18, 0.45, 2);
  ctx.particles.addDecal(ctx.room.decals, cx, cy, 'acid_stain', '#3b1540', 14);
  ctx.particles.spawnText(cx, cy - 14, 'SPORE CLOUD!', '#c9ff73', 0.78);

  ctx.pools.push({
    x: cx,
    y: cy,
    radius: cloudR,
    kind: 'spore',
    life: 5.5,
    maxLife: 5.5,
    damagePerSec: 18 * getEffectiveDamageMult(ctx.player),
    fromPlayer: false,
    tickTimer: 0.1,
  });

  // Immediate blinding spore burst on nearby enemies AND careless point-blank players!
  for (const e of ctx.room.enemies) {
    if (e.hp <= 0 || e.submergeTimer > 0) continue;
    if (dist(cx, cy, e.x, e.y) <= cloudR + e.radius) {
      e.blindTimer = Math.max(e.blindTimer, 3.2);
      damageEnemy(ctx, e, 16 * getEffectiveDamageMult(ctx.player), '#a3ff57', angleBetween(cx, cy, e.x, e.y), 40, 'bile');
    }
  }
  if (dist(cx, cy, ctx.player.x, ctx.player.y) <= cloudR * 0.72 + ctx.player.radius) {
    hitPlayer(ctx, 1);
  }
}

/** Depth VI Creeping Mycelium Scorch: fire/explosive/acid attacks burn away healing fungal floor mats! */
export function scorchMyceliumInRadius(
  ctx: CombatContext,
  wx: number,
  wy: number,
  radius: number,
): boolean {
  let scorched = false;
  for (let r = 0; r < ROOM_ROWS; r++) {
    for (let c = 0; c < ROOM_COLS; c++) {
      if (ctx.room.tiles[r][c] !== 'mycelium') continue;
      const tx = ROOM_OFFSET_X + c * TILE_SIZE + TILE_SIZE / 2;
      const ty = ROOM_OFFSET_Y + r * TILE_SIZE + TILE_SIZE / 2;
      if (dist(wx, wy, tx, ty) <= radius + 12) {
        ctx.room.tiles[r][c] = 'floor';
        ctx.particles.spawnBurst(tx, ty, 6, '#ff8533', 18, 65, 0.14, 0.34, 2);
        ctx.particles.spawnBurst(tx, ty, 5, '#c4459b', 15, 55, 0.14, 0.3, 2);
        ctx.particles.addDecal(ctx.room.decals, tx, ty, 'scorch', '#21111a', 12);
        scorched = true;
      }
    }
  }
  if (scorched) {
    ctx.particles.spawnText(wx, wy - 16, 'MYCELIUM SCORCHED!', '#ffba52', 0.75);
    // Xylos Ironbark Shell counterplay: scorching mycelium beside Xylos cracks his armored roots open!
    const xylos = ctx.room.enemies.find((o) => o.kind === 'boss_xylos' && o.hp > 0 && o.submergeTimer <= 0);
    if (xylos && xylos.bossState?.guardKind === 'all' && dist(wx, wy, xylos.x, xylos.y) <= radius + 68) {
      triggerBossVulnerability(ctx, xylos, 4.0, 1.65, 'ROOTS SCORCHED!', true);
    }
  }
  return scorched;
}

export function breakTile(
  ctx: CombatContext,
  col: number,
  row: number,
  canBreakSolidRock = false,
): boolean {
  const kind = ctx.room.tiles[row][col];
  if (kind === 'barrel') {
    detonateBarrel(ctx, col, row);
    return true;
  }
  if (kind === 'brazier') {
    detonateBrazier(ctx, col, row);
    return true;
  }
  if (kind === 'sarcophagus') {
    openSarcophagus(ctx, col, row, !ctx.room.cleared);
    return true;
  }
  if (kind === 'spore_bulb') {
    popSporeBulb(ctx, col, row);
    return true;
  }
  if (kind === 'mycelium' && canBreakSolidRock) {
    ctx.room.tiles[row][col] = 'floor';
    const mx = ROOM_OFFSET_X + col * TILE_SIZE + TILE_SIZE / 2;
    const my = ROOM_OFFSET_Y + row * TILE_SIZE + TILE_SIZE / 2;
    ctx.particles.addDecal(ctx.room.decals, mx, my, 'scorch', '#21111a', 12);
    return true;
  }
  if (kind !== 'urn' && kind !== 'cracked_rock' && !(canBreakSolidRock && kind === 'rock')) {
    return false;
  }
  const cx = ROOM_OFFSET_X + col * TILE_SIZE + TILE_SIZE / 2;
  const cy = ROOM_OFFSET_Y + row * TILE_SIZE + TILE_SIZE / 2;
  ctx.room.tiles[row][col] = 'floor';

  if (kind === 'urn') {
    ctx.sound.playUrnBreak();
    if (ctx.floor.level === 3) {
      // Depth III Volatile Alchemy Flask: shatters with a cyan-emerald chemical splash melting nearby enemies!
      const splashR = 46;
      const dmgMult = getEffectiveDamageMult(ctx.player);
      ctx.particles.spawnShockwave(cx, cy, splashR, '#5ce1ff', 0.26);
      ctx.particles.spawnBurst(cx, cy, 14, '#5ce1ff', 30, 105, 0.18, 0.42, 2);
      ctx.particles.spawnBurst(cx, cy, 8, '#7dff85', 22, 85, 0.16, 0.36, 2);
      ctx.particles.addDecal(ctx.room.decals, cx, cy, 'acid_stain', '#1b594b', 11);
      ctx.particles.spawnText(cx, cy - 12, 'FLASK BURST!', '#8cf2ff', 0.7);
      ctx.pools.push({
        x: cx,
        y: cy,
        radius: 19,
        kind: 'acid',
        life: 2.8,
        maxLife: 2.8,
        damagePerSec: 11 * dmgMult,
        fromPlayer: false,
        neutral: true,
        tickTimer: 0.2,
      });
      for (const e of ctx.room.enemies) {
        if (e.hp <= 0 || e.submergeTimer > 0) continue;
        if (dist(cx, cy, e.x, e.y) <= splashR + e.radius) {
          if (e.kind === 'boss_malakor' && e.bossState?.guardKind === 'all') {
            triggerBossVulnerability(ctx, e, 4.0, 1.7, 'FLASK SHORTED!', true);
          }
          damageEnemy(ctx, e, 18 * dmgMult, '#5ce1ff', angleBetween(cx, cy, e.x, e.y), 75, 'bile');
          e.armorMeltTimer = Math.max(e.armorMeltTimer, 2.5);
          e.shieldActive = false;
        }
      }
      if (dist(cx, cy, ctx.player.x, ctx.player.y) <= 30 + ctx.player.radius) {
        hitPlayer(ctx, 1);
      }
    } else if (ctx.floor.level === 5) {
      // Depth V Frozen Reliquary Ice-Block: shatters in crystal shards with boosted chance to thaw frozen treasure!
      ctx.particles.spawnBurst(cx, cy, 14, '#99f2ff', 28, 95, 0.18, 0.45, 2, 110);
      ctx.particles.spawnBurst(cx, cy, 6, '#ffffff', 18, 65, 0.14, 0.34, 2);
      ctx.particles.addDecal(ctx.room.decals, cx, cy, 'ink', '#2d6285', 8);
      if (ctx.rng.chance(0.12 + ctx.player.stats.luck * 0.015)) {
        const roll = ctx.rng.next();
        const drop = roll < 0.5 ? 'tooth' : roll < 0.75 ? 'half_heart' : roll < 0.88 ? 'key' : 'astral_heart';
        ctx.room.pickups.push(
          makePickup(drop, cx, cy, ctx.rng.range(-25, 25), ctx.rng.range(-25, 25), undefined, undefined, ctx.rng),
        );
        ctx.particles.spawnText(cx, cy - 12, 'THAWED!', '#a8f2ff', 0.72);
      }
      return true;
    } else if (ctx.floor.level === 6) {
      // Depth VI Glowing Spore Pod: bursts in bioluminescent magenta & chartreuse fungal spores!
      ctx.particles.spawnBurst(cx, cy, 12, '#f576d1', 25, 88, 0.16, 0.42, 2);
      ctx.particles.spawnBurst(cx, cy, 8, '#a3ff57', 20, 72, 0.14, 0.36, 2);
      ctx.particles.addDecal(ctx.room.decals, cx, cy, 'acid_stain', '#3b1540', 9);
    } else if (ctx.floor.level === 7) {
      // Depth VII Star-Glass Orrery: shatters into shimmering golden & starlight cyan cosmic shards!
      ctx.particles.spawnBurst(cx, cy, 14, '#ffe382', 28, 100, 0.18, 0.46, 2);
      ctx.particles.spawnBurst(cx, cy, 8, '#9ce8ff', 22, 82, 0.16, 0.38, 2);
      ctx.particles.addDecal(ctx.room.decals, cx, cy, 'ink', '#242e61', 9);
    } else {
      ctx.particles.spawnBurst(cx, cy, 10, '#a66d46', 25, 80, 0.2, 0.45, 2, 120);
      ctx.particles.addDecal(ctx.room.decals, cx, cy, 'bone', '#543524', 7);
    }
    const luckBoost = ctx.player.stats.luck * 0.01;
    if (ctx.rng.chance(0.06 + luckBoost)) {
      const roll = ctx.rng.next();
      const drop = roll < 0.65 ? 'tooth' : roll < 0.9 ? 'half_heart' : 'key';
      ctx.room.pickups.push(
        makePickup(drop, cx, cy, ctx.rng.range(-25, 25), ctx.rng.range(-25, 25), undefined, undefined, ctx.rng),
      );
    }
  } else {
    ctx.particles.spawnBurst(cx, cy, 14, '#7c758a', 35, 110, 0.25, 0.55, 3, 140);
    ctx.particles.addDecal(ctx.room.decals, cx, cy, 'crater', '#1d1926', 11);
    if (kind === 'cracked_rock') {
      // Cracked rocks reward players like Isaac's Tinted Rocks (scarce & valuable)!
      const roll = ctx.rng.next();
      if (roll < 0.32) {
        ctx.room.pickups.push(makePickup('astral_heart', cx, cy, ctx.rng.range(-20, 20), ctx.rng.range(-20, 20), undefined, undefined, ctx.rng));
      } else if (roll < 0.6) {
        ctx.room.pickups.push(makePickup('key', cx, cy, ctx.rng.range(-20, 20), ctx.rng.range(-20, 20), undefined, undefined, ctx.rng));
      } else if (roll < 0.82) {
        ctx.room.pickups.push(makePickup('bomb', cx, cy, ctx.rng.range(-20, 20), ctx.rng.range(-20, 20), undefined, undefined, ctx.rng));
      } else {
        for (let t = 0; t < 3; t++) {
          ctx.room.pickups.push(makePickup('tooth', cx, cy, ctx.rng.range(-30, 30), ctx.rng.range(-30, 30), undefined, undefined, ctx.rng));
        }
      }
      ctx.particles.spawnText(cx, cy - 8, 'STASH!', '#7cf0ff', 0.8);
    }
  }
  return true;
}

export function explodeBomb(ctx: CombatContext, bomb: LiveBomb): void {
  const hasSac = bomb.fromPlayer && ctx.player.stats.blackPowderSac;
  const blastR = hasSac ? Math.round(54 * 1.35) : 54;
  ctx.sound.playBombExplode();
  ctx.shake = Math.max(ctx.shake, hasSac ? 8.5 : 7);
  ctx.hitStop = Math.max(ctx.hitStop, 0.035);
  ctx.particles.spawnShockwave(bomb.x, bomb.y, blastR, '#ffaa44', 0.32);
  ctx.particles.spawnBurst(bomb.x, bomb.y, hasSac ? 34 : 26, '#ff7733', 45, 175, 0.25, 0.6, 3);
  ctx.particles.spawnBurst(bomb.x, bomb.y, 14, '#ffe98a', 20, 95, 0.2, 0.45, 2);
  ctx.particles.addDecal(ctx.room.decals, bomb.x, bomb.y, 'crater', '#16121c', hasSac ? 20 : 16);

  if (hasSac) {
    ctx.pools.push({
      x: bomb.x,
      y: bomb.y,
      radius: 30,
      kind: 'napalm',
      life: 4.5,
      maxLife: 4.5,
      damagePerSec: 16 * getEffectiveDamageMult(ctx.player),
      fromPlayer: true,
      tickTimer: 0.08,
    });
  }

  // Break tiles & chain-detonate dynamic barrels in radius
  for (let r = 0; r < ROOM_ROWS; r++) {
    for (let c = 0; c < ROOM_COLS; c++) {
      const tx = ROOM_OFFSET_X + c * TILE_SIZE + TILE_SIZE / 2;
      const ty = ROOM_OFFSET_Y + r * TILE_SIZE + TILE_SIZE / 2;
      if (dist(bomb.x, bomb.y, tx, ty) <= blastR) {
        breakTile(ctx, c, r, true);
      }
    }
  }
  detonateBarrelsInRadius(ctx, bomb.x, bomb.y, blastR);

  // Reveal Secret Walls!
  revealNearbySecretDoors(ctx, bomb.x, bomb.y, blastR);

  // Damage enemies
  let bombKills = 0;
  for (const e of ctx.room.enemies) {
    if (e.hp <= 0) continue;
    const d = dist(bomb.x, bomb.y, e.x, e.y);
    if (d <= blastR + e.radius) {
      const ang = angleBetween(bomb.x, bomb.y, e.x, e.y);
      if (ctx.player.blastSiphon || hasSac) {
        e.igniteTimer = Math.max(e.igniteTimer, 3.0);
        e.igniteDps = Math.max(e.igniteDps, 8 * getEffectiveDamageMult(ctx.player));
      }
      // Bomb blast directly shatters High Commander Aldric's Mirrored Tower Aegis!
      if (e.kind === 'boss_aldric' && e.bossState?.guardKind === 'frontal') {
        triggerBossVulnerability(ctx, e, 4.2, 1.75, 'AEGIS SHATTERED!', true);
      }
      damageEnemy(ctx, e, 58, '#ff9c3b', ang, 160);
      if (e.hp <= 0) {
        bombKills++;
        progression.recordEvent({ type: 'explosion_kill' });
      }
    }
  }
  if (hasSac && bombKills >= 3) {
    ctx.player.boneArmor = Math.min(6, ctx.player.boneArmor + 1);
    ctx.particles.spawnText(ctx.player.x, ctx.player.y - 22, 'DEMOLITION +ARMOR!', '#ff9c3b', 0.95);
    ctx.sound.playPickup(false);
  }

  // Damage player if too close (Cindermaw is immune to own explosions!)
  if (!ctx.player.explosionImmune && dist(bomb.x, bomb.y, ctx.player.x, ctx.player.y) <= blastR * 0.72) {
    hitPlayer(ctx, 2);
  }
}

export function raycastBeam(
  ctx: CombatContext,
  x: number,
  y: number,
  angle: number,
  maxDist: number,
  disintegratesProps: boolean,
  breaksSolidRocks = false,
): { x: number; y: number } {
  const step = 6;
  const dx = Math.cos(angle) * step;
  const dy = Math.sin(angle) * step;
  let cx = x;
  let cy = y;
  let traveled = 0;

  while (traveled < maxDist) {
    cx += dx;
    cy += dy;
    traveled += step;
    if (
      cx < ROOM_OFFSET_X + 2 ||
      cx > ROOM_OFFSET_X + ROOM_INNER_W - 2 ||
      cy < ROOM_OFFSET_Y + 2 ||
      cy > ROOM_OFFSET_Y + ROOM_INNER_H - 2
    ) {
      break;
    }
    // Dynamic pushable powder barrels explode instantly when hit by Eye Beams!
    if (ctx.room.barrels && ctx.room.barrels.length > 0) {
      const hitBarIdx = ctx.room.barrels.findIndex((b) => dist(cx, cy, b.x, b.y) <= b.radius + 3);
      if (hitBarIdx !== -1) {
        const [bar] = ctx.room.barrels.splice(hitBarIdx, 1);
        detonateBarrelAt(ctx, bar.x, bar.y);
      }
    }
    const tile = getTileAtWorld(ctx.room, cx, cy);
    if (
      tile &&
      (tile.kind === 'rock' ||
        tile.kind === 'cracked_rock' ||
        tile.kind === 'pillar' ||
        tile.kind === 'urn' ||
        tile.kind === 'barrel' ||
        tile.kind === 'turret' ||
        tile.kind === 'sarcophagus' ||
        tile.kind === 'brazier' ||
        tile.kind === 'prism_pillar' ||
        tile.kind === 'spore_bulb' ||
        tile.kind === 'astral_beacon' ||
        tile.kind === 'vigilance_pillar')
    ) {
      if (tile.kind === 'barrel') {
        detonateBarrel(ctx, tile.col, tile.row);
        continue;
      }
      if (tile.kind === 'brazier') {
        detonateBrazier(ctx, tile.col, tile.row);
        continue;
      }
      if (tile.kind === 'sarcophagus') {
        openSarcophagus(ctx, tile.col, tile.row, !ctx.room.cleared);
        continue;
      }
      if (tile.kind === 'spore_bulb') {
        popSporeBulb(ctx, tile.col, tile.row);
        continue;
      }
      if (disintegratesProps) {
        const broke = breakTile(ctx, tile.col, tile.row, breaksSolidRocks);
        if (broke) continue;
      }
      if (tile.kind === 'urn') {
        breakTile(ctx, tile.col, tile.row, false);
        continue;
      }
      break;
    }
  }
  return { x: cx, y: cy };
}

export function hitPlayer(ctx: CombatContext, halfHearts = 1): void {
  const res = damagePlayer(ctx.player, halfHearts);
  if (!res.tookDamage) return;
  ctx.player.tookDamageInRoom = true;
  ctx.player.flawlessRoomStreak = 0;

  ctx.sound.playPlayerHurt(res.brokeBone);
  ctx.shake = Math.max(ctx.shake, 6);
  ctx.hitStop = Math.max(ctx.hitStop, 0.045);

  if (res.brokeBone) {
    ctx.particles.spawnShockwave(ctx.player.x, ctx.player.y, 44, '#f0e6d2', 0.25);
    ctx.particles.spawnBurst(ctx.player.x, ctx.player.y, 16, '#ebe2cf', 60, 140, 0.25, 0.5, 3);
    ctx.particles.spawnText(ctx.player.x, ctx.player.y - 16, 'ARMOR SHATTER!', '#f5ebd6', 0.8);
    // Bone shards radiate outward from player perimeter so melee foes aren't shotgunned by all 8 shards at once!
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const sx = ctx.player.x + Math.cos(a) * 11;
      const sy = ctx.player.y + Math.sin(a) * 11;
      spawnPlayerProjectile(ctx, sx, sy, a, 240, 8, '#f0e6d2', '#ffffff', 0.55, 'ossuary', 1, 0, false, 95);
    }
  } else {
    ctx.particles.spawnBurst(ctx.player.x, ctx.player.y, 14, '#e03c3c', 45, 130, 0.25, 0.5, 2);
  }

  // Mimic-Maw Devourer's Greed: taking damage spills 3-5 flashing Gold Teeth you can scramble to recover!
  if (ctx.player.greedScale && ctx.player.teeth > 0) {
    const spillCount = Math.min(ctx.player.teeth, 3 + Math.floor(ctx.rng.next() * 3));
    ctx.player.teeth -= spillCount;
    for (let k = 0; k < spillCount; k++) {
      const a = (k / spillCount) * Math.PI * 2 + ctx.rng.range(-0.3, 0.3);
      const spd = ctx.rng.range(85, 138);
      const coin = makePickup(
        'tooth',
        ctx.player.x + Math.cos(a) * 10,
        ctx.player.y + Math.sin(a) * 10,
        Math.cos(a) * spd,
        Math.sin(a) * spd,
        undefined,
        undefined,
        ctx.rng,
      );
      coin.pickupDelay = 0.42;
      coin.despawnTimer = 6.5;
      ctx.room.pickups.push(coin);
    }
    ctx.particles.spawnText(ctx.player.x, ctx.player.y - 24, `-${spillCount} TEETH SPILLED!`, '#ffd54f', 0.9);
  }

  // Paranoid Reflex Relic -> 360 degree panic burst!
  if (ctx.player.stats.paranoidReflex) {
    ctx.particles.spawnShockwave(ctx.player.x, ctx.player.y, 60, '#ff857a', 0.25);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const sx = ctx.player.x + Math.cos(a) * 11;
      const sy = ctx.player.y + Math.sin(a) * 11;
      spawnPlayerProjectile(
        ctx,
        sx,
        sy,
        a,
        230,
        9 * getEffectiveDamageMult(ctx.player),
        '#ff9d5c',
        '#fff3cc',
        0.75,
        'amber',
        1,
        1,
        false,
        75,
      );
    }
  }

  // Mirror-Shard Cloak Relic -> reflects 6 ricochet prism darts on damage taken!
  if (ctx.player.stats.mirrorShardCloak) {
    ctx.particles.spawnShockwave(ctx.player.x, ctx.player.y, 48, '#99f2ff', 0.24);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.25;
      const sx = ctx.player.x + Math.cos(a) * 11;
      const sy = ctx.player.y + Math.sin(a) * 11;
      const dart = spawnPlayerProjectile(
        ctx,
        sx,
        sy,
        a,
        280,
        12 * getEffectiveDamageMult(ctx.player),
        '#99f2ff',
        '#ffffff',
        1.1,
        'mirror',
        2,
        2,
        false,
        45,
      );
      dart.bounceDmgScale = 1.25;
      dart.radius = 3.2;
    }
  }

  if (res.died) {
    ctx.onPlayerDied();
  }
}

/**
 * v4.0 Universal Calcify / Petrify handler with Diminishing Returns & Immunity Cooldown:
 * - Regular foes build Calcify toward an escalating threshold (100 -> 140 -> 180), petrify for
 *   diminishing durations (2.4s -> 1.75s -> 1.1s), then gain 3.5s immunity so rooms cannot be perma-frozen.
 * - Bosses & Adventuring Party Heroes are NEVER hard-frozen out of their AI; reaching Calcify
 *   triggers BRITTLE STONE (-30% move speed, +25% dmg taken for 2.3–2.8s) + 7.0s immunity!
 */
export function applyCalcifyOrPetrify(
  ctx: CombatContext,
  enemy: Enemy,
  calcifyAdd: number,
  instantTrigger = false,
): boolean {
  if (enemy.hp <= 0) return false;
  if (enemy.petrifiedTimer > 0) return false;
  if ((enemy.ccImmunityTimer ?? 0) > 0) {
    if (instantTrigger && enemy.hitFlash <= 0) {
      ctx.particles.spawnText(enemy.x, enemy.y - 18, 'STONE IMMUNE', '#bfb4cc', 0.55);
    }
    return false;
  }

  const stacks = enemy.petrifyStacks ?? 0;
  const isEliteTarget = enemy.isBoss || Boolean(enemy.isHero);
  const threshold = isEliteTarget ? 100 + stacks * 45 : 100 + stacks * 40;
  const gain = instantTrigger
    ? threshold
    : enemy.isBoss
      ? calcifyAdd * 0.45
      : enemy.isHero
        ? calcifyAdd * 0.65
        : calcifyAdd;
  enemy.calcify = Math.min(threshold, enemy.calcify + gain);
  if (enemy.calcify < threshold) return false;

  enemy.calcify = 0;
  enemy.petrifyStacks = stacks + 1;

  if (isEliteTarget) {
    enemy.brittleTimer = Math.max(enemy.brittleTimer ?? 0, instantTrigger ? 2.8 : 2.3);
    enemy.ccImmunityTimer = 7.0;
    if (
      enemy.heroState &&
      (enemy.heroState.action === 'revive_channel' ||
        enemy.heroState.action === 'heal_channel' ||
        enemy.heroState.action === 'haste_tether')
    ) {
      enemy.heroState.action = 'idle';
      enemy.heroState.actionTimer = 0;
      enemy.heroState.reviveTargetId = undefined;
      enemy.heroState.healTargetId = undefined;
      enemy.heroState.hasteTargetId = undefined;
      enemy.attackCooldown = 2.0;
    }
    ctx.particles.spawnText(enemy.x, enemy.y - 20, 'BRITTLE STONE! +25%', '#f0e6d2', 0.9);
    ctx.particles.spawnShockwave(enemy.x, enemy.y, 28, '#e6dfd0', 0.24);
    ctx.sound.playShieldBlock(true);
    return true;
  }

  const dur = Math.max(0.95, (instantTrigger ? 3.2 : 2.4) - stacks * 0.65);
  enemy.petrifiedTimer = dur;
  enemy.ccImmunityTimer = dur + 3.5;
  ctx.particles.spawnText(enemy.x, enemy.y - 16, 'PETRIFIED!', '#f0e6d2', 0.8);
  ctx.particles.spawnShockwave(enemy.x, enemy.y, 24, '#e6dfd0', 0.22);
  return true;
}

/**
 * v4.0 Phase 2: Breaks a Floor Boss's active defensive stance and opens a high-reward
 * EXPOSED / STAGGERED vulnerability window (1.6x–1.75x damage + complete Soft Burst-Armor bypass!).
 */
export function triggerBossVulnerability(
  ctx: CombatContext,
  boss: Enemy,
  duration: number,
  mult: number,
  label: string,
  staggered = false,
): void {
  const bs = boss.bossState;
  if (!bs || boss.hp <= 0) return;
  bs.guardKind = 'none';
  bs.guardLabel = undefined;
  bs.guardMitigation = undefined;
  bs.flankBonusMult = undefined;
  bs.shieldTimer = 0;
  boss.shieldActive = false;

  bs.vulnerableTimer = duration;
  bs.maxVulnerableTimer = duration;
  bs.vulnerableMult = mult;
  bs.vulnerableLabel = label;
  bs.staggered = staggered;
  bs.thermalShockUsed = false;
  bs.vulnDamageTaken = 0;
  bs.guardCooldown = Math.max(bs.guardCooldown ?? 0, duration + 2.1);
  // Reset burst-armor tracker so the player's punish window delivers full explosive damage!
  boss.recentDamageTaken = 0;

  ctx.sound.playShieldBlock(true);
  ctx.sound.playSynergyProc();
  ctx.shake = Math.max(ctx.shake, 6.0);
  ctx.hitStop = Math.max(ctx.hitStop, 0.03);
  ctx.particles.spawnShockwave(boss.x, boss.y, 70, '#ffe066', 0.36);
  ctx.particles.spawnBurst(boss.x, boss.y, 22, '#fff099', 40, 145, 0.2, 0.5, 2.5);
  const multStr = mult.toFixed(2).replace(/0$/, '');
  ctx.particles.spawnText(boss.x, boss.y - 32, `${label} ${multStr}X!`, '#ffe880', 1.05);
}

export function triggerPetrifyShatter(ctx: CombatContext, enemy: Enemy): void {
  const power = getSynergyPower(ctx.player);
  const shardCount = 6;
  ctx.sound.playSynergyProc();
  ctx.particles.spawnShockwave(enemy.x, enemy.y, 38, '#f5ebd6', 0.25);
  ctx.particles.spawnText(enemy.x, enemy.y - 16, 'SHATTER!', '#fff2cc', 0.85);
  for (let i = 0; i < shardCount; i++) {
    const a = (i / shardCount) * Math.PI * 2 + 0.2;
    spawnPlayerProjectile(
      ctx,
      enemy.x,
      enemy.y,
      a,
      250,
      14 * power * getEffectiveDamageMult(ctx.player),
      '#e8e0cf',
      '#ffffff',
      0.7,
      'ossuary',
      2,
      0,
      true,
      60,
    );
  }
}

export function damageEnemy(
  ctx: CombatContext,
  enemy: Enemy,
  rawDamage: number,
  color: string,
  knockAngle: number,
  knockForce: number,
  sourceEye?: EyeId,
  sourceTier = 1,
  fromTether = false,
  procCoeff = 1,
  isDot = false,
): void {
  if (enemy.hp <= 0 || enemy.spawnTimer > 0) return;
  if (enemy.submergeTimer > 0) return;
  if (enemy.bossState && (enemy.bossState.jumpHeight > 14 || enemy.bossState.action === 'phase_transform')) {
    return;
  }
  if (
    enemy.bossState &&
    ((enemy.bossState.phaseShiftTimer ?? 0) > 0 || (enemy.bossState.invulnTimer ?? 0) > 0) &&
    rawDamage < 50000
  ) {
    if (enemy.hitFlash <= 0) {
      enemy.hitFlash = 0.08;
      ctx.sound.playShieldBlock(false);
      ctx.particles.spawnBurst(enemy.x, enemy.y, 5, '#ffe89c', 26, 78, 0.1, 0.24, 1.8);
      ctx.particles.spawnText(
        enemy.x,
        enemy.y - 26,
        (enemy.bossState.phaseShiftTimer ?? 0) > 0 ? 'PHASE SHIFT!' : 'INVULNERABLE!',
        '#fff2b8',
        0.55,
      );
    }
    return;
  }
  if (enemy.heroState && enemy.heroState.vanishTimer > 0) {
    return;
  }

  // Depth II Barnacle Shellback counterplay: Bile/Void/Wraith/Tempest or melted armor cracks its spiked shell open!
  if (enemy.kind === 'shellback') {
    if (
      enemy.shellTimer > 0 &&
      (sourceEye === 'bile' ||
        sourceEye === 'void' ||
        sourceEye === 'wraith' ||
        sourceEye === 'tempest' ||
        enemy.armorMeltTimer > 0)
    ) {
      enemy.shellTimer = 0;
      enemy.shieldActive = false;
      enemy.shellHits = 0;
      enemy.vx *= 0.25;
      enemy.vy *= 0.25;
      ctx.sound.playShieldBlock(true);
      ctx.particles.spawnShockwave(enemy.x, enemy.y, 28, '#a8ffd4', 0.24);
      ctx.particles.spawnBurst(enemy.x, enemy.y, 10, '#e6dcc5', 35, 95, 0.16, 0.36, 2);
      ctx.particles.spawnText(enemy.x, enemy.y - 18, 'SHELL CRACKED!', '#a8ffd4', 0.8);
    } else if (enemy.shellTimer <= 0 && enemy.armorMeltTimer <= 0) {
      enemy.shellHits += 1;
    }
  }

  // Depth V Glacier Sentinel crystal ice-shield counterplay: Cinder fire, Mortar, Void, Bile or Wraith shatters it!
  if (
    enemy.kind === 'glacier_sentinel' &&
    enemy.shieldActive &&
    (sourceEye === 'cinder' ||
      sourceEye === 'mortar' ||
      sourceEye === 'void' ||
      sourceEye === 'bile' ||
      sourceEye === 'wraith' ||
      enemy.igniteTimer > 0 ||
      enemy.armorMeltTimer > 0)
  ) {
    enemy.shieldActive = false;
    ctx.sound.playShieldBlock(true);
    ctx.particles.spawnShockwave(enemy.x, enemy.y, 28, '#99f2ff', 0.24);
    ctx.particles.spawnBurst(enemy.x, enemy.y, 12, '#c4fbff', 35, 100, 0.16, 0.36, 2);
    ctx.particles.spawnText(enemy.x, enemy.y - 18, 'ICE SHATTERED!', '#99f7ff', 0.8);
  }

  // Depth I Crypt Scarab: curled bone-shell deflects 1 hit cleanly (bypassed by armor-piercing eyes or armor melt!)
  const bypassesShell =
    sourceEye === 'void' ||
    sourceEye === 'bile' ||
    sourceEye === 'wraith' ||
    sourceEye === 'prism_lance' ||
    sourceEye === 'seraph' ||
    sourceEye === 'midas' ||
    enemy.armorMeltTimer > 0;
  if (enemy.kind === 'crypt_scarab' && enemy.shellTimer > 0 && !bypassesShell) {
    enemy.shellTimer = 0; // Deflect consumes the 1-hit bone shell!
    enemy.hitFlash = 0.09;
    ctx.sound.playShieldBlock(false);
    ctx.particles.spawnBurst(enemy.x, enemy.y, 7, '#f0e6d2', 28, 78, 0.12, 0.28, 2);
    ctx.particles.spawnText(enemy.x, enemy.y - 14, 'SHELL DEFLECT!', '#f0e6d2', 0.52);
    return;
  }

  let dmg = rawDamage;
  // v6.1 Boss DoT resistance: sustained Ignite/Bleed/Parasite/Acid ticks deal 65% to bosses and feed Burst-Armor
  if (isDot && enemy.isBoss) {
    dmg *= 0.65;
  }
  // Depth IV Molten Anvil Colossus: exposed glowing Cooling Vent weak-spot takes +55% bonus damage!
  const hitCoolingVent = enemy.kind === 'forge_behemoth' && (enemy.coolingTimer ?? 0) > 0;
  if (hitCoolingVent) {
    dmg *= 1.55;
    if (enemy.hitFlash <= 0) {
      ctx.particles.spawnBurst(enemy.x, enemy.y - 6, 5, '#fff5b8', 25, 78, 0.12, 0.28, 2);
      ctx.particles.spawnText(enemy.x, enemy.y - 24, 'VENT CRIT!', '#fff2a6', 0.55);
    }
  }
  // Depth VIII Dread Eye-Colossus (Abyssal Beholder Hulk): brief Antimagic Ward reduces non-piercing damage by 55%!
  if (enemy.kind === 'abyssal_beholder_hulk' && (enemy.wardTimer ?? 0) > 0 && !bypassesShell) {
    dmg *= 0.45;
    if (enemy.hitFlash <= 0) {
      ctx.particles.spawnBurst(enemy.x, enemy.y, 4, '#d699ff', 22, 62, 0.1, 0.24, 1.5);
      ctx.particles.spawnText(enemy.x, enemy.y - 24, 'WARD!', '#d699ff', 0.45);
      ctx.sound.playShieldBlock(false);
    }
  }
  // v6.1 Combined Vulnerability Debuff Multiplier (full uncapped stacking vs mobs; soft-compressed & capped at 1.85x on Bosses!)
  let debuffMult = 1.0;
  if (enemy.nullifiedTimer > 0) debuffMult *= 1.3;
  if (enemy.petrifiedTimer > 0 && !enemy.isBoss) debuffMult *= 1.5;
  if ((enemy.brittleTimer ?? 0) > 0) debuffMult *= 1.25;
  if (enemy.armorMeltTimer > 0) debuffMult *= 1.20;
  if (enemy.hexTimer > 0) debuffMult *= enemy.hexTier >= 2 ? 1.32 : 1.25;
  if (enemy.stasisTimer > 0 && enemy.stasisAmp) debuffMult *= 1.25;
  if ((enemy.gildedTimer ?? 0) > 0) debuffMult *= 1.15;
  if ((enemy.parasiteTimer ?? 0) > 0 && (enemy.parasiteTier ?? 1) >= 3) debuffMult *= 1.18;

  // v6.0 Kraken Inkwell: Conductive Abyssal Ink Pool amplifies Lightning, Frost & Psionic damage (+25%, inside Boss debuff cap & Burst-Armor!)
  if (
    sourceEye === 'tempest' ||
    sourceEye === 'rime' ||
    sourceEye === 'psionic_inversion' ||
    sourceEye === 'void'
  ) {
    const inkPool = ctx.pools.find(
      (pool) => pool.kind === 'ink' && pool.fromPlayer && dist(pool.x, pool.y, enemy.x, enemy.y) <= pool.radius + enemy.radius,
    );
    if (inkPool) {
      debuffMult *= 1.25;
      if (sourceEye === 'tempest' && hasSynergy(ctx.player, 'abyssal_eel_shock') && !fromTether) {
        debuffMult *= 1.32;
        ctx.sound.playSynergyProc();
        ctx.particles.spawnShockwave(inkPool.x, inkPool.y, inkPool.radius, '#5ce8ff', 0.24);
        for (const other of ctx.room.enemies) {
          if (
            other.hp > 0 &&
            other.id !== enemy.id &&
            dist(inkPool.x, inkPool.y, other.x, other.y) <= inkPool.radius + other.radius + 12
          ) {
            ctx.beams.push({
              x1: enemy.x,
              y1: enemy.y,
              x2: other.x,
              y2: other.y,
              color: '#5ce8ff',
              coreColor: '#ffffff',
              width: 3,
              life: 0.16,
              maxLife: 0.16,
              jagged: true,
            });
            damageEnemy(ctx, other, rawDamage * 0.85 * getSynergyPower(ctx.player), '#5ce8ff', 0, 15, 'tempest', sourceTier, true);
          }
        }
      } else if (sourceEye === 'rime' && hasSynergy(ctx.player, 'black_ice_trench')) {
        debuffMult *= 1.3;
        enemy.chillTimer = Math.max(enemy.chillTimer, 3.2);
        if ((enemy.ccImmunityTimer ?? 0) <= 0) {
          enemy.brittleTimer = Math.max(enemy.brittleTimer ?? 0, 2.3);
          enemy.ccImmunityTimer = enemy.isBoss ? 7.0 : 3.5;
        }
        ctx.particles.spawnText(enemy.x, enemy.y - 18, 'BLACK ICE!', '#78f2ff', 0.65);
      } else if (sourceEye === 'psionic_inversion' && hasSynergy(ctx.player, 'mind_black_brine')) {
        debuffMult *= 1.32;
        ctx.particles.spawnShockwave(enemy.x, enemy.y, 44, '#7ef2e6', 0.24);
      }
    }
  }

  if (enemy.isBoss && debuffMult > 1.45) {
    debuffMult = Math.min(1.85, 1.45 + (debuffMult - 1.45) * 0.45);
  }
  dmg *= debuffMult;
  if (enemy.heroState && enemy.heroState.radiantShieldTimer > 0) {
    dmg *= 0.55;
    ctx.particles.spawnBurst(enemy.x, enemy.y, 2, '#ffe880', 18, 45, 0.1, 0.22, 1);
  }
  if (enemy.heroState && enemy.heroState.oathBuffActive) {
    // Guild Oath Banner Aura reduces Hero damage taken by 25% until the Banner Totem is smashed!
    dmg *= 0.75;
  }
  const fighterBulwarkActive = enemy.kind === 'hero_fighter' && enemy.heroState?.action === 'bulwark_taunt';
  if (fighterBulwarkActive) {
    const shieldA = enemy.heroState!.bulwarkAngle ?? angleBetween(enemy.x, enemy.y, ctx.player.x, ctx.player.y);
    const hitFromDir = knockForce > 0 ? knockAngle + Math.PI : angleBetween(enemy.x, enemy.y, ctx.player.x, ctx.player.y);
    if (angleDiff(shieldA, hitFromDir) < 1.35) {
      dmg *= 0.25;
      if (enemy.hitFlash <= 0) {
        ctx.particles.spawnText(enemy.x, enemy.y - 18, 'BULWARK!', '#9cd0ff', 0.5);
        ctx.sound.playShieldBlock(true);
        if (ctx.rng.chance(0.45)) {
          fireEnemyBolt(ctx, enemy.x, enemy.y, shieldA, 160, '#9cd0ff', '#ffffff', 3.6);
        }
      }
    } else {
      dmg *= 1.55;
      if (enemy.hitFlash <= 0) {
        ctx.particles.spawnText(enemy.x, enemy.y - 18, 'FLANK CRIT!', '#ffe880', 0.65);
      }
    }
  }
  if (
    enemy.shieldActive &&
    !fighterBulwarkActive &&
    sourceEye !== 'void' &&
    sourceEye !== 'bile' &&
    sourceEye !== 'tempest' &&
    sourceEye !== 'leech' &&
    sourceEye !== 'wraith' &&
    sourceEye !== 'prism_lance' &&
    sourceEye !== 'seraph' &&
    sourceEye !== 'midas'
  ) {
    if (enemy.kind === 'hero_fighter') {
      // Fighter's Kite Shield blocks frontal attacks (flanking/ricochet/acid/void/cone bypasses!)
      const toPlayer = angleBetween(enemy.x, enemy.y, ctx.player.x, ctx.player.y);
      const hitFromDir = knockAngle + Math.PI;
      if (angleDiff(toPlayer, hitFromDir) < 1.25) {
        dmg *= 0.35;
        if (enemy.hitFlash <= 0) {
          ctx.particles.spawnText(enemy.x, enemy.y - 16, 'BLOCKED!', '#9cd0ff', 0.45);
          // Lv. 3-4 Paladin Fighter reflects a radiant bolt back on shield block!
          const reflected = enemy.floorLevel >= 3 && ctx.rng.chance(0.42);
          ctx.sound.playShieldBlock(reflected);
          if (reflected) {
            fireEnemyBolt(ctx, enemy.x, enemy.y, toPlayer, 155, '#ffe880', '#ffffff', 3.5);
          }
        }
      }
    } else if (enemy.kind === 'shellback') {
      dmg *= 0.3;
      if (enemy.hitFlash <= 0) {
        ctx.particles.spawnText(enemy.x, enemy.y - 16, 'SHELL!', '#a6e8dc', 0.45);
        ctx.sound.playShieldBlock(false);
      }
    } else {
      dmg *= 0.3;
      // Mirror Zealot & Glacier Sentinel shields reflect a bolt back at player if struck while intact!
      if ((enemy.kind === 'knight' || enemy.kind === 'glacier_sentinel') && enemy.hitFlash <= 0 && ctx.rng.chance(0.45)) {
        const refAng = angleBetween(enemy.x, enemy.y, ctx.player.x, ctx.player.y);
        const isIce = enemy.kind === 'glacier_sentinel';
        fireEnemyBolt(ctx, enemy.x, enemy.y, refAng, isIce ? 156 : 148, isIce ? '#99f2ff' : '#5ce1ff', '#ffffff', 3.5);
        ctx.particles.spawnText(enemy.x, enemy.y - 16, isIce ? 'ICE DEFLECT!' : 'DEFLECT!', '#a8f2ff', 0.55);
        ctx.sound.playShieldBlock(true);
      }
    }
  }

  // v4.0 Phase 2: Floor Boss Tactical Stances (Guard Mitigation, Flank Crits & Vulnerability Windows!)
  let bossVulnerableCrit = false;
  if (enemy.isBoss && enemy.bossState) {
    const bs = enemy.bossState;
    if ((bs.vulnerableTimer ?? 0) > 0) {
      bossVulnerableCrit = true;
      dmg *= bs.vulnerableMult ?? 1.65;
      // Ignis-Kar Thermal Shock: hitting his Overheated Exhaust Vents with Frost/Stasis extends the punish window +1.4s!
      if (
        enemy.kind === 'boss_ignis' &&
        !bs.thermalShockUsed &&
        (sourceEye === 'rime' || sourceEye === 'chronos' || enemy.chillTimer > 0)
      ) {
        bs.thermalShockUsed = true;
        bs.vulnerableTimer = (bs.vulnerableTimer ?? 0) + 1.4;
        bs.maxVulnerableTimer = Math.max(bs.maxVulnerableTimer ?? 3.5, bs.vulnerableTimer);
        ctx.sound.playSynergyProc();
        ctx.particles.spawnShockwave(enemy.x, enemy.y, 52, '#80f5ff', 0.28);
        ctx.particles.spawnText(enemy.x, enemy.y - 36, 'THERMAL SHOCK +1.4S!', '#a8f7ff', 0.9);
      }
    } else if (bs.guardKind === 'all') {
      // Xylos Ironbark Shell alternate counterplay: sustained Fire/Scorch burns away his armored bark!
      if (
        enemy.kind === 'boss_xylos' &&
        (sourceEye === 'cinder' || sourceEye === 'mortar' || sourceEye === 'cinder_mine' || enemy.igniteTimer > 0)
      ) {
        bs.barkScorchAccum = (bs.barkScorchAccum ?? 0) + rawDamage;
        if (bs.barkScorchAccum >= 75) {
          bs.barkScorchAccum = 0;
          triggerBossVulnerability(ctx, enemy, 4.0, 1.65, 'BARK SCORCHED!', true);
          bossVulnerableCrit = true;
          dmg *= 1.65;
        }
      }
      if (!bossVulnerableCrit) {
        dmg *= bs.guardMitigation ?? 0.3;
        if (enemy.hitFlash <= 0) {
          ctx.particles.spawnBurst(enemy.x, enemy.y, 4, bs.guardColor ?? '#ffe066', 22, 65, 0.1, 0.24, 1.5);
          ctx.particles.spawnText(enemy.x, enemy.y - 24, 'GUARDED!', bs.guardColor ?? '#ffe066', 0.48);
          ctx.sound.playShieldBlock(false);
          // Velora Refraction Veil: reflects incoming bolts back as crisp frost shards while Mirrors live!
          if (enemy.kind === 'boss_velora' && ctx.rng.chance(0.32)) {
            const refAng = angleBetween(enemy.x, enemy.y, ctx.player.x, ctx.player.y);
            fireEnemyBolt(ctx, enemy.x, enemy.y, refAng, 162, '#80f5ff', '#ffffff', 3.6);
            ctx.particles.spawnText(enemy.x, enemy.y - 34, 'REFRACTED!', '#a8f2ff', 0.52);
          }
        }
      }
    } else if (bs.guardKind === 'frontal') {
      const toPlayer = angleBetween(enemy.x, enemy.y, ctx.player.x, ctx.player.y);
      const guardAng = bs.guardAngle ?? toPlayer;
      const halfAng = bs.guardHalfAngle ?? 1.05;
      const diff = angleDiff(guardAng, toPlayer);
      if (diff <= halfAng) {
        dmg *= bs.guardMitigation ?? 0.25;
        if (enemy.hitFlash <= 0) {
          ctx.particles.spawnBurst(
            enemy.x + Math.cos(guardAng) * enemy.radius,
            enemy.y + Math.sin(guardAng) * enemy.radius,
            5,
            bs.guardColor ?? '#ff596c',
            22,
            68,
            0.1,
            0.24,
            1.5,
          );
          ctx.particles.spawnText(enemy.x, enemy.y - 24, 'GUARDED!', bs.guardColor ?? '#ffe580', 0.5);
          ctx.sound.playShieldBlock(false);
          // High Commander Aldric's Mirrored Tower Aegis reflects occasional azure radiant counter-bolts!
          if (enemy.kind === 'boss_aldric' && ctx.rng.chance(0.32)) {
            fireEnemyBolt(ctx, enemy.x, enemy.y, toPlayer, 168, '#7ac4ff', '#ffffff', 3.7);
            ctx.particles.spawnText(enemy.x, enemy.y - 34, 'MIRRORED!', '#7ac4ff', 0.52);
          }
        }
      } else if ((bs.flankBonusMult ?? 1) > 1 && diff >= Math.PI - 1.15) {
        // v6.1 Flank Crits keep their flanking multiplier, but now respect Boss Adaptive Burst-Armor (only Stagger Vulnerability bypasses!)
        dmg *= bs.flankBonusMult!;
        if (enemy.hitFlash <= 0) {
          ctx.particles.spawnBurst(enemy.x, enemy.y, 6, '#ffe880', 25, 80, 0.12, 0.28, 2);
          ctx.particles.spawnText(enemy.x, enemy.y - 26, 'FLANK CRIT!', '#ffe880', 0.65);
          if (enemy.kind === 'boss_aldric') {
            bs.flankCritsTaken = (bs.flankCritsTaken ?? 0) + 1;
            if (bs.flankCritsTaken >= 3) {
              bs.flankCritsTaken = 0;
              triggerBossVulnerability(ctx, enemy, 4.2, 1.75, 'AEGIS SHATTERED!', true);
            }
          }
        }
      }
    }
  }

  // v6.1 Apply Bounty Hunter's Monocle & Critical Hits BEFORE Boss Adaptive Burst-Armor so spikes can't bypass Burst-Armor!
  if (ctx.player.stats.bountyHuntersMonocle && (enemy.isBoss || enemy.isHero)) {
    dmg *= 1.22;
  }
  const critChance = 0.05 + ctx.player.stats.luck * 0.05 + (ctx.player.stats.bountyHuntersMonocle ? 0.12 : 0);
  const isCrit = !isDot && (hitCoolingVent || ctx.rng.chance(critChance));
  if (isCrit && !hitCoolingVent) dmg *= 1.65;

  // Adaptive Boss & Hero Party Burst-Armor smoothing (v6.1: stricter on Tier III+ Bosses, includes Crit/Ink/Monocle/DoTs!)
  // Only breaking a Boss's stance (Stagger Vulnerability) bypasses Burst Armor, capped strictly at 22% maxHp!
  if ((enemy.isBoss || enemy.isHero) && !bossVulnerableCrit && rawDamage < 50000) {
    const isLateBoss = enemy.isBoss && enemy.floorLevel >= 3;
    const softCap = enemy.isBoss
      ? Math.max(80, Math.round(enemy.maxHp * (isLateBoss ? 0.042 : 0.055)))
      : Math.max(85, Math.round(enemy.maxHp * 0.22));
    const denom = enemy.isBoss
      ? Math.max(85, Math.round(enemy.maxHp * (isLateBoss ? 0.035 : 0.048)))
      : 135;
    if (enemy.recentDamageTaken > softCap) {
      const excess = enemy.recentDamageTaken - softCap;
      dmg *= 1 / (1 + excess / denom);
    }
    enemy.recentDamageTaken += dmg;
  }

  // v5.0 Tier IV+ Elite / Armored Heavy Anti-Oneshot Stone Skin (prevents 1-tapping elite anchors before they act!)
  if (
    !enemy.isBoss &&
    !enemy.isHero &&
    enemy.floorLevel >= 4 &&
    rawDamage < 5000 &&
    (enemy.champion !== 'none' || enemy.armored || enemy.isApexMiniboss)
  ) {
    const singleHitCap = Math.max(45, Math.round(enemy.maxHp * 0.55));
    if (dmg > singleHitCap) {
      dmg = singleHitCap;
    }
  }

  let finalDmg = Math.max(1, Math.round(dmg));

  // v6.1 Universal Boss Phase-Gate Invulnerability Stoppers (no build can melt past a Phase Gate!)
  let triggeredPhaseGate = false;
  if (enemy.isBoss && enemy.bossState && rawDamage < 50000) {
    const bs = enemy.bossState;
    const isEarlyBoss = enemy.kind === 'boss_ossuary' || enemy.kind === 'boss_matriarch';
    const gates = isEarlyBoss ? [0.55] : [0.68, 0.34];
    const done = bs.phaseGatesTriggered ?? 0;
    if (done < gates.length) {
      const gateHp = Math.max(1, Math.ceil(enemy.maxHp * gates[done]));
      if (enemy.hp > gateHp && enemy.hp - finalDmg <= gateHp) {
        finalDmg = Math.max(1, enemy.hp - gateHp);
        bs.phaseGatesTriggered = done + 1;
        bs.phaseShiftTimer = isEarlyBoss ? 1.25 : 1.45;
        bs.vulnerableTimer = 0;
        bs.staggered = false;
        bs.vulnDamageTaken = 0;
        enemy.brittleTimer = 0;
        enemy.chillTimer = 0;
        enemy.stasisTimer = 0;
        // Retain 40% burst-armor heat through phase-shift so players can't instantly dump an uncapped spike on frame 1!
        enemy.recentDamageTaken = Math.round(enemy.recentDamageTaken * 0.4);
        triggeredPhaseGate = true;
      }
    }

    // Vulnerability Punish Cap: cap single punish window to 22% maxHp (down from 28%) so counterplay rewards skill without deleting the boss!
    if (!triggeredPhaseGate && bossVulnerableCrit && (bs.vulnerableTimer ?? 0) > 0) {
      const maxVulnPool = Math.max(120, Math.round(enemy.maxHp * 0.22));
      const already = bs.vulnDamageTaken ?? 0;
      if (already + finalDmg >= maxVulnPool) {
        finalDmg = Math.max(1, maxVulnPool - already);
        bs.vulnDamageTaken = maxVulnPool;
        bs.vulnerableTimer = 0;
        bs.staggered = false;
        bs.invulnTimer = Math.max(bs.invulnTimer ?? 0, 0.6);
        ctx.sound.playShieldBlock(true);
        ctx.particles.spawnShockwave(enemy.x, enemy.y, 56, '#ffe066', 0.28);
        ctx.particles.spawnText(enemy.x, enemy.y - 32, 'GUARD RECOVERED!', '#ffe89c', 0.85);
      } else {
        bs.vulnDamageTaken = already + finalDmg;
      }
    }
  }

  enemy.hp -= finalDmg;
  enemy.hitFlash = 0.12;
  ctx.sound.playHit(finalDmg >= 20 || isCrit, isCrit);

  if (triggeredPhaseGate) {
    ctx.shake = Math.max(ctx.shake, 7.5);
    ctx.sound.playPhaseTransition();
    ctx.particles.spawnShockwave(enemy.x, enemy.y, 96, '#ffe880', 0.45);
    ctx.particles.spawnBurst(enemy.x, enemy.y, 26, '#fff2b8', 35, 150, 0.22, 0.55, 2.5);
    ctx.particles.spawnText(enemy.x, enemy.y - 34, 'PHASE SHIFT — INVULNERABLE!', '#fff4bd', 1.1);
    // Defensive pulse ring pushes player to reposition during the boss's phase shift!
    const ringCount = enemy.floorLevel >= 5 ? 10 : 8;
    for (let k = 0; k < ringCount; k++) {
      const ra = (k / ringCount) * Math.PI * 2;
      fireEnemyBolt(ctx, enemy.x, enemy.y, ra, 118, '#ffe066', '#ffffff', 4.0);
    }
  }

  // Depth I Crypt Scarab: first hit while uncurled triggers its brief 1-hit defensive shell curl!
  if (enemy.kind === 'crypt_scarab' && enemy.hp > 0 && enemy.shellHits <= 0 && enemy.shellTimer <= 0) {
    enemy.shellHits = 1;
    enemy.shellTimer = 1.35;
    ctx.sound.playShieldBlock(false);
    ctx.particles.spawnBurst(enemy.x, enemy.y, 6, '#e8dec8', 20, 58, 0.12, 0.24, 1.5);
  }

  // Chronarch Chrono Singularity: record all damage dealt during Time-Stop for +30% Time-Echo Burst!
  if (ctx.player.centralLens === 'chronostasis' && ctx.player.centralActiveTimer > 0 && enemy.hp > 0) {
    ctx.player.chronoEchoDamage.set(enemy.id, (ctx.player.chronoEchoDamage.get(enemy.id) ?? 0) + finalDmg);
  }

  // Knockback (bosses & heavy heroes resist excessive knockback; Lead Eyelid scales knockback by +60%!)
  const kbResist = enemy.isBoss ? 0.16 : enemy.isHero ? 0.55 : enemy.petrifiedTimer > 0 ? 0.85 : 1.0;
  const effKb = knockForce * ctx.player.stats.knockbackMult;
  enemy.vx += Math.cos(knockAngle) * effKb * kbResist;
  enemy.vy += Math.sin(knockAngle) * effKb * kbResist;

  // Chromatic Aberration (for beam/hitscan eyes) & Abyssal Pact-Eye (20% Hex chance on all Eye Stalk hits!)
  if (enemy.hp > 0 && sourceEye) {
    const beamElem = ctx.player.chromaticActiveBeamElem;
    if (beamElem) {
      if (beamElem === 'burn') {
        enemy.igniteTimer = Math.max(enemy.igniteTimer, 3.0);
        enemy.igniteDps = Math.max(enemy.igniteDps, 6 * getEffectiveDamageMult(ctx.player));
      } else if (beamElem === 'chill') {
        enemy.chillTimer = Math.max(enemy.chillTimer, 2.6);
      } else if (beamElem === 'bleed') {
        enemy.bleedTimer = Math.max(enemy.bleedTimer, 3.0);
        enemy.bleedDps = Math.max(enemy.bleedDps, 6 * getEffectiveDamageMult(ctx.player));
      } else {
        enemy.hexTimer = Math.max(enemy.hexTimer, 4.0);
        enemy.hexTier = Math.max(enemy.hexTier, 1);
      }
    }
    if (ctx.player.stats.demonIrisPact && !isDot && procCoeff > 0 && ctx.rng.chance(0.2 * procCoeff)) {
      enemy.hexTimer = Math.max(enemy.hexTimer, 4.5);
      enemy.hexTier = Math.max(enemy.hexTier, 1);
    }
  }

  // Arm Telekinetic Wall-Slam ONLY when shoved by Sovereign Gilt!
  if (sourceEye === 'sovereign' && knockForce >= 120) {
    enemy.wallSlamTimer = 0.65;
    enemy.wallSlamTier = Math.max(enemy.wallSlamTier, sourceTier);
  }

  // Boss & Hero Party damage charges Central Eye Motes normalized by Max HP so charge pace stays balanced across Tiers I–VIII!
  // Never self-charge while the Central Eye is actively firing (Astral Dynamo's minion-kill refund still triggers on kills).
  if (
    (enemy.isBoss || enemy.isHero) &&
    ctx.player.centralActiveTimer <= 0 &&
    ctx.player.centralCharge < ctx.player.centralMaxCharge
  ) {
    const moteGain = enemy.isBoss
      ? (finalDmg / Math.max(550, enemy.maxHp)) * 480
      : (finalDmg / Math.max(140, enemy.maxHp)) * 75;
    if (addCentralMotes(ctx.player, moteGain)) {
      ctx.particles.spawnText(ctx.player.x, ctx.player.y - 18, 'EYE CHARGED!', '#ffe580', 0.9);
      ctx.sound.playPickup(false);
    }
  }

  ctx.particles.spawnText(
    enemy.x + ctx.rng.range(-5, 5),
    enemy.y - enemy.radius - 4,
    isCrit ? `${finalDmg}!` : `${finalDmg}`,
    isCrit ? '#fff078' : color,
    0.55,
  );
  ctx.particles.spawnDirected(enemy.x, enemy.y, knockAngle, 0.9, 4, color, 35, 90, 0.12, 0.28, 2, true);

  // Soul Tether (vortex_chain): linked enemies share 45-55% of all damage taken across the spectral chain!
  if (!fromTether && (enemy.soulTetherTimer ?? 0) > 0 && enemy.soulTetherId) {
    const partner = ctx.room.enemies.find((o) => o.id === enemy.soulTetherId && o.hp > 0);
    if (partner) {
      const galvanic = hasSynergy(ctx.player, 'galvanic_leash');
      const share = (enemy.soulTetherShare ?? 0.45) * (galvanic ? 1.35 * getSynergyPower(ctx.player) : 1.0);
      const sharedDmg = Math.max(1, Math.round(finalDmg * share));
      ctx.beams.push({
        x1: enemy.x,
        y1: enemy.y,
        x2: partner.x,
        y2: partner.y,
        color: galvanic ? '#6be8ff' : '#5ef0c2',
        coreColor: '#ffffff',
        width: galvanic ? 3.5 : 2.2,
        life: 0.14,
        maxLife: 0.14,
        jagged: galvanic,
      });
      damageEnemy(ctx, partner, sharedDmg, galvanic ? '#6be8ff' : '#5ef0c2', 0, 15, 'vortex_chain', sourceTier, true);
    }
  }

  // Check for enemy kill
  if (enemy.hp <= 0) {
    onEnemyKilled(ctx, enemy, sourceEye);
  } else if (enemy.kind === 'prismatic_phantom' && enemy.petrifiedTimer <= 0) {
    // Depth VII Prismatic Phantom: blinks across the room after absorbing burst damage!
    enemy.blinkDamageAccum = (enemy.blinkDamageAccum ?? 0) + finalDmg;
    if (enemy.blinkDamageAccum >= Math.max(24, enemy.maxHp * 0.24)) {
      enemy.blinkDamageAccum = 0;
      const oldX = enemy.x;
      const oldY = enemy.y;
      const spots: [number, number][] = [
        [ROOM_OFFSET_X + 76, ROOM_OFFSET_Y + 54],
        [ROOM_OFFSET_X + ROOM_INNER_W - 76, ROOM_OFFSET_Y + 54],
        [ROOM_OFFSET_X + 76, ROOM_OFFSET_Y + ROOM_INNER_H - 54],
        [ROOM_OFFSET_X + ROOM_INNER_W - 76, ROOM_OFFSET_Y + ROOM_INNER_H - 54],
      ];
      const far = spots.filter(([sx, sy]) => dist(sx, sy, oldX, oldY) > 95 && dist(sx, sy, ctx.player.x, ctx.player.y) > 75);
      const [nx, ny] = ctx.rng.pick(far.length > 0 ? far : spots);
      ctx.particles.spawnShockwave(oldX, oldY, 24, '#d996ff', 0.22);
      ctx.particles.spawnBurst(oldX, oldY, 10, '#9ce8ff', 25, 85, 0.14, 0.34, 2);
      enemy.x = nx;
      enemy.y = ny;
      ctx.particles.spawnShockwave(nx, ny, 24, '#9ce8ff', 0.22);
      ctx.particles.spawnText(nx, ny - 16, 'PRISM BLINK!', '#d996ff', 0.65);
    }
  }
}

export function onEnemyKilled(ctx: CombatContext, enemy: Enemy, sourceEye?: EyeId): void {
  ctx.kills += 1;
  progression.recordEvent({ type: 'enemy_kill', kind: enemy.kind, floor: ctx.floor.level });
  ctx.sound.playKill(enemy.isBoss || Boolean(enemy.isHero));
  ctx.hitStop = Math.max(ctx.hitStop, enemy.isBoss ? 0.08 : 0.022);
  ctx.shake = Math.max(ctx.shake, enemy.isBoss ? 10 : 2.5);

  const splatterColor =
    enemy.kind === 'slime' ||
    enemy.kind === 'boss_matriarch' ||
    enemy.kind === 'bloated_toad' ||
    enemy.kind === 'spore_mite' ||
    enemy.kind === 'mycelial_behemoth'
      ? '#4ce668'
      : enemy.kind === 'mire_lurker' || enemy.kind === 'shellback' || enemy.kind === 'leech_tadpole'
        ? '#3ba878'
        : enemy.kind === 'automaton' || enemy.kind === 'chest_mimic' || enemy.kind === 'gravity_monolith'
          ? '#dba06b'
          : enemy.kind === 'alchemist' ||
              enemy.kind === 'homunculus' ||
              enemy.kind === 'tesla_coil_golem' ||
              enemy.kind === 'oculus_drone' ||
              enemy.kind === 'rime_specter' ||
              enemy.kind === 'glacier_sentinel' ||
              enemy.kind === 'frost_weaver' ||
              enemy.kind === 'frost_mote' ||
              enemy.kind === 'glacier_mammoth' ||
              enemy.kind === 'ice_mirror' ||
              enemy.kind === 'boss_velora'
            ? '#8ce8ff'
            : enemy.kind === 'cinder_gargoyle' ||
                enemy.kind === 'slag_juggernaut' ||
                enemy.kind === 'censer_priest' ||
                enemy.kind === 'ember_imp' ||
                enemy.kind === 'forge_behemoth' ||
                enemy.kind === 'boss_ignis' ||
                enemy.kind === 'blood_cherub' ||
                enemy.kind === 'abyssal_beholder_hulk'
              ? '#ff5247'
              : enemy.kind === 'void_moth'
                ? '#d996ff'
                : enemy.kind === 'crawler' ||
                    enemy.kind === 'crypt_scarab' ||
                    enemy.kind === 'ossuary_hulk' ||
                    enemy.kind === 'boss_ossuary'
                  ? '#cfc6b4'
                  : '#321c3d';

  ctx.particles.spawnBurst(
    enemy.x,
    enemy.y,
    enemy.isBoss ? 44 : 14,
    splatterColor,
    40,
    150,
    0.25,
    0.65,
    enemy.isBoss ? 3 : 2,
  );
  ctx.particles.addDecal(
    ctx.room.decals,
    enemy.x,
    enemy.y,
    enemy.kind === 'crawler' ? 'bone' : 'ink',
    splatterColor,
    enemy.isBoss ? 18 : 9,
  );

  // v4.0 Phase 5 & Phase 6: Guild Oath Banner shattered -> drops aura, Nullifies Heroes & unlocks Guildhall Grand Hall!
  if (enemy.kind === 'guild_banner') {
    ctx.sound.playShieldBlock(true);
    ctx.sound.playSynergyProc();
    ctx.shake = Math.max(ctx.shake, 5.5);
    ctx.particles.spawnShockwave(enemy.x, enemy.y, 82, '#ffe066', 0.36);
    ctx.particles.spawnText(enemy.x, enemy.y - 24, 'OATH BANNER SHATTERED!', '#ffe066', 1.15);
    for (const h of ctx.room.enemies) {
      if (h.isHero && h.hp > 0) {
        h.nullifiedTimer = Math.max(h.nullifiedTimer, 3.2);
        if (h.heroState) h.heroState.oathBuffActive = false;
        ctx.particles.spawnShockwave(h.x, h.y, 26, '#ffe066', 0.24);
      }
    }
    if (ctx.floor.secretFloorId === 'guildhall' && ctx.room.isBannerRoom) {
      ctx.room.isBannerRoom = false;
      ctx.floor.guildBannersRemaining = Math.max(0, (ctx.floor.guildBannersRemaining ?? 1) - 1);
      if (ctx.floor.guildBannersRemaining === 0) {
        unlockGuildhallBossDoor(ctx.floor);
        showBanner(
          ctx,
          'GRAND HALL UNSEALED!',
          'BOTH WAR-BANNERS FALLEN · HIGH COMMANDER ALDRIC AWAITS NORTH!',
          '#ffe066',
          3.4,
        );
      } else {
        showBanner(
          ctx,
          'WAR-BANNER DESTROYED!',
          `${ctx.floor.guildBannersRemaining} WAR-BANNER REMAINING TO UNSEAL GRAND HALL`,
          '#7ac4ff',
          2.6,
        );
      }
    }
  }

  // v6.0 Phase 4: Black Loch Sunken Rune Sluice shattered -> unseals Central Spire Island after 2 Sluices fall!
  if (enemy.kind === 'loch_sluice_pylon') {
    ctx.sound.playShieldBlock(true);
    ctx.sound.playSynergyProc();
    ctx.shake = Math.max(ctx.shake, 6.5);
    ctx.particles.spawnShockwave(enemy.x, enemy.y, 92, '#4af5d8', 0.4);
    ctx.particles.spawnText(enemy.x, enemy.y - 24, 'RUNE SLUICE SHATTERED!', '#4af5d8', 1.2);
    if (ctx.floor.secretFloorId === 'black_loch' && ctx.room.isSluiceRoom) {
      ctx.room.isSluiceRoom = false;
      ctx.floor.lochSluicesRemaining = Math.max(0, (ctx.floor.lochSluicesRemaining ?? 1) - 1);
      if (ctx.floor.lochSluicesRemaining === 0) {
        unlockLochBossIsland(ctx.floor);
        showBanner(
          ctx,
          'SPIRE ISLAND UNSEALED!',
          "THE BLACK LOCH PARTED · S'GOTHRA THE ABOLETH AWAITS AT THE CENTER!",
          '#4af5d8',
          3.8,
        );
      } else {
        showBanner(
          ctx,
          'SUNKEN RUNE SLUICE BROKEN!',
          `${ctx.floor.lochSluicesRemaining} MORE SLUICE NEEDED TO UNSEAL CENTRAL SPIRE ISLAND`,
          '#78ffe0',
          2.8,
        );
      }
    }
  }

  // v4.0 Phase 6 Secret Boss Relic: Bounty Hunter's Monocle awards +3 Gold Teeth on every Hero or Boss kill!
  if (ctx.player.stats.bountyHuntersMonocle && (enemy.isHero || enemy.isBoss)) {
    for (let t = 0; t < 3; t++) {
      ctx.room.pickups.push(
        makePickup('tooth', enemy.x, enemy.y, ctx.rng.range(-36, 36), ctx.rng.range(-28, 28), undefined, undefined, ctx.rng),
      );
    }
    ctx.particles.spawnText(enemy.x, enemy.y - 26, 'BOUNTY +3T!', '#ffe066', 0.95);
  }

  // If the last living Hero in a Hero Party chamber falls, immediately collapse any remaining Oath Banner!
  if (enemy.isHero) {
    const anyHeroAlive = ctx.room.enemies.some((o) => o.isHero && o.hp > 0);
    if (!anyHeroAlive) {
      for (const o of ctx.room.enemies) {
        if (o.kind === 'guild_banner' && o.hp > 0) {
          o.hp = 0;
          ctx.particles.spawnShockwave(o.x, o.y, 44, '#ffe066', 0.28);
        }
      }
    }
  }

  if (
    (enemy.petrifiedTimer > 0 || (enemy.brittleTimer ?? 0) > 0) &&
    (hasSynergy(ctx.player, 'sculptors_shatter') || sourceEye === 'ossuary')
  ) {
    triggerPetrifyShatter(ctx, enemy);
  }

  // Cindermaw Slag Furnace passive: Ignited / Cinder / Mortar / Bomb kills erupt in a fiery cinder-pop & recharge +18% Central Eye!
  if (
    ctx.player.blastSiphon &&
    (enemy.igniteTimer > 0 || sourceEye === 'cinder' || sourceEye === 'mortar')
  ) {
    ctx.particles.spawnShockwave(enemy.x, enemy.y, 44, '#ff7726', 0.26);
    ctx.particles.spawnBurst(enemy.x, enemy.y, 12, '#ffaa38', 30, 105, 0.16, 0.38, 2);
    ctx.particles.spawnText(enemy.x, enemy.y - 16, 'SLAG POP!', '#ff9c38', 0.72);
    if (addCentralMotes(ctx.player, 18)) {
      ctx.particles.spawnText(ctx.player.x, ctx.player.y - 20, 'NOVA CHARGED!', '#ff8533', 0.9);
      ctx.sound.playPickup(false);
    }
    const popDmg = 16 * getEffectiveDamageMult(ctx.player);
    for (const other of ctx.room.enemies) {
      if (other.hp > 0 && other.id !== enemy.id && dist(enemy.x, enemy.y, other.x, other.y) <= 46 + other.radius) {
        other.igniteTimer = Math.max(other.igniteTimer, 2.8);
        other.igniteDps = Math.max(other.igniteDps, 7 * getEffectiveDamageMult(ctx.player));
        damageEnemy(ctx, other, popDmg, '#ff7726', angleBetween(enemy.x, enemy.y, other.x, other.y), 65);
      }
    }
  }

  // Fungal Overgrowth (bloom_rift): enemies slain atop friendly living mycelium count toward 4-kill heal (+1/2 Heart)!
  const onBloomPool = ctx.pools.some(
    (pool) => pool.kind === 'mycelium_bloom' && pool.fromPlayer && dist(pool.x, pool.y, enemy.x, enemy.y) <= pool.radius + enemy.radius,
  );
  if (onBloomPool) {
    ctx.player.bloomKillProgress = (ctx.player.bloomKillProgress ?? 0) + 1;
    if (ctx.player.bloomKillProgress >= 4) {
      ctx.player.bloomKillProgress = 0;
      if (ctx.player.redHp < ctx.player.maxRedHp) {
        ctx.player.redHp = Math.min(ctx.player.maxRedHp, ctx.player.redHp + 1);
        ctx.particles.spawnText(ctx.player.x, ctx.player.y - 22, 'BLOOM +1/2 HP!', '#a3ff57', 0.95);
      } else {
        ctx.player.astralHp = Math.min(12, ctx.player.astralHp + 1);
        ctx.particles.spawnText(ctx.player.x, ctx.player.y - 22, 'BLOOM SHIELD!', '#72f2b3', 0.95);
      }
      ctx.sound.playPickup(false);
    }
  }

  // Leech Cornea sustain progress: every 10 drained kills restores +1/2 Blood Heart (or +1 Astral spark)!
  // Synergy: Bloodbriar Feast & Crimson Covenant let Bleeding / Blood Tax kills also fuel Soul Drain healing!
  const countsForSoulDrain =
    sourceEye === 'leech' ||
    (enemy.bleedTimer > 0 && hasSynergy(ctx.player, 'sanguine_thorns')) ||
    (sourceEye === 'blood_tax' && hasSynergy(ctx.player, 'crimson_covenant'));
  if (countsForSoulDrain) {
    ctx.player.leechProgress += 1;
    if (ctx.player.leechProgress >= 10) {
      ctx.player.leechProgress = 0;
      if (ctx.player.redHp < ctx.player.maxRedHp) {
        ctx.player.redHp = Math.min(ctx.player.maxRedHp, ctx.player.redHp + 1);
        ctx.particles.spawnText(ctx.player.x, ctx.player.y - 22, 'SOUL DRAIN +HP!', '#ff637d', 0.95);
      } else {
        ctx.player.astralHp = Math.min(12, ctx.player.astralHp + 1);
        ctx.particles.spawnText(ctx.player.x, ctx.player.y - 22, 'SOUL SHIELD!', '#7ae8ff', 0.95);
      }
      ctx.sound.playPickup(false);
    }
    // Synergy: Boiling Blood explodes leech-slain enemies in crimson embers!
    if (sourceEye === 'leech' && hasSynergy(ctx.player, 'boiling_blood')) {
      ctx.sound.playSynergyProc();
      ctx.particles.spawnShockwave(enemy.x, enemy.y, 40, '#ff4d63', 0.25);
      for (const other of ctx.room.enemies) {
        if (other.hp > 0 && other.id !== enemy.id && dist(enemy.x, enemy.y, other.x, other.y) <= 46) {
          damageEnemy(
            ctx,
            other,
            18 * getSynergyPower(ctx.player) * getEffectiveDamageMult(ctx.player),
            '#ff6373',
            angleBetween(enemy.x, enemy.y, other.x, other.y),
            70,
            'cinder',
          );
          other.igniteTimer = Math.max(other.igniteTimer, 2.5);
          other.igniteDps = Math.max(other.igniteDps, 7);
        }
      }
    }
  }

  // Bramble Pupil Tier III & Venomous Briar death bursts on Bleeding foes!
  if (enemy.bleedTimer > 0) {
    const hasTier3Thorn = ctx.player.slots.some((s) => s?.id === 'thorn' && s.tier >= 3);
    if (hasTier3Thorn) {
      ctx.particles.spawnBurst(enemy.x, enemy.y, 8, '#ff6b84', 35, 95, 0.14, 0.3, 2);
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + 0.4;
        const barb = spawnPlayerProjectile(
          ctx,
          enemy.x,
          enemy.y,
          a,
          255,
          9 * getEffectiveDamageMult(ctx.player),
          '#63c752',
          '#ff8a9e',
          0.55,
          'thorn',
          2,
          0,
          false,
          35,
        );
        barb.hitEnemyIds.add(enemy.id);
        barb.radius = 3.0;
      }
    }
    if (hasSynergy(ctx.player, 'venom_barbs')) {
      ctx.pools.push({
        x: enemy.x,
        y: enemy.y,
        radius: 22,
        kind: 'acid',
        life: 3.8,
        maxLife: 3.8,
        damagePerSec: 12 * getSynergyPower(ctx.player) * getEffectiveDamageMult(ctx.player),
        fromPlayer: true,
        tickTimer: 0,
      });
    }
    if (hasSynergy(ctx.player, 'bone_bramble')) {
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + 0.35;
        const sh = spawnPlayerProjectile(
          ctx,
          enemy.x,
          enemy.y,
          a,
          255,
          12 * getSynergyPower(ctx.player) * getEffectiveDamageMult(ctx.player),
          '#e6dec3',
          '#ffffff',
          0.55,
          'ossuary',
          2,
          0,
          true,
          40,
        );
        sh.hitEnemyIds.add(enemy.id);
      }
    }
  }

  // v6.0 Synergy: Cordyceps Bloom (spore + parasite) hatches armed Mycelial Spore puffballs on parasite kills!
  if ((enemy.parasiteTimer ?? 0) > 0 && hasSynergy(ctx.player, 'cordyceps_bloom')) {
    const puff = spawnPlayerProjectile(
      ctx,
      enemy.x,
      enemy.y,
      ctx.rng.range(0, Math.PI * 2),
      45,
      18 * getSynergyPower(ctx.player) * getEffectiveDamageMult(ctx.player),
      '#b8ff5c',
      '#ff8ae0',
      2.6,
      'spore',
      2,
      1,
      false,
      40,
    );
    puff.radius = 6;
    puff.sporeMine = { armed: true, armTimer: 0, blastRadius: 48, tier: 2 };
  }

  // v6.0 Sanguine Tithe (blood_tax) kill bonus: chance to grant temporary Bone Armor + Hemomancer's Curse burst!
  if (sourceEye === 'blood_tax') {
    const bloodTaxTier = ctx.player.slots.find((s) => s?.id === 'blood_tax')?.tier ?? 1;
    const armorChance = bloodTaxTier >= 3 ? 0.28 : 0.16;
    if (ctx.player.boneArmor < 6 && ctx.rng.chance(armorChance)) {
      ctx.player.boneArmor = Math.min(6, ctx.player.boneArmor + 1);
      ctx.particles.spawnText(ctx.player.x, ctx.player.y - 20, 'CRIMSON CLOT +1 BONE!', '#ff6e8a', 0.85);
    }
    if (enemy.hexTimer > 0 && hasSynergy(ctx.player, 'hemomancers_curse')) {
      ctx.particles.spawnShockwave(enemy.x, enemy.y, 44, '#ff5c93', 0.25);
      for (const other of ctx.room.enemies) {
        if (other.hp > 0 && other.id !== enemy.id && dist(enemy.x, enemy.y, other.x, other.y) <= 46) {
          damageEnemy(ctx, other, 16 * getSynergyPower(ctx.player) * getEffectiveDamageMult(ctx.player), '#ff5c93', angleBetween(enemy.x, enemy.y, other.x, other.y), 45, 'hex');
        }
      }
    }
  }

  // Malice Stigma Tier II/III Hex death detonation + Phantom Execution spirit spark!
  if (enemy.hexTimer > 0) {
    if (enemy.hexTier >= 2) {
      ctx.particles.spawnShockwave(enemy.x, enemy.y, 46, '#e03a77', 0.25);
      ctx.particles.spawnBurst(enemy.x, enemy.y, 12, '#ff85b3', 30, 100, 0.16, 0.36, 2);
      for (const other of ctx.room.enemies) {
        if (other.hp > 0 && other.id !== enemy.id && dist(enemy.x, enemy.y, other.x, other.y) <= 48) {
          if (enemy.hexTier >= 3) {
            other.hexTimer = Math.max(other.hexTimer, 5.0);
            other.hexTier = Math.max(other.hexTier, 3);
            other.chillTimer = Math.max(other.chillTimer, 1.5);
          }
          damageEnemy(
            ctx,
            other,
            22 * getEffectiveDamageMult(ctx.player),
            '#ff6ba6',
            angleBetween(enemy.x, enemy.y, other.x, other.y),
            65,
            'hex',
            1,
          );
        }
      }
    }
    if (sourceEye === 'wraith' && hasSynergy(ctx.player, 'soul_reaper')) {
      ctx.sound.playSynergyProc();
      const spirit = spawnPlayerProjectile(
        ctx,
        enemy.x,
        enemy.y,
        ctx.rng.range(0, Math.PI * 2),
        210,
        16 * getSynergyPower(ctx.player) * getEffectiveDamageMult(ctx.player),
        '#f26ba8',
        '#ffffff',
        1.6,
        'wraith',
        2,
        0,
        false,
        40,
      );
      spirit.homing = true;
      spirit.ignoreObstacles = true;
      spirit.ignoreShield = true;
      spirit.hitEnemyIds.add(enemy.id);
    }
  }

  // Synergy: Frozen Epoch (Chronos + Rime) shatters Chilled enemies in Stasis into 4 frost shards!
  if (enemy.stasisTimer > 0 && enemy.chillTimer > 0 && hasSynergy(ctx.player, 'stasis_shatter')) {
    ctx.sound.playSynergyProc();
    ctx.particles.spawnShockwave(enemy.x, enemy.y, 38, '#80f5ff', 0.24);
    ctx.particles.spawnText(enemy.x, enemy.y - 16, 'FROZEN EPOCH!', '#99f7ff', 0.75);
    for (let k = 0; k < 4; k++) {
      const sa = (k / 4) * Math.PI * 2 + 0.35;
      const sh = spawnPlayerProjectile(
        ctx,
        enemy.x,
        enemy.y,
        sa,
        245,
        13 * getSynergyPower(ctx.player) * getEffectiveDamageMult(ctx.player),
        '#80f5ff',
        '#ffffff',
        0.7,
        'rime',
        2,
        1,
        true,
        40,
      );
      sh.hitEnemyIds.add(enemy.id);
      sh.radius = 3.2;
    }
  }

  // Gilded Iris death burst: slain Gilded foes spray gleaming coin shrapnel & roll for bonus Gold Teeth!
  if ((enemy.gildedTimer ?? 0) > 0) {
    const hasT3Midas = ctx.player.slots.some((s) => s?.id === 'midas' && s.tier >= 3);
    const hasT2Midas = hasT3Midas || ctx.player.slots.some((s) => s?.id === 'midas' && s.tier >= 2);
    const hasGildedSwarm = hasSynergy(ctx.player, 'gilded_swarm');
    const coinCount = hasT3Midas ? 6 : 4;
    ctx.particles.spawnShockwave(enemy.x, enemy.y, 40, '#ffd54f', 0.25);
    ctx.particles.spawnBurst(enemy.x, enemy.y, 12, '#ffe880', 30, 105, 0.16, 0.38, 2);
    for (let k = 0; k < coinCount; k++) {
      const ca = (k / coinCount) * Math.PI * 2 + 0.25;
      const coin = spawnPlayerProjectile(
        ctx,
        enemy.x,
        enemy.y,
        ca,
        265,
        10 * getEffectiveDamageMult(ctx.player),
        '#ffd54f',
        '#ffffff',
        0.55,
        'midas',
        1,
        1,
        hasT3Midas,
        35,
      );
      coin.isMidasCoin = true;
      coin.hitEnemyIds.add(enemy.id);
    }
    const toothChance = (hasT2Midas ? 0.24 : 0.14) + (hasGildedSwarm ? 0.1 : 0);
    if (!enemy.isBoss && ctx.rng.chance(toothChance)) {
      ctx.room.pickups.push(
        makePickup('tooth', enemy.x, enemy.y, ctx.rng.range(-26, 26), -18, undefined, undefined, ctx.rng),
      );
      ctx.particles.spawnText(enemy.x, enemy.y - 16, 'GILDED +TOOTH!', '#ffd54f', 0.8);
    }
  }

  // Brood Larva host burst: infested kills hatch 2-3 homing larvae (+ bonus Gazers with Endless Brood!)
  if ((enemy.parasiteTimer ?? 0) > 0) {
    const pTier = enemy.parasiteTier ?? 1;
    const larvaCount = pTier >= 2 ? 3 : 2;
    ctx.particles.spawnShockwave(enemy.x, enemy.y, 34, '#e66ba8', 0.24);
    for (let k = 0; k < larvaCount; k++) {
      const la = (k / larvaCount) * Math.PI * 2 + ctx.rng.range(-0.2, 0.2);
      const larv = spawnPlayerProjectile(
        ctx,
        enemy.x,
        enemy.y,
        la,
        220,
        10 * getEffectiveDamageMult(ctx.player),
        '#e66ba8',
        '#ffe073',
        1.5,
        'parasite',
        pTier,
        1,
        false,
        25,
      );
      larv.homing = true;
      larv.isParasiteLarva = true;
      larv.radius = 4.0;
      larv.hitEnemyIds.add(enemy.id);
    }
    if (hasSynergy(ctx.player, 'endless_brood')) {
      ctx.sound.playSynergyProc();
      for (let g = 0; g < 2; g++) {
        const ga = ctx.rng.range(0, Math.PI * 2);
        const gz = spawnPlayerProjectile(
          ctx,
          enemy.x,
          enemy.y,
          ga,
          175,
          12 * getSynergyPower(ctx.player) * getEffectiveDamageMult(ctx.player),
          '#d4ff66',
          '#ffffff',
          1.9,
          'hive',
          1,
          1,
          false,
          30,
        );
        gz.homing = true;
        gz.isGazerSummon = true;
        gz.hitEnemyIds.add(enemy.id);
      }
    }
  }

  // Synergy: Brood Tyranny (Charmed foes burst into homing mini-Gazers on death!)
  if (enemy.charmedTimer > 0) {
    ctx.particles.spawnShockwave(enemy.x, enemy.y, 38, '#ff70cc', 0.26);
    if (hasSynergy(ctx.player, 'brood_tyranny')) {
      ctx.sound.playSynergyProc();
      for (let g = 0; g < 3; g++) {
        const ga = (g / 3) * Math.PI * 2 + 0.3;
        const gz = spawnPlayerProjectile(
          ctx,
          enemy.x,
          enemy.y,
          ga,
          165,
          14 * getEffectiveDamageMult(ctx.player),
          '#ff85d4',
          '#ffffff',
          2.0,
          'hive',
          1,
          1,
          false,
          35,
        );
        gz.homing = true;
        gz.isGazerSummon = true;
      }
    }
  }

  // Elite Champion Death Effects & Rewards!
  if (enemy.champion === 'crimson') {
    for (let k = 0; k < 6; k++) {
      fireEnemyBolt(ctx, enemy.x, enemy.y, (k / 6) * Math.PI * 2, 112, '#ff3b4f', '#fff0f2', 4);
    }
    ctx.particles.spawnShockwave(enemy.x, enemy.y, 34, '#ff3b4f', 0.24);
  } else if (enemy.champion === 'gilded') {
    for (let t = 0; t < 3; t++) {
      ctx.room.pickups.push(
        makePickup('tooth', enemy.x, enemy.y, ctx.rng.range(-28, 28), ctx.rng.range(-24, 24), undefined, undefined, ctx.rng),
      );
    }
    if (ctx.rng.chance(0.25)) {
      const bonus = ctx.rng.pick<'key' | 'bomb'>(['key', 'bomb']);
      ctx.room.pickups.push(makePickup(bonus, enemy.x + 8, enemy.y, 20, -14, undefined, undefined, ctx.rng));
    }
    ctx.particles.spawnText(enemy.x, enemy.y - 18, 'GILDED SPOILS!', '#ffe066', 0.9);
  }

  // Inkwell Gland relic: slain enemy drops blinding ink pool!
  if (ctx.player.stats.inkwellGland) {
    ctx.pools.push({
      x: enemy.x,
      y: enemy.y,
      radius: 26,
      kind: 'ink',
      life: 4.5,
      maxLife: 4.5,
      damagePerSec: 8,
      fromPlayer: true,
      tickTimer: 0,
    });
  }

  // Lachrymal Flood Relic (crying_ducts): slain enemies splash 4 weeping tear bolts outward in a cross!
  if (ctx.player.stats.cryingDucts) {
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      const tear = spawnPlayerProjectile(
        ctx,
        enemy.x,
        enemy.y,
        a,
        220,
        9 * getEffectiveDamageMult(ctx.player),
        '#78b8ff',
        '#ffffff',
        0.7,
        'rime',
        1,
        0,
        false,
        35,
      );
      tear.hitEnemyIds.add(enemy.id);
      tear.radius = 3.4;
    }
  }

  // Sanguine Chalice Relic: every 15th kill heals 1/2 Blood Heart (or grants 1/2 Astral Heart if full)!
  if (ctx.player.stats.sanguineChalice) {
    ctx.player.sanguineKillCounter = (ctx.player.sanguineKillCounter ?? 0) + 1;
    if (ctx.player.sanguineKillCounter >= 15) {
      ctx.player.sanguineKillCounter = 0;
      if (ctx.player.redHp < ctx.player.maxRedHp) {
        ctx.player.redHp = Math.min(ctx.player.maxRedHp, ctx.player.redHp + 1);
        ctx.particles.spawnText(ctx.player.x, ctx.player.y - 22, 'CHALICE +1/2 HP!', '#ff4d63', 0.95);
      } else {
        ctx.player.astralHp = Math.min(12, ctx.player.astralHp + 1);
        ctx.particles.spawnText(ctx.player.x, ctx.player.y - 22, 'CHALICE +ASTRAL!', '#7ae8ff', 0.95);
      }
      ctx.sound.playPickup(false);
    }
  }

  // Astral Dynamo Relic (astral_battery): Central Eye active kills refund 25% charge!
  if (ctx.player.stats.astralBattery && ctx.player.centralActiveTimer > 0) {
    if (addCentralMotes(ctx.player, 25)) {
      ctx.particles.spawnText(ctx.player.x, ctx.player.y - 24, 'DYNAMO +CHARGE!', '#ffe382', 0.85);
      ctx.sound.playPickup(false);
    }
  }

  // Miser's Crown Relic (golden_tooth_crown): +11% bonus Gold Tooth drop chance on kills!
  if (ctx.player.stats.goldenToothCrown && !enemy.isBoss && !enemy.isOozeling && ctx.rng.chance(0.11)) {
    ctx.room.pickups.push(
      makePickup('tooth', enemy.x, enemy.y, ctx.rng.range(-26, 26), -18, undefined, undefined, ctx.rng),
    );
  }

  // Grave Lantern Wisp bursts in a crisp 4-way diagonal amber ember cross upon shattering!
  if (enemy.kind === 'grave_wisp') {
    ctx.particles.spawnShockwave(enemy.x, enemy.y, 32, '#ffbe47', 0.24);
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
      fireEnemyBolt(ctx, enemy.x, enemy.y, a, 108, '#ffbe47', '#fff8cc', 3.5);
    }
  }

  // Slime splits puddle on death (skip Matriarch Oozelings so popping them is clean & rewarding!)
  if (enemy.kind === 'slime' && !enemy.isOozeling) {
    ctx.pools.push({
      x: enemy.x,
      y: enemy.y,
      radius: 20,
      kind: 'slime',
      life: 4.0,
      maxLife: 4.0,
      damagePerSec: 1,
      fromPlayer: false,
      tickTimer: 0,
    });
  }

  // Depth III Brass Automaton drops a guaranteed bonus Tooth on destruction!
  if (enemy.kind === 'automaton') {
    ctx.room.pickups.push(
      makePickup('tooth', enemy.x, enemy.y, ctx.rng.range(-24, 24), -16, undefined, undefined, ctx.rng),
    );
    ctx.particles.spawnBurst(enemy.x, enemy.y, 10, '#ffe082', 30, 95, 0.16, 0.38, 2);
    ctx.particles.spawnText(enemy.x, enemy.y - 16, '+TOOTH!', '#ffe082', 0.75);
  }

  // Depth IV Slag Juggernaut shatters in a violent 8-way radial molten ember nova!
  if (enemy.kind === 'slag_juggernaut') {
    ctx.sound.playBombExplode();
    ctx.shake = Math.max(ctx.shake, 4.5);
    ctx.particles.spawnShockwave(enemy.x, enemy.y, 54, '#ff6a1f', 0.3);
    ctx.particles.spawnBurst(enemy.x, enemy.y, 20, '#ff7b29', 35, 130, 0.2, 0.48, 3);
    ctx.particles.addDecal(ctx.room.decals, enemy.x, enemy.y, 'crater', '#24100d', 13);
    ctx.particles.spawnText(enemy.x, enemy.y - 18, 'SLAG SHATTER!', '#ffb84d', 0.85);
    for (let k = 0; k < 8; k++) {
      fireEnemyBolt(ctx, enemy.x, enemy.y, (k / 8) * Math.PI * 2 + 0.2, 116, '#ff6a1f', '#fff29e', 4.4);
    }
  }

  // Depth IV Molten Slag Chasm Rim Splash: enemies slain beside lava pits erupt in fiery splash damaging nearby foes!
  if (ctx.floor.level === 4 && !enemy.isBoss) {
    const ec = clamp(Math.floor((enemy.x - ROOM_OFFSET_X) / TILE_SIZE), 0, ROOM_COLS - 1);
    const er = clamp(Math.floor((enemy.y - ROOM_OFFSET_Y) / TILE_SIZE), 0, ROOM_ROWS - 1);
    let nearLava = false;
    for (let dr = -1; dr <= 1 && !nearLava; dr++) {
      for (let dc = -1; dc <= 1 && !nearLava; dc++) {
        const nr = er + dr;
        const nc = ec + dc;
        if (nr >= 0 && nr < ROOM_ROWS && nc >= 0 && nc < ROOM_COLS && ctx.room.tiles[nr][nc] === 'pit') {
          nearLava = true;
        }
      }
    }
    if (nearLava) {
      ctx.particles.spawnShockwave(enemy.x, enemy.y, 46, '#ff8533', 0.26);
      ctx.particles.spawnBurst(enemy.x, enemy.y, 14, '#ffe066', 30, 105, 0.16, 0.4, 2);
      ctx.particles.spawnText(enemy.x, enemy.y - 16, 'MAGMA SPLASH!', '#ffaa44', 0.75);
      for (const other of ctx.room.enemies) {
        if (other.hp > 0 && other.id !== enemy.id && dist(enemy.x, enemy.y, other.x, other.y) <= 50 + other.radius) {
          damageEnemy(
            ctx,
            other,
            22 * getEffectiveDamageMult(ctx.player),
            '#ff7b29',
            angleBetween(enemy.x, enemy.y, other.x, other.y),
            85,
            'cinder',
          );
          other.igniteTimer = Math.max(other.igniteTimer, 3.0);
          other.igniteDps = Math.max(other.igniteDps, 7);
        }
      }
    }
  }

  // Depth II Bloat-Slime Matriarch Oozeling Pop: popping ALL Oozelings before re-merge ruptures her Gelatinous Carapace!
  if (enemy.isOozeling) {
    const matriarch = ctx.room.enemies.find((o) => o.kind === 'boss_matriarch' && o.hp > 0);
    if (matriarch && matriarch.bossState) {
      matriarch.bossState.oozelingPopped = (matriarch.bossState.oozelingPopped ?? 0) + 1;
      const remOozelings = ctx.room.enemies.some((o) => o.id !== enemy.id && o.isOozeling && o.hp > 0);
      if (!remOozelings) {
        if ((matriarch.bossState.oozelingMerged ?? 0) === 0) {
          triggerBossVulnerability(ctx, matriarch, 3.8, 1.65, 'CORE RUPTURED!', true);
        } else {
          matriarch.bossState.guardKind = 'none';
          matriarch.bossState.guardLabel = undefined;
        }
      }
    }
  }

  // Depth III Vivisector Malakor Clockwork Oculus Drone Destroyed: shorts out his Aether Ward!
  if (enemy.kind === 'oculus_drone') {
    ctx.particles.spawnShockwave(enemy.x, enemy.y, 44, '#5ce1ff', 0.28);
    ctx.particles.spawnBurst(enemy.x, enemy.y, 16, '#8cf2ff', 35, 120, 0.18, 0.44, 2);
    const malakor = ctx.room.enemies.find((o) => o.kind === 'boss_malakor' && o.hp > 0);
    if (malakor) {
      ctx.beams.push({
        x1: enemy.x,
        y1: enemy.y,
        x2: malakor.x,
        y2: malakor.y,
        color: '#5ce1ff',
        coreColor: '#ffffff',
        width: 5,
        life: 0.22,
        maxLife: 0.22,
        jagged: true,
      });
      triggerBossVulnerability(ctx, malakor, 4.0, 1.7, 'WARD SHORTED!', true);
      damageEnemy(ctx, malakor, 65, '#5ce1ff', angleBetween(enemy.x, enemy.y, malakor.x, malakor.y), 35, 'tempest');
    }
  }

  // Depth V Velora's Frost Mirror Shatter: sends crystalline backlash & shatters Refraction Veil when LAST Mirror falls!
  if (enemy.kind === 'ice_mirror') {
    ctx.particles.spawnShockwave(enemy.x, enemy.y, 44, '#a8f2ff', 0.28);
    ctx.particles.spawnBurst(enemy.x, enemy.y, 16, '#d9fcff', 35, 120, 0.18, 0.44, 2);
    const velora = ctx.room.enemies.find((o) => o.kind === 'boss_velora' && o.hp > 0);
    if (velora) {
      ctx.beams.push({
        x1: enemy.x,
        y1: enemy.y,
        x2: velora.x,
        y2: velora.y,
        color: '#a8f2ff',
        coreColor: '#ffffff',
        width: 5,
        life: 0.22,
        maxLife: 0.22,
        jagged: true,
      });
      const remMirrors = ctx.room.enemies.some((o) => o.id !== enemy.id && o.kind === 'ice_mirror' && o.hp > 0);
      if (!remMirrors) {
        triggerBossVulnerability(ctx, velora, 4.2, 1.7, 'VEIL SHATTERED!', true);
      } else {
        ctx.particles.spawnText(velora.x, velora.y - 30, 'MIRROR BACKLASH!', '#d9fcff', 0.9);
      }
      damageEnemy(ctx, velora, 75, '#a8f2ff', angleBetween(enemy.x, enemy.y, velora.x, velora.y), 40, 'void');
      if (
        velora.bossState &&
        (velora.bossState.action === 'mirror_beam_telegraph' || velora.bossState.action === 'mirror_beam_fire')
      ) {
        velora.bossState.action = 'idle';
        velora.attackCooldown = 1.25;
      }
    }
  }

  // Depth VI Spore Husk Death Burst: erupts in an 8-way toxic spore ring + lingering spore cloud!
  if (enemy.kind === 'spore_husk') {
    ctx.sound.playHit(true);
    ctx.shake = Math.max(ctx.shake, 3.8);
    ctx.particles.spawnShockwave(enemy.x, enemy.y, 46, '#a3ff57', 0.28);
    ctx.particles.spawnBurst(enemy.x, enemy.y, 18, '#a3ff57', 30, 115, 0.18, 0.44, 2);
    ctx.particles.spawnBurst(enemy.x, enemy.y, 12, '#f576d1', 24, 95, 0.16, 0.4, 2);
    ctx.particles.addDecal(ctx.room.decals, enemy.x, enemy.y, 'acid_stain', '#3b1540', 12);
    ctx.particles.spawnText(enemy.x, enemy.y - 16, 'SPORE BURST!', '#c9ff73', 0.78);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + 0.2;
      fireEnemyBolt(ctx, enemy.x, enemy.y, a, 108, k % 2 === 0 ? '#a3ff57' : '#f576d1', '#f7ffd9', 4.0);
    }
    ctx.pools.push({
      x: enemy.x,
      y: enemy.y,
      radius: 28,
      kind: 'spore',
      life: 4.0,
      maxLife: 4.0,
      damagePerSec: 16 * getEffectiveDamageMult(ctx.player),
      fromPlayer: false,
      tickTimer: 0.25,
    });
  }

  // Depth VI Xylos's Spore Stalk Severed: sends mycelial backlash & exposes Fungal Heart when LAST Stalk falls!
  if (enemy.kind === 'spore_stalk') {
    ctx.particles.spawnShockwave(enemy.x, enemy.y, 42, '#f576d1', 0.28);
    ctx.particles.spawnBurst(enemy.x, enemy.y, 16, '#a3ff57', 30, 110, 0.18, 0.42, 2);
    const xylos = ctx.room.enemies.find((o) => o.kind === 'boss_xylos' && o.hp > 0);
    if (xylos && xylos.submergeTimer <= 0) {
      ctx.beams.push({
        x1: enemy.x,
        y1: enemy.y,
        x2: xylos.x,
        y2: xylos.y,
        color: '#f576d1',
        coreColor: '#d9ff8c',
        width: 5,
        life: 0.22,
        maxLife: 0.22,
        jagged: true,
      });
      const remStalks = ctx.room.enemies.some((o) => o.id !== enemy.id && o.kind === 'spore_stalk' && o.hp > 0);
      if (!remStalks) {
        triggerBossVulnerability(ctx, xylos, 4.0, 1.65, 'HEART EXPOSED!', true);
      } else {
        ctx.particles.spawnText(xylos.x, xylos.y - 30, 'STALK SEVERED!', '#f576d1', 0.85);
      }
      damageEnemy(ctx, xylos, 60, '#a3ff57', angleBetween(enemy.x, enemy.y, xylos.x, xylos.y), 30, 'bile');
    }
  }

  // Depth VII Astraeos's Constellation Node Shatter: shattering ACTIVE Star Node collapses his Orbital Alignment Ward!
  if (enemy.kind === 'star_node') {
    ctx.particles.spawnShockwave(enemy.x, enemy.y, 44, '#ffe382', 0.28);
    ctx.particles.spawnBurst(enemy.x, enemy.y, 16, '#9ce8ff', 30, 115, 0.18, 0.42, 2);
    const astraeos = ctx.room.enemies.find((o) => o.kind === 'boss_astraeos' && o.hp > 0);
    if (astraeos) {
      ctx.beams.push({
        x1: enemy.x,
        y1: enemy.y,
        x2: astraeos.x,
        y2: astraeos.y,
        color: '#ffe382',
        coreColor: '#ffffff',
        width: 5,
        life: 0.22,
        maxLife: 0.22,
        jagged: true,
      });
      const wasActiveNode = astraeos.bossState?.activeStarNodeId === enemy.id;
      const otherNodes = ctx.room.enemies.filter((o) => o.id !== enemy.id && o.kind === 'star_node' && o.hp > 0);
      if (wasActiveNode || otherNodes.length === 0) {
        // Shattering the glowing Active Star Node chain-collapses all remaining nodes & unaligns Astraeos's brass rings!
        if (astraeos.bossState) astraeos.bossState.activeStarNodeId = undefined;
        for (const n of otherNodes) {
          n.hp = 0;
          ctx.particles.spawnShockwave(n.x, n.y, 32, '#ffe382', 0.22);
          ctx.particles.spawnBurst(n.x, n.y, 10, '#9ce8ff', 24, 90, 0.16, 0.36, 2);
        }
        triggerBossVulnerability(ctx, astraeos, 4.2, 1.75, 'RINGS UNALIGNED!', true);
      } else {
        ctx.particles.spawnText(astraeos.x, astraeos.y - 30, 'NODE SHATTERED!', '#ffe382', 0.85);
      }
      damageEnemy(ctx, astraeos, 55, '#ffe382', angleBetween(enemy.x, enemy.y, astraeos.x, astraeos.y), 25, 'void');
    }
  }

  // Depth VIII Xanathos's Imperial Stalk Node Shatter: shattering ALL Imperial Stalks cracks his Phase II Imperial Ward!
  if (enemy.kind === 'imperial_node') {
    ctx.particles.spawnShockwave(enemy.x, enemy.y, 44, '#ff4757', 0.28);
    ctx.particles.spawnBurst(enemy.x, enemy.y, 16, '#edd06b', 32, 118, 0.18, 0.42, 2);
    const xanathos = ctx.room.enemies.find((o) => o.kind === 'boss_xanathos' && o.hp > 0);
    if (xanathos) {
      ctx.beams.push({
        x1: enemy.x,
        y1: enemy.y,
        x2: xanathos.x,
        y2: xanathos.y,
        color: '#ff4757',
        coreColor: '#ffe066',
        width: 5,
        life: 0.22,
        maxLife: 0.22,
        jagged: true,
      });
      const remImperial = ctx.room.enemies.some((o) => o.id !== enemy.id && o.kind === 'imperial_node' && o.hp > 0);
      if (!remImperial && xanathos.phase === 2) {
        triggerBossVulnerability(ctx, xanathos, 4.0, 1.7, 'CROWN CRACKED!', true);
      } else {
        ctx.particles.spawnText(xanathos.x, xanathos.y - 32, 'STALK SHATTERED!', '#edd06b', 0.85);
      }
      damageEnemy(ctx, xanathos, 65, '#edd06b', angleBetween(enemy.x, enemy.y, xanathos.x, xanathos.y), 25, 'void');
    }
  }

  // Secret Boss B Xyrath's Psionic Synapse Node Shatter: shattering ALL 3 Nodes ruptures Psionic Membrane!
  if (enemy.kind === 'synapse_node') {
    ctx.particles.spawnShockwave(enemy.x, enemy.y, 46, '#5cf2de', 0.3);
    ctx.particles.spawnBurst(enemy.x, enemy.y, 16, '#e85ce0', 30, 118, 0.18, 0.42, 2);
    const xyrath = ctx.room.enemies.find((o) => o.kind === 'boss_xyrath' && o.hp > 0);
    if (xyrath) {
      ctx.beams.push({
        x1: enemy.x,
        y1: enemy.y,
        x2: xyrath.x,
        y2: xyrath.y,
        color: '#5cf2de',
        coreColor: '#ffffff',
        width: 5,
        life: 0.24,
        maxLife: 0.24,
        jagged: true,
      });
      const remSynapses = ctx.room.enemies.some((o) => o.id !== enemy.id && o.kind === 'synapse_node' && o.hp > 0);
      if (!remSynapses) {
        if (xyrath.bossState) xyrath.bossState.guardCooldown = 5.6;
        triggerBossVulnerability(ctx, xyrath, 4.8, 1.8, 'MEMBRANE RUPTURED!', true);
      } else {
        ctx.particles.spawnText(xyrath.x, xyrath.y - 36, 'SYNAPSE SHATTERED!', '#5cf2de', 0.9);
      }
      damageEnemy(ctx, xyrath, 48, '#5cf2de', angleBetween(enemy.x, enemy.y, xyrath.x, xyrath.y), 10, 'void');
    }
  }

  // v6.0 Phase 4: S'gothra the Aboleth Phase-Gate Mirages & Tentacle Spires!
  if (enemy.kind === 'aboleth_mirage') {
    ctx.particles.spawnShockwave(enemy.x, enemy.y, 44, '#ff4769', 0.28);
    ctx.particles.spawnBurst(enemy.x, enemy.y, 14, '#4af5d8', 28, 110, 0.18, 0.42, 2);
    const aboleth = ctx.room.enemies.find((o) => o.kind === 'boss_aboleth' && o.hp > 0);
    if (aboleth) {
      const remMirages = ctx.room.enemies.some((o) => o.id !== enemy.id && o.kind === 'aboleth_mirage' && o.hp > 0);
      if (!remMirages) {
        if (aboleth.bossState) aboleth.bossState.action = 'idle';
        triggerBossVulnerability(ctx, aboleth, 4.0, 1.65, 'MIRAGES SHATTERED!', true);
      } else {
        ctx.particles.spawnText(aboleth.x, aboleth.y - 36, 'MIRAGE POPPED!', '#ff4769', 0.9);
      }
      damageEnemy(ctx, aboleth, 55, '#4af5d8', angleBetween(enemy.x, enemy.y, aboleth.x, aboleth.y), 15, 'void');
    }
  }

  if (enemy.kind === 'aboleth_spire') {
    ctx.particles.spawnShockwave(enemy.x, enemy.y, 48, '#78ffe0', 0.3);
    ctx.particles.spawnBurst(enemy.x, enemy.y, 16, '#4af5d8', 30, 115, 0.18, 0.44, 2);
    const aboleth = ctx.room.enemies.find((o) => o.kind === 'boss_aboleth' && o.hp > 0);
    if (aboleth) {
      ctx.beams.push({
        x1: enemy.x,
        y1: enemy.y,
        x2: aboleth.x,
        y2: aboleth.y,
        color: '#78ffe0',
        coreColor: '#ffffff',
        width: 5,
        life: 0.24,
        maxLife: 0.24,
        jagged: true,
      });
      const remSpires = ctx.room.enemies.some((o) => o.id !== enemy.id && o.kind === 'aboleth_spire' && o.hp > 0);
      if (!remSpires) {
        if (aboleth.bossState) aboleth.bossState.action = 'idle';
        triggerBossVulnerability(ctx, aboleth, 4.4, 1.75, 'MAELSTROM BROKEN!', true);
      } else {
        ctx.particles.spawnText(aboleth.x, aboleth.y - 36, 'SPIRE SEVERED!', '#78ffe0', 0.9);
      }
      damageEnemy(ctx, aboleth, 65, '#78ffe0', angleBetween(enemy.x, enemy.y, aboleth.x, aboleth.y), 15, 'void');
    }
  }

  // Depth I Bone Reliquary Hulk: shatters on death and spills 2 fragile Skeletal Crawlers!
  if (enemy.kind === 'ossuary_hulk') {
    ctx.particles.spawnShockwave(enemy.x, enemy.y, 44, '#e8dcc4', 0.3);
    ctx.particles.spawnBurst(enemy.x, enemy.y, 18, '#d9cdb4', 35, 115, 0.2, 0.48, 2.5);
    ctx.particles.spawnText(enemy.x, enemy.y - 20, 'HULK SHATTERED!', '#f0e2c6', 0.85);
    for (const side of [-1, 1]) {
      const sx = clamp(enemy.x + side * 14, ROOM_OFFSET_X + 18, ROOM_OFFSET_X + ROOM_INNER_W - 18);
      const sy = clamp(enemy.y + ctx.rng.range(-8, 8), ROOM_OFFSET_Y + 18, ROOM_OFFSET_Y + ROOM_INNER_H - 18);
      const child = spawnEnemy('crawler', sx, sy, enemy.floorLevel, 'none', ctx.rng);
      child.maxHp = Math.max(12, Math.round(child.maxHp * 0.55));
      child.hp = child.maxHp;
      child.spawnTimer = 0.42;
      child.vx = side * 65;
      ctx.room.enemies.push(child);
    }
  }

  // Depth III Vial Homunculus: volatile alchemical splash hurts BOTH nearby enemies (living grenade!) and point-blank players!
  if (enemy.kind === 'homunculus') {
    const blastR = 52;
    ctx.sound.playBombExplode();
    ctx.shake = Math.max(ctx.shake, 3.8);
    ctx.particles.spawnShockwave(enemy.x, enemy.y, blastR, '#66f2cc', 0.28);
    ctx.particles.spawnBurst(enemy.x, enemy.y, 20, '#8cf5e1', 35, 130, 0.18, 0.46, 2);
    ctx.particles.spawnText(enemy.x, enemy.y - 16, 'ALCHEMICAL BURST!', '#99ffea', 0.8);
    ctx.pools.push({
      x: enemy.x,
      y: enemy.y,
      radius: 26,
      kind: 'acid',
      life: 2.8,
      maxLife: 2.8,
      damagePerSec: 12 * getEffectiveDamageMult(ctx.player),
      fromPlayer: false,
      neutral: true,
      tickTimer: 0.25,
    });
    const splashDmg = Math.round(30 * getEffectiveDamageMult(ctx.player));
    for (const other of [...ctx.room.enemies]) {
      if (other.id === enemy.id || other.hp <= 0) continue;
      if (dist(enemy.x, enemy.y, other.x, other.y) <= blastR + other.radius) {
        other.armorMeltTimer = Math.max(other.armorMeltTimer, 3.2);
        damageEnemy(
          ctx,
          other,
          splashDmg,
          '#66f2cc',
          angleBetween(enemy.x, enemy.y, other.x, other.y),
          65,
          'bile',
        );
      }
    }
    if (dist(enemy.x, enemy.y, ctx.player.x, ctx.player.y) <= 34 + ctx.player.radius) {
      hitPlayer(ctx, 1);
    }
  }

  // Depth V Rime Wisp-Shard (Frost Mote): shatters into 4 short-lived frost crystal flecks!
  if (enemy.kind === 'frost_mote') {
    ctx.particles.spawnShockwave(enemy.x, enemy.y, 26, '#80f5ff', 0.22);
    for (let k = 0; k < 4; k++) {
      fireEnemyBolt(ctx, enemy.x, enemy.y, (k * Math.PI) / 2 + Math.PI / 4, 108, '#80f5ff', '#ffffff', 3.0, undefined, false, 0, 0.72);
    }
  }

  // Depth VI Cordyceps Hopper (Spore Mite): pops into a brief lingering toxic spore puff!
  if (enemy.kind === 'spore_mite') {
    ctx.particles.spawnShockwave(enemy.x, enemy.y, 20, '#b8ff57', 0.2);
    ctx.pools.push({
      x: enemy.x,
      y: enemy.y,
      radius: 17,
      kind: 'spore',
      life: 2.4,
      maxLife: 2.4,
      damagePerSec: 12,
      fromPlayer: false,
      tickTimer: 0.25,
    });
  }

  // Slain Chest Mimic bursts into hoarded teeth + rare chance to reclaim a swallowed Eye/Relic!
  if (enemy.kind === 'chest_mimic') {
    const isGilded = Boolean(enemy.isGildedMimic);
    ctx.particles.spawnShockwave(enemy.x, enemy.y, 46, '#ffe066', 0.3);
    ctx.particles.spawnBurst(enemy.x, enemy.y, 18, '#ffe066', 30, 120, 0.18, 0.48, 2);
    ctx.particles.spawnBurst(enemy.x, enemy.y, 12, '#8c5a32', 25, 95, 0.18, 0.42, 2);
    ctx.particles.spawnText(enemy.x, enemy.y - 18, 'MIMIC SPOILS!', '#ffe066', 0.95);
    const coinCount = isGilded ? 3 : 2;
    for (let t = 0; t < coinCount; t++) {
      ctx.room.pickups.push(
        makePickup('tooth', enemy.x, enemy.y, ctx.rng.range(-36, 36), ctx.rng.range(-32, 32), undefined, undefined, ctx.rng),
      );
    }
    if (ctx.rng.chance(isGilded ? 0.24 : 0.14)) {
      const awayAng = angleBetween(ctx.player.x, ctx.player.y, enemy.x, enemy.y);
      const px = clamp(enemy.x + Math.cos(awayAng) * 20, ROOM_OFFSET_X + 26, ROOM_OFFSET_X + ROOM_INNER_W - 26);
      const py = clamp(enemy.y + Math.sin(awayAng) * 20, ROOM_OFFSET_Y + 28, ROOM_OFFSET_Y + ROOM_INNER_H - 24);
      if (ctx.rng.chance(0.4)) {
        ctx.room.pedestals.push(makePedestal(px, py, 'eye', pickEyeFromPool(ctx.rng, ctx.lootPool, true), undefined, undefined, ctx.rng));
      } else {
        ctx.room.pedestals.push(makePedestal(px, py, 'relic', pickRelicFromPool(ctx.rng, ctx.lootPool, false), undefined, undefined, ctx.rng));
      }
      ctx.particles.spawnText(px, py - 28, 'TREASURE RECLAIMED!', '#ffe89c', 0.9);
    } else {
      const bonusRoll = ctx.rng.next();
      if (bonusRoll < 0.45) {
        ctx.room.pickups.push(
          makePickup('scroll', enemy.x, enemy.y, ctx.rng.range(-24, 24), -18, undefined, pickScrollFromPool(ctx.rng), ctx.rng),
        );
      } else if (bonusRoll < 0.75) {
        ctx.room.pickups.push(makePickup('astral_heart', enemy.x, enemy.y, ctx.rng.range(-24, 24), -18, undefined, undefined, ctx.rng));
      } else {
        ctx.room.pickups.push(makePickup('bomb', enemy.x, enemy.y, ctx.rng.range(-24, 24), -18, undefined, undefined, ctx.rng));
      }
    }
  }

  // Scarce drop roll from normal enemies (tuned for an 8-floor run!)
  if (
    !enemy.isBoss &&
    !enemy.isOozeling &&
    enemy.kind !== 'chest_mimic' &&
    enemy.kind !== 'oculus_drone' &&
    enemy.kind !== 'ice_mirror' &&
    enemy.kind !== 'spore_stalk' &&
    enemy.kind !== 'star_node' &&
    enemy.kind !== 'imperial_node' &&
    enemy.kind !== 'synapse_node' &&
    enemy.kind !== 'loch_sluice_pylon' &&
    enemy.kind !== 'aboleth_spire' &&
    enemy.kind !== 'aboleth_mirage' &&
    ctx.rng.chance(0.055 + ctx.player.stats.luck * 0.01)
  ) {
    const r = ctx.rng.next();
    const kind = r < 0.6 ? 'tooth' : r < 0.82 ? 'half_heart' : r < 0.92 ? 'key' : 'bomb';
    ctx.room.pickups.push(
      makePickup(kind, enemy.x, enemy.y, ctx.rng.range(-30, 30), ctx.rng.range(-30, 30), undefined, undefined, ctx.rng),
    );
  }

  // Boss death celebration!
  if (enemy.isBoss) {
    progression.recordEvent({
      type: 'boss_slain',
      kind: enemy.kind,
      floor: ctx.floor.level,
      variantId: ctx.player.variantId,
      flawless: !ctx.player.tookDamageInRoom,
    });
    if (!ctx.player.tookRedDamageOnFloor) {
      progression.recordEvent({
        type: 'floor_cleared_flawless',
        floor: ctx.floor.level,
        variantId: ctx.player.variantId,
      });
    }
    ctx.particles.spawnShockwave(enemy.x, enemy.y, 110, '#ffe073', 0.55);
    const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
    const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;

    if (ctx.floor.secretFloorId) {
      // v4.0 Phase 6 Secret Floor Boss Victory: collapse helper minions, drop Exclusive Secret Relic + Eye, open Return Ascension Lift!
      for (const helper of ctx.room.enemies) {
        if (helper.id !== enemy.id && helper.hp > 0) {
          helper.hp = 0;
          ctx.particles.spawnShockwave(helper.x, helper.y, 32, '#5cf2de', 0.25);
        }
      }
      const secretRelicId =
        ctx.floor.secretFloorId === 'guildhall'
          ? 'bounty_hunters_monocle'
          : ctx.floor.secretFloorId === 'black_loch'
            ? pickRelicFromPool(ctx.rng, ctx.lootPool, false)
            : 'illithid_crown';
      const bonusEyeId = pickEyeFromPool(ctx.rng, ctx.lootPool, true);
      ctx.room.pedestals.push(makePedestal(cx - 50, cy + 16, 'relic', secretRelicId, undefined, undefined, ctx.rng));
      ctx.room.pedestals.push(makePedestal(cx + 50, cy + 16, 'eye', bonusEyeId, undefined, undefined, ctx.rng));
      ctx.room.pickups.push(makePickup('astral_heart', cx, cy + 44, 0, 0, undefined, undefined, ctx.rng));
      if (ctx.floor.secretFloorId === 'black_loch') {
        ctx.room.pickups.push(
          makePickup('tooth_pile', cx - 26, cy + 44, 0, 0, undefined, undefined, ctx.rng),
          makePickup('tooth_pile', cx + 26, cy + 44, 0, 0, undefined, undefined, ctx.rng),
        );
      }
      ctx.room.trapdoorOpen = true;
      const retTier = ctx.floor.returnToTier ?? Math.min(MAX_FLOOR_LEVEL, ctx.floor.level + 1);
      showBanner(
        ctx,
        ctx.floor.secretFloorId === 'guildhall'
          ? 'HIGH COMMANDER ALDRIC SLAIN!'
          : ctx.floor.secretFloorId === 'black_loch'
            ? "S'GOTHRA THE ABOLETH VANQUISHED!"
            : 'ELDER BRAIN XYRATH VANQUISHED!',
        ctx.floor.secretFloorId === 'black_loch'
          ? `BLACK LOCH CONQUERED · ENTER THE SUBMERGED SPIRE RIFT TO TIER ${retTier}`
          : `SECRET SPOILS CLAIMED · ASCEND RIFT BACK TO TIER ${retTier}`,
        ctx.floor.secretFloorId === 'guildhall'
          ? '#ffe066'
          : ctx.floor.secretFloorId === 'black_loch'
            ? '#4af5d8'
            : '#5cf2de',
        3.8,
      );
    } else if (ctx.floor.level >= MAX_FLOOR_LEVEL) {
      progression.recordEvent({
        type: 'victory',
        variantId: ctx.player.variantId,
        hardMode: Boolean(ctx.floor.hardMode),
      });
      ctx.room.cleared = true;
      ctx.onVictory();
    } else {
      const dropEye = ctx.rng.chance(0.35);
      if (dropEye) {
        const eyeId = pickEyeFromPool(ctx.rng, ctx.lootPool, true);
        ctx.room.pedestals.push(makePedestal(cx - 44, cy + 12, 'eye', eyeId, undefined, undefined, ctx.rng));
      } else {
        // Isaac-style Boss Pool: 45% chance for a hearty Underdark Feast (+1 Max Blood Heart) to fuel Pact Shrines!
        const relicId = ctx.rng.chance(0.45)
          ? pickFoodRelicFromPool(ctx.rng, ctx.lootPool)
          : pickRelicFromPool(ctx.rng, ctx.lootPool, false);
        ctx.room.pedestals.push(makePedestal(cx - 44, cy + 12, 'relic', relicId, undefined, undefined, ctx.rng));
      }
      ctx.room.pickups.push(makePickup('half_heart', cx + 46, cy + 14, 0, 0, undefined, undefined, ctx.rng));
      ctx.room.trapdoorOpen = true;

      // v4.0 Phase 6: Holding 2+ Guild Bounty Seals on Tiers III–VI opens the Sealed Guildhall Portal left of the Rift!
      let openedGuildhall = false;
      if (
        ctx.floor.level >= 3 &&
        ctx.floor.level <= 6 &&
        (ctx.player.guildSeals ?? 0) >= 2 &&
        !ctx.player.visitedGuildhall
      ) {
        ctx.room.secretPortal = 'guildhall';
        openedGuildhall = true;
      }

      if (!ctx.player.tookRedDamageOnFloor) {
        ctx.room.pactPortalOpen = true;
        showBanner(
          ctx,
          'BOSS VANQUISHED!',
          openedGuildhall
            ? 'ASCEND RIFT, PACT & GUILDHALL PORTAL OPENED!'
            : 'ASCEND RIFT & ELDRITCH PACT OPENED',
          '#d68fff',
          3.2,
        );
      } else if (openedGuildhall) {
        showBanner(ctx, 'BOSS VANQUISHED!', 'ASCEND RIFT & SEALED GUILDHALL PORTAL (2 SEALS) OPENED!', '#ffe066', 3.2);
      } else {
        showBanner(ctx, 'BOSS VANQUISHED!', 'ASCEND THE SPIRE RIFT', '#ffe180', 2.8);
      }
    }
  }
}

export function splashBilePool(ctx: CombatContext, pr: Projectile): void {
  const tier = pr.tier ?? 1;
  // v6.0 Kraken Inkwell (abyssal_ink) lobs splash conductive Blinding Abyssal Ink Pools!
  if (pr.isInkLob || pr.eyeId === 'abyssal_ink') {
    const r = tier >= 2 ? 38 : 30;
    ctx.particles.spawnShockwave(pr.x, pr.y, r, '#6ef2dc', 0.26);
    ctx.particles.spawnBurst(pr.x, pr.y, 14, '#4c57c4', 22, 85, 0.18, 0.44, 2.5);
    ctx.particles.addDecal(ctx.room.decals, pr.x, pr.y, 'ink', '#181430', r * 0.72);
    ctx.pools.push({
      x: pr.x,
      y: pr.y,
      radius: r,
      kind: 'ink',
      life: tier >= 2 ? 6.2 : 5.0,
      maxLife: tier >= 2 ? 6.2 : 5.0,
      damagePerSec: (tier >= 3 ? 11 : 6.5) * getEffectiveDamageMult(ctx.player),
      fromPlayer: true,
      tickTimer: 0,
      tier,
    });
    for (const e of ctx.room.enemies) {
      if (e.hp > 0 && dist(pr.x, pr.y, e.x, e.y) <= r + e.radius) {
        if (ctx.rng.chance(getEyeStatusProcChance('abyssal_ink', tier))) {
          e.blindTimer = Math.max(e.blindTimer, tier >= 2 ? 4.0 : 3.0);
        }
        const chillChance = tier >= 3 ? 0.68 : tier >= 2 ? 0.48 : 0.30;
        if (ctx.rng.chance(chillChance)) {
          e.chillTimer = Math.max(e.chillTimer, tier >= 2 ? 1.8 : 1.0);
        }
        damageEnemy(ctx, e, pr.damage, '#6ef2dc', angleBetween(pr.x, pr.y, e.x, e.y), 35, 'abyssal_ink', tier);
      }
    }
    return;
  }

  const r = tier >= 2 ? 32 : 24;
  ctx.particles.spawnBurst(pr.x, pr.y, 12, '#62f576', 25, 85, 0.18, 0.42, 2);
  ctx.particles.addDecal(ctx.room.decals, pr.x, pr.y, 'acid_stain', '#1f5e2c', r * 0.6);
  scorchMyceliumInRadius(ctx, pr.x, pr.y, r);

  ctx.pools.push({
    x: pr.x,
    y: pr.y,
    radius: r,
    kind: 'acid',
    life: tier >= 2 ? 5.5 : 4.2,
    maxLife: tier >= 2 ? 5.5 : 4.2,
    damagePerSec: 12 * getEffectiveDamageMult(ctx.player) * (tier >= 2 ? 1.35 : 1),
    fromPlayer: true,
    tickTimer: 0,
    tier,
  });

  if (tier >= 3) {
    ctx.pools.push({
      x: clamp(pr.x + ctx.rng.range(-24, 24), ROOM_OFFSET_X + 20, ROOM_OFFSET_X + ROOM_INNER_W - 20),
      y: clamp(pr.y + ctx.rng.range(-24, 24), ROOM_OFFSET_Y + 20, ROOM_OFFSET_Y + ROOM_INNER_H - 20),
      radius: 22,
      kind: 'acid',
      life: 4.5,
      maxLife: 4.5,
      damagePerSec: 12 * getEffectiveDamageMult(ctx.player),
      fromPlayer: true,
      tickTimer: 0,
      tier,
    });
  }

  for (const e of ctx.room.enemies) {
    if (e.hp > 0 && dist(pr.x, pr.y, e.x, e.y) <= r + e.radius) {
      damageEnemy(ctx, e, pr.damage, '#57e36c', angleBetween(pr.x, pr.y, e.x, e.y), 45, 'bile', tier);
      if (ctx.rng.chance(getEyeStatusProcChance('bile', tier))) {
        e.armorMeltTimer = Math.max(e.armorMeltTimer, 3.0);
        e.shieldActive = false;
      }
    }
  }
}

export function spawnStasisPool(ctx: CombatContext, x: number, y: number, tier = 1): void {
  const r = tier >= 2 ? 46 : 36;
  ctx.particles.spawnShockwave(x, y, r, '#5ee6d0', 0.26);
  ctx.particles.spawnBurst(x, y, 10, '#a8fff0', 18, 65, 0.16, 0.36, 2);
  ctx.pools.push({
    x: clamp(x, ROOM_OFFSET_X + 18, ROOM_OFFSET_X + ROOM_INNER_W - 18),
    y: clamp(y, ROOM_OFFSET_Y + 18, ROOM_OFFSET_Y + ROOM_INNER_H - 18),
    radius: r,
    kind: 'stasis',
    life: tier >= 2 ? 5.2 : 4.2,
    maxLife: tier >= 2 ? 5.2 : 4.2,
    damagePerSec: 6 * getEffectiveDamageMult(ctx.player),
    fromPlayer: true,
    tickTimer: 0,
    tier,
  });
}

export function detonateMortar(
  ctx: CombatContext,
  x: number,
  y: number,
  dmg: number,
  blastRadius: number,
  breaksRocks: boolean,
  clusters = 0,
  tier = 1,
): void {
  const synPow = getSynergyPower(ctx.player);
  const dmgMult = getEffectiveDamageMult(ctx.player);
  ctx.sound.playBombExplode();
  ctx.shake = Math.max(ctx.shake, blastRadius >= 50 ? 5.5 : 3.5);
  ctx.particles.spawnShockwave(x, y, blastRadius, '#ff7333', 0.26);
  ctx.particles.spawnBurst(x, y, 18, '#ff6324', 35, 135, 0.18, 0.44, 3);
  ctx.particles.spawnBurst(x, y, 10, '#fff099', 20, 80, 0.15, 0.35, 2);
  ctx.particles.addDecal(ctx.room.decals, x, y, 'crater', '#1c1218', blastRadius * 0.28);

  for (let r = 0; r < ROOM_ROWS; r++) {
    for (let c = 0; c < ROOM_COLS; c++) {
      const tx = ROOM_OFFSET_X + c * TILE_SIZE + TILE_SIZE / 2;
      const ty = ROOM_OFFSET_Y + r * TILE_SIZE + TILE_SIZE / 2;
      if (dist(x, y, tx, ty) <= blastRadius) {
        breakTile(ctx, c, r, breaksRocks);
      }
    }
  }
  detonateBarrelsInRadius(ctx, x, y, blastRadius);
  scorchMyceliumInRadius(ctx, x, y, blastRadius);
  revealNearbySecretDoors(ctx, x, y, blastRadius);

  const hasBoneMortar = hasSynergy(ctx.player, 'shrapnel_shell');
  for (const e of ctx.room.enemies) {
    if (e.hp <= 0) continue;
    if (dist(x, y, e.x, e.y) <= blastRadius + e.radius) {
      damageEnemy(ctx, e, dmg, '#ff8547', angleBetween(x, y, e.x, e.y), 125, 'mortar', tier);
      if (hasBoneMortar) {
        // v6.1 Fix: Route Bone Mortar through applyCalcifyOrPetrify so bosses receive Brittle Stone + ICD instead of unguarded 1.5x Petrify!
        applyCalcifyOrPetrify(ctx, e, e.isBoss ? 22 : 42, false);
      }
    }
  }

  // Synergy: Bone Mortar (Mortar + Ossuary) sprays 5 piercing bone shrapnel shards!
  if (hasBoneMortar) {
    ctx.sound.playSynergyProc();
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + ctx.rng.range(-0.15, 0.15);
      spawnPlayerProjectile(
        ctx,
        x,
        y,
        a,
        245,
        11 * synPow * dmgMult,
        '#f2e6cf',
        '#ffffff',
        0.55,
        'ossuary',
        2,
        0,
        true,
        45,
      );
    }
  }

  // Synergy: Swarm Payload (Mortar + Hive) hatches 2 homing mini-Gazers from crater!
  if (hasSynergy(ctx.player, 'cluster_hive')) {
    ctx.sound.playSynergyProc();
    for (let k = 0; k < 2; k++) {
      const a = ctx.rng.range(0, Math.PI * 2);
      const gz = spawnPlayerProjectile(
        ctx,
        x,
        y,
        a,
        165,
        11 * synPow * dmgMult,
        '#c2f556',
        '#ffffff',
        1.9,
        'hive',
        1,
        1,
        false,
        30,
      );
      gz.homing = true;
      gz.isGazerSummon = true;
      gz.radius = 4.4;
    }
  }

  // Brimstone Iris Tier III cluster bomblets!
  if (clusters > 0) {
    for (let k = 0; k < clusters; k++) {
      const a = (k / clusters) * Math.PI * 2 + ctx.rng.range(-0.25, 0.25);
      const sub = spawnPlayerProjectile(
        ctx,
        x,
        y,
        a,
        130,
        dmg * 0.48,
        '#ff8533',
        '#fff5b8',
        0.32,
        'mortar',
        1,
        0,
        false,
        65,
      );
      sub.radius = 3.6;
      sub.explosive = { blastRadius: 30, breaksRocks: false, clusters: 0 };
    }
  }
}

export function implodeGravityWell(ctx: CombatContext, pr: Projectile): void {
  const gw = pr.gravityWell;
  if (!gw) return;
  const tier = pr.tier ?? 1;
  const synPow = getSynergyPower(ctx.player);
  const dmgMult = getEffectiveDamageMult(ctx.player);
  const hasSupernova = hasSynergy(ctx.player, 'black_hole_bomb');
  const hasEventHorizon = hasSynergy(ctx.player, 'event_horizon');
  const supercharged = Boolean(gw.supercharged);

  const blastR = supercharged ? 76 : hasSupernova ? 64 : tier >= 2 ? 56 : 44;
  const burstDmg =
    pr.damage * (tier >= 2 ? 1.55 : 1.25) +
    (hasSupernova ? 22 * synPow * dmgMult : 0) +
    (supercharged ? 26 * synPow * dmgMult : 0);

  ctx.shake = Math.max(ctx.shake, hasSupernova || supercharged ? 6.5 : 3.2);
  ctx.particles.spawnShockwave(
    pr.x,
    pr.y,
    blastR,
    supercharged ? '#d980ff' : hasSupernova ? '#ff7b54' : '#8c7aff',
    0.32,
  );
  ctx.particles.spawnBurst(
    pr.x,
    pr.y,
    hasSupernova || supercharged ? 24 : 14,
    supercharged ? '#e099ff' : hasSupernova ? '#ff7b54' : '#a899ff',
    35,
    130,
    0.18,
    0.45,
    3,
  );

  if (hasSupernova || supercharged) {
    ctx.sound.playSynergyProc();
    ctx.particles.spawnText(
      pr.x,
      pr.y - 14,
      supercharged ? 'ABYSSAL COLLAPSE!' : 'SUPERNOVA!',
      supercharged ? '#e099ff' : '#ff9966',
      0.85,
    );
    for (let r = 0; r < ROOM_ROWS; r++) {
      for (let c = 0; c < ROOM_COLS; c++) {
        const tx = ROOM_OFFSET_X + c * TILE_SIZE + TILE_SIZE / 2;
        const ty = ROOM_OFFSET_Y + r * TILE_SIZE + TILE_SIZE / 2;
        if (dist(pr.x, pr.y, tx, ty) <= blastR) {
          breakTile(ctx, c, r, hasSupernova || supercharged);
        }
      }
    }
    revealNearbySecretDoors(ctx, pr.x, pr.y, blastR);
  }

  for (const e of ctx.room.enemies) {
    if (e.hp <= 0) continue;
    const d = dist(pr.x, pr.y, e.x, e.y);
    if (d <= blastR + e.radius) {
      // Snap enemies inward on implosion!
      if (!e.isBoss && d > 6) {
        const pullA = angleBetween(e.x, e.y, pr.x, pr.y);
        e.vx += Math.cos(pullA) * 95;
        e.vy += Math.sin(pullA) * 95;
      }
      damageEnemy(
        ctx,
        e,
        burstDmg,
        supercharged ? '#d980ff' : hasSupernova ? '#ff8559' : '#9c8cff',
        angleBetween(pr.x, pr.y, e.x, e.y),
        hasSupernova ? 110 : 30,
        'gravity',
        tier,
      );
    }
  }

  if (hasEventHorizon) {
    ctx.sound.playSynergyProc();
    spawnStasisPool(ctx, pr.x, pr.y, Math.max(2, tier));
  }
}

/** Mycelial Cap puffball mine detonation: blinds & blasts foes, spawns friendly spore cloud, and chain-pops adjacent puffballs! */
export function detonateSporeMine(ctx: CombatContext, pr: Projectile, ignitedByCinder = false): void {
  const sm = pr.sporeMine;
  if (!sm) return;
  pr.sporeMine = undefined; // Guard against recursive chain-pop loops!
  const tier = sm.tier;
  const dmgMult = getEffectiveDamageMult(ctx.player);
  const synPow = getSynergyPower(ctx.player);
  const flashMycosis = ignitedByCinder || hasSynergy(ctx.player, 'flash_mycosis');
  const toxicBloom = hasSynergy(ctx.player, 'toxic_bloom');
  const blastR = sm.blastRadius + (flashMycosis ? 14 : 0);
  const popDmg = pr.damage * (flashMycosis ? 1.55 : 1.25);

  ctx.sound.playHit(true);
  ctx.particles.spawnShockwave(pr.x, pr.y, blastR, flashMycosis ? '#ff9e52' : '#b8ff57', 0.28);
  ctx.particles.spawnBurst(pr.x, pr.y, 16, flashMycosis ? '#ff8533' : '#b8ff57', 26, 105, 0.16, 0.42, 2);
  ctx.particles.spawnBurst(pr.x, pr.y, 10, '#f580d8', 20, 85, 0.14, 0.36, 2);

  if (ignitedByCinder) {
    ctx.sound.playSynergyProc();
    ctx.particles.spawnText(pr.x, pr.y - 14, 'FLASH MYCOSIS!', '#ffaa44', 0.8);
  }

  for (const e of ctx.room.enemies) {
    if (e.hp <= 0 || e.submergeTimer > 0) continue;
    if (dist(pr.x, pr.y, e.x, e.y) <= blastR + e.radius) {
      damageEnemy(
        ctx,
        e,
        popDmg,
        flashMycosis ? '#ff9e52' : '#b8ff57',
        angleBetween(pr.x, pr.y, e.x, e.y),
        45,
        'spore',
        tier,
      );
      if (ctx.rng.chance(getEyeStatusProcChance('spore', tier))) {
        e.blindTimer = Math.max(e.blindTimer, 2.4);
      }
      if (flashMycosis && ctx.rng.chance(getEyeStatusProcChance('cinder', tier))) {
        e.igniteTimer = Math.max(e.igniteTimer, 3.2);
        e.igniteDps = Math.max(e.igniteDps, 7 * synPow * dmgMult);
      }
      if (toxicBloom && ctx.rng.chance(getEyeStatusProcChance('bile', tier))) {
        e.armorMeltTimer = Math.max(e.armorMeltTimer, 3.0);
        e.shieldActive = false;
      }
    }
  }

  // Tier II+ or Toxic Bloom leaves a friendly lingering cloud/acid puddle (never harms player!)
  if (tier >= 2 || toxicBloom) {
    ctx.pools.push({
      x: pr.x,
      y: pr.y,
      radius: tier >= 2 ? 32 : 26,
      kind: toxicBloom ? 'acid' : 'spore',
      life: 3.6,
      maxLife: 3.6,
      damagePerSec: (toxicBloom ? 12 * synPow : 9) * dmgMult,
      fromPlayer: true,
      tickTimer: 0.15,
      tier,
    });
  }

  // Chain-pop any nearby armed Mycelial puffballs within blast radius!
  for (const other of ctx.projectiles) {
    if (other.id !== pr.id && other.sporeMine && dist(pr.x, pr.y, other.x, other.y) <= blastR + 18) {
      other.life = 0;
      detonateSporeMine(ctx, other, ignitedByCinder);
    }
  }
}

/** Pyre Mine proximity detonation: blasts fire AoE + radial ember shrapnel + T2 Napalm + Cluster Pyre rocks/clusters! */
export function detonatePyreMine(ctx: CombatContext, pr: Projectile): void {
  const pm = pr.pyreMine;
  if (!pm) return;
  pr.pyreMine = undefined;
  const tier = pm.tier;
  const dmgMult = getEffectiveDamageMult(ctx.player);
  const synPow = getSynergyPower(ctx.player);
  const clusterPyre = hasSynergy(ctx.player, 'cluster_pyre');
  const blastR = pm.blastRadius + (clusterPyre ? 14 : 0);
  const breaksRocks = tier >= 3 || clusterPyre;

  ctx.sound.playBombExplode();
  ctx.shake = Math.max(ctx.shake, 4.2);
  ctx.particles.spawnShockwave(pr.x, pr.y, blastR, '#ff7a29', 0.28);
  ctx.particles.spawnBurst(pr.x, pr.y, 18, '#ff6a1f', 35, 130, 0.18, 0.44, 3);
  ctx.particles.spawnBurst(pr.x, pr.y, 10, '#ffe87a', 22, 85, 0.14, 0.35, 2);
  ctx.particles.addDecal(ctx.room.decals, pr.x, pr.y, 'scorch', '#26120c', 13);
  scorchMyceliumInRadius(ctx, pr.x, pr.y, blastR);

  for (let r = 0; r < ROOM_ROWS; r++) {
    for (let c = 0; c < ROOM_COLS; c++) {
      const tx = ROOM_OFFSET_X + c * TILE_SIZE + TILE_SIZE / 2;
      const ty = ROOM_OFFSET_Y + r * TILE_SIZE + TILE_SIZE / 2;
      if (dist(pr.x, pr.y, tx, ty) <= blastR) {
        breakTile(ctx, c, r, breaksRocks);
      }
    }
  }
  detonateBarrelsInRadius(ctx, pr.x, pr.y, blastR);
  revealNearbySecretDoors(ctx, pr.x, pr.y, blastR);

  const blastHitIds = new Set<number>();
  for (const e of ctx.room.enemies) {
    if (e.hp <= 0 || e.submergeTimer > 0) continue;
    if (dist(pr.x, pr.y, e.x, e.y) <= blastR + e.radius) {
      blastHitIds.add(e.id);
      damageEnemy(ctx, e, pr.damage, '#ff7a29', angleBetween(pr.x, pr.y, e.x, e.y), 105, 'cinder_mine', tier);
      e.igniteTimer = Math.max(e.igniteTimer, 3.0);
      e.igniteDps = Math.max(e.igniteDps, 6.5 * dmgMult);
    }
  }

  // Radial fiery shrapnel bolts (skip direct-blast foes so shrapnel shreds surrounding crowds instead of shotgunning!)
  for (let k = 0; k < pm.shrapnelCount; k++) {
    const a = (k / pm.shrapnelCount) * Math.PI * 2 + 0.3;
    const sh = spawnPlayerProjectile(
      ctx,
      pr.x,
      pr.y,
      a,
      240,
      pr.damage * 0.4,
      '#ff8833',
      '#fff5b8',
      0.42,
      'cinder',
      1,
      0,
      false,
      45,
    );
    sh.radius = 3.0;
    for (const id of blastHitIds) sh.hitEnemyIds.add(id);
  }

  if (tier >= 2) {
    ctx.pools.push({
      x: pr.x,
      y: pr.y,
      radius: 26,
      kind: 'napalm',
      life: 3.6,
      maxLife: 3.6,
      damagePerSec: 12 * dmgMult,
      fromPlayer: true,
      tickTimer: 0.15,
    });
  }

  if (clusterPyre) {
    ctx.sound.playSynergyProc();
    for (let k = 0; k < 2; k++) {
      const a = ctx.rng.range(0, Math.PI * 2);
      const sub = spawnPlayerProjectile(
        ctx,
        pr.x,
        pr.y,
        a,
        145,
        pr.damage * 0.52 * synPow,
        '#ff6324',
        '#fff5b8',
        0.34,
        'mortar',
        1,
        1,
        false,
        65,
      );
      sub.radius = 3.8;
      sub.explosive = { blastRadius: 32, breaksRocks: false, clusters: 0 };
    }
  }
}
