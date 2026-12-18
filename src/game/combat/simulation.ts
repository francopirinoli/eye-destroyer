import { ENEMY_ARCHETYPES } from '../../content/enemies';
import { getEyeStatusProcChance } from '../../content/eyes';
import { angleBetween, clamp, dist, pointToSegmentDistSq, resolveCircleRect } from '../../engine/math';
import { getEffectiveDamageMult, getSynergyPower, getWarpSigilPairs, hasSynergy } from '../beholder';
import { makePickup } from '../dungeon';
import {
  Enemy,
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
  applyCalcifyOrPetrify,
  breakTile,
  damageEnemy,
  detonateBarrel,
  detonateBarrelAt,
  detonateBrazier,
  detonateMortar,
  detonatePyreMine,
  detonateSporeMine,
  explodeBomb,
  hitPlayer,
  implodeGravityWell,
  openSarcophagus,
  popSporeBulb,
  raycastBeam,
  scorchMyceliumInRadius,
  spawnStasisPool,
  splashBilePool,
} from './damage';
import { updateEnemies } from './enemyAI';
import {
  checkRoomClear,
  updatePickupsAndPedestals,
  updateRoomHazardsAndArena,
} from './interactions';
import { fireEnemyBolt, getTileAtWorld, spawnPlayerProjectile } from './projectiles';
import { CombatContext } from './types';
import { updateCentralEyeActive, updatePlayerWeapons } from './weapons';
import { updatePlayerDashEffects } from './dash';
import { damageFriendlyMinion, updateFriendlyMinions } from './minions';

function spawnFractalSplit(ctx: CombatContext, pr: Projectile): void {
  const depth = pr.fractalDepth ?? 0;
  if (depth <= 0) return;
  pr.fractalDepth = 0;
  const baseAng = Math.atan2(pr.vy, pr.vx);
  const baseSpd = Math.max(155, Math.hypot(pr.vx, pr.vy) * 1.08);
  const nextDepth = depth - 1;
  const isKaleidoscope = hasSynergy(ctx.player, 'kaleidoscope_cataclysm');
  const isRicochet = hasSynergy(ctx.player, 'sacred_ricochet');
  const synPow = getSynergyPower(ctx.player);
  const shardCount = 3;

  ctx.particles.spawnShockwave(pr.x, pr.y, 18, '#6cf2ff', 0.16);
  ctx.particles.spawnBurst(pr.x, pr.y, 6, '#ff9cf5', 20, 72, 0.12, 0.26, 2);

  for (let k = 0; k < shardCount; k++) {
    const a = baseAng + (k - 1) * 1.05 + (nextDepth === 0 ? 0.2 : 0);
    const child = spawnPlayerProjectile(
      ctx,
      pr.x,
      pr.y,
      a,
      baseSpd,
      pr.damage * 0.56,
      k === 1 ? '#ff9cf5' : '#6cf2ff',
      '#ffffff',
      0.52,
      'fractal_prism',
      pr.tier ?? 1,
      (pr.tier ?? 1) >= 3 || isRicochet ? 1 : 0,
      false,
      20,
    );
    child.fractalDepth = nextDepth;
    child.radius = Math.max(3.2, pr.radius - 1.4);
    if ((pr.tier ?? 1) >= 3 && nextDepth === 0) child.homing = true;

    if (isKaleidoscope) {
      const end = raycastBeam(ctx, pr.x, pr.y, a, 115, false, false);
      ctx.beams.push({
        x1: pr.x,
        y1: pr.y,
        x2: end.x,
        y2: end.y,
        color: '#8cf7ff',
        coreColor: '#ffffff',
        width: 2.2,
        life: 0.14,
        maxLife: 0.14,
      });
      for (const foe of ctx.room.enemies) {
        if (foe.hp <= 0 || foe.submergeTimer > 0) continue;
        const seg = pointToSegmentDistSq(foe.x, foe.y, pr.x, pr.y, end.x, end.y);
        if (seg.distSq <= (foe.radius + 5) * (foe.radius + 5)) {
          damageEnemy(ctx, foe, pr.damage * 0.35 * synPow, '#8cf7ff', a, 15, 'prism_lance', pr.tier ?? 1);
        }
      }
    }
  }
}

function updateMirrorTurrets(ctx: CombatContext, isFiring: boolean, dt: number): void {
  const p = ctx.player;
  const turrets = p.mirrorTurrets;
  if (!turrets || turrets.length === 0) return;

  const ambush = hasSynergy(p, 'spectral_ambush');
  const triGuard = hasSynergy(p, 'triangulation_guard');
  const temporal = hasSynergy(p, 'temporal_afterimage');
  const synPow = getSynergyPower(p);
  const dmgMult = getEffectiveDamageMult(p);

  for (let i = turrets.length - 1; i >= 0; i--) {
    const t = turrets[i];
    t.life -= dt;
    if (t.life <= 0) {
      ctx.particles.spawnBurst(t.x, t.y, 6, '#78e6ff', 16, 55, 0.12, 0.25, 2);
      turrets.splice(i, 1);
      continue;
    }

    if (temporal) {
      t.stasisTimer -= dt;
      if (t.stasisTimer <= 0) {
        t.stasisTimer = 2.4;
        spawnStasisPool(ctx, t.x, t.y, 1);
      }
    }

    t.fireTimer -= dt;
    const hasEnemies = ctx.room.enemies.some((e) => e.hp > 0 && e.spawnTimer <= 0 && e.submergeTimer <= 0);
    if (t.fireTimer <= 0 && (isFiring || hasEnemies)) {
      t.fireTimer = t.tier >= 2 ? 0.34 : 0.44;
      let aimA = angleBetween(t.x, t.y, p.aimX, p.aimY);
      if (!isFiring) {
        let nearest: Enemy | null = null;
        let bestD = 260;
        for (const e of ctx.room.enemies) {
          if (e.hp <= 0 || e.spawnTimer > 0 || e.submergeTimer > 0) continue;
          const d = dist(t.x, t.y, e.x, e.y);
          if (d < bestD) {
            bestD = d;
            nearest = e;
          }
        }
        if (nearest) aimA = angleBetween(t.x, t.y, nearest.x, nearest.y);
      }
      const shots = triGuard ? 2 : 1;
      for (let s = 0; s < shots; s++) {
        const off = shots === 1 ? 0 : (s - 0.5) * 0.14;
        const pr = spawnPlayerProjectile(
          ctx,
          t.x,
          t.y,
          aimA + off,
          290,
          9.5 * dmgMult * (ambush ? 1.35 * synPow : 1),
          ambush ? '#85ffe6' : '#78e6ff',
          '#ffffff',
          0.85,
          'mirror_twin',
          t.tier,
          0,
          t.tier >= 2,
          20,
        );
        pr.radius = 3.2;
        pr.ignoreObstacles = ambush;
        pr.ignoreShield = ambush;
        if (t.tier >= 3) pr.homing = true;
      }
    }
  }
}

