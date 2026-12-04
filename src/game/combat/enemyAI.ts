import { angleBetween, dist, pointToSegmentDistSq, resolveCircleRect } from '../../engine/math';
import { getEffectiveDamageMult, hasSynergy } from '../beholder';
import {
  Enemy,
  ROOM_COLS,
  ROOM_INNER_H,
  ROOM_INNER_W,
  ROOM_OFFSET_X,
  ROOM_OFFSET_Y,
  ROOM_ROWS,
  TILE_SIZE,
} from '../types';
import { updateBossAI } from './bossAI';
import { damageEnemy, hitPlayer, raycastBeam, triggerPetrifyShatter } from './damage';
import { updateHeroAI } from './heroAI';
import {
  getGroundedChaseAngle,
  getWaterCurrentVector,
  hasClearGroundedPath,
  hasClearProjectileLOS,
  isNonBlockingFloorTile,
  steerGroundedLocal,
} from './pathfinding';
import {
  fireEnemyAcidLob,
  fireEnemyBolt,
  fireTimeFreezeBolt,
  fireVampiricBolt,
  spawnPlayerProjectile,
} from './projectiles';
import { CombatContext } from './types';

export function updateEnemies(ctx: CombatContext, dt: number): void {
  const p = ctx.player;

  for (let i = ctx.room.enemies.length - 1; i >= 0; i--) {
    const e = ctx.room.enemies[i];
    if (e.hp <= 0) {
      ctx.room.enemies.splice(i, 1);
      continue;
    }

    e.animTimer += dt;
    e.hitFlash = Math.max(0, e.hitFlash - dt);

    // Room-entry / Arena materialization grace
    if (e.spawnTimer > 0) {
      e.spawnTimer = Math.max(0, e.spawnTimer - dt);
      if (e.spawnTimer <= 0) {
        ctx.particles.spawnBurst(e.x, e.y, 6, e.isBoss ? '#ffe066' : '#c77dff', 18, 55, 0.12, 0.28, 2);
      }
      continue;
    }

    e.chillTimer = Math.max(0, e.chillTimer - dt);
    e.charmedTimer = Math.max(0, e.charmedTimer - dt);
    e.nullifiedTimer = Math.max(0, e.nullifiedTimer - dt);
    e.blindTimer = Math.max(0, e.blindTimer - dt);
    e.armorMeltTimer = Math.max(0, e.armorMeltTimer - dt);
    e.hexTimer = Math.max(0, e.hexTimer - dt);
    if (e.hexTimer <= 0) e.hexTier = 1;
    e.stasisTimer = Math.max(0, e.stasisTimer - dt);
    if (e.stasisTimer <= 0) e.stasisAmp = false;
    e.hasteTimer = Math.max(0, e.hasteTimer - dt);
    e.gildedTimer = Math.max(0, (e.gildedTimer ?? 0) - dt);
    e.soulTetherTimer = Math.max(0, (e.soulTetherTimer ?? 0) - dt);
    if (e.soulTetherTimer <= 0) {
      e.soulTetherId = null;
    }
    e.healPulseTimer = Math.max(0, (e.healPulseTimer ?? 0) - dt);
    e.tetherActive = false;
    if (e.shellHits > 0 && e.shellTimer <= 0) {
      e.shellHits = Math.max(0, e.shellHits - dt * 0.55);
    }
    if (e.wallSlamTimer > 0) {
      e.wallSlamTimer = Math.max(0, e.wallSlamTimer - dt);
      if (e.wallSlamTimer <= 0) e.wallSlamTier = 1;
    }

    if (e.isBoss && e.recentDamageTaken > 0) {
      e.recentDamageTaken = Math.max(0, e.recentDamageTaken - dt * (58 + e.floorLevel * 26));
    }

    // Arcane Elite Champion: periodically fires a 4-way violet cross volley!
    if (!e.isBoss && e.champion === 'arcane' && e.petrifiedTimer <= 0 && e.charmedTimer <= 0) {
      if (Math.floor((e.animTimer - dt) / 2.6) !== Math.floor(e.animTimer / 2.6)) {
        for (let k = 0; k < 4; k++) {
          fireEnemyBolt(ctx, e.x, e.y, (k * Math.PI) / 2 + 0.4, 118, '#c77dff', '#ffffff', 4);
        }
      }
    }

    // Ignite burn tick
    if (e.igniteTimer > 0) {
      e.igniteTimer -= dt;
      if (Math.floor((e.igniteTimer + dt) / 0.35) !== Math.floor(e.igniteTimer / 0.35)) {
        damageEnemy(ctx, e, e.igniteDps * 0.35, '#ff7733', 0, 0, 'cinder');
        ctx.particles.spawnBurst(e.x, e.y - 4, 2, '#ff9436', 10, 30, 0.15, 0.3, 2);
        if (e.hp <= 0) continue;
      }
    }

    // Lacerate Bleed DoT tick (deals +45% bonus dmg while moving + 40% with Bloodbriar Feast!)
    if (e.bleedTimer > 0) {
      e.bleedTimer -= dt;
      if (Math.floor((e.bleedTimer + dt) / 0.35) !== Math.floor(e.bleedTimer / 0.35)) {
        const moving = Math.hypot(e.vx, e.vy) > 22;
        const bleedBoost = (moving ? 1.45 : 1.0) * (hasSynergy(ctx.player, 'sanguine_thorns') ? 1.4 : 1.0);
        damageEnemy(ctx, e, e.bleedDps * 0.35 * bleedBoost, '#ff5978', 0, 0, 'thorn');
        ctx.particles.spawnBurst(e.x, e.y - 2, 2, '#e02847', 12, 35, 0.14, 0.28, 2);
        if (e.hp <= 0) continue;
      }
    }

    // Brood Larva Parasite gnawing DoT tick (scales with stacks + Gilded Swarm + Endless Brood!)
    if ((e.parasiteTimer ?? 0) > 0) {
      const prevT = e.parasiteTimer!;
      e.parasiteTimer = Math.max(0, prevT - dt);
      if (Math.floor(prevT / 0.4) !== Math.floor(e.parasiteTimer / 0.4)) {
        const stacks = Math.max(1, e.parasiteStacks ?? 1);
        const stackScale = 1 + (stacks - 1) * 0.35;
        const gildedBoost = (e.gildedTimer ?? 0) > 0 && hasSynergy(ctx.player, 'gilded_swarm') ? 1.35 : 1.0;
        const tickDmg = (e.parasiteDps ?? 9) * 0.4 * stackScale * gildedBoost;
        damageEnemy(ctx, e, tickDmg, '#e66ba8', 0, 0, 'parasite', e.parasiteTier ?? 1);
        ctx.particles.spawnBurst(e.x, e.y - 3, 2, gildedBoost > 1 ? '#ffd54f' : '#e66ba8', 12, 38, 0.14, 0.28, 2);
        if (hasSynergy(ctx.player, 'endless_brood') && ctx.rng.chance(0.28)) {
          const gz = spawnPlayerProjectile(
            ctx,
            e.x,
            e.y,
            ctx.rng.range(0, Math.PI * 2),
            170,
            10 * getEffectiveDamageMult(ctx.player),
            '#d4ff66',
            '#ffffff',
            1.6,
            'hive',
            1,
            1,
            false,
            25,
          );
          gz.homing = true;
          gz.isGazerSummon = true;
          gz.hitEnemyIds.add(e.id);
        }
        if (e.hp <= 0) continue;
      }
      if (e.parasiteTimer <= 0) {
        e.parasiteStacks = 0;
        e.parasiteDps = 0;
      }
    }

    // Depth VI Creeping Mycelium Mat: gradually regenerates grounded monsters standing on living fungus (suppressed while burning!)
    if (!e.flying && e.submergeTimer <= 0 && e.igniteTimer <= 0 && e.hp > 0 && e.hp < e.maxHp) {
      const mc = Math.floor((e.x - ROOM_OFFSET_X) / TILE_SIZE);
      const mr = Math.floor((e.y - ROOM_OFFSET_Y) / TILE_SIZE);
      if (mc >= 0 && mc < ROOM_COLS && mr >= 0 && mr < ROOM_ROWS && ctx.room.tiles[mr][mc] === 'mycelium') {
        if (Math.floor((e.animTimer - dt) / 0.5) !== Math.floor(e.animTimer / 0.5)) {
          const healAmt = Math.max(1, Math.round(e.maxHp * (e.isBoss ? 0.006 : 0.0175)));
          e.hp = Math.min(e.maxHp, e.hp + healAmt);
          ctx.particles.spawnBurst(e.x, e.y + 4, 2, '#92f24b', 8, 26, 0.16, 0.36, 2);
        }
      }
    }

    // Petrified freeze!
    if (e.petrifiedTimer > 0) {
      e.petrifiedTimer -= dt;
      e.vx *= 0.85;
      e.vy *= 0.85;
      moveEnemyWithCollision(ctx, e, dt);
      continue;
    }

    const frozenEpoch = e.stasisTimer > 0 && e.chillTimer > 0 && hasSynergy(ctx.player, 'stasis_shatter');
    const hasteMult = e.hasteTimer > 0 ? 1.38 : 1.0;
    const speedMult = (frozenEpoch ? 0.22 : e.stasisTimer > 0 ? 0.45 : e.chillTimer > 0 ? 0.52 : 1.0) * hasteMult;

    // CHARMED MONSTER AI: hunts and batters other enemies for you (now with grounded pathfinding!)
    if (e.charmedTimer > 0 && !e.isBoss) {
      const nightmarePact = hasSynergy(ctx.player, 'cursed_dominion');
      let rival: Enemy | null = null;
      let bestD = 260;
      for (const other of ctx.room.enemies) {
        if (other.hp <= 0 || other.id === e.id) continue;
        const d = dist(e.x, e.y, other.x, other.y);
        if (nightmarePact && d <= 68) {
          other.hexTimer = Math.max(other.hexTimer, 2.5);
        }
        if (d < bestD) {
          bestD = d;
          rival = other;
        }
      }
      if (rival) {
        const ang = getGroundedChaseAngle(ctx.room, e, rival.x, rival.y);
        const charmSpd = e.speed * (nightmarePact ? 1.35 : 1.15);
        e.vx += (Math.cos(ang) * charmSpd - e.vx) * Math.min(1, dt * 6.5);
        e.vy += (Math.sin(ang) * charmSpd - e.vy) * Math.min(1, dt * 6.5);
        if (bestD <= e.radius + rival.radius + 4) {
          e.attackCooldown -= dt * (nightmarePact ? 2.0 : 1.0);
          if (e.attackCooldown <= 0) {
            e.attackCooldown = 0.55;
            const strikeAng = angleBetween(e.x, e.y, rival.x, rival.y);
            const broodMult = ctx.player.broodMastery ? 1.35 : 1.0;
            damageEnemy(ctx, rival, 16 * broodMult * getEffectiveDamageMult(ctx.player), '#ff85d4', strikeAng, 95, 'enthrall');
            if (hasSynergy(ctx.player, 'brood_tyranny')) {
              const gz = spawnPlayerProjectile(
                ctx,
                e.x,
                e.y,
                strikeAng + 0.3,
                160,
                12 * getEffectiveDamageMult(ctx.player),
                '#ff85d4',
                '#ffffff',
                1.6,
                'hive',
                1,
                1,
                false,
                30,
              );
              gz.homing = true;
              gz.isGazerSummon = true;
            }
          }
        }
      } else {
        e.vx *= 0.9;
        e.vy *= 0.9;
      }
      moveEnemyWithCollision(ctx, e, dt);
      continue;
    }

    // Scroll of the Veil: invisible Beholder breaks enemy target lock (foes wander aimlessly & cannot contact-hit!)
    if ((p.shadowVeilTimer ?? 0) > 0) {
      const wanderA = e.animTimer * 1.4 + e.id * 2.17;
      const wanderSpd = e.speed * speedMult * 0.35;
      e.vx += (Math.cos(wanderA) * wanderSpd - e.vx) * Math.min(1, dt * 3.5);
      e.vy += (Math.sin(wanderA) * wanderSpd - e.vy) * Math.min(1, dt * 3.5);
      e.telegraphTimer = Math.max(0, e.telegraphTimer - dt * 2);
      moveEnemyWithCollision(ctx, e, dt);
      continue;
    }

    const toPlayerAng = angleBetween(e.x, e.y, p.x, p.y);
    const dToPlayer = dist(e.x, e.y, p.x, p.y);

    if (e.isBoss) {
      updateBossAI(ctx, e, toPlayerAng, dToPlayer, speedMult, dt);
    } else if (e.isHero && e.heroState) {
      updateHeroAI(ctx, e, toPlayerAng, dToPlayer, speedMult, dt);
    } else {
      updateRegularEnemyAI(ctx, e, toPlayerAng, dToPlayer, speedMult, dt);
    }

    if (e.hp <= 0) {
      ctx.room.enemies.splice(i, 1);
      continue;
    }

    moveEnemyWithCollision(ctx, e, dt);

    // Contact damage with Beholder (skip while boss is airborne, Rogue vanished, or Mire Lurker submerged!)
    const airborne = Boolean(e.bossState && e.bossState.jumpHeight > 14);
    const vanished = Boolean(e.heroState && e.heroState.vanishTimer > 0);
    const submerged = e.submergeTimer > 0;
    if (!airborne && !vanished && !submerged && dist(e.x, e.y, p.x, p.y) < e.radius + p.radius - 2) {
      const heavyContact = e.kind === 'boss_ossuary' && e.bossState?.action === 'dashing';
      hitPlayer(ctx, heavyContact ? 2 : 1);
    }
  }
}

