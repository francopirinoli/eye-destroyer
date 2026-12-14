import { VARIANT_BY_ID } from '../../content/variants';
import { angleBetween, clamp, dist, pointToSegmentDistSq } from '../../engine/math';
import {
  getEffectiveDamageMult,
  getEffectiveDashDistance,
} from '../beholder';
import { progression } from '../progression';
import { snapTentaclesToPlayer } from '../tentacles';
import {
  Enemy,
  ROOM_INNER_H,
  ROOM_INNER_W,
  ROOM_OFFSET_X,
  ROOM_OFFSET_Y,
  TileKind,
} from '../types';
import { damageEnemy } from './damage';
import { spawnFriendlyMinion } from './minions';
import { getTileAtWorld, spawnPlayerProjectile } from './projectiles';
import { CombatContext } from './types';

function isBlinkLandingPassable(kind: TileKind): boolean {
  return (
    kind === 'floor' ||
    kind === 'pit' ||
    kind === 'spikes' ||
    kind === 'toggle_spikes' ||
    kind === 'ice_floor' ||
    kind === 'mycelium' ||
    kind === 'warp_sigil' ||
    kind === 'water_n' ||
    kind === 'water_s' ||
    kind === 'water_e' ||
    kind === 'water_w' ||
    kind === 'slime_vent' ||
    kind === 'conduit_plate' ||
    kind === 'lava_vent'
  );
}

function isSafeBlinkSpot(ctx: CombatContext, cx: number, cy: number, checkFootprint: boolean): boolean {
  const centerTile = getTileAtWorld(ctx.room, cx, cy);
  if (!centerTile || !isBlinkLandingPassable(centerTile.kind)) return false;
  if (!checkFootprint) return true;
  const offsets: readonly [number, number][] = [
    [5, 0],
    [-5, 0],
    [0, 5],
    [0, -5],
  ];
  for (const [ox, oy] of offsets) {
    const t = getTileAtWorld(ctx.room, cx + ox, cy + oy);
    if (!t || !isBlinkLandingPassable(t.kind)) return false;
  }
  return true;
}

function pullPickupsTowardPlayer(ctx: CombatContext, radius: number, pullStep: number): void {
  const p = ctx.player;
  for (const pk of ctx.room.pickups) {
    if (pk.price && pk.price > 0) continue;
    const d = dist(pk.x, pk.y, p.x, p.y);
    if (d <= radius && d > 2) {
      const ang = angleBetween(pk.x, pk.y, p.x, p.y);
      const step = Math.min(d - 1, pullStep);
      pk.x += Math.cos(ang) * step;
      pk.y += Math.sin(ang) * step;
      pk.vx = Math.cos(ang) * 120;
      pk.vy = Math.sin(ang) * 120;
    }
  }
}