function updateProjectiles(ctx: CombatContext, dt: number, chronoActive: boolean): void {
  const p = ctx.player;

  for (let i = ctx.projectiles.length - 1; i >= 0; i--) {
    const pr = ctx.projectiles[i];
    const projDt = !pr.fromPlayer && chronoActive ? dt * 0.2 : dt;
    pr.life -= projDt;
    if (pr.life <= 0) {
      if (pr.lobArc && pr.fromPlayer) {
        splashBilePool(ctx, pr);
      } else if (pr.gravityWell && pr.fromPlayer) {
        implodeGravityWell(ctx, pr);
      } else if (pr.sporeMine && pr.fromPlayer) {
        detonateSporeMine(ctx, pr, false);
      } else if (pr.pyreMine && pr.fromPlayer) {
        detonatePyreMine(ctx, pr);
      } else if (pr.explosive && pr.fromPlayer) {
        detonateMortar(ctx, pr.x, pr.y, pr.damage, pr.explosive.blastRadius, pr.explosive.breaksRocks, pr.explosive.clusters ?? 0, pr.tier ?? 1);
      } else if (pr.dropsStasis && pr.fromPlayer) {
        spawnStasisPool(ctx, pr.x, pr.y, pr.tier ?? 1);
      } else if ((pr.fractalDepth ?? 0) > 0 && pr.fromPlayer) {
        spawnFractalSplit(ctx, pr);
      } else if (pr.starMine && !pr.fromPlayer) {
        ctx.particles.spawnShockwave(pr.x, pr.y, 22, '#ffe382', 0.22);
        ctx.particles.spawnBurst(pr.x, pr.y, 9, '#d996ff', 22, 78, 0.14, 0.3, 2);
        for (let k = 0; k < 4; k++) {
          fireEnemyBolt(ctx, pr.x, pr.y, (k * Math.PI) / 2 + Math.PI / 4, 122, '#ffe382', '#ffffff', 3.4);
        }
      }
      ctx.projectiles.splice(i, 1);
      continue;
    }

    // Paradox Echo Temporal Afterimage: hovers briefly at muzzle, then snaps into full-speed launch!
    if (pr.echoGhost && pr.fromPlayer) {
      if (pr.echoGhost.waitTimer > 0) {
        pr.echoGhost.waitTimer -= dt;
        if (pr.echoGhost.waitTimer <= 0) {
          pr.vx = pr.echoGhost.launchVx;
          pr.vy = pr.echoGhost.launchVy;
          pr.dropsStasis = pr.echoGhost.dropStasis;
          pr.echoGhost = undefined;
          ctx.particles.spawnShockwave(pr.x, pr.y, 14, '#91b8ff', 0.16);
          ctx.particles.spawnBurst(pr.x, pr.y, 5, '#ffffff', 18, 55, 0.1, 0.22, 2);
        }
        continue;
      }
    }

    // Mycelial Cap Spore Puffball Mine: decelerates into a hovering mine & proximity-detonates!
    if (pr.sporeMine && pr.fromPlayer) {
      const sm = pr.sporeMine;
      pr.vx *= Math.pow(0.18, dt);
      pr.vy *= Math.pow(0.18, dt);
      if (!sm.armed) {
        sm.armTimer -= dt;
        if (sm.armTimer <= 0) sm.armed = true;
      } else {
        let triggered = false;
        for (const e of ctx.room.enemies) {
          if (e.hp > 0 && e.spawnTimer <= 0 && e.submergeTimer <= 0 && dist(pr.x, pr.y, e.x, e.y) <= 34 + e.radius) {
            triggered = true;
            break;
          }
        }
        if (triggered) {
          detonateSporeMine(ctx, pr, false);
          ctx.projectiles.splice(i, 1);
          continue;
        }
      }
    }

    // Pyre Mine Proximity Trap: glides out, locks to floor, arms, and blasts when an enemy approaches!
    if (pr.pyreMine && pr.fromPlayer) {
      const pm = pr.pyreMine;
      pr.vx *= Math.pow(0.06, dt);
      pr.vy *= Math.pow(0.06, dt);
      if (!pm.armed) {
        pm.armTimer -= dt;
        if (pm.armTimer <= 0) {
          pm.armed = true;
          ctx.particles.spawnShockwave(pr.x, pr.y, 16, '#ff7a29', 0.16);
        }
      } else {
        let triggered = false;
        for (const e of ctx.room.enemies) {
          if (e.hp > 0 && e.spawnTimer <= 0 && e.submergeTimer <= 0 && dist(pr.x, pr.y, e.x, e.y) <= 42 + e.radius) {
            triggered = true;
            break;
          }
        }
        if (triggered) {
          detonatePyreMine(ctx, pr);
          ctx.projectiles.splice(i, 1);
          continue;
        }
      }
    }

    // Quasar Whip: Tier III vaporizes hostile bullets + Synergy Plasma Detonator super-pops Pyre Mines!
    if (pr.isQuasarWave && pr.fromPlayer) {
      const plasmaDet = hasSynergy(p, 'plasma_detonator');
      for (let j = ctx.projectiles.length - 1; j >= 0; j--) {
        if (j === i) continue;
        const other = ctx.projectiles[j];
        if (plasmaDet && other.fromPlayer && other.pyreMine && dist(pr.x, pr.y, other.x, other.y) <= pr.radius + 22) {
          other.pyreMine.blastRadius = Math.round(other.pyreMine.blastRadius * 1.5);
          other.damage *= 1.45 * getSynergyPower(p);
          ctx.sound.playSynergyProc();
          ctx.particles.spawnText(other.x, other.y - 16, 'PLASMA DETONATION!', '#ff8cf5', 0.78);
          detonatePyreMine(ctx, other);
          ctx.projectiles.splice(j, 1);
          if (j < i) i--;
          continue;
        }
        if ((pr.tier ?? 1) >= 3 && !other.fromPlayer && !other.lobArc) {
          if (dist(pr.x, pr.y, other.x, other.y) <= pr.radius + other.radius + 3) {
            ctx.particles.spawnBurst(other.x, other.y, 4, '#ff8cf0', 18, 60, 0.1, 0.22, 2);
            ctx.projectiles.splice(j, 1);
            if (j < i) i--;
          }
        }
      }
    }

    // v6.0 Inverted Cortex (psionic_inversion): FLIPS nearby hostile bullets into player-owned missiles!
    if (pr.isPsionicBaffle && pr.fromPlayer) {
      const pTier = pr.tier ?? 1;
      const hiveMutiny = hasSynergy(p, 'hive_mutiny');
      const synCollapse = hasSynergy(p, 'synapse_collapse');
      const flipR = pr.radius + (pTier >= 2 ? 16 : 11);
      for (let j = 0; j < ctx.projectiles.length; j++) {
        if (j === i) continue;
        const other = ctx.projectiles[j];
        if (other.fromPlayer || other.lobArc) continue;
        if (dist(pr.x, pr.y, other.x, other.y) <= flipR + other.radius) {
          other.fromPlayer = true;
          other.eyeId = synCollapse ? 'void' : 'psionic_inversion';
          other.damage =
            (pTier >= 2 ? 22 : 14) *
            getEffectiveDamageMult(p) *
            (synCollapse ? 1.4 * getSynergyPower(p) : 1);
          other.color = synCollapse ? '#cf7dff' : '#5cf2de';
          other.coreColor = '#ffffff';
          other.life = Math.max(other.life, 1.4);
          other.maxLife = other.life;
          other.hitEnemyIds.clear();
          other.homing = pTier >= 3 || hiveMutiny;
          // Aim inverted bullet straight at nearest enemy (or reverse velocity!)
          let nearest: Enemy | null = null;
          let bestD = 260;
          for (const e of ctx.room.enemies) {
            if (e.hp <= 0 || e.spawnTimer > 0 || e.submergeTimer > 0) continue;
            const d = dist(other.x, other.y, e.x, e.y);
            if (d < bestD) {
              bestD = d;
              nearest = e;
            }
          }
          const spd = Math.max(220, Math.hypot(other.vx, other.vy) * 1.45);
          const retAng = nearest ? angleBetween(other.x, other.y, nearest.x, nearest.y) : Math.atan2(-other.vy, -other.vx);
          other.vx = Math.cos(retAng) * spd;
          other.vy = Math.sin(retAng) * spd;
          ctx.particles.spawnShockwave(other.x, other.y, 14, '#e85ce0', 0.16);
          ctx.sound.playShieldBlock(true);
        }
      }
    }

    // v6.0 Pendulum Reticle (clockwork_pendulum): Smooth Sweeping Arc Blade + Resonant Apex Chime!
    if (pr.pendulum && pr.fromPlayer) {
      const pend = pr.pendulum;
      pend.originAngle = p.aimAngle;
      const maxArm = ((pr.tier ?? 1) >= 2 ? 128 : 114) * Math.min(1.25, p.stats.rangeMult);
      const aimDist = dist(p.x, p.y, p.aimX, p.aimY);
      if (aimDist > 12) {
        const desiredR = clamp(aimDist, 66, maxArm);
        pend.radius += (desiredR - pend.radius) * Math.min(1, dt * 8);
      }
      pend.phase += pend.swingSpeed * dt;
      const sVal = Math.sin(pend.phase);
      const curAngle = pend.originAngle + sVal * pend.arcSpan;
      pr.x = p.x + Math.cos(curAngle) * pend.radius;
      pr.y = p.y - 4 + Math.sin(curAngle) * pend.radius;
      pr.vx = Math.cos(curAngle + Math.PI / 2) * 10;
      pr.vy = Math.sin(curAngle + Math.PI / 2) * 10;
      pend.hitResetTimer -= dt;
      if (pend.hitResetTimer <= 0) {
        pend.hitResetTimer = 0.24;
        pr.hitEnemyIds.clear();
      }

      const cosVal = Math.cos(pend.phase);
      const curSign = cosVal >= 0 ? 1 : -1;
      if (curSign !== pend.lastSign) {
        pend.lastSign = curSign;
        // APEX CHIME SHOCKWAVE!
        const apexR = (pr.tier ?? 1) >= 2 ? 46 : 36;
        ctx.particles.spawnShockwave(pr.x, pr.y, apexR, '#f5c75c', 0.24);
        ctx.particles.spawnBurst(pr.x, pr.y, 8, '#fff9d6', 25, 95, 0.14, 0.3, 2);
        const isOblivion = hasSynergy(p, 'pendulum_of_oblivion');
        const isGalvanic = hasSynergy(p, 'galvanic_metronome');
        const isSacred = hasSynergy(p, 'sacred_pendulum');
        const synPow = getSynergyPower(p);
        for (const e of ctx.room.enemies) {
          if (e.hp > 0 && e.spawnTimer <= 0 && e.submergeTimer <= 0 && dist(pr.x, pr.y, e.x, e.y) <= apexR + e.radius) {
            damageEnemy(
              ctx,
              e,
              pr.damage * (isOblivion ? 1.35 * synPow : 0.85),
              isOblivion ? '#c980ff' : '#f5c75c',
              angleBetween(p.x, p.y, e.x, e.y),
              60,
              isOblivion ? 'void' : 'clockwork_pendulum',
              pr.tier ?? 1,
            );
          }
        }
        if ((pr.tier ?? 1) >= 3 || isOblivion) {
          for (let j = ctx.projectiles.length - 1; j >= 0; j--) {
            if (j === i) continue;
            const ep = ctx.projectiles[j];
            if (!ep.fromPlayer && !ep.lobArc && dist(pr.x, pr.y, ep.x, ep.y) <= apexR + 6) {
              ctx.particles.spawnBurst(ep.x, ep.y, 4, '#c980ff', 15, 55, 0.1, 0.2, 2);
              ctx.projectiles.splice(j, 1);
              if (j < i) i--;
            }
          }
        }
        if (isGalvanic) {
          let hits = 0;
          for (const e of ctx.room.enemies) {
            if (e.hp > 0 && e.spawnTimer <= 0 && dist(pr.x, pr.y, e.x, e.y) <= 135 && hits < 2) {
              hits++;
              ctx.beams.push({
                x1: pr.x,
                y1: pr.y,
                x2: e.x,
                y2: e.y,
                color: '#70ccff',
                coreColor: '#ffffff',
                width: 2.5,
                life: 0.16,
                maxLife: 0.16,
                jagged: true,
              });
              damageEnemy(ctx, e, pr.damage * 0.75 * synPow, '#70ccff', 0, 20, 'tempest', pr.tier ?? 1);
            }
          }
        }
        if (isSacred) {
          for (let k = 0; k < 3; k++) {
            const fa = curAngle + (k - 1) * 0.55;
            const sh = spawnPlayerProjectile(
              ctx,
              pr.x,
              pr.y,
              fa,
              195,
              pr.damage * 0.52 * synPow,
              '#6cf2ff',
              '#ffe382',
              0.55,
              'fractal_prism',
              1,
              1,
              false,
              20,
            );
            sh.fractalDepth = 1;
            sh.radius = 4.6;
          }
        }
      }

      // Slice enemies colliding with the pendulum blade
      for (const e of ctx.room.enemies) {
        if (e.hp <= 0 || e.spawnTimer > 0 || e.submergeTimer > 0 || pr.hitEnemyIds.has(e.id)) continue;
        if (dist(pr.x, pr.y, e.x, e.y) <= pr.radius + e.radius) {
          pr.hitEnemyIds.add(e.id);
          damageEnemy(ctx, e, pr.damage, pr.color, curAngle, pr.knockback, 'clockwork_pendulum', pr.tier ?? 1);
        }
      }
      continue;
    }

    // v6.0 Tongue of the Deep (symbiote_lash): Yanks loose free pickups straight toward the Beholder!
    if (pr.isSymbioteLash && pr.fromPlayer) {
      const yankR = (pr.tier ?? 1) >= 3 ? 42 : 28;
      for (const pk of ctx.room.pickups) {
        if (pk.price) continue;
        if (dist(pr.x, pr.y, pk.x, pk.y) <= yankR) {
          const pullA = angleBetween(pk.x, pk.y, p.x, p.y);
          pk.vx = Math.cos(pullA) * 260;
          pk.vy = Math.sin(pullA) * 260;
          ctx.particles.spawnBurst(pk.x, pk.y, 3, '#3ee0b8', 12, 42, 0.1, 0.2, 1.5);
        }
      }
    }

    // v6.0 Blinkfold Iris (blink_iris): Swaps struck bombs or barrels straight toward the nearest enemy!
    if (pr.isBlinkTear && pr.fromPlayer) {
      let swappedProp = false;
      for (const b of ctx.bombs) {
        if (dist(pr.x, pr.y, b.x, b.y) <= pr.radius + b.radius + 4) {
          const target = ctx.room.enemies.find((e) => e.hp > 0 && e.spawnTimer <= 0 && e.submergeTimer <= 0);
          if (target) {
            const ox = b.x;
            const oy = b.y;
            b.x = clamp(target.x + ctx.rng.range(-12, 12), ROOM_OFFSET_X + 16, ROOM_OFFSET_X + ROOM_INNER_W - 16);
            b.y = clamp(target.y + ctx.rng.range(-12, 12), ROOM_OFFSET_Y + 16, ROOM_OFFSET_Y + ROOM_INNER_H - 16);
            ctx.particles.spawnShockwave(ox, oy, 18, '#9e70ff', 0.18);
            ctx.particles.spawnShockwave(b.x, b.y, 24, '#9cf5ff', 0.22);
            ctx.particles.spawnText(b.x, b.y - 14, 'WARP BOMB!', '#9cf5ff', 0.72);
            swappedProp = true;
            break;
          }
        }
      }
      if (!swappedProp && ctx.room.barrels) {
        for (const bar of ctx.room.barrels) {
          if (dist(pr.x, pr.y, bar.x, bar.y) <= pr.radius + bar.radius + 4) {
            const target = ctx.room.enemies.find((e) => e.hp > 0 && e.spawnTimer <= 0 && e.submergeTimer <= 0);
            if (target) {
              bar.x = clamp(target.x, ROOM_OFFSET_X + 18, ROOM_OFFSET_X + ROOM_INNER_W - 18);
              bar.y = clamp(target.y, ROOM_OFFSET_Y + 18, ROOM_OFFSET_Y + ROOM_INNER_H - 18);
              ctx.particles.spawnShockwave(bar.x, bar.y, 24, '#9cf5ff', 0.22);
              ctx.particles.spawnText(bar.x, bar.y - 16, 'WARP BARREL!', '#ffe073', 0.72);
              swappedProp = true;
              break;
            }
          }
        }
      }
      if (swappedProp) {
        ctx.projectiles.splice(i, 1);
        continue;
      }
    }

    // Orbital Guardian Spheres (Halo Sentinel): orbit Beholder, block enemy bullets & zap foes!
    if (pr.orbital && pr.fromPlayer) {
      const orb = pr.orbital;
      orb.angle += orb.angularSpeed * dt;
      pr.x = p.x + Math.cos(orb.angle) * orb.radius;
      pr.y = p.y - 4 + Math.sin(orb.angle) * orb.radius;
      orb.hitResetTimer -= dt;
      if (orb.hitResetTimer <= 0) {
        orb.hitResetTimer = 0.48;
        pr.hitEnemyIds.clear();
      }

      // Synergy: Tesla Sanctuary (Halo + Tempest) periodically zaps nearby enemies!
      if (hasSynergy(p, 'tesla_halo')) {
        orb.zapTimer -= dt;
        if (orb.zapTimer <= 0) {
          orb.zapTimer = 0.68;
          let target: Enemy | null = null;
          let bestD = 96;
          for (const e of ctx.room.enemies) {
            if (e.hp <= 0 || e.spawnTimer > 0) continue;
            const d = dist(pr.x, pr.y, e.x, e.y);
            if (d < bestD) {
              bestD = d;
              target = e;
            }
          }
          if (target) {
            ctx.beams.push({
              x1: pr.x,
              y1: pr.y,
              x2: target.x,
              y2: target.y,
              color: '#66c7ff',
              coreColor: '#ffffff',
              width: 2.5,
              life: 0.14,
              maxLife: 0.14,
              jagged: true,
            });
            damageEnemy(ctx, target, 9 * getSynergyPower(p) * getEffectiveDamageMult(p), '#66c7ff', 0, 15, 'tempest');
          }
        }
      }

      // Intercept & vaporize colliding enemy bullets!
      let destroyedOrb = false;
      for (let j = ctx.projectiles.length - 1; j >= 0; j--) {
        if (j === i) continue;
        const other = ctx.projectiles[j];
        if (other.fromPlayer || other.lobArc) continue;
        if (dist(pr.x, pr.y, other.x, other.y) <= pr.radius + other.radius + 3) {
          const blockX = other.x;
          const blockY = other.y;
          ctx.particles.spawnBurst(blockX, blockY, 6, '#ffe891', 25, 85, 0.12, 0.25, 2);
          ctx.particles.spawnShockwave(blockX, blockY, 14, '#78b8ff', 0.16);
          ctx.sound.playShieldBlock(true);
          ctx.projectiles.splice(j, 1);
          if (j < i) i--;

          // Synergy procs on bullet block!
          if (hasSynergy(p, 'orbital_chainsaw') || (pr.tier ?? 1) >= 3) {
            const sparkA = angleBetween(p.x, p.y, blockX, blockY);
            spawnPlayerProjectile(
              ctx,
              blockX,
              blockY,
              sparkA,
              250,
              11 * getEffectiveDamageMult(p),
              '#ffd959',
              '#ffffff',
              0.75,
              'nova',
              1,
              0,
              false,
              30,
            );
          }
          if (hasSynergy(p, 'tesla_halo')) {
            let nearest: Enemy | null = null;
            let bestD = 140;
            for (const e of ctx.room.enemies) {
              if (e.hp <= 0 || e.spawnTimer > 0) continue;
              const d = dist(blockX, blockY, e.x, e.y);
              if (d < bestD) {
                bestD = d;
                nearest = e;
              }
            }
            if (nearest) {
              ctx.beams.push({
                x1: blockX,
                y1: blockY,
                x2: nearest.x,
                y2: nearest.y,
                color: '#78d4ff',
                coreColor: '#ffffff',
                width: 3,
                life: 0.16,
                maxLife: 0.16,
                jagged: true,
              });
              damageEnemy(ctx, nearest, 14 * getSynergyPower(p) * getEffectiveDamageMult(p), '#78d4ff', 0, 25, 'tempest');
            }
          }

          if (hasSynergy(p, 'radiant_aegis')) {
            // Synergy: Radiant Aegis (seraph + halo) calls a mini golden smite flare on bullet block!
            ctx.beams.push({
              x1: blockX,
              y1: ROOM_OFFSET_Y - 18,
              x2: blockX,
              y2: blockY,
              color: '#fff3a8',
              coreColor: '#ffffff',
              width: 7,
              life: 0.16,
              maxLife: 0.16,
            });
            for (const foe of ctx.room.enemies) {
              if (foe.hp > 0 && dist(blockX, blockY, foe.x, foe.y) <= 42 + foe.radius) {
                damageEnemy(ctx, foe, 14 * getSynergyPower(p) * getEffectiveDamageMult(p), '#fff3a8', 0, 20, 'seraph');
              }
            }
          }

          orb.blocksLeft -= 1;
          if (orb.blocksLeft <= 0) {
            destroyedOrb = true;
            break;
          }
        }
      }
      if (destroyedOrb) {
        ctx.projectiles.splice(i, 1);
        continue;
      }

      // Slice enemies colliding with orbital sentinel!
      for (const e of ctx.room.enemies) {
        if (e.hp <= 0 || e.spawnTimer > 0 || e.submergeTimer > 0 || pr.hitEnemyIds.has(e.id)) continue;
        if (dist(pr.x, pr.y, e.x, e.y) <= pr.radius + e.radius) {
          pr.hitEnemyIds.add(e.id);
          damageEnemy(ctx, e, pr.damage, pr.color, angleBetween(p.x, p.y, e.x, e.y), pr.knockback, 'halo', pr.tier ?? 1);
          if (hasSynergy(p, 'radiant_aegis') && e.hp > 0) {
            ctx.beams.push({
              x1: e.x,
              y1: ROOM_OFFSET_Y - 18,
              x2: e.x,
              y2: e.y,
              color: '#fff3a8',
              coreColor: '#ffffff',
              width: 6,
              life: 0.14,
              maxLife: 0.14,
            });
            damageEnemy(ctx, e, 10 * getSynergyPower(p) * getEffectiveDamageMult(p), '#fff3a8', 0, 15, 'seraph');
          }
        }
      }
      continue;
    }

    // Boomerang Solar Saw-Disc physics (Solar Corona)
    if (pr.boomerang && pr.fromPlayer) {
      const bm = pr.boomerang;
      bm.spinAngle += dt * 20;
      if (!bm.returning) {
        const step = Math.hypot(pr.vx * dt, pr.vy * dt);
        bm.outDist += step;
        if (bm.outDist >= bm.maxDist) {
          pr.vx *= 0.82;
          pr.vy *= 0.82;
          bm.stallTimer -= dt;
          // Apex Solar Flare synergy burst!
          if (!bm.apexBurstDone && hasSynergy(p, 'solar_inferno')) {
            bm.apexBurstDone = true;
            ctx.sound.playSynergyProc();
            ctx.particles.spawnShockwave(pr.x, pr.y, 44, '#ff8833', 0.24);
            ctx.particles.spawnBurst(pr.x, pr.y, 12, '#ffd666', 35, 110, 0.14, 0.34, 2);
            for (const foe of ctx.room.enemies) {
              if (foe.hp > 0 && dist(pr.x, pr.y, foe.x, foe.y) <= 46 + foe.radius) {
                damageEnemy(ctx, foe, 14 * getSynergyPower(p) * getEffectiveDamageMult(p), '#ffaa38', angleBetween(pr.x, pr.y, foe.x, foe.y), 45, 'cinder');
                foe.igniteTimer = Math.max(foe.igniteTimer, 3.0);
                foe.igniteDps = Math.max(foe.igniteDps, 7 * getEffectiveDamageMult(p));
              }
            }
          }
          if ((pr.tier ?? 1) >= 2 && bm.stallTimer < 0.18 && bm.stallTimer + dt >= 0.18) {
            pr.hitEnemyIds.clear();
          }
          if (bm.stallTimer <= 0) {
            bm.returning = true;
            pr.hitEnemyIds.clear();
          }
        }
      } else {
        const toBeholder = angleBetween(pr.x, pr.y, p.x, p.y - 4);
        const retSpd = bm.speed * 1.28;
        pr.vx = Math.cos(toBeholder) * retSpd;
        pr.vy = Math.sin(toBeholder) * retSpd;
        if (dist(pr.x, pr.y, p.x, p.y - 4) <= 15) {
          ctx.projectiles.splice(i, 1);
          continue;
        }
      }
    }

    // Gravity Well Vortex physics (Umbral Well): mass-weighted tactical herding + light chip!
    if (pr.gravityWell && pr.fromPlayer) {
      const gw = pr.gravityWell;
      gw.pulseTimer -= dt;
      const doPulse = gw.pulseTimer <= 0;
      if (doPulse) {
        gw.pulseTimer = 0.38;
        ctx.particles.spawnShockwave(pr.x, pr.y, gw.pullRadius * 0.45, '#8c7aff', 0.18);
      }
      for (const e of ctx.room.enemies) {
        if (e.hp <= 0 || e.spawnTimer > 0 || e.submergeTimer > 0) continue;
        const d = dist(pr.x, pr.y, e.x, e.y);
        if (d <= gw.pullRadius && d > 7) {
          const pullAng = angleBetween(e.x, e.y, pr.x, pr.y);
          const role = ENEMY_ARCHETYPES[e.kind]?.role ?? 'skirmisher';
          const massResist = e.isBoss
            ? 0.08
            : e.isHero
              ? 0.25
              : role === 'heavy' || role === 'weird'
                ? 0.3
                : role === 'ranged'
                  ? 0.62
                  : role === 'skirmisher'
                    ? 0.72
                    : 1.0;
          const pullForce = 135 * massResist * (1 - (d / gw.pullRadius) * 0.45);
          e.vx += Math.cos(pullAng) * pullForce * dt * 3.0;
          e.vy += Math.sin(pullAng) * pullForce * dt * 3.0;
        }
        if (doPulse && d <= gw.pullRadius * 0.56 + e.radius) {
          damageEnemy(ctx, e, pr.damage * 0.34, '#9b8aff', angleBetween(e.x, e.y, pr.x, pr.y), 10, 'gravity', pr.tier ?? 1);
        }
      }
    }

    // Parabolic lob movement (Player Bile Gland OR Boss Matriarch Acid Belch!)
    if (pr.lobArc) {
      pr.lobArc.elapsed += projDt;
      const t = clamp(pr.lobArc.elapsed / pr.lobArc.duration, 0, 1);
      pr.x = pr.lobArc.startX + (pr.lobArc.targetX - pr.lobArc.startX) * t;
      pr.y = pr.lobArc.startY + (pr.lobArc.targetY - pr.lobArc.startY) * t;
      if (t >= 1) {
        if (pr.fromPlayer) {
          splashBilePool(ctx, pr);
        } else {
          const poolKind = pr.lobArc.poolKind ?? 'slime';
          const isFire = poolKind === 'napalm';
          const isSpore = poolKind === 'spore';
          ctx.particles.spawnBurst(
            pr.x,
            pr.y,
            12,
            isFire ? '#ff7733' : isSpore ? '#f576d1' : '#57eb6c',
            22,
            82,
            0.16,
            0.38,
            2,
          );
          ctx.particles.spawnShockwave(
            pr.x,
            pr.y,
            isSpore ? 28 : 24,
            isFire ? '#ff9944' : isSpore ? '#a3ff57' : '#57eb6c',
            0.22,
          );
          ctx.pools.push({
            x: pr.x,
            y: pr.y,
            radius: isSpore ? 26 : 22,
            kind: poolKind,
            life: isFire ? 3.8 : isSpore ? 4.4 : 4.5,
            maxLife: isFire ? 3.8 : isSpore ? 4.4 : 4.5,
            damagePerSec: isSpore ? 14 : 1,
            fromPlayer: false,
            tickTimer: 0.2,
          });
          if (dist(pr.x, pr.y, ctx.player.x, ctx.player.y) <= (isSpore ? 25 : 22)) {
            hitPlayer(ctx, 1);
          }
        }
        ctx.projectiles.splice(i, 1);
      }
      continue;
    }

    // Gentle Homing for player bolts (extra agile steering for Hive mini-Gazers; mild pull for Graviton Iris!)
    if (pr.fromPlayer && (pr.homing || p.stats.abyssalMagnet) && ctx.room.enemies.length > 0) {
      let nearest: Enemy | null = null;
      let bestD = pr.isGazerSummon ? 240 : pr.homing ? 120 : 112;
      for (const e of ctx.room.enemies) {
        if (e.hp <= 0 || e.submergeTimer > 0 || pr.hitEnemyIds.has(e.id)) continue;
        const d = dist(pr.x, pr.y, e.x, e.y);
        if (d < bestD) {
          bestD = d;
          nearest = e;
        }
      }
      if (nearest) {
        const curSpd = Math.hypot(pr.vx, pr.vy) || 180;
        const desiredA = angleBetween(pr.x, pr.y, nearest.x, nearest.y);
        const curA = Math.atan2(pr.vy, pr.vx);
        const maxTurn = (pr.isGazerSummon ? 8.2 : pr.homing ? 4.5 : 2.15) * dt;
        const turn = clamp(Math.atan2(Math.sin(desiredA - curA), Math.cos(desiredA - curA)), -maxTurn, maxTurn);
        const nextA = curA + turn;
        pr.vx = Math.cos(nextA) * curSpd;
        pr.vy = Math.sin(nextA) * curSpd;
      }
    }

    const prevX = pr.x;
    const prevY = pr.y;
    let moveScale = 1;
    // Depth VII Chronomancer delayed time-freeze bolts: fly out -> pause glowing gold -> snap-dash at Beholder!
    if (pr.timeFreeze) {
      const tf = pr.timeFreeze;
      tf.timer -= projDt;
      if (tf.phase === 'out' && tf.timer <= 0) {
        tf.phase = 'paused';
        tf.timer = 0.45;
        pr.vx = 0;
        pr.vy = 0;
        ctx.particles.spawnShockwave(pr.x, pr.y, 12, '#ffe382', 0.16);
      } else if (tf.phase === 'paused') {
        moveScale = 0;
        if (tf.timer <= 0) {
          tf.phase = 'snap';
          const snapAng = angleBetween(pr.x, pr.y, p.x, p.y);
          const snapSpd = tf.speed * 1.48;
          pr.vx = Math.cos(snapAng) * snapSpd;
          pr.vy = Math.sin(snapAng) * snapSpd;
          pr.color = '#9ce8ff';
          ctx.particles.spawnBurst(pr.x, pr.y, 5, '#ffe382', 20, 70, 0.1, 0.24, 2);
        }
      }
    }
    // Chrono Stasis Fields & Chronarch's Chrono Singularity decelerate enemy bullets!
    if (!pr.fromPlayer) {
      if (chronoActive) {
        moveScale = Math.min(moveScale, 0.2);
      }
      for (const pool of ctx.pools) {
        if (pool.kind === 'stasis' && dist(pr.x, pr.y, pool.x, pool.y) <= pool.radius) {
          moveScale = Math.min(moveScale, (pool.tier ?? 1) >= 2 ? 0.35 : 0.55);
          break;
        }
      }
    }
    pr.x += pr.vx * dt * moveScale;
    pr.y += pr.vy * dt * moveScale;

    // Depth VII Paired Warp Sigils: projectiles passing through Sigil A emerge from Sigil B!
    if (!pr.warpedOnce && !pr.ignoreObstacles) {
      const warpTile = getTileAtWorld(ctx.room, pr.x, pr.y);
      if (warpTile && warpTile.kind === 'warp_sigil') {
        const pairs = getWarpSigilPairs(ctx.room);
        for (const pair of pairs) {
          const hitA = pair.colA === warpTile.col && pair.rowA === warpTile.row;
          const hitB = pair.colB === warpTile.col && pair.rowB === warpTile.row;
          if (hitA || hitB) {
            const destX = hitA ? pair.xB : pair.xA;
            const destY = hitA ? pair.yB : pair.yA;
            ctx.particles.spawnBurst(pr.x, pr.y, 5, '#9ce8ff', 18, 60, 0.1, 0.22, 2);
            pr.x = destX;
            pr.y = destY;
            pr.warpedOnce = true;
            pr.life = Math.max(pr.life, 0.55);
            if (pr.fromPlayer) {
              pr.damage *= 1.2;
              pr.hitEnemyIds.clear();
            }
            ctx.particles.spawnShockwave(destX, destY, 14, '#ffe382', 0.16);
            break;
          }
        }
      }
    }

    // Room wall bounds & ricochet scaling
    const justSpawned = pr.fromPlayer && pr.maxLife - pr.life < 0.055;
    const wallMargin = pr.ignoreObstacles && pr.maxLife - pr.life < 0.14 ? 0 : pr.radius;
    let hitWall = false;
    let bounced = false;
    if (pr.x - wallMargin < ROOM_OFFSET_X || pr.x + wallMargin > ROOM_OFFSET_X + ROOM_INNER_W) {
      if (justSpawned && Math.abs(pr.vy) > Math.abs(pr.vx) * 1.4) {
        pr.x = clamp(pr.x, ROOM_OFFSET_X + pr.radius + 1, ROOM_OFFSET_X + ROOM_INNER_W - pr.radius - 1);
      } else if (pr.bouncesLeft > 0) {
        pr.vx = -pr.vx;
        pr.x = clamp(pr.x, ROOM_OFFSET_X + pr.radius, ROOM_OFFSET_X + ROOM_INNER_W - pr.radius);
        pr.bouncesLeft--;
        const bScale = Math.max(pr.bounceDmgScale ?? 1.15, p.stats.pinballIris && pr.fromPlayer ? 1.25 : 1.15);
        pr.damage *= bScale;
        bounced = true;
      } else {
        hitWall = true;
      }
    }
    if (pr.y - wallMargin < ROOM_OFFSET_Y || pr.y + wallMargin > ROOM_OFFSET_Y + ROOM_INNER_H) {
      if (justSpawned && Math.abs(pr.vx) > Math.abs(pr.vy) * 1.4) {
        pr.y = clamp(pr.y, ROOM_OFFSET_Y + pr.radius + 1, ROOM_OFFSET_Y + ROOM_INNER_H - pr.radius - 1);
      } else if (pr.bouncesLeft > 0) {
        pr.vy = -pr.vy;
        pr.y = clamp(pr.y, ROOM_OFFSET_Y + pr.radius, ROOM_OFFSET_Y + ROOM_INNER_H - pr.radius);
        pr.bouncesLeft--;
        const bScale = Math.max(pr.bounceDmgScale ?? 1.15, p.stats.pinballIris && pr.fromPlayer ? 1.25 : 1.15);
        pr.damage *= bScale;
        bounced = true;
      } else {
        hitWall = true;
      }
    }
    if (bounced) {
      ctx.particles.spawnBurst(pr.x, pr.y, 4, pr.color, 25, 75, 0.1, 0.22, 2);
      // v6.0 Sierpinski Lens (fractal_prism): splits recursively on wall bounce!
      if ((pr.fractalDepth ?? 0) > 0 && pr.fromPlayer) {
        spawnFractalSplit(ctx, pr);
        if (!hasSynergy(p, 'sacred_ricochet')) {
          ctx.projectiles.splice(i, 1);
          continue;
        }
      }
      if (pr.eyeId === 'mirror' && (pr.tier ?? 1) >= 3 && pr.bouncesLeft === 5) {
        const ba = Math.atan2(pr.vy, pr.vx);
        const bSpd = Math.hypot(pr.vx, pr.vy);
        const twin = spawnPlayerProjectile(
          ctx,
          pr.x,
          pr.y,
          ba + 0.22,
          bSpd,
          pr.damage * 0.75,
          pr.color,
          '#ffffff',
          pr.life,
          'mirror',
          2,
          2,
          false,
          20,
        );
        twin.bounceDmgScale = 1.25;
      }
    }

    // Tile obstacle hits (elevated turret bolts fly over low obstacles; ignoreTile protects self-tile)
    if (!hitWall && !pr.ignoreObstacles) {
      const tile = getTileAtWorld(ctx.room, pr.x, pr.y);
      const isIgnoredSelfTile =
        tile !== null &&
        pr.ignoreTile !== undefined &&
        tile.col === pr.ignoreTile.col &&
        tile.row === pr.ignoreTile.row;

      if (
        tile &&
        !isIgnoredSelfTile &&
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
        if (tile.kind === 'spore_bulb') {
          popSporeBulb(ctx, tile.col, tile.row);
          hitWall = true;
        } else if (tile.kind === 'barrel' && pr.fromPlayer) {
          detonateBarrel(ctx, tile.col, tile.row);
          hitWall = true;
        } else if (tile.kind === 'brazier' && pr.fromPlayer) {
          detonateBrazier(ctx, tile.col, tile.row);
          hitWall = true;
        } else if (tile.kind === 'sarcophagus' && pr.fromPlayer) {
          openSarcophagus(ctx, tile.col, tile.row, !ctx.room.cleared);
          hitWall = true;
        } else if (tile.kind === 'urn' && pr.fromPlayer) {
          breakTile(ctx, tile.col, tile.row, false);
          hitWall = true;
        } else if (
          tile.kind === 'prism_pillar' &&
          (pr.prismBounces ?? 0) < 3 &&
          !pr.explosive &&
          !pr.gravityWell
        ) {
          // Depth V Frost Prism Pillar: reflects BOTH player and enemy projectiles at crisp elastic angles!
          const prevTile = getTileAtWorld(ctx.room, prevX, prevY);
          if (prevTile && prevTile.col !== tile.col && prevTile.row === tile.row) {
            pr.vx = -pr.vx;
          } else if (prevTile && prevTile.row !== tile.row && prevTile.col === tile.col) {
            pr.vy = -pr.vy;
          } else {
            pr.vx = -pr.vx;
            pr.vy = -pr.vy;
          }
          pr.x = prevX;
          pr.y = prevY;
          pr.prismBounces = (pr.prismBounces ?? 0) + 1;
          pr.life = Math.max(pr.life, 0.42);
          if (pr.fromPlayer) {
            pr.damage *= 1.18;
            pr.hitEnemyIds.clear();
          }
          ctx.particles.spawnShockwave(pr.x, pr.y, 13, '#a8f2ff', 0.16);
          ctx.particles.spawnBurst(pr.x, pr.y, 5, '#d9fcff', 28, 82, 0.1, 0.22, 2);
        } else if (pr.bouncesLeft > 0) {
          const prevTile = getTileAtWorld(ctx.room, prevX, prevY);
          if (prevTile && prevTile.col !== tile.col && prevTile.row === tile.row) {
            pr.vx = -pr.vx;
          } else if (prevTile && prevTile.row !== tile.row && prevTile.col === tile.col) {
            pr.vy = -pr.vy;
          } else {
            pr.vx = -pr.vx;
            pr.vy = -pr.vy;
          }
          pr.x = prevX;
          pr.y = prevY;
          pr.bouncesLeft--;
          pr.damage *= pr.bounceDmgScale ?? 1.15;
          ctx.particles.spawnBurst(pr.x, pr.y, 4, pr.color, 25, 75, 0.1, 0.22, 2);
        } else {
          hitWall = true;
        }
      }
    }

    if (hitWall) {
      if (pr.boomerang && pr.fromPlayer && !pr.boomerang.returning) {
        // Boomerang discs rebound cleanly back toward the Beholder instead of disappearing on walls!
        pr.x = prevX;
        pr.y = prevY;
        pr.boomerang.outDist = pr.boomerang.maxDist;
        pr.boomerang.stallTimer = Math.min(pr.boomerang.stallTimer, 0.08);
        pr.hitEnemyIds.clear();
        ctx.particles.spawnBurst(pr.x, pr.y, 5, '#ffe570', 25, 80, 0.1, 0.22, 2);
      } else {
        if (pr.explosive && pr.fromPlayer) {
          detonateMortar(ctx, pr.x, pr.y, pr.damage, pr.explosive.blastRadius, pr.explosive.breaksRocks, pr.explosive.clusters ?? 0, pr.tier ?? 1);
        } else if (pr.dropsStasis && pr.fromPlayer) {
          spawnStasisPool(ctx, pr.x, pr.y, pr.tier ?? 1);
        } else if (pr.gravityWell && pr.fromPlayer) {
          implodeGravityWell(ctx, pr);
        } else {
          ctx.particles.spawnBurst(pr.x, pr.y, 4, pr.color, 18, 60, 0.1, 0.24, 2);
        }
        ctx.projectiles.splice(i, 1);
        continue;
      }
    }

    // Dynamic pushable powder barrels explode immediately in 1 shot when struck by any projectile!
    if (
      !pr.orbital &&
      !pr.lobArc &&
      ctx.room.barrels &&
      ctx.room.barrels.length > 0
    ) {
      const hitBarIdx = ctx.room.barrels.findIndex(
        (bar) => dist(pr.x, pr.y, bar.x, bar.y) <= pr.radius + bar.radius + 1,
      );
      if (hitBarIdx !== -1) {
        const [bar] = ctx.room.barrels.splice(hitBarIdx, 1);
        detonateBarrelAt(ctx, bar.x, bar.y);
        if (!pr.piercing) {
          ctx.projectiles.splice(i, 1);
          continue;
        }
      }
    }

    // Hit detection (skip enemies still inside their summoning grace!)
    if (pr.fromPlayer) {
      let consumed = false;
      for (const e of ctx.room.enemies) {
        if (e.hp <= 0 || e.spawnTimer > 0 || e.submergeTimer > 0 || pr.hitEnemyIds.has(e.id)) continue;
        if (dist(pr.x, pr.y, e.x, e.y) <= pr.radius + e.radius) {
          pr.hitEnemyIds.add(e.id);
          const hitAng = Math.atan2(pr.vy, pr.vx);

          // Explosive Mortar / Spore Mine / Pyre Mine detonate cleanly on direct hit!
          if (pr.explosive) {
            detonateMortar(
              ctx,
              pr.x,
              pr.y,
              pr.damage,
              pr.explosive.blastRadius,
              pr.explosive.breaksRocks,
              pr.explosive.clusters ?? 0,
              pr.tier ?? 1,
            );
            consumed = true;
            break;
          }
          if (pr.sporeMine) {
            detonateSporeMine(ctx, pr, false);
            consumed = true;
            break;
          }
          if (pr.pyreMine) {
            detonatePyreMine(ctx, pr);
            consumed = true;
            break;
          }

          let hitDmg = pr.damage;
          if (pr.eyeId === 'wraith' && e.hexTimer > 0 && hasSynergy(ctx.player, 'soul_reaper')) {
            hitDmg *= 1.55;
            ctx.particles.spawnText(e.x, e.y - 18, 'EXECUTION!', '#ff85b3', 0.7);
          }
          if (pr.eyeId === 'sovereign' && (e.gildedTimer ?? 0) > 0 && hasSynergy(ctx.player, 'royal_ransom')) {
            hitDmg *= 1.55;
            ctx.sound.playSynergyProc();
            ctx.particles.spawnText(e.x, e.y - 18, 'ROYAL RANSOM!', '#ffe066', 0.75);
            for (let c = 0; c < 3; c++) {
              const ca = hitAng + (c - 1) * 0.55;
              const coin = spawnPlayerProjectile(
                ctx,
                e.x,
                e.y,
                ca,
                250,
                9 * getSynergyPower(ctx.player) * getEffectiveDamageMult(ctx.player),
                '#ffd54f',
                '#ffffff',
                0.45,
                'midas',
                1,
                1,
                false,
                25,
              );
              coin.isMidasCoin = true;
              coin.hitEnemyIds.add(e.id);
            }
          }
          if (pr.eyeId === 'abyss_maw' && e.isBoss && e.hp <= e.maxHp * 0.25) {
            hitDmg *= 1.5;
            ctx.player.frenzyTimer = Math.max(ctx.player.frenzyTimer ?? 0, 2.4);
          }

          damageEnemy(ctx, e, hitDmg, pr.color, hitAng, pr.knockback, pr.eyeId, pr.tier ?? 1, false, pr.procCoeff ?? 1);

          // Chromatic Aberration Relic: every 4th shot applies cycling Burn / Chill / Bleed / Hex!
          if (pr.chromaticEffect && e.hp > 0 && ctx.rng.chance(pr.procCoeff ?? 1)) {
            if (pr.chromaticEffect === 'burn') {
              e.igniteTimer = Math.max(e.igniteTimer, 3.0);
              e.igniteDps = Math.max(e.igniteDps, 6 * getEffectiveDamageMult(ctx.player));
            } else if (pr.chromaticEffect === 'chill') {
              e.chillTimer = Math.max(e.chillTimer, 2.6);
            } else if (pr.chromaticEffect === 'bleed') {
              e.bleedTimer = Math.max(e.bleedTimer, 3.0);
              e.bleedDps = Math.max(e.bleedDps, 6 * getEffectiveDamageMult(ctx.player));
            } else {
              e.hexTimer = Math.max(e.hexTimer, 4.0);
              e.hexTier = Math.max(e.hexTier, 1);
            }
          }

          if (pr.dropsStasis) {
            spawnStasisPool(ctx, e.x, e.y, pr.tier ?? 1);
          }

          if (pr.eyeId === 'midas') {
            const mTier = pr.tier ?? 1;
            if (ctx.rng.chance(getEyeStatusProcChance('midas', mTier, pr.procCoeff ?? 1))) {
              e.gildedTimer = Math.max(e.gildedTimer ?? 0, 4.8);
            }
          } else if (pr.eyeId === 'sovereign' && hasSynergy(ctx.player, 'royal_ransom')) {
            if (ctx.rng.chance(getEyeStatusProcChance('midas', pr.tier ?? 1, pr.procCoeff ?? 1))) {
              e.gildedTimer = Math.max(e.gildedTimer ?? 0, 4.5);
            }
          } else if (pr.eyeId === 'parasite') {
            const pTier = pr.tier ?? 1;
            if (ctx.rng.chance(getEyeStatusProcChance('parasite', pTier, pr.procCoeff ?? 1))) {
              e.parasiteTimer = Math.max(e.parasiteTimer ?? 0, 4.2);
              e.parasiteStacks = Math.min(3, (e.parasiteStacks ?? 0) + 1);
              e.parasiteTier = Math.max(e.parasiteTier ?? 1, pTier);
              e.parasiteDps = Math.max(
                e.parasiteDps ?? 0,
                (pTier >= 2 ? 12.5 : 9.0) * getEffectiveDamageMult(ctx.player),
              );
            }
          } else if (pr.eyeId === 'quasar') {
            const qTier = pr.tier ?? 1;
            if (qTier >= 2 && ctx.rng.chance(qTier >= 3 ? 0.7 : 0.45)) {
              e.igniteTimer = Math.max(e.igniteTimer, 2.8);
              e.igniteDps = Math.max(e.igniteDps, 6.5 * getEffectiveDamageMult(ctx.player));
            }
            if (hasSynergy(ctx.player, 'chromatic_cleave')) {
              ctx.sound.playSynergyProc();
              for (const off of [-0.52, 0.52]) {
                const subA = hitAng + off;
                const subEnd = raycastBeam(ctx, e.x, e.y, subA, 130, false, false);
                ctx.beams.push({
                  x1: e.x,
                  y1: e.y,
                  x2: subEnd.x,
                  y2: subEnd.y,
                  color: '#ff8cf5',
                  coreColor: '#ffffff',
                  width: 2.6,
                  life: 0.15,
                  maxLife: 0.15,
                });
                for (const other of ctx.room.enemies) {
                  if (other.hp <= 0 || other.id === e.id || other.submergeTimer > 0) continue;
                  const seg = pointToSegmentDistSq(other.x, other.y, e.x, e.y, subEnd.x, subEnd.y);
                  if (seg.distSq <= (other.radius + 5) * (other.radius + 5)) {
                    damageEnemy(ctx, other, pr.damage * 0.48 * getSynergyPower(ctx.player), '#ff8cf5', subA, 25, 'prism_lance', qTier);
                  }
                }
              }
            }
            if (hasSynergy(ctx.player, 'absolute_cleave')) {
              const wasChilled = e.chillTimer > 0;
              e.chillTimer = Math.max(e.chillTimer, 2.8);
              if (wasChilled) {
                ctx.sound.playSynergyProc();
                for (let n = 0; n < 4; n++) {
                  const na = hitAng + (n - 1.5) * 0.45;
                  const sh = spawnPlayerProjectile(
                    ctx,
                    e.x,
                    e.y,
                    na,
                    255,
                    10 * getSynergyPower(ctx.player) * getEffectiveDamageMult(ctx.player),
                    '#9cf0ff',
                    '#ffffff',
                    0.48,
                    'rime',
                    1,
                    1,
                    false,
                    25,
                  );
                  sh.hitEnemyIds.add(e.id);
                  sh.radius = 2.8;
                }
              }
            }
          } else if (pr.eyeId === 'vortex_chain') {
            const vTier = pr.tier ?? 1;
            // Yank non-boss enemies gently toward player/hazards!
            if (!e.isBoss) {
              const pullA = angleBetween(e.x, e.y, ctx.player.x, ctx.player.y);
              e.vx += Math.cos(pullA) * 115;
              e.vy += Math.sin(pullA) * 115;
            }
            if (vTier >= 3) {
              e.chillTimer = Math.max(e.chillTimer, 2.2);
            }
            // Soul-Link to nearest other alive enemy within 185px!
            let partner: Enemy | null = null;
            let bestD = 185;
            for (const o of ctx.room.enemies) {
              if (o.hp <= 0 || o.id === e.id || o.submergeTimer > 0) continue;
              const d = dist(e.x, e.y, o.x, o.y);
              if (d < bestD) {
                bestD = d;
                partner = o;
              }
            }
            if (partner) {
              const share = vTier >= 2 ? 0.55 : 0.45;
              e.soulTetherId = partner.id;
              e.soulTetherTimer = 5.0;
              e.soulTetherShare = share;
              partner.soulTetherId = e.id;
              partner.soulTetherTimer = 5.0;
              partner.soulTetherShare = share;
              ctx.particles.spawnText(e.x, e.y - 16, 'SOUL LINKED!', '#5ef0c2', 0.65);
            }
            if (hasSynergy(ctx.player, 'tethered_payload') && e.hp > 0) {
              e.igniteTimer = Math.max(e.igniteTimer, 3.0);
              e.igniteDps = Math.max(e.igniteDps, 7 * getEffectiveDamageMult(ctx.player));
              ctx.particles.spawnShockwave(e.x, e.y, 40, '#ff9c47', 0.22);
              for (const other of ctx.room.enemies) {
                if (other.hp > 0 && other.id !== e.id && dist(e.x, e.y, other.x, other.y) <= 44) {
                  damageEnemy(ctx, other, pr.damage * 0.55 * getSynergyPower(ctx.player), '#ff9c47', angleBetween(e.x, e.y, other.x, other.y), 45, 'cinder_mine', vTier);
                }
              }
            }
            if (hasSynergy(ctx.player, 'reeling_jaws') && e.hp > 0) {
              ctx.sound.playSynergyProc();
              ctx.particles.spawnShockwave(e.x, e.y, 26, '#e8437f', 0.2);
              damageEnemy(ctx, e, pr.damage * 0.65 * getSynergyPower(ctx.player), '#e8437f', hitAng, 35, 'abyss_maw', vTier);
            }
          } else if (pr.eyeId === 'abyss_maw') {
            const aTier = pr.tier ?? 1;
            const feast = hasSynergy(ctx.player, 'feast_of_fangs');
            const cursedDevourer = hasSynergy(ctx.player, 'cursed_devourer');
            if (aTier >= 2) {
              e.bleedTimer = Math.max(e.bleedTimer, 3.0);
              e.bleedDps = Math.max(e.bleedDps, 6.5 * getEffectiveDamageMult(ctx.player));
            }
            if (aTier >= 3 || feast) {
              ctx.player.leechProgress += 1;
              if (ctx.player.leechProgress >= 10) {
                ctx.player.leechProgress = 0;
                if (ctx.player.redHp < ctx.player.maxRedHp) {
                  ctx.player.redHp = Math.min(ctx.player.maxRedHp, ctx.player.redHp + 1);
                  ctx.particles.spawnText(ctx.player.x, ctx.player.y - 22, 'DEVOUR +HP!', '#ff4d6d', 0.9);
                } else {
                  ctx.player.astralHp = Math.min(12, ctx.player.astralHp + 1);
                  ctx.particles.spawnText(ctx.player.x, ctx.player.y - 22, 'DEVOUR SHIELD!', '#7ae8ff', 0.9);
                }
              }
            }
            const execPct = cursedDevourer && e.hexTimer > 0 ? 0.32 : aTier >= 2 ? 0.24 : 0.18;
            if (!e.isBoss && e.hp > 0 && e.hp <= e.maxHp * execPct) {
              ctx.particles.spawnShockwave(e.x, e.y, 34, '#ff4d6d', 0.24);
              ctx.particles.spawnText(e.x, e.y - 20, 'DEVOUR!', '#ff4d6d', 0.85);
              ctx.player.frenzyTimer = Math.max(ctx.player.frenzyTimer ?? 0, 3.2);
              damageEnemy(ctx, e, e.hp + 10, '#ff4d6d', hitAng, 90, 'abyss_maw', aTier);
              if (cursedDevourer) {
                for (const other of ctx.room.enemies) {
                  if (other.hp > 0 && other.id !== e.id && dist(e.x, e.y, other.x, other.y) <= 84) {
                    other.hexTimer = Math.max(other.hexTimer, 5.0);
                    other.hexTier = Math.max(other.hexTier, 2);
                  }
                }
              }
              if (feast) {
                ctx.sound.playSynergyProc();
                ctx.player.leechProgress = Math.min(9, ctx.player.leechProgress + 2);
                ctx.beams.push({
                  x1: e.x,
                  y1: e.y,
                  x2: ctx.player.x,
                  y2: ctx.player.y - 6,
                  color: '#ff4d6d',
                  coreColor: '#ffffff',
                  width: 3,
                  life: 0.2,
                  maxLife: 0.2,
                });
              }
            }
          } else if (pr.eyeId === 'nova') {
            const nTier = pr.tier ?? 1;
            if (hasSynergy(ctx.player, 'solar_inferno') && ctx.rng.chance(getEyeStatusProcChance('cinder', nTier))) {
              e.igniteTimer = Math.max(e.igniteTimer, 3.0);
              e.igniteDps = Math.max(e.igniteDps, 6.5 * getSynergyPower(ctx.player) * getEffectiveDamageMult(ctx.player));
            }
            // v6.1 Fix: hypnotic_corona enforces charmImmunityTimer, blocks Heroes/Bosses, and scales proc % by tier!
            const hypChance = nTier >= 3 ? 0.52 : nTier >= 2 ? 0.38 : 0.25;
            if (
              hasSynergy(ctx.player, 'hypnotic_corona') &&
              !e.isBoss &&
              !e.isHero &&
              (e.charmImmunityTimer ?? 0) <= 0 &&
              ctx.rng.chance(hypChance)
            ) {
              const dur = 3.2;
              e.charmedTimer = Math.max(e.charmedTimer, dur);
              e.charmImmunityTimer = dur + 5.0;
              ctx.particles.spawnText(e.x, e.y - 16, 'HYPNOTIZED!', '#ff94d8', 0.7);
            }
          } else if (pr.eyeId === 'echo_orb' && hasSynergy(ctx.player, 'compound_interest')) {
            const alreadyGilded = (e.gildedTimer ?? 0) > 0;
            if (ctx.rng.chance(getEyeStatusProcChance('midas', pr.tier ?? 1))) {
              e.gildedTimer = Math.max(e.gildedTimer ?? 0, 4.8);
            }
            if (alreadyGilded) {
              ctx.particles.spawnBurst(e.x, e.y, 6, '#ffe066', 24, 78, 0.14, 0.3, 2);
              if (ctx.rng.chance(0.28)) {
                ctx.room.pickups.push(
                  makePickup('tooth', e.x, e.y, ctx.rng.range(-30, 30), ctx.rng.range(-30, 30), undefined, undefined, ctx.rng),
                );
              }
            }
          } else if (pr.eyeId === 'thorn') {
            const tTier = pr.tier ?? 1;
            if (ctx.rng.chance(getEyeStatusProcChance('thorn', tTier))) {
              e.bleedTimer = Math.max(e.bleedTimer, 3.2);
              e.bleedDps = Math.max(e.bleedDps, (tTier >= 2 ? 7.5 : 5.0) * getEffectiveDamageMult(ctx.player));
            }
            if (hasSynergy(ctx.player, 'bone_bramble')) {
              applyCalcifyOrPetrify(ctx, e, 1.35, false);
            }
            if (hasSynergy(ctx.player, 'venom_barbs') && ctx.rng.chance(getEyeStatusProcChance('bile', tTier, 0.45))) {
              e.armorMeltTimer = Math.max(e.armorMeltTimer, 3.0);
              e.shieldActive = false;
            }
          } else if (pr.eyeId === 'blink_iris') {
            // v6.1 Blinkfold Iris: Tier-scaled Warp proc (45%/65%/85%) + 2.5s per-target ICD so foes can't be wall-locked!
            const bTier = pr.tier ?? 1;
            const synPow = getSynergyPower(ctx.player);
            const activeWell = hasSynergy(ctx.player, 'event_horizon_fold')
              ? ctx.projectiles.find((o) => o.fromPlayer && o.gravityWell)
              : undefined;
            const activeMine = hasSynergy(ctx.player, 'telefrag_minefield')
              ? ctx.projectiles.find((o) => o.fromPlayer && o.pyreMine)
              : undefined;
            if (
              !e.isBoss &&
              e.hp > 0 &&
              (e.blinkIcd ?? 0) <= 0 &&
              ctx.rng.chance(getEyeStatusProcChance('blink_iris', bTier, pr.procCoeff ?? 1))
            ) {
              e.blinkIcd = 2.5;
              const oldX = e.x;
              const oldY = e.y;
              if (activeWell) {
                e.x = activeWell.x + ctx.rng.range(-8, 8);
                e.y = activeWell.y + ctx.rng.range(-8, 8);
                activeWell.gravityWell!.supercharged = true;
                ctx.particles.spawnText(e.x, e.y - 16, 'FOLDED!', '#a37eff', 0.72);
              } else if (activeMine) {
                e.x = activeMine.x;
                e.y = activeMine.y;
                activeMine.damage *= 1.45 * synPow;
                detonatePyreMine(ctx, activeMine);
                activeMine.life = 0;
                ctx.particles.spawnText(e.x, e.y - 18, 'TELEFRAG!', '#ff7b47', 0.85);
              } else if (hasSynergy(ctx.player, 'portal_slingshot') && e.soulTetherId) {
                const partner = ctx.room.enemies.find((o) => o.id === e.soulTetherId && o.hp > 0);
                if (partner && !partner.isBoss) {
                  e.x = partner.x;
                  e.y = partner.y;
                  partner.x = oldX;
                  partner.y = oldY;
                  damageEnemy(ctx, partner, 18 * synPow * getEffectiveDamageMult(ctx.player), '#6ef2df', hitAng, 95, 'blink_iris', bTier);
                  ctx.particles.spawnText(e.x, e.y - 16, 'PORTAL SWAP!', '#6ef2df', 0.75);
                }
              } else {
                // Blink 72px along shot vector toward wall -> wall slam!
                const destX = clamp(e.x + Math.cos(hitAng) * 76, ROOM_OFFSET_X + 14, ROOM_OFFSET_X + ROOM_INNER_W - 14);
                const destY = clamp(e.y + Math.sin(hitAng) * 76, ROOM_OFFSET_Y + 14, ROOM_OFFSET_Y + ROOM_INNER_H - 14);
                const hitBoundary =
                  destX <= ROOM_OFFSET_X + 18 ||
                  destX >= ROOM_OFFSET_X + ROOM_INNER_W - 18 ||
                  destY <= ROOM_OFFSET_Y + 18 ||
                  destY >= ROOM_OFFSET_Y + ROOM_INNER_H - 18;
                e.x = destX;
                e.y = destY;
                ctx.particles.spawnShockwave(oldX, oldY, 18, '#9e70ff', 0.18);
                ctx.particles.spawnShockwave(destX, destY, bTier >= 2 ? 32 : 22, '#9cf5ff', 0.22);
                if (hitBoundary) {
                  damageEnemy(ctx, e, (bTier >= 2 ? 22 : 16) * getEffectiveDamageMult(ctx.player), '#9cf5ff', hitAng, 60, 'blink_iris', bTier);
                  ctx.particles.spawnText(destX, destY - 16, 'WALL SLAM!', '#9cf5ff', 0.72);
                }
              }
            } else if (e.isBoss) {
              ctx.particles.spawnShockwave(e.x, e.y, 26, '#9cf5ff', 0.2);
            }
          } else if (pr.eyeId === 'dice_eye' && pr.diceRoll) {
            const roll = pr.diceRoll;
            if (roll === 1) {
              if (ctx.rng.chance(hasSynergy(ctx.player, 'loaded_jackpot') ? 0.75 : 0.45)) {
                ctx.room.pickups.push(
                  makePickup('tooth', e.x, e.y, ctx.rng.range(-36, 36), ctx.rng.range(-36, 36), undefined, undefined, ctx.rng),
                );
                ctx.particles.spawnText(e.x, e.y - 16, 'DUD +1T!', '#ffe066', 0.72);
              }
            } else if (roll === 2) {
              e.igniteTimer = Math.max(e.igniteTimer, 3.0);
              e.igniteDps = Math.max(e.igniteDps, 6.5 * getEffectiveDamageMult(ctx.player));
            } else if (roll === 3) {
              e.chillTimer = Math.max(e.chillTimer, 2.8);
            } else if (roll === 4) {
              for (const other of ctx.room.enemies) {
                if (other.hp > 0 && other.id !== e.id && dist(e.x, e.y, other.x, other.y) <= 92) {
                  ctx.beams.push({
                    x1: e.x,
                    y1: e.y,
                    x2: other.x,
                    y2: other.y,
                    color: '#78b8ff',
                    coreColor: '#ffffff',
                    width: 2.5,
                    life: 0.14,
                    maxLife: 0.14,
                    jagged: true,
                  });
                  damageEnemy(ctx, other, pr.damage * 0.7, '#78b8ff', 0, 20, 'tempest', pr.tier ?? 1);
                  break;
                }
              }
            }
          } else if (pr.eyeId === 'symbiote_lash') {
            // v6.0 Tongue of the Deep: Bowling-pin slingshot into nearby enemies!
            const sTier = pr.tier ?? 1;
            const synPow = getSynergyPower(ctx.player);
            const bowling = hasSynergy(ctx.player, 'abyssal_bowling');
            const yoyo = hasSynergy(ctx.player, 'explosive_yoyo');
            const undertow = hasSynergy(ctx.player, 'kraken_undertow');
            if (!e.isBoss) {
              e.vx += Math.cos(hitAng) * (bowling ? 260 : 195);
              e.vy += Math.sin(hitAng) * (bowling ? 260 : 195);
            }
            if (undertow) {
              e.blindTimer = Math.max(e.blindTimer, 2.8);
              ctx.pools.push({
                x: e.x,
                y: e.y,
                radius: 26,
                kind: 'ink',
                life: 3.6,
                maxLife: 3.6,
                damagePerSec: 6 * getEffectiveDamageMult(ctx.player),
                fromPlayer: true,
                tickTimer: 0.1,
              });
            }
            if (yoyo) {
              e.igniteTimer = Math.max(e.igniteTimer, 3.0);
              e.igniteDps = Math.max(e.igniteDps, 7 * getEffectiveDamageMult(ctx.player));
            }
            // Bowling collision shockwave against other enemies within 58px!
            const slamMult = (bowling ? 1.55 : 1.0) * (undertow && e.blindTimer > 0 ? 1.4 : 1.0);
            for (const other of ctx.room.enemies) {
              if (other.hp > 0 && other.id !== e.id && dist(e.x, e.y, other.x, other.y) <= 58 + other.radius) {
                damageEnemy(ctx, other, pr.damage * 0.72 * slamMult * synPow, '#3ee0b8', hitAng, 110, 'symbiote_lash', sTier);
                ctx.particles.spawnShockwave(other.x, other.y, 26, yoyo ? '#ff6e42' : '#3ee0b8', 0.22);
                ctx.particles.spawnText(other.x, other.y - 16, bowling ? 'STRIKE!' : 'SLAM!', '#3ee0b8', 0.72);
                if (sTier >= 3) other.blindTimer = Math.max(other.blindTimer, 2.5);
              }
            }
          } else if (pr.eyeId === 'blood_tax') {
            const bTier = pr.tier ?? 1;
            if (bTier >= 2 && ctx.rng.chance(bTier >= 3 ? 0.7 : 0.45)) {
              e.bleedTimer = Math.max(e.bleedTimer, 3.2);
              e.bleedDps = Math.max(e.bleedDps, 6.5 * getEffectiveDamageMult(ctx.player));
            }
            if (hasSynergy(ctx.player, 'hemomancers_curse') && ctx.rng.chance(getEyeStatusProcChance('hex', bTier))) {
              e.hexTimer = Math.max(e.hexTimer, 4.2);
              e.hexTier = Math.max(e.hexTier, 1);
            }
            if (hasSynergy(ctx.player, 'crimson_feast') && !e.isBoss && e.hp > 0 && e.hp <= e.maxHp * 0.24) {
              ctx.player.frenzyTimer = Math.max(ctx.player.frenzyTimer ?? 0, 3.0);
              if (ctx.player.boneArmor < 6) ctx.player.boneArmor += 1;
              ctx.particles.spawnText(e.x, e.y - 18, 'CRIMSON FEAST!', '#ff4268', 0.85);
              damageEnemy(ctx, e, e.hp + 15, '#e82e5c', hitAng, 80, 'blood_tax', bTier);
            }
          } else if (pr.eyeId === 'psionic_inversion') {
            // v6.1 Fix: Tier-scaled Mutiny proc (22%/36%/52%), enforces charmImmunityTimer & blocks Heroes/Bosses!
            const pTier = pr.tier ?? 1;
            const mutinyDur = hasSynergy(ctx.player, 'hive_mutiny') ? 4.4 : 3.0;
            if (
              !e.isBoss &&
              !e.isHero &&
              (e.charmImmunityTimer ?? 0) <= 0 &&
              ctx.rng.chance(getEyeStatusProcChance('psionic_inversion', pTier, pr.procCoeff ?? 1))
            ) {
              e.charmedTimer = Math.max(e.charmedTimer, mutinyDur);
              e.charmImmunityTimer = mutinyDur + 5.0;
              ctx.particles.spawnText(e.x, e.y - 16, 'SCRAMBLED!', '#e85ce0', 0.72);
            }
            if (hasSynergy(ctx.player, 'mind_black_brine') && ctx.rng.chance(getEyeStatusProcChance('abyssal_ink', pTier))) {
              e.blindTimer = Math.max(e.blindTimer, 2.8);
            }
          } else if (pr.eyeId === 'hex') {
            const hTier = pr.tier ?? 1;
            if (ctx.rng.chance(getEyeStatusProcChance('hex', hTier, pr.procCoeff ?? 1))) {
              const hexDur = hTier >= 3 ? 5.5 : hTier >= 2 ? 4.8 : 4.0;
              e.hexTimer = Math.max(e.hexTimer, hexDur);
              e.hexTier = Math.max(e.hexTier, hTier);
              ctx.particles.spawnBurst(e.x, e.y - 6, 4, '#ff7ab3', 18, 55, 0.1, 0.22, 2);
            }
          } else if (pr.eyeId === 'rime') {
            const rTier = pr.tier ?? 1;
            const canBossChill = !e.isBoss || (e.bossChillIcd ?? 0) <= 0;
            if (canBossChill && ctx.rng.chance(getEyeStatusProcChance('rime', rTier, pr.procCoeff ?? 1))) {
              const chillDur = rTier >= 3 ? 3.2 : rTier >= 2 ? 2.6 : 2.0;
              e.chillTimer = Math.max(e.chillTimer, chillDur);
              if (e.isBoss) e.bossChillIcd = 0.8;
            }
            if (pr.splinterOnHit) {
              const shards = pr.tier && pr.tier >= 2 ? 5 : 3;
              const hailBounce = hasSynergy(ctx.player, 'diamond_hail') ? 2 : 0;
              for (let s = 0; s < shards; s++) {
                const sa = hitAng + (s - (shards - 1) / 2) * 0.42 + ctx.rng.range(-0.1, 0.1);
                const sh = spawnPlayerProjectile(
                  ctx,
                  pr.x,
                  pr.y,
                  sa,
                  220,
                  pr.damage * 0.45,
                  '#99f0ff',
                  '#ffffff',
                  hailBounce > 0 ? 0.58 : 0.35,
                  'rime',
                  rTier,
                  hailBounce,
                  false,
                  20,
                  false,
                );
                sh.hitEnemyIds.add(e.id);
                sh.radius = 2.6;
                sh.procCoeff = 0.5;
              }
            }
          } else if (pr.eyeId === 'enthrall') {
            const eTier = pr.tier ?? 1;
            if (
              !e.isBoss &&
              !e.isHero &&
              (e.charmImmunityTimer ?? 0) <= 0 &&
              ctx.rng.chance(getEyeStatusProcChance('enthrall', eTier, pr.procCoeff ?? 1))
            ) {
              const dur = eTier >= 3 ? 4.5 : eTier >= 2 ? 3.8 : 3.2;
              e.charmedTimer = Math.max(e.charmedTimer, dur);
              e.charmImmunityTimer = dur + 5.0;
              ctx.particles.spawnText(e.x, e.y - 16, 'CHARMED!', '#ff85d4', 0.75);
              ctx.particles.spawnShockwave(e.x, e.y, 20, '#ff6ec7', 0.2);
            }
          } else if (pr.eyeId === 'hive' && (pr.tier ?? 1) >= 3) {
            ctx.pools.push({
              x: e.x,
              y: e.y,
              radius: 20,
              kind: 'acid',
              life: 3.5,
              maxLife: 3.5,
              damagePerSec: 10 * getEffectiveDamageMult(ctx.player),
              fromPlayer: true,
              tickTimer: 0,
            });
          } else if (pr.eyeId === 'ossuary') {
            const oTier = pr.tier ?? 1;
            const addCalc = oTier >= 3 ? 44 : oTier >= 2 ? 34 : 24;
            applyCalcifyOrPetrify(ctx, e, addCalc, false);
          } else if (pr.eyeId === 'amber') {
            if (hasSynergy(ctx.player, 'gilded_flare')) {
              e.igniteTimer = Math.max(e.igniteTimer, 2.5);
              e.igniteDps = Math.max(e.igniteDps, 6 * getSynergyPower(ctx.player));
            }
            if (hasSynergy(ctx.player, 'prismatic_bolt')) {
              for (const other of ctx.room.enemies) {
                if (other.hp > 0 && other.id !== e.id && dist(e.x, e.y, other.x, other.y) <= 75) {
                  ctx.beams.push({
                    x1: e.x,
                    y1: e.y,
                    x2: other.x,
                    y2: other.y,
                    color: '#8cc9ff',
                    coreColor: '#ffffff',
                    width: 2,
                    life: 0.12,
                    maxLife: 0.12,
                    jagged: true,
                  });
                  damageEnemy(ctx, other, 8 * getSynergyPower(ctx.player), '#8cc9ff', 0, 10, 'tempest');
                  break;
                }
              }
            }
          }

          if (!pr.piercing) {
            consumed = true;
            break;
          }
        }
      }
      if (consumed) {
        ctx.projectiles.splice(i, 1);
      }
    } else {
      // Friendly Undead Minions physically intercept & block incoming enemy bullets!
      if (!pr.lobArc && ctx.minions.length > 0) {
        let blockedByMinion = false;
        for (const m of ctx.minions) {
          if (m.hp <= 0) continue;
          if (dist(pr.x, pr.y, m.x, m.y) <= pr.radius + m.radius + 2.0) {
            damageFriendlyMinion(ctx, m, 12 * Math.max(1, Math.round(pr.damage || 1)), '#e8dec8');
            ctx.sound.playShieldBlock(true);
            ctx.particles.spawnBurst(pr.x, pr.y, 6, '#e8dec8', 22, 78, 0.12, 0.26, 2);
            ctx.particles.spawnShockwave(pr.x, pr.y, 12, '#d28aff', 0.14);
            ctx.projectiles.splice(i, 1);
            blockedByMinion = true;
            break;
          }
        }
        if (blockedByMinion) continue;
      }

      // Generous bullet-hell graze forgiveness around the Beholder's core hurtbox!
      if (dist(pr.x, pr.y, p.x, p.y) <= pr.radius + p.radius - 2.0) {
        if (pr.vampiricOwnerId !== undefined) {
          // Death Kiss blood-draining orb heals its caster on contact!
          const owner = ctx.room.enemies.find((o) => o.id === pr.vampiricOwnerId && o.hp > 0);
          if (owner) {
            const heal = Math.max(8, Math.round(owner.maxHp * 0.14));
            owner.hp = Math.min(owner.maxHp, owner.hp + heal);
            ctx.beams.push({
              x1: p.x,
              y1: p.y,
              x2: owner.x,
              y2: owner.y,
              color: '#d91e36',
              coreColor: '#ff9aa8',
              width: 3.5,
              life: 0.24,
              maxLife: 0.24,
              hostile: true,
            });
            ctx.particles.spawnText(owner.x, owner.y - 18, `BLOOD SIPHON +${heal}!`, '#ff6b78', 0.8);
          }
        }
        hitPlayer(ctx, Math.max(1, Math.round(pr.damage || 1)));
        ctx.projectiles.splice(i, 1);
      }
    }
  }
}

