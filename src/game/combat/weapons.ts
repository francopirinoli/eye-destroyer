import { CENTRAL_LENSES, EYE_DEFINITIONS } from '../../content/eyes';
import { angleBetween, angleDiff, clamp, dist, pointToSegmentDistSq } from '../../engine/math';
import {
  getEffectiveDamageMult,
  getEffectiveFireRateMult,
  getSynergyPower,
  hasSynergy,
} from '../beholder';
import { getTentacleTip, snapTentaclesToPlayer } from '../tentacles';
import {
  Enemy,
  EyeId,
  ROOM_COLS,
  ROOM_INNER_H,
  ROOM_INNER_W,
  ROOM_OFFSET_X,
  ROOM_OFFSET_Y,
  ROOM_ROWS,
  TILE_SIZE,
} from '../types';
import { breakTile, damageEnemy, implodeGravityWell, raycastBeam, scorchMyceliumInRadius, triggerPetrifyShatter } from './damage';
import {
  getTileAtWorld,
  resolveSafeMuzzle,
  revealNearbySecretDoors,
  spawnPlayerLobProjectile,
  spawnPlayerProjectile,
} from './projectiles';
import { CombatContext } from './types';

export function fireEyeFromSlot(
  ctx: CombatContext,
  _slotIndex: number,
  eyeId: EyeId,
  tier: 1 | 2 | 3,
  rawTipX: number,
  rawTipY: number,
  aimAngle: number,
): void {
  const safeMuzzle = resolveSafeMuzzle(
    ctx.room,
    ctx.player.x,
    ctx.player.y,
    rawTipX,
    rawTipY,
    ctx.player.stats.glassLens ? 7.5 : 6.2,
  );
  const tipX = safeMuzzle.x;
  const tipY = safeMuzzle.y;
  const def = EYE_DEFINITIONS[eyeId];
  const dmgMult = getEffectiveDamageMult(ctx.player);
  const tierDmgScale = tier === 1 ? 1 : tier === 2 ? 1.38 : 1.78;
  const dmg = def.baseDamage * dmgMult * tierDmgScale;
  const range = def.range * ctx.player.stats.rangeMult;
  const synPow = getSynergyPower(ctx.player);
  const split = ctx.player.stats.splitShot;

  ctx.sound.playEyeFire(eyeId);
  ctx.particles.spawnDirected(tipX, tipY, aimAngle, 0.55, 3, def.color, 30, 80, 0.08, 0.2, 2, true);

  // 1. AMBER OPTIC — Crisp Bolt (+ Prismatic Volley bounces when adjacent to Mirror!)
  if (eyeId === 'amber') {
    const count = (tier >= 3 ? 2 : 1) + (split ? 1 : 0);
    const spread = 0.14;
    const prismBounces = hasSynergy(ctx.player, 'prismatic_volley') ? 3 : 0;
    for (let i = 0; i < count; i++) {
      const off = count === 1 ? 0 : (i - (count - 1) / 2) * spread;
      const spd = def.projSpeed * ctx.player.stats.projSpeedMult;
      const pr = spawnPlayerProjectile(
        ctx,
        tipX,
        tipY,
        aimAngle + off,
        spd,
        dmg,
        def.color,
        def.coreColor,
        (range * (prismBounces > 0 ? 1.45 : 1)) / spd,
        'amber',
        tier,
        prismBounces,
        false,
        65,
      );
      if (prismBounces > 0) pr.bounceDmgScale = 1.25;
    }
    return;
  }

  // 2. CINDER SLIT — Short-Mid Continuous Piercing Flame Ray
  if (eyeId === 'cinder') {
    const beamRange = range * (tier >= 2 ? 1.25 : 1);
    const endPos = raycastBeam(ctx, tipX, tipY, aimAngle, beamRange, false);
    const width = (tier >= 2 ? 6 : 4) * (ctx.player.stats.glassLens ? 1.35 : 1);
    ctx.beams.push({
      x1: tipX,
      y1: tipY,
      x2: endPos.x,
      y2: endPos.y,
      color: def.color,
      coreColor: def.coreColor,
      width,
      life: 0.14,
      maxLife: 0.14,
    });
    ctx.particles.spawnDirected(endPos.x, endPos.y, aimAngle + Math.PI, 1.4, 5, '#ff8833', 20, 70, 0.12, 0.28, 2, true);
    // Depth VI: Cinder flame rays scorch away healing Creeping Mycelium mats along their path!
    scorchMyceliumInRadius(ctx, (tipX + endPos.x) * 0.5, (tipY + endPos.y) * 0.5, Math.min(44, dist(tipX, tipY, endPos.x, endPos.y) * 0.5));
    scorchMyceliumInRadius(ctx, endPos.x, endPos.y, 14);

    // Synergy: Alchemical Napalm (Cinder ignites Acid Pools!)
    if (hasSynergy(ctx.player, 'alchemical_napalm')) {
      for (const pool of ctx.pools) {
        if (pool.kind === 'acid') {
          const hit = pointToSegmentDistSq(pool.x, pool.y, tipX, tipY, endPos.x, endPos.y);
          if (hit.distSq <= (pool.radius + width) * (pool.radius + width)) {
            pool.kind = 'napalm';
            pool.damagePerSec = 26 * synPow;
            pool.life = Math.max(pool.life, 4.5);
            ctx.sound.playSynergyProc();
            ctx.particles.spawnShockwave(pool.x, pool.y, pool.radius + 8, '#ffb833', 0.25);
            ctx.particles.spawnText(pool.x, pool.y - 12, 'NAPALM!', '#ffd452', 0.75);
          }
        }
      }
    }

    for (const e of ctx.room.enemies) {
      if (e.hp <= 0) continue;
      const seg = pointToSegmentDistSq(e.x, e.y, tipX, tipY, endPos.x, endPos.y);
      if (seg.distSq <= (e.radius + width + 2) * (e.radius + width + 2)) {
        damageEnemy(ctx, e, dmg, def.color, aimAngle, 22, 'cinder');
        e.igniteTimer = Math.max(e.igniteTimer, 3.0);
        e.igniteDps = Math.max(e.igniteDps, 6 * tierDmgScale * dmgMult);

        // Synergy: Thermal Shock (Fire + Chill -> Steam Burst!)
        if (hasSynergy(ctx.player, 'thermal_shock') && e.chillTimer > 0) {
          e.chillTimer = 0;
          ctx.sound.playSynergyProc();
          ctx.particles.spawnShockwave(e.x, e.y, 44, '#ffab73', 0.28);
          ctx.particles.spawnText(e.x, e.y - 16, 'THERMAL SHOCK!', '#ffc285', 0.8);
          for (const other of ctx.room.enemies) {
            if (other.hp > 0 && dist(e.x, e.y, other.x, other.y) <= 48) {
              damageEnemy(ctx, other, 24 * synPow * dmgMult, '#ffd6a5', angleBetween(e.x, e.y, other.x, other.y), 90);
            }
          }
        }
        if (tier >= 3) {
          ctx.particles.addDecal(ctx.room.decals, e.x, e.y, 'scorch', '#261414', 7);
        }
      }
    }
    return;
  }

  // 3. RIME IRIS — Shattering Frost Spear (+ Diamond Hail ricochets when adjacent to Mirror!)
  if (eyeId === 'rime') {
    const count = split ? 2 : 1;
    const spd = def.projSpeed * ctx.player.stats.projSpeedMult;
    const hailBounces = hasSynergy(ctx.player, 'diamond_hail') ? 2 : 0;
    for (let i = 0; i < count; i++) {
      const off = count === 1 ? 0 : i === 0 ? -0.1 : 0.1;
      spawnPlayerProjectile(
        ctx,
        tipX,
        tipY,
        aimAngle + off,
        spd,
        dmg,
        def.color,
        def.coreColor,
        (range * (hailBounces > 0 ? 1.35 : 1)) / spd,
        'rime',
        tier,
        hailBounces,
        tier >= 3,
        50,
        true,
      );
    }
    return;
  }

  // 4. BILE GLAND — Parabolic Acid Lob over rocks!
  if (eyeId === 'bile') {
    const lobDist = clamp(range * 0.72, 70, 180);
    const targetX = clamp(tipX + Math.cos(aimAngle) * lobDist, ROOM_OFFSET_X + 18, ROOM_OFFSET_X + ROOM_INNER_W - 18);
    const targetY = clamp(tipY + Math.sin(aimAngle) * lobDist, ROOM_OFFSET_Y + 18, ROOM_OFFSET_Y + ROOM_INNER_H - 18);
    spawnPlayerLobProjectile(ctx, tipX, tipY, targetX, targetY, dmg, def.color, def.coreColor, tier);
    return;
  }

  // 5. TEMPEST PUPIL — Instant Chain Lightning!
  if (eyeId === 'tempest') {
    const maxChains = tier === 1 ? 3 : tier === 2 ? 5 : 7;
    const hitIds = new Set<number>();
    let originX = tipX;
    let originY = tipY;

    let first: Enemy | null = null;
    let bestScore = Infinity;
    for (const e of ctx.room.enemies) {
      if (e.hp <= 0) continue;
      const d = dist(tipX, tipY, e.x, e.y);
      if (d > range) continue;
      const angDelta = angleDiff(aimAngle, angleBetween(tipX, tipY, e.x, e.y));
      const score = d + angDelta * 110;
      if (score < bestScore) {
        bestScore = score;
        first = e;
      }
    }

    if (!first) {
      const ex = clamp(tipX + Math.cos(aimAngle) * 75, ROOM_OFFSET_X + 8, ROOM_OFFSET_X + ROOM_INNER_W - 8);
      const ey = clamp(tipY + Math.sin(aimAngle) * 75, ROOM_OFFSET_Y + 8, ROOM_OFFSET_Y + ROOM_INNER_H - 8);
      ctx.beams.push({
        x1: tipX,
        y1: tipY,
        x2: ex,
        y2: ey,
        color: def.color,
        coreColor: def.coreColor,
        width: 3,
        life: 0.14,
        maxLife: 0.14,
        jagged: true,
      });
      return;
    }

    let current: Enemy | null = first;
    let chainDmg = dmg;
    for (let step = 0; step < maxChains && current; step++) {
      hitIds.add(current.id);
      ctx.beams.push({
        x1: originX,
        y1: originY,
        x2: current.x,
        y2: current.y,
        color: def.color,
        coreColor: def.coreColor,
        width: step === 0 ? 4 : 3,
        life: 0.18,
        maxLife: 0.18,
        jagged: true,
      });
      damageEnemy(ctx, current, chainDmg, def.color, angleBetween(originX, originY, current.x, current.y), 25, 'tempest');

      // Synergy: Electrolytic Melt — if target stands in Acid Pool, shock ALL foes in that pool!
      if (hasSynergy(ctx.player, 'electrolytic_melt')) {
        for (const pool of ctx.pools) {
          if (
            (pool.kind === 'acid' || pool.kind === 'napalm') &&
            dist(current.x, current.y, pool.x, pool.y) <= pool.radius + current.radius + 8
          ) {
            ctx.sound.playSynergyProc();
            ctx.particles.spawnShockwave(pool.x, pool.y, pool.radius + 10, '#73ffcf', 0.24);
            for (const foe of ctx.room.enemies) {
              if (foe.hp > 0 && foe.id !== current.id && dist(foe.x, foe.y, pool.x, pool.y) <= pool.radius + foe.radius + 10) {
                damageEnemy(ctx, foe, 14 * synPow * dmgMult, '#73ffcf', 0, 15, 'tempest');
              }
            }
          }
        }
      }

      originX = current.x;
      originY = current.y;
      chainDmg *= 0.85;

      let nextEnemy: Enemy | null = null;
      let nextBest = 96;
      for (const cand of ctx.room.enemies) {
        if (cand.hp <= 0 || hitIds.has(cand.id)) continue;
        const d = dist(originX, originY, cand.x, cand.y);
        if (d < nextBest) {
          nextBest = d;
          nextEnemy = cand;
        }
      }
      current = nextEnemy;
    }
    return;
  }

  // 6. VOID SPIRAL — Piercing Disintegration Beam (breaks urns, cracked rocks, reveals secret walls!)
  if (eyeId === 'void') {
    const endPos = raycastBeam(ctx, tipX, tipY, aimAngle, range, true, tier >= 2);
    const width = (tier >= 2 ? 7 : 5) * (ctx.player.stats.glassLens ? 1.35 : 1);
    ctx.shake = Math.max(ctx.shake, 2.2);
    ctx.beams.push({
      x1: tipX,
      y1: tipY,
      x2: endPos.x,
      y2: endPos.y,
      color: def.color,
      coreColor: def.coreColor,
      width,
      life: 0.24,
      maxLife: 0.24,
    });
    ctx.particles.spawnBurst(endPos.x, endPos.y, 10, '#c77dff', 25, 90, 0.18, 0.4, 2);
    revealNearbySecretDoors(ctx, endPos.x, endPos.y, 16);

    const hasSingularity = hasSynergy(ctx.player, 'singularity_beam');
    const hasAbsoluteZero = hasSynergy(ctx.player, 'cryo_void');

    // Synergy: Abyssal Collapse (Void + Gravity) supercharges any Umbral Well intersected by Void beam!
    if (hasSynergy(ctx.player, 'void_singularity')) {
      for (let i = ctx.projectiles.length - 1; i >= 0; i--) {
        const orb = ctx.projectiles[i];
        if (!orb.fromPlayer || !orb.gravityWell) continue;
        const seg = pointToSegmentDistSq(orb.x, orb.y, tipX, tipY, endPos.x, endPos.y);
        if (seg.distSq <= (orb.radius + width + 14) * (orb.radius + width + 14)) {
          orb.gravityWell.supercharged = true;
          implodeGravityWell(ctx, orb);
          ctx.projectiles.splice(i, 1);
        }
      }
    }

    for (const e of ctx.room.enemies) {
      if (e.hp <= 0) continue;
      const seg = pointToSegmentDistSq(e.x, e.y, tipX, tipY, endPos.x, endPos.y);
      if (hasSingularity && seg.distSq < 58 * 58 && !e.isBoss) {
        const pullAng = angleBetween(e.x, e.y, seg.closestX, seg.closestY);
        e.vx += Math.cos(pullAng) * 140 * synPow;
        e.vy += Math.sin(pullAng) * 140 * synPow;
      }
      if (seg.distSq <= (e.radius + width + 2) * (e.radius + width + 2)) {
        let beamDmg = dmg;
        if (hasAbsoluteZero) {
          if (e.chillTimer > 0) {
            beamDmg *= 1.45;
            ctx.particles.spawnText(e.x, e.y - 18, 'CRYO VOID!', '#9cebff', 0.75);
          }
          e.chillTimer = Math.max(e.chillTimer, 3.0);
        }
        if (tier >= 3 && !e.isBoss && e.hp / e.maxHp < 0.25) {
          beamDmg = e.hp + 99;
          ctx.particles.spawnText(e.x, e.y - 18, 'DISINTEGRATED', '#e3a6ff', 0.8);
        }
        damageEnemy(ctx, e, beamDmg, def.color, aimAngle, 35, 'void');
      }
    }
    return;
  }

  // 7. OSSUARY EYE — Calcifying Petrify Bolt
  if (eyeId === 'ossuary') {
    const count = split ? 2 : 1;
    const spd = def.projSpeed * ctx.player.stats.projSpeedMult;
    for (let i = 0; i < count; i++) {
      const off = count === 1 ? 0 : i === 0 ? -0.1 : 0.1;
      spawnPlayerProjectile(ctx, tipX, tipY, aimAngle + off, spd, dmg, def.color, def.coreColor, range / spd, 'ossuary', tier, 0, false, 45);
    }
    return;
  }

  // 8. SOVEREIGN GILT — Telekinetic Slam Wave (shoves enemies into walls & flings bombs!)
  if (eyeId === 'sovereign') {
    const spd = def.projSpeed * ctx.player.stats.projSpeedMult;
    const p = spawnPlayerProjectile(ctx, tipX, tipY, aimAngle, spd, dmg, def.color, def.coreColor, range / spd, 'sovereign', tier, 0, true, 240);
    p.radius = tier >= 2 ? 9 : 7;
    for (const bomb of ctx.bombs) {
      if (dist(tipX, tipY, bomb.x, bomb.y) < 110 && angleDiff(aimAngle, angleBetween(tipX, tipY, bomb.x, bomb.y)) < 0.55) {
        bomb.vx = Math.cos(aimAngle) * 240;
        bomb.vy = Math.sin(aimAngle) * 240;
        ctx.particles.spawnText(bomb.x, bomb.y - 12, 'FLUNG!', '#ffe58a', 0.6);
      }
    }
    return;
  }

  // 9. ENTHRALLMENT EYE — Hypnotic Magenta Ring that Charms monsters to fight allies!
  if (eyeId === 'enthrall') {
    const spd = def.projSpeed * ctx.player.stats.projSpeedMult;
    const pr = spawnPlayerProjectile(ctx, tipX, tipY, aimAngle, spd, dmg, def.color, def.coreColor, range / spd, 'enthrall', tier, 0, tier >= 2, 20);
    pr.radius = tier >= 2 ? 8 : 6.5;
    return;
  }

  // 10. LEECH CORNEA — Arterial Vampiric Drain Tether
  if (eyeId === 'leech') {
    const maxTargets = tier >= 3 ? 2 : 1;
    const reach = range * (tier >= 2 ? 1.25 : 1);
    const candidates = ctx.room.enemies
      .filter((e) => e.hp > 0 && dist(tipX, tipY, e.x, e.y) <= reach)
      .sort((a, b) => dist(tipX, tipY, a.x, a.y) - dist(tipX, tipY, b.x, b.y))
      .slice(0, maxTargets);

    if (candidates.length === 0) {
      const ex = clamp(tipX + Math.cos(aimAngle) * 60, ROOM_OFFSET_X + 8, ROOM_OFFSET_X + ROOM_INNER_W - 8);
      const ey = clamp(tipY + Math.sin(aimAngle) * 60, ROOM_OFFSET_Y + 8, ROOM_OFFSET_Y + ROOM_INNER_H - 8);
      ctx.beams.push({
        x1: tipX,
        y1: tipY,
        x2: ex,
        y2: ey,
        color: def.color,
        coreColor: def.coreColor,
        width: 2.5,
        life: 0.14,
        maxLife: 0.14,
        jagged: true,
      });
      return;
    }

    const boiling = hasSynergy(ctx.player, 'boiling_blood');
    const bloodbriar = hasSynergy(ctx.player, 'sanguine_thorns');
    for (const target of candidates) {
      ctx.beams.push({
        x1: tipX,
        y1: tipY,
        x2: target.x,
        y2: target.y,
        color: def.color,
        coreColor: def.coreColor,
        width: 3.5,
        life: 0.18,
        maxLife: 0.18,
        jagged: true,
      });
      damageEnemy(ctx, target, dmg, def.color, angleBetween(target.x, target.y, tipX, tipY), 12, 'leech');
      if (boiling) {
        target.igniteTimer = Math.max(target.igniteTimer, 2.5);
        target.igniteDps = Math.max(target.igniteDps, 6 * synPow);
      }
      if (bloodbriar) {
        target.bleedTimer = Math.max(target.bleedTimer, 3.0);
        target.bleedDps = Math.max(target.bleedDps, 6.5 * synPow * dmgMult);
      }
    }
    return;
  }

  // 11. HIVE LENS — Homing Mini-Gazer Eyeball Familiars!
  if (eyeId === 'hive') {
    const count = (tier >= 2 ? 2 : 1) + (split ? 1 : 0);
    const spd = def.projSpeed * ctx.player.stats.projSpeedMult;
    for (let i = 0; i < count; i++) {
      const off = count === 1 ? 0 : (i - (count - 1) / 2) * 0.45;
      const gz = spawnPlayerProjectile(ctx, tipX, tipY, aimAngle + off, spd, dmg, def.color, def.coreColor, range / spd, 'hive', tier, 1, false, 35);
      gz.homing = true;
      gz.isGazerSummon = true;
      gz.radius = 4.6;
    }
    return;
  }

  // 12. MIRROR FACET — Blistering Silver-Cyan Ricochet Prism Lasers (+30% dmg per wall bounce!)
  if (eyeId === 'mirror') {
    const count = split ? 2 : 1;
    const spd = def.projSpeed * ctx.player.stats.projSpeedMult;
    const bounces = tier >= 2 ? 6 : 4;
    for (let i = 0; i < count; i++) {
      const off = count === 1 ? 0 : i === 0 ? -0.1 : 0.1;
      const pr = spawnPlayerProjectile(ctx, tipX, tipY, aimAngle + off, spd, dmg, def.color, def.coreColor, range / spd, 'mirror', tier, bounces, false, 30);
      pr.bounceDmgScale = tier >= 2 ? 1.35 : 1.3;
    }
    return;
  }

  // 13. SOLAR CORONA — Piercing Returning Boomerang Solar Saw-Disc!
  if (eyeId === 'nova') {
    const count = (tier >= 3 ? 2 : 1) + (split ? 1 : 0);
    const spd = def.projSpeed * ctx.player.stats.projSpeedMult;
    const maxDist = clamp(range * 0.8, 110, 230);
    for (let i = 0; i < count; i++) {
      const off = count === 1 ? 0 : (i - (count - 1) / 2) * 0.3;
      const pr = spawnPlayerProjectile(
        ctx,
        tipX,
        tipY,
        aimAngle + off,
        spd,
        dmg,
        def.color,
        def.coreColor,
        2.6,
        'nova',
        tier,
        0,
        true,
        45,
      );
      pr.radius = tier >= 2 ? 7.5 : 6.0;
      pr.boomerang = {
        returning: false,
        stallTimer: tier >= 2 ? 0.34 : 0.16,
        outDist: 0,
        maxDist,
        speed: spd,
        spinAngle: i * 1.4,
      };
    }
    return;
  }

  // 14. UMBRAL WELL — Slow-Drifting Black-Hole Vortex Puller + Implosion!
  if (eyeId === 'gravity') {
    const spd = def.projSpeed * ctx.player.stats.projSpeedMult;
    const pr = spawnPlayerProjectile(
      ctx,
      tipX,
      tipY,
      aimAngle,
      spd,
      dmg,
      def.color,
      def.coreColor,
      2.35,
      'gravity',
      tier,
      0,
      true,
      0,
    );
    pr.radius = tier >= 2 ? 7.5 : 6.0;
    pr.ignoreObstacles = tier >= 3;
    pr.gravityWell = {
      pullRadius: tier >= 2 ? 98 : 78,
      pulseTimer: 0.22,
    };
    return;
  }

  // 15. BRAMBLE PUPIL — Close-Range 5-Barb Shotgun Volley + Lacerate Bleed!
  if (eyeId === 'thorn') {
    const count = (tier >= 2 ? 7 : 5) + (split ? 2 : 0);
    const spreadSpan = tier >= 2 ? 0.68 : 0.56;
    const baseSpd = def.projSpeed * ctx.player.stats.projSpeedMult;
    for (let i = 0; i < count; i++) {
      const frac = count === 1 ? 0 : i / (count - 1) - 0.5;
      const jitter = ctx.rng.range(-0.04, 0.04);
      const spd = baseSpd * ctx.rng.range(0.92, 1.08);
      const pr = spawnPlayerProjectile(
        ctx,
        tipX,
        tipY,
        aimAngle + frac * spreadSpan + jitter,
        spd,
        dmg,
        def.color,
        def.coreColor,
        range / spd,
        'thorn',
        tier,
        0,
        tier >= 2,
        28,
      );
      pr.radius = 3.2;
    }
    return;
  }

  // 16. BRIMSTONE IRIS — Heavy Volcanic Blast Mortar Artillery!
  if (eyeId === 'mortar') {
    const count = split ? 2 : 1;
    const spd = def.projSpeed * ctx.player.stats.projSpeedMult;
    for (let i = 0; i < count; i++) {
      const off = count === 1 ? 0 : i === 0 ? -0.12 : 0.12;
      const pr = spawnPlayerProjectile(
        ctx,
        tipX,
        tipY,
        aimAngle + off,
        spd,
        dmg,
        def.color,
        def.coreColor,
        range / spd,
        'mortar',
        tier,
        0,
        false,
        110,
      );
      pr.radius = 5.5;
      pr.explosive = {
        blastRadius: tier >= 2 ? 56 : 44,
        breaksRocks: tier >= 2,
        clusters: tier >= 3 ? 3 : 0,
      };
    }
    return;
  }

  // 17. CHRONOS DIAL — Time-Dilating Stasis Pulse that blossoms into a Chrono Field!
  if (eyeId === 'chronos') {
    const spd = def.projSpeed * ctx.player.stats.projSpeedMult;
    const pr = spawnPlayerProjectile(
      ctx,
      tipX,
      tipY,
      aimAngle,
      spd,
      dmg,
      def.color,
      def.coreColor,
      (range * 0.85) / spd,
      'chronos',
      tier,
      0,
      false,
      25,
    );
    pr.radius = 5.2;
    pr.dropsStasis = true;
    return;
  }

  // 18. SPECTRAL GLANCE — Wall-Phasing & Shield-Ignoring Ethereal Scythe!
  if (eyeId === 'wraith') {
    const count = split ? 2 : 1;
    const spd = def.projSpeed * ctx.player.stats.projSpeedMult;
    const mirageBounces = hasSynergy(ctx.player, 'phantom_mirrors') ? 2 : 0;
    for (let i = 0; i < count; i++) {
      const off = count === 1 ? 0 : i === 0 ? -0.1 : 0.1;
      const pr = spawnPlayerProjectile(
        ctx,
        tipX,
        tipY,
        aimAngle + off,
        spd,
        dmg,
        def.color,
        def.coreColor,
        (range * (mirageBounces > 0 ? 1.35 : 1)) / spd,
        'wraith',
        tier,
        mirageBounces,
        tier >= 2,
        35,
      );
      pr.radius = 5.5;
      pr.ignoreObstacles = true;
      pr.ignoreShield = true;
      if (tier >= 2) pr.homing = true;
      if (mirageBounces > 0) pr.bounceDmgScale = 1.3;

      // Tier III trailing phantom echo scythe!
      if (tier >= 3) {
        const echo = spawnPlayerProjectile(
          ctx,
          tipX - Math.cos(aimAngle + off) * 10,
          tipY - Math.sin(aimAngle + off) * 10,
          aimAngle + off,
          spd * 0.86,
          dmg * 0.55,
          '#a8fff0',
          '#ffffff',
          (range * 0.9) / spd,
          'wraith',
          tier,
          mirageBounces,
          true,
          20,
        );
        echo.radius = 4.4;
        echo.ignoreObstacles = true;
        echo.ignoreShield = true;
        echo.homing = true;
      }
    }
    return;
  }

  // 19. MALICE STIGMA — Swift Curse-Marking Dagger (+30%/+40% dmg taken + death burst)!
  if (eyeId === 'hex') {
    const count = split ? 2 : 1;
    const spd = def.projSpeed * ctx.player.stats.projSpeedMult;
    for (let i = 0; i < count; i++) {
      const off = count === 1 ? 0 : i === 0 ? -0.09 : 0.09;
      const pr = spawnPlayerProjectile(
        ctx,
        tipX,
        tipY,
        aimAngle + off,
        spd,
        dmg,
        def.color,
        def.coreColor,
        range / spd,
        'hex',
        tier,
        0,
        false,
        25,
      );
      pr.radius = 4.2;
    }
    return;
  }

  // 20. HALO SENTINEL — Orbiting Guardian Spheres that slice foes & block enemy bullets!
  if (eyeId === 'halo') {
    const maxOrbs = tier >= 3 ? 6 : 4;
    const existing = ctx.projectiles.filter((p) => p.fromPlayer && p.orbital);
    const sawring = hasSynergy(ctx.player, 'orbital_chainsaw');
    const orbCount = tier >= 3 ? 2 : 1;
    const orbDmg = dmg * (sawring ? 1.45 * (synPow > 1 ? 1.15 : 1) : 1);

    for (let k = 0; k < orbCount; k++) {
      if (existing.length + k >= maxOrbs) {
        // Refresh oldest orbital cleanly instead of exceeding cap
        const oldest = existing.sort((a, b) => a.life - b.life)[0];
        if (oldest && oldest.orbital) {
          oldest.life = 4.6;
          oldest.maxLife = 4.6;
          oldest.orbital.blocksLeft = Math.max(oldest.orbital.blocksLeft, tier >= 2 ? 2 : 1);
          oldest.damage = Math.max(oldest.damage, orbDmg);
        }
        continue;
      }
      const dir = k === 1 ? -1 : 1;
      const startAngle = aimAngle + (existing.length + k) * ((Math.PI * 2) / maxOrbs);
      const orbitR = tier >= 2 ? 40 : 32;
      const pr = spawnPlayerProjectile(
        ctx,
        ctx.player.x + Math.cos(startAngle) * orbitR,
        ctx.player.y - 4 + Math.sin(startAngle) * orbitR,
        startAngle,
        0,
        orbDmg,
        sawring ? '#ffd959' : def.color,
        def.coreColor,
        4.6,
        'halo',
        tier,
        0,
        true,
        55,
      );
      pr.radius = 5.4;
      pr.ignoreObstacles = true;
      pr.orbital = {
        angle: startAngle,
        radius: orbitR,
        angularSpeed: (sawring ? 4.8 : 3.2) * dir,
        blocksLeft: tier >= 2 ? 2 : 1,
        zapTimer: 0.45,
        hitResetTimer: 0.34,
      };
    }
  }
}

