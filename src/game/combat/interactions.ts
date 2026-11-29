import { spawnEnemy } from '../../content/enemies';
import { ALL_CENTRAL_LENS_IDS, CENTRAL_LENSES, EYE_DEFINITIONS, evaluateSynergies } from '../../content/eyes';
import { RELIC_BY_ID } from '../../content/relics';
import { ALL_SCROLL_IDS, SCROLL_DEFINITIONS } from '../../content/scrolls';
import { angleBetween, clamp, dist, pointToSegmentDistSq } from '../../engine/math';
import {
  acquireEye,
  acquireRelic,
  equipCentralLens,
  getAstralBeaconPulse,
  getConduitPairs,
  getConduitPhase,
  getEffectiveDamageMult,
  getToggleSpikePhase,
  getVigilanceSweepAngle,
  getWarpSigilPairs,
  grantCentralCharge,
} from '../beholder';
import { snapTentaclesToPlayer } from '../tentacles';
import {
  getFloorEnemyPool,
  makePedestal,
  makePickup,
  pickEyeFromPool,
  pickRelicFromPool,
  syncRoomDoorStates,
} from '../dungeon';
import {
  CentralLensId,
  EyeId,
  MAX_FLOOR_LEVEL,
  ROOM_COLS,
  ROOM_INNER_H,
  ROOM_INNER_W,
  ROOM_OFFSET_X,
  ROOM_OFFSET_Y,
  ROOM_ROWS,
  TILE_SIZE,
} from '../types';
import { damageEnemy, hitPlayer, openSarcophagus, raycastBeam } from './damage';
import { fireEnemyBolt, getTileAtWorld, spawnPlayerProjectile } from './projectiles';
import { CombatContext, showBanner } from './types';

export function spawnArenaWave(ctx: CombatContext, wave: number): void {
  const pool = getFloorEnemyPool(Math.min(MAX_FLOOR_LEVEL, ctx.floor.level + (wave === 3 ? 1 : 0)));
  const count = 2 + wave + ctx.floor.level;
  const corners = [
    [ROOM_OFFSET_X + 64, ROOM_OFFSET_Y + 48],
    [ROOM_OFFSET_X + ROOM_INNER_W - 64, ROOM_OFFSET_Y + 48],
    [ROOM_OFFSET_X + 64, ROOM_OFFSET_Y + ROOM_INNER_H - 48],
    [ROOM_OFFSET_X + ROOM_INNER_W - 64, ROOM_OFFSET_Y + ROOM_INNER_H - 48],
    [ROOM_OFFSET_X + ROOM_INNER_W / 2, ROOM_OFFSET_Y + 48],
    [ROOM_OFFSET_X + ROOM_INNER_W / 2, ROOM_OFFSET_Y + ROOM_INNER_H - 48],
  ];
  for (let i = 0; i < Math.min(count, corners.length); i++) {
    const [sx, sy] = corners[(i + wave) % corners.length];
    const enemy = spawnEnemy(ctx.rng.pick(pool), sx, sy, ctx.floor.level, undefined, ctx.rng);
    ctx.room.enemies.push(enemy);
    ctx.particles.spawnShockwave(sx, sy, 26, '#ff8c42', 0.3);
    ctx.particles.spawnBurst(sx, sy, 8, '#ffaa59', 20, 70, 0.18, 0.38, 2);
  }
  ctx.sound.playBossIntro();
  showBanner(ctx, `GAZE ARENA: WAVE ${wave} / 3`, 'SURVIVE FOR EYE & RELIC SPOILS', '#ff9947', 2.0);
}