function applyDashStartRelicProcs(
  ctx: CombatContext,
  startX: number,
  startY: number,
  dirX: number,
  dirY: number,
): void {
  const p = ctx.player;
  const dmgMult = getEffectiveDamageMult(p);
  const backAngle = Math.atan2(-dirY, -dirX);

  // Chronos Escapement: +25% Blink Rate for 1.2s after dashing!
  if (p.stats.chronosSpur) {
    p.dashHasteBuffTimer = 1.2;
    ctx.particles.spawnBurst(startX, startY - 4, 6, '#5ee6d0', 18, 64, 0.12, 0.26, 2);
  }

  // Kinetic Reload: instantly reset all 8 Eye Stalk cooldowns & grant +35% dmg on next volley!
  if (p.stats.kineticIris) {
    for (const eq of p.slots) {
      if (eq) eq.cooldown = 0;
    }
    p.kineticReloadWindow = 0.25;
    ctx.particles.spawnShockwave(startX, startY - 4, 24, '#ffe066', 0.2);
    ctx.particles.spawnText(startX, startY - 20, 'KINETIC RELOAD!', '#ffe880', 0.65);
  }

  // Hoarfrost Slipstream: fires 3 trailing Frost Shards backward & Chills nearby enemies!
  if (p.stats.frostWake) {
    for (const off of [-0.32, 0, 0.32]) {
      const shard = spawnPlayerProjectile(
        ctx,
        startX,
        startY - 4,
        backAngle + off,
        245,
        11 * dmgMult,
        '#8cf0ff',
        '#ffffff',
        0.72,
        'rime',
        1,
        0,
        false,
        30,
      );
      shard.radius = 3.5;
    }
    for (const e of ctx.room.enemies) {
      if (e.hp <= 0 || e.spawnTimer > 0 || e.submergeTimer > 0) continue;
      if (dist(startX, startY, e.x, e.y) <= 56 + e.radius) {
        e.chillTimer = Math.max(e.chillTimer, 2.8);
      }
    }
    ctx.particles.spawnBurst(startX, startY - 4, 8, '#99f2ff', 22, 80, 0.14, 0.3, 2);
  }

  // Brimstone Wake: blazing Napalm pool at departure!
  if (p.stats.cinderThrusters) {
    ctx.pools.push({
      x: startX,
      y: startY,
      radius: 20,
      kind: 'napalm',
      life: 2.8,
      maxLife: 2.8,
      damagePerSec: 13 * dmgMult,
      fromPlayer: true,
      tickTimer: 0.08,
    });
    ctx.particles.spawnBurst(startX, startY - 4, 8, '#ff6a24', 24, 82, 0.14, 0.32, 2);
  }

  // Mirage Decoy: leaves a 2.5s Spectral Decoy drawing enemy fire & bursting into bolts when struck!
  if (p.stats.afterimageLens) {
    spawnFriendlyMinion(ctx, 'mirage_decoy', startX, startY, 2.5);
  }

  // PACT: Phantom Membrane upgrades any non-Blink dash into a 0.10s Phasing Dash through bullets!
  if (p.stats.phantomMembrane && p.dashStyle !== 'blink') {
    p.dashInvulnTimer = Math.max(p.dashInvulnTimer, 0.1);
    ctx.particles.spawnShockwave(startX, startY - 4, 20, '#d28aff', 0.18);
  }

  // v6.0 Weird Eye: Doppelgänger Gaze (mirror_twin) spawns a floating Phantom Eye-Stalk Turret at dash origin!
  const mirrorSlot = p.slots.find((s) => s?.id === 'mirror_twin');
  if (mirrorSlot) {
    if (!p.mirrorTurrets) p.mirrorTurrets = [];
    const maxTurrets = mirrorSlot.tier >= 3 ? 3 : 2;
    const temporal = p.synergies.some((sy) => sy.id === 'temporal_afterimage');
    const triGuard = p.synergies.some((sy) => sy.id === 'triangulation_guard');
    const dur = (mirrorSlot.tier >= 2 ? 5.2 : 4.5) + (temporal ? 2.0 : 0);
    if (p.mirrorTurrets.length >= maxTurrets) {
      p.mirrorTurrets.shift();
    }
    p.mirrorTurrets.push({
      x: startX,
      y: startY - 4,
      life: dur,
      maxLife: dur,
      fireTimer: 0.12,
      tier: mirrorSlot.tier,
      stasisTimer: temporal ? 0.1 : 99,
    });
    ctx.particles.spawnShockwave(startX, startY - 4, 24, '#78e6ff', 0.22);
    ctx.particles.spawnBurst(startX, startY - 4, 8, '#a6f4ff', 20, 75, 0.14, 0.3, 2);
    if (triGuard) {
      for (let i = ctx.projectiles.length - 1; i >= 0; i--) {
        const ep = ctx.projectiles[i];
        if (!ep.fromPlayer && !ep.lobArc && dist(startX, startY - 4, ep.x, ep.y) <= 44) {
          ctx.particles.spawnBurst(ep.x, ep.y, 4, '#7cb8ff', 16, 60, 0.1, 0.22, 2);
          ctx.projectiles.splice(i, 1);
        }
      }
    }
  }
}

