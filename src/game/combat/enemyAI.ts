import { spawnEnemy } from '../../content/enemies';
import { angleBetween, clamp, dist, pointToSegmentDistSq, resolveCircleRect } from '../../engine/math';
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
import { findAggroTargetForEnemy } from './minions';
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
  fireStarDustMine,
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
      const canBeRevived =
        Boolean(e.isHero) &&
        e.floorLevel >= 5 &&
        !e.heroState?.revivedOnce &&
        ctx.room.enemies.some((o) => o.kind === 'hero_cleric' && o.hp > 0);
      if (!canBeRevived) {
        ctx.room.enemies.splice(i, 1);
      }
      continue;
    }

    e.animTimer += dt;
    e.hitFlash = Math.max(0, e.hitFlash - dt);

    // v6.0 Phase 5: Smooth horizontal facing tracking for asymmetrical Underdark sprites & Heroes!
    if (e.telegraphTimer > 0 || (e.heroState && e.heroState.action !== 'idle')) {
      const dxToP = ctx.player.x - e.x;
      if (Math.abs(dxToP) > 4) e.facing = dxToP < 0 ? -1 : 1;
    } else if (Math.abs(e.vx) > 8) {
      e.facing = e.vx < 0 ? -1 : 1;
    } else if (e.facing === undefined) {
      e.facing = ctx.player.x < e.x ? -1 : 1;
    }

    // Room-entry / Arena materialization grace
    if (e.spawnTimer > 0) {
      e.spawnTimer = Math.max(0, e.spawnTimer - dt);
      if (e.spawnTimer <= 0) {
        ctx.particles.spawnBurst(e.x, e.y, 6, e.isBoss ? '#ffe066' : '#c77dff', 18, 55, 0.12, 0.28, 2);
      }
      continue;
    }

    e.chillTimer = Math.max(0, e.chillTimer - dt);
    e.brittleTimer = Math.max(0, (e.brittleTimer ?? 0) - dt);
    e.ccImmunityTimer = Math.max(0, (e.ccImmunityTimer ?? 0) - dt);
    e.charmedTimer = Math.max(0, e.charmedTimer - dt);
    e.charmImmunityTimer = Math.max(0, (e.charmImmunityTimer ?? 0) - dt);
    e.blinkIcd = Math.max(0, (e.blinkIcd ?? 0) - dt);
    e.bossChillIcd = Math.max(0, (e.bossChillIcd ?? 0) - dt);
    e.nullifiedTimer = Math.max(0, e.nullifiedTimer - dt);
    e.blindTimer = Math.max(0, e.blindTimer - dt);
    e.armorMeltTimer = Math.max(0, e.armorMeltTimer - dt);
    e.hexTimer = Math.max(0, e.hexTimer - dt);
    if (e.hexTimer <= 0) e.hexTier = 1;
    e.stasisTimer = Math.max(0, e.stasisTimer - dt);
    if (e.stasisTimer <= 0) {
      e.stasisAmp = false;
      e.stasisTier = 1;
    }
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

    if ((e.isBoss || e.isHero) && e.recentDamageTaken > 0) {
      const decayRate = e.isBoss
        ? e.floorLevel >= 3
          ? Math.max(55, Math.round(e.maxHp * 0.032))
          : Math.max(60, Math.round(e.maxHp * 0.042))
        : Math.max(55, Math.round(e.maxHp * 0.14));
      e.recentDamageTaken = Math.max(0, e.recentDamageTaken - dt * decayRate);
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
        damageEnemy(ctx, e, e.igniteDps * 0.35, '#ff7733', 0, 0, 'cinder', 1, false, 0, true);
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
        damageEnemy(ctx, e, e.bleedDps * 0.35 * bleedBoost, '#ff5978', 0, 0, 'thorn', 1, false, 0, true);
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
        damageEnemy(ctx, e, tickDmg, '#e66ba8', 0, 0, 'parasite', e.parasiteTier ?? 1, false, 0, true);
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

    // Petrified freeze (Bosses & Heroes use Brittle Stone instead, never frozen out of AI!)
    if (e.petrifiedTimer > 0 && !e.isBoss && !e.isHero) {
      e.petrifiedTimer -= dt;
      e.vx *= 0.85;
      e.vy *= 0.85;
      moveEnemyWithCollision(ctx, e, dt);
      continue;
    }

    const frozenEpoch = e.stasisTimer > 0 && e.chillTimer > 0 && hasSynergy(ctx.player, 'stasis_shatter');
    const hasteMult = e.hasteTimer > 0 ? 1.38 : 1.0;
    const bossOrHero = e.isBoss || Boolean(e.isHero);
    const sTier = e.stasisTier ?? 1;
    const stasisSlow = bossOrHero
      ? sTier >= 3
        ? 0.70
        : sTier >= 2
          ? 0.76
          : 0.82
      : sTier >= 3
        ? 0.45
        : sTier >= 2
          ? 0.55
          : 0.65;
    const baseSlow = frozenEpoch
      ? bossOrHero
        ? 0.58
        : 0.25
      : e.stasisTimer > 0
        ? stasisSlow
        : e.chillTimer > 0
          ? bossOrHero
            ? 0.74
            : 0.54
          : (e.brittleTimer ?? 0) > 0
            ? 0.72
            : 1.0;
    const speedMult = baseSlow * hasteMult;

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

    // Rank 4 Guild Oath Banner Totem: immobile standard empowering live Heroes until shattered!
    if (e.kind === 'guild_banner') {
      e.vx = 0;
      e.vy = 0;
      const anyHeroAlive = ctx.room.enemies.some((o) => o.isHero && o.hp > 0);
      if (!anyHeroAlive) {
        e.hp = 0;
        ctx.room.enemies.splice(i, 1);
        continue;
      }
      if (Math.random() < dt * 2.8) {
        ctx.particles.spawnBurst(e.x, e.y - 10, 1, '#ffe066', 6, 18, 0.2, 0.45, 1.5);
      }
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
      const aggro = findAggroTargetForEnemy(ctx, e);
      const toTargetAng = aggro.minion ? angleBetween(e.x, e.y, aggro.x, aggro.y) : toPlayerAng;
      const dToTarget = aggro.minion ? dist(e.x, e.y, aggro.x, aggro.y) : dToPlayer;
      updateRegularEnemyAI(ctx, e, toTargetAng, dToTarget, aggro.x, aggro.y, speedMult, dt);
    }

    if (e.hp <= 0) {
      const canBeRevived =
        Boolean(e.isHero) &&
        e.floorLevel >= 5 &&
        !e.heroState?.revivedOnce &&
        ctx.room.enemies.some((o) => o.kind === 'hero_cleric' && o.hp > 0);
      if (!canBeRevived) {
        ctx.room.enemies.splice(i, 1);
      }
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
  targetX: number,
  targetY: number,
  speedMult: number,
  dt: number,
): void {
  const p = ctx.player;
  const blindWobble = e.blindTimer > 0 ? Math.sin(e.animTimer * 12) * 1.6 : 0;
  const spd = e.speed * speedMult;
  const fl = e.floorLevel;
  const hard = Boolean(ctx.floor.hardMode);
  // v3.0 tuned tempo across all 8 depths to reward Dash positioning & crisp Threat-Budget rooms; Hard Mode adds +14% cadence & +10% shot speed!
  const cadenceBoost =
    (1.14 + Math.min(7, fl - 1) * 0.085) * (e.champion === 'swift' ? 1.22 : 1) * (hard ? 1.14 : 1);
  const bulletSpdScale = (1.07 + Math.min(7, fl - 1) * 0.058) * (hard ? 1.1 : 1);

  if (e.kind === 'crawler') {
    const clearDirect = hasClearGroundedPath(ctx.room, e.x, e.y, targetX, targetY, e.radius);
    const chaseAng = clearDirect
      ? toPlayerAng + Math.sin(e.animTimer * 7 + e.id) * 0.24
      : getGroundedChaseAngle(ctx.room, e, targetX, targetY);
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
          if (matriarch.bossState) {
            matriarch.bossState.oozelingMerged = (matriarch.bossState.oozelingMerged ?? 0) + 1;
            const otherLive = ctx.room.enemies.some((o) => o.id !== e.id && o.isOozeling && o.hp > 0);
            if (!otherLive && matriarch.bossState.guardKind === 'all') {
              matriarch.bossState.guardKind = 'none';
              matriarch.bossState.guardLabel = undefined;
            }
          }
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
  } else if (e.kind === 'crypt_scarab') {
    // Depth I Crypt Scarab: skittering bone-beetle pack rusher that curls into a 1-hit deflecting shell on first strike!
    if (e.shellTimer > 0) {
      e.shellTimer = Math.max(0, e.shellTimer - dt);
      e.vx *= 0.78;
      e.vy *= 0.78;
      if (e.shellTimer <= 0) {
        ctx.particles.spawnBurst(e.x, e.y, 5, '#e8dec8', 22, 60, 0.12, 0.25, 2);
      }
    } else {
      const clearDirect = hasClearGroundedPath(ctx.room, e.x, e.y, targetX, targetY, e.radius);
      const zig = Math.sin(e.animTimer * 8.5 + e.id * 1.7) * 0.44;
      const chaseAng = clearDirect ? toPlayerAng + zig : getGroundedChaseAngle(ctx.room, e, targetX, targetY);
      e.vx += (Math.cos(chaseAng + blindWobble) * spd - e.vx) * Math.min(1, dt * 7.2);
      e.vy += (Math.sin(chaseAng + blindWobble) * spd - e.vy) * Math.min(1, dt * 7.2);
      e.attackCooldown -= dt * cadenceBoost;
      if (e.attackCooldown <= 0 && dToPlayer < 88 && clearDirect) {
        e.attackCooldown = 2.0;
        e.vx = Math.cos(toPlayerAng + blindWobble) * (spd * 2.05);
        e.vy = Math.sin(toPlayerAng + blindWobble) * (spd * 2.05);
      }
    }
  } else if (e.kind === 'ossuary_hulk') {
    // Depth I Bone Reliquary Hulk: towering rib-cage golem with telegraphed bone-slam shockwave + spills 2 Crawlers on death!
    if (e.telegraphTimer > 0) {
      e.vx *= 0.72;
      e.vy *= 0.72;
      e.telegraphTimer -= dt;
      if (e.telegraphTimer <= 0) {
        ctx.shake = Math.max(ctx.shake, 5.2);
        ctx.sound.playHit(true);
        const slamR = 54;
        ctx.particles.spawnShockwave(e.x, e.y, slamR, '#e8dcc4', 0.3);
        ctx.particles.spawnBurst(e.x, e.y, 16, '#d9cdb4', 36, 118, 0.18, 0.44, 2);
        if (dist(e.x, e.y, p.x, p.y) <= slamR + p.radius - 4) {
          hitPlayer(ctx, 1);
        }
        const phaseOffset = ((e.actionPhase ?? 0) % 2) * (Math.PI / 4);
        e.actionPhase = (e.actionPhase ?? 0) + 1;
        for (let k = 0; k < 4; k++) {
          fireEnemyBolt(ctx, e.x, e.y, (k * Math.PI) / 2 + phaseOffset, 102 * bulletSpdScale, '#e8dcc4', '#ffffff', 4.0);
        }
        e.attackCooldown = 2.6;
      }
    } else {
      const navAng = getGroundedChaseAngle(ctx.room, e, targetX, targetY) + blindWobble;
      e.vx += (Math.cos(navAng) * spd - e.vx) * Math.min(1, dt * 3.6);
      e.vy += (Math.sin(navAng) * spd - e.vy) * Math.min(1, dt * 3.6);
      e.attackCooldown -= dt * speedMult * cadenceBoost;
      if (e.attackCooldown <= 0 && dToPlayer < 130) {
        e.telegraphTimer = 0.78;
        e.telegraphAngle = toPlayerAng;
        ctx.particles.spawnText(e.x, e.y - 20, 'SLAM!', '#f0e2c6', 0.55);
      }
    }
  } else if (e.kind === 'leech_tadpole') {
    // Depth II Cistern Leech: amphibious hopper riding water currents with darting lunges + short acid spit!
    e.stateTimer -= dt * cadenceBoost;
    if (e.stateTimer <= 0) {
      e.stateTimer = Math.max(0.82, 1.18 - (fl - 1) * 0.05);
      const clearDirect = hasClearGroundedPath(ctx.room, e.x, e.y, targetX, targetY, e.radius);
      const navAng = clearDirect ? toPlayerAng : getGroundedChaseAngle(ctx.room, e, targetX, targetY);
      const hopAng = navAng + ctx.rng.range(-0.22, 0.22) + blindWobble;
      e.vx = Math.cos(hopAng) * spd * 2.15;
      e.vy = Math.sin(hopAng) * spd * 2.15;
      ctx.particles.spawnBurst(e.x, e.y + 4, 3, '#6ef5a8', 14, 42, 0.1, 0.22, 1.5);
    } else {
      e.vx *= 0.91;
      e.vy *= 0.91;
    }
    e.attackCooldown -= dt * speedMult * cadenceBoost;
    if (e.attackCooldown <= 0 && dToPlayer < 142 && hasClearProjectileLOS(ctx.room, e.x, e.y, targetX, targetY)) {
      e.attackCooldown = 2.05;
      fireEnemyBolt(ctx, e.x, e.y, toPlayerAng + blindWobble, 118 * bulletSpdScale, '#5ee68a', '#e8ffdf', 3.4, undefined, false, 0, 1.25);
    }
  } else if (e.kind === 'bloated_toad') {
    // Depth II Abyssal Gulper: inhales to pull the Beholder inward (Dash counterplay!), then belches splitting slime!
    if ((e.inhaleTimer ?? 0) > 0) {
      e.vx *= 0.72;
      e.vy *= 0.72;
      e.inhaleTimer = Math.max(0, (e.inhaleTimer ?? 0) - dt);
      const dPlayerReal = dist(e.x, e.y, p.x, p.y);
      if (dPlayerReal > e.radius + p.radius + 6 && dPlayerReal < 185 && p.dashTimer <= 0) {
        const pullAng = angleBetween(p.x, p.y, e.x, e.y);
        const pullSpeed = (1 - dPlayerReal / 205) * 44 + 28;
        const stepX = Math.cos(pullAng) * pullSpeed * dt;
        const stepY = Math.sin(pullAng) * pullSpeed * dt;
        p.x = Math.max(ROOM_OFFSET_X + p.radius, Math.min(ROOM_OFFSET_X + ROOM_INNER_W - p.radius, p.x + stepX));
        p.y = Math.max(ROOM_OFFSET_Y + p.radius, Math.min(ROOM_OFFSET_Y + ROOM_INNER_H - p.radius, p.y + stepY));
        // Keep pulled Beholder cleanly outside solid rock/pillar tiles!
        for (let r = 0; r < ROOM_ROWS; r++) {
          for (let c = 0; c < ROOM_COLS; c++) {
            const tk = ctx.room.tiles[r][c];
            if (isNonBlockingFloorTile(tk) || tk === 'pit') continue;
            const res = resolveCircleRect(
              p.x,
              p.y,
              p.radius,
              ROOM_OFFSET_X + c * TILE_SIZE + 2,
              ROOM_OFFSET_Y + r * TILE_SIZE + 2,
              TILE_SIZE - 4,
              TILE_SIZE - 4,
            );
            if (res.collided) {
              p.x = res.x;
              p.y = res.y;
            }
          }
        }
        p.vx += Math.cos(pullAng) * pullSpeed * dt * 2.0;
        p.vy += Math.sin(pullAng) * pullSpeed * dt * 2.0;
      }
      if (Math.random() < dt * 16) {
        const pa = toPlayerAng + ctx.rng.range(-0.65, 0.65);
        const pr = ctx.rng.range(32, 85);
        ctx.particles.spawnBurst(e.x + Math.cos(pa) * pr, e.y + Math.sin(pa) * pr, 1, '#a8ff96', 8, 22, 0.14, 0.28, 2);
      }
      if ((e.inhaleTimer ?? 0) <= 0) {
        ctx.sound.playHit(true);
        ctx.shake = Math.max(ctx.shake, 3.2);
        ctx.particles.spawnShockwave(e.x, e.y, 34, '#6ef57e', 0.25);
        // Giant slow central ooze glob + 4 flanking droplets + 1 lobbed slime puddle!
        fireEnemyBolt(ctx, e.x, e.y, toPlayerAng + blindWobble, 84 * bulletSpdScale, '#4de05e', '#f2ffe6', 6.2);
        for (const off of [-0.52, -0.24, 0.24, 0.52]) {
          fireEnemyBolt(ctx, e.x, e.y, toPlayerAng + off + blindWobble, 108 * bulletSpdScale, '#6ef57e', '#e8ffdf', 3.4);
        }
        fireEnemyAcidLob(ctx, e.x, e.y - 4, targetX, targetY, 'slime');
        e.attackCooldown = 2.75;
      }
    } else {
      const navAng = getGroundedChaseAngle(ctx.room, e, targetX, targetY) + blindWobble;
      e.vx += (Math.cos(navAng) * spd - e.vx) * Math.min(1, dt * 3.4);
      e.vy += (Math.sin(navAng) * spd - e.vy) * Math.min(1, dt * 3.4);
      e.attackCooldown -= dt * speedMult * cadenceBoost;
      if (e.attackCooldown <= 0 && dToPlayer < 190) {
        e.inhaleTimer = 1.5;
        e.telegraphAngle = toPlayerAng;
        ctx.particles.spawnText(e.x, e.y - 20, 'INHALE!', '#9cff80', 0.65);
      }
    }
  } else if (e.kind === 'homunculus') {
    // Depth III Vial Homunculus: jittery glass-bellied sprinter that bursts into a volatile neutral splash on death!
    const lowHpBoost = e.hp < e.maxHp * 0.55 ? 1.24 : 1.0;
    const clearDirect = hasClearGroundedPath(ctx.room, e.x, e.y, targetX, targetY, e.radius);
    const jitter = Math.sin(e.animTimer * 13 + e.id * 2.1) * 0.5;
    const navAng = clearDirect ? toPlayerAng + jitter : getGroundedChaseAngle(ctx.room, e, targetX, targetY);
    e.vx += (Math.cos(navAng + blindWobble) * spd * lowHpBoost - e.vx) * Math.min(1, dt * 6.8);
    e.vy += (Math.sin(navAng + blindWobble) * spd * lowHpBoost - e.vy) * Math.min(1, dt * 6.8);
    if (Math.random() < dt * (lowHpBoost > 1 ? 14 : 6)) {
      ctx.particles.spawnBurst(e.x, e.y - 4, 1, lowHpBoost > 1 ? '#a8fff5' : '#66f2cc', 10, 32, 0.12, 0.28, 1.5);
    }
  } else if (e.kind === 'tesla_coil_golem') {
    // Depth III Aether Pylon Construct: arcs a crackling live electric tether to a nearby ally! Kill the ally or Blink across!
    const roomCx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
    const roomCy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
    const centerAng = angleBetween(e.x, e.y, roomCx, roomCy);
    const wantCenter = dist(e.x, e.y, roomCx, roomCy) > 75;
    const moveAng = wantCenter
      ? steerGroundedLocal(ctx.room, e, centerAng)
      : steerGroundedLocal(ctx.room, e, toPlayerAng + Math.PI * 0.5 * (e.id % 2 === 0 ? 1 : -1));
    const moveScale = (e.coilChargeTimer ?? 0) > 0 ? 0.35 : 1.0;
    e.vx += (Math.cos(moveAng + blindWobble) * spd * moveScale - e.vx) * Math.min(1, dt * 3.5);
    e.vy += (Math.sin(moveAng + blindWobble) * spd * moveScale - e.vy) * Math.min(1, dt * 3.5);

    if ((e.coilChargeTimer ?? 0) > 0) {
      const prevTimer = e.coilChargeTimer ?? 0;
      e.coilChargeTimer = Math.max(0, prevTimer - dt);
      const linked = ctx.room.enemies.find(
        (other) => other.id === e.coilTargetId && other.hp > 0 && other.spawnTimer <= 0 && dist(e.x, e.y, other.x, other.y) <= 215,
      );
      if (!linked) {
        e.coilTargetId = null;
        e.coilChargeTimer = 0;
        e.attackCooldown = 1.4;
      } else {
        // Transitions from 0.85s telegraph -> 1.2s LIVE electric tether!
        if (prevTimer > 1.2 && (e.coilChargeTimer ?? 0) <= 1.2) {
          ctx.sound.playHit(false);
          ctx.particles.spawnShockwave(e.x, e.y, 26, '#5ce1ff', 0.22);
          ctx.particles.spawnText(e.x, e.y - 22, 'ARC LIVE!', '#a8f6ff', 0.55);
        }
        if ((e.coilChargeTimer ?? 0) <= 1.2) {
          // Check live electric tether segment collision with Beholder!
          const hitR = p.radius + 4;
          if (pointToSegmentDistSq(p.x, p.y, e.x, e.y - 3, linked.x, linked.y - 2).distSq <= hitR * hitR) {
            hitPlayer(ctx, 1);
          }
          if (Math.random() < dt * 16) {
            const t = ctx.rng.next();
            const sx = e.x + (linked.x - e.x) * t;
            const sy = e.y - 3 + (linked.y - 2 - (e.y - 3)) * t;
            ctx.particles.spawnBurst(sx, sy, 1, '#99f6ff', 10, 35, 0.08, 0.2, 1.5);
          }
        }
        if ((e.coilChargeTimer ?? 0) <= 0) {
          e.coilTargetId = null;
          e.attackCooldown = 2.4;
        }
      }
    } else {
      e.attackCooldown -= dt * speedMult * cadenceBoost;
      if (e.attackCooldown <= 0) {
        let nearestAlly: Enemy | null = null;
        let bestD = 190;
        for (const other of ctx.room.enemies) {
          if (other.id === e.id || other.hp <= 0 || other.spawnTimer > 0) continue;
          const d = dist(e.x, e.y, other.x, other.y);
          if (d < bestD && d > 22) {
            bestD = d;
            nearestAlly = other;
          }
        }
        if (nearestAlly) {
          e.coilTargetId = nearestAlly.id;
          e.coilChargeTimer = 2.05; // 0.85s dashed warning -> 1.2s crackling arc
          ctx.particles.spawnText(e.x, e.y - 20, 'COIL LINK!', '#7aeaff', 0.6);
        } else {
          // Solo fallback: clean diagonal 4-way aether discharge
          ctx.sound.playHit(false);
          ctx.particles.spawnShockwave(e.x, e.y, 32, '#5ce1ff', 0.24);
          const off = ((e.actionPhase ?? 0) % 2) * (Math.PI / 4);
          e.actionPhase = (e.actionPhase ?? 0) + 1;
          for (let k = 0; k < 4; k++) {
            fireEnemyBolt(ctx, e.x, e.y, (k * Math.PI) / 2 + off, 122 * bulletSpdScale, '#5ce1ff', '#ffffff', 3.8);
          }
          e.attackCooldown = 2.15;
        }
      }
    }
  } else if (e.kind === 'ember_imp') {
    // Depth IV Cinder Imp: agile flying volcanic gremlin strafing cover & lobbing burning napalm embers!
    const desired =
      dToPlayer < 88 ? toPlayerAng + Math.PI : dToPlayer > 175 ? toPlayerAng : toPlayerAng + (e.id % 2 === 0 ? 1.22 : -1.22);
    const dart = desired + Math.sin(e.animTimer * 6 + e.id) * 0.35 + blindWobble;
    e.vx += (Math.cos(dart) * spd - e.vx) * Math.min(1, dt * 5.6);
    e.vy += (Math.sin(dart) * spd - e.vy) * Math.min(1, dt * 5.6);

    if (e.telegraphTimer > 0) {
      e.telegraphTimer -= dt;
      if (e.telegraphTimer <= 0) {
        ctx.sound.playHit(false);
        const leadX = targetX + (targetX === p.x ? p.vx * 0.2 : 0) + (e.blindTimer > 0 ? ctx.rng.range(-36, 36) : 0);
        const leadY = targetY + (targetY === p.y ? p.vy * 0.2 : 0) + (e.blindTimer > 0 ? ctx.rng.range(-36, 36) : 0);
        fireEnemyAcidLob(ctx, e.x, e.y - 6, leadX, leadY, 'napalm');
        e.attackCooldown = Math.max(1.85, 2.35 - (fl - 4) * 0.08);
      }
    } else {
      e.attackCooldown -= dt * speedMult * cadenceBoost;
      if (e.attackCooldown <= 0 && dToPlayer < 225) {
        e.telegraphTimer = 0.4;
        e.telegraphAngle = toPlayerAng;
      }
    }
  } else if (e.kind === 'forge_behemoth') {
    // Depth IV Molten Anvil Colossus: cycles Slag Cone -> Magma Charge -> Glowing Cooling Vent (+55% weak-spot crit!)
    const phase = e.actionPhase ?? 0;
    if ((e.coolingTimer ?? 0) > 0) {
      // Exposed Cooling Vent recovery window: stands steaming, glowing white-orange, takes +55% damage!
      e.vx *= 0.72;
      e.vy *= 0.72;
      e.coolingTimer = Math.max(0, (e.coolingTimer ?? 0) - dt);
      if (Math.random() < dt * 14) {
        ctx.particles.spawnBurst(e.x, e.y - 8, 1, '#fff2b8', 12, 38, 0.14, 0.32, 2);
      }
      if ((e.coolingTimer ?? 0) <= 0) {
        e.actionPhase = 0;
        e.attackCooldown = 1.65;
      }
    } else if (phase === 1 && e.stateTimer > 0 && e.telegraphTimer <= 0) {
      // Active Burning Magma Charge dropping fiery trail pools!
      e.stateTimer -= dt;
      const chargeSpd = 165 * speedMult;
      e.vx = Math.cos(e.telegraphAngle) * chargeSpd;
      e.vy = Math.sin(e.telegraphAngle) * chargeSpd;
      if (Math.floor((e.stateTimer + dt) / 0.24) !== Math.floor(e.stateTimer / 0.24)) {
        ctx.pools.push({
          x: e.x,
          y: e.y + 4,
          radius: 19,
          kind: 'napalm',
          life: 3.1,
          maxLife: 3.1,
          damagePerSec: 1,
          fromPlayer: false,
          tickTimer: 0.3,
        });
        ctx.particles.spawnBurst(e.x, e.y + 4, 4, '#ff7a29', 18, 52, 0.14, 0.3, 2);
      }
      if (e.stateTimer <= 0) {
        // Enter exposed Cooling Vent phase!
        e.vx *= 0.25;
        e.vy *= 0.25;
        e.actionPhase = 2;
        e.coolingTimer = 2.15;
        ctx.sound.playShieldBlock(true);
        ctx.particles.spawnShockwave(e.x, e.y, 30, '#fff2b8', 0.25);
        ctx.particles.spawnText(e.x, e.y - 24, 'COOLING VENT!', '#fff2a6', 0.85);
      }
    } else if (e.telegraphTimer > 0) {
      e.vx *= 0.72;
      e.vy *= 0.72;
      e.telegraphTimer -= dt;
      if (e.telegraphTimer > 0.25) {
        e.telegraphAngle = toPlayerAng + blindWobble;
      }
      if (e.telegraphTimer <= 0) {
        if (phase === 0) {
          // Beat 0: Molten Slag Cone (5 fiery bolts + 1 napalm lob)
          ctx.sound.playHit(true);
          ctx.shake = Math.max(ctx.shake, 4.0);
          ctx.particles.spawnShockwave(e.x, e.y, 38, '#ff6a1f', 0.25);
          for (let s = -2; s <= 2; s++) {
            fireEnemyBolt(ctx, e.x, e.y, e.telegraphAngle + s * 0.2, 118 * bulletSpdScale, '#ff5e1f', '#fff5bd', 4.3);
          }
          fireEnemyAcidLob(
            ctx,
            e.x,
            e.y - 6,
            e.x + Math.cos(e.telegraphAngle) * 76,
            e.y + Math.sin(e.telegraphAngle) * 76,
            'napalm',
          );
          e.actionPhase = 1;
          e.attackCooldown = 1.95;
        } else {
          // Beat 1: Launch Burning Magma Charge!
          ctx.sound.playHit(true);
          ctx.particles.spawnBurst(e.x, e.y, 12, '#ff9438', 28, 95, 0.16, 0.36, 2);
          e.stateTimer = 0.56;
        }
      }
    } else {
      const navAng = getGroundedChaseAngle(ctx.room, e, targetX, targetY) + blindWobble;
      e.vx += (Math.cos(navAng) * spd - e.vx) * Math.min(1, dt * 3.4);
      e.vy += (Math.sin(navAng) * spd - e.vy) * Math.min(1, dt * 3.4);
      e.attackCooldown -= dt * speedMult * cadenceBoost;
      if (e.attackCooldown <= 0 && dToPlayer < 195) {
        e.telegraphTimer = phase === 0 ? 0.72 : 0.65;
        e.telegraphAngle = toPlayerAng + blindWobble;
        ctx.particles.spawnText(e.x, e.y - 22, phase === 0 ? 'SLAG CONE!' : 'MAGMA CHARGE!', '#ff9b42', 0.6);
      }
    }
  } else if (e.kind === 'frost_mote') {
    // Depth V Rime Wisp-Shard: floating crystalline ice sprite gliding over ice + telegraphed high-velocity diamond dart!
    if (e.telegraphTimer > 0) {
      e.vx *= 0.8;
      e.vy *= 0.8;
      e.telegraphTimer -= dt;
      if (e.telegraphTimer > 0.18) {
        e.telegraphAngle = toPlayerAng + blindWobble;
      }
      if (e.telegraphTimer <= 0) {
        ctx.sound.playHeroCue('snipe');
        ctx.particles.spawnBurst(e.x, e.y, 6, '#99f6ff', 20, 68, 0.12, 0.24, 2);
        fireEnemyBolt(ctx, e.x, e.y, e.telegraphAngle, 192 * bulletSpdScale, '#80f5ff', '#ffffff', 3.4);
        e.attackCooldown = 1.75;
      }
    } else {
      const desired =
        dToPlayer < 105 ? toPlayerAng + Math.PI : dToPlayer > 190 ? toPlayerAng : toPlayerAng + (e.id % 2 === 0 ? 1.25 : -1.25);
      const glide = desired + Math.sin(e.animTimer * 5.2 + e.id) * 0.32 + blindWobble;
      e.vx += (Math.cos(glide) * spd - e.vx) * Math.min(1, dt * 4.6);
      e.vy += (Math.sin(glide) * spd - e.vy) * Math.min(1, dt * 4.6);
      e.attackCooldown -= dt * speedMult * cadenceBoost;
      if (e.attackCooldown <= 0 && dToPlayer < 240) {
        e.telegraphTimer = 0.44;
        e.telegraphAngle = toPlayerAng + blindWobble;
      }
    }
  } else if (e.kind === 'glacier_mammoth') {
    // Depth V Permafrost Golem: locks lane & unleashes an uncontrollable Glacial Slide Charge that shatters on wall impact!
    if (e.stateTimer > 0 && e.telegraphTimer <= 0) {
      e.stateTimer = Math.max(0, e.stateTimer - dt);
      const slideSpd = 198 * speedMult;
      e.vx = Math.cos(e.telegraphAngle) * slideSpd;
      e.vy = Math.sin(e.telegraphAngle) * slideSpd;
      if (Math.random() < dt * 16) {
        ctx.particles.spawnBurst(e.x, e.y + 6, 1, '#99f6ff', 14, 48, 0.12, 0.26, 2);
      }
      if (e.stateTimer <= 0) {
        e.vx *= 0.28;
        e.vy *= 0.28;
        e.attackCooldown = 2.15;
      }
    } else if (e.telegraphTimer > 0) {
      e.vx *= 0.72;
      e.vy *= 0.72;
      e.telegraphTimer -= dt;
      if (e.telegraphTimer > 0.26) {
        e.telegraphAngle = toPlayerAng + blindWobble;
      }
      if (e.telegraphTimer <= 0) {
        ctx.sound.playHit(true);
        ctx.particles.spawnShockwave(e.x, e.y, 28, '#80f5ff', 0.22);
        e.stateTimer = 1.35;
      }
    } else {
      const navAng = getGroundedChaseAngle(ctx.room, e, targetX, targetY) + blindWobble;
      e.vx += (Math.cos(navAng) * spd - e.vx) * Math.min(1, dt * 3.5);
      e.vy += (Math.sin(navAng) * spd - e.vy) * Math.min(1, dt * 3.5);
      e.attackCooldown -= dt * speedMult * cadenceBoost;
      if (e.attackCooldown <= 0 && dToPlayer < 210 && hasClearGroundedPath(ctx.room, e.x, e.y, targetX, targetY, e.radius)) {
        e.telegraphTimer = 0.76;
        e.telegraphAngle = toPlayerAng + blindWobble;
        ctx.particles.spawnText(e.x, e.y - 22, 'GLACIAL SLIDE!', '#99f6ff', 0.65);
      }
    }
  } else if (e.kind === 'spore_mite') {
    // Depth VI Cordyceps Hopper: swift erratic fungal parasite leaping across mycelium (leaves toxic spore puff on death!)
    e.stateTimer -= dt * cadenceBoost;
    if (e.stateTimer <= 0) {
      e.stateTimer = 0.74;
      const clearDirect = hasClearGroundedPath(ctx.room, e.x, e.y, targetX, targetY, e.radius);
      const navAng = clearDirect ? toPlayerAng : getGroundedChaseAngle(ctx.room, e, targetX, targetY);
      const hopAng = navAng + ctx.rng.range(-0.28, 0.28) + blindWobble;
      e.vx = Math.cos(hopAng) * spd * 2.25;
      e.vy = Math.sin(hopAng) * spd * 2.25;
      ctx.particles.spawnBurst(e.x, e.y + 3, 3, '#b8ff57', 12, 38, 0.1, 0.22, 1.5);
    } else {
      e.vx *= 0.9;
      e.vy *= 0.9;
    }
  } else if (e.kind === 'mycelial_behemoth') {
    // Depth VI Spore-Mother Sac: hovers overhead birthing Cordyceps Hoppers, pulsing healing mist & releasing blinding spore waves!
    if ((e.healPulseTimer ?? 0) > 0) {
      e.healPulseTimer = Math.max(0, (e.healPulseTimer ?? 0) - dt);
    }
    const driftAng = toPlayerAng + Math.sin(e.animTimer * 2.1 + e.id) * 0.85 + blindWobble;
    const desiredDistScale = dToPlayer < 95 ? -0.6 : dToPlayer > 175 ? 1.0 : 0.4;
    e.vx += (Math.cos(driftAng) * spd * desiredDistScale - e.vx) * Math.min(1, dt * 2.8);
    e.vy += (Math.sin(driftAng) * spd * desiredDistScale - e.vy) * Math.min(1, dt * 2.8);

    if (e.telegraphTimer > 0) {
      e.vx *= 0.78;
      e.vy *= 0.78;
      e.telegraphTimer -= dt;
      if (e.telegraphTimer <= 0) {
        // Beat 2: Slow blinding 8-way bioluminescent spore wave!
        ctx.sound.playHit(true);
        ctx.particles.spawnShockwave(e.x, e.y, 44, '#f576d1', 0.28);
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2 + e.animTimer * 0.5;
          fireEnemyBolt(
            ctx,
            e.x,
            e.y,
            a,
            88 * bulletSpdScale,
            k % 2 === 0 ? '#f576d1' : '#a3ff57',
            '#ffffff',
            4.2,
          );
        }
        e.actionPhase = 0;
        e.attackCooldown = 2.4;
      }
    } else {
      e.attackCooldown -= dt * speedMult * cadenceBoost;
      if (e.attackCooldown <= 0) {
        const beat = e.actionPhase ?? 0;
        const liveMites = ctx.room.enemies.filter((o) => o.kind === 'spore_mite' && o.hp > 0).length;
        if (beat === 0 && liveMites < 4) {
          // Beat 0: Birth 1-2 Cordyceps Hoppers!
          const toSpawn = Math.min(2, 4 - liveMites);
          ctx.particles.spawnShockwave(e.x, e.y, 32, '#a3ff57', 0.25);
          ctx.particles.spawnText(e.x, e.y - 24, 'SPORE BROOD!', '#c4ff73', 0.7);
          for (let s = 0; s < toSpawn; s++) {
            const a = toPlayerAng + (s === 0 ? -0.6 : 0.6);
            const sx = clamp(e.x + Math.cos(a) * 18, ROOM_OFFSET_X + 18, ROOM_OFFSET_X + ROOM_INNER_W - 18);
            const sy = clamp(e.y + Math.sin(a) * 18, ROOM_OFFSET_Y + 18, ROOM_OFFSET_Y + ROOM_INNER_H - 18);
            const mite = spawnEnemy('spore_mite', sx, sy, e.floorLevel, 'none', ctx.rng);
            mite.maxHp = Math.max(20, Math.round(mite.maxHp * 0.65));
            mite.hp = mite.maxHp;
            mite.spawnTimer = 0.4;
            ctx.room.enemies.push(mite);
          }
          e.actionPhase = 1;
          e.attackCooldown = 2.25;
        } else if (beat <= 1) {
          // Beat 1: Bioluminescent healing mist pulse!
          e.healPulseTimer = 0.75;
          ctx.sound.playPickup(false);
          ctx.particles.spawnBurst(e.x, e.y, 12, '#a3ff57', 24, 82, 0.16, 0.36, 2);
          ctx.particles.spawnText(e.x, e.y - 24, 'MYCELIAL MIST!', '#a3ff57', 0.7);
          for (const ally of ctx.room.enemies) {
            if (ally.id === e.id || ally.hp <= 0 || ally.spawnTimer > 0) continue;
            if (dist(e.x, e.y, ally.x, ally.y) <= 112) {
              ally.hp = Math.min(ally.maxHp, ally.hp + Math.round(ally.maxHp * 0.14));
              ally.hasteTimer = Math.max(ally.hasteTimer, 2.8);
              ctx.particles.spawnBurst(ally.x, ally.y, 5, '#b8ff57', 16, 48, 0.12, 0.25, 2);
            }
          }
          e.actionPhase = 2;
          e.attackCooldown = 2.15;
        } else {
          // Beat 2: Swell & telegraph blinding spore wave!
          e.telegraphTimer = 0.76;
          ctx.particles.spawnText(e.x, e.y - 24, 'SPORE WAVE!', '#f576d1', 0.65);
        }
      }
    }
  } else if (e.kind === 'void_moth') {
    // Depth VII Starlight Moth: iridescent cosmic moth sweeping wide arcs while dropping delayed Star-Dust Mines!
    const sweep = toPlayerAng + Math.PI * 0.45 * (e.id % 2 === 0 ? 1 : -1) + Math.sin(e.animTimer * 3.4 + e.id) * 0.65;
    e.vx += (Math.cos(sweep + blindWobble) * spd - e.vx) * Math.min(1, dt * 4.5);
    e.vy += (Math.sin(sweep + blindWobble) * spd - e.vy) * Math.min(1, dt * 4.5);
    if (Math.random() < dt * 8) {
      ctx.particles.spawnBurst(e.x, e.y, 1, '#ffe382', 8, 22, 0.12, 0.24, 1.5);
    }
    e.attackCooldown -= dt * speedMult * cadenceBoost;
    if (e.attackCooldown <= 0) {
      const liveMines = ctx.projectiles.filter((pr) => pr.starMine && !pr.fromPlayer).length;
      if (liveMines < 4) {
        fireStarDustMine(ctx, e.x, e.y, 1.45);
        ctx.particles.spawnBurst(e.x, e.y, 6, '#d996ff', 16, 52, 0.12, 0.25, 2);
      } else {
        fireEnemyBolt(ctx, e.x, e.y, toPlayerAng + blindWobble, 136 * bulletSpdScale, '#d996ff', '#ffffff', 3.4);
      }
      e.attackCooldown = 1.65;
    }
  } else if (e.kind === 'gravity_monolith') {
    // Depth VII Singularity Obelisk: alternates Gravitational Pull (Dash out!) and an expanding Golden Repulsion Ring!
    if ((e.repelPulseTimer ?? 0) > 0) {
      e.repelPulseTimer = Math.max(0, (e.repelPulseTimer ?? 0) - dt);
    }
    const roomCx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
    const roomCy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
    const driftAng = dist(e.x, e.y, roomCx, roomCy) > 68 ? angleBetween(e.x, e.y, roomCx, roomCy) : e.animTimer * 0.7 + e.id;
    const pullDamp = (e.inhaleTimer ?? 0) > 0 ? 0.25 : 1.0;
    e.vx += (Math.cos(driftAng) * spd * pullDamp - e.vx) * Math.min(1, dt * 3.0);
    e.vy += (Math.sin(driftAng) * spd * pullDamp - e.vy) * Math.min(1, dt * 3.0);

    if ((e.inhaleTimer ?? 0) > 0) {
      e.inhaleTimer = Math.max(0, (e.inhaleTimer ?? 0) - dt);
      const dReal = dist(e.x, e.y, p.x, p.y);
      if (dReal > e.radius + p.radius + 8 && dReal < 195 && p.dashTimer <= 0) {
        const pullAng = angleBetween(p.x, p.y, e.x, e.y);
        const pullSpeed = (1 - dReal / 215) * 48 + 30;
        p.x = clamp(p.x + Math.cos(pullAng) * pullSpeed * dt, ROOM_OFFSET_X + p.radius, ROOM_OFFSET_X + ROOM_INNER_W - p.radius);
        p.y = clamp(p.y + Math.sin(pullAng) * pullSpeed * dt, ROOM_OFFSET_Y + p.radius, ROOM_OFFSET_Y + ROOM_INNER_H - p.radius);
        for (let r = 0; r < ROOM_ROWS; r++) {
          for (let c = 0; c < ROOM_COLS; c++) {
            const tk = ctx.room.tiles[r][c];
            if (isNonBlockingFloorTile(tk) || tk === 'pit') continue;
            const res = resolveCircleRect(
              p.x,
              p.y,
              p.radius,
              ROOM_OFFSET_X + c * TILE_SIZE + 2,
              ROOM_OFFSET_Y + r * TILE_SIZE + 2,
              TILE_SIZE - 4,
              TILE_SIZE - 4,
            );
            if (res.collided) {
              p.x = res.x;
              p.y = res.y;
            }
          }
        }
        p.vx += Math.cos(pullAng) * pullSpeed * dt * 1.8;
        p.vy += Math.sin(pullAng) * pullSpeed * dt * 1.8;
      }
      if ((e.inhaleTimer ?? 0) <= 0) {
        // Flip polarity -> GOLDEN REPULSION RING!
        e.repelPulseTimer = 0.56;
        ctx.sound.playHit(true);
        ctx.shake = Math.max(ctx.shake, 4.2);
        ctx.particles.spawnShockwave(e.x, e.y, 112, '#ffe382', 0.34);
        ctx.particles.spawnBurst(e.x, e.y, 16, '#ffe382', 36, 125, 0.16, 0.4, 2);
        ctx.particles.spawnText(e.x, e.y - 24, 'REPULSE!', '#ffe382', 0.7);
        if (dReal < 120 && p.dashTimer <= 0) {
          const pushAng = angleBetween(e.x, e.y, p.x, p.y);
          p.x = clamp(p.x + Math.cos(pushAng) * 28, ROOM_OFFSET_X + p.radius, ROOM_OFFSET_X + ROOM_INNER_W - p.radius);
          p.y = clamp(p.y + Math.sin(pushAng) * 28, ROOM_OFFSET_Y + p.radius, ROOM_OFFSET_Y + ROOM_INNER_H - p.radius);
          p.vx += Math.cos(pushAng) * 145;
          p.vy += Math.sin(pushAng) * 145;
        }
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2 + e.animTimer * 0.3;
          fireEnemyBolt(ctx, e.x, e.y, a, 106 * bulletSpdScale, k % 2 === 0 ? '#ffe382' : '#c77dff', '#ffffff', 3.8);
        }
        e.attackCooldown = 2.45;
      }
    } else {
      e.attackCooldown -= dt * speedMult * cadenceBoost;
      if (e.attackCooldown <= 0 && dToPlayer < 215) {
        e.inhaleTimer = 1.45;
        ctx.particles.spawnText(e.x, e.y - 24, 'SINGULARITY!', '#d996ff', 0.65);
      }
    }
  } else if (e.kind === 'blood_cherub') {
    // Depth VIII Ocular Seraph-Imp: agile crimson eye-angel flanking room edges & firing telegraphed twin ruby lances!
    if (e.telegraphTimer > 0) {
      e.vx *= 0.8;
      e.vy *= 0.8;
      e.telegraphTimer -= dt;
      if (e.telegraphTimer > 0.18) {
        e.telegraphAngle = toPlayerAng + blindWobble;
      }
      if (e.telegraphTimer <= 0) {
        ctx.sound.playHeroCue('snipe');
        const perpX = -Math.sin(e.telegraphAngle) * 6;
        const perpY = Math.cos(e.telegraphAngle) * 6;
        fireEnemyBolt(ctx, e.x + perpX, e.y + perpY, e.telegraphAngle, 184 * bulletSpdScale, '#ff3b5c', '#fff0f3', 3.4);
        fireEnemyBolt(ctx, e.x - perpX, e.y - perpY, e.telegraphAngle, 184 * bulletSpdScale, '#ff3b5c', '#fff0f3', 3.4);
        e.attackCooldown = 1.7;
      }
    } else {
      const desired =
        dToPlayer < 110 ? toPlayerAng + Math.PI : dToPlayer > 195 ? toPlayerAng : toPlayerAng + (e.id % 2 === 0 ? 1.38 : -1.38);
      const flank = desired + Math.sin(e.animTimer * 6 + e.id) * 0.3 + blindWobble;
      e.vx += (Math.cos(flank) * spd - e.vx) * Math.min(1, dt * 5.2);
      e.vy += (Math.sin(flank) * spd - e.vy) * Math.min(1, dt * 5.2);
      e.attackCooldown -= dt * speedMult * cadenceBoost;
      if (e.attackCooldown <= 0 && dToPlayer < 245) {
        e.telegraphTimer = 0.42;
        e.telegraphAngle = toPlayerAng + blindWobble;
      }
    }
  } else if (e.kind === 'abyssal_beholder_hulk') {
    // Depth VIII Dread Eye-Colossus: towering rogue Elder Beholder cycling Sweeping Eye-Beam -> Antimagic Ward -> Telekinetic Slam!
    const beat = e.actionPhase ?? 0;
    if ((e.wardTimer ?? 0) > 0) {
      e.wardTimer = Math.max(0, (e.wardTimer ?? 0) - dt);
    }

    if (e.beamActiveTimer > 0) {
      // Beat 0 Active: Sweeping Crimson Disintegration Beam!
      e.vx *= 0.78;
      e.vy *= 0.78;
      e.beamActiveTimer = Math.max(0, e.beamActiveTimer - dt);
      const sweepDir = e.id % 2 === 0 ? 1 : -1;
      e.beamAngle += sweepDir * 0.92 * dt;
      const end = raycastBeam(ctx, e.x, e.y - 2, e.beamAngle, 290, false);
      ctx.beams.push({
        x1: e.x,
        y1: e.y - 2,
        x2: end.x,
        y2: end.y,
        color: '#ff3b5c',
        coreColor: '#ffe08a',
        width: 6,
        life: 0.06,
        maxLife: 0.06,
        hostile: true,
      });
      const hitR = p.radius + 4;
      if (pointToSegmentDistSq(p.x, p.y, e.x, e.y - 2, end.x, end.y).distSq <= hitR * hitR) {
        hitPlayer(ctx, 1);
      }
      if (e.beamActiveTimer <= 0) {
        e.actionPhase = 1;
        e.attackCooldown = 1.65;
      }
    } else if (e.telegraphTimer > 0) {
      e.vx *= 0.75;
      e.vy *= 0.75;
      e.telegraphTimer -= dt;
      if (beat === 0 && e.telegraphTimer > 0.28) {
        e.telegraphAngle = toPlayerAng + blindWobble;
      }
      if (e.telegraphTimer <= 0) {
        if (beat === 0) {
          // Launch Sweeping Eye-Beam starting slightly offset from locked target angle!
          const sweepDir = e.id % 2 === 0 ? 1 : -1;
          e.beamAngle = e.telegraphAngle - sweepDir * 0.52;
          e.beamActiveTimer = 1.12;
          ctx.sound.playCentralEye();
        } else {
          // Beat 2: Telekinetic Floor Slam shockwave + 6 imperial gold orbs!
          ctx.shake = Math.max(ctx.shake, 5.5);
          ctx.sound.playHit(true);
          const slamR = 58;
          ctx.particles.spawnShockwave(e.x, e.y, slamR, '#edd06b', 0.3);
          ctx.particles.spawnBurst(e.x, e.y, 18, '#ff4757', 35, 125, 0.18, 0.44, 2.5);
          if (dist(e.x, e.y, p.x, p.y) <= slamR + p.radius - 4) {
            hitPlayer(ctx, 1);
          }
          for (let k = 0; k < 6; k++) {
            fireEnemyBolt(ctx, e.x, e.y, (k / 6) * Math.PI * 2 + e.animTimer * 0.4, 114 * bulletSpdScale, '#edd06b', '#ffffff', 4.0);
          }
          e.actionPhase = 0;
          e.attackCooldown = 1.95;
        }
      }
    } else {
      const orbitAng = dToPlayer > 155 ? toPlayerAng : toPlayerAng + Math.PI * 0.4 * (e.id % 2 === 0 ? 1 : -1);
      e.vx += (Math.cos(orbitAng + blindWobble) * spd - e.vx) * Math.min(1, dt * 3.8);
      e.vy += (Math.sin(orbitAng + blindWobble) * spd - e.vy) * Math.min(1, dt * 3.8);
      e.attackCooldown -= dt * speedMult * cadenceBoost;
      if (e.attackCooldown <= 0 && dToPlayer < 235) {
        if (beat === 0) {
          e.telegraphTimer = 0.76;
          e.telegraphAngle = toPlayerAng + blindWobble;
          ctx.particles.spawnText(e.x, e.y - 24, 'EYE BEAM!', '#ff5975', 0.65);
        } else if (beat === 1) {
          // Beat 1: Raise brief Antimagic Ward + fire 4 crisp violet bolts
          e.wardTimer = 1.75;
          ctx.sound.playShieldBlock(true);
          ctx.particles.spawnShockwave(e.x, e.y, 34, '#c77dff', 0.25);
          ctx.particles.spawnText(e.x, e.y - 24, 'ANTIMAGIC WARD!', '#d699ff', 0.7);
          for (let k = 0; k < 4; k++) {
            fireEnemyBolt(ctx, e.x, e.y, toPlayerAng + (k - 1.5) * 0.34, 126 * bulletSpdScale, '#c77dff', '#ffffff', 3.8);
          }
          e.actionPhase = 2;
          e.attackCooldown = 1.9;
        } else {
          e.telegraphTimer = 0.72;
          ctx.particles.spawnText(e.x, e.y - 24, 'TELEKINETIC SLAM!', '#edd06b', 0.65);
        }
      }
    }
  } else if (e.kind === 'intellect_devourer') {
    // Secret Floor B: Rapid four-legged brain-hound that scuttles fast and telegraphs a snappy lunge pounce!
    if (e.stateTimer > 0 && e.telegraphTimer <= 0) {
      e.stateTimer = Math.max(0, e.stateTimer - dt);
      const pounceSpd = 218 * speedMult;
      e.vx = Math.cos(e.telegraphAngle) * pounceSpd;
      e.vy = Math.sin(e.telegraphAngle) * pounceSpd;
      if (e.stateTimer <= 0) {
        e.vx *= 0.3;
        e.vy *= 0.3;
        e.attackCooldown = 1.45;
      }
    } else if (e.telegraphTimer > 0) {
      e.vx *= 0.72;
      e.vy *= 0.72;
      e.telegraphTimer -= dt;
      if (e.telegraphTimer > 0.14) {
        e.telegraphAngle = toPlayerAng + blindWobble;
      }
      if (e.telegraphTimer <= 0) {
        e.stateTimer = 0.32;
        ctx.particles.spawnBurst(e.x, e.y, 5, '#e85ce0', 24, 72, 0.12, 0.24, 2);
      }
    } else {
      const navAng = getGroundedChaseAngle(ctx.room, e, targetX, targetY) + blindWobble;
      e.vx += (Math.cos(navAng) * spd - e.vx) * Math.min(1, dt * 6.2);
      e.vy += (Math.sin(navAng) * spd - e.vy) * Math.min(1, dt * 6.2);
      e.attackCooldown -= dt * speedMult * cadenceBoost;
      if (e.attackCooldown <= 0 && dToPlayer < 135 && hasClearGroundedPath(ctx.room, e.x, e.y, targetX, targetY, e.radius)) {
        e.telegraphTimer = 0.38;
        e.telegraphAngle = toPlayerAng + blindWobble;
      }
    }
  } else if (e.kind === 'mind_thrall') {
    // Secret Floor B: Brine-soaked thrall firing psi-bolts (+35% cadence when linked to a live Illithid Arcanist!)
    const arcanistBoost = ctx.room.enemies.some((o) => o.kind === 'illithid_arcanist' && o.hp > 0) ? 1.35 : 1.0;
    const navAng = getGroundedChaseAngle(ctx.room, e, targetX, targetY) + blindWobble;
    const desired = dToPlayer < 90 ? toPlayerAng + Math.PI : navAng;
    e.vx += (Math.cos(desired) * spd - e.vx) * Math.min(1, dt * 4.2);
    e.vy += (Math.sin(desired) * spd - e.vy) * Math.min(1, dt * 4.2);
    e.attackCooldown -= dt * speedMult * cadenceBoost * arcanistBoost;
    if (e.attackCooldown <= 0 && dToPlayer < 245) {
      fireEnemyBolt(ctx, e.x, e.y, toPlayerAng + blindWobble, 148 * bulletSpdScale, '#5cf2de', '#ffffff', 3.6);
      e.attackCooldown = 1.65;
    }
  } else if (e.kind === 'illithid_arcanist') {
    // Secret Floor B: Floating Mind-Flayer caster firing 3-bolt curving psychic fans + defensive blink!
    e.stateTimer = Math.max(0, e.stateTimer - dt);
    if (dToPlayer < 82 && e.stateTimer <= 0) {
      e.stateTimer = 4.2;
      const oldX = e.x;
      const oldY = e.y;
      const spots: [number, number][] = [
        [ROOM_OFFSET_X + 76, ROOM_OFFSET_Y + 52],
        [ROOM_OFFSET_X + ROOM_INNER_W - 76, ROOM_OFFSET_Y + 52],
        [ROOM_OFFSET_X + 76, ROOM_OFFSET_Y + ROOM_INNER_H - 52],
        [ROOM_OFFSET_X + ROOM_INNER_W - 76, ROOM_OFFSET_Y + ROOM_INNER_H - 52],
      ];
      const far = spots.filter(([sx, sy]) => dist(sx, sy, p.x, p.y) > 95);
      const [nx, ny] = ctx.rng.pick(far.length > 0 ? far : spots);
      ctx.particles.spawnShockwave(oldX, oldY, 24, '#e85ce0', 0.22);
      e.x = nx;
      e.y = ny;
      ctx.particles.spawnShockwave(nx, ny, 24, '#5cf2de', 0.22);
      ctx.particles.spawnText(nx, ny - 16, 'PSI BLINK!', '#e85ce0', 0.65);
    } else if (e.telegraphTimer > 0) {
      e.vx *= 0.78;
      e.vy *= 0.78;
      e.telegraphTimer -= dt;
      if (e.telegraphTimer <= 0) {
        ctx.sound.playHeroCue('snipe');
        for (let k = -1; k <= 1; k++) {
          fireEnemyBolt(ctx, e.x, e.y, toPlayerAng + k * 0.24 + blindWobble, 146 * bulletSpdScale, '#e85ce0', '#5cf2de', 4.0);
        }
        e.attackCooldown = 1.9;
      }
    } else {
      const orbit = dToPlayer > 175 ? toPlayerAng : toPlayerAng + (e.id % 2 === 0 ? 1.25 : -1.25);
      e.vx += (Math.cos(orbit + blindWobble) * spd - e.vx) * Math.min(1, dt * 3.8);
      e.vy += (Math.sin(orbit + blindWobble) * spd - e.vy) * Math.min(1, dt * 3.8);
      e.attackCooldown -= dt * speedMult * cadenceBoost;
      if (e.attackCooldown <= 0 && dToPlayer < 260) {
        e.telegraphTimer = 0.48;
        e.telegraphAngle = toPlayerAng + blindWobble;
      }
    }
  } else if (e.kind === 'synapse_node') {
    // Secret Boss B Anchor: Smoothly orbits Xyrath powering Psionic Membrane!
    const xyrath = ctx.room.enemies.find((o) => o.kind === 'boss_xyrath' && o.hp > 0);
    if (!xyrath) {
      e.hp = 0;
      return;
    }
    e.orbitAngle = (e.orbitAngle ?? 0) + dt * (xyrath.phase >= 2 ? 1.4 : 1.05);
    const tx = clamp(xyrath.x + Math.cos(e.orbitAngle) * 74, ROOM_OFFSET_X + 26, ROOM_OFFSET_X + ROOM_INNER_W - 26);
    const ty = clamp(xyrath.y + Math.sin(e.orbitAngle) * 56, ROOM_OFFSET_Y + 26, ROOM_OFFSET_Y + ROOM_INNER_H - 26);
    e.vx = (tx - e.x) * 8;
    e.vy = (ty - e.y) * 8;
    e.attackCooldown -= dt * speedMult;
    if (e.attackCooldown <= 0) {
      fireEnemyBolt(ctx, e.x, e.y, toPlayerAng, 128 * bulletSpdScale, '#5cf2de', '#ffffff', 3.4);
      e.attackCooldown = 2.6;
    }
  } else if (e.kind === 'kuo_toa_whip') {
    // Black Loch Kuo-Toa Whip: scaly fish-priest strafing at mid-range & hurling 3-orb brine-net salvos!
    const desired =
      dToPlayer < 88 ? toPlayerAng + Math.PI : dToPlayer > 175 ? toPlayerAng : toPlayerAng + (e.id % 2 === 0 ? 1.15 : -1.15);
    const navAng = getGroundedChaseAngle(ctx.room, e, e.x + Math.cos(desired) * 48, e.y + Math.sin(desired) * 48) + blindWobble;
    e.vx += (Math.cos(navAng) * spd - e.vx) * Math.min(1, dt * 4.0);
    e.vy += (Math.sin(navAng) * spd - e.vy) * Math.min(1, dt * 4.0);
    if (e.telegraphTimer > 0) {
      e.vx *= 0.72;
      e.vy *= 0.72;
      e.telegraphTimer -= dt;
      if (e.telegraphTimer <= 0) {
        ctx.sound.playHit(false);
        for (let k = -1; k <= 1; k++) {
          fireEnemyBolt(ctx, e.x, e.y, e.telegraphAngle + k * 0.22, 134 * bulletSpdScale, '#3ee8c8', '#d4fff8', 4.0);
        }
        e.attackCooldown = 1.95;
      }
    } else {
      e.attackCooldown -= dt * speedMult * cadenceBoost;
      if (e.attackCooldown <= 0 && dToPlayer < 235) {
        e.telegraphTimer = 0.45;
        e.telegraphAngle = toPlayerAng + blindWobble;
      }
    }
  } else if (e.kind === 'chuul_stalker') {
    // Black Loch Chuul Stalker: armored abyssal crustacean executing heavy pincer lunges + 6-way paralytic pulse!
    if (e.stateTimer > 0 && e.telegraphTimer <= 0) {
      e.stateTimer -= dt;
      e.vx = Math.cos(e.telegraphAngle) * 178 * speedMult;
      e.vy = Math.sin(e.telegraphAngle) * 178 * speedMult;
      if (e.stateTimer <= 0) {
        e.vx *= 0.25;
        e.vy *= 0.25;
        ctx.particles.spawnShockwave(e.x, e.y, 38, '#54f2a8', 0.26);
        for (let k = 0; k < 6; k++) {
          fireEnemyBolt(ctx, e.x, e.y, (k / 6) * Math.PI * 2 + e.telegraphAngle, 114 * bulletSpdScale, '#54f2a8', '#ffffff', 3.8);
        }
        e.attackCooldown = 2.05;
      }
    } else if (e.telegraphTimer > 0) {
      e.vx *= 0.72;
      e.vy *= 0.72;
      e.telegraphTimer -= dt;
      if (e.telegraphTimer > 0.2) e.telegraphAngle = toPlayerAng + blindWobble;
      if (e.telegraphTimer <= 0) {
        ctx.sound.playHit(true);
        ctx.particles.spawnBurst(e.x, e.y, 10, '#4af5d8', 22, 85, 0.14, 0.34, 2);
        e.stateTimer = 0.44;
      }
    } else {
      const navAng = getGroundedChaseAngle(ctx.room, e, targetX, targetY) + blindWobble;
      e.vx += (Math.cos(navAng) * spd - e.vx) * Math.min(1, dt * 3.5);
      e.vy += (Math.sin(navAng) * spd - e.vy) * Math.min(1, dt * 3.5);
      e.attackCooldown -= dt * speedMult * cadenceBoost;
      if (e.attackCooldown <= 0 && dToPlayer < 175) {
        e.telegraphTimer = 0.58;
        e.telegraphAngle = toPlayerAng + blindWobble;
        ctx.particles.spawnText(e.x, e.y - 20, 'PINCER LUNGE!', '#78ffe0', 0.58);
      }
    }
  } else if (e.kind === 'skum_servitor') {
    // Black Loch Skum Servitor: fast amphibious Aboleth thrall weaving in packs & spitting mucus bolts!
    const navAng = getGroundedChaseAngle(ctx.room, e, targetX, targetY) + Math.sin(e.animTimer * 5.2 + e.id) * 0.35 + blindWobble;
    e.vx += (Math.cos(navAng) * spd - e.vx) * Math.min(1, dt * 5.2);
    e.vy += (Math.sin(navAng) * spd - e.vy) * Math.min(1, dt * 5.2);
    e.attackCooldown -= dt * speedMult * cadenceBoost;
    if (e.attackCooldown <= 0 && dToPlayer < 190) {
      fireEnemyBolt(ctx, e.x, e.y, toPlayerAng + blindWobble, 138 * bulletSpdScale, '#5cf28c', '#e6ffea', 3.5);
      e.attackCooldown = 1.65;
    }
  } else if (e.kind === 'abyssal_jelly') {
    // Black Loch Abyssal Jelly: floating bioluminescent medusa drifting over pits & pulsing shocking sea-rings!
    const sway = toPlayerAng + Math.sin(e.animTimer * 2.4 + e.id) * 1.15 + blindWobble;
    const scale = dToPlayer < 75 ? -0.5 : 0.85;
    e.vx += (Math.cos(sway) * spd * scale - e.vx) * Math.min(1, dt * 3.2);
    e.vy += (Math.sin(sway) * spd * scale - e.vy) * Math.min(1, dt * 3.2);
    if (e.telegraphTimer > 0) {
      e.telegraphTimer -= dt;
      if (e.telegraphTimer <= 0) {
        ctx.particles.spawnShockwave(e.x, e.y, 44, '#6ef7ff', 0.28);
        for (let k = 0; k < 6; k++) {
          fireEnemyBolt(ctx, e.x, e.y, (k / 6) * Math.PI * 2 + e.animTimer * 0.4, 118 * bulletSpdScale, '#6ef7ff', '#ffffff', 3.6);
        }
        e.attackCooldown = 2.35;
      }
    } else {
      e.attackCooldown -= dt * speedMult * cadenceBoost;
      if (e.attackCooldown <= 0) {
        e.telegraphTimer = 0.46;
      }
    }
  } else if (e.kind === 'sunken_angler') {
    // Black Loch Sunken Angler: shadowy lure-beast that dives into the depths & resurfaces with a blinding lantern volley!
    if (e.submergeTimer > 0) {
      e.submergeTimer -= dt;
      const stalkAng = angleBetween(e.x, e.y, targetX, targetY);
      e.vx = Math.cos(stalkAng) * spd * 1.45;
      e.vy = Math.sin(stalkAng) * spd * 1.45;
      if (e.submergeTimer <= 0) {
        ctx.sound.playHit(true);
        ctx.particles.spawnShockwave(e.x, e.y, 42, '#ffe066', 0.3);
        ctx.particles.spawnBurst(e.x, e.y, 12, '#78ffe0', 24, 95, 0.16, 0.38, 2);
        for (let k = -2; k <= 2; k++) {
          fireEnemyBolt(ctx, e.x, e.y, toPlayerAng + k * 0.24, 140 * bulletSpdScale, '#ffe066', '#ffffff', 3.9);
        }
        e.attackCooldown = 2.4;
      }
    } else {
      const orbit = toPlayerAng + Math.sin(e.animTimer * 2.2 + e.id) * 0.65 + blindWobble;
      e.vx += (Math.cos(orbit) * spd - e.vx) * Math.min(1, dt * 3.8);
      e.vy += (Math.sin(orbit) * spd - e.vy) * Math.min(1, dt * 3.8);
      e.attackCooldown -= dt * speedMult * cadenceBoost;
      if (e.attackCooldown <= 0 && dToPlayer < 215) {
        e.submergeTimer = 1.05;
        ctx.particles.spawnShockwave(e.x, e.y, 26, '#286678', 0.24);
        ctx.particles.spawnText(e.x, e.y - 18, 'LURE DIVE!', '#ffe066', 0.65);
      }
    }
  } else if (e.kind === 'loch_sluice_pylon') {
    // Sunken Rune Sluice: stationary basalt seal pulsing radial tidal defense rings every 3.0s!
    e.vx = 0;
    e.vy = 0;
    e.attackCooldown -= dt * speedMult;
    if (e.attackCooldown <= 0) {
      e.attackCooldown = 3.0;
      ctx.particles.spawnShockwave(e.x, e.y, 52, '#4af5d8', 0.32);
      for (let k = 0; k < 8; k++) {
        fireEnemyBolt(ctx, e.x, e.y, (k / 8) * Math.PI * 2 + e.animTimer * 0.3, 108 * bulletSpdScale, '#4af5d8', '#ffffff', 3.6);
      }
    }
  } else if (e.kind === 'aboleth_spire') {
    // S'gothra Phase-Gate Abyssal Tentacle Spire: lashes aimed twin brine bolts until shattered!
    e.vx = 0;
    e.vy = 0;
    e.attackCooldown -= dt * speedMult;
    if (e.attackCooldown <= 0) {
      e.attackCooldown = 2.1;
      for (const off of [-0.15, 0.15]) {
        fireEnemyBolt(ctx, e.x, e.y, toPlayerAng + off, 128 * bulletSpdScale, '#3ee8c8', '#ffffff', 3.8);
      }
      ctx.particles.spawnShockwave(e.x, e.y, 24, '#3ee8c8', 0.2);
    }
  } else if (e.kind === 'aboleth_mirage') {
    // S'gothra Phase-Gate Phantasmal Mirage: orbits the Loch boss chamber firing psychic crimson orbs!
    const aboleth = ctx.room.enemies.find((o) => o.kind === 'boss_aboleth' && o.hp > 0);
    if (!aboleth) {
      e.hp = 0;
      return;
    }
    e.orbitAngle = (e.orbitAngle ?? 0) + dt * 1.15;
    const tx = clamp(aboleth.x + Math.cos(e.orbitAngle) * 86, ROOM_OFFSET_X + 26, ROOM_OFFSET_X + ROOM_INNER_W - 26);
    const ty = clamp(aboleth.y + Math.sin(e.orbitAngle) * 62, ROOM_OFFSET_Y + 26, ROOM_OFFSET_Y + ROOM_INNER_H - 26);
    e.vx = (tx - e.x) * 6.5;
    e.vy = (ty - e.y) * 6.5;
    e.attackCooldown -= dt * speedMult;
    if (e.attackCooldown <= 0) {
      fireEnemyBolt(ctx, e.x, e.y, toPlayerAng, 134 * bulletSpdScale, '#ff4769', '#ffd4e0', 3.8);
      e.attackCooldown = 2.25;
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
  const isRicochetShell = e.kind === 'shellback' && e.shellTimer > 0;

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

  // Depth V Permafrost Golem (Glacier Mammoth): uncontrollable Glacial Slide Charge shatters on wall impact into an icy shock-ring!
  if (e.kind === 'glacier_mammoth' && hitHardWall && e.stateTimer > 0 && e.telegraphTimer <= 0) {
    e.stateTimer = 0;
    e.vx = 0;
    e.vy = 0;
    e.attackCooldown = 2.25;
    ctx.shake = Math.max(ctx.shake, 5.5);
    ctx.sound.playShieldBlock(true);
    ctx.particles.spawnShockwave(e.x, e.y, 48, '#80f5ff', 0.3);
    ctx.particles.spawnBurst(e.x, e.y, 18, '#c4fbff', 36, 128, 0.18, 0.44, 2.5);
    ctx.particles.spawnText(e.x, e.y - 22, 'GLACIER CRASH!', '#99f6ff', 0.8);
    const bulletScale = 1.07 + Math.min(7, e.floorLevel - 1) * 0.058;
    for (let k = 0; k < 6; k++) {
      fireEnemyBolt(
        ctx,
        e.x,
        e.y,
        (k / 6) * Math.PI * 2 + e.animTimer * 0.3,
        120 * bulletScale,
        '#80f5ff',
        '#ffffff',
        3.8,
        undefined,
        false,
        1,
        2.2,
      );
    }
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