export function updateRoomHazardsAndArena(ctx: CombatContext, dt: number): void {
  const room = ctx.room;
  room.hazardClock += dt;

  // Cooldown altar machines
  for (const m of room.machines) {
    m.cooldown = Math.max(0, m.cooldown - dt);
  }

  // Active Gaze Challenge Arena wave delay countdown
  if (room.arena && room.arena.active && room.arena.waveDelayTimer > 0) {
    room.arena.waveDelayTimer -= dt;
    if (room.arena.waveDelayTimer <= 0) {
      room.arena.wave += 1;
      spawnArenaWave(ctx, room.arena.wave);
    }
  }

  // Extended toggle_spikes hurt grounded enemies too!
  if (getToggleSpikePhase(room.hazardClock) === 'extended') {
    if (Math.floor((room.hazardClock + dt) / 0.45) !== Math.floor(room.hazardClock / 0.45)) {
      for (const e of room.enemies) {
        if (e.hp <= 0 || e.flying) continue;
        const tile = getTileAtWorld(room, e.x, e.y);
        if (tile && (tile.kind === 'toggle_spikes' || tile.kind === 'spikes')) {
          damageEnemy(ctx, e, 12, '#dbe3f0', 0, 20);
        }
      }
    }
  }

  // Cursed Eye-Statue Turrets fire elevated crimson magic orbs from their carved stone eyes!
  // Turret orbs bypass low ground obstacles (rocks, barrels, urns, own pedestal) so they ALWAYS fire
  // cleanly across the chamber and are stopped only by outer room walls, the player, or Antimagic Cone!
  const hasActiveEnemy = room.enemies.some((e) => e.hp > 0 && e.spawnTimer <= 0);
  if (!room.cleared && hasActiveEnemy) {
    room.turretTimer -= dt;
    if (room.turretTimer <= 0) {
      room.turretTimer = 2.35;
      let firedAny = false;
      for (let r = 0; r < ROOM_ROWS; r++) {
        for (let c = 0; c < ROOM_COLS; c++) {
          if (room.tiles[r][c] !== 'turret') continue;
          const tileCx = ROOM_OFFSET_X + c * TILE_SIZE + TILE_SIZE / 2;
          const eyeY = ROOM_OFFSET_Y + r * TILE_SIZE + TILE_SIZE / 2 - 7;
          const ang = angleBetween(tileCx, eyeY, ctx.player.x, ctx.player.y);
          fireEnemyBolt(ctx, tileCx, eyeY, ang, 128, '#ff4057', '#fff2f4', 4.5, { col: c, row: r }, true);
          ctx.particles.spawnShockwave(tileCx, eyeY, 13, '#ff4d63', 0.16);
          ctx.particles.spawnDirected(tileCx, eyeY, ang, 0.5, 6, '#ff7888', 28, 72, 0.12, 0.25, 2);
          firedAny = true;
        }
      }
      if (firedAny) {
        ctx.sound.playTurretFire();
      }
    }
  } else {
    room.turretTimer = 1.25;
  }

  // Depth I Rattling Stone Sarcophagi: periodically crack open during active combat!
  if (!room.cleared && hasActiveEnemy) {
    const coffins: [number, number][] = [];
    for (let r = 0; r < ROOM_ROWS; r++) {
      for (let c = 0; c < ROOM_COLS; c++) {
        if (room.tiles[r][c] === 'sarcophagus') coffins.push([c, r]);
      }
    }
    if (coffins.length > 0) {
      room.sarcophagusTimer -= dt;
      if (room.sarcophagusTimer <= 0) {
        room.sarcophagusTimer = 4.8;
        const [cc, cr] = ctx.rng.pick(coffins);
        openSarcophagus(ctx, cc, cr, true);
      }
    }
  } else {
    room.sarcophagusTimer = 3.8;
  }

  // Depth II Bubbling Ooze Grates (`slime_vent`): periodically expel temporary toxic puddles during combat!
  if (!room.cleared && hasActiveEnemy) {
    const vents: [number, number][] = [];
    for (let r = 0; r < ROOM_ROWS; r++) {
      for (let c = 0; c < ROOM_COLS; c++) {
        if (room.tiles[r][c] === 'slime_vent') vents.push([c, r]);
      }
    }
    if (vents.length > 0) {
      room.slimeVentTimer -= dt;
      if (room.slimeVentTimer <= 0) {
        room.slimeVentTimer = 4.25;
        ctx.sound.playHit(false);
        for (const [vc, vr] of vents) {
          const vx = ROOM_OFFSET_X + vc * TILE_SIZE + TILE_SIZE / 2;
          const vy = ROOM_OFFSET_Y + vr * TILE_SIZE + TILE_SIZE / 2;
          ctx.pools.push({
            x: vx,
            y: vy,
            radius: 26,
            kind: 'slime',
            life: 3.1,
            maxLife: 3.1,
            damagePerSec: 1,
            fromPlayer: false,
            tickTimer: 0.35,
          });
          ctx.particles.spawnShockwave(vx, vy, 24, '#58e867', 0.24);
          ctx.particles.spawnBurst(vx, vy, 10, '#85ff78', 22, 72, 0.16, 0.36, 2);
        }
      }
    }
  } else {
    room.slimeVentTimer = 2.6;
  }

  // Depth III Paired Aether Conduit Plates: rhythmically discharge live electric tether beams hurting BOTH player & enemies!
  if (!room.cleared && hasActiveEnemy && getConduitPhase(room.hazardClock) === 'active') {
    if (Math.floor((room.hazardClock + dt) / 0.26) !== Math.floor(room.hazardClock / 0.26)) {
      const pairs = getConduitPairs(room);
      if (pairs.length > 0) {
        const p = ctx.player;
        for (const pair of pairs) {
          const pSeg = pointToSegmentDistSq(p.x, p.y, pair.x1, pair.y1, pair.x2, pair.y2);
          if (pSeg.distSq <= (p.radius + 5) * (p.radius + 5)) {
            hitPlayer(ctx, 1);
            ctx.particles.spawnBurst(p.x, p.y, 8, '#5ce1ff', 28, 85, 0.14, 0.3, 2);
          }
          for (const e of room.enemies) {
            if (e.hp <= 0 || e.spawnTimer > 0 || e.submergeTimer > 0) continue;
            const eSeg = pointToSegmentDistSq(e.x, e.y, pair.x1, pair.y1, pair.x2, pair.y2);
            if (eSeg.distSq <= (e.radius + 6) * (e.radius + 6)) {
              damageEnemy(ctx, e, 16, '#5ce1ff', 0, 35, 'tempest');
              ctx.particles.spawnBurst(e.x, e.y, 6, '#8cf2ff', 22, 70, 0.12, 0.28, 2);
            }
          }
        }
      }
    }
  }

  // Depth IV Volcanic Magma Vents (`lava_vent`): telegraph bright white-orange for 0.8s, then erupt 4-way fire bursts!
  // In Ignis-Kar's Boss Arena, corner Magma Vents stay dormant during Phase I and ignite in Phase II Crucible Meltdown!
  const bossIgnisPhase1 = room.enemies.some((e) => e.kind === 'boss_ignis' && e.hp > 0 && e.phase < 2);
  if (!room.cleared && hasActiveEnemy && !bossIgnisPhase1) {
    const vents: [number, number][] = [];
    for (let r = 0; r < ROOM_ROWS; r++) {
      for (let c = 0; c < ROOM_COLS; c++) {
        if (room.tiles[r][c] === 'lava_vent') vents.push([c, r]);
      }
    }
    if (vents.length > 0) {
      room.lavaVentTimer -= dt;
      if (room.lavaVentTimer <= 0) {
        room.lavaVentTimer = 3.6;
        ctx.sound.playHit(true);
        for (const [vc, vr] of vents) {
          const vx = ROOM_OFFSET_X + vc * TILE_SIZE + TILE_SIZE / 2;
          const vy = ROOM_OFFSET_Y + vr * TILE_SIZE + TILE_SIZE / 2;
          ctx.particles.spawnShockwave(vx, vy, 30, '#ff7b29', 0.24);
          ctx.particles.spawnBurst(vx, vy, 12, '#ff6a1f', 28, 95, 0.16, 0.38, 2);
          ctx.particles.spawnBurst(vx, vy, 6, '#ffe066', 18, 60, 0.14, 0.3, 2);
          for (let k = 0; k < 4; k++) {
            fireEnemyBolt(ctx, vx, vy, (k * Math.PI) / 2, 134, '#ff6a1f', '#fff29e', 4.0, undefined, false, 0, 0.58);
          }
          ctx.pools.push({
            x: vx,
            y: vy,
            radius: 20,
            kind: 'napalm',
            life: 2.1,
            maxLife: 2.1,
            damagePerSec: 1,
            fromPlayer: false,
            tickTimer: 0.3,
          });
          for (const e of room.enemies) {
            if (e.hp <= 0 || e.flying || e.spawnTimer > 0 || e.kind === 'boss_ignis') continue;
            if (dist(vx, vy, e.x, e.y) <= 34 + e.radius) {
              damageEnemy(ctx, e, 22, '#ff7b29', angleBetween(vx, vy, e.x, e.y), 60, 'cinder');
              e.igniteTimer = Math.max(e.igniteTimer, 2.6);
              e.igniteDps = Math.max(e.igniteDps, 7);
            }
          }
        }
      }
    }
  } else {
    room.lavaVentTimer = 2.4;
  }

  // Depth VII Paired Warp Sigils (`warp_sigil`): stepping onto Sigil A blinks the Beholder cleanly to Sigil B!
  if ((ctx.player.warpCooldown ?? 0) <= 0) {
    const warpPairs = getWarpSigilPairs(room);
    for (const pair of warpPairs) {
      const nearA = dist(ctx.player.x, ctx.player.y, pair.xA, pair.yA) <= 13;
      const nearB = dist(ctx.player.x, ctx.player.y, pair.xB, pair.yB) <= 13;
      if (nearA || nearB) {
        const destX = nearA ? pair.xB : pair.xA;
        const destY = nearA ? pair.yB : pair.yA;
        ctx.particles.spawnShockwave(ctx.player.x, ctx.player.y, 26, '#9ce8ff', 0.24);
        ctx.particles.spawnBurst(ctx.player.x, ctx.player.y, 12, '#ffe382', 24, 85, 0.14, 0.34, 2);
        ctx.player.x = destX;
        ctx.player.y = destY;
        ctx.player.invulnTimer = Math.max(ctx.player.invulnTimer, 0.32);
        ctx.player.warpCooldown = 0.85;
        snapTentaclesToPlayer(ctx.tentacles, destX, destY);
        ctx.sound.playPickup(true);
        ctx.particles.spawnShockwave(destX, destY, 30, '#ffe382', 0.28);
        ctx.particles.spawnBurst(destX, destY, 14, '#9ce8ff', 28, 95, 0.16, 0.38, 2);
        ctx.particles.spawnText(destX, destY - 18, 'ASTRAL WARP!', '#9ce8ff', 0.65);
        break;
      }
    }
  }

  // Depth VII Astral Relay Beacons (`astral_beacon`): pulse slow expanding golden shock-rings during combat!
  if (!room.cleared && hasActiveEnemy) {
    const pulse = getAstralBeaconPulse(room.hazardClock);
    if (pulse.phase === 'expanding') {
      for (let r = 0; r < ROOM_ROWS; r++) {
        for (let c = 0; c < ROOM_COLS; c++) {
          if (room.tiles[r][c] !== 'astral_beacon') continue;
          const bx = ROOM_OFFSET_X + c * TILE_SIZE + TILE_SIZE / 2;
          const by = ROOM_OFFSET_Y + r * TILE_SIZE + TILE_SIZE / 2;
          const d = dist(ctx.player.x, ctx.player.y, bx, by);
          if (Math.abs(d - pulse.radius) <= 5.5) {
            hitPlayer(ctx, 1);
            ctx.particles.spawnBurst(ctx.player.x, ctx.player.y, 8, '#ffe382', 25, 85, 0.14, 0.3, 2);
          }
        }
      }
    }
  }

  // Depth VIII Vigilance Obelisks (`vigilance_pillar`): sweep a crimson sensor sightline; crossing triggers a fast ruby dart burst!
  room.vigilanceCooldown = Math.max(0, (room.vigilanceCooldown ?? 0) - dt);
  if (!room.cleared && hasActiveEnemy && room.vigilanceCooldown <= 0) {
    const p = ctx.player;
    for (let r = 0; r < ROOM_ROWS; r++) {
      for (let c = 0; c < ROOM_COLS; c++) {
        if (room.tiles[r][c] !== 'vigilance_pillar') continue;
        const ox = ROOM_OFFSET_X + c * TILE_SIZE + TILE_SIZE / 2;
        const oy = ROOM_OFFSET_Y + r * TILE_SIZE + TILE_SIZE / 2 - 8;
        const sweepAng = getVigilanceSweepAngle(room.hazardClock, c, r);
        const startX = ox + Math.cos(sweepAng) * 18;
        const startY = oy + Math.sin(sweepAng) * 18;
        const end = raycastBeam(ctx, startX, startY, sweepAng, 230, false);
        const seg = pointToSegmentDistSq(p.x, p.y, ox, oy, end.x, end.y);
        if (seg.distSq <= (p.radius + 5) * (p.radius + 5)) {
          room.vigilanceCooldown = 1.15;
          const aim = angleBetween(ox, oy, p.x, p.y);
          ctx.sound.playTurretFire();
          ctx.particles.spawnShockwave(ox, oy, 22, '#ff3849', 0.22);
          ctx.particles.spawnText(ox, oy - 16, 'VIGILANCE LOCK!', '#ff6b78', 0.65);
          for (let k = -1; k <= 1; k++) {
            fireEnemyBolt(ctx, ox, oy, aim + k * 0.14, 212, '#ff2e44', '#fff0a8', 4.0, { col: c, row: r }, true);
          }
          break;
        }
      }
      if (room.vigilanceCooldown > 0) break;
    }
  }
}