function applyDashEndRelicProcs(
  ctx: CombatContext,
  startX: number,
  startY: number,
  endX: number,
  endY: number,
): void {
  const p = ctx.player;
  const dmgMult = getEffectiveDamageMult(p);

  // Brimstone Wake: fiery shock-pop at dash landing!
  if (p.stats.cinderThrusters) {
    const popR = 42;
    ctx.particles.spawnShockwave(endX, endY, popR, '#ff6a24', 0.24);
    ctx.particles.spawnBurst(endX, endY - 4, 14, '#ff8533', 30, 105, 0.14, 0.34, 2);
    for (const e of ctx.room.enemies) {
      if (e.hp <= 0 || e.spawnTimer > 0 || e.submergeTimer > 0) continue;
      if (dist(endX, endY, e.x, e.y) <= popR + e.radius) {
        e.igniteTimer = Math.max(e.igniteTimer, 3.0);
        e.igniteDps = Math.max(e.igniteDps, 7 * dmgMult);
        damageEnemy(ctx, e, 18 * dmgMult, '#ff8533', angleBetween(endX, endY, e.x, e.y), 75, 'cinder');
      }
    }
  }

  // Voltaic Dash-Coil: live crackling Tempest lightning tether between departure & arrival!
  if (p.stats.staticCapacitor && dist(startX, startY, endX, endY) > 6) {
    ctx.beams.push({
      x1: startX,
      y1: startY - 5,
      x2: endX,
      y2: endY - 5,
      color: '#5ca8ff',
      coreColor: '#ffffff',
      width: 5,
      life: 0.24,
      maxLife: 0.24,
      jagged: true,
    });
    ctx.particles.spawnBurst(endX, endY - 5, 8, '#8cf0ff', 24, 85, 0.12, 0.28, 2);
    const arcAngle = angleBetween(startX, startY, endX, endY);
    for (const e of ctx.room.enemies) {
      if (e.hp <= 0 || e.spawnTimer > 0 || e.submergeTimer > 0) continue;
      const seg = pointToSegmentDistSq(e.x, e.y, startX, startY, endX, endY);
      const hitR = e.radius + 20;
      if (seg.distSq <= hitR * hitR) {
        damageEnemy(ctx, e, 24 * dmgMult, '#78d4ff', arcAngle, 65, 'tempest');
        ctx.particles.spawnShockwave(e.x, e.y, 18, '#78d4ff', 0.18);
      }
    }
  }

  // PACT: Bulwark Shock emits a tight 38px bullet-vaporizing shockwave at dash end!
  if (p.stats.vanguardAegis) {
    const pulseR = 38;
    ctx.particles.spawnShockwave(endX, endY - 4, pulseR, '#ffd54f', 0.22);
    let cleared = 0;
    for (let i = ctx.projectiles.length - 1; i >= 0; i--) {
      const pr = ctx.projectiles[i];
      if (!pr.fromPlayer && !pr.lobArc && dist(endX, endY, pr.x, pr.y) <= pulseR + pr.radius) {
        ctx.particles.spawnBurst(pr.x, pr.y, 4, '#ffe880', 18, 65, 0.1, 0.22, 2);
        ctx.projectiles.splice(i, 1);
        cleared++;
      }
    }
    if (cleared > 0) {
      ctx.sound.playShieldBlock(true);
    }
    for (const e of ctx.room.enemies) {
      if (e.hp <= 0 || e.spawnTimer > 0 || e.submergeTimer > 0) continue;
      if (dist(endX, endY, e.x, e.y) <= pulseR + e.radius) {
        damageEnemy(ctx, e, 12 * dmgMult, '#ffd54f', angleBetween(endX, endY, e.x, e.y), 115, 'sovereign');
      }
    }
  }

  // ARCADE: Pixelated Afterglow fires a 4-way CRT cyan phosphor bolt cross at dash end!
  if (p.stats.pixelAfterglow) {
    ctx.particles.spawnShockwave(endX, endY - 4, 28, '#5ce1ff', 0.2);
    for (let k = 0; k < 4; k++) {
      const ang = (k * Math.PI) / 2;
      spawnPlayerProjectile(
        ctx,
        endX,
        endY - 4,
        ang,
        245,
        13 * dmgMult,
        '#5ce1ff',
        '#ffffff',
        0.78,
        'amber',
        1,
        1,
        false,
        35,
      );
    }
  }
}

/**
 * Triggers the Beholder's rechargeable Dash (or Pale Specter's passive invulnerable Spectral Phase Blink-Dash).
 * Standard physical dashes preserve the Beholder's normal bullet hurtbox (zero i-frames) for skill-based dodging!
 */
