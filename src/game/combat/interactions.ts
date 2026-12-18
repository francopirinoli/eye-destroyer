import { getSecretPortalPos } from '../../art/doors';
import { spawnEnemy } from '../../content/enemies';
import { ALL_CENTRAL_LENS_IDS, CENTRAL_LENSES, EYE_DEFINITIONS, evaluateSynergies } from '../../content/eyes';
import { RELIC_BY_ID } from '../../content/relics';
import { SCROLL_DEFINITIONS } from '../../content/scrolls';
import { angleBetween, clamp, dist, pointToSegmentDistSq } from '../../engine/math';
import {
  acquireEye,
  acquireRelic,
  equipCentralLens,
  getAstralBeaconPulse,
  getConduitPairs,
  getConduitPhase,
  getEffectiveDamageMult,
  getEffectiveDashMaxCharges,
  getEffectiveShopPrice,
  getToggleSpikePhase,
  getVigilanceSweepAngle,
  getWarpSigilPairs,
  grantCentralCharge,
  needsEyeSocketSwap,
  replaceEyeInSlot,
  reportWheelProgression,
} from '../beholder';
import { spinOcularSlot, tickSlotMachines } from '../casino';
import { snapTentaclesToPlayer } from '../tentacles';
import {
  getFloorEnemyPool,
  makeChest,
  makePedestal,
  makePickup,
  pickEyeFromPool,
  pickLensFromPool,
  pickRelicFromPool,
  pickScrollFromPool,
  populateShopMerchandise,
  syncRoomDoorStates,
} from '../dungeon';
import { progression } from '../progression';
import {
  AltarMachine,
  CentralLensId,
  EyeId,
  MAX_FLOOR_LEVEL,
  Pedestal,
  ROOM_COLS,
  ROOM_INNER_H,
  ROOM_INNER_W,
  ROOM_OFFSET_X,
  ROOM_OFFSET_Y,
  ROOM_ROWS,
  TILE_SIZE,
} from '../types';
import { applyCalcifyOrPetrify, damageEnemy, hitPlayer, openSarcophagus, raycastBeam } from './damage';
import { spawnFriendlyMinion } from './minions';
import { fireEnemyBolt, getTileAtWorld, spawnPlayerProjectile } from './projectiles';
import { CombatContext, showBanner } from './types';

export function spawnArenaWave(ctx: CombatContext, wave: number): void {
  const hard = Boolean(ctx.floor.hardMode);
  const pool = getFloorEnemyPool(Math.min(MAX_FLOOR_LEVEL, ctx.floor.level + (wave === 3 ? 1 : 0)));
  const count = 2 + wave + ctx.floor.level + (hard ? 1 : 0);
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
    const enemy = spawnEnemy(ctx.rng.pick(pool), sx, sy, ctx.floor.level, undefined, ctx.rng, hard);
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

  // Cooldown altar machines & tick Ocular Slot Machine reel animations (payout strictly after all 3 reels lock!)
  for (const m of room.machines) {
    m.cooldown = Math.max(0, m.cooldown - dt);
  }
  tickSlotMachines(ctx, dt);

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
            damagePerSec: 14,
            fromPlayer: false,
            neutral: true,
            tickTimer: 0.3,
          });
          // Direct vertical magma geyser blast hurts BOTH enemies AND player (even levitating Beholders!)
          if (dist(vx, vy, ctx.player.x, ctx.player.y) <= 32 + ctx.player.radius) {
            hitPlayer(ctx, 1);
          }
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

  // v6.0 Black Loch Thermal Bubble Vents (`bubble_vent`): periodically erupt buoyant upwelling geysers!
  if (!room.cleared && hasActiveEnemy) {
    const bVents: [number, number][] = [];
    for (let r = 0; r < ROOM_ROWS; r++) {
      for (let c = 0; c < ROOM_COLS; c++) {
        if (room.tiles[r][c] === 'bubble_vent') bVents.push([c, r]);
      }
    }
    if (bVents.length > 0) {
      room.bubbleVentTimer = (room.bubbleVentTimer ?? 2.6) - dt;
      if (room.bubbleVentTimer <= 0) {
        room.bubbleVentTimer = 3.4;
        ctx.sound.playPickup(false);
        for (const [vc, vr] of bVents) {
          const vx = ROOM_OFFSET_X + vc * TILE_SIZE + TILE_SIZE / 2;
          const vy = ROOM_OFFSET_Y + vr * TILE_SIZE + TILE_SIZE / 2;
          ctx.particles.spawnShockwave(vx, vy, 38, '#4af5d8', 0.34);
          ctx.particles.spawnBurst(vx, vy, 12, '#9cfaff', 22, 92, 0.22, 0.55, 2);
          // Buoyant shock pushes nearby enemies & deflects bullets outward!
          for (const e of room.enemies) {
            if (e.hp <= 0 || e.spawnTimer > 0 || e.submergeTimer > 0) continue;
            const d = dist(vx, vy, e.x, e.y);
            if (d <= 44 + e.radius) {
              const pushA = angleBetween(vx, vy, e.x, e.y);
              if (!e.isBoss && e.kind !== 'loch_sluice_pylon') {
                e.vx += Math.cos(pushA) * 145;
                e.vy += Math.sin(pushA) * 145;
              }
              if (e.kind !== 'boss_aboleth') {
                damageEnemy(ctx, e, 14, '#78ffe0', pushA, 45, 'abyssal_ink');
              }
            }
          }
          // Gentle buoyant boost for the Beholder if hovering right over a thermal vent!
          const pd = dist(vx, vy, ctx.player.x, ctx.player.y);
          if (pd <= 36) {
            const pAng = pd > 2 ? angleBetween(vx, vy, ctx.player.x, ctx.player.y) : ctx.player.aimAngle;
            ctx.player.vx += Math.cos(pAng) * 105;
            ctx.player.vy += Math.sin(pAng) * 105;
          }
          for (const pr of ctx.projectiles) {
            if (!pr.fromPlayer && !pr.lobArc && dist(vx, vy, pr.x, pr.y) <= 40) {
              const defA = angleBetween(vx, vy, pr.x, pr.y);
              const spd = Math.hypot(pr.vx, pr.vy);
              pr.vx = Math.cos(defA) * spd;
              pr.vy = Math.sin(defA) * spd;
            }
          }
        }
      }
    }
  } else {
    room.bubbleVentTimer = 2.4;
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
      progression.recordEvent({ type: 'arena_cleared' });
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
  // Adrenaline Iris Relic: flawless room clears stack +8% Blink Rate & +4% Speed for the floor (up to 5x)!
  if (ctx.player.stats.adrenalineOptic && !ctx.player.tookDamageInRoom && ctx.room.type !== 'start') {
    const prev = ctx.player.adrenalineStacks ?? 0;
    if (prev < 5) {
      ctx.player.adrenalineStacks = prev + 1;
      ctx.particles.spawnText(ctx.player.x, ctx.player.y - 34, `ADRENALINE X${ctx.player.adrenalineStacks}!`, '#ff6b6b', 0.95);
      ctx.sound.playSynergyProc();
    }
  }

  // High-Score Monocle (Arcade Relic): flawless room clears stack +4% Ocular Power (up to +32%) & award +2 Gold Teeth!
  if (ctx.player.stats.highscoreMonocle && !ctx.player.tookDamageInRoom && ctx.room.type !== 'start') {
    const prev = ctx.player.highscoreStacks ?? 0;
    if (prev < 8) {
      ctx.player.highscoreStacks = prev + 1;
    }
    ctx.player.teeth += 2;
    progression.recordEvent({ type: 'teeth_updated', teeth: ctx.player.teeth });
    ctx.particles.spawnText(ctx.player.x, ctx.player.y - 44, `HI-SCORE +2T (X${ctx.player.highscoreStacks})!`, '#6ef0d4', 1.0);
  }

  if (ctx.room.type === 'hero_party') {
    progression.recordEvent({ type: 'hero_party_slain', variantId: ctx.player.variantId });
    ctx.player.guildSeals = (ctx.player.guildSeals ?? 0) + 1;
    ctx.player.runPartiesSlain = (ctx.player.runPartiesSlain ?? 0) + 1;
    ctx.player.lastSlainCompanyName = ctx.room.heroPartyName ?? 'GUILD SQUAD';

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
    for (let t = 0; t < 2; t++) {
      ctx.room.pickups.push(
        makePickup('tooth', cx - 22 + t * 24, cy + 32, ctx.rng.range(-12, 12), 8, undefined, undefined, ctx.rng),
      );
    }
    if (ctx.rng.chance(0.5)) {
      ctx.room.pickups.push(
        ctx.rng.chance(0.5)
          ? makePickup('half_heart', cx + 34, cy + 32, 0, 0, undefined, undefined, ctx.rng)
          : makePickup('scroll', cx + 34, cy + 32, 0, 0, undefined, pickScrollFromPool(ctx.rng), ctx.rng),
      );
    }
    ctx.particles.spawnShockwave(cx, cy, 85, '#ffe066', 0.4);
    ctx.particles.spawnBurst(cx, cy, 28, '#ffd54f', 35, 130, 0.25, 0.65, 3);
    ctx.particles.spawnText(cx, cy - 26, `+1 GUILD SEAL (${ctx.player.guildSeals}/2)!`, '#ffe066', 1.5);
    const sealSub =
      ctx.player.guildSeals >= 2
        ? `${ctx.room.heroPartyName ?? 'SQUAD'} SLAIN · 2+ SEALS READY FOR GUILDHALL!`
        : `${ctx.room.heroPartyName ?? 'SQUAD'} SLAIN · GUILD SEAL #${ctx.player.guildSeals} CLAIMED (NEED 2)`;
    showBanner(ctx, 'HERO PARTY VANQUISHED!', sealSub, '#ffe066', 3.4);
  } else if (ctx.room.type === 'secret_combat') {
    const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
    const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
    const variant = ctx.room.secretCombatVariant ?? 'apex_miniboss';
    ctx.sound.playPickup(true);
    ctx.particles.spawnShockwave(cx, cy, 92, '#ff6373', 0.42);
    ctx.particles.spawnBurst(cx, cy, 30, '#ffe066', 35, 135, 0.25, 0.65, 3);

    if (variant === 'apex_miniboss') {
      ctx.room.pedestals.push(
        makePedestal(cx, cy - 6, 'relic', pickRelicFromPool(ctx.rng, ctx.lootPool, false), undefined, undefined, ctx.rng),
      );
      ctx.room.pickups.push(
        makePickup('tooth_pile', cx - 34, cy + 32, -10, 8, undefined, undefined, ctx.rng),
        makePickup('tooth_pile', cx + 34, cy + 32, 10, 8, undefined, undefined, ctx.rng),
        makePickup('half_heart', cx, cy + 44, 0, 12, undefined, undefined, ctx.rng),
      );
      showBanner(ctx, 'APEX MINIBOSS SLAIN!', 'ELITE RELIC & HOARD UNSEALED', '#ffe066', 3.2);
    } else if (variant === 'rogue_champion') {
      ctx.player.guildSeals = (ctx.player.guildSeals ?? 0) + 1;
      if (ctx.rng.chance(0.45)) {
        ctx.room.pedestals.push(
          makePedestal(cx, cy - 6, 'eye', pickEyeFromPool(ctx.rng, ctx.lootPool, true), undefined, undefined, ctx.rng),
        );
      } else {
        ctx.room.pedestals.push(
          makePedestal(cx, cy - 6, 'relic', pickRelicFromPool(ctx.rng, ctx.lootPool, false), undefined, undefined, ctx.rng),
        );
      }
      ctx.room.pickups.push(makePickup('tooth_pile', cx, cy + 34, 0, 10, undefined, undefined, ctx.rng));
      ctx.particles.spawnText(cx, cy - 28, `+1 GUILD SEAL (${ctx.player.guildSeals}/2)!`, '#ffe066', 1.4);
      showBanner(
        ctx,
        'BOUNTY CHAMPION VANQUISHED!',
        `+1 GUILD SEAL (${ctx.player.guildSeals}/2) & CHAMPION SPOILS`,
        '#78b4ff',
        3.3,
      );
    } else if (variant === 'mimic_nest') {
      ctx.room.pickups.push(
        makePickup('scroll', cx - 36, cy + 28, -12, 6, undefined, pickScrollFromPool(ctx.rng), ctx.rng),
        makePickup('astral_heart', cx + 36, cy + 28, 12, 6, undefined, undefined, ctx.rng),
        makePickup('tooth_pile', cx, cy + 40, 0, 10, undefined, undefined, ctx.rng),
      );
      showBanner(ctx, 'MIMIC BROOD EXTERMINATED!', 'GENUINE GILDED CHEST & BONUS SPOILS CLAIMABLE', '#ffd54f', 3.2);
    } else {
      ctx.room.pedestals.push(
        makePedestal(cx, cy - 6, 'eye', pickEyeFromPool(ctx.rng, ctx.lootPool, true), undefined, undefined, ctx.rng),
      );
      ctx.room.pickups.push(
        makePickup('tooth', cx - 26, cy + 34, -8, 8, undefined, undefined, ctx.rng),
        makePickup('tooth', cx + 26, cy + 34, 8, 8, undefined, undefined, ctx.rng),
      );
      showBanner(ctx, 'CURSED RELIQUARY CLEARED!', 'FREE OCULAR STALK UNSEALED', '#d699ff', 3.2);
    }
  } else if (ctx.room.type === 'combat') {
    if (!ctx.player.tookDamageInRoom) {
      ctx.player.flawlessRoomStreak = (ctx.player.flawlessRoomStreak ?? 0) + 1;
      progression.recordEvent({ type: 'flawless_room_streak', streak: ctx.player.flawlessRoomStreak });
    }
    if (ctx.floor.secretFloorId) {
      progression.recordEvent({ type: 'secret_floor_room_cleared' });
    }
    // v6.1 Active Sticky Teeth Curse countdown: wears off after 3 cleared combat rooms!
    if ((ctx.player.stickyTeethRooms ?? 0) > 0) {
      ctx.player.stickyTeethRooms = Math.max(0, (ctx.player.stickyTeethRooms ?? 0) - 1);
      if (ctx.player.stickyTeethRooms === 0) {
        ctx.particles.spawnText(ctx.player.x, ctx.player.y - 26, 'LOCH TAX CURSE LIFTED!', '#8cff9e', 1.1);
      } else {
        ctx.particles.spawnText(
          ctx.player.x,
          ctx.player.y - 26,
          `LOCH TAX: ${ctx.player.stickyTeethRooms} ROOM${ctx.player.stickyTeethRooms === 1 ? '' : 'S'} LEFT`,
          '#ff9c4d',
          0.95,
        );
      }
    }
    const dropChance = Math.min(0.46, 0.3 + ctx.player.stats.luck * 0.014);
    if (ctx.rng.chance(dropChance)) {
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      const roll = ctx.rng.next();
      if (roll < 0.28) {
        ctx.room.pickups.push(makePickup('tooth', cx, cy, 0, 0, undefined, undefined, ctx.rng));
      } else if (roll < 0.54) {
        ctx.room.pickups.push(
          makePickup(ctx.rng.chance(0.25) ? 'red_heart' : 'half_heart', cx, cy, 0, 0, undefined, undefined, ctx.rng),
        );
      } else if (roll < 0.72) {
        ctx.room.pickups.push(makePickup('key', cx, cy, 0, 0, undefined, undefined, ctx.rng));
      } else if (roll < 0.86) {
        ctx.room.pickups.push(makePickup('bomb', cx, cy, 0, 0, undefined, undefined, ctx.rng));
      } else if (roll < 0.95) {
        ctx.room.pickups.push(makePickup('scroll', cx, cy, 0, 0, undefined, pickScrollFromPool(ctx.rng), ctx.rng));
      } else {
        ctx.room.pickups.push(
          makePickup(ctx.rng.chance(0.55) ? 'astral_heart' : 'bone_armor', cx, cy, 0, 0, undefined, undefined, ctx.rng),
        );
      }
    }
  }
}