export function checkRoomClear(ctx: CombatContext): void {
  if (ctx.room.cleared || !ctx.room.enemies.every((e) => e.hp <= 0)) return;

  ctx.room.enemies = [];

  // Active Gaze Challenge Arena wave progression or completion
  if (ctx.room.arena && ctx.room.arena.active) {
    if (ctx.room.arena.waveDelayTimer > 0) {
      // Waiting for wave countdown
    } else if (ctx.room.arena.wave < ctx.room.arena.maxWaves) {
      ctx.room.arena.waveDelayTimer = 0.9;
      ctx.particles.spawnText(
        ROOM_OFFSET_X + ROOM_INNER_W / 2,
        ROOM_OFFSET_Y + ROOM_INNER_H / 2 - 20,
        `WAVE ${ctx.room.arena.wave} CLEARED!`,
        '#ffe073',
        0.95,
      );
    } else {
      ctx.room.arena.active = false;
      ctx.room.arena.completed = true;
      ctx.room.cleared = true;
      syncRoomDoorStates(ctx.room, ctx.floor.rooms);
      ctx.sound.playPickup(true);
      ctx.sound.playDoorOpen();
      grantCentralCharge(ctx.player, 2);

      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      const rewardEye = ctx.rng.chance(0.4);
      ctx.room.pedestals.push(
        rewardEye
          ? makePedestal(cx, cy - 4, 'eye', pickEyeFromPool(ctx.rng, ctx.lootPool, true), undefined, undefined, ctx.rng)
          : makePedestal(cx, cy - 4, 'relic', pickRelicFromPool(ctx.rng, ctx.lootPool, false), undefined, undefined, ctx.rng),
      );
      for (let t = 0; t < 2; t++) {
        ctx.room.pickups.push(
          makePickup('tooth', cx + (t === 0 ? -16 : 16), cy + 36, ctx.rng.range(-12, 12), 10, undefined, undefined, ctx.rng),
        );
      }
      showBanner(ctx, 'GAZE ARENA CONQUERED!', `${rewardEye ? 'EYE' : 'RELIC'} & TEETH AWARDED`, '#ffd559', 3.0);
    }
    return;
  }

  ctx.room.cleared = true;
  syncRoomDoorStates(ctx.room, ctx.floor.rooms);
  ctx.sound.playDoorOpen();

  // Never double-dip clear rewards or central charge if a Mimic ambushed inside an already-cleared room!
  if (ctx.room.clearRewardGiven) {
    return;
  }
  ctx.room.clearRewardGiven = true;
  grantCentralCharge(ctx.player, 1);
  // Pale Specter Astral Mantle bonus: clearing a room without losing Mantle grants +1 extra Central Eye charge!
  if (ctx.player.astralMantle && !ctx.player.mantleLostInRoom && ctx.room.type !== 'start') {
    grantCentralCharge(ctx.player, 1);
    ctx.particles.spawnText(ctx.player.x, ctx.player.y - 24, 'FLAWLESS +CHARGE!', '#dfb0ff', 0.9);
  }

  if (ctx.room.type === 'hero_party') {
    const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
    const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
    ctx.sound.playPickup(true);
    if (ctx.rng.chance(0.35)) {
      ctx.room.pedestals.push(
        makePedestal(cx, cy - 6, 'eye', pickEyeFromPool(ctx.rng, ctx.lootPool, true), undefined, undefined, ctx.rng),
      );
    } else {
      ctx.room.pedestals.push(
        makePedestal(cx, cy - 6, 'relic', pickRelicFromPool(ctx.rng, ctx.lootPool, false), undefined, undefined, ctx.rng),
      );
    }
    for (let t = 0; t < 3; t++) {
      ctx.room.pickups.push(
        makePickup('tooth', cx - 34 + t * 14, cy + 32, ctx.rng.range(-12, 12), 8, undefined, undefined, ctx.rng),
      );
    }
    if (ctx.rng.chance(0.5)) {
      ctx.room.pickups.push(
        ctx.rng.chance(0.5)
          ? makePickup('half_heart', cx + 34, cy + 32, 0, 0, undefined, undefined, ctx.rng)
          : makePickup('scroll', cx + 34, cy + 32, 0, 0, undefined, ctx.rng.pick(ALL_SCROLL_IDS), ctx.rng),
      );
    }
    ctx.particles.spawnShockwave(cx, cy, 85, '#ffe066', 0.4);
    ctx.particles.spawnBurst(cx, cy, 28, '#ffd54f', 35, 130, 0.25, 0.65, 3);
    showBanner(
      ctx,
      'HERO PARTY VANQUISHED!',
      `${ctx.room.heroPartyName ?? 'ADVENTURERS'} SLAIN - CLAIM THEIR SPOILS!`,
      '#ffe066',
      3.2,
    );
  } else if (ctx.room.type === 'combat') {
    const dropChance = Math.min(0.54, 0.36 + ctx.player.stats.luck * 0.015);
    if (ctx.rng.chance(dropChance)) {
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      const roll = ctx.rng.next();
      if (roll < 0.38) {
        ctx.room.pickups.push(makePickup('tooth', cx, cy, 0, 0, undefined, undefined, ctx.rng));
      } else if (roll < 0.6) {
        ctx.room.pickups.push(
          makePickup(ctx.rng.chance(0.25) ? 'red_heart' : 'half_heart', cx, cy, 0, 0, undefined, undefined, ctx.rng),
        );
      } else if (roll < 0.76) {
        ctx.room.pickups.push(makePickup('key', cx, cy, 0, 0, undefined, undefined, ctx.rng));
      } else if (roll < 0.88) {
        ctx.room.pickups.push(makePickup('bomb', cx, cy, 0, 0, undefined, undefined, ctx.rng));
      } else if (roll < 0.96) {
        ctx.room.pickups.push(makePickup('scroll', cx, cy, 0, 0, undefined, ctx.rng.pick(ALL_SCROLL_IDS), ctx.rng));
      } else {
        ctx.room.pickups.push(
          makePickup(ctx.rng.chance(0.55) ? 'astral_heart' : 'bone_armor', cx, cy, 0, 0, undefined, undefined, ctx.rng),
        );
      }
    }
  }
}

