import { CENTRAL_LENSES, EYE_DEFINITIONS, getEyeStatusProcChance } from '../../content/eyes';
import { angleBetween, angleDiff, clamp, dist, pointToSegmentDistSq, wrapAngle } from '../../engine/math';
import {
  getEffectiveDamageMult,
  getEffectiveFireRateMult,
  getSynergyPower,
  hasSynergy,
} from '../beholder';
import { getTentacleTip, SLOT_ANGLES } from '../tentacles';
import { makePickup } from '../dungeon';
import { progression } from '../progression';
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
import {
  applyCalcifyOrPetrify,
  breakTile,
  damageEnemy,
  detonatePyreMine,
  detonateSporeMine,
  implodeGravityWell,
  raycastBeam,
  scorchMyceliumInRadius,
  triggerPetrifyShatter,
} from './damage';
import { spawnFriendlyMinion } from './minions';
import {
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
  damageScale = 1,
): void {
  const p = ctx.player;
  const prevProjLen = ctx.projectiles.length;
  let chromaticElem: 'burn' | 'chill' | 'bleed' | 'hex' | null = null;
  if (p.stats.chromaticLens) {
    p.chromaticShotCounter = (p.chromaticShotCounter ?? 0) + 1;
    if (p.chromaticShotCounter >= 4) {
      p.chromaticShotCounter = 0;
      const elems: Array<'burn' | 'chill' | 'bleed' | 'hex'> = ['burn', 'chill', 'bleed', 'hex'];
      const idx = (p.chromaticElementIndex ?? 0) % elems.length;
      p.chromaticElementIndex = (idx + 1) % elems.length;
      chromaticElem = elems[idx];
      p.chromaticActiveBeamElem = chromaticElem;
    }
  }
  try {
    fireEyeFromSlotInner(ctx, _slotIndex, eyeId, tier, rawTipX, rawTipY, aimAngle, damageScale);
    if (chromaticElem) {
      for (let j = prevProjLen; j < ctx.projectiles.length; j++) {
        ctx.projectiles[j].chromaticEffect = chromaticElem;
      }
    }
    // v4.0 Phase 6 Secret Boss Relic: Mind-Flayer Tentacle Crown fires a homing Psionic Mind-Wave every 5th Eye shot!
    if (p.stats.illithidCrown) {
      p.illithidShotCounter = (p.illithidShotCounter ?? 0) + 1;
      if (p.illithidShotCounter >= 5) {
        p.illithidShotCounter = 0;
        const dmgMult = getEffectiveDamageMult(p);
        const wave = spawnPlayerProjectile(
          ctx,
          rawTipX,
          rawTipY,
          aimAngle,
          245,
          16 * dmgMult,
          '#e85ce0',
          '#5cf2de',
          1.35,
          'void',
          2,
          1,
          true,
          55,
        );
        wave.homing = true;
        wave.radius = 5.2;
        wave.ignoreObstacles = true;
        ctx.particles.spawnBurst(rawTipX, rawTipY, 5, '#e85ce0', 22, 72, 0.1, 0.24, 2);
      }
    }
  } finally {
    p.chromaticActiveBeamElem = null;
  }
}