export function activateCentralEye(ctx: CombatContext): void {
  const p = ctx.player;
  if (p.centralCharge < p.centralMaxCharge || p.centralActiveTimer > 0) return;
  const lens = CENTRAL_LENSES[p.centralLens];
  p.centralCharge = 0;
  p.centralActiveTimer = lens.duration;
  p.centralMaxActiveTimer = lens.duration;
  p.centralAimAngle = p.aimAngle;

  ctx.sound.playCentralEye(p.centralLens);
  ctx.shake = Math.max(ctx.shake, p.centralLens === 'cataclysm' ? 9.5 : 4.8);
  ctx.particles.spawnShockwave(p.x, p.y - 6, p.centralLens === 'chronostasis' ? 230 : 48, lens.color, 0.34);
  ctx.particles.spawnText(p.x, p.y - 24, lens.name.toUpperCase(), lens.color, 1.0);

  const dmgMult = getEffectiveDamageMult(p);

  if (p.centralLens === 'gorgon') {
    const coneHalf = p.stats.thirdEyeCrown ? 0.65 : 0.48;
    const coneRange = 220 * p.stats.rangeMult;
    for (const e of ctx.room.enemies) {
      if (e.hp <= 0) continue;
      const d = dist(p.x, p.y, e.x, e.y);
      const a = angleBetween(p.x, p.y, e.x, e.y);
      if (d <= coneRange && angleDiff(p.centralAimAngle, a) <= coneHalf) {
        if (e.petrifiedTimer > 0) {
          damageEnemy(ctx, e, 58 * dmgMult, '#fff3d1', a, 120, 'ossuary');
          triggerPetrifyShatter(ctx, e);
        } else {
          e.petrifiedTimer = e.isBoss ? 1.6 : 4.5;
          e.calcify = 100;
          damageEnemy(ctx, e, 24 * dmgMult, '#9effcc', a, 60, 'ossuary');
        }
      }
    }
    // Blind Oracle synergy: Gorgon's Stare hatches 2 homing Brood Gazers from the petrifying flash!
    for (let k = -1; k <= 1; k += 2) {
      const gz = spawnPlayerProjectile(
        ctx,
        p.x + Math.cos(p.centralAimAngle + k * 0.45) * 14,
        p.y - 6 + Math.sin(p.centralAimAngle + k * 0.45) * 14,
        p.centralAimAngle + k * 0.35,
        165,
        14 * dmgMult,
        '#72f2b3',
        '#ffffff',
        2.3,
        'hive',
        2,
        1,
        false,
        35,
      );
      gz.homing = true;
      gz.isGazerSummon = true;
    }
  } else if (p.centralLens === 'cataclysm') {
    // CINDERMAW — PYROCLASM NOVA: 360-degree volcanic detonation shattering rocks, clearing bullets & dropping Napalm!
    const blastR = 128;
    ctx.particles.spawnShockwave(p.x, p.y, blastR, '#ff6624', 0.42);
    ctx.particles.spawnShockwave(p.x, p.y, blastR * 0.62, '#ffe066', 0.3);
    ctx.particles.spawnBurst(p.x, p.y, 42, '#ff6a1f', 60, 210, 0.24, 0.62, 3);
    ctx.particles.spawnBurst(p.x, p.y, 24, '#ffe880', 40, 150, 0.2, 0.48, 2);
    ctx.particles.addDecal(ctx.room.decals, p.x, p.y, 'scorch', '#26100a', 26);
    scorchMyceliumInRadius(ctx, p.x, p.y, blastR);

    // Vaporize all enemy bullets inside blast radius!
    for (let i = ctx.projectiles.length - 1; i >= 0; i--) {
      const pr = ctx.projectiles[i];
      if (!pr.fromPlayer && dist(p.x, p.y, pr.x, pr.y) <= blastR) {
        ctx.particles.spawnBurst(pr.x, pr.y, 5, '#ffaa44', 20, 75, 0.12, 0.26, 2);
        ctx.projectiles.splice(i, 1);
      }
    }

    // Shatter rocks, urns, barrels & reveal Secret Walls!
    for (let r = 0; r < ROOM_ROWS; r++) {
      for (let c = 0; c < ROOM_COLS; c++) {
        const tx = ROOM_OFFSET_X + c * TILE_SIZE + TILE_SIZE / 2;
        const ty = ROOM_OFFSET_Y + r * TILE_SIZE + TILE_SIZE / 2;
        if (dist(p.x, p.y, tx, ty) <= 118) {
          breakTile(ctx, c, r, true);
        }
      }
    }
    revealNearbySecretDoors(ctx, p.x, p.y, 118);

    // Massive volcanic damage + heavy Ignite on all nearby foes!
    for (const e of ctx.room.enemies) {
      if (e.hp <= 0 || e.submergeTimer > 0) continue;
      if (dist(p.x, p.y, e.x, e.y) <= blastR + e.radius) {
        const a = angleBetween(p.x, p.y, e.x, e.y);
        damageEnemy(ctx, e, 44 * dmgMult, '#ff8533', a, 175, 'cinder');
        e.igniteTimer = Math.max(e.igniteTimer, 4.2);
        e.igniteDps = Math.max(e.igniteDps, 10 * dmgMult);
        e.shieldActive = false;
      }
    }

    // Drop 3 friendly scorching Napalm patches around Cindermaw!
    for (let k = 0; k < 3; k++) {
      const a = p.centralAimAngle + (k * Math.PI * 2) / 3;
      const nx = clamp(p.x + Math.cos(a) * 44, ROOM_OFFSET_X + 20, ROOM_OFFSET_X + ROOM_INNER_W - 20);
      const ny = clamp(p.y + Math.sin(a) * 38, ROOM_OFFSET_Y + 20, ROOM_OFFSET_Y + ROOM_INNER_H - 20);
      ctx.pools.push({
        x: nx,
        y: ny,
        radius: 26,
        kind: 'napalm',
        life: 4.5,
        maxLife: 4.5,
        damagePerSec: 17 * dmgMult,
        fromPlayer: true,
        tickTimer: 0.1,
      });
    }
  } else if (p.centralLens === 'phase_rift') {
    // PALE SPECTER — SPECTRAL PHASE: Departure Hex-Nova + instant safe Blink toward cursor + 2.2s Ghostwalk!
    const oldX = p.x;
    const oldY = p.y;
    p.phaseHitIds.clear();

    // Detonating Phantom Decoy Nova at departure point!
    const novaR = 70;
    ctx.particles.spawnShockwave(oldX, oldY, novaR, '#d28aff', 0.32);
    ctx.particles.spawnBurst(oldX, oldY, 22, '#d28aff', 35, 130, 0.18, 0.45, 2);
    ctx.particles.spawnBurst(oldX, oldY, 12, '#78f5d6', 25, 95, 0.15, 0.36, 2);
    for (const e of ctx.room.enemies) {
      if (e.hp <= 0 || e.submergeTimer > 0) continue;
      if (dist(oldX, oldY, e.x, e.y) <= novaR + e.radius) {
        const a = angleBetween(oldX, oldY, e.x, e.y);
        e.hexTimer = Math.max(e.hexTimer, 5.0);
        e.hexTier = Math.max(e.hexTier, 2);
        damageEnemy(ctx, e, 38 * dmgMult, '#df9eff', a, 105, 'wraith');
      }
    }

    // Safe forward blink up to 88px (crosses pits/bullets cleanly, avoids landing inside solid walls/rocks!)
    const maxBlink = 88;
    let destX = oldX;
    let destY = oldY;
    for (let d = maxBlink; d >= 16; d -= 8) {
      const cx = clamp(oldX + Math.cos(p.centralAimAngle) * d, ROOM_OFFSET_X + 14, ROOM_OFFSET_X + ROOM_INNER_W - 14);
      const cy = clamp(oldY + Math.sin(p.centralAimAngle) * d, ROOM_OFFSET_Y + 14, ROOM_OFFSET_Y + ROOM_INNER_H - 14);
      const tile = getTileAtWorld(ctx.room, cx, cy);
      const solid =
        tile &&
        tile.kind !== 'floor' &&
        tile.kind !== 'pit' &&
        tile.kind !== 'spikes' &&
        tile.kind !== 'toggle_spikes' &&
        tile.kind !== 'ice_floor' &&
        tile.kind !== 'mycelium' &&
        tile.kind !== 'warp_sigil' &&
        tile.kind !== 'water_n' &&
        tile.kind !== 'water_s' &&
        tile.kind !== 'water_e' &&
        tile.kind !== 'water_w' &&
        tile.kind !== 'slime_vent' &&
        tile.kind !== 'conduit_plate' &&
        tile.kind !== 'lava_vent';
      if (!solid) {
        destX = cx;
        destY = cy;
        break;
      }
    }

    p.x = destX;
    p.y = destY;
    snapTentaclesToPlayer(ctx.tentacles, destX, destY);

    ctx.beams.push({
      x1: oldX,
      y1: oldY - 6,
      x2: destX,
      y2: destY - 6,
      color: '#c77dff',
      coreColor: '#ffffff',
      width: 6,
      life: 0.24,
      maxLife: 0.24,
      jagged: true,
    });
    ctx.particles.spawnShockwave(destX, destY, 32, '#78f5d6', 0.24);
  } else if (p.centralLens === 'chronostasis') {
    // CHRONARCH — CHRONO SINGULARITY: Room-wide 4.0s Time-Dilation + Time-Echo damage accumulation!
    p.chronoEchoDamage.clear();
    ctx.particles.spawnShockwave(p.x, p.y, 140, '#ffe382', 0.42);
    ctx.particles.spawnBurst(p.x, p.y, 26, '#5ee6d0', 40, 140, 0.22, 0.55, 2);
    ctx.particles.spawnBurst(p.x, p.y, 16, '#ffe382', 30, 110, 0.2, 0.48, 2);
    ctx.particles.spawnText(p.x, p.y - 34, 'TIME FROZEN!', '#5ee6d0', 1.0);
  }
}