/** Interact with nearby Floor Scroll Swap, Altar of Grafting Machine, or Gaze Arena Challenge Idol (Press E) */
export function interactRoomFeature(ctx: CombatContext): boolean {
  const p = ctx.player;
  const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
  const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;

  // 0. Clean [E] Swap for Floor Scrolls & Runes
  let closestScrollIdx = -1;
  let closestScrollDist = 38;
  for (let i = 0; i < ctx.room.pickups.length; i++) {
    const pk = ctx.room.pickups[i];
    if (pk.kind !== 'scroll') continue;
    const d = dist(p.x, p.y, pk.x, pk.y);
    if (d < closestScrollDist) {
      closestScrollDist = d;
      closestScrollIdx = i;
    }
  }
  if (closestScrollIdx !== -1) {
    const pk = ctx.room.pickups[closestScrollIdx];
    if (pk.price && p.teeth < pk.price) {
      ctx.particles.spawnText(pk.x, pk.y - 14, `NEED ${pk.price}T`, '#ff7878', 0.8);
      return true;
    }
    if (pk.price) {
      p.teeth -= pk.price;
      pk.price = undefined;
    }
    const pickedScroll = pk.scrollId ?? ctx.rng.pick(ALL_SCROLL_IDS);
    const sDef = SCROLL_DEFINITIONS[pickedScroll];
    if (p.heldScroll) {
      pk.scrollId = p.heldScroll;
      pk.vx = 0;
      pk.vy = 0;
      p.heldScroll = pickedScroll;
      ctx.particles.spawnText(pk.x, pk.y - 14, `SWAPPED: ${sDef.shortName}`, sDef.color, 0.9);
    } else {
      p.heldScroll = pickedScroll;
      ctx.room.pickups.splice(closestScrollIdx, 1);
      ctx.particles.spawnText(pk.x, pk.y - 14, sDef.shortName, sDef.color, 0.9);
    }
    ctx.sound.playPickup(false);
    ctx.particles.spawnBurst(pk.x, pk.y, 8, sDef.color, 20, 65, 0.15, 0.35, 2);
    showBanner(ctx, sDef.name.toUpperCase(), `${sDef.description} [PRESS F]`, sDef.color, 2.3);
    return true;
  }

  // 0.5. Locked Treasure Chests ([E] Unlock with 1 Key — Treasure OR Ambush Mimic!)
  let closestChestIdx = -1;
  let closestChestDist = 38;
  for (let i = 0; i < ctx.room.chests.length; i++) {
    const ch = ctx.room.chests[i];
    if (ch.opened) continue;
    const d = dist(p.x, p.y, ch.x, ch.y);
    if (d < closestChestDist) {
      closestChestDist = d;
      closestChestIdx = i;
    }
  }
  if (closestChestIdx !== -1) {
    const ch = ctx.room.chests[closestChestIdx];
    if (ch.locked && p.keys <= 0) {
      ctx.sound.playHit(false);
      ctx.particles.spawnText(ch.x, ch.y - 18, 'NEED 1 KEY', '#ff7878', 0.85);
      return true;
    }
    if (ch.locked) {
      p.keys -= 1;
    }

    if (ch.isMimic) {
      // AMBUSH! Chest snaps open into a hostile Mimic predator and locks the chamber!
      ctx.room.chests.splice(closestChestIdx, 1);
      const mimic = spawnEnemy('chest_mimic', ch.x, ch.y, ctx.floor.level, 'none', ctx.rng);
      mimic.spawnTimer = 0.48;
      mimic.isGildedMimic = ch.tier === 'gilded';
      if (ch.tier === 'gilded') {
        mimic.maxHp = Math.round(mimic.maxHp * 1.25);
        mimic.hp = mimic.maxHp;
        mimic.name = 'Gilded Mimic';
      }
      ctx.room.enemies.push(mimic);
      if (ctx.room.cleared) {
        ctx.room.clearRewardGiven = true;
      }
      ctx.room.cleared = false;
      syncRoomDoorStates(ctx.room, ctx.floor.rooms);
      ctx.sound.playBossTelegraph('charge');
      ctx.shake = Math.max(ctx.shake, 6);
      ctx.particles.spawnShockwave(ch.x, ch.y, 46, '#ff4757', 0.28);
      ctx.particles.spawnBurst(
        ch.x,
        ch.y,
        18,
        ch.tier === 'gilded' ? '#ffe066' : '#ff596c',
        35,
        120,
        0.18,
        0.45,
        2,
      );
      showBanner(
        ctx,
        "IT'S A MIMIC!",
        ch.tier === 'gilded' ? 'THE GILDED CHEST SNAPS TO LIFE!' : 'THE LOCKED CHEST SNAPS TO LIFE!',
        '#ff596c',
        2.2,
      );
      return true;
    }

    // Genuine Locked Chest Treasure!
    ch.opened = true;
    ch.locked = false;
    ctx.sound.playPickup(true);
    ctx.particles.spawnShockwave(ch.x, ch.y, 42, ch.tier === 'gilded' ? '#ffe066' : '#c7c2d9', 0.26);
    ctx.particles.spawnBurst(
      ch.x,
      ch.y - 4,
      16,
      ch.tier === 'gilded' ? '#ffe066' : '#e6d39c',
      25,
      95,
      0.16,
      0.4,
      2,
    );

    // Pop any spawned pedestal onto the far side of the chest so player can inspect or reroll it!
    const pedY = clamp(
      p.y < ch.y ? ch.y + 22 : ch.y - 20,
      ROOM_OFFSET_Y + 26,
      ROOM_OFFSET_Y + ROOM_INNER_H - 22,
    );

    if (ch.tier === 'gilded') {
      if (ctx.rng.chance(0.45)) {
        const unseenLenses = ALL_CENTRAL_LENS_IDS.filter(
          (l) => !ctx.lootPool.seenLenses.has(l),
        );
        if (unseenLenses.length > 0 && ctx.rng.chance(0.15)) {
          const lensId = ctx.rng.pick(unseenLenses);
          ctx.lootPool.seenLenses.add(lensId);
          ctx.room.pedestals.push(makePedestal(ch.x, pedY, 'lens', lensId, undefined, undefined, ctx.rng));
          showBanner(ctx, 'GILDED VAULT!', 'CENTRAL EYE LENS UNCOVERED!', '#ffe066', 2.2);
        } else if (ctx.rng.chance(0.45)) {
          const eyeId = pickEyeFromPool(ctx.rng, ctx.lootPool, true);
          ctx.room.pedestals.push(makePedestal(ch.x, pedY, 'eye', eyeId, undefined, undefined, ctx.rng));
          showBanner(ctx, 'GILDED VAULT!', 'RARE OCULAR EYE UNCOVERED!', '#ffe066', 2.2);
        } else {
          const relicId = pickRelicFromPool(ctx.rng, ctx.lootPool, false);
          ctx.room.pedestals.push(makePedestal(ch.x, pedY, 'relic', relicId, undefined, undefined, ctx.rng));
          showBanner(ctx, 'GILDED VAULT!', 'ANCIENT RELIC UNCOVERED!', '#ffe066', 2.2);
        }
      } else {
        ctx.room.pickups.push(
          makePickup(ctx.rng.chance(0.55) ? 'astral_heart' : 'bone_armor', ch.x - 14, ch.y + 6, -22, 10, undefined, undefined, ctx.rng),
          makePickup('scroll', ch.x + 14, ch.y - 8, 22, -16, undefined, ctx.rng.pick(ALL_SCROLL_IDS), ctx.rng),
        );
        for (let t = 0; t < 2; t++) {
          ctx.room.pickups.push(
            makePickup('tooth', ch.x, ch.y, ctx.rng.range(-30, 30), ctx.rng.range(-24, 24), undefined, undefined, ctx.rng),
          );
        }
        showBanner(ctx, 'ROYAL HOARD!', 'SCROLL, DEFENSE & TEETH!', '#ffe066', 2.2);
      }
    } else {
      const roll = ctx.rng.next();
      if (roll < 0.18) {
        if (ctx.rng.chance(0.45)) {
          const eyeId = pickEyeFromPool(ctx.rng, ctx.lootPool, true);
          ctx.room.pedestals.push(makePedestal(ch.x, pedY, 'eye', eyeId, undefined, undefined, ctx.rng));
        } else {
          const relicId = pickRelicFromPool(ctx.rng, ctx.lootPool, false);
          ctx.room.pedestals.push(makePedestal(ch.x, pedY, 'relic', relicId, undefined, undefined, ctx.rng));
        }
        showBanner(ctx, 'IRON CHEST!', 'OCULAR UPGRADE UNCOVERED!', '#d8d2e6', 2.0);
      } else if (roll < 0.6) {
        ctx.room.pickups.push(
          makePickup('scroll', ch.x - 10, ch.y - 6, -18, -16, undefined, ctx.rng.pick(ALL_SCROLL_IDS), ctx.rng),
        );
        if (ctx.rng.chance(0.45)) {
          ctx.room.pickups.push(
            makePickup(ctx.rng.chance(0.5) ? 'bomb' : 'half_heart', ch.x + 12, ch.y - 6, 18, -14, undefined, undefined, ctx.rng),
          );
        }
        const teethCount = ctx.rng.chance(0.5) ? 2 : 1;
        for (let t = 0; t < teethCount; t++) {
          ctx.room.pickups.push(
            makePickup('tooth', ch.x, ch.y, ctx.rng.range(-28, 28), ctx.rng.range(-22, 22), undefined, undefined, ctx.rng),
          );
        }
        ctx.particles.spawnText(ch.x, ch.y - 18, 'CHEST STASH!', '#ffe073', 0.9);
      } else {
        const cachePick = ctx.rng.chance(0.5)
          ? ctx.rng.chance(0.45)
            ? 'red_heart'
            : 'half_heart'
          : ctx.rng.chance(0.55)
            ? 'astral_heart'
            : 'bone_armor';
        ctx.room.pickups.push(makePickup(cachePick, ch.x, ch.y - 8, 0, -20, undefined, undefined, ctx.rng));
        const teethCount = ctx.rng.chance(0.5) ? 2 : 1;
        for (let t = 0; t < teethCount; t++) {
          ctx.room.pickups.push(
            makePickup('tooth', ch.x, ch.y, ctx.rng.range(-26, 26), ctx.rng.range(-20, 20), undefined, undefined, ctx.rng),
          );
        }
        ctx.particles.spawnText(ch.x, ch.y - 18, 'SUPPLY CACHE!', '#8ce8ff', 0.9);
      }
    }
    return true;
  }

  // 1. Gaze Challenge Arena Idol
  if (ctx.room.arena && !ctx.room.arena.active && !ctx.room.arena.completed) {
    if (dist(p.x, p.y, cx, cy) <= 38) {
      ctx.room.arena.active = true;
      ctx.room.arena.wave = 1;
      ctx.room.arena.waveDelayTimer = 0;
      ctx.room.cleared = false;
      syncRoomDoorStates(ctx.room, ctx.floor.rooms);
      spawnArenaWave(ctx, 1);
      return true;
    }
  }

  // 2. Altar of Grafting Interactive Machines
  for (const m of ctx.room.machines) {
    if (m.usesLeft <= 0 || m.cooldown > 0) continue;
    if (dist(p.x, p.y, m.x, m.y) > 34) continue;

    if (m.kind === 'reroll') {
      const cost = m.costTeeth ?? 7;
      if (p.teeth < cost) {
        ctx.particles.spawnText(m.x, m.y - 18, `NEED ${cost} TEETH`, '#ff7878', 0.8);
        return true;
      }
      const filledIndices = p.slots.map((s, idx) => (s ? idx : -1)).filter((idx) => idx !== -1);
      if (filledIndices.length === 0) return true;

      p.teeth -= cost;
      m.usesLeft -= 1;
      m.cooldown = 0.5;
      const targetSlot = ctx.rng.pick(filledIndices);
      const oldEye = p.slots[targetSlot]!;
      const newEyeId = pickEyeFromPool(ctx.rng, ctx.lootPool, true);
      p.slots[targetSlot] = {
        ...oldEye,
        id: newEyeId,
        graftFlash: 1.2,
      };
      p.synergies = evaluateSynergies(p.slots);
      ctx.sound.playAltarUse('reroll');
      ctx.particles.spawnShockwave(m.x, m.y, 44, '#c77dff', 0.3);
      const def = EYE_DEFINITIONS[newEyeId];
      showBanner(ctx, `TRANSMUTED: ${def.name}`, `SLOT ${targetSlot + 1} REFORGED`, def.color, 2.5, 'eye', newEyeId);
      return true;
    }

    if (m.kind === 'fusion') {
      const cost = m.costTeeth ?? 14;
      if (p.teeth < cost) {
        ctx.particles.spawnText(m.x, m.y - 18, `NEED ${cost} TEETH`, '#ff7878', 0.8);
        return true;
      }
      const upgradable = p.slots.filter((s): s is NonNullable<typeof s> => s !== null && s.tier < 3);
      if (upgradable.length === 0) {
        ctx.particles.spawnText(m.x, m.y - 18, 'ALL EYES MAX TIER!', '#ffe073', 0.8);
        return true;
      }
      upgradable.sort((a, b) => a.tier - b.tier);
      const target = upgradable[0];
      p.teeth -= cost;
      m.usesLeft -= 1;
      m.cooldown = 0.5;
      target.tier = (target.tier + 1) as 1 | 2 | 3;
      target.graftFlash = 1.4;
      const def = EYE_DEFINITIONS[target.id];
      ctx.sound.playAltarUse('fusion');
      ctx.shake = Math.max(ctx.shake, 4);
      ctx.particles.spawnShockwave(m.x, m.y, 52, '#ffe066', 0.32);
      showBanner(
        ctx,
        `AWAKENED: ${def.tierNames[target.tier - 1]}`,
        `FUSED TO TIER ${target.tier}!`,
        def.color,
        2.6,
        'eye',
        target.id,
      );
      return true;
    }

    if (m.kind === 'blood_bowl') {
      if (p.redHp <= 1) {
        ctx.particles.spawnText(m.x, m.y - 18, 'TOO WEAK TO BLEED', '#ff6373', 0.8);
        return true;
      }
      p.redHp -= 1;
      m.usesLeft -= 1;
      m.cooldown = 0.55;
      ctx.sound.playAltarUse('blood_bowl');
      ctx.particles.spawnBurst(m.x, m.y - 4, 12, '#e0283c', 30, 95, 0.2, 0.45, 2);

      const roll = ctx.rng.next();
      if (roll < 0.55) {
        const count = ctx.rng.chance(0.45) ? 3 : 2;
        for (let t = 0; t < count; t++) {
          ctx.room.pickups.push(
            makePickup('tooth', m.x, m.y + 18, ctx.rng.range(-28, 28), 32, undefined, undefined, ctx.rng),
          );
        }
        ctx.particles.spawnText(m.x, m.y - 18, `+${count} TEETH!`, '#ffe073', 0.85);
      } else if (roll < 0.82) {
        ctx.room.pickups.push(
          makePickup('scroll', m.x, m.y + 18, ctx.rng.range(-25, 25), 35, undefined, ctx.rng.pick(ALL_SCROLL_IDS), ctx.rng),
        );
        ctx.particles.spawnText(m.x, m.y - 18, 'SCROLL GIFTED!', '#d8a6ff', 0.85);
      } else {
        ctx.room.pickups.push(
          makePickup('bone_armor', m.x, m.y + 18, ctx.rng.range(-25, 25), 35, undefined, undefined, ctx.rng),
        );
        ctx.particles.spawnText(m.x, m.y - 18, 'BONE BOON!', '#f0e6d2', 0.85);
      }
      return true;
    }
  }

  return false;
}