function fireEyeFromSlotInner(
  ctx: CombatContext,
  _slotIndex: number,
  eyeId: EyeId,
  tier: 1 | 2 | 3,
  rawTipX: number,
  rawTipY: number,
  aimAngle: number,
  damageScale = 1,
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
  const tierDmgScale = tier === 1 ? 1 : tier === 2 ? 1.26 : 1.54;
  const dmg = def.baseDamage * dmgMult * tierDmgScale * damageScale;
  const range = def.range * ctx.player.stats.rangeMult;
  const synPow = getSynergyPower(ctx.player);
  const split = ctx.player.stats.splitShot;

  ctx.sound.playEyeFire(eyeId);
  ctx.particles.spawnDirected(tipX, tipY, aimAngle, 0.55, 3, def.color, 30, 80, 0.08, 0.2, 2, true);

  // 1. AMBER OPTIC — Crisp Bolt (+ Prismatic Volley bounces when adjacent to Mirror!)
  if (eyeId === 'amber') {
    const count = (tier >= 3 ? 2 : 1) + (split ? 1 : 0);
    const boltDmg = tier >= 3 ? dmg * 0.68 : dmg;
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
        boltDmg,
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

    // Synergy: Flash Mycosis (Cinder flames ignite drifting Mycelial Cap puffballs!)
    if (hasSynergy(ctx.player, 'flash_mycosis')) {
      for (const pr of ctx.projectiles) {
        if (pr.sporeMine) {
          const hit = pointToSegmentDistSq(pr.x, pr.y, tipX, tipY, endPos.x, endPos.y);
          if (hit.distSq <= (pr.radius + width + 10) * (pr.radius + width + 10)) {
            pr.life = 0;
            detonateSporeMine(ctx, pr, true);
          }
        }
      }
    }

    for (const e of ctx.room.enemies) {
      if (e.hp <= 0) continue;
      const seg = pointToSegmentDistSq(e.x, e.y, tipX, tipY, endPos.x, endPos.y);
      if (seg.distSq <= (e.radius + width + 2) * (e.radius + width + 2)) {
        damageEnemy(ctx, e, dmg, def.color, aimAngle, 22, 'cinder', tier, false, 0.35);
        if (ctx.rng.chance(getEyeStatusProcChance('cinder', tier))) {
          e.igniteTimer = Math.max(e.igniteTimer, 3.0);
          e.igniteDps = Math.max(e.igniteDps, 6 * tierDmgScale * dmgMult);
        }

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

  // 4. BILE GLAND — Parabolic Acid Lob over rocks (lands right on your crosshair up to max range!)
  if (eyeId === 'bile') {
    const cursorDist = dist(tipX, tipY, ctx.player.aimX, ctx.player.aimY);
    const lobDist = clamp(cursorDist > 24 ? cursorDist : range * 0.72, 48, range * 0.92);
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
    const discDmg = tier >= 3 ? dmg * 0.72 : dmg;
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
        discDmg,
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
  // v4.0 Cap: Max 1 active Gravity Well per Eye Slot — firing a fresh well implodes the previous one!
  if (eyeId === 'gravity') {
    for (let idx = ctx.projectiles.length - 1; idx >= 0; idx--) {
      const existing = ctx.projectiles[idx];
      if (existing.fromPlayer && existing.gravityWell && existing.gravityWell.sourceSlotIdx === _slotIndex) {
        ctx.projectiles.splice(idx, 1);
        implodeGravityWell(ctx, existing);
      }
    }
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
      sourceSlotIdx: _slotIndex,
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
      pr.procCoeff = 0.35;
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
    const maxOrbs = tier >= 3 ? 5 : 3;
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
        hitResetTimer: 0.48,
      };
    }
    return;
  }

  // 21. GILDED IRIS (midas) — Piercing Golden Coin-Ray branding foes Gilded!
  if (eyeId === 'midas') {
    const count = (tier >= 3 ? 2 : 1) + (split ? 1 : 0);
    const boltDmg = tier >= 3 ? dmg * 0.68 : dmg;
    const spd = def.projSpeed * ctx.player.stats.projSpeedMult;
    for (let i = 0; i < count; i++) {
      const off = count === 1 ? 0 : (i - (count - 1) / 2) * 0.14;
      const pr = spawnPlayerProjectile(
        ctx,
        tipX,
        tipY,
        aimAngle + off,
        spd,
        boltDmg,
        def.color,
        def.coreColor,
        range / spd,
        'midas',
        tier,
        0,
        true,
        45,
      );
      pr.isMidasCoin = true;
      pr.radius = tier >= 2 ? 5.0 : 4.2;
    }
    return;
  }

  // 22. MYCELIAL CAP (spore) — Drifting Bioluminescent Spore Puffball Mines!
  if (eyeId === 'spore') {
    const existingMines = ctx.projectiles.filter((p) => p.fromPlayer && p.sporeMine);
    if (existingMines.length >= 6) {
      const oldest = existingMines[0];
      oldest.life = 0;
      detonateSporeMine(ctx, oldest, false);
    }
    const count = (tier >= 3 ? 2 : 1) + (split ? 1 : 0);
    const mineDmg = tier >= 3 ? dmg * 0.68 : dmg;
    const spd = def.projSpeed * ctx.player.stats.projSpeedMult;
    for (let i = 0; i < count; i++) {
      const off = count === 1 ? 0 : (i - (count - 1) / 2) * 0.24;
      const pr = spawnPlayerProjectile(
        ctx,
        tipX,
        tipY,
        aimAngle + off,
        spd,
        mineDmg,
        def.color,
        def.coreColor,
        2.5,
        'spore',
        tier,
        1,
        false,
        35,
      );
      pr.radius = tier >= 2 ? 6.2 : 5.2;
      pr.sporeMine = {
        armed: false,
        armTimer: 0.22,
        blastRadius: tier >= 2 ? 52 : 42,
        tier,
      };
    }
    return;
  }

  // 23. BROOD LARVA (parasite) — Homing Ocular Grubs that Latch & Hatch on Death!
  if (eyeId === 'parasite') {
    const count = (tier >= 3 ? 2 : 1) + (split ? 1 : 0);
    const larvaDmg = tier >= 3 ? dmg * 0.68 : dmg;
    const spd = def.projSpeed * ctx.player.stats.projSpeedMult;
    for (let i = 0; i < count; i++) {
      const off = count === 1 ? 0 : (i - (count - 1) / 2) * 0.22;
      const pr = spawnPlayerProjectile(
        ctx,
        tipX,
        tipY,
        aimAngle + off,
        spd,
        larvaDmg,
        def.color,
        def.coreColor,
        1.75,
        'parasite',
        tier,
        1,
        false,
        25,
      );
      pr.homing = true;
      pr.isParasiteLarva = true;
      pr.radius = 4.2;
    }
    return;
  }

  // 24. REFRACTED LANCE (prism_lance) — Instant Shield-Piercing Rail-Lance Splitting Off Walls!
  if (eyeId === 'prism_lance') {
    const endPos = raycastBeam(ctx, tipX, tipY, aimAngle, range, tier >= 3, false);
    const width = (tier >= 2 ? 6 : 4.5) * (ctx.player.stats.glassLens ? 1.3 : 1);
    ctx.beams.push({
      x1: tipX,
      y1: tipY,
      x2: endPos.x,
      y2: endPos.y,
      color: def.color,
      coreColor: '#ffffff',
      width,
      life: 0.2,
      maxLife: 0.2,
    });
    ctx.particles.spawnShockwave(endPos.x, endPos.y, 20, '#ff94e8', 0.18);
    ctx.particles.spawnBurst(endPos.x, endPos.y, 8, '#6bf0ff', 28, 95, 0.14, 0.32, 2);

    for (const e of ctx.room.enemies) {
      if (e.hp <= 0 || e.submergeTimer > 0) continue;
      const seg = pointToSegmentDistSq(e.x, e.y, tipX, tipY, endPos.x, endPos.y);
      if (seg.distSq <= (e.radius + width + 2) * (e.radius + width + 2)) {
        damageEnemy(ctx, e, dmg, def.color, aimAngle, 45, 'prism_lance', tier);
      }
    }

    // Refracted sub-beams bouncing back from impact point!
    const backAng = aimAngle + Math.PI;
    const subAngles = tier >= 2 ? [-0.62, 0, 0.62] : [-0.58, 0.58];
    const subCols = ['#ff70e0', '#ffe066', '#6bf0ff'];
    for (let s = 0; s < subAngles.length; s++) {
      const sa = backAng + subAngles[s];
      const sx = clamp(endPos.x + Math.cos(sa) * 5, ROOM_OFFSET_X + 4, ROOM_OFFSET_X + ROOM_INNER_W - 4);
      const sy = clamp(endPos.y + Math.sin(sa) * 5, ROOM_OFFSET_Y + 4, ROOM_OFFSET_Y + ROOM_INNER_H - 4);
      const subEnd = raycastBeam(ctx, sx, sy, sa, 165, false, false);
      ctx.beams.push({
        x1: sx,
        y1: sy,
        x2: subEnd.x,
        y2: subEnd.y,
        color: subCols[s % subCols.length],
        coreColor: '#ffffff',
        width: 2.8,
        life: 0.16,
        maxLife: 0.16,
      });
      for (const e of ctx.room.enemies) {
        if (e.hp <= 0 || e.submergeTimer > 0) continue;
        const seg = pointToSegmentDistSq(e.x, e.y, sx, sy, subEnd.x, subEnd.y);
        if (seg.distSq <= (e.radius + 5) * (e.radius + 5)) {
          damageEnemy(ctx, e, dmg * 0.48, subCols[s % subCols.length], sa, 25, 'prism_lance', tier);
        }
      }
    }

    // Synergy: Prism Railgun (prism_lance + mirror) splits off the wall into 4 ricocheting prism darts!
    if (hasSynergy(ctx.player, 'prism_railgun')) {
      ctx.sound.playSynergyProc();
      for (let d = 0; d < 4; d++) {
        const da = backAng + (d - 1.5) * 0.42;
        const dart = spawnPlayerProjectile(
          ctx,
          endPos.x + Math.cos(da) * 6,
          endPos.y + Math.sin(da) * 6,
          da,
          290,
          dmg * 0.42 * synPow,
          '#8cf5ff',
          '#ffffff',
          0.95,
          'mirror',
          tier,
          3,
          false,
          25,
        );
        dart.bounceDmgScale = 1.35;
      }
    }
    return;
  }

  // 25. PARADOX ECHO (echo_orb) — Fires Immediate Orb + Leaves Hovering Temporal Afterimage Replay!
  if (eyeId === 'echo_orb') {
    const spd = def.projSpeed * ctx.player.stats.projSpeedMult;
    const astral = hasSynergy(ctx.player, 'astral_echoes');
    const infinite = hasSynergy(ctx.player, 'infinite_loop');
    const count = split ? 2 : 1;
    const travelLife = range / spd;

    for (let i = 0; i < count; i++) {
      const off = count === 1 ? 0 : (i - 0.5) * 0.14;
      const fireAng = aimAngle + off;
      const primary = spawnPlayerProjectile(
        ctx,
        tipX,
        tipY,
        fireAng,
        spd,
        dmg,
        def.color,
        def.coreColor,
        travelLife,
        'echo_orb',
        tier,
        0,
        tier >= 2,
        45,
      );
      primary.radius = 4.6;
      primary.ignoreObstacles = astral;
      primary.ignoreShield = astral;
      primary.dropsStasis = infinite;

      const echoCount = (tier >= 3 ? 2 : 1) + (infinite ? 1 : 0);
      const echoDmgScale = tier >= 3 ? 0.65 : tier >= 2 ? 0.85 : 0.72;
      for (let k = 0; k < echoCount; k++) {
        const wait = (tier >= 3 ? 0.4 : 0.52) * (k + 1);
        const ghost = spawnPlayerProjectile(
          ctx,
          tipX,
          tipY,
          fireAng,
          0,
          dmg * echoDmgScale,
          '#b3d4ff',
          '#ffffff',
          wait + travelLife,
          'echo_orb',
          tier,
          0,
          tier >= 2,
          35,
        );
        ghost.radius = 4.4;
        ghost.ignoreObstacles = astral;
        ghost.ignoreShield = astral;
        ghost.echoGhost = {
          waitTimer: wait,
          launchVx: Math.cos(fireAng) * spd,
          launchVy: Math.sin(fireAng) * spd,
          dropStasis: infinite,
        };
      }
    }
    return;
  }

  // 26. QUASAR WHIP (quasar) — Sweeping Midrange Piercing Crescent Plasma Cleave!
  if (eyeId === 'quasar') {
    const count = (tier >= 3 ? 2 : 1) + (split ? 1 : 0);
    const waveDmg = tier >= 3 ? dmg * 0.68 : dmg;
    const spd = def.projSpeed * ctx.player.stats.projSpeedMult;
    for (let i = 0; i < count; i++) {
      const off = count === 1 ? 0 : (i - (count - 1) / 2) * 0.24;
      const pr = spawnPlayerProjectile(
        ctx,
        tipX,
        tipY,
        aimAngle + off,
        spd,
        waveDmg,
        def.color,
        def.coreColor,
        (range * 0.92) / spd,
        'quasar',
        tier,
        0,
        true,
        65,
      );
      pr.isQuasarWave = true;
      pr.ignoreObstacles = true;
      pr.radius = tier >= 2 ? 12.5 : 10.0;
    }
    return;
  }

  // 27. PYRE MINE (cinder_mine) — Armed Proximity Fire-Mine Blasting Radial Shrapnel!
  if (eyeId === 'cinder_mine') {
    const existingMines = ctx.projectiles.filter((p) => p.fromPlayer && p.pyreMine);
    if (existingMines.length >= 6) {
      const oldest = existingMines[0];
      oldest.life = 0;
      detonatePyreMine(ctx, oldest);
    }
    const count = (tier >= 3 ? 2 : 1) + (split ? 1 : 0);
    const mineDmg = tier >= 3 ? dmg * 0.68 : dmg;
    const spd = def.projSpeed * ctx.player.stats.projSpeedMult;
    for (let i = 0; i < count; i++) {
      const off = count === 1 ? 0 : (i - (count - 1) / 2) * 0.28;
      const pr = spawnPlayerProjectile(
        ctx,
        tipX,
        tipY,
        aimAngle + off,
        spd,
        mineDmg,
        def.color,
        def.coreColor,
        2.8,
        'cinder_mine',
        tier,
        1,
        false,
        85,
      );
      pr.radius = 5.4;
      pr.pyreMine = {
        armed: false,
        armTimer: 0.22,
        blastRadius: tier >= 2 ? 56 : 46,
        shrapnelCount: tier >= 2 ? 6 : 4,
        tier,
      };
    }
    return;
  }

  // 28. TETHER HOOK (vortex_chain) — Spectral Harpoon Yanking Foes & Soul-Linking Pairs!
  if (eyeId === 'vortex_chain') {
    const count = split ? 2 : 1;
    const spd = def.projSpeed * ctx.player.stats.projSpeedMult;
    for (let i = 0; i < count; i++) {
      const off = count === 1 ? 0 : (i - 0.5) * 0.14;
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
        'vortex_chain',
        tier,
        0,
        tier >= 2,
        0,
      );
      pr.isTetherHook = true;
      pr.radius = 4.8;
    }
    return;
  }

  // 29. SERAPHIC FLARE (seraph) — Instant Vertical Celestial Light Pillar Ignoring Cover & Shields!
  if (eyeId === 'seraph') {
    let target: Enemy | null = null;
    let bestScore = Infinity;
    for (const e of ctx.room.enemies) {
      if (e.hp <= 0 || e.spawnTimer > 0 || e.submergeTimer > 0) continue;
      const d = dist(ctx.player.x, ctx.player.y, e.x, e.y);
      if (d > range) continue;
      const angDelta = angleDiff(aimAngle, angleBetween(ctx.player.x, ctx.player.y, e.x, e.y));
      const score = d + angDelta * 120;
      if (score < bestScore) {
        bestScore = score;
        target = e;
      }
    }
    const tx = target
      ? target.x
      : clamp(ctx.player.aimX, ROOM_OFFSET_X + 20, ROOM_OFFSET_X + ROOM_INNER_W - 20);
    const ty = target
      ? target.y
      : clamp(ctx.player.aimY, ROOM_OFFSET_Y + 20, ROOM_OFFSET_Y + ROOM_INNER_H - 20);
    const pillarR = tier >= 2 ? 46 : 36;
    const eclipse = hasSynergy(ctx.player, 'eclipse_judgment');

    ctx.beams.push({
      x1: tx,
      y1: ROOM_OFFSET_Y - 26,
      x2: tx,
      y2: ty,
      color: eclipse ? '#d996ff' : def.color,
      coreColor: '#ffffff',
      width: tier >= 2 ? 15 : 11,
      life: 0.24,
      maxLife: 0.24,
    });
    ctx.particles.spawnShockwave(tx, ty, pillarR, eclipse ? '#c77dff' : '#fff099', 0.3);
    ctx.particles.spawnBurst(tx, ty, 16, '#fff4b8', 25, 110, 0.16, 0.42, 2);

    const smiteDmg = dmg * (eclipse ? 1.45 * synPow : 1.0);
    for (const e of ctx.room.enemies) {
      if (e.hp <= 0 || e.submergeTimer > 0) continue;
      if (dist(tx, ty, e.x, e.y) <= pillarR + e.radius) {
        damageEnemy(ctx, e, smiteDmg, eclipse ? '#d996ff' : '#fff099', angleBetween(tx, ty, e.x, e.y), 35, 'seraph', tier);
        if (tier >= 2 && ctx.rng.chance(getEyeStatusProcChance('seraph', tier))) {
          e.armorMeltTimer = Math.max(e.armorMeltTimer, 3.0);
          e.blindTimer = Math.max(e.blindTimer, 2.5);
          e.shieldActive = false;
        }
        if (eclipse) {
          e.nullifiedTimer = Math.max(e.nullifiedTimer, 3.0);
        }
      }
    }

    if (hasSynergy(ctx.player, 'cathedral_prism')) {
      ctx.sound.playSynergyProc();
      for (let k = 0; k < 4; k++) {
        const la = (k * Math.PI) / 2;
        const lEnd = raycastBeam(ctx, tx, ty, la, 175, false, false);
        ctx.beams.push({
          x1: tx,
          y1: ty,
          x2: lEnd.x,
          y2: lEnd.y,
          color: k % 2 === 0 ? '#70f5ff' : '#fff0a8',
          coreColor: '#ffffff',
          width: 3.2,
          life: 0.18,
          maxLife: 0.18,
        });
        for (const foe of ctx.room.enemies) {
          if (foe.hp <= 0 || foe.submergeTimer > 0) continue;
          const seg = pointToSegmentDistSq(foe.x, foe.y, tx, ty, lEnd.x, lEnd.y);
          if (seg.distSq <= (foe.radius + 6) * (foe.radius + 6)) {
            damageEnemy(ctx, foe, dmg * 0.45 * synPow, '#8cf5ff', la, 25, 'prism_lance', tier);
          }
        }
      }
    }

    if (tier >= 3) {
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + 0.4;
        const sp = spawnPlayerProjectile(
          ctx,
          tx,
          ty,
          a,
          245,
          dmg * 0.42,
          '#fff099',
          '#ffffff',
          0.48,
          'seraph',
          1,
          0,
          true,
          25,
        );
        sp.ignoreObstacles = true;
        sp.radius = 3.4;
        if (target) sp.hitEnemyIds.add(target.id);
      }
    }
    return;
  }

  // 30. ABYSSAL FANG (abyss_maw) — Chomping Spectral Jaw Executing Low-HP Foes + Blood-Frenzy!
  if (eyeId === 'abyss_maw') {
    const count = split ? 2 : 1;
    const spd = def.projSpeed * ctx.player.stats.projSpeedMult;
    for (let i = 0; i < count; i++) {
      const off = count === 1 ? 0 : (i - 0.5) * 0.18;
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
        'abyss_maw',
        tier,
        0,
        true,
        55,
      );
      pr.isAbyssFang = true;
      pr.ignoreObstacles = tier >= 3;
      pr.radius = tier >= 2 ? 9.5 : 7.8;
    }
    return;
  }

  // =========================================================================
  // v6.0 PHASE 3: 10 WEIRD SECRET UNLOCKABLE EYE POWERS (#31–#40)
  // =========================================================================

  // 31. MIMIC PUPIL (mimic_pupil) — Copies the Eye directly OPPOSITE on the 8-Stalk Wheel!
  if (eyeId === 'mimic_pupil') {
    const oppIdx = (_slotIndex + 4) % ctx.player.slots.length;
    const oppSlot = ctx.player.slots[oppIdx];
    const glitchBounce = hasSynergy(ctx.player, 'glitch_ricochet');
    const hallMirrors = hasSynergy(ctx.player, 'hall_of_mirrors');
    const mimicMult = tier >= 2 ? 1.35 : 1.22;

    if (oppSlot && oppSlot.id !== 'mimic_pupil') {
      const beforeLen = ctx.projectiles.length;
      fireEyeFromSlotInner(
        ctx,
        _slotIndex,
        oppSlot.id,
        oppSlot.tier,
        tipX,
        tipY,
        aimAngle,
        damageScale * mimicMult,
      );
      for (let j = beforeLen; j < ctx.projectiles.length; j++) {
        const spawned = ctx.projectiles[j];
        if (glitchBounce) {
          spawned.bouncesLeft += 3;
          spawned.bounceDmgScale = Math.max(spawned.bounceDmgScale ?? 1.25, 1.25);
        }
      }
      if (hallMirrors) {
        const spd = 250 * ctx.player.stats.projSpeedMult;
        const ghost = spawnPlayerProjectile(
          ctx,
          tipX,
          tipY,
          aimAngle,
          0,
          dmg * 0.85 * synPow,
          '#c46eff',
          '#ffe89c',
          1.35,
          'echo_orb',
          tier,
          glitchBounce ? 2 : 0,
          false,
          35,
        );
        ghost.echoGhost = {
          waitTimer: 0.42,
          launchVx: Math.cos(aimAngle) * spd,
          launchVy: Math.sin(aimAngle) * spd,
        };
      }
      ctx.particles.spawnBurst(tipX, tipY, 5, '#c46eff', 18, 65, 0.1, 0.24, 2);
      if (tier < 3) return;
    }

    // Empty opposite socket (or Tier 3 bonus): snapping gilded Mimic Tooth-Bolt!
    const count = split ? 2 : 1;
    const spd = def.projSpeed * ctx.player.stats.projSpeedMult;
    for (let i = 0; i < count; i++) {
      const off = count === 1 ? 0 : (i - 0.5) * 0.16;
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
        'mimic_pupil',
        tier,
        glitchBounce ? 3 : 1,
        false,
        45,
      );
      pr.isMidasCoin = true;
      pr.radius = 5.0;
      if (glitchBounce) pr.bounceDmgScale = 1.25;
    }
    return;
  }

  // 32. BLINKFOLD IRIS (blink_iris) — Spatial Warp Tear teleporting foes into walls & swapping bombs/barrels!
  if (eyeId === 'blink_iris') {
    const count = split ? 2 : 1;
    const spd = def.projSpeed * ctx.player.stats.projSpeedMult;
    for (let i = 0; i < count; i++) {
      const off = count === 1 ? 0 : (i - 0.5) * 0.16;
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
        'blink_iris',
        tier,
        0,
        tier >= 3,
        35,
      );
      pr.isBlinkTear = true;
      pr.radius = 5.4;
    }
    return;
  }

  // 33. ASTRAL DIE (dice_eye) — Rolls a visible pixel d6 every shot (1=Tooth Dud .. 6=NAT 20 Execute Beam)!
  if (eyeId === 'dice_eye') {
    const weighted = tier >= 3 || hasSynergy(ctx.player, 'loaded_mimicry');
    let roll = (ctx.rng.int(1, 6)) as 1 | 2 | 3 | 4 | 5 | 6;
    if (weighted && roll <= 2 && ctx.rng.chance(0.65)) {
      roll = ctx.rng.int(4, 6) as 4 | 5 | 6;
    } else if (tier >= 2 && roll === 1 && ctx.rng.chance(0.45)) {
      roll = ctx.rng.int(3, 6) as 3 | 4 | 5 | 6;
    }

    const spd = def.projSpeed * ctx.player.stats.projSpeedMult;
    const jackpot = hasSynergy(ctx.player, 'loaded_jackpot');
    const craps = hasSynergy(ctx.player, 'explosive_craps');

    if (roll === 6) {
      // NAT 20!! Piercing Golden Execute Beam!
      const endPos = raycastBeam(ctx, tipX, tipY, aimAngle, range * 1.35, true, false);
      const beamW = tier >= 3 ? 11 : 8;
      ctx.beams.push({
        x1: tipX,
        y1: tipY,
        x2: endPos.x,
        y2: endPos.y,
        color: '#ffe066',
        coreColor: '#ffffff',
        width: beamW,
        life: 0.24,
        maxLife: 0.24,
      });
      ctx.particles.spawnShockwave(endPos.x, endPos.y, 32, '#ffe066', 0.25);
      ctx.particles.spawnText(tipX, tipY - 14, 'NAT 20!', '#ffe880', 0.85);
      ctx.sound.playSynergyProc();
      const critDmg = dmg * (tier >= 2 ? 2.1 : 1.85);
      for (const e of ctx.room.enemies) {
        if (e.hp <= 0 || e.submergeTimer > 0) continue;
        const seg = pointToSegmentDistSq(e.x, e.y, tipX, tipY, endPos.x, endPos.y);
        if (seg.distSq <= (e.radius + beamW + 3) * (e.radius + beamW + 3)) {
          if (jackpot) {
            e.gildedTimer = Math.max(e.gildedTimer ?? 0, 5.0);
            ctx.room.pickups.push(
              makePickup('tooth', e.x, e.y, ctx.rng.range(-40, 40), ctx.rng.range(-40, 40), undefined, undefined, ctx.rng),
            );
          }
          const finalDmg = !e.isBoss && e.hp <= e.maxHp * 0.24 ? e.hp + 20 : critDmg;
          damageEnemy(ctx, e, finalDmg, '#ffe066', aimAngle, 85, 'dice_eye', tier);
        }
      }
      if (craps) {
        ctx.particles.spawnShockwave(endPos.x, endPos.y, 46, '#ff8c42', 0.26);
        for (const foe of ctx.room.enemies) {
          if (foe.hp > 0 && dist(endPos.x, endPos.y, foe.x, foe.y) <= 48 + foe.radius) {
            damageEnemy(ctx, foe, dmg * 0.9 * synPow, '#ff8c42', angleBetween(endPos.x, endPos.y, foe.x, foe.y), 75, 'mortar', tier);
          }
        }
      }
      return;
    }

    const rollCols: Record<number, [string, string]> = {
      1: ['#d4c7a8', '#fff8e0'],
      2: ['#ff5c2e', '#ffe073'],
      3: ['#5ce1ff', '#ffffff'],
      4: ['#78b8ff', '#ffffff'],
      5: ['#ff70e0', '#fff099'],
    };
    const [col, core] = rollCols[roll] ?? [def.color, def.coreColor];
    const fanCount = roll === 5 ? 3 + (split ? 1 : 0) : split ? 2 : 1;
    for (let i = 0; i < fanCount; i++) {
      const off = fanCount === 1 ? 0 : (i - (fanCount - 1) / 2) * 0.2;
      const pr = spawnPlayerProjectile(
        ctx,
        tipX,
        tipY,
        aimAngle + off,
        roll === 1 ? spd * 0.85 : spd,
        roll === 1 ? dmg * 0.55 : roll === 5 ? dmg * 0.72 : dmg * 1.15,
        col,
        core,
        (range * (roll === 1 ? 1.55 : 1.05)) / spd,
        'dice_eye',
        tier,
        roll === 1 ? 5 : 1,
        false,
        roll === 1 ? 30 : 55,
      );
      pr.diceRoll = roll;
      pr.radius = 5.4;
      if (craps && roll >= 4) {
        pr.explosive = { blastRadius: 42, breaksRocks: true };
      }
    }
    return;
  }

  // 34. TONGUE OF THE DEEP (symbiote_lash) — Elastic Grapple Yanking Pickups & Bowling Enemies!
  if (eyeId === 'symbiote_lash') {
    const count = split ? 2 : 1;
    const spd = def.projSpeed * ctx.player.stats.projSpeedMult;
    for (let i = 0; i < count; i++) {
      const off = count === 1 ? 0 : (i - 0.5) * 0.14;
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
        'symbiote_lash',
        tier,
        0,
        tier >= 2,
        140,
      );
      pr.isSymbioteLash = true;
      pr.radius = 5.5;
    }
    return;
  }

  // 35. DOPPELGÄNGER GAZE (mirror_twin) — Twin Prism Needles + Dash-Spawned Phantom Eye-Stalk Turrets!
  if (eyeId === 'mirror_twin') {
    const ambush = hasSynergy(ctx.player, 'spectral_ambush');
    const count = 2 + (split ? 1 : 0);
    const spd = def.projSpeed * ctx.player.stats.projSpeedMult;
    const needleDmg = dmg * (ambush ? 0.72 * 1.35 * synPow : 0.72);
    for (let i = 0; i < count; i++) {
      const off = (i - (count - 1) / 2) * 0.11;
      const pr = spawnPlayerProjectile(
        ctx,
        tipX,
        tipY,
        aimAngle + off,
        spd,
        needleDmg,
        ambush ? '#85ffe6' : def.color,
        def.coreColor,
        range / spd,
        'mirror_twin',
        tier,
        0,
        tier >= 2,
        28,
      );
      pr.radius = 3.5;
      pr.ignoreObstacles = ambush;
      pr.ignoreShield = ambush;
      if (tier >= 3) pr.homing = true;
    }
    return;
  }

  // 36. SANGUINE TITHE (blood_tax) — Spinning Blood Rings Scaling with Missing Red Hearts & Pacts!
  if (eyeId === 'blood_tax') {
    const p = ctx.player;
    const missingHearts = Math.max(0, Math.floor((p.maxRedHp - p.redHp) / 2));
    const pactScale = 1 + missingHearts * 0.18 + (p.runPactDeals ?? 0) * 0.16;
    const count = split ? 2 : 1;
    const spd = def.projSpeed * p.stats.projSpeedMult;
    for (let i = 0; i < count; i++) {
      const off = count === 1 ? 0 : (i - 0.5) * 0.18;
      const pr = spawnPlayerProjectile(
        ctx,
        tipX,
        tipY,
        aimAngle + off,
        spd,
        dmg * pactScale,
        def.color,
        def.coreColor,
        range / spd,
        'blood_tax',
        tier,
        0,
        true,
        50,
      );
      pr.isBloodRing = true;
      pr.ignoreObstacles = tier >= 3;
      pr.radius = tier >= 2 ? 10 : 8;
    }
    return;
  }

  // 37. SIERPINSKI LENS (fractal_prism) — Slow Geometric Triangle Recursively Splitting 1 -> 3 -> 9!
  if (eyeId === 'fractal_prism') {
    const ric = hasSynergy(ctx.player, 'sacred_ricochet');
    const count = split ? 2 : 1;
    const spd = def.projSpeed * ctx.player.stats.projSpeedMult;
    for (let i = 0; i < count; i++) {
      const off = count === 1 ? 0 : (i - 0.5) * 0.24;
      const pr = spawnPlayerProjectile(
        ctx,
        tipX,
        tipY,
        aimAngle + off,
        spd,
        dmg,
        def.color,
        def.coreColor,
        0.72,
        'fractal_prism',
        tier,
        ric ? 3 : 1,
        false,
        35,
      );
      pr.fractalDepth = tier >= 2 ? 2 : 1;
      pr.radius = 6.5;
    }
    return;
  }

  // 38. INVERTED CORTEX (psionic_inversion) — Flips Hostile Bullets Back at Foes + Mind Mutiny!
  if (eyeId === 'psionic_inversion') {
    const count = split ? 2 : 1;
    const spd = def.projSpeed * ctx.player.stats.projSpeedMult;
    for (let i = 0; i < count; i++) {
      const off = count === 1 ? 0 : (i - 0.5) * 0.2;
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
        'psionic_inversion',
        tier,
        0,
        true,
        40,
      );
      pr.isPsionicBaffle = true;
      pr.ignoreObstacles = tier >= 3;
      pr.radius = tier >= 2 ? 14 : 11;
    }
    return;
  }

  // 39. PENDULUM RETICLE (clockwork_pendulum) — Persistent Sweeping Brass Arc Blade + Apex Chime!
  if (eyeId === 'clockwork_pendulum') {
    const activePendulums = ctx.projectiles.filter((pr) => pr.fromPlayer && pr.pendulum);
    const maxPendulums = split ? 2 : 1;
    const maxArm = (tier >= 2 ? 128 : 114) * Math.min(1.25, ctx.player.stats.rangeMult);
    const aimDist = dist(ctx.player.x, ctx.player.y, ctx.player.aimX, ctx.player.aimY);
    const targetRadius = aimDist > 12 ? clamp(aimDist, 66, maxArm) : Math.min(96, maxArm);
    if (activePendulums.length >= maxPendulums) {
      // Refresh existing pendulum's lifetime & re-center its sweep arc onto current aim!
      const existing = activePendulums[0];
      existing.life = 4.2;
      existing.maxLife = 4.2;
      if (existing.pendulum) {
        existing.pendulum.originAngle = aimAngle;
        existing.pendulum.radius = targetRadius;
      }
      return;
    }
    const radius = targetRadius;
    const swingSpeed = tier >= 3 ? 5.4 : 4.5;
    const pr = spawnPlayerProjectile(
      ctx,
      ctx.player.x + Math.cos(aimAngle) * radius,
      ctx.player.y - 4 + Math.sin(aimAngle) * radius,
      aimAngle,
      0,
      dmg,
      def.color,
      def.coreColor,
      4.2,
      'clockwork_pendulum',
      tier,
      0,
      true,
      65,
    );
    pr.ignoreObstacles = true;
    pr.radius = tier >= 2 ? 13 : 11;
    pr.pendulum = {
      originAngle: aimAngle,
      phase: -0.35,
      swingSpeed,
      radius,
      arcSpan: tier >= 2 ? 0.92 : 0.78,
      lastSign: 1,
      hitResetTimer: 0.28,
    };
    return;
  }

  // 40. KRAKEN INKWELL (abyssal_ink) — Lobs Conductive Blinding Abyssal Ink Globes!
  if (eyeId === 'abyssal_ink') {
    const count = (tier >= 3 ? 2 : 1) + (split ? 1 : 0);
    const distToAim = clamp(dist(tipX, tipY, ctx.player.aimX, ctx.player.aimY), 55, range);
    for (let i = 0; i < count; i++) {
      const spreadA = count === 1 ? 0 : (i - (count - 1) / 2) * 0.28;
      const tx = clamp(
        tipX + Math.cos(aimAngle + spreadA) * distToAim,
        ROOM_OFFSET_X + 20,
        ROOM_OFFSET_X + ROOM_INNER_W - 20,
      );
      const ty = clamp(
        tipY + Math.sin(aimAngle + spreadA) * distToAim,
        ROOM_OFFSET_Y + 20,
        ROOM_OFFSET_Y + ROOM_INNER_H - 20,
      );
      const lob = spawnPlayerLobProjectile(ctx, tipX, tipY, tx, ty, dmg, def.color, def.coreColor, tier);
      lob.eyeId = 'abyssal_ink';
      lob.isInkLob = true;
      if (lob.lobArc) lob.lobArc.poolKind = 'ink';
    }
    return;
  }
}