function updateBeamsAndPools(ctx: CombatContext, dt: number): void {
  const p = ctx.player;

  for (let i = ctx.beams.length - 1; i >= 0; i--) {
    ctx.beams[i].life -= dt;
    if (ctx.beams[i].life <= 0) ctx.beams.splice(i, 1);
  }

  // Synchronized 0.25s room pool pulse + per-(enemy, poolKind) deduplication so overlapping
  // staggered acid/stasis/napalm pools NEVER stack infinitely on different frames!
  const poolBeat = Math.floor((ctx.room.hazardClock + dt) / 0.25) !== Math.floor(ctx.room.hazardClock / 0.25);
  const bestPoolHit = new Map<string, { enemy: Enemy; pool: (typeof ctx.pools)[0]; dps: number }>();

  for (let i = ctx.pools.length - 1; i >= 0; i--) {
    const pool = ctx.pools[i];
    pool.life -= dt;
    if (pool.tickTimer > 0) {
      pool.tickTimer = Math.max(0, pool.tickTimer - dt);
    }
    if (pool.life <= 0) {
      ctx.pools.splice(i, 1);
      continue;
    }
    if (poolBeat && pool.tickTimer <= 0) {
      if (pool.kind === 'spore') {
        // Toxic Spore Cloud: friendly Mycelial Cap clouds only harm enemies; Depth VI dungeon clouds harm BOTH!
        for (const e of ctx.room.enemies) {
          if (e.hp <= 0 || e.submergeTimer > 0) continue;
          if (dist(pool.x, pool.y, e.x, e.y) <= pool.radius + e.radius) {
            const key = `${e.id}:spore`;
            const prev = bestPoolHit.get(key);
            if (!prev || pool.damagePerSec > prev.dps) {
              bestPoolHit.set(key, { enemy: e, pool, dps: pool.damagePerSec });
            }
          }
        }
        if (!pool.fromPlayer && dist(pool.x, pool.y, p.x, p.y) <= pool.radius + p.radius - 4) {
          hitPlayer(ctx, 1);
        }
      } else if (pool.fromPlayer || pool.neutral) {
        if (pool.kind === 'acid' || pool.kind === 'napalm') {
          scorchMyceliumInRadius(ctx, pool.x, pool.y, pool.radius * 0.7);
        }
        for (const e of ctx.room.enemies) {
          if (e.hp <= 0) continue;
          if (pool.kind !== 'stasis' && pool.kind !== 'mycelium_bloom' && pool.kind !== 'ink' && (e.flying || e.submergeTimer > 0)) continue;
          if (e.submergeTimer > 0) continue;
          if (dist(pool.x, pool.y, e.x, e.y) <= pool.radius + e.radius) {
            const key = `${e.id}:${pool.kind}`;
            const prev = bestPoolHit.get(key);
            if (!prev || pool.damagePerSec > prev.dps) {
              bestPoolHit.set(key, { enemy: e, pool, dps: pool.damagePerSec });
            }
          }
        }
        // Neutral dungeon hazard pools (lava vents, volatile alchemy flasks) also burn non-levitating players!
        if (pool.neutral && !p.stats.trueLevitation) {
          if (dist(pool.x, pool.y, p.x, p.y) <= pool.radius + p.radius - 3) {
            hitPlayer(ctx, 1);
          }
        }
      } else if (pool.kind === 'caltrop') {
        if (!p.stats.trueLevitation && dist(pool.x, pool.y, p.x, p.y) <= pool.radius + p.radius - 3) {
          p.tetherSlowTimer = Math.max(p.tetherSlowTimer ?? 0, 0.65);
          hitPlayer(ctx, 1);
        }
      } else if (!p.stats.trueLevitation) {
        if (dist(pool.x, pool.y, p.x, p.y) <= pool.radius + p.radius - 3) {
          hitPlayer(ctx, 1);
        }
      }
    }
  }

  for (const { enemy: e, pool } of bestPoolHit.values()) {
    if (e.hp <= 0) continue;
    const pTier = pool.tier ?? 1;
    if (pool.kind === 'spore') {
      if (ctx.rng.chance(getEyeStatusProcChance('spore', pTier, 0.65))) {
        e.blindTimer = Math.max(e.blindTimer, 2.2);
      }
      damageEnemy(ctx, e, pool.damagePerSec * 0.25, '#a3ff57', 0, 0, 'bile', pTier, false, 0.3, true);
    } else if (pool.kind === 'mycelium_bloom') {
      e.chillTimer = Math.max(e.chillTimer, 0.8);
      damageEnemy(ctx, e, pool.damagePerSec * 0.25, '#72f2b3', 0, 0, 'spore', pTier, false, 0.3, true);
    } else if (pool.kind === 'stasis') {
      e.stasisTimer = Math.max(e.stasisTimer, 0.55);
      e.stasisTier = Math.max(e.stasisTier ?? 1, pTier);
      if (pTier >= 3) e.stasisAmp = true;
      damageEnemy(ctx, e, pool.damagePerSec * 0.25, '#5ee6d0', 0, 0, 'chronos', pTier, false, 0.3, true);
    } else {
      damageEnemy(
        ctx,
        e,
        pool.damagePerSec * 0.25,
        pool.kind === 'napalm' ? '#ff9933' : '#57e36c',
        0,
        0,
        'bile',
        pTier,
        false,
        0.3,
        true,
      );
      if ((pool.kind === 'acid' || pool.kind === 'napalm') && ctx.rng.chance(getEyeStatusProcChance('bile', pTier, 0.75))) {
        e.armorMeltTimer = Math.max(e.armorMeltTimer, 2.0);
        e.shieldActive = false;
        if (e.shellTimer > 0) {
          e.shellTimer = 0;
          e.shellHits = 0;
          ctx.particles.spawnText(e.x, e.y - 18, 'SHELL MELTED!', '#8cff78', 0.75);
        }
      }
      if (pool.kind === 'ink' && ctx.rng.chance(getEyeStatusProcChance('abyssal_ink', pTier, 0.65))) {
        e.blindTimer = Math.max(e.blindTimer, 1.5);
      }
    }
  }
}