/** Interact with nearby Central Lens Swap, Floor Scroll Swap, Locked Chest, Altar Machine, or Arena Idol (Press E) */
export function interactRoomFeature(ctx: CombatContext): boolean {
  const p = ctx.player;
  const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
  const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;

  // -1. Explicit [E] Swap for Central Eye Lens Pedestals (preserves old lens on pedestal + per-lens charge!)
  let closestLensIdx = -1;
  let closestLensDist = 42;
  for (let i = 0; i < ctx.room.pedestals.length; i++) {
    const ped = ctx.room.pedestals[i];
    if (ped.taken || ped.itemType !== 'lens') continue;
    const d = dist(p.x, p.y, ped.x, ped.y);
    if (d < closestLensDist) {
      closestLensDist = d;
      closestLensIdx = i;
    }
  }
  if (closestLensIdx !== -1) {
    const ped = ctx.room.pedestals[closestLensIdx];
    const effLensPrice = ped.priceTeeth ? getEffectiveShopPrice(p, ped.priceTeeth) : undefined;
    if (effLensPrice && p.teeth < effLensPrice) {
      ctx.sound.playHit(false);
      ctx.particles.spawnText(ped.x, ped.y - 18, `NEED ${effLensPrice}T`, '#ff7878', 0.85);
      return true;
    }
    if (ped.priceHearts) {
      const pactToothCost = ped.priceHearts * 5;
      if (p.greedScale && p.teeth >= pactToothCost) {
        p.teeth -= pactToothCost;
        ped.priceHearts = undefined;
        p.runPactDeals += 1;
        progression.recordEvent({ type: 'pact_deal_taken', runPactDeals: p.runPactDeals, variantId: p.variantId });
        ctx.particles.spawnText(ped.x, ped.y - 26, `PAID ${pactToothCost}T PACT!`, '#ffd54f', 0.9);
      } else {
        if (p.maxRedHp < ped.priceHearts || (p.maxRedHp - ped.priceHearts <= 0 && p.astralHp <= 0)) {
          ctx.sound.playHit(false);
          ctx.particles.spawnText(
            ped.x,
            ped.y - 18,
            p.greedScale ? `NEED ${pactToothCost}T OR HEARTS` : 'NEED MORE HEARTS',
            '#ff7878',
            0.85,
          );
          return true;
        }
        p.maxRedHp -= ped.priceHearts;
        p.redHp = Math.min(p.redHp, p.maxRedHp);
        ped.priceHearts = undefined;
        p.runPactDeals += 1;
        progression.recordEvent({ type: 'pact_deal_taken', runPactDeals: p.runPactDeals, variantId: p.variantId });
      }
    }
    if (effLensPrice) {
      p.teeth -= effLensPrice;
      ped.priceTeeth = undefined;
      progression.recordEvent({ type: 'shop_purchase' });
    }

    const newLensId = ped.itemId as CentralLensId;
    const newLens = CENTRAL_LENSES[newLensId];
    const swap = equipCentralLens(p, newLensId, ped.storedCharge);

    // Drop previous Central Eye back onto the pedestal with its saved charge (prevents irreversible loss & charge exploits!)
    if (swap.prevLensId !== newLensId) {
      ped.itemId = swap.prevLensId;
      ped.storedCharge = swap.prevCharge;
      ped.taken = false;
    } else {
      ped.taken = true;
    }

    ctx.sound.playPickup(true);
    ctx.shake = Math.max(ctx.shake, 3.5);
    ctx.particles.spawnShockwave(p.x, p.y - 6, 66, newLens.color, 0.4);
    ctx.particles.spawnBurst(ped.x, ped.y - 8, 18, newLens.color, 30, 100, 0.2, 0.48, 2);
    ctx.particles.spawnText(ped.x, ped.y - 20, `SWAPPED: ${newLens.name.toUpperCase()}`, newLens.color, 0.95);
    showBanner(
      ctx,
      `CENTRAL EYE: ${newLens.name}`,
      `${newLens.description} (OLD LENS DROPPED ON PEDESTAL)`,
      newLens.color,
      3.2,
      'lens',
      newLensId,
    );
    return true;
  }

  // -0.5. Explicit [E] Socket Swap for Eye Pedestals when all 8 sockets are full (non-fusing Eye!)
  let closestEyeIdx = -1;
  let closestEyeDist = 44;
  for (let i = 0; i < ctx.room.pedestals.length; i++) {
    const ped = ctx.room.pedestals[i];
    if (ped.taken || ped.itemType !== 'eye') continue;
    if (!needsEyeSocketSwap(p, ped.itemId as EyeId)) continue;
    const d = dist(p.x, p.y, ped.x, ped.y);
    if (d < closestEyeDist) {
      closestEyeDist = d;
      closestEyeIdx = i;
    }
  }
  if (closestEyeIdx !== -1) {
    const ped = ctx.room.pedestals[closestEyeIdx];
    const effPrice = ped.priceTeeth ? getEffectiveShopPrice(p, ped.priceTeeth) : undefined;
    if (effPrice && p.teeth < effPrice) {
      ctx.sound.playHit(false);
      ctx.particles.spawnText(ped.x, ped.y - 18, `NEED ${effPrice}T`, '#ff7878', 0.85);
      return true;
    }
    if (ped.priceHearts) {
      const pactToothCost = ped.priceHearts * 5;
      const canGoldPact = p.greedScale && p.teeth >= pactToothCost;
      const canBloodPact = p.maxRedHp >= ped.priceHearts && (p.maxRedHp - ped.priceHearts > 0 || p.astralHp > 0);
      if (!canGoldPact && !canBloodPact) {
        ctx.sound.playHit(false);
        ctx.particles.spawnText(
          ped.x,
          ped.y - 18,
          p.greedScale ? `NEED ${pactToothCost}T OR HEARTS` : 'NEED MORE HEARTS',
          '#ff7878',
          0.85,
        );
        return true;
      }
    }
    if (ctx.onRequestEyeSwap) {
      ctx.onRequestEyeSwap(ped);
      return true;
    }
    // Headless/audit fallback if no UI modal handler is attached
    return completeEyeSocketSwap(ctx, ped, 0);
  }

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
    const effScrollPrice = pk.price ? getEffectiveShopPrice(p, pk.price) : undefined;
    if (effScrollPrice && p.teeth < effScrollPrice) {
      ctx.particles.spawnText(pk.x, pk.y - 14, `NEED ${effScrollPrice}T`, '#ff7878', 0.8);
      return true;
    }
    if (effScrollPrice) {
      p.teeth -= effScrollPrice;
      pk.price = undefined;
      progression.recordEvent({ type: 'shop_purchase' });
    }
    const pickedScroll = pk.scrollId ?? pickScrollFromPool(ctx.rng);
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
      if (p.stats.skeletonKeyEye && ctx.rng.chance(0.3)) {
        ctx.particles.spawnText(ch.x, ch.y - 26, 'MASTER KEY: FREE!', '#ffe98c', 0.9);
      } else {
        p.keys -= 1;
      }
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
    progression.recordEvent({ type: 'chest_opened' });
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
      if (ctx.rng.chance(0.28)) {
        const unseenLenses = ALL_CENTRAL_LENS_IDS.filter(
          (l) => progression.isLensUnlocked(l) && !ctx.lootPool.seenLenses.has(l),
        );
        if (unseenLenses.length > 0 && ctx.rng.chance(0.18)) {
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
          makePickup('scroll', ch.x + 14, ch.y - 8, 22, -16, undefined, pickScrollFromPool(ctx.rng), ctx.rng),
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
      if (roll < 0.1) {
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
          makePickup('scroll', ch.x - 10, ch.y - 6, -18, -16, undefined, pickScrollFromPool(ctx.rng), ctx.rng),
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

  // 2. Altar of Grafting, Casino, Arcade & Treasury Interactive Machines
  for (const m of ctx.room.machines) {
    if (m.usesLeft <= 0 || m.cooldown > 0) continue;
    if (dist(p.x, p.y, m.x, m.y) > 38) continue;

    if (m.kind === 'slot_machine') {
      spinOcularSlot(ctx, m);
      return true;
    }

    if (m.kind === 'shell_game') {
      const cost = m.costTeeth ?? 10;
      if (p.teeth < cost) {
        ctx.sound.playHit(false);
        ctx.particles.spawnText(m.x, m.y - 18, `NEED ${cost} TEETH`, '#ff7878', 0.85);
        return true;
      }
      if (ctx.onOpenShellGame) {
        ctx.onOpenShellGame(m);
        return true;
      }
      return true;
    }

    if (m.kind === 'fortune_wheel') {
      const cost = m.costTeeth ?? 18;
      if (p.teeth < cost) {
        ctx.sound.playHit(false);
        ctx.particles.spawnText(m.x, m.y - 18, `NEED ${cost} TEETH`, '#ff7878', 0.85);
        return true;
      }
      if (ctx.onOpenFortuneWheel) {
        ctx.onOpenFortuneWheel(m);
        return true;
      }
      return true;
    }

    if (m.kind === 'arcade_cabinet') {
      const cost = m.costTeeth ?? 8;
      if (p.teeth < cost) {
        ctx.sound.playHit(false);
        ctx.particles.spawnText(m.x, m.y - 18, `NEED ${cost} TEETH`, '#ff7878', 0.85);
        return true;
      }
      if (ctx.onOpenArcadeCabinet) {
        ctx.onOpenArcadeCabinet(m);
        return true;
      }
      return true;
    }

    if (m.kind === 'prize_counter') {
      if (ctx.onOpenPrizeCounter) {
        ctx.onOpenPrizeCounter(m);
        return true;
      }
      return true;
    }

    if (m.kind === 'donation_coffer') {
      if (ctx.onOpenDonationCoffer) {
        ctx.onOpenDonationCoffer(m);
        return true;
      }
      return true;
    }

    if (m.kind === 'restock_lever') {
      const cost = m.costTeeth ?? 10;
      if (p.teeth < cost) {
        ctx.sound.playHit(false);
        ctx.particles.spawnText(m.x, m.y - 18, `NEED ${cost} TEETH`, '#ff7878', 0.85);
        return true;
      }
      p.teeth -= cost;
      m.usesLeft -= 1;
      m.cooldown = 0.6;
      populateShopMerchandise(ctx.room, ctx.rng, ctx.floor.level, ctx.lootPool, ctx.floor.curse);
      ctx.sound.playAltarUse('reroll');
      ctx.particles.spawnShockwave(m.x, m.y, 52, '#6ef0d4', 0.32);
      ctx.particles.spawnText(m.x, m.y - 22, 'MARKET RESTOCKED!', '#6ef0d4', 0.95);
      showBanner(ctx, "MORGATH'S RESTOCK!", 'FRESH BLACK MARKET STOCK ARRIVED!', '#6ef0d4', 2.2);
      return true;
    }

    if (m.kind === 'psionic_shrine') {
      if (p.visitedMindflayer) {
        ctx.sound.playHit(false);
        ctx.particles.spawnText(m.x, m.y - 20, 'MIND-FLAYER DEEP ALREADY CLEARED!', '#9e88c2', 1.0);
        m.usesLeft = 0;
        return true;
      }
      if (ctx.room.secretPortal) {
        ctx.sound.playHit(false);
        ctx.particles.spawnText(m.x, m.y - 20, 'SECRET RIFT ALREADY OPEN!', '#ffd54f', 1.0);
        return true;
      }
      const toothCost = m.costTeeth ?? 25;
      if (p.astralHp >= 2) {
        p.astralHp -= 2;
        ctx.particles.spawnText(m.x, m.y - 24, 'OFFERED 1 ASTRAL HEART!', '#5cf2de', 1.0);
      } else if (p.teeth >= toothCost) {
        p.teeth -= toothCost;
        ctx.particles.spawnText(m.x, m.y - 24, `OFFERED ${toothCost} GOLD TEETH!`, '#ffd54f', 1.0);
      } else {
        ctx.sound.playHit(false);
        ctx.particles.spawnText(m.x, m.y - 20, `NEED 1 ASTRAL HEART OR ${toothCost}T`, '#ff7878', 1.0);
        return true;
      }
      m.usesLeft = 0;
      m.cooldown = 1.0;
      ctx.room.secretPortal = 'mindflayer_deep';
      const rp = getSecretPortalPos(ctx.room);
      ctx.sound.playAltarUse('fusion');
      ctx.sound.playSynergyProc();
      ctx.shake = Math.max(ctx.shake, 6.5);
      ctx.particles.spawnShockwave(m.x, m.y, 70, '#e85ce0', 0.42);
      ctx.particles.spawnShockwave(rp.x, rp.y, 64, '#5cf2de', 0.45);
      ctx.particles.spawnBurst(rp.x, rp.y, 24, '#e85ce0', 30, 120, 0.25, 0.6, 2);
      showBanner(
        ctx,
        'MIND-FLAYER DEEP RIFT OPENED!',
        'PRESS INTERACT AT THE PSIONIC BRINE RIFT TO FACE XYRATH',
        '#5cf2de',
        3.2,
      );
      return true;
    }

    if (m.kind === 'tidal_sluice') {
      if (p.visitedBlackLoch) {
        ctx.sound.playHit(false);
        ctx.particles.spawnText(m.x, m.y - 20, 'BLACK LOCH ALREADY VISITED!', '#7ab8c4', 1.0);
        m.usesLeft = 0;
        return true;
      }
      if (ctx.room.secretPortal) {
        ctx.sound.playHit(false);
        ctx.particles.spawnText(m.x, m.y - 20, 'SECRET RIFT ALREADY OPEN!', '#ffd54f', 1.0);
        return true;
      }
      const toothCost = m.costTeeth ?? 20;
      if (p.keys >= 1 && p.bombs >= 1) {
        p.keys -= 1;
        p.bombs -= 1;
        ctx.particles.spawnText(m.x, m.y - 24, 'OFFERED 1 KEY + 1 BOMB!', '#4af5d8', 1.0);
      } else if (p.teeth >= toothCost) {
        p.teeth -= toothCost;
        ctx.particles.spawnText(m.x, m.y - 24, `OFFERED ${toothCost} GOLD TEETH!`, '#ffd54f', 1.0);
      } else {
        ctx.sound.playHit(false);
        ctx.particles.spawnText(m.x, m.y - 20, `NEED 1 KEY+1 BOMB OR ${toothCost}T`, '#ff7878', 1.0);
        return true;
      }
      m.usesLeft = 0;
      m.cooldown = 1.0;
      ctx.room.secretPortal = 'black_loch';
      const rp = getSecretPortalPos(ctx.room);
      ctx.sound.playAltarUse('fusion');
      ctx.sound.playSynergyProc();
      ctx.shake = Math.max(ctx.shake, 7.0);
      ctx.particles.spawnShockwave(m.x, m.y, 74, '#4af5d8', 0.44);
      ctx.particles.spawnShockwave(rp.x, rp.y, 68, '#78ffe0', 0.48);
      ctx.particles.spawnBurst(rp.x, rp.y, 26, '#4af5d8', 30, 125, 0.25, 0.65, 2);
      showBanner(
        ctx,
        'BLACK LOCH WHIRLPOOL OPENED!',
        "PRESS INTERACT AT THE ABYSSAL WHIRLPOOL TO PLUNGE INTO S'GOTHRA'S LAKE",
        '#4af5d8',
        3.4,
      );
      return true;
    }

    if (m.kind === 'reroll') {
      const cost = m.costTeeth ?? 7;
      if (p.teeth < cost) {
        ctx.particles.spawnText(m.x, m.y - 18, `NEED ${cost} TEETH`, '#ff7878', 0.8);
        return true;
      }
      const filledIndices = p.slots.map((s, idx) => (s ? idx : -1)).filter((idx) => idx !== -1);
      if (filledIndices.length === 0) return true;

      if (ctx.onRequestAltarReroll) {
        ctx.onRequestAltarReroll(m);
        return true;
      }
      // Headless / audit fallback when no UI picker modal is attached
      completeAltarReroll(ctx, m, ctx.rng.pick(filledIndices));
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
      progression.recordEvent({ type: 'altar_used' });
      reportWheelProgression(p);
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
      progression.recordEvent({ type: 'altar_used' });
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
          makePickup('scroll', m.x, m.y + 18, ctx.rng.range(-25, 25), 35, undefined, pickScrollFromPool(ctx.rng), ctx.rng),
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

  // 3. Underdark NPCs ([E] Talk for Black Loch Lore, Beholder Banter & Tier Boss Tactical Hints!)
  const roomNpcs = [
    ...(ctx.room.npc ? [ctx.room.npc] : []),
    ...(ctx.room.extraNpcs ?? []),
  ];
  if (roomNpcs.length > 0 && ctx.onTalkNpc) {
    let closestNpc = roomNpcs[0];
    let closestNpcDist = 48;
    let foundNpc = false;
    for (const npc of roomNpcs) {
      const d = dist(p.x, p.y, npc.x, npc.y);
      if (d < closestNpcDist) {
        closestNpcDist = d;
        closestNpc = npc;
        foundNpc = true;
      }
    }
    if (foundNpc) {
      ctx.onTalkNpc(closestNpc);
      return true;
    }
  }

  // 4. Floor Ascension Rift, Eldritch Pact Portal & Secret Floor Portals ([E] / Interact — prevents accidental floor jumps!)
  if (ctx.room.trapdoorOpen) {
    const tx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
    const ty = ROOM_OFFSET_Y + 46;
    if (dist(p.x, p.y, tx, ty) <= 38) {
      ctx.onDescendFloor();
      return true;
    }
  }

  if (ctx.room.pactPortalOpen) {
    const px = ROOM_OFFSET_X + ROOM_INNER_W / 2 + 78;
    const py = ROOM_OFFSET_Y + 46;
    if (dist(p.x, p.y, px, py) <= 38) {
      ctx.onEnterPactRoom();
      return true;
    }
  }

  if (ctx.room.secretPortal && ctx.onEnterSecretFloor) {
    const sp = getSecretPortalPos(ctx.room);
    if (dist(p.x, p.y, sp.x, sp.y) <= 38) {
      const targetSecret = ctx.room.secretPortal;
      if (
        (targetSecret === 'guildhall' && p.visitedGuildhall) ||
        (targetSecret === 'mindflayer_deep' && p.visitedMindflayer) ||
        (targetSecret === 'black_loch' && p.visitedBlackLoch)
      ) {
        ctx.room.secretPortal = null;
        ctx.sound.playHit(false);
        ctx.particles.spawnText(sp.x, sp.y - 20, 'SECRET REALM ALREADY VISITED!', '#9e88c2', 1.0);
        return true;
      }
      if (targetSecret === 'guildhall') {
        if ((p.guildSeals ?? 0) >= 2) {
          p.guildSeals -= 2;
          ctx.room.secretPortal = null;
          ctx.onEnterSecretFloor('guildhall');
        } else {
          ctx.sound.playHit(false);
          ctx.particles.spawnText(sp.x, sp.y - 20, `NEED 2 GUILD SEALS (${p.guildSeals ?? 0}/2)`, '#ff7878', 0.95);
        }
        return true;
      }
      ctx.room.secretPortal = null;
      ctx.onEnterSecretFloor(targetSecret);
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

  // Smart non-wasting edge guards so situational Scrolls/Runes are never wasted on empty targets!
  if (scrollId === 'scroll_metamorphosis') {
    const activePedestals = ctx.room.pedestals.filter((ped) => !ped.taken);
    if (activePedestals.length === 0) {
      ctx.particles.spawnText(p.x, p.y - 18, 'NO PEDESTAL TO REROLL!', '#d8a6ff', 0.95);
      return false;
    }
  } else if (scrollId === 'scroll_forge') {
    const upgradable = p.slots.filter((s): s is NonNullable<typeof s> => s !== null && s.tier < 3);
    if (upgradable.length === 0) {
      ctx.particles.spawnText(p.x, p.y - 18, 'ALL EYES MAX TIER!', '#ffe066', 0.95);
      return false;
    }
  } else if (scrollId === 'scroll_mirror') {
    const hasOnlyMirrorScrolls =
      ctx.room.pickups.some((pk) => !pk.price && pk.kind === 'scroll' && pk.scrollId === 'scroll_mirror') &&
      !ctx.room.pickups.some((pk) => !pk.price && !pk.alreadyCloned && !(pk.kind === 'scroll' && pk.scrollId === 'scroll_mirror')) &&
      !ctx.room.chests.some((ch) => !ch.opened && !ch.alreadyCloned);
    const loosePickups = ctx.room.pickups.filter(
      (pk) => !pk.price && !pk.alreadyCloned && !(pk.kind === 'scroll' && pk.scrollId === 'scroll_mirror'),
    );
    const closedChests = ctx.room.chests.filter((ch) => !ch.opened && !ch.alreadyCloned);
    if (loosePickups.length === 0 && closedChests.length === 0) {
      ctx.particles.spawnText(
        p.x,
        p.y - 18,
        hasOnlyMirrorScrolls ? 'CANNOT CLONE DUPLICATION RUNE!' : 'NOTHING CLONABLE HERE!',
        '#8cf0ff',
        1.05,
      );
      return false;
    }
  } else if (scrollId === 'scroll_blood_pact') {
    if (ctx.room.type === 'pact' || ctx.room.pactPortalOpen) {
      ctx.particles.spawnText(p.x, p.y - 18, 'PACT PORTAL ALREADY OPEN!', '#e04ca8', 0.95);
      return false;
    }
  } else if (scrollId === 'scroll_judgment') {
    const liveFoes = ctx.room.enemies.filter((e) => e.hp > 0);
    if (liveFoes.length === 0) {
      ctx.particles.spawnText(p.x, p.y - 18, 'NO FOES TO SMITE!', '#fff2a6', 0.95);
      return false;
    }
  } else if (scrollId === 'scroll_gamble') {
    const activePedestals = ctx.room.pedestals.filter((ped) => !ped.taken);
    const loosePickups = ctx.room.pickups.filter((pk) => !pk.price);
    if (activePedestals.length === 0 && loosePickups.length === 0) {
      ctx.particles.spawnText(p.x, p.y - 18, 'NOTHING TO REROLL!', '#d699ff', 0.95);
      return false;
    }
  }

  const def = SCROLL_DEFINITIONS[scrollId];
  // v6.1 Guard: scroll_satchel never preserves Rune of Duplication (prevents recursive clone loops!)
  const preserveScroll = scrollId !== 'scroll_mirror' && p.stats.scrollSatchel && ctx.rng.chance(0.35);
  p.heldScroll = preserveScroll ? scrollId : null;
  if (preserveScroll) {
    ctx.particles.spawnText(p.x, p.y - 34, 'SATCHEL: PRESERVED!', '#d8a6ff', 0.95);
  }
  progression.recordEvent({ type: 'scroll_cast' });
  ctx.sound.playScrollCast();
  ctx.shake = Math.max(ctx.shake, 4);
  ctx.particles.spawnShockwave(p.x, p.y - 8, 72, def.color, 0.35);
  showBanner(ctx, def.name.toUpperCase(), def.description, def.color, 2.5);

  switch (scrollId) {
    case 'scroll_all_seeing': {
      ctx.floor.mapRevealed = true;
      let revealedSecret = false;
      for (const rm of ctx.floor.rooms.values()) {
        for (const door of Object.values(rm.doors)) {
          if (door && door.secretHidden) {
            door.secretHidden = false;
            door.locked = false;
            revealedSecret = true;
          }
        }
        syncRoomDoorStates(rm, ctx.floor.rooms);
      }
      if (revealedSecret) {
        progression.recordEvent({ type: 'secret_room_opened' });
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
          ped.storedTier = undefined;
        } else if (ped.itemType === 'relic') {
          let nextRelic = pickRelicFromPool(ctx.rng, ctx.lootPool, false);
          for (let tries = 0; tries < 4 && nextRelic === prevId; tries++) {
            nextRelic = pickRelicFromPool(ctx.rng, ctx.lootPool, false);
          }
          ped.itemId = nextRelic;
        } else {
          const unlockedLenses = ALL_CENTRAL_LENS_IDS.filter((l) => progression.isLensUnlocked(l) && l !== prevId);
          const lenses: CentralLensId[] =
            unlockedLenses.length > 0 ? unlockedLenses : ALL_CENTRAL_LENS_IDS.filter((l) => l !== prevId);
          ped.itemId = ctx.rng.pick(lenses);
          ped.storedCharge = undefined;
        }
        ctx.particles.spawnShockwave(ped.x, ped.y - 12, 34, '#d896ff', 0.3);
        ctx.particles.spawnText(ped.x, ped.y - 22, 'REROLLED!', '#e0a6ff', 0.8);
      }
      break;
    }
    case 'scroll_stone': {
      for (const e of ctx.room.enemies) {
        if (e.hp <= 0) continue;
        applyCalcifyOrPetrify(ctx, e, 100, true);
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
      progression.recordEvent({ type: 'teeth_updated', teeth: p.teeth });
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
      if (ctx.room.barrels && ctx.room.barrels.length > 0) {
        for (const bar of ctx.room.barrels) {
          if (ctx.rng.chance(0.7)) {
            ctx.room.pickups.push(makePickup('tooth', bar.x, bar.y, 0, 0, undefined, undefined, ctx.rng));
          }
          ctx.particles.spawnBurst(bar.x, bar.y, 8, '#ffe066', 25, 80, 0.2, 0.4, 2);
        }
        ctx.room.barrels = [];
      }
      break;
    }
    case 'scroll_forge': {
      // Scroll of Awakening: upgrades 1 random equipped Eye Stalk by +1 Tier (up to Tier III)!
      const upgradable = p.slots.filter((s): s is NonNullable<typeof s> => s !== null && s.tier < 3);
      if (upgradable.length > 0) {
        const target = ctx.rng.pick(upgradable);
        target.tier = Math.min(3, target.tier + 1) as 1 | 2 | 3;
        target.graftFlash = 1.4;
        reportWheelProgression(p);
        const eDef = EYE_DEFINITIONS[target.id];
        ctx.sound.playAltarUse('fusion');
        ctx.particles.spawnShockwave(p.x, p.y - 6, 56, eDef.color, 0.34);
        ctx.particles.spawnText(p.x, p.y - 24, `${eDef.tierNames[target.tier - 1].toUpperCase()} (T${target.tier})!`, eDef.color, 1.0);
      }
      break;
    }
    case 'scroll_mirror': {
      // v6.1 Rune of Duplication: duplicates up to 8 loose uncloned pickups & 1 uncloned chest.
      // Never duplicates itself (`scroll_mirror`) or already-cloned loot/chests, and preserves Mimic state!
      const existingPickups = ctx.room.pickups
        .filter((pk) => !pk.price && !pk.alreadyCloned && !(pk.kind === 'scroll' && pk.scrollId === 'scroll_mirror'))
        .slice(0, 8);
      for (const pk of existingPickups) {
        const ox = clamp(pk.x + ctx.rng.range(-16, 16), ROOM_OFFSET_X + 16, ROOM_OFFSET_X + ROOM_INNER_W - 16);
        const oy = clamp(pk.y + ctx.rng.range(-14, 14), ROOM_OFFSET_Y + 16, ROOM_OFFSET_Y + ROOM_INNER_H - 16);
        const dup = makePickup(pk.kind, ox, oy, ctx.rng.range(-24, 24), ctx.rng.range(-20, 20), undefined, pk.scrollId, ctx.rng);
        dup.alreadyCloned = true;
        ctx.room.pickups.push(dup);
        ctx.particles.spawnShockwave(ox, oy, 22, '#8cf0ff', 0.24);
      }
      const existingChests = ctx.room.chests.filter((ch) => !ch.opened && !ch.alreadyCloned).slice(0, 1);
      for (const ch of existingChests) {
        const cx = clamp(ch.x + (ch.x > ROOM_OFFSET_X + ROOM_INNER_W / 2 ? -34 : 34), ROOM_OFFSET_X + 26, ROOM_OFFSET_X + ROOM_INNER_W - 26);
        const cy = ch.y;
        const dupChest = makeChest(cx, cy, ch.tier, ch.isMimic, ctx.rng);
        dupChest.locked = ch.locked;
        dupChest.alreadyCloned = true;
        ctx.room.chests.push(dupChest);
        ctx.particles.spawnShockwave(cx, cy, 34, '#8cf0ff', 0.3);
      }
      break;
    }
    case 'scroll_blood_pact': {
      // Scroll of Forbidden Debt: opens a temporary Eldritch Pact Shrine Portal right in this room!
      ctx.room.pactPortalOpen = true;
      const px = ROOM_OFFSET_X + ROOM_INNER_W / 2 + 78;
      const py = ROOM_OFFSET_Y + 46;
      ctx.particles.spawnShockwave(px, py, 48, '#e04ca8', 0.4);
      ctx.particles.spawnBurst(px, py, 20, '#ff85c0', 30, 110, 0.2, 0.5, 2);
      ctx.particles.spawnText(px, py - 20, 'PACT SHRINE OPEN!', '#ff85c0', 1.0);
      break;
    }
    case 'scroll_cleanse': {
      // Rune of Purging: clears enemy bullets, heals +1 Blood Heart, +1 Astral Heart, lifts Floor Curses!
      for (let i = ctx.projectiles.length - 1; i >= 0; i--) {
        const pr = ctx.projectiles[i];
        if (!pr.fromPlayer) {
          ctx.particles.spawnBurst(pr.x, pr.y, 4, '#a8f2ff', 16, 60, 0.12, 0.26, 2);
          ctx.projectiles.splice(i, 1);
        }
      }
      p.redHp = Math.min(p.maxRedHp, p.redHp + 2);
      p.astralHp = Math.min(12, p.astralHp + 2);
      p.tetherSlowTimer = 0;
      const hadCurse = ctx.floor.curse !== 'none';
      ctx.floor.curse = 'none';
      ctx.particles.spawnShockwave(p.x, p.y - 6, 128, '#a8f2ff', 0.4);
      ctx.particles.spawnText(p.x, p.y - 24, hadCurse ? 'CURSE PURGED & HEALED!' : 'PURGED +HEALED!', '#a8f2ff', 1.0);
      break;
    }
    case 'scroll_chaos': {
      // Scroll of Aberration: temporarily grafts 2 bonus Tier-II phantom Eye Stalks for the current floor!
      if (!p.chaosPhantomEyes) p.chaosPhantomEyes = [];
      for (let k = 0; k < 2; k++) {
        const eyeId = pickEyeFromPool(ctx.rng, ctx.lootPool, false);
        p.chaosPhantomEyes.push({
          eyeId,
          cooldown: 0.2 + k * 0.12,
          angleOffset: p.chaosPhantomEyes.length * Math.PI + (k === 0 ? 0.5 : 3.64),
        });
      }
      // Cap total concurrent phantom eyes to 6 to keep chaos readable
      if (p.chaosPhantomEyes.length > 6) {
        p.chaosPhantomEyes = p.chaosPhantomEyes.slice(-6);
      }
      ctx.particles.spawnShockwave(p.x, p.y - 6, 64, '#c77dff', 0.36);
      ctx.particles.spawnText(p.x, p.y - 24, '+2 PHANTOM STALKS (FLOOR)!', '#df9eff', 1.0);
      break;
    }
    case 'scroll_feast': {
      // Rune of Gluttony: crumbles all rocks, cracked rocks, urns, and barrels into hearts, teeth, or charge motes!
      let crumbled = 0;
      for (let r = 0; r < ROOM_ROWS; r++) {
        for (let c = 0; c < ROOM_COLS; c++) {
          const t = ctx.room.tiles[r][c];
          if (t === 'rock' || t === 'cracked_rock' || t === 'urn' || t === 'barrel') {
            ctx.room.tiles[r][c] = 'floor';
            crumbled++;
            const tx = ROOM_OFFSET_X + c * TILE_SIZE + TILE_SIZE / 2;
            const ty = ROOM_OFFSET_Y + r * TILE_SIZE + TILE_SIZE / 2;
            ctx.particles.spawnBurst(tx, ty, 8, '#ff8547', 25, 85, 0.16, 0.38, 2);
            if (ctx.rng.chance(0.72)) {
              const roll = ctx.rng.next();
              const kind = roll < 0.36 ? 'tooth' : roll < 0.68 ? 'half_heart' : roll < 0.88 ? 'charge_mote' : 'red_heart';
              ctx.room.pickups.push(makePickup(kind, tx, ty, ctx.rng.range(-18, 18), ctx.rng.range(-18, 18), undefined, undefined, ctx.rng));
            }
          }
        }
      }
      if (ctx.room.barrels && ctx.room.barrels.length > 0) {
        for (const bar of ctx.room.barrels) {
          crumbled++;
          ctx.particles.spawnBurst(bar.x, bar.y, 8, '#ff8547', 25, 85, 0.16, 0.38, 2);
          if (ctx.rng.chance(0.72)) {
            const roll = ctx.rng.next();
            const kind = roll < 0.36 ? 'tooth' : roll < 0.68 ? 'half_heart' : roll < 0.88 ? 'charge_mote' : 'red_heart';
            ctx.room.pickups.push(makePickup(kind, bar.x, bar.y, ctx.rng.range(-18, 18), ctx.rng.range(-18, 18), undefined, undefined, ctx.rng));
          }
        }
        ctx.room.barrels = [];
      }
      if (crumbled === 0) {
        // Always conjure 2 tasty morsels if the chamber had no rocks/urns!
        ctx.room.pickups.push(
          makePickup('half_heart', p.x - 16, p.y + 8, -20, 12, undefined, undefined, ctx.rng),
          makePickup('charge_mote', p.x + 16, p.y + 8, 20, 12, undefined, undefined, ctx.rng),
        );
      }
      ctx.particles.spawnText(p.x, p.y - 24, crumbled > 0 ? `DEVOURED ${crumbled} OBSTACLES!` : 'GLUTTONY FEAST!', '#ff8547', 0.95);
      break;
    }
    case 'scroll_overcharge': {
      // Rune of the Third Eye: fills Central Eye charge to 100% & makes next Central Eye cast trigger TWICE!
      p.centralCharge = p.centralMaxCharge;
      p.centralOvercharge = true;
      ctx.sound.playPickup(true);
      ctx.particles.spawnShockwave(p.x, p.y - 6, 76, '#ffe880', 0.38);
      ctx.particles.spawnText(p.x, p.y - 24, 'CENTRAL EYE 2X OVERCHARGED!', '#fff08a', 1.0);
      break;
    }
    case 'scroll_judgment': {
      // Scroll of Smiting: calls down celestial lightning pillars on the 3 highest-HP enemies!
      const targets = ctx.room.enemies
        .filter((e) => e.hp > 0)
        .sort((a, b) => b.hp - a.hp)
        .slice(0, 3);
      const dmgMult = getEffectiveDamageMult(p);
      ctx.shake = Math.max(ctx.shake, 7.5);
      for (const e of targets) {
        const smiteDmg = (e.isBoss || e.isHero ? 115 : 75) * dmgMult;
        e.shieldActive = false;
        e.armorMeltTimer = Math.max(e.armorMeltTimer, 5.0);
        e.blindTimer = Math.max(e.blindTimer, 3.0);
        ctx.beams.push({
          x1: e.x,
          y1: ROOM_OFFSET_Y - 22,
          x2: e.x,
          y2: e.y,
          color: '#fff2a6',
          coreColor: '#ffffff',
          width: 11,
          life: 0.32,
          maxLife: 0.32,
          jagged: true,
        });
        ctx.particles.spawnShockwave(e.x, e.y, 44, '#ffe880', 0.3);
        ctx.particles.spawnBurst(e.x, e.y, 18, '#fff2a6', 35, 130, 0.16, 0.42, 2);
        ctx.particles.spawnText(e.x, e.y - 22, 'SMITTEN!', '#fff2a6', 0.9);
        damageEnemy(ctx, e, smiteDmg, '#fff2a6', 0, 75, 'seraph', 3);
      }
      break;
    }
    case 'scroll_gamble': {
      // Rune of the Dice-Eye: rerolls all pedestals & loose pickups with a 35% rare/pact upgrade chance!
      for (const ped of ctx.room.pedestals) {
        if (ped.taken) continue;
        const rareUpgrade = ctx.rng.chance(0.35);
        if (rareUpgrade) {
          if (ctx.rng.chance(0.45)) {
            const lens = pickLensFromPool(ctx.rng, ctx.lootPool, p.centralLens);
            if (lens) {
              ped.itemType = 'lens';
              ped.itemId = lens;
              ped.storedCharge = undefined;
            } else {
              ped.itemType = 'relic';
              ped.itemId = pickRelicFromPool(ctx.rng, ctx.lootPool, true);
            }
          } else {
            ped.itemType = 'relic';
            ped.itemId = pickRelicFromPool(ctx.rng, ctx.lootPool, true);
          }
          ctx.particles.spawnText(ped.x, ped.y - 24, 'RARE ROLL!', '#ffe382', 0.9);
        } else if (ped.itemType === 'eye') {
          const prev = ped.itemId;
          let nextEye = pickEyeFromPool(ctx.rng, ctx.lootPool, true);
          for (let tries = 0; tries < 4 && nextEye === prev; tries++) {
            nextEye = pickEyeFromPool(ctx.rng, ctx.lootPool, false);
          }
          ped.itemId = nextEye;
          ctx.particles.spawnText(ped.x, ped.y - 24, 'GAMBLED!', '#d699ff', 0.8);
        } else {
          ped.itemType = 'relic';
          ped.itemId = pickRelicFromPool(ctx.rng, ctx.lootPool, false);
          ctx.particles.spawnText(ped.x, ped.y - 24, 'GAMBLED!', '#d699ff', 0.8);
        }
        ctx.particles.spawnShockwave(ped.x, ped.y - 12, 36, '#d699ff', 0.3);
      }
      const rarePickups: Array<'tooth_pile' | 'astral_heart' | 'bone_armor' | 'charge_mote' | 'scroll'> = [
        'tooth_pile',
        'astral_heart',
        'bone_armor',
        'charge_mote',
        'scroll',
      ];
      const normalPickups: Array<'red_heart' | 'tooth' | 'key' | 'bomb' | 'charge_mote'> = [
        'red_heart',
        'tooth',
        'key',
        'bomb',
        'charge_mote',
      ];
      for (const pk of ctx.room.pickups) {
        if (pk.price) continue;
        const rare = ctx.rng.chance(0.35);
        const nextKind = rare ? ctx.rng.pick(rarePickups) : ctx.rng.pick(normalPickups);
        pk.kind = nextKind;
        pk.scrollId = nextKind === 'scroll' ? pickScrollFromPool(ctx.rng) : undefined;
        ctx.particles.spawnShockwave(pk.x, pk.y, 20, rare ? '#ffe382' : '#d699ff', 0.24);
      }
      break;
    }
    case 'scroll_shadow': {
      // Scroll of the Veil: 5s invisibility & phasing; enemies lose target lock while first ambush volley deals 2.5x crit!
      p.shadowVeilTimer = 5.0;
      p.shadowAmbushReady = true;
      p.shadowAmbushWindow = 0;
      ctx.particles.spawnShockwave(p.x, p.y - 6, 54, '#d28aff', 0.34);
      ctx.particles.spawnBurst(p.x, p.y - 6, 20, '#9d4edd', 24, 95, 0.2, 0.5, 2);
      ctx.particles.spawnText(p.x, p.y - 24, 'VEILED — NEXT VOLLEY 2.5X!', '#e0b8ff', 1.0);
      break;
    }
    case 'scroll_haste': {
      // Rune of Quicksilver: 7.0s unlimited instant Dash charges & +25% Move Speed!
      p.quicksilverTimer = 7.0;
      p.dashCharges = getEffectiveDashMaxCharges(p);
      p.dashRechargeProgress = 0;
      ctx.particles.spawnShockwave(p.x, p.y - 4, 62, '#7cf0ff', 0.34);
      ctx.particles.spawnBurst(p.x, p.y - 4, 18, '#b8faff', 30, 120, 0.16, 0.42, 2);
      ctx.particles.spawnText(p.x, p.y - 24, 'QUICKSILVER: INFINITE DASH!', '#8cf5ff', 1.0);
      break;
    }
    case 'scroll_necromancy': {
      // Scroll of the Ossuary: raises 3 friendly Risen Skeleton Warriors (14s) to fight, taunt & block bullets!
      for (let k = 0; k < 3; k++) {
        const a = p.aimAngle + (k * Math.PI * 2) / 3;
        spawnFriendlyMinion(ctx, 'skeleton_warrior', p.x + Math.cos(a) * 28, p.y + Math.sin(a) * 24, 14.0);
      }
      ctx.particles.spawnShockwave(p.x, p.y - 4, 64, '#d28aff', 0.36);
      ctx.particles.spawnText(p.x, p.y - 24, '3 SKELETONS RISEN!', '#e0b8ff', 1.0);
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
    if (pk.pickupDelay && pk.pickupDelay > 0) {
      pk.pickupDelay = Math.max(0, pk.pickupDelay - dt);
    }
    if (pk.despawnTimer !== undefined) {
      pk.despawnTimer -= dt;
      if (pk.despawnTimer <= 0) {
        ctx.particles.spawnBurst(pk.x, pk.y, 4, '#ffd54f', 12, 40, 0.1, 0.25, 1);
        ctx.room.pickups.splice(i, 1);
        continue;
      }
    }
    pk.x = clamp(pk.x + pk.vx * dt, ROOM_OFFSET_X + 12, ROOM_OFFSET_X + ROOM_INNER_W - 12);
    pk.y = clamp(pk.y + pk.vy * dt, ROOM_OFFSET_Y + 12, ROOM_OFFSET_Y + ROOM_INNER_H - 12);
    pk.vx *= 0.88;
    pk.vy *= 0.88;

    const d = dist(p.x, p.y, pk.x, pk.y);
    const scrollNeedsSwap = pk.kind === 'scroll' && p.heldScroll !== null;
    const delayed = (pk.pickupDelay ?? 0) > 0;

    const magnetRange = p.stats.abyssalMagnet ? 460 : 38;
    const magnetSpeed = p.stats.abyssalMagnet ? 165 : 65;
    if (!delayed && !pk.price && !scrollNeedsSwap && d < magnetRange && d > 4) {
      const a = angleBetween(pk.x, pk.y, p.x, p.y);
      pk.x += Math.cos(a) * magnetSpeed * dt;
      pk.y += Math.sin(a) * magnetSpeed * dt;
    }

    if (!delayed && !scrollNeedsSwap && d <= p.radius + 10) {
      const effPickupPrice = pk.price ? getEffectiveShopPrice(p, pk.price) : undefined;
      if (effPickupPrice && p.teeth < effPickupPrice) continue;

      let collected = true;
      switch (pk.kind) {
        case 'red_heart':
          if (p.greedScale) {
            p.teeth += 2;
            progression.recordEvent({ type: 'teeth_updated', teeth: p.teeth });
            if (p.boneArmor < 6 && ctx.rng.chance(0.3)) {
              p.boneArmor += 1;
              ctx.particles.spawnText(pk.x, pk.y - 12, '+2T +GILDED ARMOR!', '#ffd54f', 0.85);
            } else {
              ctx.particles.spawnText(pk.x, pk.y - 10, '+2 TEETH', '#ffd54f', 0.75);
            }
          } else if (p.stats.soulLedgerPact) {
            if (p.astralHp >= 12) {
              collected = false;
            } else {
              p.astralHp = Math.min(12, p.astralHp + 1);
              ctx.particles.spawnText(pk.x, pk.y - 10, '+1/2 ASTRAL', '#63e3ff', 0.75);
            }
          } else if (p.redHp >= p.maxRedHp) {
            collected = false;
          } else {
            p.redHp = Math.min(p.maxRedHp, p.redHp + 2);
            ctx.particles.spawnText(pk.x, pk.y - 10, '+1 HEART', '#ff6363', 0.7);
          }
          break;
        case 'half_heart':
          if (p.greedScale) {
            p.teeth += 1;
            progression.recordEvent({ type: 'teeth_updated', teeth: p.teeth });
            if (p.boneArmor < 6 && ctx.rng.chance(0.15)) {
              p.boneArmor += 1;
              ctx.particles.spawnText(pk.x, pk.y - 12, '+1T +GILDED ARMOR!', '#ffd54f', 0.85);
            } else {
              ctx.particles.spawnText(pk.x, pk.y - 10, '+1 TOOTH', '#ffd54f', 0.7);
            }
          } else if (p.stats.soulLedgerPact) {
            if (p.astralHp >= 12) {
              collected = false;
            } else {
              p.astralHp = Math.min(12, p.astralHp + 1);
              ctx.particles.spawnText(pk.x, pk.y - 10, '+1/2 ASTRAL', '#63e3ff', 0.75);
            }
          } else if (p.redHp >= p.maxRedHp) {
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
        case 'tooth': {
          // v6.1 Active Sticky Teeth Curse (Wheel of Black Loch): 35% chance single teeth are taxed!
          const taxedSingle = (p.stickyTeethRooms ?? 0) > 0 && ctx.rng.chance(0.35);
          const gained = taxedSingle ? 0 : 1;
          if (gained > 0) {
            p.teeth += gained;
            progression.recordEvent({ type: 'teeth_updated', teeth: p.teeth });
          }
          if (taxedSingle) {
            ctx.particles.spawnText(pk.x, pk.y - 10, 'LOCH TAX -1T!', '#ff9c4d', 0.75);
          } else if (p.stats.quarterCornea) {
            p.quarterFrenzyTimer = 3.5;
            ctx.particles.spawnText(pk.x, pk.y - 10, '+1T · FRENZY!', '#ffd54f', 0.75);
          } else {
            ctx.particles.spawnText(pk.x, pk.y - 10, '+1 TOOTH', '#ffd559', 0.65);
          }
          break;
        }
        case 'tooth_pile': {
          // v6.1 Active Sticky Teeth Curse: taxes 35% of tooth piles (+5T -> +3T)!
          const isTaxed = (p.stickyTeethRooms ?? 0) > 0;
          const gained = isTaxed ? 3 : 5;
          p.teeth += gained;
          progression.recordEvent({ type: 'teeth_updated', teeth: p.teeth });
          if (isTaxed) {
            ctx.particles.spawnText(pk.x, pk.y - 10, '+3T (LOCH TAX -2T)', '#ff9c4d', 0.85);
          } else if (p.stats.quarterCornea) {
            p.quarterFrenzyTimer = 3.5;
            ctx.particles.spawnText(pk.x, pk.y - 10, '+5T · FRENZY!', '#ffd54f', 0.85);
          } else {
            ctx.particles.spawnText(pk.x, pk.y - 10, '+5 TEETH', '#ffd559', 0.75);
          }
          break;
        }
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
          const pickedScroll = pk.scrollId ?? pickScrollFromPool(ctx.rng);
          const sDef = SCROLL_DEFINITIONS[pickedScroll];
          p.heldScroll = pickedScroll;
          ctx.particles.spawnText(pk.x, pk.y - 12, sDef.shortName, sDef.color, 0.9);
          showBanner(ctx, sDef.name.toUpperCase(), `${sDef.description} [PRESS F]`, sDef.color, 2.3);
          break;
        }
      }

      if (collected) {
        if (effPickupPrice) {
          p.teeth -= effPickupPrice;
          progression.recordEvent({ type: 'shop_purchase' });
        }
        ctx.sound.playPickup(false);
        ctx.particles.spawnBurst(pk.x, pk.y, 6, '#ffe89c', 20, 60, 0.15, 0.3, 2);
        ctx.room.pickups.splice(i, 1);
      }
    }
  }

  // Pedestals (Eyes with empty slot/fusion & Passive Relics auto-collect on touch; Lenses & Full-Wheel Eyes require [E] Swap!)
  for (const ped of ctx.room.pedestals) {
    if (ped.taken) continue;
    ped.bobPhase += dt * 3.4;

    if (ped.itemType === 'lens') continue;
    if (ped.itemType === 'eye' && needsEyeSocketSwap(p, ped.itemId as EyeId)) continue;

    if (dist(p.x, p.y, ped.x, ped.y) <= p.radius + 14) {
      const effPedPrice = ped.priceTeeth ? getEffectiveShopPrice(p, ped.priceTeeth) : undefined;
      if (effPedPrice && p.teeth < effPedPrice) continue;
      if (ped.priceHearts) {
        const pactToothCost = ped.priceHearts * 5;
        if (p.greedScale && p.teeth >= pactToothCost) {
          p.teeth -= pactToothCost;
          ped.priceHearts = undefined;
          p.runPactDeals += 1;
          progression.recordEvent({ type: 'pact_deal_taken', runPactDeals: p.runPactDeals, variantId: p.variantId });
          ctx.particles.spawnText(ped.x, ped.y - 26, `PAID ${pactToothCost}T PACT!`, '#ffd54f', 0.9);
        } else {
          if (p.maxRedHp < ped.priceHearts) continue;
          if (p.maxRedHp - ped.priceHearts <= 0 && p.astralHp <= 0) continue;
          const paidHearts = Math.max(1, Math.round(ped.priceHearts / 2));
          p.maxRedHp -= ped.priceHearts;
          p.redHp = Math.min(p.redHp, p.maxRedHp);
          ped.priceHearts = undefined;
          p.runPactDeals += 1;
          progression.recordEvent({ type: 'pact_deal_taken', runPactDeals: p.runPactDeals, variantId: p.variantId });
          ctx.particles.spawnText(ped.x, ped.y - 26, `-${paidHearts} HEART PACT!`, '#ff6373', 0.9);
        }
      }
      if (effPedPrice) {
        p.teeth -= effPedPrice;
        progression.recordEvent({ type: 'shop_purchase' });
      }

      ped.taken = true;
      ctx.sound.playPickup(true);
      ctx.shake = Math.max(ctx.shake, 3.5);

      if (ped.itemType === 'eye') {
        const eyeId = ped.itemId as EyeId;
        const res = acquireEye(p, eyeId, ped.storedTier ?? 1);
        ped.storedTier = undefined;
        const def = EYE_DEFINITIONS[eyeId];
        ctx.particles.spawnShockwave(p.x, p.y - 6, 60, def.color, 0.35);
        ctx.particles.spawnBurst(ped.x, ped.y - 8, 20, def.color, 35, 110, 0.25, 0.55, 2);
        // Mycelia Symbiotic Overgrowth: every newly grafted/fused Eye triggers a defensive Spore-Burst Mutation!
        if (p.fungalColony) {
          ctx.particles.spawnShockwave(p.x, p.y - 4, 72, '#b8ff57', 0.34);
          ctx.particles.spawnBurst(p.x, p.y - 4, 16, '#f580d8', 28, 95, 0.2, 0.48, 2);
          ctx.pools.push({
            x: p.x,
            y: p.y,
            radius: 40,
            kind: 'spore',
            life: 4.5,
            maxLife: 4.5,
            damagePerSec: 10 * getEffectiveDamageMult(p),
            fromPlayer: true,
            tickTimer: 0.12,
          });
          if (p.redHp < p.maxRedHp) {
            p.redHp = Math.min(p.maxRedHp, p.redHp + 1);
            ctx.particles.spawnText(p.x, p.y - 26, 'SPORE MUTATION +HP!', '#b8ff57', 0.95);
          } else if (p.boneArmor < 6) {
            p.boneArmor += 1;
            ctx.particles.spawnText(p.x, p.y - 26, 'SPORE MUTATION +ARMOR!', '#b8ff57', 0.95);
          } else {
            grantCentralCharge(p, 1);
            ctx.particles.spawnText(p.x, p.y - 26, 'SPORE MUTATION +CHG!', '#b8ff57', 0.95);
          }
        }
        const synCount = p.synergies.length;
        const sub = synCount > 0 ? `${def.archetype} | ${synCount} SYNERGY ACTIVE` : `${def.archetype} - TAB TO ARRANGE`;
        showBanner(ctx, res.title, sub, def.color, 2.9, 'eye', eyeId);
      } else if (ped.itemType === 'relic') {
        const relic = RELIC_BY_ID[ped.itemId];
        const hadScrollBefore = p.heldScroll !== null;
        acquireRelic(p, ped.itemId);
        if (ped.itemId === 'scroll_satchel' && hadScrollBefore) {
          ctx.room.pickups.push(
            makePickup('scroll', ped.x, ped.y + 18, 0, 26, undefined, pickScrollFromPool(ctx.rng), ctx.rng),
          );
        }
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
      }
    }
  }

  // Note (v6.0): Floor Ascension Rifts, Pact Portals, and Secret Branch Portals now require explicit
  // Interact ([E] / Gamepad A / Touch INTERACT) in `interactRoomFeature()` to prevent accidental exits.
}

/**
 * Completes an explicit full-wheel Eye Socket Swap chosen from the Eye Socket Swap Modal.
 * Pays any Shop/Pact cost, grafts the pedestal Eye into `slotIndex`, and drops the replaced Eye
 * (preserving its Tier!) back onto the pedestal so nothing is irreversibly lost.
 */
export function completeEyeSocketSwap(ctx: CombatContext, ped: Pedestal, slotIndex: number): boolean {
  if (ped.taken || ped.itemType !== 'eye') return false;
  const p = ctx.player;
  const effPrice = ped.priceTeeth ? getEffectiveShopPrice(p, ped.priceTeeth) : undefined;
  if (effPrice && p.teeth < effPrice) {
    ctx.sound.playHit(false);
    ctx.particles.spawnText(ped.x, ped.y - 18, `NEED ${effPrice}T`, '#ff7878', 0.85);
    return false;
  }
  if (ped.priceHearts) {
    const pactToothCost = ped.priceHearts * 5;
    if (p.greedScale && p.teeth >= pactToothCost) {
      p.teeth -= pactToothCost;
      ped.priceHearts = undefined;
      p.runPactDeals += 1;
      progression.recordEvent({ type: 'pact_deal_taken', runPactDeals: p.runPactDeals, variantId: p.variantId });
      ctx.particles.spawnText(ped.x, ped.y - 26, `PAID ${pactToothCost}T PACT!`, '#ffd54f', 0.9);
    } else {
      if (p.maxRedHp < ped.priceHearts || (p.maxRedHp - ped.priceHearts <= 0 && p.astralHp <= 0)) {
        ctx.sound.playHit(false);
        ctx.particles.spawnText(ped.x, ped.y - 18, 'NEED MORE HEARTS', '#ff7878', 0.85);
        return false;
      }
      p.maxRedHp -= ped.priceHearts;
      p.redHp = Math.min(p.redHp, p.maxRedHp);
      ped.priceHearts = undefined;
      p.runPactDeals += 1;
      progression.recordEvent({ type: 'pact_deal_taken', runPactDeals: p.runPactDeals, variantId: p.variantId });
    }
  }
  if (effPrice) {
    p.teeth -= effPrice;
    ped.priceTeeth = undefined;
    progression.recordEvent({ type: 'shop_purchase' });
  }

  const incomingEyeId = ped.itemId as EyeId;
  const incomingTier = ped.storedTier ?? 1;
  const res = replaceEyeInSlot(p, slotIndex, incomingEyeId, incomingTier);
  const def = EYE_DEFINITIONS[incomingEyeId];

  // Drop the replaced Eye cleanly onto the pedestal (preserving its Tier!) so player can swap back or reroll!
  if (res.replaced && res.replaced.id !== incomingEyeId) {
    ped.itemId = res.replaced.id;
    ped.storedTier = res.replaced.tier;
    ped.taken = false;
  } else {
    ped.storedTier = undefined;
    ped.taken = true;
  }

  ctx.sound.playPickup(true);
  ctx.shake = Math.max(ctx.shake, 3.5);
  ctx.particles.spawnShockwave(p.x, p.y - 6, 62, def.color, 0.36);
  ctx.particles.spawnBurst(ped.x, ped.y - 8, 20, def.color, 35, 110, 0.25, 0.55, 2);

  // Mycelia Symbiotic Overgrowth triggers its Spore Mutation on explicit swaps too!
  if (p.fungalColony) {
    ctx.particles.spawnShockwave(p.x, p.y - 4, 72, '#b8ff57', 0.34);
    ctx.particles.spawnBurst(p.x, p.y - 4, 16, '#f580d8', 28, 95, 0.2, 0.48, 2);
    ctx.pools.push({
      x: p.x,
      y: p.y,
      radius: 40,
      kind: 'spore',
      life: 4.5,
      maxLife: 4.5,
      damagePerSec: 10 * getEffectiveDamageMult(p),
      fromPlayer: true,
      tickTimer: 0.12,
    });
    if (p.redHp < p.maxRedHp) {
      p.redHp = Math.min(p.maxRedHp, p.redHp + 1);
      ctx.particles.spawnText(p.x, p.y - 26, 'SPORE MUTATION +HP!', '#b8ff57', 0.95);
    } else if (p.boneArmor < 6) {
      p.boneArmor += 1;
      ctx.particles.spawnText(p.x, p.y - 26, 'SPORE MUTATION +ARMOR!', '#b8ff57', 0.95);
    } else {
      grantCentralCharge(p, 1);
      ctx.particles.spawnText(p.x, p.y - 26, 'SPORE MUTATION +CHG!', '#b8ff57', 0.95);
    }
  }

  const replacedName = res.replaced ? EYE_DEFINITIONS[res.replaced.id].name.toUpperCase() : '';
  const sub = replacedName
    ? `${def.archetype} · ${replacedName} LEFT ON PEDESTAL`
    : `${def.archetype} · ${p.synergies.length} SYNERGY ACTIVE`;
  showBanner(ctx, res.title, sub, def.color, 3.0, 'eye', incomingEyeId);
  return true;
}

/**
 * Completes a targeted Reroll Crucible transmutation on the exact Eye Stalk socket chosen by the player.
 * Guarantees a fresh different Eye Stalk while preserving the chosen stalk's Tier (T1/T2/T3).
 */
export function completeAltarReroll(
  ctx: CombatContext,
  machine: AltarMachine,
  slotIndex: number,
): boolean {
  if (machine.kind !== 'reroll' || machine.usesLeft <= 0) return false;
  const p = ctx.player;
  const cost = machine.costTeeth ?? 7;
  if (p.teeth < cost) {
    ctx.sound.playHit(false);
    ctx.particles.spawnText(machine.x, machine.y - 18, `NEED ${cost} TEETH`, '#ff7878', 0.8);
    return false;
  }
  const idx = clamp(Math.floor(slotIndex), 0, 7);
  const oldEye = p.slots[idx];
  if (!oldEye) return false;

  let newEyeId = pickEyeFromPool(ctx.rng, ctx.lootPool, true);
  for (let tries = 0; tries < 6 && newEyeId === oldEye.id; tries++) {
    newEyeId = pickEyeFromPool(ctx.rng, ctx.lootPool, false);
  }

  p.teeth -= cost;
  machine.usesLeft -= 1;
  machine.cooldown = 0.5;
  p.slots[idx] = {
    ...oldEye,
    id: newEyeId,
    graftFlash: 1.35,
  };
  p.synergies = evaluateSynergies(p.slots, p.crossWheelSynergies);
  progression.recordEvent({ type: 'altar_used' });
  reportWheelProgression(p);

  const oldDef = EYE_DEFINITIONS[oldEye.id];
  const def = EYE_DEFINITIONS[newEyeId];
  ctx.sound.playAltarUse('reroll');
  ctx.shake = Math.max(ctx.shake, 3.5);
  ctx.particles.spawnShockwave(machine.x, machine.y, 48, '#c77dff', 0.32);
  ctx.particles.spawnBurst(p.x, p.y - 6, 18, def.color, 28, 100, 0.2, 0.48, 2);
  const displayName = oldEye.tier >= 2 ? `${def.tierNames[oldEye.tier - 1]} (T${oldEye.tier})` : def.name;
  showBanner(
    ctx,
    `TRANSMUTED: ${displayName}`,
    `STALK ${idx + 1} REFORGED FROM ${oldDef.name.toUpperCase()}`,
    def.color,
    2.7,
    'eye',
    newEyeId,
  );
  return true;
}