function updateRegularEnemyAI(
  ctx: CombatContext,
  e: Enemy,
  toPlayerAng: number,
  dToPlayer: number,
  speedMult: number,
  dt: number,
): void {
  const p = ctx.player;
  const blindWobble = e.blindTimer > 0 ? Math.sin(e.animTimer * 12) * 1.6 : 0;
  const spd = e.speed * speedMult;
  const fl = e.floorLevel;
  // Smooth capped late-depth cadence & bullet speed ramp so Depths V-VIII stay intense yet skill-dodgeable!
  const cadenceBoost = (1 + Math.min(6, fl - 1) * 0.08) * (e.champion === 'swift' ? 1.2 : 1);
  const bulletSpdScale = 1 + Math.min(6, fl - 1) * 0.055;

  if (e.kind === 'crawler') {
    const clearDirect = hasClearGroundedPath(ctx.room, e.x, e.y, p.x, p.y, e.radius);
    const chaseAng = clearDirect
      ? toPlayerAng + Math.sin(e.animTimer * 7 + e.id) * 0.24
      : getGroundedChaseAngle(ctx.room, e, p.x, p.y);
    const a = chaseAng + blindWobble;
    e.vx += (Math.cos(a) * spd - e.vx) * Math.min(1, dt * 6.5);
    e.vy += (Math.sin(a) * spd - e.vy) * Math.min(1, dt * 6.5);
    // Aggressive short lunge burst ONLY when corridor to player is clear!
    e.attackCooldown -= dt * cadenceBoost;
    if (e.attackCooldown <= 0 && dToPlayer < 95 && clearDirect) {
      e.attackCooldown = 1.9;
      e.vx = Math.cos(toPlayerAng) * (155 + fl * 12);
      e.vy = Math.sin(toPlayerAng) * (155 + fl * 12);
    }
  } else if (e.kind === 'bat') {
    const a = toPlayerAng + Math.sin(e.animTimer * 9 + e.id) * 0.65 + blindWobble;
    e.vx += (Math.cos(a) * spd - e.vx) * Math.min(1, dt * 5);
    e.vy += (Math.sin(a) * spd - e.vy) * Math.min(1, dt * 5);
    if (fl >= 3) {
      e.attackCooldown -= dt * cadenceBoost;
      if (e.attackCooldown <= 0 && dToPlayer < 165) {
        e.attackCooldown = 2.0;
        fireEnemyBolt(ctx, e.x, e.y, toPlayerAng + blindWobble, 136 * bulletSpdScale, '#ff5c4d', '#ffffff', 3.5);
      }
    }
  } else if (e.kind === 'bone_archer') {
    // Hooded Bone Archer: positions for clear LOS, freezes with crimson laser-sight, then fires fast bone arrow!
    const hasLos = hasClearProjectileLOS(ctx.room, e.x, e.y, p.x, p.y);
    if (e.telegraphTimer > 0) {
      e.vx *= 0.8;
      e.vy *= 0.8;
      e.telegraphTimer -= dt;
      // Track player smoothly during early draw, lock aim for the final 0.25s so dodging is crisp & fair!
      if (e.telegraphTimer > 0.25) {
        e.telegraphAngle = toPlayerAng + blindWobble;
      }
      if (e.telegraphTimer <= 0) {
        ctx.sound.playHeroCue('snipe');
        fireEnemyBolt(ctx, e.x, e.y, e.telegraphAngle, 208 * bulletSpdScale, '#ff684d', '#fff5dc', 3.6);
        if (fl >= 3) {
          fireEnemyBolt(ctx, e.x, e.y, e.telegraphAngle - 0.14, 190 * bulletSpdScale, '#ebe1cc', '#ffffff', 3.2);
          fireEnemyBolt(ctx, e.x, e.y, e.telegraphAngle + 0.14, 190 * bulletSpdScale, '#ebe1cc', '#ffffff', 3.2);
        }
      }
    } else {
      let moveAng: number;
      if (!hasLos || dToPlayer > 195) {
        moveAng = getGroundedChaseAngle(ctx.room, e, p.x, p.y) + blindWobble;
      } else {
        const desired = dToPlayer < 105 ? toPlayerAng + Math.PI : toPlayerAng + (e.id % 2 === 0 ? 1.25 : -1.25);
        moveAng = steerGroundedLocal(ctx.room, e, desired + blindWobble);
      }
      e.vx += (Math.cos(moveAng) * spd - e.vx) * Math.min(1, dt * 5.0);
      e.vy += (Math.sin(moveAng) * spd - e.vy) * Math.min(1, dt * 5.0);

      e.attackCooldown -= dt * speedMult * cadenceBoost;
      if (e.attackCooldown <= 0 && hasLos && dToPlayer <= 235) {
        e.telegraphTimer = 0.65;
        e.telegraphAngle = toPlayerAng + blindWobble;
        e.attackCooldown = Math.max(1.55, 2.2 - (fl - 1) * 0.1);
      }
    }
  } else if (e.kind === 'grave_wisp') {
    // Floating Grave Lantern Wisp: orbits a living ally to bless them with Haste; weaves & fires sparks if solo!
    let ally: Enemy | null = null;
    let bestAllyD = 260;
    for (const other of ctx.room.enemies) {
      if (other.hp <= 0 || other.id === e.id || other.kind === 'grave_wisp' || other.charmedTimer > 0) continue;
      const d = dist(e.x, e.y, other.x, other.y);
      if (d < bestAllyD) {
        bestAllyD = d;
        ally = other;
      }
    }
    e.attackCooldown -= dt * speedMult * cadenceBoost;
    if (ally) {
      const orbitA = e.animTimer * 2.4 + e.id;
      const tx = ally.x + Math.cos(orbitA) * 34;
      const ty = ally.y + Math.sin(orbitA) * 28;
      const toSpot = angleBetween(e.x, e.y, tx, ty);
      const dSpot = dist(e.x, e.y, tx, ty);
      const chaseSpd = dSpot > 12 ? spd : spd * 0.45;
      e.vx += (Math.cos(toSpot) * chaseSpd - e.vx) * Math.min(1, dt * 5.2);
      e.vy += (Math.sin(toSpot) * chaseSpd - e.vy) * Math.min(1, dt * 5.2);

      if (e.attackCooldown <= 0 && bestAllyD <= 88) {
        e.attackCooldown = 2.6;
        ally.hasteTimer = Math.max(ally.hasteTimer, 2.5);
        ctx.particles.spawnShockwave(ally.x, ally.y, 26, '#ffd459', 0.24);
        ctx.particles.spawnText(ally.x, ally.y - 16, 'HASTE!', '#ffe680', 0.65);
      }
    } else {
      const a = toPlayerAng + Math.sin(e.animTimer * 4.5 + e.id) * 0.55 + blindWobble;
      e.vx += (Math.cos(a) * spd * 0.9 - e.vx) * Math.min(1, dt * 4.5);
      e.vy += (Math.sin(a) * spd * 0.9 - e.vy) * Math.min(1, dt * 4.5);
      if (e.attackCooldown <= 0 && dToPlayer < 190) {
        e.attackCooldown = 1.65;
        fireEnemyBolt(ctx, e.x, e.y, toPlayerAng + blindWobble, 106 * bulletSpdScale, '#ffbe47', '#fff8cc', 3.8);
      }
    }
  } else if (e.kind === 'mire_lurker') {
    // Depth II Mire Lurker: submerges into a dark gliding puddle, telegraphs a splash ring, then bursts up with a 3-glob venom spread!
    if (e.submergeTimer > 0) {
      e.submergeTimer -= dt;
      const navAng = getGroundedChaseAngle(ctx.room, e, p.x, p.y) + blindWobble;
      const swimSpd = spd * 2.15;
      e.vx += (Math.cos(navAng) * swimSpd - e.vx) * Math.min(1, dt * 6.5);
      e.vy += (Math.sin(navAng) * swimSpd - e.vy) * Math.min(1, dt * 6.5);
      if (Math.random() < dt * 7) {
        ctx.particles.spawnBurst(e.x, e.y + 3, 2, '#7bf0d0', 8, 28, 0.14, 0.28, 2);
      }
      if (e.submergeTimer <= 0 || (e.submergeTimer < 0.8 && dToPlayer < 60)) {
        e.submergeTimer = 0;
        e.telegraphTimer = 0.42;
        e.telegraphAngle = toPlayerAng + blindWobble;
        e.vx *= 0.2;
        e.vy *= 0.2;
        ctx.particles.spawnShockwave(e.x, e.y + 2, 22, '#7bf0d0', 0.24);
      }
    } else if (e.telegraphTimer > 0) {
      e.vx *= 0.8;
      e.vy *= 0.8;
      e.telegraphTimer -= dt;
      if (e.telegraphTimer > 0.16) {
        e.telegraphAngle = toPlayerAng + blindWobble;
      }
      if (e.telegraphTimer <= 0) {
        ctx.sound.playHit(false);
        ctx.particles.spawnShockwave(e.x, e.y, 26, '#6ef57e', 0.24);
        ctx.particles.spawnBurst(e.x, e.y, 10, '#85ff96', 30, 88, 0.15, 0.34, 2);
        for (let k = -1; k <= 1; k++) {
          fireEnemyBolt(ctx, e.x, e.y, e.telegraphAngle + k * 0.26, 122 * bulletSpdScale, '#5ee66c', '#ecffd9', 4.0);
        }
        e.attackCooldown = Math.max(1.85, 2.5 - (fl - 1) * 0.1);
      }
    } else {
      const navAng = getGroundedChaseAngle(ctx.room, e, p.x, p.y) + blindWobble;
      e.vx += (Math.cos(navAng) * spd - e.vx) * Math.min(1, dt * 5.0);
      e.vy += (Math.sin(navAng) * spd - e.vy) * Math.min(1, dt * 5.0);
      e.attackCooldown -= dt * speedMult * cadenceBoost;
      if (e.attackCooldown <= 0 && dToPlayer < 235) {
        e.submergeTimer = 1.25;
        ctx.particles.spawnShockwave(e.x, e.y + 2, 20, '#42a3a6', 0.22);
        ctx.particles.spawnBurst(e.x, e.y, 8, '#87f0d4', 24, 72, 0.14, 0.3, 2);
      }
    }
  } else if (e.kind === 'shellback') {
    // Depth II Barnacle Shellback: armored crustacean brute that curls into a ricocheting spiked shell when hit rapidly or charging!
    if (e.shellTimer > 0) {
      e.shellTimer -= dt;
      e.shieldActive = true;
      const targetSpd = (168 + fl * 10) * speedMult;
      const curSpd = Math.hypot(e.vx, e.vy);
      if (curSpd < targetSpd * 0.78) {
        const a = curSpd > 8 ? Math.atan2(e.vy, e.vx) : toPlayerAng;
        e.vx = Math.cos(a) * targetSpd;
        e.vy = Math.sin(a) * targetSpd;
      }
      if (Math.random() < dt * 9) {
        ctx.particles.spawnBurst(e.x, e.y + 4, 1, '#a6e8dc', 10, 32, 0.1, 0.22, 2);
      }
      if (e.shellTimer <= 0) {
        e.shieldActive = false;
        e.shellHits = 0;
        e.vx *= 0.35;
        e.vy *= 0.35;
        e.attackCooldown = 2.55;
      }
    } else {
      const clearDirect = hasClearGroundedPath(ctx.room, e.x, e.y, p.x, p.y, e.radius);
      const navAng = clearDirect ? toPlayerAng : getGroundedChaseAngle(ctx.room, e, p.x, p.y);
      e.vx += (Math.cos(navAng + blindWobble) * spd - e.vx) * Math.min(1, dt * 4.8);
      e.vy += (Math.sin(navAng + blindWobble) * spd - e.vy) * Math.min(1, dt * 4.8);
      e.attackCooldown -= dt * speedMult * cadenceBoost;
      if (e.shellHits >= 3 || (e.attackCooldown <= 0 && dToPlayer < 165 && clearDirect)) {
        e.shellTimer = 2.15;
        e.shieldActive = true;
        e.shellHits = 0;
        const spinSpd = (172 + fl * 10) * speedMult;
        e.vx = Math.cos(toPlayerAng + blindWobble) * spinSpd;
        e.vy = Math.sin(toPlayerAng + blindWobble) * spinSpd;
        ctx.sound.playShieldBlock(false);
        ctx.particles.spawnShockwave(e.x, e.y, 24, '#87f0d4', 0.22);
        ctx.particles.spawnText(e.x, e.y - 16, 'SHELL SPIN!', '#a6e8dc', 0.65);
      }
    }
  } else if (e.kind === 'alchemist') {
    // Depth III Flask Alchemist: stays near cover at medium range & lobs parabolic volatile fire/acid flasks over obstacles!
    if (e.telegraphTimer > 0) {
      e.vx *= 0.82;
      e.vy *= 0.82;
      e.telegraphTimer -= dt;
      if (e.telegraphTimer <= 0) {
        const poolKind: 'napalm' | 'slime' = e.phase % 2 === 0 ? 'napalm' : 'slime';
        e.phase += 1;
        ctx.sound.playHit(false);
        const leadX = p.x + p.vx * 0.22 + (e.blindTimer > 0 ? ctx.rng.range(-40, 40) : 0);
        const leadY = p.y + p.vy * 0.22 + (e.blindTimer > 0 ? ctx.rng.range(-40, 40) : 0);
        fireEnemyAcidLob(ctx, e.x, e.y - 6, leadX, leadY, poolKind);
        if (fl >= 4) {
          fireEnemyAcidLob(ctx, e.x, e.y - 6, leadX + ctx.rng.range(-36, 36), leadY + ctx.rng.range(-36, 36), poolKind);
        }
        e.attackCooldown = Math.max(1.75, 2.35 - (fl - 3) * 0.1);
      }
    } else {
      let moveAng: number;
      if (dToPlayer > 195) {
        moveAng = getGroundedChaseAngle(ctx.room, e, p.x, p.y) + blindWobble;
      } else {
        const desired = dToPlayer < 95 ? toPlayerAng + Math.PI : toPlayerAng + (e.id % 2 === 0 ? 1.35 : -1.35);
        moveAng = steerGroundedLocal(ctx.room, e, desired + blindWobble);
      }
      e.vx += (Math.cos(moveAng) * spd - e.vx) * Math.min(1, dt * 4.8);
      e.vy += (Math.sin(moveAng) * spd - e.vy) * Math.min(1, dt * 4.8);
      e.attackCooldown -= dt * speedMult * cadenceBoost;
      if (e.attackCooldown <= 0 && dToPlayer < 240) {
        e.telegraphTimer = 0.44;
        e.telegraphAngle = toPlayerAng;
      }
    }
  } else if (e.kind === 'automaton') {
    // Depth III Brass Automaton: marches relentlessly, telegraphs a crisp cyan sightline, then sweeps a chest laser!
    if (e.beamActiveTimer > 0) {
      e.vx *= 0.8;
      e.vy *= 0.8;
      e.beamActiveTimer -= dt;
      const sweepDir = e.id % 2 === 0 ? 1 : -1;
      e.beamAngle += sweepDir * 0.56 * dt;
      const end = raycastBeam(ctx, e.x, e.y - 1, e.beamAngle, 265, false);
      ctx.beams.push({
        x1: e.x,
        y1: e.y - 1,
        x2: end.x,
        y2: end.y,
        color: '#5ce1ff',
        coreColor: '#ffffff',
        width: 4.5,
        life: 0.06,
        maxLife: 0.06,
        hostile: true,
      });
      const seg = pointToSegmentDistSq(p.x, p.y, e.x, e.y - 1, end.x, end.y);
      if (seg.distSq <= (p.radius + 4) * (p.radius + 4)) {
        hitPlayer(ctx, 1);
      }
      if (e.beamActiveTimer <= 0) {
        e.attackCooldown = Math.max(1.9, 2.45 - (fl - 3) * 0.12);
      }
    } else if (e.telegraphTimer > 0) {
      e.vx *= 0.8;
      e.vy *= 0.8;
      e.telegraphTimer -= dt;
      if (e.telegraphTimer > 0.24) {
        e.telegraphAngle = toPlayerAng + blindWobble;
      }
      if (e.telegraphTimer <= 0) {
        const sweepDir = e.id % 2 === 0 ? 1 : -1;
        e.beamAngle = e.telegraphAngle - sweepDir * 0.2;
        e.beamActiveTimer = 0.72;
        ctx.sound.playCentralEye();
        ctx.particles.spawnShockwave(e.x, e.y - 1, 20, '#5ce1ff', 0.2);
      }
    } else {
      const hasLos = hasClearProjectileLOS(ctx.room, e.x, e.y, p.x, p.y);
      const navAng = getGroundedChaseAngle(ctx.room, e, p.x, p.y) + blindWobble;
      e.vx += (Math.cos(navAng) * spd - e.vx) * Math.min(1, dt * 4.2);
      e.vy += (Math.sin(navAng) * spd - e.vy) * Math.min(1, dt * 4.2);
      e.attackCooldown -= dt * speedMult * cadenceBoost;
      if (e.attackCooldown <= 0 && hasLos && dToPlayer <= 230) {
        e.telegraphTimer = 0.65;
        e.telegraphAngle = toPlayerAng + blindWobble;
        ctx.particles.spawnText(e.x, e.y - 18, 'AETHER BEAM!', '#8cf2ff', 0.55);
      }
    }
  } else if (e.kind === 'oculus_drone') {
    // Malakor's Phase II Clockwork Oculus Drone: orbits smoothly around Malakor and fires twin cyan bolts!
    const master = ctx.room.enemies.find((o) => o.kind === 'boss_malakor' && o.hp > 0);
    const anchorX = master ? master.x : p.x;
    const anchorY = master ? master.y : p.y;
    const orbitR = master ? 64 : 84;
    const oa = e.animTimer * 2.1 + e.id;
    const tx = anchorX + Math.cos(oa) * orbitR;
    const ty = anchorY + Math.sin(oa) * (orbitR * 0.75);
    const toSpot = angleBetween(e.x, e.y, tx, ty);
    e.vx += (Math.cos(toSpot) * spd * 1.45 - e.vx) * Math.min(1, dt * 5.2);
    e.vy += (Math.sin(toSpot) * spd * 1.45 - e.vy) * Math.min(1, dt * 5.2);

    e.attackCooldown -= dt * speedMult;
    if (e.attackCooldown <= 0) {
      e.attackCooldown = 1.65;
      fireEnemyBolt(ctx, e.x, e.y, toPlayerAng - 0.1 + blindWobble, 148, '#5ce1ff', '#ffffff', 3.6);
      fireEnemyBolt(ctx, e.x, e.y, toPlayerAng + 0.1 + blindWobble, 148, '#5ce1ff', '#ffffff', 3.6);
    }
  } else if (e.kind === 'cinder_gargoyle') {
    // Depth IV Cinder Gargoyle: swoops across molten chasms in curved dives leaving burning ember trails!
    const bank = Math.sin(e.animTimer * 3.8 + e.id) * 0.72;
    const swoopAng = toPlayerAng + bank + blindWobble;
    e.vx += (Math.cos(swoopAng) * spd - e.vx) * Math.min(1, dt * 4.5);
    e.vy += (Math.sin(swoopAng) * spd - e.vy) * Math.min(1, dt * 4.5);

    // Leave occasional drifting fire embers during swift dives!
    if (Math.hypot(e.vx, e.vy) > spd * 0.95 && Math.floor((e.animTimer - dt) / 0.42) !== Math.floor(e.animTimer / 0.42)) {
      fireEnemyBolt(ctx, e.x, e.y, swoopAng + Math.PI, 18, '#ff7726', '#fff29e', 3.2, undefined, false, 0, 0.9);
      ctx.particles.spawnBurst(e.x, e.y, 3, '#ff8533', 10, 35, 0.14, 0.3, 2);
    }
    e.attackCooldown -= dt * speedMult * cadenceBoost;
    if (e.attackCooldown <= 0 && dToPlayer < 215) {
      e.attackCooldown = 1.9;
      // Curved swoop lunge + fiery cinder dart!
      e.vx = Math.cos(toPlayerAng + (e.id % 2 === 0 ? 0.32 : -0.32)) * (spd * 1.9);
      e.vy = Math.sin(toPlayerAng + (e.id % 2 === 0 ? 0.32 : -0.32)) * (spd * 1.9);
      fireEnemyBolt(ctx, e.x, e.y, toPlayerAng + blindWobble, 146 * bulletSpdScale, '#ff5e1f', '#fff5bd', 3.8);
    }
  } else if (e.kind === 'slag_juggernaut') {
    // Depth IV Slag Juggernaut: hulking volcanic golem marching relentlessly + close-range molten shock-stomp!
    if (e.telegraphTimer > 0) {
      e.vx *= 0.75;
      e.vy *= 0.75;
      e.telegraphTimer -= dt;
      if (e.telegraphTimer <= 0) {
        ctx.shake = Math.max(ctx.shake, 3.5);
        ctx.sound.playHit(true);
        ctx.particles.spawnShockwave(e.x, e.y, 44, '#ff6a1f', 0.25);
        ctx.particles.spawnBurst(e.x, e.y, 10, '#ffaa33', 28, 88, 0.16, 0.36, 2);
        for (let k = 0; k < 6; k++) {
          fireEnemyBolt(ctx, e.x, e.y, (k / 6) * Math.PI * 2 + e.animTimer * 0.4, 108 * bulletSpdScale, '#ff6a1f', '#fff29e', 4.2);
        }
        e.attackCooldown = 2.35;
      }
    } else {
      const navAng = getGroundedChaseAngle(ctx.room, e, p.x, p.y) + blindWobble;
      e.vx += (Math.cos(navAng) * spd - e.vx) * Math.min(1, dt * 3.8);
      e.vy += (Math.sin(navAng) * spd - e.vy) * Math.min(1, dt * 3.8);
      e.attackCooldown -= dt * speedMult * cadenceBoost;
      if (e.attackCooldown <= 0 && dToPlayer < 135) {
        e.telegraphTimer = 0.48;
      }
    }
  } else if (e.kind === 'censer_priest') {
    // Depth IV Ashen Censer-Priest: keeps medium range and swings flaming censer launching slow weaveable fire rings!
    if (e.telegraphTimer > 0) {
      e.vx *= 0.8;
      e.vy *= 0.8;
      e.telegraphTimer -= dt;
      if (e.telegraphTimer <= 0) {
        ctx.sound.playHit(false);
        ctx.particles.spawnShockwave(e.x, e.y, 28, '#ff8533', 0.22);
        const bolts = 10;
        for (let k = 0; k < bolts; k++) {
          const a = (k / bolts) * Math.PI * 2 + e.telegraphAngle;
          fireEnemyBolt(ctx, e.x, e.y, a, 86 * bulletSpdScale, '#ff8533', '#fff5bd', 4.2);
        }
        e.attackCooldown = Math.max(1.85, 2.35 - (fl - 4) * 0.1);
      }
    } else {
      let moveAng: number;
      if (dToPlayer > 185) {
        moveAng = getGroundedChaseAngle(ctx.room, e, p.x, p.y) + blindWobble;
      } else {
        const desired = dToPlayer < 95 ? toPlayerAng + Math.PI : toPlayerAng + (e.id % 2 === 0 ? 1.2 : -1.2);
        moveAng = steerGroundedLocal(ctx.room, e, desired + blindWobble);
      }
      e.vx += (Math.cos(moveAng) * spd - e.vx) * Math.min(1, dt * 4.5);
      e.vy += (Math.sin(moveAng) * spd - e.vy) * Math.min(1, dt * 4.5);
      e.attackCooldown -= dt * speedMult * cadenceBoost;
      if (e.attackCooldown <= 0 && dToPlayer < 230) {
        e.telegraphTimer = 0.5;
        e.telegraphAngle = toPlayerAng;
      }
    }
  } else if (e.kind === 'rime_specter') {
    // Depth V Rime Specter: translucent frost-banshee gliding over ice/prisms firing 3-shard crescent frost waves!
    const swoop = toPlayerAng + Math.sin(e.animTimer * 3.4 + e.id) * 0.65 + blindWobble;
    e.vx += (Math.cos(swoop) * spd - e.vx) * Math.min(1, dt * 4.6);
    e.vy += (Math.sin(swoop) * spd - e.vy) * Math.min(1, dt * 4.6);
    e.attackCooldown -= dt * speedMult * cadenceBoost;
    if (e.attackCooldown <= 0 && dToPlayer < 240) {
      e.attackCooldown = 1.95;
      for (let k = -1; k <= 1; k++) {
        fireEnemyBolt(ctx, e.x, e.y, toPlayerAng + k * 0.24 + blindWobble, 144 * bulletSpdScale, '#80f5ff', '#ffffff', 4.0);
      }
      ctx.particles.spawnBurst(e.x, e.y, 6, '#c4fbff', 22, 65, 0.14, 0.3, 2);
    }
  } else if (e.kind === 'glacier_sentinel') {
    // Depth V Glacier Sentinel: faceted crystal knight with reflective ice shield lunging smoothly across ice!
    const clearDirect = hasClearGroundedPath(ctx.room, e.x, e.y, p.x, p.y, e.radius);
    const navAng = clearDirect ? toPlayerAng : getGroundedChaseAngle(ctx.room, e, p.x, p.y);
    e.vx += (Math.cos(navAng + blindWobble) * spd - e.vx) * Math.min(1, dt * 4.4);
    e.vy += (Math.sin(navAng + blindWobble) * spd - e.vy) * Math.min(1, dt * 4.4);
    e.attackCooldown -= dt * speedMult * cadenceBoost;
    if (e.attackCooldown <= 0 && dToPlayer < 165 && clearDirect) {
      e.attackCooldown = 1.8;
      e.vx = Math.cos(toPlayerAng) * (186 + (fl - 4) * 10);
      e.vy = Math.sin(toPlayerAng) * (186 + (fl - 4) * 10);
      ctx.particles.spawnBurst(e.x, e.y, 6, '#a8f2ff', 24, 70, 0.14, 0.3, 2);
    }
  } else if (e.kind === 'frost_weaver') {
    // Depth V Frost Weaver: conjures telegraphed crystalline snowflake runes directly under the player's feet!
    if (e.telegraphTimer > 0) {
      e.telegraphTimer = Math.max(0, e.telegraphTimer - dt);
    }
    if (e.runeTimer && e.runeTimer > 0) {
      e.runeTimer -= dt;
      if (e.runeTimer <= 0 && e.runeX !== undefined && e.runeY !== undefined) {
        const rx = e.runeX;
        const ry = e.runeY;
        ctx.sound.playHit(true);
        ctx.particles.spawnShockwave(rx, ry, 34, '#80f5ff', 0.25);
        ctx.particles.spawnBurst(rx, ry, 14, '#d9fcff', 35, 110, 0.16, 0.38, 2);
        for (let k = 0; k < 6; k++) {
          fireEnemyBolt(ctx, rx, ry, (k / 6) * Math.PI * 2, 118 * bulletSpdScale, '#80f5ff', '#ffffff', 3.6, undefined, false, 0, 0.55);
        }
        if (dist(rx, ry, p.x, p.y) <= 25 + p.radius * 0.5) {
          hitPlayer(ctx, 1);
        }
        e.runeX = undefined;
        e.runeY = undefined;
      }
    }
    let moveAng: number;
    if (dToPlayer > 195) {
      moveAng = getGroundedChaseAngle(ctx.room, e, p.x, p.y) + blindWobble;
    } else {
      const desired = dToPlayer < 105 ? toPlayerAng + Math.PI : toPlayerAng + (e.id % 2 === 0 ? 1.25 : -1.25);
      moveAng = steerGroundedLocal(ctx.room, e, desired + blindWobble);
    }
    e.vx += (Math.cos(moveAng) * spd - e.vx) * Math.min(1, dt * 4.5);
    e.vy += (Math.sin(moveAng) * spd - e.vy) * Math.min(1, dt * 4.5);
    e.attackCooldown -= dt * speedMult * cadenceBoost;
    if (e.attackCooldown <= 0 && (!e.runeTimer || e.runeTimer <= 0) && dToPlayer < 250) {
      e.attackCooldown = 2.4;
      e.telegraphTimer = 0.55;
      e.runeX = p.x + (e.blindTimer > 0 ? ctx.rng.range(-44, 44) : 0);
      e.runeY = p.y + (e.blindTimer > 0 ? ctx.rng.range(-44, 44) : 0);
      e.runeTimer = 0.85;
      ctx.particles.spawnShockwave(e.runeX, e.runeY, 22, '#a8f2ff', 0.22);
    }
  } else if (e.kind === 'ice_mirror') {
    // Velora's Floating Frost Mirror: hovers in Phase I, slowly orbits Velora in Phase II!
    const velora = ctx.room.enemies.find((o) => o.kind === 'boss_velora' && o.hp > 0);
    if (velora && velora.phase >= 2) {
      const orbitA = e.animTimer * 0.85 + e.id * 2.1;
      const tx = velora.x + Math.cos(orbitA) * 86;
      const ty = velora.y + Math.sin(orbitA) * 64;
      const toSpot = angleBetween(e.x, e.y, tx, ty);
      e.vx += (Math.cos(toSpot) * 56 - e.vx) * Math.min(1, dt * 4);
      e.vy += (Math.sin(toSpot) * 56 - e.vy) * Math.min(1, dt * 4);
    } else {
      e.vx *= 0.86;
      e.vy *= 0.86;
    }
  } else if (e.kind === 'spore_husk') {
    // Depth VI Spore Husk: sprints aggressively at the Beholder and swells to burst in an 8-way toxic spore ring!
    if (e.telegraphTimer > 0) {
      e.vx *= 0.8;
      e.vy *= 0.8;
      e.telegraphTimer -= dt;
      if (e.telegraphTimer <= 0) {
        // Trigger clean volatile detonation via damageEnemy so onEnemyKilled fires the 8-way spore ring + cloud!
        damageEnemy(ctx, e, e.hp + 999, '#a3ff57', toPlayerAng, 0);
      }
    } else {
      const navAng = getGroundedChaseAngle(ctx.room, e, p.x, p.y) + blindWobble;
      const rushSpd = spd * (dToPlayer < 95 ? 1.18 : 1.0);
      e.vx += (Math.cos(navAng) * rushSpd - e.vx) * Math.min(1, dt * 5.6);
      e.vy += (Math.sin(navAng) * rushSpd - e.vy) * Math.min(1, dt * 5.6);
      if (dToPlayer <= 34) {
        e.telegraphTimer = 0.42;
        ctx.particles.spawnShockwave(e.x, e.y, 26, '#f576d1', 0.25);
        ctx.particles.spawnText(e.x, e.y - 16, 'RUPTURING!', '#d9ff8c', 0.5);
      }
    }
  } else if (e.kind === 'mind_leech') {
    // Depth VI Mind-Leech Maw: glides to close-mid range and latches an elastic psychic tether slowing the Beholder!
    const desiredAng =
      dToPlayer > 78
        ? toPlayerAng + Math.sin(e.animTimer * 3.2 + e.id) * 0.45
        : toPlayerAng + (e.id % 2 === 0 ? 1.15 : -1.15);
    e.vx += (Math.cos(desiredAng + blindWobble) * spd - e.vx) * Math.min(1, dt * 4.8);
    e.vy += (Math.sin(desiredAng + blindWobble) * spd - e.vy) * Math.min(1, dt * 4.8);

    if (dToPlayer <= 108 && e.blindTimer <= 0) {
      e.tetherActive = true;
      p.tetherSlowTimer = Math.max(p.tetherSlowTimer ?? 0, 0.22);
      e.attackCooldown -= dt * speedMult * cadenceBoost;
      if (e.attackCooldown <= 0) {
        e.attackCooldown = 1.45;
        ctx.particles.spawnBurst((e.x + p.x) * 0.5, (e.y + p.y) * 0.5, 5, '#f576d1', 15, 55, 0.14, 0.3, 2);
        fireEnemyBolt(ctx, e.x, e.y, toPlayerAng - 0.18 + blindWobble, 134 * bulletSpdScale, '#e65cb8', '#ffe6fa', 3.6);
        fireEnemyBolt(ctx, e.x, e.y, toPlayerAng + 0.18 + blindWobble, 134 * bulletSpdScale, '#e65cb8', '#ffe6fa', 3.6);
      }
    } else {
      e.attackCooldown = Math.max(0.45, e.attackCooldown - dt * 0.5);
    }
  } else if (e.kind === 'fungal_shaman') {
    // Depth VI Mycelial Shaman: channels healing spore pulses to nearby monsters & plants fresh Volatile Spore Bulbs!
    let moveAng: number;
    if (dToPlayer > 195) {
      moveAng = getGroundedChaseAngle(ctx.room, e, p.x, p.y) + blindWobble;
    } else {
      const desired = dToPlayer < 105 ? toPlayerAng + Math.PI : toPlayerAng + (e.id % 2 === 0 ? 1.3 : -1.3);
      moveAng = steerGroundedLocal(ctx.room, e, desired + blindWobble);
    }
    e.vx += (Math.cos(moveAng) * spd - e.vx) * Math.min(1, dt * 4.5);
    e.vy += (Math.sin(moveAng) * spd - e.vy) * Math.min(1, dt * 4.5);

    e.attackCooldown -= dt * speedMult * cadenceBoost;
    if (e.attackCooldown <= 0) {
      e.phase += 1;
      if (e.phase % 3 === 1) {
        // Channel healing spore wave to nearby allies!
        e.healPulseTimer = 0.72;
        e.attackCooldown = 2.35;
        ctx.particles.spawnShockwave(e.x, e.y, 115, '#a3ff57', 0.42);
        let healedAny = false;
        for (const ally of ctx.room.enemies) {
          if (ally.hp <= 0 || ally.id === e.id || ally.isBoss) continue;
          if (dist(e.x, e.y, ally.x, ally.y) <= 120) {
            const heal = Math.max(4, Math.round(ally.maxHp * 0.15));
            ally.hp = Math.min(ally.maxHp, ally.hp + heal);
            ctx.particles.spawnBurst(ally.x, ally.y, 5, '#b2ff59', 15, 50, 0.16, 0.36, 2);
            healedAny = true;
          }
        }
        if (healedAny) {
          ctx.particles.spawnText(e.x, e.y - 18, 'SPORE MEND!', '#b2ff59', 0.72);
        }
      } else if (e.phase % 3 === 2) {
        // Plant a fresh Volatile Spore Bulb on a nearby clear floor tile (cap 5 bulbs per room)!
        e.attackCooldown = 2.25;
        let bulbCount = 0;
        for (let r = 0; r < ROOM_ROWS; r++) {
          for (let c = 0; c < ROOM_COLS; c++) {
            if (ctx.room.tiles[r][c] === 'spore_bulb') bulbCount++;
          }
        }
        if (bulbCount < 5) {
          const sc = Math.floor((e.x - ROOM_OFFSET_X) / TILE_SIZE);
          const sr = Math.floor((e.y - ROOM_OFFSET_Y) / TILE_SIZE);
          const offsets: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]];
          for (const [dc, dr] of offsets) {
            const nc = sc + dc;
            const nr = sr + dr;
            if (nc >= 1 && nc <= ROOM_COLS - 2 && nr >= 1 && nr <= ROOM_ROWS - 2) {
              const t = ctx.room.tiles[nr][nc];
              if (t === 'floor' || t === 'mycelium') {
                const bx = ROOM_OFFSET_X + nc * TILE_SIZE + TILE_SIZE / 2;
                const by = ROOM_OFFSET_Y + nr * TILE_SIZE + TILE_SIZE / 2;
                if (dist(bx, by, p.x, p.y) > 40) {
                  ctx.room.tiles[nr][nc] = 'spore_bulb';
                  ctx.particles.spawnShockwave(bx, by, 22, '#f576d1', 0.25);
                  ctx.particles.spawnText(bx, by - 14, 'SPORE BULB!', '#f576d1', 0.65);
                  break;
                }
              }
            }
          }
        }
        fireEnemyBolt(ctx, e.x, e.y, toPlayerAng + blindWobble, 118 * bulletSpdScale, '#e65cb8', '#ffe6fa', 4.2);
      } else {
        // Triple curving spore fan
        e.attackCooldown = 2.05;
        for (let k = -1; k <= 1; k++) {
          fireEnemyBolt(ctx, e.x, e.y, toPlayerAng + k * 0.25 + blindWobble, 116 * bulletSpdScale, k === 0 ? '#a3ff57' : '#e65cb8', '#f7ffd9', 4.0);
        }
      }
    }
  } else if (e.kind === 'spore_stalk') {
    // Depth VI Xylos's Rooted Spore Stalk Turret: stationary organic eye firing alternating 6-way spore rings!
    e.vx = 0;
    e.vy = 0;
    if (e.telegraphTimer > 0) {
      e.telegraphTimer -= dt;
      if (e.telegraphTimer <= 0) {
        const ring = 6;
        const offset = (e.phase % 2) * (Math.PI / ring);
        e.phase += 1;
        ctx.particles.spawnShockwave(e.x, e.y, 24, '#f576d1', 0.2);
        for (let k = 0; k < ring; k++) {
          const a = (k / ring) * Math.PI * 2 + offset;
          fireEnemyBolt(ctx, e.x, e.y - 4, a, 102 * bulletSpdScale, e.phase % 2 === 0 ? '#a3ff57' : '#f576d1', '#ffffff', 3.8);
        }
        e.attackCooldown = 2.05;
      }
    } else {
      e.attackCooldown -= dt * speedMult;
      if (e.attackCooldown <= 0) {
        e.telegraphTimer = 0.44;
      }
    }
  } else if (e.kind === 'chronomancer') {
    // Depth VII Chronomancer: casts delayed time-freeze gold bolts & hastes nearby allies!
    let moveAng: number;
    if (dToPlayer > 205) {
      moveAng = getGroundedChaseAngle(ctx.room, e, p.x, p.y) + blindWobble;
    } else {
      const desired = dToPlayer < 105 ? toPlayerAng + Math.PI : toPlayerAng + (e.id % 2 === 0 ? 1.25 : -1.25);
      moveAng = steerGroundedLocal(ctx.room, e, desired + blindWobble);
    }
    e.vx += (Math.cos(moveAng) * spd - e.vx) * Math.min(1, dt * 4.5);
    e.vy += (Math.sin(moveAng) * spd - e.vy) * Math.min(1, dt * 4.5);

    e.attackCooldown -= dt * speedMult * cadenceBoost;
    if (e.telegraphTimer > 0) {
      e.telegraphTimer -= dt;
      if (e.telegraphTimer <= 0) {
        e.phase += 1;
        if (e.phase % 3 === 0) {
          // Cast Temporal Haste onto a nearby non-hasted ally!
          let target: Enemy | null = null;
          let bestD = 180;
          for (const ally of ctx.room.enemies) {
            if (ally.hp <= 0 || ally.id === e.id || ally.isBoss || ally.hasteTimer > 1) continue;
            const d = dist(e.x, e.y, ally.x, ally.y);
            if (d < bestD) {
              bestD = d;
              target = ally;
            }
          }
          if (target) {
            target.hasteTimer = 4.2;
            ctx.particles.spawnShockwave(target.x, target.y, 26, '#ffe382', 0.25);
            ctx.particles.spawnText(target.x, target.y - 16, 'TEMPORAL HASTE!', '#ffe382', 0.72);
          }
        }
        // Cast 3 golden time-freeze fan bolts!
        for (let k = -1; k <= 1; k++) {
          fireTimeFreezeBolt(ctx, e.x, e.y - 4, toPlayerAng + k * 0.42 + blindWobble, 148 * bulletSpdScale);
        }
        ctx.particles.spawnShockwave(e.x, e.y, 24, '#ffe382', 0.2);
        e.attackCooldown = 2.25;
      }
    } else if (e.attackCooldown <= 0 && dToPlayer < 250) {
      e.telegraphTimer = 0.44;
      e.telegraphAngle = toPlayerAng;
    }
  } else if (e.kind === 'prismatic_phantom') {
    // Depth VII Prismatic Phantom: shifting flying mirror-clone firing 1-bounce prism laser darts!
    const swoop = toPlayerAng + Math.sin(e.animTimer * 3.8 + e.id) * 0.75 + blindWobble;
    e.vx += (Math.cos(swoop) * spd - e.vx) * Math.min(1, dt * 4.8);
    e.vy += (Math.sin(swoop) * spd - e.vy) * Math.min(1, dt * 4.8);

    e.attackCooldown -= dt * speedMult * cadenceBoost;
    if (e.attackCooldown <= 0 && dToPlayer < 250) {
      e.attackCooldown = 1.75;
      for (let k = -1; k <= 1; k += 2) {
        fireEnemyBolt(ctx, e.x, e.y, toPlayerAng + k * 0.2 + blindWobble, 162 * bulletSpdScale, '#d996ff', '#ffffff', 3.6, undefined, false, 1);
      }
      ctx.particles.spawnBurst(e.x, e.y, 6, '#9ce8ff', 22, 70, 0.12, 0.28, 2);
    }
  } else if (e.kind === 'elder_gazer') {
    // Depth VII Elder Gazer: 3-stalk mini Beholder rival orbiting while firing tri-color stalk bolts & 3-arm mini-beams!
    const orbit = toPlayerAng + (e.id % 2 === 0 ? 1 : -1) * Math.PI * 0.42 + blindWobble;
    e.vx += (Math.cos(orbit) * spd - e.vx) * Math.min(1, dt * 4.4);
    e.vy += (Math.sin(orbit) * spd - e.vy) * Math.min(1, dt * 4.4);

    if (e.beamActiveTimer > 0) {
      e.beamActiveTimer -= dt;
      e.beamAngle += (e.id % 2 === 0 ? 1 : -1) * 1.15 * dt;
      const stalkCols = ['#9ce8ff', '#ffe382', '#d996ff'];
      for (let arm = 0; arm < 3; arm++) {
        const a = e.beamAngle + (arm * Math.PI * 2) / 3;
        const end = raycastBeam(ctx, e.x, e.y - 2, a, 128, false);
        ctx.beams.push({
          x1: e.x,
          y1: e.y - 2,
          x2: end.x,
          y2: end.y,
          color: stalkCols[arm],
          coreColor: '#ffffff',
          width: 3.5,
          life: 0.06,
          maxLife: 0.06,
          hostile: true,
        });
        const seg = pointToSegmentDistSq(p.x, p.y, e.x, e.y - 2, end.x, end.y);
        if (seg.distSq <= (p.radius + 3) * (p.radius + 3)) {
          hitPlayer(ctx, 1);
        }
      }
      if (e.beamActiveTimer <= 0) {
        e.attackCooldown = 1.95;
      }
    } else if (e.telegraphTimer > 0) {
      e.telegraphTimer -= dt;
      if (e.telegraphTimer <= 0) {
        e.beamAngle = toPlayerAng;
        e.beamActiveTimer = 0.68;
        ctx.sound.playCentralEye();
      }
    } else {
      e.attackCooldown -= dt * speedMult * cadenceBoost;
      if (e.attackCooldown <= 0) {
        e.phase += 1;
        if (e.phase % 2 === 0 && dToPlayer < 165) {
          e.telegraphTimer = 0.56;
          e.telegraphAngle = toPlayerAng;
          ctx.particles.spawnText(e.x, e.y - 18, 'TRI-GAZE!', '#ffe382', 0.58);
        } else {
          e.attackCooldown = 1.6;
          const cols = ['#9ce8ff', '#ffe382', '#d996ff'];
          for (let k = -1; k <= 1; k++) {
            fireEnemyBolt(ctx, e.x, e.y - 2, toPlayerAng + k * 0.22 + blindWobble, 152 * bulletSpdScale, cols[k + 1], '#ffffff', 3.8);
          }
        }
      }
    }
  } else if (e.kind === 'star_node') {
    // Astraeos's Floating Constellation Star Node: hovers steadily linking into golden laser walls!
    e.vx = 0;
    e.vy = 0;
  } else if (e.kind === 'tyrant_knight') {
    // Depth VIII Tyrant Dread-Knight: armored imperial zealot that cleave-dashes & unleashes a 3-way blood-blade wave!
    if (e.telegraphTimer > 0) {
      e.vx *= 0.78;
      e.vy *= 0.78;
      e.telegraphTimer -= dt;
      if (e.telegraphTimer <= 0) {
        const dashAng = e.telegraphAngle + blindWobble;
        e.vx = Math.cos(dashAng) * 215;
        e.vy = Math.sin(dashAng) * 215;
        ctx.sound.playHit(true);
        ctx.particles.spawnShockwave(e.x, e.y, 32, '#ff3b4f', 0.22);
        for (let k = -1; k <= 1; k++) {
          fireEnemyBolt(ctx, e.x, e.y, dashAng + k * 0.22, 168 * bulletSpdScale, '#ff3849', '#ffe066', 4.4);
        }
        e.attackCooldown = 1.9;
      }
    } else {
      const clearDirect = hasClearGroundedPath(ctx.room, e.x, e.y, p.x, p.y, e.radius);
      const navAng = clearDirect ? toPlayerAng : getGroundedChaseAngle(ctx.room, e, p.x, p.y);
      e.vx += (Math.cos(navAng + blindWobble) * spd - e.vx) * Math.min(1, dt * 4.8);
      e.vy += (Math.sin(navAng + blindWobble) * spd - e.vy) * Math.min(1, dt * 4.8);
      e.attackCooldown -= dt * speedMult * cadenceBoost;
      if (e.attackCooldown <= 0 && dToPlayer < 175 && clearDirect) {
        e.telegraphTimer = 0.44;
        e.telegraphAngle = toPlayerAng;
        ctx.particles.spawnText(e.x, e.y - 18, 'DREAD CLEAVE!', '#ff6b78', 0.58);
      }
    }
  } else if (e.kind === 'death_kiss') {
    // Depth VIII Death Kiss: vampiric beholder-kin orbiting & firing blood-draining crimson orbs that heal it on hit!
    const orbit = toPlayerAng + (e.id % 2 === 0 ? 1 : -1) * Math.PI * 0.4 + Math.sin(e.animTimer * 3.2) * 0.35 + blindWobble;
    e.vx += (Math.cos(orbit) * spd - e.vx) * Math.min(1, dt * 4.6);
    e.vy += (Math.sin(orbit) * spd - e.vy) * Math.min(1, dt * 4.6);
    e.attackCooldown -= dt * speedMult * cadenceBoost;
    if (e.attackCooldown <= 0 && dToPlayer < 245) {
      e.attackCooldown = 1.75;
      for (let k = -1; k <= 1; k++) {
        fireVampiricBolt(ctx, e.x, e.y, toPlayerAng + k * 0.2 + blindWobble, 146 * bulletSpdScale, e.id);
      }
      ctx.particles.spawnBurst(e.x, e.y, 6, '#d91e36', 20, 68, 0.14, 0.3, 2);
    }
  } else if (e.kind === 'void_herald') {
    // Depth VIII Void Herald: levitating prophet tearing open mini void rifts near the Beholder that spit 3-orb volleys!
    const desired = dToPlayer < 110 ? toPlayerAng + Math.PI : toPlayerAng + (e.id % 2 === 0 ? 1.25 : -1.25);
    e.vx += (Math.cos(desired + blindWobble) * spd - e.vx) * Math.min(1, dt * 4.5);
    e.vy += (Math.sin(desired + blindWobble) * spd - e.vy) * Math.min(1, dt * 4.5);

    if (e.runeTimer && e.runeTimer > 0) {
      e.runeTimer -= dt;
      if (e.runeTimer <= 0 && e.runeX !== undefined && e.runeY !== undefined) {
        const rx = e.runeX;
        const ry = e.runeY;
        const riftAim = angleBetween(rx, ry, p.x, p.y) + blindWobble;
        ctx.sound.playHit(false);
        ctx.particles.spawnShockwave(rx, ry, 28, '#c85cff', 0.24);
        ctx.particles.spawnBurst(rx, ry, 10, '#ff4757', 24, 85, 0.14, 0.34, 2);
        for (let k = -1; k <= 1; k++) {
          fireEnemyBolt(ctx, rx, ry, riftAim + k * 0.24, 152 * bulletSpdScale, '#c85cff', '#ffffff', 4.0);
        }
        e.runeX = undefined;
        e.runeY = undefined;
      }
    }
    e.attackCooldown -= dt * speedMult * cadenceBoost;
    if (e.attackCooldown <= 0 && (!e.runeTimer || e.runeTimer <= 0) && dToPlayer < 255) {
      e.attackCooldown = 2.2;
      const offsetAng = toPlayerAng + (e.id % 2 === 0 ? 1.15 : -1.15);
      e.runeX = Math.max(ROOM_OFFSET_X + 24, Math.min(ROOM_OFFSET_X + ROOM_INNER_W - 24, p.x + Math.cos(offsetAng) * 64));
      e.runeY = Math.max(ROOM_OFFSET_Y + 24, Math.min(ROOM_OFFSET_Y + ROOM_INNER_H - 24, p.y + Math.sin(offsetAng) * 56));
      e.runeTimer = 0.72;
      ctx.particles.spawnShockwave(e.runeX, e.runeY, 20, '#c85cff', 0.22);
      ctx.particles.spawnText(e.runeX, e.runeY - 14, 'VOID RIFT!', '#dfa6ff', 0.6);
    }
  } else if (e.kind === 'imperial_node') {
    // Xanathos's Phase I-II Orbiting Imperial Stalk Node: glides around Xanathos firing ruby crossfire darts!
    const master = ctx.room.enemies.find((o) => o.kind === 'boss_xanathos' && o.hp > 0);
    const anchorX = master ? master.x : p.x;
    const anchorY = master ? master.y : p.y;
    const oa = e.animTimer * 1.45 + e.id * Math.PI;
    const tx = anchorX + Math.cos(oa) * 78;
    const ty = anchorY + Math.sin(oa) * 58;
    const toSpot = angleBetween(e.x, e.y, tx, ty);
    e.vx += (Math.cos(toSpot) * spd * 1.4 - e.vx) * Math.min(1, dt * 4.8);
    e.vy += (Math.sin(toSpot) * spd * 1.4 - e.vy) * Math.min(1, dt * 4.8);
    e.attackCooldown -= dt * speedMult;
    if (e.attackCooldown <= 0) {
      e.attackCooldown = 1.55;
      fireEnemyBolt(ctx, e.x, e.y, toPlayerAng + blindWobble, 154, '#ff4757', '#ffe066', 3.8);
    }
  } else if (e.kind === 'chest_mimic') {
    // Hungry Chest Mimic: relentless lunging predator that snaps wide open & spits coin/fang shrapnel fans!
    if (e.telegraphTimer > 0) {
      e.vx *= 0.72;
      e.vy *= 0.72;
      e.telegraphTimer -= dt;
      if (e.telegraphTimer <= 0) {
        const lungeAng = e.telegraphAngle + blindWobble;
        const lungeSpd = e.isGildedMimic ? 245 : 225;
        e.vx = Math.cos(lungeAng) * lungeSpd;
        e.vy = Math.sin(lungeAng) * lungeSpd;
        ctx.sound.playHit(true);
        ctx.particles.spawnShockwave(e.x, e.y, 30, e.isGildedMimic ? '#ffe066' : '#ff596c', 0.22);
        ctx.particles.spawnText(e.x, e.y - 18, 'CHOMP!', '#ff7888', 0.55);
        for (let k = -2; k <= 2; k++) {
          const col = k % 2 === 0 ? '#ffe066' : '#ff596c';
          fireEnemyBolt(
            ctx,
            e.x,
            e.y,
            lungeAng + k * 0.17,
            148 * bulletSpdScale,
            col,
            '#fffaf0',
            3.8,
          );
        }
        e.attackCooldown = e.isGildedMimic ? 1.5 : 1.7;
      }
    } else {
      const clearDirect = hasClearGroundedPath(ctx.room, e.x, e.y, p.x, p.y, e.radius);
      const navAng = clearDirect ? toPlayerAng : getGroundedChaseAngle(ctx.room, e, p.x, p.y);
      const hopMult = 0.62 + 0.76 * Math.abs(Math.sin(e.animTimer * 7.5));
      e.vx += (Math.cos(navAng + blindWobble) * spd * hopMult - e.vx) * Math.min(1, dt * 5.2);
      e.vy += (Math.sin(navAng + blindWobble) * spd * hopMult - e.vy) * Math.min(1, dt * 5.2);

      e.attackCooldown -= dt * speedMult * cadenceBoost;
      if (e.attackCooldown <= 0 && dToPlayer < 195) {
        e.telegraphTimer = 0.42;
        e.telegraphAngle = toPlayerAng;
      }
    }
  } else if (e.kind === 'slime') {
    if (e.isOozeling) {
      // Matriarch Phase II Mitosis Oozeling: scatters briefly, then races back to re-merge & heal the Matriarch (+45 HP)!
      const matriarch = ctx.room.enemies.find((o) => o.kind === 'boss_matriarch' && o.hp > 0);
      if (e.stateTimer > 0) {
        e.stateTimer -= dt;
        e.vx *= 0.93;
        e.vy *= 0.93;
      } else if (matriarch) {
        const mergeAng = getGroundedChaseAngle(ctx.room, e, matriarch.x, matriarch.y);
        const mergeSpd = spd * 1.15;
        e.vx += (Math.cos(mergeAng) * mergeSpd - e.vx) * Math.min(1, dt * 5.2);
        e.vy += (Math.sin(mergeAng) * mergeSpd - e.vy) * Math.min(1, dt * 5.2);
        if (dist(e.x, e.y, matriarch.x, matriarch.y) <= matriarch.radius + e.radius + 5) {
          matriarch.hp = Math.min(matriarch.maxHp, matriarch.hp + 45);
          ctx.sound.playPickup(false);
          ctx.particles.spawnShockwave(matriarch.x, matriarch.y, 44, '#85ff78', 0.3);
          ctx.particles.spawnBurst(matriarch.x, matriarch.y, 14, '#a8ff8c', 25, 90, 0.2, 0.45, 2);
          ctx.particles.spawnText(matriarch.x, matriarch.y - 26, 'RE-MERGED +45!', '#a8ff8c', 0.95);
          e.hp = 0;
        }
      } else {
        const navAng = getGroundedChaseAngle(ctx.room, e, p.x, p.y);
        e.vx += (Math.cos(navAng) * spd - e.vx) * Math.min(1, dt * 5);
        e.vy += (Math.sin(navAng) * spd - e.vy) * Math.min(1, dt * 5);
      }
      return;
    }
    e.stateTimer -= dt * cadenceBoost;
    if (e.stateTimer <= 0) {
      e.stateTimer = Math.max(0.75, 1.15 - (fl - 1) * 0.08);
      const navAng = getGroundedChaseAngle(ctx.room, e, p.x, p.y);
      const a = navAng + ctx.rng.range(-0.18, 0.18) + blindWobble;
      e.vx = Math.cos(a) * spd * 3.1;
      e.vy = Math.sin(a) * spd * 3.1;
      if (fl >= 2) {
        for (let k = 0; k < 4; k++) {
          fireEnemyBolt(ctx, e.x, e.y, (k * Math.PI) / 2 + (fl >= 3 ? Math.PI / 4 : 0), 86 * bulletSpdScale, '#4de05e', '#e6ffdb', 3.5);
        }
      }
    } else {
      e.vx *= 0.92;
      e.vy *= 0.92;
    }
  } else if (e.kind === 'cultist' || e.kind === 'warlock') {
    const hasLos = e.flying || hasClearProjectileLOS(ctx.room, e.x, e.y, p.x, p.y);
    let moveAng: number;
    if (!e.flying && (dToPlayer > 145 || !hasLos)) {
      // Grounded cultist walks around rocks/pillars until it has a clear shot!
      moveAng = getGroundedChaseAngle(ctx.room, e, p.x, p.y) + blindWobble;
    } else {
      const desired = dToPlayer < 85 ? toPlayerAng + Math.PI : dToPlayer > 145 ? toPlayerAng : toPlayerAng + Math.PI / 2;
      moveAng = e.flying ? desired + blindWobble : steerGroundedLocal(ctx.room, e, desired + blindWobble);
    }
    e.vx += (Math.cos(moveAng) * spd - e.vx) * Math.min(1, dt * 4.8);
    e.vy += (Math.sin(moveAng) * spd - e.vy) * Math.min(1, dt * 4.8);

    e.attackCooldown -= dt * speedMult * cadenceBoost;
    if (e.telegraphTimer > 0) {
      e.telegraphTimer -= dt;
      if (e.telegraphTimer <= 0) {
        const shots = e.kind === 'warlock' ? (fl >= 4 ? 7 : 5) : fl >= 2 ? 5 : 3;
        const spread = e.kind === 'warlock' ? 0.24 : 0.22;
        const col = e.kind === 'warlock' ? '#c75cff' : '#ff4057';
        for (let s = 0; s < shots; s++) {
          const off = (s - (shots - 1) / 2) * spread;
          fireEnemyBolt(
            ctx,
            e.x,
            e.y,
            e.telegraphAngle + off,
            (e.kind === 'warlock' ? 132 : 116) * bulletSpdScale,
            col,
          );
        }
      }
    } else if (e.attackCooldown <= 0 && hasLos) {
      e.telegraphTimer = Math.max(0.36, 0.52 - (fl - 1) * 0.04);
      e.telegraphAngle = toPlayerAng + blindWobble;
      e.attackCooldown = e.kind === 'warlock' ? 1.85 : 2.1;
    }
  } else if (e.kind === 'myconid') {
    const navAng = getGroundedChaseAngle(ctx.room, e, p.x, p.y) + blindWobble;
    e.vx += (Math.cos(navAng) * spd - e.vx) * Math.min(1, dt * 4.2);
    e.vy += (Math.sin(navAng) * spd - e.vy) * Math.min(1, dt * 4.2);
    e.attackCooldown -= dt * speedMult * cadenceBoost;
    if (e.attackCooldown <= 0) {
      e.attackCooldown = 2.05;
      const ring = fl >= 3 ? 10 : 8;
      for (let k = 0; k < ring; k++) {
        fireEnemyBolt(ctx, e.x, e.y, (k / ring) * Math.PI * 2 + e.animTimer, 92 * bulletSpdScale, '#84f56e', '#ecffd9', 4);
      }
    }
  } else if (e.kind === 'knight') {
    const clearDirect = hasClearGroundedPath(ctx.room, e.x, e.y, p.x, p.y, e.radius);
    const navAng = clearDirect ? toPlayerAng : getGroundedChaseAngle(ctx.room, e, p.x, p.y);
    e.vx += (Math.cos(navAng + blindWobble) * spd - e.vx) * Math.min(1, dt * 5);
    e.vy += (Math.sin(navAng + blindWobble) * spd - e.vy) * Math.min(1, dt * 5);
    e.attackCooldown -= dt * speedMult * cadenceBoost;
    if (e.attackCooldown <= 0 && dToPlayer < 145 && clearDirect) {
      e.attackCooldown = 1.85;
      e.vx = Math.cos(toPlayerAng) * (175 + fl * 12);
      e.vy = Math.sin(toPlayerAng) * (175 + fl * 12);
    }
  } else if (e.kind === 'gazer') {
    const orbit = toPlayerAng + Math.PI * 0.42;
    e.vx += (Math.cos(orbit) * spd - e.vx) * Math.min(1, dt * 4.5);
    e.vy += (Math.sin(orbit) * spd - e.vy) * Math.min(1, dt * 4.5);
    e.attackCooldown -= dt * speedMult * cadenceBoost;
    if (e.attackCooldown <= 0) {
      e.attackCooldown = 1.4;
      if (fl >= 3) {
        fireEnemyBolt(ctx, e.x, e.y, toPlayerAng - 0.14 + blindWobble, 148 * bulletSpdScale, '#ffaa38', '#fff4cc', 3.5);
        fireEnemyBolt(ctx, e.x, e.y, toPlayerAng + 0.14 + blindWobble, 148 * bulletSpdScale, '#c77dff', '#ffffff', 3.5);
      } else {
        fireEnemyBolt(ctx, e.x, e.y, toPlayerAng + blindWobble, 145, '#ffaa38', '#fff4cc', 3.5);
      }
    }
  }
}