function isSolidForDynamicProp(tile: string, blockPits: boolean): boolean {
  if (
    tile === 'rock' ||
    tile === 'cracked_rock' ||
    tile === 'pillar' ||
    tile === 'urn' ||
    tile === 'barrel' ||
    tile === 'turret' ||
    tile === 'sarcophagus' ||
    tile === 'brazier' ||
    tile === 'prism_pillar' ||
    tile === 'spore_bulb' ||
    tile === 'astral_beacon' ||
    tile === 'vigilance_pillar'
  ) {
    return true;
  }
  return blockPits && tile === 'pit';
}

function updateBombs(ctx: CombatContext, dt: number): void {
  const p = ctx.player;
  const minX = ROOM_OFFSET_X + 10;
  const maxX = ROOM_OFFSET_X + ROOM_INNER_W - 10;
  const minY = ROOM_OFFSET_Y + 10;
  const maxY = ROOM_OFFSET_Y + ROOM_INNER_H - 10;

  for (let i = ctx.bombs.length - 1; i >= 0; i--) {
    const b = ctx.bombs[i];
    b.fuse -= dt;
    if ((b.pushGrace ?? 0) > 0) {
      b.pushGrace = Math.max(0, (b.pushGrace ?? 0) - dt);
    }
    if ((b.pushVfxCd ?? 0) > 0) {
      b.pushVfxCd = Math.max(0, (b.pushVfxCd ?? 0) - dt);
    }

    // Refined Body-Run Bomb Push:
    // 1. Freshly planted bombs wait until the Beholder moves clear of them (`awaitingOwnerExit`) so
    //    casting a bomb NEVER auto-shoves it away while standing still or walking off it.
    // 2. Once clear, bombs ONLY move when you deliberately run or Dash INTO them (directional dot > 0.25),
    //    with weighty iron-casing inertia so positioning against walls & enemies feels crisp and controllable.
    if (b.fromPlayer) {
      const dx = b.x - p.x;
      const dy = b.y - p.y;
      const d = Math.hypot(dx, dy);
      const touchR = p.radius + b.radius + 1;

      if (b.awaitingOwnerExit) {
        if (d >= touchR + 2.5) {
          b.awaitingOwnerExit = false;
        }
      } else if ((b.pushGrace ?? 0) <= 0 && d < touchR) {
        const pSpd = Math.hypot(p.vx, p.vy);
        const isDashing = p.dashTimer > 0;
        if (pSpd > 22 || isDashing) {
          const nx = d > 0.01 ? dx / d : pSpd > 1 ? p.vx / pSpd : 1;
          const ny = d > 0.01 ? dy / d : pSpd > 1 ? p.vy / pSpd : 0;
          const mvx = pSpd > 1 ? p.vx / pSpd : nx;
          const mvy = pSpd > 1 ? p.vy / pSpd : ny;
          const towardDot = mvx * nx + mvy * ny;

          if (towardDot > (isDashing ? 0.1 : 0.25)) {
            // Mostly follow the player's run direction so aiming a bomb push feels intuitive & predictable
            let pushX = mvx * 0.72 + nx * 0.28;
            let pushY = mvy * 0.72 + ny * 0.28;
            const pushLen = Math.hypot(pushX, pushY) || 1;
            pushX /= pushLen;
            pushY /= pushLen;

            // Substantial iron-bomb feel: agile enough to nudge into enemies/cracks (~95-118 px/s normal,
            // ~185 px/s Dash punt), noticeably lighter than heavy barrels (~74 px/s) without sliding wildly.
            const targetSpd = isDashing ? 185 : clamp(pSpd * 0.92, 86, 118);
            const blend = isDashing ? 0.85 : 0.62;
            b.vx = b.vx * (1 - blend) + pushX * targetSpd * blend;
            b.vy = b.vy * (1 - blend) + pushY * targetSpd * blend;

            const overlap = touchR - d;
            b.x += nx * overlap * 0.72;
            b.y += ny * overlap * 0.72;
            p.x -= nx * overlap * 0.28;
            p.y -= ny * overlap * 0.28;
            if (!isDashing) {
              p.vx *= 0.9;
              p.vy *= 0.9;
            }

            if ((b.pushVfxCd ?? 0) <= 0) {
              b.pushVfxCd = isDashing ? 0.14 : 0.2;
              ctx.particles.spawnBurst(
                b.x - pushX * 5,
                b.y + 4,
                isDashing ? 7 : 3,
                isDashing ? '#ffaa44' : '#ffe082',
                16,
                58,
                0.1,
                0.22,
                1.6,
              );
            }
          }
        }
      }
    }

    b.x += b.vx * dt;
    b.y += b.vy * dt;
    const underBomb = getTileAtWorld(ctx.room, b.x, b.y);
    const bombOnIce = underBomb?.kind === 'ice_floor';
    const damp = Math.pow(bombOnIce ? 0.16 : 0.012, dt);
    b.vx *= damp;
    b.vy *= damp;
    if (Math.hypot(b.vx, b.vy) < 4) {
      b.vx = 0;
      b.vy = 0;
    }

    // Room outer walls settle cleanly with minimal bounce so bombs rest flush against secret walls!
    if (b.x < minX) {
      b.x = minX;
      b.vx = Math.abs(b.vx) * 0.22;
    } else if (b.x > maxX) {
      b.x = maxX;
      b.vx = -Math.abs(b.vx) * 0.22;
    }
    if (b.y < minY) {
      b.y = minY;
      b.vy = Math.abs(b.vy) * 0.22;
    } else if (b.y > maxY) {
      b.y = maxY;
      b.vy = -Math.abs(b.vy) * 0.22;
    }

    // Solid room tile rebound (rocks, cracked rocks, pillars, urns, turrets, etc.)
    for (let r = 0; r < ROOM_ROWS; r++) {
      for (let c = 0; c < ROOM_COLS; c++) {
        if (!isSolidForDynamicProp(ctx.room.tiles[r][c], false)) continue;
        const rx = ROOM_OFFSET_X + c * TILE_SIZE + 2;
        const ry = ROOM_OFFSET_Y + r * TILE_SIZE + 2;
        const res = resolveCircleRect(b.x, b.y, b.radius, rx, ry, TILE_SIZE - 4, TILE_SIZE - 4);
        if (res.collided) {
          b.x = res.x;
          b.y = res.y;
          if (res.nx !== 0) b.vx = -b.vx * 0.25;
          if (res.ny !== 0) b.vy = -b.vy * 0.25;
        }
      }
    }

    // Sliding bomb bounces lightly off live enemies (and nudges them slightly!)
    const curSpd = Math.hypot(b.vx, b.vy);
    if (curSpd > 30) {
      for (const e of ctx.room.enemies) {
        if (e.hp <= 0 || e.spawnTimer > 0 || e.submergeTimer > 0) continue;
        const dx = b.x - e.x;
        const dy = b.y - e.y;
        const d = Math.hypot(dx, dy);
        const minD = b.radius + e.radius;
        if (d > 0.01 && d < minD) {
          const nx = dx / d;
          const ny = dy / d;
          b.x += nx * (minD - d);
          b.y += ny * (minD - d);
          b.vx = nx * curSpd * 0.42;
          b.vy = ny * curSpd * 0.42;
          if (!e.isBoss) {
            e.vx -= nx * 55;
            e.vy -= ny * 55;
          }
        }
      }
    }

    if (b.fuse <= 0) {
      explodeBomb(ctx, b);
      ctx.bombs.splice(i, 1);
    }
  }
}