/** Casts the player's currently held single-use Scroll or Rune (Press F) */
export function useHeldScroll(ctx: CombatContext): boolean {
  const p = ctx.player;
  const scrollId = p.heldScroll;
  if (!scrollId) return false;

  // Scroll of Metamorphosis ONLY rerolls existing untaken pedestals — NEVER spawns a free pedestal out of thin air!
  if (scrollId === 'scroll_metamorphosis') {
    const activePedestals = ctx.room.pedestals.filter((ped) => !ped.taken);
    if (activePedestals.length === 0) {
      ctx.particles.spawnText(p.x, p.y - 18, 'NO PEDESTAL TO REROLL!', '#d8a6ff', 0.95);
      return false;
    }
  }

  const def = SCROLL_DEFINITIONS[scrollId];
  p.heldScroll = null;
  ctx.sound.playScrollCast();
  ctx.shake = Math.max(ctx.shake, 4);
  ctx.particles.spawnShockwave(p.x, p.y - 8, 72, def.color, 0.35);
  showBanner(ctx, def.name.toUpperCase(), def.description, def.color, 2.5);

  switch (scrollId) {
    case 'scroll_all_seeing': {
      ctx.floor.mapRevealed = true;
      for (const rm of ctx.floor.rooms.values()) {
        for (const door of Object.values(rm.doors)) {
          if (door && door.secretHidden) {
            door.secretHidden = false;
            door.locked = false;
          }
        }
        syncRoomDoorStates(rm, ctx.floor.rooms);
      }
      break;
    }
    case 'scroll_metamorphosis': {
      for (const ped of ctx.room.pedestals) {
        if (ped.taken) continue;
        const prevId = ped.itemId;
        if (ped.itemType === 'eye') {
          let nextEye = pickEyeFromPool(ctx.rng, ctx.lootPool, true);
          for (let tries = 0; tries < 4 && nextEye === prevId; tries++) {
            nextEye = pickEyeFromPool(ctx.rng, ctx.lootPool, false);
          }
          ped.itemId = nextEye;
        } else if (ped.itemType === 'relic') {
          let nextRelic = pickRelicFromPool(ctx.rng, ctx.lootPool, false);
          for (let tries = 0; tries < 4 && nextRelic === prevId; tries++) {
            nextRelic = pickRelicFromPool(ctx.rng, ctx.lootPool, false);
          }
          ped.itemId = nextRelic;
        } else {
          const lenses: CentralLensId[] = (['antimagic', 'gorgon', 'prism'] as CentralLensId[]).filter((l) => l !== prevId);
          ped.itemId = ctx.rng.pick(lenses);
        }
        ctx.particles.spawnShockwave(ped.x, ped.y - 12, 34, '#d896ff', 0.3);
        ctx.particles.spawnText(ped.x, ped.y - 22, 'REROLLED!', '#e0a6ff', 0.8);
      }
      break;
    }
    case 'scroll_stone': {
      for (const e of ctx.room.enemies) {
        if (e.hp <= 0) continue;
        e.petrifiedTimer = e.isBoss ? 1.8 : 4.6;
        e.calcify = 100;
        ctx.particles.spawnShockwave(e.x, e.y, 26, '#e6dfd0', 0.25);
      }
      break;
    }
    case 'scroll_blink': {
      p.invulnTimer = Math.max(p.invulnTimer, 1.4);
      ctx.onTeleportBlink();
      break;
    }
    case 'scroll_pack': {
      grantCentralCharge(p, 1);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const pr = spawnPlayerProjectile(
          ctx,
          p.x,
          p.y - 8,
          a,
          215,
          16 * getEffectiveDamageMult(p),
          '#ff708d',
          '#ffffff',
          1.55,
          'hive',
          2,
          1,
          false,
          45,
        );
        pr.homing = true;
        pr.isGazerSummon = true;
        pr.radius = 4.6;
      }
      break;
    }
    case 'scroll_transmute': {
      p.teeth += 3;
      for (let r = 0; r < ROOM_ROWS; r++) {
        for (let c = 0; c < ROOM_COLS; c++) {
          const t = ctx.room.tiles[r][c];
          if (t === 'urn' || t === 'cracked_rock' || t === 'barrel') {
            ctx.room.tiles[r][c] = 'floor';
            const tx = ROOM_OFFSET_X + c * TILE_SIZE + TILE_SIZE / 2;
            const ty = ROOM_OFFSET_Y + r * TILE_SIZE + TILE_SIZE / 2;
            if (ctx.rng.chance(0.7)) {
              ctx.room.pickups.push(makePickup('tooth', tx, ty, 0, 0, undefined, undefined, ctx.rng));
            }
            ctx.particles.spawnBurst(tx, ty, 8, '#ffe066', 25, 80, 0.2, 0.4, 2);
          }
        }
      }
      break;
    }
  }
  return true;
}