function triggerBloodEclipseRing(ctx: CombatContext, isInitial: boolean): void {
  const p = ctx.player;
  const dmgMult = getEffectiveDamageMult(p);
  const ringR = isInitial ? 155 : 145;
  const ringDmg = (isInitial ? 28 : 15) * dmgMult;
  ctx.particles.spawnShockwave(p.x, p.y - 4, ringR, isInitial ? '#e63946' : '#ff6b78', 0.36);
  ctx.particles.spawnBurst(p.x, p.y - 4, isInitial ? 24 : 14, '#ff4d63', 45, 165, 0.18, 0.45, 2);

  if (!p.bloodEclipseHitIds) p.bloodEclipseHitIds = new Set<number>();
  let struckBoss = false;
  for (const e of ctx.room.enemies) {
    if (e.hp <= 0 || e.submergeTimer > 0) continue;
    if (dist(p.x, p.y, e.x, e.y) <= ringR + e.radius) {
      p.bloodEclipseHitIds.add(e.id);
      if (e.isBoss) struckBoss = true;
      const a = angleBetween(p.x, p.y, e.x, e.y);
      e.bleedTimer = Math.max(e.bleedTimer, 3.6);
      e.bleedDps = Math.max(e.bleedDps, 7.5 * dmgMult);
      damageEnemy(ctx, e, ringDmg, '#ff4d63', a, 65, 'leech');
      ctx.beams.push({
        x1: e.x,
        y1: e.y,
        x2: p.x,
        y2: p.y - 6,
        color: '#e63946',
        coreColor: '#ff9ea6',
        width: 2.5,
        life: 0.22,
        maxLife: 0.22,
      });
    }
  }

  if (!p.bloodEclipseHealed && (p.bloodEclipseHitIds.size >= 4 || struckBoss)) {
    p.bloodEclipseHealed = true;
    if (p.redHp < p.maxRedHp) {
      p.redHp = Math.min(p.maxRedHp, p.redHp + 1);
      ctx.particles.spawnText(p.x, p.y - 26, 'ECLIPSE +1/2 HP!', '#ff6b78', 0.95);
    } else {
      p.astralHp = Math.min(12, p.astralHp + 1);
      ctx.particles.spawnText(p.x, p.y - 26, 'ECLIPSE SHIELD!', '#7ae8ff', 0.95);
    }
    ctx.sound.playPickup(false);
  }
}