export function updateCentralEyeActive(ctx: CombatContext, dt: number): void {
  const p = ctx.player;

  // Release Chronarch's accumulated +30% Time-Echo Burst right when Chrono Singularity finishes!
  if (p.centralActiveTimer <= 0) {
    if (p.phaseHitIds.size > 0) p.phaseHitIds.clear();
    if (p.chronoEchoDamage.size > 0) {
      const entries = Array.from(p.chronoEchoDamage.entries());
      p.chronoEchoDamage.clear();
      let triggeredAny = false;
      for (const [enemyId, accum] of entries) {
        const echoDmg = Math.max(4, Math.round(accum * 0.3));
        const target = ctx.room.enemies.find((e) => e.id === enemyId && e.hp > 0);
        if (!target) continue;
        triggeredAny = true;
        ctx.particles.spawnShockwave(target.x, target.y, 38, '#5ee6d0', 0.28);
        ctx.particles.spawnBurst(target.x, target.y, 12, '#ffe382', 28, 105, 0.16, 0.4, 2);
        ctx.particles.spawnText(target.x, target.y - 22, 'TIME ECHO!', '#5ee6d0', 0.85);
        damageEnemy(ctx, target, echoDmg, '#5ee6d0', 0, 50, 'chronos');
      }
      if (triggeredAny) {
        ctx.sound.playSynergyProc();
        ctx.shake = Math.max(ctx.shake, 4.0);
      }
    }
    return;
  }

  const coneHalf = p.stats.thirdEyeCrown ? 0.62 : 0.46;
  const coneRange = 175 * p.stats.rangeMult;

  if (p.centralLens === 'antimagic') {
    for (let i = ctx.projectiles.length - 1; i >= 0; i--) {
      const pr = ctx.projectiles[i];
      if (pr.fromPlayer) continue;
      const d = dist(p.x, p.y, pr.x, pr.y);
      const a = angleBetween(p.x, p.y, pr.x, pr.y);
      if (d <= coneRange && angleDiff(p.centralAimAngle, a) <= coneHalf) {
        ctx.particles.spawnBurst(pr.x, pr.y, 5, '#ffe891', 20, 65, 0.12, 0.25, 2);
        ctx.projectiles.splice(i, 1);
      }
    }
    for (const e of ctx.room.enemies) {
      if (e.hp <= 0) continue;
      const d = dist(p.x, p.y, e.x, e.y);
      const a = angleBetween(p.x, p.y, e.x, e.y);
      if (d <= coneRange && angleDiff(p.centralAimAngle, a) <= coneHalf) {
        e.nullifiedTimer = Math.max(e.nullifiedTimer, 0.6);
        if (e.shieldActive) {
          e.shieldActive = false;
          if (e.shellTimer > 0) {
            e.shellTimer = 0;
            e.shellHits = 0;
            e.vx *= 0.25;
            e.vy *= 0.25;
          }
          ctx.particles.spawnText(e.x, e.y - 16, e.kind === 'shellback' ? 'SHELL BROKEN!' : 'SHIELD BROKEN!', '#ffe58a', 0.8);
          ctx.particles.spawnShockwave(e.x, e.y, 24, '#ffe58a', 0.2);
        }
        if (e.heroState) {
          if (e.heroState.radiantShieldTimer > 0) {
            e.heroState.radiantShieldTimer = 0;
            ctx.particles.spawnText(e.x, e.y - 18, 'WARD STRIPPED!', '#ffe58a', 0.75);
            ctx.particles.spawnShockwave(e.x, e.y, 22, '#ffe58a', 0.2);
          }
          if (e.heroState.action === 'heal_channel' || e.heroState.action === 'meteor_cast') {
            e.heroState.action = 'idle';
            e.heroState.actionTimer = 0;
            e.heroState.healTargetId = undefined;
            e.attackCooldown = 2.0;
            ctx.sound.playHeroCue('silence');
            ctx.particles.spawnText(e.x, e.y - 20, 'SILENCED!', '#ffe873', 0.85);
            ctx.particles.spawnShockwave(e.x, e.y, 28, '#ffe873', 0.25);
          }
        }
        if ((e.telegraphTimer > 0 || e.beamActiveTimer > 0) && !e.isBoss) {
          e.telegraphTimer = 0;
          e.beamActiveTimer = 0;
          e.attackCooldown = 1.6;
        }
      }
    }
  } else if (p.centralLens === 'cataclysm') {
    // Sizzling volcanic afterglow melts incoming bullets close to Cindermaw!
    for (let i = ctx.projectiles.length - 1; i >= 0; i--) {
      const pr = ctx.projectiles[i];
      if (!pr.fromPlayer && dist(p.x, p.y, pr.x, pr.y) <= 46) {
        ctx.particles.spawnBurst(pr.x, pr.y, 4, '#ff9c38', 18, 60, 0.1, 0.22, 2);
        ctx.projectiles.splice(i, 1);
      }
    }
  } else if (p.centralLens === 'phase_rift') {
    // Pale Specter Ghostwalk: phasing through enemies slices them with spectral scythe damage + Hex!
    const dmgMult = getEffectiveDamageMult(p);
    if (Math.floor((p.centralActiveTimer + dt) / 0.08) !== Math.floor(p.centralActiveTimer / 0.08)) {
      ctx.particles.spawnBurst(p.x, p.y - 4, 2, '#d28aff', 8, 30, 0.14, 0.3, 2);
    }
    for (const e of ctx.room.enemies) {
      if (e.hp <= 0 || e.spawnTimer > 0 || e.submergeTimer > 0 || p.phaseHitIds.has(e.id)) continue;
      if (dist(p.x, p.y, e.x, e.y) <= p.radius + e.radius + 9) {
        p.phaseHitIds.add(e.id);
        e.hexTimer = Math.max(e.hexTimer, 4.5);
        damageEnemy(ctx, e, 30 * dmgMult, '#d28aff', angleBetween(p.x, p.y, e.x, e.y), 95, 'wraith');
        ctx.particles.spawnShockwave(e.x, e.y, 26, '#78f5d6', 0.22);
        ctx.particles.spawnText(e.x, e.y - 18, 'PHASE SLICE!', '#dfb0ff', 0.75);
      }
    }
  } else if (p.centralLens === 'prism') {
    const equippedCount = Math.max(1, p.slots.filter(Boolean).length);
    if (Math.floor((p.centralActiveTimer + dt) / 0.11) !== Math.floor(p.centralActiveTimer / 0.11)) {
      const end = raycastBeam(ctx, p.x, p.y - 11, p.centralAimAngle, 360, true, true);
      const hueColors = ['#ff5964', '#ffca3a', '#8ac926', '#1982c4', '#b565ff'];
      const col = hueColors[Math.floor(p.centralActiveTimer * 18) % hueColors.length];
      ctx.beams.push({
        x1: p.x,
        y1: p.y - 11,
        x2: end.x,
        y2: end.y,
        color: col,
        coreColor: '#ffffff',
        width: 10,
        life: 0.13,
        maxLife: 0.13,
      });
      // Refract prismatic splinter darts off the hyper-beam's impact endpoint!
      if (Math.floor(p.centralActiveTimer * 9) % 2 === 0) {
        for (const off of [-0.65, 0.65]) {
          const reflAng = p.centralAimAngle + Math.PI + off;
          const sp = spawnPlayerProjectile(
            ctx,
            end.x + Math.cos(reflAng) * 6,
            end.y + Math.sin(reflAng) * 6,
            reflAng,
            265,
            8 * getEffectiveDamageMult(p),
            col,
            '#ffffff',
            0.6,
            'mirror',
            1,
            1,
            false,
            25,
          );
          sp.radius = 3.0;
        }
      }
      ctx.shake = Math.max(ctx.shake, 2.0);
      for (const e of ctx.room.enemies) {
        if (e.hp <= 0) continue;
        const seg = pointToSegmentDistSq(e.x, e.y, p.x, p.y - 11, end.x, end.y);
        if (seg.distSq <= (e.radius + 11) * (e.radius + 11)) {
          damageEnemy(ctx, e, (12 + equippedCount * 4.5) * getEffectiveDamageMult(p), col, p.centralAimAngle, 55, 'void');
        }
      }
    }
  }
}