/**
 * Heavy Body-Pushable Powder Barrels:
 * - Noticeably heavier than bombs (stronger floor friction, slower shove velocity, mass pushback on player).
 * - Only pushable with the Beholder's body (shooting a barrel blows it up immediately in 1 shot!).
 */
function updateBarrels(ctx: CombatContext, dt: number): void {
  const barrels = ctx.room.barrels;
  if (!barrels || barrels.length === 0) return;
  const p = ctx.player;
  const minX = ROOM_OFFSET_X + 12;
  const maxX = ROOM_OFFSET_X + ROOM_INNER_W - 12;
  const minY = ROOM_OFFSET_Y + 12;
  const maxY = ROOM_OFFSET_Y + ROOM_INNER_H - 12;

  for (let i = 0; i < barrels.length; i++) {
    const bar = barrels[i];
    if ((bar.pushSoundCd ?? 0) > 0) {
      bar.pushSoundCd = Math.max(0, (bar.pushSoundCd ?? 0) - dt);
    }

    // 1. Heavy Body Push by Player (with tactile mass resistance: barrel takes 55% separation, player feels 45% heft!)
    const dx = bar.x - p.x;
    const dy = bar.y - p.y;
    const d = Math.hypot(dx, dy);
    const touchR = p.radius + bar.radius;
    if (d < touchR) {
      const pSpd = Math.hypot(p.vx, p.vy);
      let nx = d > 0.01 ? dx / d : pSpd > 5 ? p.vx / pSpd : 1;
      let ny = d > 0.01 ? dy / d : pSpd > 5 ? p.vy / pSpd : 0;
      const overlap = touchR - d;
      bar.x += nx * overlap * 0.56;
      bar.y += ny * overlap * 0.56;
      p.x -= nx * overlap * 0.44;
      p.y -= ny * overlap * 0.44;
      p.vx *= 0.82;
      p.vy *= 0.82;

      const isDashing = p.dashTimer > 0;
      // Heavy barrel push speed (~74 px/s normal, ~142 px/s dash) vs agile live bomb (~170 / 275 px/s)!
      const pushSpd = isDashing ? 142 : 74;
      bar.vx = bar.vx * 0.35 + nx * pushSpd * 0.65;
      bar.vy = bar.vy * 0.35 + ny * pushSpd * 0.65;

      if ((bar.pushSoundCd ?? 0) <= 0) {
        bar.pushSoundCd = 0.24;
        ctx.particles.spawnBurst(bar.x - nx * 8, bar.y + 6, isDashing ? 6 : 3, '#a68c72', 12, 42, 0.14, 0.3, 1.5);
      }
    }

    // 2. Floor Terrain Interactions (Ice slides farther; Water Currents drift heavy kegs gently)
    const under = getTileAtWorld(ctx.room, bar.x, bar.y);
    const onIce = under?.kind === 'ice_floor';
    if (under) {
      if (under.kind === 'water_n') bar.vy -= 140 * dt;
      else if (under.kind === 'water_s') bar.vy += 140 * dt;
      else if (under.kind === 'water_e') bar.vx += 140 * dt;
      else if (under.kind === 'water_w') bar.vx -= 140 * dt;
    }

    // Integrate with heavy friction damping so barrels feel genuinely weighty on stone floors
    bar.x += bar.vx * dt;
    bar.y += bar.vy * dt;
    const damp = Math.pow(onIce ? 0.14 : 0.0025, dt);
    bar.vx *= damp;
    bar.vy *= damp;
    if (Math.hypot(bar.vx, bar.vy) < 3) {
      bar.vx = 0;
      bar.vy = 0;
    }

    // 3. Outer wall clamp (zero bounce — heavy timber kegs thud to a stop!)
    if (bar.x < minX) {
      bar.x = minX;
      bar.vx = 0;
    } else if (bar.x > maxX) {
      bar.x = maxX;
      bar.vx = 0;
    }
    if (bar.y < minY) {
      bar.y = minY;
      bar.vy = 0;
    } else if (bar.y > maxY) {
      bar.y = maxY;
      bar.vy = 0;
    }

    // 4. Solid obstacle & pit-edge collisions
    for (let r = 0; r < ROOM_ROWS; r++) {
      for (let c = 0; c < ROOM_COLS; c++) {
        if (!isSolidForDynamicProp(ctx.room.tiles[r][c], true)) continue;
        const rx = ROOM_OFFSET_X + c * TILE_SIZE + 2;
        const ry = ROOM_OFFSET_Y + r * TILE_SIZE + 2;
        const res = resolveCircleRect(bar.x, bar.y, bar.radius, rx, ry, TILE_SIZE - 4, TILE_SIZE - 4);
        if (res.collided) {
          bar.x = res.x;
          bar.y = res.y;
          if (res.nx !== 0) bar.vx = 0;
          if (res.ny !== 0) bar.vy = 0;
        }
      }
    }

    // 5. Barrel-to-Barrel heavy chain shove separation
    for (let j = i + 1; j < barrels.length; j++) {
      const other = barrels[j];
      const bdx = other.x - bar.x;
      const bdy = other.y - bar.y;
      const bd = Math.hypot(bdx, bdy);
      const bMin = bar.radius + other.radius;
      if (bd > 0.01 && bd < bMin) {
        const bnx = bdx / bd;
        const bny = bdy / bd;
        const pen = (bMin - bd) * 0.5;
        bar.x -= bnx * pen;
        bar.y -= bny * pen;
        other.x += bnx * pen;
        other.y += bny * pen;
        other.vx = other.vx * 0.5 + bar.vx * 0.45;
        other.vy = other.vy * 0.5 + bar.vy * 0.45;
      }
    }

    // 6. Keep grounded enemies from clipping through dynamic barrels
    for (const e of ctx.room.enemies) {
      if (e.hp <= 0 || e.spawnTimer > 0 || e.flying || e.submergeTimer > 0) continue;
      const edx = e.x - bar.x;
      const edy = e.y - bar.y;
      const ed = Math.hypot(edx, edy);
      const eMin = bar.radius + e.radius;
      if (ed > 0.01 && ed < eMin) {
        const enx = edx / ed;
        const eny = edy / ed;
        e.x += enx * (eMin - ed);
        e.y += eny * (eMin - ed);
      }
    }
  }
}