export function activateCentralEye(ctx: CombatContext): void {
  const p = ctx.player;
  if (p.centralCharge < p.centralMaxCharge || p.centralActiveTimer > 0) return;
  const lens = CENTRAL_LENSES[p.centralLens];
  const overcharged = Boolean(p.centralOvercharge);
  p.centralOvercharge = false;

  const isSustainedLens =
    p.centralLens === 'antimagic' ||
    p.centralLens === 'prism' ||
    p.centralLens === 'chronostasis' ||
    p.centralLens === 'mirror_clone';
  const duration = overcharged && isSustainedLens ? lens.duration * 1.6 : lens.duration;
  const casts = overcharged ? 2 : 1;

  p.centralCharge = 0;
  p.centralActiveTimer = duration;
  p.centralMaxActiveTimer = duration;
  p.centralAimAngle = p.aimAngle;
  progression.recordEvent({ type: 'central_eye_cast' });

  ctx.sound.playCentralEye(p.centralLens);
  ctx.shake = Math.max(ctx.shake, p.centralLens === 'cataclysm' || p.centralLens === 'tectonic_gaze' ? 9.5 : 5.0);
  ctx.particles.spawnShockwave(p.x, p.y - 6, p.centralLens === 'chronostasis' ? 230 : 48, lens.color, 0.34);
  ctx.particles.spawnText(
    p.x,
    p.y - 24,
    overcharged ? `2X ${lens.name.toUpperCase()}!` : lens.name.toUpperCase(),
    overcharged ? '#fff08a' : lens.color,
    1.05,
  );
  if (overcharged) {
    ctx.particles.spawnShockwave(p.x, p.y - 6, 84, '#ffe880', 0.42);
    ctx.sound.playSynergyProc();
  }

  const dmgMult = getEffectiveDamageMult(p);

  if (p.centralLens === 'gorgon') {
    for (let castIdx = 0; castIdx < casts; castIdx++) {
      const coneHalf = p.stats.thirdEyeCrown ? 0.65 : 0.48;
      const coneRange = 220 * p.stats.rangeMult;
      for (const e of ctx.room.enemies) {
        if (e.hp <= 0) continue;
        const d = dist(p.x, p.y, e.x, e.y);
        const a = angleBetween(p.x, p.y, e.x, e.y);
        if (d <= coneRange && angleDiff(p.centralAimAngle, a) <= coneHalf) {
          if (e.petrifiedTimer > 0 || (e.brittleTimer ?? 0) > 0) {
            damageEnemy(ctx, e, 58 * dmgMult, '#fff3d1', a, 120, 'ossuary');
            triggerPetrifyShatter(ctx, e);
          } else {
            applyCalcifyOrPetrify(ctx, e, 100, true);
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
          p.centralAimAngle + k * 0.35 + castIdx * 0.14,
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
    }
  } else if (p.centralLens === 'cataclysm') {
    for (let castIdx = 0; castIdx < casts; castIdx++) {
      // CINDERMAW — PYROCLASM NOVA: 360-degree volcanic detonation shattering rocks, clearing bullets & dropping Napalm!
      const blastR = castIdx === 0 ? 128 : 148;
      ctx.particles.spawnShockwave(p.x, p.y, blastR, '#ff6624', 0.42);
      ctx.particles.spawnShockwave(p.x, p.y, blastR * 0.62, '#ffe066', 0.3);
      ctx.particles.spawnBurst(p.x, p.y, 38, '#ff6a1f', 60, 210, 0.24, 0.62, 3);
      ctx.particles.spawnBurst(p.x, p.y, 20, '#ffe880', 40, 150, 0.2, 0.48, 2);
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
        const a = p.centralAimAngle + castIdx * 0.52 + (k * Math.PI * 2) / 3;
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
    }
  } else if (p.centralLens === 'necrotic_legion') {
    // PALE SPECTER — GRAVECALLER'S GAZE: Tears open a necromantic circle raising friendly Undead Thralls!
    const ringR = overcharged ? 90 : 68;
    ctx.particles.spawnShockwave(p.x, p.y, ringR, '#b87aff', 0.36);
    ctx.particles.spawnShockwave(p.x, p.y, ringR * 0.6, '#78f5d6', 0.28);
    ctx.particles.spawnBurst(p.x, p.y - 4, 22, '#c77dff', 32, 120, 0.18, 0.45, 2);
    ctx.particles.spawnBurst(p.x, p.y - 4, 14, '#e8dec8', 22, 85, 0.16, 0.38, 2);

    // Hex & knock back point-blank threats when tearing open the summoning circle!
    for (const e of ctx.room.enemies) {
      if (e.hp <= 0 || e.submergeTimer > 0) continue;
      if (dist(p.x, p.y, e.x, e.y) <= ringR + e.radius) {
        const a = angleBetween(p.x, p.y, e.x, e.y);
        e.hexTimer = Math.max(e.hexTimer, 4.5);
        damageEnemy(ctx, e, 16 * dmgMult, '#d28aff', a, 95, 'ossuary');
      }
    }

    const baseAng = p.centralAimAngle;
    const raiseRevenant = overcharged || p.stats.thirdEyeCrown;
    for (let castIdx = 0; castIdx < casts; castIdx++) {
      const spreadOff = castIdx * 0.35;
      // 2x Risen Skeleton Warriors flanking forward to draw aggro & block incoming bullets!
      for (const side of [-0.62, 0.62]) {
        const a = baseAng + side + spreadOff;
        spawnFriendlyMinion(ctx, 'skeleton_warrior', p.x + Math.cos(a) * 28, p.y + Math.sin(a) * 24, 12.0);
      }
      // 1x Spectral Bone Archer shadowing Pale Specter and loosing bone arrows!
      const archA = baseAng + Math.PI + (castIdx === 0 ? 0.45 : -0.45);
      spawnFriendlyMinion(ctx, 'bone_archer', p.x + Math.cos(archA) * 26, p.y + Math.sin(archA) * 22, 12.0);
    }

    // Overcharge OR Third-Eye Crown bonus: raises an Armored Revenant Knight champion!
    if (raiseRevenant) {
      spawnFriendlyMinion(ctx, 'revenant_knight', p.x + Math.cos(baseAng) * 30, p.y + Math.sin(baseAng) * 26, 13.0);
      ctx.particles.spawnText(p.x, p.y - 36, 'REVENANT KNIGHT RISEN!', '#78f5d6', 1.0);
    }
  } else if (p.centralLens === 'chronostasis') {
    // CHRONARCH — CHRONO SINGULARITY: Room-wide 4.0s Time-Dilation + Time-Echo damage accumulation!
    p.chronoEchoDamage.clear();
    ctx.particles.spawnShockwave(p.x, p.y, 140, '#ffe382', 0.42);
    ctx.particles.spawnBurst(p.x, p.y, 26, '#5ee6d0', 40, 140, 0.22, 0.55, 2);
    ctx.particles.spawnBurst(p.x, p.y, 16, '#ffe382', 30, 110, 0.2, 0.48, 2);
    ctx.particles.spawnText(p.x, p.y - 34, 'TIME FROZEN!', '#5ee6d0', 1.0);
  } else if (p.centralLens === 'avarice_maw') {
    // DEVOURING VAULT (Mimic-Maw Signature): Vacuum room pickups, transmute enemy bullets -> Gold Teeth + Coin-Shrapnel Nova!
    let converted = 0;
    const maxTeethDrops = overcharged ? 10 : 6;
    for (let i = ctx.projectiles.length - 1; i >= 0; i--) {
      const pr = ctx.projectiles[i];
      if (pr.fromPlayer) continue;
      ctx.particles.spawnBurst(pr.x, pr.y, 6, '#ffd54f', 24, 90, 0.14, 0.34, 2);
      if (converted < maxTeethDrops) {
        const pullAng = angleBetween(pr.x, pr.y, p.x, p.y);
        ctx.room.pickups.push(
          makePickup('tooth', pr.x, pr.y, Math.cos(pullAng) * 85, Math.sin(pullAng) * 85, undefined, undefined, ctx.rng),
        );
      }
      converted++;
      ctx.projectiles.splice(i, 1);
    }
    if (converted > 0) {
      ctx.particles.spawnText(p.x, p.y - 34, `TRANSMUTED ${converted} TO GOLD!`, '#ffd54f', 0.95);
    }
    // Launch 12-bolt (24 if Overcharged) 360-degree Gilded Coin-Shrapnel Nova!
    const bolts = 12 * casts;
    for (let k = 0; k < bolts; k++) {
      const a = (k / bolts) * Math.PI * 2 + p.centralAimAngle;
      const coin = spawnPlayerProjectile(
        ctx,
        p.x + Math.cos(a) * 12,
        p.y - 4 + Math.sin(a) * 12,
        a,
        245,
        18 * dmgMult,
        '#ffd54f',
        '#ffffff',
        0.95,
        'midas',
        2,
        1,
        false,
        65,
      );
      coin.isMidasCoin = true;
      coin.radius = 4.6;
    }
    ctx.particles.spawnShockwave(p.x, p.y - 4, 108, '#ffd54f', 0.38);
    ctx.particles.spawnBurst(p.x, p.y - 4, 28, '#ffd54f', 45, 165, 0.18, 0.45, 2);
  } else if (p.centralLens === 'bloom_rift') {
    // FUNGAL OVERGROWTH (Mycelia Signature): Friendly living Mycelium carpet + 6 Spore Puffballs!
    for (let castIdx = 0; castIdx < casts; castIdx++) {
      const ringCount = 5;
      for (let k = 0; k < ringCount; k++) {
        const a = p.centralAimAngle + castIdx * 0.6 + (k * Math.PI * 2) / ringCount;
        const rDist = k === 0 ? 0 : 48 + castIdx * 18;
        const mx = clamp(p.x + Math.cos(a) * rDist, ROOM_OFFSET_X + 26, ROOM_OFFSET_X + ROOM_INNER_W - 26);
        const my = clamp(p.y + Math.sin(a) * rDist, ROOM_OFFSET_Y + 26, ROOM_OFFSET_Y + ROOM_INNER_H - 26);
        ctx.pools.push({
          x: mx,
          y: my,
          radius: 42,
          kind: 'mycelium_bloom',
          life: 8.5,
          maxLife: 8.5,
          damagePerSec: 12 * dmgMult,
          fromPlayer: true,
          tickTimer: 0.05,
        });
      }
      // Launch 6 drifting Spore Puffball Mines outward in a bloom ring!
      for (let s = 0; s < 6; s++) {
        const a = p.centralAimAngle + castIdx * 0.52 + (s * Math.PI * 2) / 6;
        const sp = spawnPlayerProjectile(
          ctx,
          p.x + Math.cos(a) * 14,
          p.y - 4 + Math.sin(a) * 14,
          a,
          125,
          18 * dmgMult,
          '#b8ff57',
          '#f580d8',
          3.4,
          'spore',
          2,
          0,
          false,
          30,
        );
        sp.radius = 6.2;
        sp.sporeMine = {
          armed: false,
          armTimer: 0.25,
          blastRadius: 42,
          tier: 2,
        };
      }
    }
    ctx.particles.spawnShockwave(p.x, p.y - 4, 118, '#a3ff57', 0.4);
    ctx.particles.spawnBurst(p.x, p.y - 4, 24, '#f576d1', 35, 130, 0.2, 0.48, 2);
  } else if (p.centralLens === 'paradox_collapse') {
    // OPHANIM OVERDRIVE (The Unblinking Signature): 360-degree synchronized volley of ALL equipped stalks + 2 Floating Eye-Turret Echoes for 4s!
    const equipped = p.slots
      .map((s, idx) => (s ? { eq: s, idx } : null))
      .filter((x): x is { eq: NonNullable<(typeof p.slots)[0]>; idx: number } => x !== null);
    for (let castIdx = 0; castIdx < casts; castIdx++) {
      // Fire every equipped stalk aimed at the nearest live enemy (or radiating around 360 degrees!)
      const liveEnemies = ctx.room.enemies.filter((e) => e.hp > 0 && e.spawnTimer <= 0);
      for (let i = 0; i < equipped.length; i++) {
        const { eq, idx } = equipped[i];
        const ringA = (idx / 8) * Math.PI * 2 - Math.PI / 2 + castIdx * 0.2;
        const muzzleX = p.x + Math.cos(ringA) * 18;
        const muzzleY = p.y - 6 + Math.sin(ringA) * 18;
        const target = liveEnemies.length > 0 ? liveEnemies[i % liveEnemies.length] : null;
        const fireA = target ? angleBetween(muzzleX, muzzleY, target.x, target.y) : ringA;
        fireEyeFromSlot(ctx, idx, eq.id, eq.tier, muzzleX, muzzleY, fireA, 1.0);
      }
      // Bonus celestial golden Ophanim radiance ring so even early 1-2 stalk builds unleash a full 360 burst!
      const ringBolts = 8;
      for (let k = 0; k < ringBolts; k++) {
        const a = (k / ringBolts) * Math.PI * 2 + p.centralAimAngle + castIdx * 0.39;
        spawnPlayerProjectile(
          ctx,
          p.x + Math.cos(a) * 14,
          p.y - 6 + Math.sin(a) * 14,
          a,
          250,
          14 * dmgMult,
          '#ffd54f',
          '#ffffff',
          0.95,
          'seraph',
          2,
          0,
          true,
          45,
        );
      }
    }
    // Spawn 2 (or 4 if Overcharged!) Floating Eye-Turret Echoes for 4.0s!
    const turretCount = 2 * casts;
    p.ophanimTurrets = [];
    for (let t = 0; t < turretCount; t++) {
      const offA = p.centralAimAngle + Math.PI / 2 + (t * Math.PI * 2) / turretCount;
      const tx = clamp(p.x + Math.cos(offA) * 34, ROOM_OFFSET_X + 18, ROOM_OFFSET_X + ROOM_INNER_W - 18);
      const ty = clamp(p.y + Math.sin(offA) * 28, ROOM_OFFSET_Y + 18, ROOM_OFFSET_Y + ROOM_INNER_H - 18);
      const pickEye: EyeId = equipped.length > 0 ? equipped[t % equipped.length].eq.id : 'amber';
      p.ophanimTurrets.push({
        x: tx,
        y: ty,
        eyeId: pickEye,
        fireTimer: 0.25 + t * 0.12,
        life: 4.0,
        maxLife: 4.0,
      });
      ctx.particles.spawnShockwave(tx, ty, 24, '#ffd54f', 0.25);
    }
    ctx.particles.spawnShockwave(p.x, p.y - 6, 92, '#ffd54f', 0.38);
  } else if (p.centralLens === 'mirror_clone') {
    // ASTRAL DOPPELGANGER: Translucent mirror-clone for 6s mirroring movement & firing front 3 eye stalks at 60% dmg!
    const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
    const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
    const mx = clamp(cx * 2 - p.x, ROOM_OFFSET_X + 20, ROOM_OFFSET_X + ROOM_INNER_W - 20);
    const my = clamp(cy * 2 - p.y, ROOM_OFFSET_Y + 20, ROOM_OFFSET_Y + ROOM_INNER_H - 20);
    // If player is dead-center, offset clone cleanly beside the player so it is immediately distinct!
    const finalX = dist(mx, my, p.x, p.y) < 28 ? clamp(p.x - Math.cos(p.centralAimAngle) * 44, ROOM_OFFSET_X + 20, ROOM_OFFSET_X + ROOM_INNER_W - 20) : mx;
    const finalY = dist(mx, my, p.x, p.y) < 28 ? clamp(p.y + 32, ROOM_OFFSET_Y + 20, ROOM_OFFSET_Y + ROOM_INNER_H - 20) : my;
    p.mirrorClone = {
      x: finalX,
      y: finalY,
      aimAngle: p.centralAimAngle,
      fireTimer: 0.15,
      life: duration,
      maxLife: duration,
      overcharged,
    };
    ctx.particles.spawnShockwave(finalX, finalY - 6, 42, '#8cf0ff', 0.3);
    ctx.particles.spawnBurst(finalX, finalY - 6, 16, '#c77dff', 25, 95, 0.18, 0.42, 2);
  } else if (p.centralLens === 'blood_eclipse') {
    // SANGUINE ECLIPSE: 3 widening crimson life-drain rings + +45% Damage buff for 5s + heal on 4+ foes or Boss!
    p.bloodEclipseHitIds = new Set<number>();
    p.bloodEclipseHealed = false;
    p.bloodEclipseBuffTimer = overcharged ? 7.5 : 5.0;
    p.bloodEclipseWavesLeft = overcharged ? 4 : 2;
    p.bloodEclipseWaveTimer = 0.42;
    triggerBloodEclipseRing(ctx, true);
    ctx.particles.spawnText(p.x, p.y - 36, '+45% BLOOD POWER!', '#ff6b78', 0.9);
  } else if (p.centralLens === 'tectonic_gaze') {
    // TECTONIC RUPTURE: Jagged molten seismic fissure crushing rocks/shields, stunning foes & erupting 5 volcanic geysers!
    for (let castIdx = 0; castIdx < casts; castIdx++) {
      const ang = p.centralAimAngle + (castIdx === 0 ? 0 : 0.28);
      const fisLen = 250 * p.stats.rangeMult;
      const x1 = p.x + Math.cos(ang) * 14;
      const y1 = p.y + Math.sin(ang) * 14;
      const x2 = clamp(p.x + Math.cos(ang) * fisLen, ROOM_OFFSET_X + 12, ROOM_OFFSET_X + ROOM_INNER_W - 12);
      const y2 = clamp(p.y + Math.sin(ang) * fisLen, ROOM_OFFSET_Y + 12, ROOM_OFFSET_Y + ROOM_INNER_H - 12);
      p.tectonicFissure = { x1, y1, x2, y2, timer: 2.0, maxTimer: 2.0 };

      // Crush every breakable rock, cracked rock, urn, barrel & reveal Secret Walls along the seismic fissure!
      for (let r = 0; r < ROOM_ROWS; r++) {
        for (let c = 0; c < ROOM_COLS; c++) {
          const tx = ROOM_OFFSET_X + c * TILE_SIZE + TILE_SIZE / 2;
          const ty = ROOM_OFFSET_Y + r * TILE_SIZE + TILE_SIZE / 2;
          const seg = pointToSegmentDistSq(tx, ty, x1, y1, x2, y2);
          if (seg.distSq <= 26 * 26) {
            breakTile(ctx, c, r, true);
          }
        }
      }
      revealNearbySecretDoors(ctx, x2, y2, 48);

      // Crush enemy shields, stun foes/bosses briefly, and deal heavy seismic rupture damage!
      for (const e of ctx.room.enemies) {
        if (e.hp <= 0 || e.submergeTimer > 0) continue;
        const seg = pointToSegmentDistSq(e.x, e.y, x1, y1, x2, y2);
        if (seg.distSq <= (e.radius + 26) * (e.radius + 26)) {
          e.shieldActive = false;
          e.armorMeltTimer = Math.max(e.armorMeltTimer, 4.5);
          const appliedCc = applyCalcifyOrPetrify(ctx, e, 100, true);
          damageEnemy(ctx, e, 42 * dmgMult, '#ff7b29', ang, 115, 'mortar');
          if (appliedCc && !e.isBoss && !e.isHero) {
            ctx.particles.spawnText(e.x, e.y - 20, 'STUNNED!', '#ffe066', 0.75);
          }
        }
      }

      // Erupt 5 volcanic geysers spaced cleanly along the fissure!
      const geyserCount = 5;
      for (let g = 0; g < geyserCount; g++) {
        const t = (g + 0.5) / geyserCount;
        const gx = clamp(x1 + (x2 - x1) * t, ROOM_OFFSET_X + 18, ROOM_OFFSET_X + ROOM_INNER_W - 18);
        const gy = clamp(y1 + (y2 - y1) * t, ROOM_OFFSET_Y + 18, ROOM_OFFSET_Y + ROOM_INNER_H - 18);
        ctx.particles.spawnShockwave(gx, gy, 34, '#ff6a1f', 0.3);
        ctx.particles.spawnBurst(gx, gy, 10, '#ffe066', 30, 110, 0.16, 0.38, 2);
        ctx.particles.addDecal(ctx.room.decals, gx, gy, 'crater', '#26100a', 14);
        ctx.pools.push({
          x: gx,
          y: gy,
          radius: 22,
          kind: 'napalm',
          life: 3.4,
          maxLife: 3.4,
          damagePerSec: 15 * dmgMult,
          fromPlayer: true,
          tickTimer: 0.08,
        });
        for (const e of ctx.room.enemies) {
          if (e.hp <= 0 || e.submergeTimer > 0) continue;
          if (dist(gx, gy, e.x, e.y) <= 34 + e.radius) {
            e.igniteTimer = Math.max(e.igniteTimer, 3.2);
            e.igniteDps = Math.max(e.igniteDps, 8 * dmgMult);
            damageEnemy(ctx, e, 16 * dmgMult, '#ff9c38', angleBetween(gx, gy, e.x, e.y), 60, 'cinder');
          }
        }
      }
    }
  }
}

export function updateCentralEyeActive(ctx: CombatContext, dt: number): void {
  const p = ctx.player;

  // Update floating Ophanim Eye-Turret Echoes (auto-aim & fire independently for their full 4s duration!)
  if (p.ophanimTurrets && p.ophanimTurrets.length > 0) {
    for (let i = p.ophanimTurrets.length - 1; i >= 0; i--) {
      const tur = p.ophanimTurrets[i];
      tur.life -= dt;
      if (tur.life <= 0) {
        ctx.particles.spawnBurst(tur.x, tur.y, 8, '#ffd54f', 20, 70, 0.14, 0.3, 2);
        p.ophanimTurrets.splice(i, 1);
        continue;
      }
      tur.fireTimer -= dt;
      if (tur.fireTimer <= 0) {
        tur.fireTimer = 0.52;
        let nearest: Enemy | null = null;
        let bestD = 280;
        for (const e of ctx.room.enemies) {
          if (e.hp <= 0 || e.spawnTimer > 0 || e.submergeTimer > 0) continue;
          const d = dist(tur.x, tur.y, e.x, e.y);
          if (d < bestD) {
            bestD = d;
            nearest = e;
          }
        }
        if (nearest) {
          const ang = angleBetween(tur.x, tur.y, nearest.x, nearest.y);
          fireEyeFromSlot(ctx, 0, tur.eyeId, 2, tur.x, tur.y, ang, 0.7);
        }
      }
    }
  }

  // Update Sanguine Eclipse staggered secondary life-drain rings!
  if ((p.bloodEclipseWavesLeft ?? 0) > 0) {
    p.bloodEclipseWaveTimer = (p.bloodEclipseWaveTimer ?? 0) - dt;
    if (p.bloodEclipseWaveTimer <= 0) {
      p.bloodEclipseWavesLeft = (p.bloodEclipseWavesLeft ?? 1) - 1;
      p.bloodEclipseWaveTimer = 0.45;
      triggerBloodEclipseRing(ctx, false);
    }
  }

  // Update Astral Doppelganger Mirror Clone position & lifetime!
  if (p.mirrorClone) {
    p.mirrorClone.life -= dt;
    if (p.mirrorClone.life <= 0) {
      ctx.particles.spawnShockwave(p.mirrorClone.x, p.mirrorClone.y - 6, 30, '#8cf0ff', 0.25);
      p.mirrorClone = null;
    } else {
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      let tx = clamp(cx * 2 - p.x, ROOM_OFFSET_X + 20, ROOM_OFFSET_X + ROOM_INNER_W - 20);
      let ty = clamp(cy * 2 - p.y, ROOM_OFFSET_Y + 20, ROOM_OFFSET_Y + ROOM_INNER_H - 20);
      if (dist(tx, ty, p.x, p.y) < 28) {
        tx = clamp(p.x - Math.cos(p.aimAngle) * 42, ROOM_OFFSET_X + 20, ROOM_OFFSET_X + ROOM_INNER_W - 20);
        ty = clamp(p.y + 30, ROOM_OFFSET_Y + 20, ROOM_OFFSET_Y + ROOM_INNER_H - 20);
      }
      p.mirrorClone.x += (tx - p.mirrorClone.x) * Math.min(1, dt * 10);
      p.mirrorClone.y += (ty - p.mirrorClone.y) * Math.min(1, dt * 10);
      // Aim toward nearest enemy if present, else player's cursor!
      let nearest: Enemy | null = null;
      let bestD = 280;
      for (const e of ctx.room.enemies) {
        if (e.hp <= 0 || e.spawnTimer > 0 || e.submergeTimer > 0) continue;
        const d = dist(p.mirrorClone.x, p.mirrorClone.y, e.x, e.y);
        if (d < bestD) {
          bestD = d;
          nearest = e;
        }
      }
      p.mirrorClone.aimAngle = nearest
        ? angleBetween(p.mirrorClone.x, p.mirrorClone.y, nearest.x, nearest.y)
        : angleBetween(p.mirrorClone.x, p.mirrorClone.y, p.aimX, p.aimY);
    }
  }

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
          if (
            e.heroState.action === 'heal_channel' ||
            e.heroState.action === 'revive_channel' ||
            e.heroState.action === 'haste_tether' ||
            e.heroState.action === 'bulwark_taunt' ||
            e.heroState.action === 'meteor_cast'
          ) {
            const wasRevive = e.heroState.action === 'revive_channel';
            e.heroState.action = 'idle';
            e.heroState.actionTimer = 0;
            e.heroState.healTargetId = undefined;
            e.heroState.reviveTargetId = undefined;
            e.heroState.hasteTargetId = undefined;
            e.heroState.bulwarkTimer = 0;
            e.attackCooldown = 2.2;
            ctx.sound.playHeroCue('silence');
            ctx.particles.spawnText(e.x, e.y - 20, wasRevive ? 'REVIVE SILENCED!' : 'SILENCED!', '#ffe873', 0.9);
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
  } else if (p.centralLens === 'avarice_maw') {
    // Devouring Vault: aggressively vacuum all unpriced room pickups & transmute touching bullets!
    for (const pk of ctx.room.pickups) {
      if (pk.price) continue;
      if (pk.kind === 'scroll' && p.heldScroll !== null) continue;
      const d = dist(pk.x, pk.y, p.x, p.y);
      if (d > 6) {
        const a = angleBetween(pk.x, pk.y, p.x, p.y);
        pk.x += Math.cos(a) * 260 * dt;
        pk.y += Math.sin(a) * 260 * dt;
      }
    }
    for (let i = ctx.projectiles.length - 1; i >= 0; i--) {
      const pr = ctx.projectiles[i];
      if (!pr.fromPlayer && dist(p.x, p.y, pr.x, pr.y) <= 38) {
        ctx.particles.spawnBurst(pr.x, pr.y, 4, '#ffd54f', 18, 65, 0.12, 0.25, 2);
        ctx.projectiles.splice(i, 1);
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

  // Scroll of the Veil Ambush: very first volley fired from Shadow Veil triggers a 0.16s 2.5x crit ambush window!
  if (isFiring && !prismLock && p.shadowAmbushReady && (p.shadowVeilTimer ?? 0) > 0) {
    const anyReady = p.slots.some((eq) => eq !== null && eq.cooldown <= dt);
    if (anyReady) {
      p.shadowAmbushReady = false;
      p.shadowAmbushWindow = 0.16;
      p.shadowVeilTimer = Math.min(p.shadowVeilTimer ?? 0, 0.45);
      ctx.sound.playSynergyProc();
      ctx.particles.spawnShockwave(p.x, p.y - 6, 46, '#e0b8ff', 0.26);
      ctx.particles.spawnText(p.x, p.y - 24, 'AMBUSH 2.5X!', '#f0c7ff', 0.9);
    }
  }

  // Optic Capacitor Relic: releasing fire after 1.2s pause supercharges your next volley (+85% dmg & larger shots)!
  if (isFiring && !prismLock && p.stats.opticCapacitor && p.capacitorCharged) {
    const anyReady = p.slots.some((eq) => eq !== null && eq.cooldown <= dt);
    if (anyReady) {
      p.capacitorCharged = false;
      p.capacitorIdleTimer = 0;
      p.capacitorDischargeWindow = 0.16;
      ctx.sound.playSynergyProc();
      ctx.particles.spawnShockwave(p.x, p.y - 6, 40, '#5ce1ff', 0.24);
      ctx.particles.spawnText(p.x, p.y - 24, 'CAPACITOR +85%!', '#8cf2ff', 0.85);
    }
  }

  for (let i = 0; i < 8; i++) {
    const eq = p.slots[i];
    if (!eq) continue;
    const def = EYE_DEFINITIONS[eq.id];
    const tierCdScale = eq.tier === 1 ? 1 : eq.tier === 2 ? 0.9 : 0.82;
    eq.maxCooldown = Math.max(0.11, (def.baseCooldown * tierCdScale) / fireMult);
    eq.cooldown = Math.max(0, eq.cooldown - dt);

    if (isFiring && !prismLock && eq.cooldown <= 0) {
      const rig = ctx.tentacles[i];
      const tip = getTentacleTip(rig);
      // The Unblinking Revolving Aperture: stalk aligned with aim aperture fires at +65% amplified power!
      let apertureScale = 1.0;
      if (p.revolvingAperture) {
        const slotAngle = wrapAngle(SLOT_ANGLES[i] + (p.ophanimSpinAngle ?? 0));
        if (angleDiff(slotAngle, p.aimAngle) <= 0.62) {
          apertureScale = 1.65;
          ctx.particles.spawnBurst(tip.x, tip.y, 5, '#ffe382', 20, 75, 0.1, 0.24, 2);
        }
      }
      fireEyeFromSlot(ctx, i, eq.id, eq.tier, tip.x, tip.y, rig.aimAngle, apertureScale);
      // Chronarch Clockwork Overclock: every 6th stalk shot triggers an instant free Echo volley (72% dmg)!
      if (p.clockworkOverclock) {
        p.overclockCounter += 1;
        if (p.overclockCounter >= 6) {
          p.overclockCounter = 0;
          fireEyeFromSlot(ctx, i, eq.id, eq.tier, tip.x, tip.y, rig.aimAngle + 0.08, 0.72);
          ctx.particles.spawnBurst(tip.x, tip.y, 6, '#5ee6d0', 22, 75, 0.12, 0.28, 2);
          ctx.particles.spawnText(p.x, p.y - 24, 'OVERCLOCK!', '#ffe382', 0.55);
        }
      }
      eq.cooldown = eq.maxCooldown;
      eq.recoil = 1;
      p.jawOpen = Math.max(p.jawOpen, 0.55);
    }
  }

  // Mycelia Rooted Stance: emits periodic defensive friendly spore puffballs & blinding ring every 2.2s!
  if (p.fungalColony && p.rootedStance) {
    p.rootedSporeCooldown = Math.max(0, (p.rootedSporeCooldown ?? 0) - dt);
    const hasLiveFoe = ctx.room.enemies.some((e) => e.hp > 0 && e.spawnTimer <= 0 && e.submergeTimer <= 0);
    if (hasLiveFoe && p.rootedSporeCooldown <= 0) {
      p.rootedSporeCooldown = 2.2;
      const dmgMult = getEffectiveDamageMult(p);
      ctx.particles.spawnShockwave(p.x, p.y - 4, 46, '#b8ff57', 0.26);
      ctx.particles.spawnBurst(p.x, p.y - 4, 10, '#f580d8', 22, 75, 0.16, 0.38, 2);
      ctx.pools.push({
        x: p.x,
        y: p.y,
        radius: 34,
        kind: 'spore',
        life: 3.0,
        maxLife: 3.0,
        damagePerSec: 8 * dmgMult,
        fromPlayer: true,
        tickTimer: 0.15,
      });
      for (const e of ctx.room.enemies) {
        if (e.hp <= 0 || e.spawnTimer > 0 || e.submergeTimer > 0) continue;
        if (dist(p.x, p.y, e.x, e.y) <= 50 + e.radius) {
          e.blindTimer = Math.max(e.blindTimer, 1.8);
          damageEnemy(ctx, e, 10 * dmgMult, '#b8ff57', angleBetween(p.x, p.y, e.x, e.y), 65, 'spore', 1);
        }
      }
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

  // Scroll of Aberration (scroll_chaos): 2 temporary Tier-II phantom Eye Stalks orbiting the Beholder for the floor!
  if (p.chaosPhantomEyes && p.chaosPhantomEyes.length > 0) {
    for (let i = 0; i < p.chaosPhantomEyes.length; i++) {
      const pe = p.chaosPhantomEyes[i];
      pe.cooldown = Math.max(0, pe.cooldown - dt);
      if (isFiring && !prismLock && pe.cooldown <= 0) {
        const def = EYE_DEFINITIONS[pe.eyeId];
        const orbA = p.bobPhase * 0.7 + pe.angleOffset;
        const ox = p.x + Math.cos(orbA) * 20;
        const oy = p.y - 10 + Math.sin(orbA) * 12;
        fireEyeFromSlot(ctx, 0, pe.eyeId, 2, ox, oy, p.aimAngle, 0.85);
        pe.cooldown = Math.max(0.24, (def.baseCooldown * 0.95) / fireMult);
      }
    }
  }

  // Astral Doppelganger (mirror_clone): fires copies of your front 3 equipped eye stalks at 60% power!
  if (p.mirrorClone && p.mirrorClone.life > 0) {
    p.mirrorClone.fireTimer = Math.max(0, p.mirrorClone.fireTimer - dt);
    if (isFiring && p.mirrorClone.fireTimer <= 0) {
      const frontPriority = [0, 1, 7, 2, 6, 3, 5, 4];
      const chosen = frontPriority
        .map((slot) => p.slots[slot])
        .filter((s): s is NonNullable<typeof s> => s !== null)
        .slice(0, 3);
      const scale = p.mirrorClone.overcharged ? 0.9 : 0.6;
      for (let k = 0; k < chosen.length; k++) {
        const eq = chosen[k];
        const spread = (k - (chosen.length - 1) / 2) * 0.14;
        const prevProjLen = ctx.projectiles.length;
        fireEyeFromSlot(
          ctx,
          0,
          eq.id,
          eq.tier,
          p.mirrorClone.x + Math.cos(p.mirrorClone.aimAngle + spread) * 12,
          p.mirrorClone.y - 6 + Math.sin(p.mirrorClone.aimAngle + spread) * 12,
          p.mirrorClone.aimAngle + spread,
          scale,
        );
        // Astral Doppelganger shots are spectral projections that phase cleanly past rocks & pillars!
        for (let pj = prevProjLen; pj < ctx.projectiles.length; pj++) {
          ctx.projectiles[pj].ignoreObstacles = true;
        }
      }
      p.mirrorClone.fireTimer = Math.max(0.32, 0.5 / fireMult);
    }
  }

  // Twin Orbiters Relic (parasitic_twins): 2 permanent orbiting mini-Gazers fire amber bolts whenever you fire!
  if (p.stats.parasiticTwins) {
    p.twinOrbiterCooldown = Math.max(0, (p.twinOrbiterCooldown ?? 0) - dt);
    if (isFiring && !prismLock && p.twinOrbiterCooldown <= 0) {
      const dmgMult = getEffectiveDamageMult(p);
      for (let k = 0; k < 2; k++) {
        const orbA = p.bobPhase * 0.9 + k * Math.PI;
        const ox = p.x + Math.cos(orbA) * 22;
        const oy = p.y - 6 + Math.sin(orbA) * 14;
        const b = spawnPlayerProjectile(
          ctx,
          ox,
          oy,
          p.aimAngle,
          245,
          6.5 * dmgMult,
          '#c9ff73',
          '#ffffff',
          0.95,
          'amber',
          1,
          0,
          false,
          25,
        );
        b.radius = 3.0;
      }
      p.twinOrbiterCooldown = Math.max(0.24, 0.54 / fireMult);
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