export function triggerPlayerDash(ctx: CombatContext, moveX: number, moveY: number): boolean {
  const p = ctx.player;
  const quicksilverActive = (p.quicksilverTimer ?? 0) > 0;
  if ((!quicksilverActive && p.dashCharges < 1) || p.dashTimer > 0 || p.dashGraceTimer > 0) {
    return false;
  }

  let dirX = moveX;
  let dirY = moveY;
  const moveLen = Math.hypot(dirX, dirY);
  if (moveLen > 0.12) {
    dirX /= moveLen;
    dirY /= moveLen;
  } else {
    dirX = Math.cos(p.aimAngle);
    dirY = Math.sin(p.aimAngle);
  }

  if (!quicksilverActive) {
    p.dashCharges = Math.max(0, p.dashCharges - 1);
  }
  progression.recordEvent({ type: 'dash_used' });

  const startX = p.x;
  const startY = p.y;
  p.dashStartX = startX;
  p.dashStartY = startY;
  p.dashEndTrigger = false;

  const dashDist = getEffectiveDashDistance(p);
  const dmgMult = getEffectiveDamageMult(p);
  const accent = VARIANT_BY_ID[p.variantId]?.accentColor ?? '#ffe382';

  // --- PALE SPECTER PASSIVE: INVULNERABLE TELEPORT-BLINK + PHASE SLICE ---
  if (p.dashStyle === 'blink') {
    const oldX = p.x;
    const oldY = p.y;
    let destX = oldX;
    let destY = oldY;
    let found = false;

    const minX = ROOM_OFFSET_X + 14;
    const maxX = ROOM_OFFSET_X + ROOM_INNER_W - 14;
    const minY = ROOM_OFFSET_Y + 14;
    const maxY = ROOM_OFFSET_Y + ROOM_INNER_H - 14;

    // Pass 1: clean landing with 5px clearance from rocks/pillars
    for (let d = dashDist; d >= 12; d -= 4) {
      const cx = clamp(oldX + dirX * d, minX, maxX);
      const cy = clamp(oldY + dirY * d, minY, maxY);
      if (isSafeBlinkSpot(ctx, cx, cy, true)) {
        destX = cx;
        destY = cy;
        found = true;
        break;
      }
    }
    // Pass 2: fallback center-point check for narrow corridors
    if (!found) {
      for (let d = dashDist; d >= 10; d -= 4) {
        const cx = clamp(oldX + dirX * d, minX, maxX);
        const cy = clamp(oldY + dirY * d, minY, maxY);
        if (isSafeBlinkSpot(ctx, cx, cy, false)) {
          destX = cx;
          destY = cy;
          break;
        }
      }
    }

    p.x = destX;
    p.y = destY;
    p.vx = dirX * 92;
    p.vy = dirY * 92;
    p.dashDirX = dirX;
    p.dashDirY = dirY;
    p.dashInvulnTimer = 0.22;
    p.dashGraceTimer = quicksilverActive ? 0.18 : 0.24;
    snapTentaclesToPlayer(ctx.tentacles, destX, destY);

    // 3 ethereal ghost echoes along the warp path
    for (let k = 0; k < 3; k++) {
      const t = k / 3;
      p.dashAfterimages.push({
        x: oldX + (destX - oldX) * t,
        y: oldY + (destY - oldY) * t,
        life: 0.26 - k * 0.04,
        maxLife: 0.26,
        color: '#d28aff',
      });
    }
    while (p.dashAfterimages.length > 10) p.dashAfterimages.shift();

    ctx.sound.playDash(true);
    ctx.particles.spawnShockwave(oldX, oldY - 6, 22, '#d28aff', 0.22);
    ctx.particles.spawnBurst(oldX, oldY - 6, 12, '#d28aff', 22, 85, 0.14, 0.32, 2);
    ctx.beams.push({
      x1: oldX,
      y1: oldY - 6,
      x2: destX,
      y2: destY - 6,
      color: '#c77dff',
      coreColor: '#ffffff',
      width: 5,
      life: 0.2,
      maxLife: 0.2,
      jagged: true,
    });
    ctx.particles.spawnShockwave(destX, destY - 6, 26, '#78f5d6', 0.22);
    ctx.particles.spawnBurst(destX, destY - 6, 10, '#78f5d6', 20, 80, 0.12, 0.28, 2);

    // Phase Slice: damage + Hex every enemy crossed along the Blink line!
    const sliceAngle = Math.atan2(dirY, dirX);
    for (const e of ctx.room.enemies) {
      if (e.hp <= 0 || e.spawnTimer > 0 || e.submergeTimer > 0) continue;
      const seg = pointToSegmentDistSq(e.x, e.y, oldX, oldY, destX, destY);
      const hitR = e.radius + 16;
      if (seg.distSq <= hitR * hitR) {
        e.hexTimer = Math.max(e.hexTimer, 4.0);
        e.hexTier = Math.max(e.hexTier, 1);
        damageEnemy(ctx, e, 22 * dmgMult, '#df9eff', sliceAngle, 65, 'wraith');
        ctx.particles.spawnBurst(e.x, e.y - 6, 8, '#df9eff', 26, 95, 0.12, 0.28, 2);
      }
    }

    // Fire both Dash-Start & Dash-End relic procs cleanly for Blink-Dash!
    applyDashStartRelicProcs(ctx, oldX, oldY, dirX, dirY);
    applyDashEndRelicProcs(ctx, oldX, oldY, destX, destY);

    return true;
  }

  // --- STANDARD PHYSICAL DASH (Normal hurtbox remains active unless Phantom Membrane is held!) ---
  const duration = 0.16;
  // Deceleration ease (0.55 + 0.45 * frac) has mean 0.775 across duration
  p.dashMaxTimer = duration;
  p.dashTimer = duration;
  p.dashDirX = dirX;
  p.dashDirY = dirY;
  p.dashSpeed = dashDist / (duration * 0.775);
  p.dashGraceTimer = quicksilverActive ? 0.18 : p.dashStyle === 'spore_hop' ? 0.36 : 0.22;
  p.dashTrailTick = 0.032;

  p.dashAfterimages.push({
    x: p.x,
    y: p.y,
    life: 0.22,
    maxLife: 0.22,
    color: accent,
  });
  while (p.dashAfterimages.length > 10) p.dashAfterimages.shift();

  const backAngle = Math.atan2(-dirY, -dirX);
  ctx.sound.playDash(false);
  ctx.particles.spawnShockwave(p.x, p.y - 4, 18, accent, 0.18);
  ctx.particles.spawnDirected(p.x, p.y - 4, backAngle, 0.72, 10, accent, 28, 92, 0.12, 0.28, 2);

  // Per-Beholder unique Dash Traits!
  if (p.dashStyle === 'blaze_ram') {
    // Cindermaw: blazing Napalm wake pool at departure + fiery sparks
    ctx.pools.push({
      x: p.x,
      y: p.y,
      radius: 20,
      kind: 'napalm',
      life: 2.6,
      maxLife: 2.6,
      damagePerSec: 12 * dmgMult,
      fromPlayer: true,
      tickTimer: 0.08,
    });
    ctx.particles.spawnBurst(p.x, p.y - 4, 10, '#ff7a29', 26, 85, 0.14, 0.34, 2);
  } else if (p.dashStyle === 'swarm_step') {
    // Blind Oracle: launch 1 homing mini-Gazer (1.5s internal cooldown)
    if (p.dashGazerCooldown <= 0) {
      p.dashGazerCooldown = 1.5;
      let nearest: Enemy | null = null;
      let bestD = Infinity;
      for (const e of ctx.room.enemies) {
        if (e.hp <= 0 || e.spawnTimer > 0 || e.submergeTimer > 0) continue;
        const d = dist(p.x, p.y, e.x, e.y);
        if (d < bestD) {
          bestD = d;
          nearest = e;
        }
      }
      const launchAng = nearest ? angleBetween(p.x, p.y, nearest.x, nearest.y) : backAngle;
      const gz = spawnPlayerProjectile(
        ctx,
        p.x,
        p.y - 5,
        launchAng,
        175,
        11 * dmgMult,
        '#66e0a3',
        '#ffffff',
        2.8,
        'hive',
        1,
        1,
        false,
        30,
      );
      gz.homing = true;
      gz.isGazerSummon = true;
      gz.radius = 4.4;
      ctx.particles.spawnBurst(p.x, p.y - 5, 6, '#66e0a3', 18, 65, 0.12, 0.26, 2);
    }
  } else if (p.dashStyle === 'refraction_slide') {
    // Prism-Weaver: 2 backward crystal ricochet shards!
    for (const off of [-0.24, 0.24]) {
      const shard = spawnPlayerProjectile(
        ctx,
        p.x,
        p.y - 5,
        backAngle + off,
        265,
        10 * dmgMult,
        '#7ce8ff',
        '#ffffff',
        0.95,
        'mirror',
        1,
        3,
        false,
        25,
      );
      shard.bounceDmgScale = 1.25;
      shard.radius = 3.4;
    }
    ctx.particles.spawnBurst(p.x, p.y - 5, 8, '#7ce8ff', 24, 88, 0.12, 0.26, 2);
  } else if (p.dashStyle === 'chrono_snap') {
    // Chronarch: 1.6s Time-Slip Stasis Bubble at departure slowing enemies & bullets!
    ctx.pools.push({
      x: p.x,
      y: p.y,
      radius: 34,
      kind: 'stasis',
      life: 1.6,
      maxLife: 1.6,
      damagePerSec: 6 * dmgMult,
      fromPlayer: true,
      tickTimer: 0.05,
      tier: 1,
    });
    ctx.particles.spawnShockwave(p.x, p.y, 34, '#5ee6d0', 0.24);
    ctx.particles.spawnBurst(p.x, p.y, 10, '#ffe382', 18, 70, 0.14, 0.32, 2);
  } else if (p.dashStyle === 'vault_lunge') {
    // Mimic-Maw: wide 150px golden pickup-magnet pulse!
    ctx.particles.spawnShockwave(p.x, p.y - 4, 48, '#ffd54f', 0.24);
    ctx.particles.spawnBurst(p.x, p.y - 4, 10, '#ffd54f', 24, 86, 0.14, 0.34, 2);
    pullPickupsTowardPlayer(ctx, 150, 22);
  } else if (p.dashStyle === 'spore_hop') {
    // Mycelia: blinding Spore Puff at departure & prime Rooted Stance windup at 50%!
    ctx.pools.push({
      x: p.x,
      y: p.y,
      radius: 30,
      kind: 'spore',
      life: 2.8,
      maxLife: 2.8,
      damagePerSec: 10 * dmgMult,
      fromPlayer: true,
      tickTimer: 0.05,
    });
    for (const e of ctx.room.enemies) {
      if (e.hp <= 0 || e.spawnTimer > 0 || e.submergeTimer > 0) continue;
      if (dist(p.x, p.y, e.x, e.y) <= 38 + e.radius) {
        e.blindTimer = Math.max(e.blindTimer, 2.2);
      }
    }
    p.rootedTimer = Math.max(p.rootedTimer ?? 0, 0.3);
    ctx.particles.spawnShockwave(p.x, p.y, 30, '#b8ff57', 0.22);
    ctx.particles.spawnBurst(p.x, p.y, 12, '#f580d8', 20, 75, 0.14, 0.34, 2);
  } else if (p.dashStyle === 'aperture_shift') {
    // The Unblinking: snap Ophanim wheel forward +45° (1 exact socket!)
    p.ophanimSpinAngle = ((p.ophanimSpinAngle ?? 0) + Math.PI / 4) % (Math.PI * 2);
    ctx.particles.spawnShockwave(p.x, p.y - 6, 26, '#ffe382', 0.2);
    ctx.particles.spawnBurst(p.x, p.y - 6, 8, '#ffffff', 22, 82, 0.1, 0.24, 2);
  }

  // Fire Dash-Start Relic procs (Chronos Escapement, Kinetic Reload, Frost Wake, Brimstone Wake, Mirage Decoy, Phantom Membrane)
  applyDashStartRelicProcs(ctx, startX, startY, dirX, dirY);

  return true;
}