export function updateCombat(ctx: CombatContext, isFiring: boolean, dt: number): void {
  if ((ctx.player.quarterFrenzyTimer ?? 0) > 0) {
    ctx.player.quarterFrenzyTimer = Math.max(0, (ctx.player.quarterFrenzyTimer ?? 0) - dt);
  }
  for (const m of ctx.room.machines) {
    if (m.cooldown > 0) m.cooldown = Math.max(0, m.cooldown - dt);
    if ((m.spinTimer ?? 0) > 0) m.spinTimer = Math.max(0, (m.spinTimer ?? 0) - dt);
  }
  const chronoActive = ctx.player.centralLens === 'chronostasis' && ctx.player.centralActiveTimer > 0;
  const enemyDt = chronoActive ? dt * 0.2 : dt;
  updatePlayerDashEffects(ctx, dt);
  updateFriendlyMinions(ctx, dt);
  updateCentralEyeActive(ctx, dt);
  updatePlayerWeapons(ctx, isFiring, dt);
  updateMirrorTurrets(ctx, isFiring, dt);
  updateProjectiles(ctx, dt, chronoActive);
  updateBeamsAndPools(ctx, dt);
  updateBombs(ctx, dt);
  updateBarrels(ctx, dt);
  updateRoomHazardsAndArena(ctx, enemyDt);
  updateEnemies(ctx, enemyDt);
  checkRoomClear(ctx);
  updatePickupsAndPedestals(ctx, dt);
}