export function updatePickupsAndPedestals(ctx: CombatContext, dt: number): void {
  const p = ctx.player;

  // Pickups
  for (let i = ctx.room.pickups.length - 1; i >= 0; i--) {
    const pk = ctx.room.pickups[i];
    pk.bobPhase += dt * 4;
    pk.x = clamp(pk.x + pk.vx * dt, ROOM_OFFSET_X + 12, ROOM_OFFSET_X + ROOM_INNER_W - 12);
    pk.y = clamp(pk.y + pk.vy * dt, ROOM_OFFSET_Y + 12, ROOM_OFFSET_Y + ROOM_INNER_H - 12);
    pk.vx *= 0.88;
    pk.vy *= 0.88;

    const d = dist(p.x, p.y, pk.x, pk.y);
    const scrollNeedsSwap = pk.kind === 'scroll' && p.heldScroll !== null;

    if (!pk.price && !scrollNeedsSwap && d < 38 && d > 4) {
      const a = angleBetween(pk.x, pk.y, p.x, p.y);
      pk.x += Math.cos(a) * 65 * dt;
      pk.y += Math.sin(a) * 65 * dt;
    }

    if (!scrollNeedsSwap && d <= p.radius + 10) {
      if (pk.price && p.teeth < pk.price) continue;

      let collected = true;
      switch (pk.kind) {
        case 'red_heart':
          if (p.redHp >= p.maxRedHp) {
            collected = false;
          } else {
            p.redHp = Math.min(p.maxRedHp, p.redHp + 2);
            ctx.particles.spawnText(pk.x, pk.y - 10, '+1 HEART', '#ff6363', 0.7);
          }
          break;
        case 'half_heart':
          if (p.redHp >= p.maxRedHp) {
            collected = false;
          } else {
            p.redHp = Math.min(p.maxRedHp, p.redHp + 1);
            ctx.particles.spawnText(pk.x, pk.y - 10, '+HALF', '#ff6363', 0.7);
          }
          break;
        case 'astral_heart':
          p.astralHp = Math.min(12, p.astralHp + 2);
          ctx.particles.spawnText(pk.x, pk.y - 10, '+ASTRAL', '#63e3ff', 0.75);
          break;
        case 'bone_armor':
          p.boneArmor = Math.min(6, p.boneArmor + 1);
          ctx.particles.spawnText(pk.x, pk.y - 10, '+ARMOR', '#f0e6d2', 0.75);
          break;
        case 'tooth':
          p.teeth += 1;
          ctx.particles.spawnText(pk.x, pk.y - 10, '+1 TOOTH', '#ffd559', 0.65);
          break;
        case 'tooth_pile':
          p.teeth += 5;
          ctx.particles.spawnText(pk.x, pk.y - 10, '+5 TEETH', '#ffd559', 0.75);
          break;
        case 'key':
          p.keys += 1;
          ctx.particles.spawnText(pk.x, pk.y - 10, '+1 KEY', '#ffe98c', 0.7);
          break;
        case 'bomb':
          p.bombs += 1;
          ctx.particles.spawnText(pk.x, pk.y - 10, '+1 BOMB', '#ffb366', 0.7);
          break;
        case 'charge_mote':
          grantCentralCharge(p, 1);
          ctx.particles.spawnText(pk.x, pk.y - 10, '+CHARGE', '#ffe082', 0.7);
          break;
        case 'scroll': {
          const pickedScroll = pk.scrollId ?? ctx.rng.pick(ALL_SCROLL_IDS);
          const sDef = SCROLL_DEFINITIONS[pickedScroll];
          p.heldScroll = pickedScroll;
          ctx.particles.spawnText(pk.x, pk.y - 12, sDef.shortName, sDef.color, 0.9);
          showBanner(ctx, sDef.name.toUpperCase(), `${sDef.description} [PRESS F]`, sDef.color, 2.3);
          break;
        }
      }

      if (collected) {
        if (pk.price) p.teeth -= pk.price;
        ctx.sound.playPickup(false);
        ctx.particles.spawnBurst(pk.x, pk.y, 6, '#ffe89c', 20, 60, 0.15, 0.3, 2);
        ctx.room.pickups.splice(i, 1);
      }
    }
  }

  // Pedestals (Eyes, Passive Relics, Central Eye Lenses)
  for (const ped of ctx.room.pedestals) {
    if (ped.taken) continue;
    ped.bobPhase += dt * 3.4;

    if (dist(p.x, p.y, ped.x, ped.y) <= p.radius + 14) {
      if (ped.priceTeeth && p.teeth < ped.priceTeeth) continue;
      if (ped.priceHearts) {
        if (p.maxRedHp < ped.priceHearts) continue;
        if (p.maxRedHp - ped.priceHearts <= 0 && p.astralHp <= 0) continue;
        p.maxRedHp -= ped.priceHearts;
        p.redHp = Math.min(p.redHp, p.maxRedHp);
      }
      if (ped.priceTeeth) p.teeth -= ped.priceTeeth;

      ped.taken = true;
      ctx.sound.playPickup(true);
      ctx.shake = Math.max(ctx.shake, 3.5);

      if (ped.itemType === 'eye') {
        const eyeId = ped.itemId as EyeId;
        const res = acquireEye(p, eyeId);
        const def = EYE_DEFINITIONS[eyeId];
        ctx.particles.spawnShockwave(p.x, p.y - 6, 60, def.color, 0.35);
        ctx.particles.spawnBurst(ped.x, ped.y - 8, 20, def.color, 35, 110, 0.25, 0.55, 2);
        const synCount = p.synergies.length;
        const sub = synCount > 0 ? `${def.archetype} | ${synCount} SYNERGY ACTIVE` : `${def.archetype} - TAB TO ARRANGE`;
        showBanner(ctx, res.title, sub, def.color, 2.9, 'eye', eyeId);
      } else if (ped.itemType === 'relic') {
        const relic = RELIC_BY_ID[ped.itemId];
        acquireRelic(p, ped.itemId);
        ctx.particles.spawnShockwave(p.x, p.y - 6, 56, relic?.color ?? '#c77dff', 0.35);
        showBanner(
          ctx,
          relic?.name ?? ped.itemId,
          relic?.subtitle ?? 'OCULAR GRAFT ACQUIRED',
          relic?.color ?? '#d8a6ff',
          3.1,
          'relic',
          ped.itemId,
        );
      } else if (ped.itemType === 'lens') {
        const lensId = ped.itemId as CentralLensId;
        const lens = CENTRAL_LENSES[lensId];
        equipCentralLens(p, lensId);
        ctx.particles.spawnShockwave(p.x, p.y - 6, 66, lens.color, 0.4);
        showBanner(ctx, `LENS: ${lens.name}`, lens.description, lens.color, 3.2, 'lens', lensId);
      }
    }
  }

  // Trapdoor descent (Boss room)
  if (ctx.room.trapdoorOpen) {
    const tx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
    const ty = ROOM_OFFSET_Y + 46;
    if (dist(p.x, p.y, tx, ty) < 16) {
      ctx.onDescendFloor();
    }
  }

  // Pact Portal (Boss room)
  if (ctx.room.pactPortalOpen) {
    const px = ROOM_OFFSET_X + ROOM_INNER_W / 2 + 78;
    const py = ROOM_OFFSET_Y + 46;
    if (dist(p.x, p.y, px, py) < 16) {
      ctx.onEnterPactRoom();
    }
  }
}