/** Per-frame ongoing Dash wake effects & Dash-End Relic procs (Brimstone Pop, Voltaic Arc, Bulwark Shock). */
export function updatePlayerDashEffects(ctx: CombatContext, dt: number): void {
  const p = ctx.player;

  if (p.dashEndTrigger) {
    p.dashEndTrigger = false;
    applyDashEndRelicProcs(ctx, p.dashStartX, p.dashStartY, p.x, p.y);
  }

  if (p.dashTimer <= 0) return;

  if (p.dashStyle === 'blaze_ram' || p.stats.cinderThrusters) {
    const dmgMult = getEffectiveDamageMult(p);
    // Drop a second mid-glide Napalm patch so Blaze Ram / Brimstone Wake paints a crisp blazing fire wake
    const halfTime = p.dashMaxTimer * 0.5;
    if (p.dashTimer <= halfTime && p.dashTimer + dt > halfTime) {
      ctx.pools.push({
        x: p.x,
        y: p.y,
        radius: 19,
        kind: 'napalm',
        life: 2.4,
        maxLife: 2.4,
        damagePerSec: 12 * dmgMult,
        fromPlayer: true,
        tickTimer: 0.08,
      });
    }
    // Scorch enemies brushed during Blaze Ram / Brimstone Wake
    for (const e of ctx.room.enemies) {
      if (e.hp <= 0 || e.spawnTimer > 0 || e.submergeTimer > 0) continue;
      if (dist(p.x, p.y, e.x, e.y) <= e.radius + 20) {
        e.igniteTimer = Math.max(e.igniteTimer, 2.5);
        e.igniteDps = Math.max(e.igniteDps, 6 * dmgMult);
      }
    }
  }
  if (p.dashStyle === 'vault_lunge') {
    // Continuous 150px golden magnet vacuum during Vault Lunge
    pullPickupsTowardPlayer(ctx, 150, 320 * dt);
  }
}