export function updatePlayerWeapons(ctx: CombatContext, isFiring: boolean, dt: number): void {
  const p = ctx.player;
  const fireMult = getEffectiveFireRateMult(p);
  const prismLock = p.centralActiveTimer > 0 && p.centralLens === 'prism';

  for (let i = 0; i < 8; i++) {
    const eq = p.slots[i];
    if (!eq) continue;
    const def = EYE_DEFINITIONS[eq.id];
    const tierCdScale = eq.tier === 1 ? 1 : eq.tier === 2 ? 0.88 : 0.78;
    eq.maxCooldown = Math.max(0.11, (def.baseCooldown * tierCdScale) / fireMult);
    eq.cooldown = Math.max(0, eq.cooldown - dt);

    if (isFiring && !prismLock && eq.cooldown <= 0) {
      const rig = ctx.tentacles[i];
      const tip = getTentacleTip(rig);
      fireEyeFromSlot(ctx, i, eq.id, eq.tier, tip.x, tip.y, rig.aimAngle);
      // Chronarch Clockwork Overclock: every 5th stalk shot triggers an instant free Echo volley!
      if (p.clockworkOverclock) {
        p.overclockCounter += 1;
        if (p.overclockCounter >= 5) {
          p.overclockCounter = 0;
          fireEyeFromSlot(ctx, i, eq.id, eq.tier, tip.x, tip.y, rig.aimAngle + 0.08);
          ctx.particles.spawnBurst(tip.x, tip.y, 6, '#5ee6d0', 22, 75, 0.12, 0.28, 2);
          ctx.particles.spawnText(p.x, p.y - 24, 'OVERCLOCK!', '#ffe382', 0.55);
        }
      }
      eq.cooldown = eq.maxCooldown;
      eq.recoil = 1;
      p.jawOpen = Math.max(p.jawOpen, 0.55);
    }
  }

  // Polyp 9th Phantom Eye Relic
  if (p.stats.polypStalk && p.polypEyeId) {
    p.polypCooldown -= dt;
    if (isFiring && !prismLock && p.polypCooldown <= 0) {
      const def = EYE_DEFINITIONS[p.polypEyeId];
      fireEyeFromSlot(ctx, 0, p.polypEyeId, 1, p.x, p.y - 16, p.aimAngle);
      p.polypCooldown = Math.max(0.25, def.baseCooldown / fireMult);
    }
  }

  // Vampiric Fangs Relic: lunge-bite adjacent enemies!
  if (p.stats.vampiricFangs && p.biteCooldown <= 0) {
    for (const e of ctx.room.enemies) {
      if (
        e.hp > 0 &&
        e.spawnTimer <= 0 &&
        e.submergeTimer <= 0 &&
        dist(p.x, p.y, e.x, e.y) <= p.radius + e.radius + 14
      ) {
        p.biteCooldown = 0.85;
        p.jawOpen = 1.0;
        const wasAlive = e.hp > 0;
        damageEnemy(ctx, e, 22 * getEffectiveDamageMult(p), '#ff3b4f', angleBetween(p.x, p.y, e.x, e.y), 110);
        ctx.particles.spawnText(e.x, e.y - 16, 'CHOMP!', '#ff596c', 0.7);
        if (wasAlive && e.hp <= 0 && p.redHp < p.maxRedHp && ctx.rng.chance(0.45)) {
          p.redHp = Math.min(p.maxRedHp, p.redHp + 1);
          ctx.particles.spawnText(p.x, p.y - 18, '+HP', '#ff596c', 0.8);
        }
        break;
      }
    }
  }
}