function moveEnemyWithCollision(ctx: CombatContext, e: Enemy, dt: number): void {
  // Depth II Flooded Current Channels & Depth V Glacial Ice knockback slides for grounded enemies!
  let onIce = false;
  if (!e.flying) {
    const ec = Math.floor((e.x - ROOM_OFFSET_X) / TILE_SIZE);
    const er = Math.floor((e.y - ROOM_OFFSET_Y) / TILE_SIZE);
    if (ec >= 0 && ec < ROOM_COLS && er >= 0 && er < ROOM_ROWS) {
      const under = ctx.room.tiles[er][ec];
      if (under === 'ice_floor') {
        onIce = true;
      }
      const cur = getWaterCurrentVector(under);
      if (cur) {
        const push = e.isBoss ? 75 : 225;
        e.vx += cur.dx * push * dt;
        e.vy += cur.dy * push * dt;
      }
    }
  }

  const prevSpeed = Math.hypot(e.vx, e.vy);
  if (onIce && prevSpeed > e.speed * 1.35) {
    // Glacial Ice preserves knockback slides (Sovereign Gilt / Mortar send enemies skating into walls & spikes!)
    e.vx *= 1 + Math.min(0.25, dt * 3.2);
    e.vy *= 1 + Math.min(0.25, dt * 3.2);
    const cap = 250;
    const curSpd = Math.hypot(e.vx, e.vy);
    if (curSpd > cap) {
      e.vx = (e.vx / curSpd) * cap;
      e.vy = (e.vy / curSpd) * cap;
    }
    if (e.wallSlamTimer > 0) {
      e.wallSlamTimer = Math.min(0.85, e.wallSlamTimer + dt * 0.7);
    }
  }
  e.x += e.vx * dt;
  e.y += e.vy * dt;

  let hitHardWall = false;
  const minX = ROOM_OFFSET_X + e.radius;
  const maxX = ROOM_OFFSET_X + ROOM_INNER_W - e.radius;
  const minY = ROOM_OFFSET_Y + e.radius;
  const maxY = ROOM_OFFSET_Y + ROOM_INNER_H - e.radius;
  const isRicochetShell = e.shellTimer > 0;

  if (e.x < minX) {
    e.x = minX;
    e.vx = isRicochetShell ? Math.abs(e.vx) : e.wallSlamTimer > 0 ? -e.vx * 0.3 : 0;
    hitHardWall = true;
  } else if (e.x > maxX) {
    e.x = maxX;
    e.vx = isRicochetShell ? -Math.abs(e.vx) : e.wallSlamTimer > 0 ? -e.vx * 0.3 : 0;
    hitHardWall = true;
  }
  if (e.y < minY) {
    e.y = minY;
    e.vy = isRicochetShell ? Math.abs(e.vy) : e.wallSlamTimer > 0 ? -e.vy * 0.3 : 0;
    hitHardWall = true;
  } else if (e.y > maxY) {
    e.y = maxY;
    e.vy = isRicochetShell ? -Math.abs(e.vy) : e.wallSlamTimer > 0 ? -e.vy * 0.3 : 0;
    hitHardWall = true;
  }

  // Tile obstacle collisions for grounded enemies — project out ONLY the normal velocity
  // so grounded enemies slide smoothly around rock/pillar corners instead of sticking!
  if (!e.flying) {
    for (let r = 0; r < ROOM_ROWS; r++) {
      for (let c = 0; c < ROOM_COLS; c++) {
        const t = ctx.room.tiles[r][c];
        if (isNonBlockingFloorTile(t)) continue;
        const res = resolveCircleRect(
          e.x,
          e.y,
          e.radius,
          ROOM_OFFSET_X + c * TILE_SIZE + 2,
          ROOM_OFFSET_Y + r * TILE_SIZE + 2,
          TILE_SIZE - 4,
          TILE_SIZE - 4,
        );
        if (res.collided) {
          e.x = res.x;
          e.y = res.y;
          const vn = e.vx * res.nx + e.vy * res.ny;
          if (vn < 0) {
            const bounce = isRicochetShell ? 2.0 : e.wallSlamTimer > 0 ? 1.3 : 1.0;
            e.vx -= res.nx * vn * bounce;
            e.vy -= res.ny * vn * bounce;
          }
          if (t !== 'pit') {
            hitHardWall = true;
          }
        }
      }
    }
  }

  if (hitHardWall && isRicochetShell) {
    ctx.particles.spawnBurst(e.x, e.y, 5, '#b8f5e6', 25, 75, 0.12, 0.24, 2);
  }

  // Telekinetic WALL SLAM bonus damage: triggers ONLY when shoved by Sovereign Gilt!
  // Enemies will NEVER damage themselves by walking, jumping, or lunging into walls/stones.
  if (hitHardWall && e.wallSlamTimer > 0 && prevSpeed > 110) {
    const slamTier = e.wallSlamTier;
    const tierMult = slamTier >= 3 ? 1.85 : slamTier === 2 ? 1.4 : 1.0;
    e.wallSlamTimer = 0;
    e.wallSlamTier = 1;
    ctx.shake = Math.max(ctx.shake, 3.5);
    ctx.particles.spawnText(e.x, e.y - 16, slamTier >= 3 ? 'WALL CRUSH!' : 'WALL SLAM!', '#ffe58a', 0.75);
    const slamDmg = 20 * tierMult * getEffectiveDamageMult(ctx.player);
    damageEnemy(ctx, e, slamDmg, '#ffe58a', 0, 0);
    if (e.petrifiedTimer > 0 && hasSynergy(ctx.player, 'sculptors_shatter')) {
      triggerPetrifyShatter(ctx, e);
    }
  }
}
