import { spawnEnemy } from '../../content/enemies';
import { EYE_DEFINITIONS } from '../../content/eyes';
import { angleBetween, angleDiff, clamp, dist, pointToSegmentDistSq, wrapAngle } from '../../engine/math';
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
import { hitPlayer, openSarcophagus, raycastBeam, triggerBossVulnerability } from './damage';
import { getGroundedChaseAngle, steerGroundedLocal } from './pathfinding';
import { fireEnemyAcidLob, fireEnemyBolt, fireTimeFreezeBolt, fireVampiricBolt, spawnBomb } from './projectiles';
import { CombatContext, showBanner } from './types';

/** Splits 2 fragile Mitosis Oozelings to Bloat-Slime Matriarch's flanks — pop BOTH before re-merge to rupture her Gelatinous Carapace! */
function spawnMatriarchOozelings(ctx: CombatContext, boss: Enemy): void {
  const existing = ctx.room.enemies.filter((e) => e.isOozeling && e.hp > 0).length;
  const toSpawn = Math.max(0, 2 - existing);
  if (toSpawn <= 0) return;

  const bs = boss.bossState;
  if (bs && (bs.vulnerableTimer ?? 0) <= 0) {
    bs.oozelingPopped = 0;
    bs.oozelingMerged = 0;
    bs.guardKind = 'all';
    bs.guardMitigation = 0.35;
    bs.guardLabel = 'OOZE CARAPACE';
    bs.guardColor = '#66ff7a';
  }

  for (let i = 0; i < toSpawn; i++) {
    const side = i === 0 ? -1 : 1;
    const ox = clamp(boss.x + side * 66, ROOM_OFFSET_X + 32, ROOM_OFFSET_X + ROOM_INNER_W - 32);
    const oy = clamp(boss.y + (i === 0 ? -36 : 36), ROOM_OFFSET_Y + 32, ROOM_OFFSET_Y + ROOM_INNER_H - 32);
    const oozeling = spawnEnemy('slime', ox, oy, 2, 'none', ctx.rng);
    oozeling.isOozeling = true;
    oozeling.name = 'Matriarch Oozeling';
    const oozeHp = Math.max(95, Math.round(boss.maxHp * 0.06));
    oozeling.hp = oozeHp;
    oozeling.maxHp = oozeHp;
    oozeling.radius = 7;
    oozeling.speed = 54;
    oozeling.spawnTimer = 0.4;
    oozeling.stateTimer = 1.05;
    oozeling.vx = side * 95;
    oozeling.vy = (i === 0 ? -1 : 1) * 55;
    ctx.room.enemies.push(oozeling);
    ctx.particles.spawnShockwave(ox, oy, 24, '#85ff78', 0.25);
    ctx.particles.spawnBurst(ox, oy, 8, '#a8ff8c', 22, 70, 0.16, 0.35, 2);
  }
  ctx.particles.spawnText(boss.x, boss.y - 30, 'CARAPACE & MITOSIS!', '#a8ff8c', 0.9);
}

/** Deploys Malakor's Clockwork Oculus Drone (powers his Aether Ward until destroyed!) */
function spawnMalakorOculusDrone(ctx: CombatContext, boss: Enemy): void {
  if (ctx.room.enemies.some((e) => e.kind === 'oculus_drone' && e.hp > 0)) return;
  const ox = clamp(boss.x + 56, ROOM_OFFSET_X + 32, ROOM_OFFSET_X + ROOM_INNER_W - 32);
  const oy = clamp(boss.y - 26, ROOM_OFFSET_Y + 32, ROOM_OFFSET_Y + ROOM_INNER_H - 32);
  const drone = spawnEnemy('oculus_drone', ox, oy, 3, 'none', ctx.rng);
  const droneHp = Math.max(240, Math.round(boss.maxHp * 0.085));
  drone.hp = droneHp;
  drone.maxHp = droneHp;
  drone.spawnTimer = 0.45;
  ctx.room.enemies.push(drone);
  const bs = boss.bossState;
  if (bs && (bs.vulnerableTimer ?? 0) <= 0) {
    bs.guardKind = 'all';
    bs.guardMitigation = 0.25;
    bs.guardLabel = 'AETHER WARD';
    bs.guardColor = '#5ce1ff';
  }
  ctx.particles.spawnShockwave(ox, oy, 30, '#5ce1ff', 0.28);
  ctx.particles.spawnBurst(ox, oy, 10, '#dba06b', 25, 80, 0.18, 0.38, 2);
  ctx.particles.spawnText(ox, oy - 16, 'WARD DRONE!', '#8cf2ff', 0.9);
}

/** Triggers any active Clockwork Oculus Drone to fire a mirrored cyan snap-shot alongside Malakor! */
function mirrorOculusDroneShot(ctx: CombatContext): void {
  for (const e of ctx.room.enemies) {
    if (e.kind !== 'oculus_drone' || e.hp <= 0 || e.spawnTimer > 0) continue;
    const ang = angleBetween(e.x, e.y, ctx.player.x, ctx.player.y);
    fireEnemyBolt(ctx, e.x, e.y, ang, 162, '#7af0ff', '#ffffff', 3.8);
    ctx.particles.spawnShockwave(e.x, e.y, 14, '#5ce1ff', 0.16);
  }
}

/** Summons Velora's Floating Frost Mirrors (2 in Phase I, 3 orbiting in Phase II) to refract her frost beams! */
function ensureVeloraMirrors(ctx: CombatContext, boss: Enemy, desiredCount: number): Enemy[] {
  const existing = ctx.room.enemies.filter((e) => e.kind === 'ice_mirror' && e.hp > 0);
  const toSpawn = Math.max(0, desiredCount - existing.length);
  const spots: [number, number][] = [
    [ROOM_OFFSET_X + ROOM_INNER_W / 2 - 96, ROOM_OFFSET_Y + 62],
    [ROOM_OFFSET_X + ROOM_INNER_W / 2 + 96, ROOM_OFFSET_Y + ROOM_INNER_H - 62],
    [ROOM_OFFSET_X + ROOM_INNER_W / 2 + 96, ROOM_OFFSET_Y + 62],
  ];
  for (let i = 0; i < toSpawn; i++) {
    const [mx, my] = spots[(existing.length + i) % spots.length];
    const m = spawnEnemy('ice_mirror', mx, my, 5, 'none', ctx.rng);
    const mirrorHp = Math.max(260, Math.round(boss.maxHp * 0.058));
    m.hp = mirrorHp;
    m.maxHp = mirrorHp;
    m.spawnTimer = 0.4;
    ctx.room.enemies.push(m);
    existing.push(m);
    ctx.particles.spawnShockwave(mx, my, 28, '#a8f2ff', 0.25);
    ctx.particles.spawnBurst(mx, my, 10, '#d9fcff', 24, 75, 0.16, 0.36, 2);
  }
  if (toSpawn > 0) {
    ctx.particles.spawnText(boss.x, boss.y - 30, 'FROST MIRRORS!', '#a8f2ff', 0.85);
  }
  return existing;
}

/** Sprouts Xylos's Regenerating Spore Stalk Turrets (up to 2) in open arena quadrants! */
function ensureXylosStalks(ctx: CombatContext, boss: Enemy, desiredCount: number): Enemy[] {
  const existing = ctx.room.enemies.filter((e) => e.kind === 'spore_stalk' && e.hp > 0);
  const toSpawn = Math.max(0, desiredCount - existing.length);
  const spots: [number, number][] = [
    [ROOM_OFFSET_X + 104, ROOM_OFFSET_Y + 62],
    [ROOM_OFFSET_X + ROOM_INNER_W - 104, ROOM_OFFSET_Y + ROOM_INNER_H - 62],
    [ROOM_OFFSET_X + ROOM_INNER_W - 104, ROOM_OFFSET_Y + 62],
    [ROOM_OFFSET_X + 104, ROOM_OFFSET_Y + ROOM_INNER_H - 62],
  ];
  for (let i = 0; i < toSpawn; i++) {
    const [sx, sy] = spots[(existing.length + i + Math.floor(boss.animTimer)) % spots.length];
    const stalk = spawnEnemy('spore_stalk', sx, sy, 6, 'none', ctx.rng);
    const stalkHp = Math.max(380, Math.round(boss.maxHp * 0.068));
    stalk.hp = stalkHp;
    stalk.maxHp = stalkHp;
    stalk.spawnTimer = 0.45;
    ctx.room.enemies.push(stalk);
    existing.push(stalk);
    ctx.particles.spawnShockwave(sx, sy, 28, '#f576d1', 0.28);
    ctx.particles.spawnBurst(sx, sy, 12, '#a3ff57', 22, 75, 0.16, 0.36, 2);
  }
  if (toSpawn > 0) {
    ctx.particles.spawnText(boss.x, boss.y - 30, 'SPORE STALKS!', '#f576d1', 0.85);
  }
  return existing;
}

/** Summons agile Spore Husks during Xylos Phase II (Hive Bloom)! */
function spawnXylosHusks(ctx: CombatContext, boss: Enemy): void {
  const existing = ctx.room.enemies.filter((e) => e.kind === 'spore_husk' && e.hp > 0).length;
  const toSpawn = Math.max(0, 2 - existing);
  if (toSpawn <= 0) return;
  for (let i = 0; i < toSpawn; i++) {
    const side = i === 0 ? -1 : 1;
    const hx = clamp(boss.x + side * 62, ROOM_OFFSET_X + 34, ROOM_OFFSET_X + ROOM_INNER_W - 34);
    const hy = clamp(boss.y + (i === 0 ? -34 : 34), ROOM_OFFSET_Y + 34, ROOM_OFFSET_Y + ROOM_INNER_H - 34);
    const husk = spawnEnemy('spore_husk', hx, hy, 6, 'none', ctx.rng);
    const huskHp = Math.max(340, Math.round(boss.maxHp * 0.055));
    husk.hp = huskHp;
    husk.maxHp = huskHp;
    husk.spawnTimer = 0.45;
    ctx.room.enemies.push(husk);
    ctx.particles.spawnShockwave(hx, hy, 24, '#a3ff57', 0.25);
  }
  ctx.particles.spawnText(boss.x, boss.y - 30, 'HIVE HUSKS!', '#c9ff73', 0.85);
}

/** Deploys Astraeos's 4 Floating Constellation Star Nodes around the Grand Astrolabe Arena! */
function ensureAstraeosStarNodes(ctx: CombatContext, boss: Enemy, desiredCount: number): Enemy[] {
  const existing = ctx.room.enemies.filter((e) => e.kind === 'star_node' && e.hp > 0);
  const toSpawn = Math.max(0, desiredCount - existing.length);
  const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
  const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
  const spots: [number, number][] = [
    [cx - 110, cy - 56],
    [cx + 110, cy - 56],
    [cx + 110, cy + 56],
    [cx - 110, cy + 56],
  ];
  for (let i = 0; i < toSpawn; i++) {
    // Pick the first spot that doesn't already have a nearby Star Node
    const spot = spots.find(([sx, sy]) => !existing.some((n) => dist(n.x, n.y, sx, sy) < 35)) ?? spots[i % spots.length];
    const [nx, ny] = spot;
    const node = spawnEnemy('star_node', nx, ny, 7, 'none', ctx.rng);
    const nodeHp = Math.max(420, Math.round(boss.maxHp * 0.055));
    node.hp = nodeHp;
    node.maxHp = nodeHp;
    node.spawnTimer = 0.4;
    ctx.room.enemies.push(node);
    existing.push(node);
    ctx.particles.spawnShockwave(nx, ny, 28, '#ffe382', 0.25);
    ctx.particles.spawnBurst(nx, ny, 10, '#9ce8ff', 22, 75, 0.16, 0.36, 2);
  }
  if (toSpawn > 0) {
    ctx.particles.spawnText(boss.x, boss.y - 30, 'CONSTELLATION NODES!', '#ffe382', 0.85);
  }
  return existing;
}

/** Summons Xanathos's 2 Orbiting Imperial Eye-Stalk Nodes (fire crossfire until shattered for bonus backlash)! */
function ensureXanathosImperialNodes(ctx: CombatContext, boss: Enemy, desiredCount: number): Enemy[] {
  const existing = ctx.room.enemies.filter((e) => e.kind === 'imperial_node' && e.hp > 0);
  const toSpawn = Math.max(0, desiredCount - existing.length);
  for (let i = 0; i < toSpawn; i++) {
    const side = (existing.length + i) % 2 === 0 ? -1 : 1;
    const nx = clamp(boss.x + side * 66, ROOM_OFFSET_X + 34, ROOM_OFFSET_X + ROOM_INNER_W - 34);
    const ny = clamp(boss.y + (side > 0 ? -32 : 32), ROOM_OFFSET_Y + 34, ROOM_OFFSET_Y + ROOM_INNER_H - 34);
    const node = spawnEnemy('imperial_node', nx, ny, 8, 'none', ctx.rng);
    const impHp = Math.max(620, Math.round(boss.maxHp * 0.065));
    node.hp = impHp;
    node.maxHp = impHp;
    node.spawnTimer = 0.4;
    ctx.room.enemies.push(node);
    existing.push(node);
    ctx.particles.spawnShockwave(nx, ny, 28, '#edd06b', 0.26);
    ctx.particles.spawnBurst(nx, ny, 10, '#ff4757', 24, 80, 0.16, 0.36, 2);
  }
  if (toSpawn > 0) {
    ctx.particles.spawnText(boss.x, boss.y - 32, 'IMPERIAL STALKS!', '#edd06b', 0.85);
  }
  return existing;
}

export function updateBossAI(
  ctx: CombatContext,
  b: Enemy,
  toPlayerAng: number,
  _dToPlayer: number,
  speedMult: number,
  dt: number,
): void {
  const bs = b.bossState;
  if (!bs) return;

  const hpRatio = b.hp / b.maxHp;
  if (b.kind === 'boss_xanathos') {
    b.phase = hpRatio < 0.35 ? 3 : hpRatio < 0.7 ? 2 : 1;
  } else if (
    b.kind === 'boss_ignis' ||
    b.kind === 'boss_velora' ||
    b.kind === 'boss_xylos' ||
    b.kind === 'boss_astraeos'
  ) {
    b.phase = hpRatio < 0.5 ? 2 : 1;
  } else {
    b.phase = hpRatio < 0.55 ? 2 : 1;
  }

  // Dramatic Phase Transition Announcements & Spectacle!
  if (b.phase > bs.prevPhase) {
    bs.prevPhase = b.phase;
    ctx.shake = Math.max(ctx.shake, 7);
    ctx.sound.playPhaseTransition();
    if (b.kind === 'boss_ossuary') {
      ctx.particles.spawnShockwave(b.x, b.y, 72, '#ff8533', 0.38);
      showBanner(ctx, 'PHASE II: FURNACE OVERDRIVE', 'SCORCHING BONE CHARGES UNLEASHED', '#ff9947', 2.2);
    } else if (b.kind === 'boss_matriarch') {
      ctx.particles.spawnShockwave(b.x, b.y, 76, '#62f576', 0.38);
      spawnMatriarchOozelings(ctx, b);
      showBanner(ctx, 'PHASE II: MITOSIS FRENZY', 'KILL OOZELINGS BEFORE RE-MERGE!', '#6ef582', 2.4);
    } else if (b.kind === 'boss_malakor') {
      ctx.particles.spawnShockwave(b.x, b.y, 76, '#5ce1ff', 0.38);
      spawnMalakorOculusDrone(ctx, b);
      showBanner(ctx, 'PHASE II: AETHER VIVISECTION', 'OCULUS DRONE, BLINKS & CROSS-BOMBS!', '#7ae8ff', 2.4);
    } else if (b.kind === 'boss_ignis') {
      ctx.particles.spawnShockwave(b.x, b.y, 84, '#ff6a1f', 0.42);
      ctx.particles.spawnBurst(b.x, b.y, 28, '#ffe066', 40, 150, 0.25, 0.6, 3);
      ctx.room.lavaVentTimer = 0.85; // Immediately wake up all 4 corner Magma Vents!
      showBanner(ctx, 'PHASE II: CRUCIBLE MELTDOWN', 'CORNER MAGMA VENTS & REVERSE CENSERS!', '#ff9642', 2.4);
    } else if (b.kind === 'boss_velora') {
      ctx.particles.spawnShockwave(b.x, b.y, 92, '#a8f2ff', 0.45);
      ctx.particles.spawnBurst(b.x, b.y, 30, '#d9fcff', 40, 150, 0.25, 0.6, 3);
      // Freeze the central Hoarfrost Sanctum floor into slick Glacial Ice!
      for (let r = 2; r <= 4; r++) {
        for (let c = 4; c <= 8; c++) {
          if (ctx.room.tiles[r][c] === 'floor') {
            ctx.room.tiles[r][c] = 'ice_floor';
          }
        }
      }
      ensureVeloraMirrors(ctx, b, 3);
      showBanner(ctx, 'PHASE II: SHATTERED GLASS', 'ARENA FROZEN — SHATTER HER MIRRORS!', '#a8f2ff', 2.4);
    } else if (b.kind === 'boss_xylos') {
      ctx.particles.spawnShockwave(b.x, b.y, 96, '#f576d1', 0.45);
      ctx.particles.spawnBurst(b.x, b.y, 32, '#a3ff57', 40, 155, 0.25, 0.62, 3);
      // Bloom living mycelium rings & fresh spore bulbs across the overmind floor!
      for (const [mr, mc] of [
        [2, 3], [3, 3], [4, 3],
        [2, 9], [3, 9], [4, 9],
        [3, 5], [3, 6], [3, 7],
      ]) {
        if (ctx.room.tiles[mr][mc] === 'floor') {
          ctx.room.tiles[mr][mc] = 'mycelium';
        }
      }
      for (const [br, bc] of [[1, 4], [5, 8]]) {
        if (ctx.room.tiles[br][bc] === 'floor' || ctx.room.tiles[br][bc] === 'mycelium') {
          ctx.room.tiles[br][bc] = 'spore_bulb';
        }
      }
      ensureXylosStalks(ctx, b, 2);
      spawnXylosHusks(ctx, b);
      showBanner(ctx, 'PHASE II: HIVE BLOOM', 'SPORE STALKS & HUSKS OVERRUN THE ROOTS!', '#c9ff73', 2.5);
    } else if (b.kind === 'boss_astraeos') {
      ctx.particles.spawnShockwave(b.x, b.y, 98, '#ffe382', 0.45);
      ctx.particles.spawnBurst(b.x, b.y, 34, '#9ce8ff', 42, 160, 0.25, 0.62, 3);
      ensureAstraeosStarNodes(ctx, b, 4);
      showBanner(ctx, 'PHASE II: CELESTIAL SINGULARITY', 'GRAVITY PULSES & TWIN ASTROLABE ARCS!', '#ffe382', 2.5);
    } else if (b.kind === 'boss_xanathos' && b.phase === 2) {
      ctx.particles.spawnShockwave(b.x, b.y, 88, '#c77dff', 0.42);
      bs.guardKind = 'none';
      bs.flankBonusMult = undefined;
      ensureXanathosImperialNodes(ctx, b, 2);
      showBanner(ctx, 'PHASE II: IMPERIAL STALK ARRAY', 'SHATTER ORBITING STALKS TO CRACK WARD!', '#dfa6ff', 2.6);
    } else if (b.kind === 'boss_aldric') {
      ctx.particles.spawnShockwave(b.x, b.y, 92, '#ffe066', 0.44);
      ctx.particles.spawnBurst(b.x, b.y, 28, '#4c98e8', 40, 150, 0.25, 0.6, 3);
      showBanner(ctx, 'PHASE II: RADIANT EXECUTION', 'BAIT HIS LANCE CHARGE INTO A WALL TO SHATTER AEGIS!', '#ffe066', 2.8);
    } else if (b.kind === 'boss_xyrath') {
      ctx.particles.spawnShockwave(b.x, b.y, 102, '#e85ce0', 0.48);
      ctx.particles.spawnBurst(b.x, b.y, 32, '#5cf2de', 40, 160, 0.28, 0.65, 3);
      // Spawn 2 leaping Intellect Devourers at brine vat corners!
      const devAlive = ctx.room.enemies.filter((e) => e.kind === 'intellect_devourer' && e.hp > 0).length;
      for (let d = 0; d < Math.max(0, 2 - devAlive); d++) {
        const sx = clamp(b.x + (d === 0 ? -90 : 90), ROOM_OFFSET_X + 36, ROOM_OFFSET_X + ROOM_INNER_W - 36);
        const sy = clamp(b.y + 48, ROOM_OFFSET_Y + 36, ROOM_OFFSET_Y + ROOM_INNER_H - 36);
        const dev = spawnEnemy('intellect_devourer', sx, sy, b.floorLevel, 'none', ctx.rng, Boolean(ctx.floor.hardMode));
        dev.spawnTimer = 0.5;
        ctx.room.enemies.push(dev);
      }
      showBanner(ctx, 'PHASE II: TELEPATHIC SINGULARITY', 'TWIN PSI-BEAMS & INTELLECT DEVOURERS UNLEASHED!', '#f578eb', 2.8);
    } else if (b.kind === 'boss_xanathos' && b.phase === 3) {
      bs.action = 'phase_transform';
      bs.actionTimer = 0.8;
      bs.maxActionTimer = 0.8;
      bs.guardKind = 'none';
      bs.guardLabel = undefined;
      bs.flankBonusMult = undefined;
      bs.vulnerableTimer = 0;
      bs.staggered = false;
      for (const node of ctx.room.enemies) {
        if (node.kind === 'imperial_node' && node.hp > 0) {
          node.hp = 0;
          ctx.particles.spawnShockwave(node.x, node.y, 32, '#c85cff', 0.24);
        }
      }
      b.vx = 0;
      b.vy = 0;
      ctx.particles.spawnShockwave(b.x, b.y, 110, '#c85cff', 0.5);
      ctx.particles.spawnBurst(b.x, b.y, 38, '#ff4d5a', 45, 165, 0.3, 0.7, 3);
      ctx.particles.spawnBurst(b.x, b.y, 24, '#7cf0ff', 35, 140, 0.3, 0.65, 2);
      showBanner(ctx, 'PHASE III: DEATH TYRANT UNSHACKLED', 'SHIELD SHED — PURE BERSERK FURY!', '#c88aff', 2.8);
      return;
    }
  }

  // v5.0 Phase 2: Tick brief tactical invulnerability & handle universal Phase-Gate Invulnerability Shift!
  if ((bs.invulnTimer ?? 0) > 0) {
    bs.invulnTimer = Math.max(0, (bs.invulnTimer ?? 0) - dt);
  }
  if ((bs.phaseShiftTimer ?? 0) > 0) {
    bs.phaseShiftTimer = Math.max(0, (bs.phaseShiftTimer ?? 0) - dt);
    const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
    const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
    const toCenter = angleBetween(b.x, b.y, cx, cy);
    const dCenter = dist(b.x, b.y, cx, cy);
    if (dCenter > 16) {
      b.vx = Math.cos(toCenter) * Math.min(85, dCenter * 1.8);
      b.vy = Math.sin(toCenter) * Math.min(85, dCenter * 1.8);
    } else {
      b.vx *= 0.8;
      b.vy *= 0.8;
    }
    if (Math.random() < 0.45) {
      ctx.particles.spawnBurst(b.x, b.y, 2, '#ffe89c', 20, 75, 0.14, 0.3, 2);
    }
    if (bs.phaseShiftTimer <= 0) {
      bs.action = 'idle';
      b.attackCooldown = 0.45;
      // Immediately re-engage each boss's signature defensive mechanic after Phase Shift!
      if (b.kind === 'boss_ossuary') {
        bs.shieldTimer = 3.2;
        b.shieldActive = true;
        bs.guardKind = 'frontal';
        bs.guardAngle = toPlayerAng;
        bs.guardHalfAngle = 1.1;
        bs.guardMitigation = 0.25;
        bs.guardLabel = 'BONE BULWARK';
        bs.guardColor = '#f5ebd6';
      } else if (b.kind === 'boss_matriarch') {
        spawnMatriarchOozelings(ctx, b);
      } else if (b.kind === 'boss_malakor') {
        spawnMalakorOculusDrone(ctx, b);
      } else if (b.kind === 'boss_ignis') {
        bs.guardKind = 'all';
        bs.guardMitigation = 0.22;
        bs.guardLabel = 'SEALED FURNACE';
        bs.guardColor = '#ff8533';
        bs.shieldTimer = 2.6;
        ctx.room.lavaVentTimer = Math.min(ctx.room.lavaVentTimer, 0.7);
      } else if (b.kind === 'boss_velora') {
        ensureVeloraMirrors(ctx, b, 3);
        bs.guardKind = 'all';
        bs.guardMitigation = 0.22;
        bs.guardLabel = 'REFRACTION VEIL';
        bs.guardColor = '#80f5ff';
      } else if (b.kind === 'boss_xylos') {
        ensureXylosStalks(ctx, b, 2);
        bs.guardKind = 'all';
        bs.guardMitigation = 0.25;
        bs.guardLabel = 'IRONBARK SHELL';
        bs.guardColor = '#a3ff57';
      } else if (b.kind === 'boss_astraeos') {
        ensureAstraeosStarNodes(ctx, b, 4);
        bs.guardKind = 'all';
        bs.guardMitigation = 0.24;
        bs.guardLabel = 'ASTRAL SHIELD';
        bs.guardColor = '#ffe382';
      } else if (b.kind === 'boss_xanathos' && b.phase < 3) {
        ensureXanathosImperialNodes(ctx, b, 2);
      } else if (b.kind === 'boss_aldric') {
        bs.guardKind = 'frontal';
        bs.guardAngle = toPlayerAng;
        bs.guardHalfAngle = 1.15;
        bs.guardMitigation = 0.2;
        bs.guardLabel = 'MIRRORED AEGIS';
        bs.guardColor = '#7ac4ff';
      }
      ctx.particles.spawnShockwave(b.x, b.y, 76, '#ffe066', 0.34);
    }
    return;
  }

  // Handle Xanathos Phase 3 Awakening pause
  if (bs.action === 'phase_transform') {
    bs.actionTimer -= dt;
    b.vx *= 0.8;
    b.vy *= 0.8;
    if (Math.random() < 0.6) {
      ctx.particles.spawnBurst(b.x, b.y, 3, '#d28aff', 30, 95, 0.18, 0.38, 2);
    }
    if (bs.actionTimer <= 0) {
      bs.action = 'idle';
      b.attackCooldown = 0.55;
      for (let k = 0; k < 16; k++) {
        fireEnemyBolt(ctx, b.x, b.y, (k / 16) * Math.PI * 2, 128, '#c85cff', '#ffffff', 5.2, undefined, false, 0, undefined, 2);
      }
    }
    return;
  }

  // v4.0 Phase 2: Tick universal Boss Guard Cooldown & Vulnerability / Stagger Windows!
  if ((bs.guardCooldown ?? 0) > 0) {
    bs.guardCooldown = Math.max(0, (bs.guardCooldown ?? 0) - dt);
  }
  if ((bs.vulnerableTimer ?? 0) > 0) {
    bs.vulnerableTimer = Math.max(0, (bs.vulnerableTimer ?? 0) - dt);
    bs.guardKind = 'none';
    if (bs.vulnerableTimer <= 0) {
      bs.staggered = false;
      bs.vulnerableLabel = undefined;
      bs.vulnerableMult = undefined;
      bs.maxVulnerableTimer = undefined;
      bs.thermalShockUsed = false;
    }
  }

  const hard = Boolean(ctx.floor.hardMode);
  const staggerSlow = (bs.vulnerableTimer ?? 0) > 0 && bs.staggered ? 0.34 : 1.0;
  const staggerCdMult = (bs.vulnerableTimer ?? 0) > 0 && bs.staggered ? 0.45 : 1.0;
  // v6.1 Late-game Boss Tempo: Tier III-VIII & Secret Bosses cycle attacks faster (+4% to +22%) so they pressure high-DPS builds!
  const tierTempo = b.floorLevel >= 3 ? 1 + Math.min(0.22, (b.floorLevel - 2) * 0.036) : 1.0;
  const spd = b.speed * speedMult * staggerSlow * (b.phase >= 2 ? 1.18 : 1) * (hard ? 1.08 : 1);
  b.attackCooldown -= dt * speedMult * staggerCdMult * tierTempo * (hard ? 1.15 : 1);

  // =========================================================================
  // BOSS 1: THE OSSUARY WARDEN (Frontal Bone Bulwark — bait Charge into Wall or Sarcophagus to Stagger!)
  // =========================================================================
  if (b.kind === 'boss_ossuary') {
    if (bs.shieldTimer && bs.shieldTimer > 0) {
      bs.shieldTimer = Math.max(0, bs.shieldTimer - dt);
      if (bs.guardKind === 'frontal' && bs.action === 'idle') {
        bs.guardAngle = toPlayerAng;
      }
      if (bs.shieldTimer <= 0) {
        b.shieldActive = false;
        if (bs.action === 'idle') {
          bs.guardKind = 'none';
          bs.guardLabel = undefined;
        }
      }
    }

    if (bs.action === 'crypt_slam') {
      b.vx *= 0.8;
      b.vy *= 0.8;
      bs.actionTimer -= dt;
      if (bs.actionTimer <= 0) {
        bs.action = 'idle';
        ctx.shake = Math.max(ctx.shake, 6.5);
        ctx.sound.playBombExplode();
        ctx.particles.spawnShockwave(b.x, b.y, 70, '#f2e6cf', 0.3);
        ctx.particles.spawnBurst(b.x, b.y, 18, '#ebe1cc', 40, 135, 0.2, 0.45, 3);
        ctx.particles.addDecal(ctx.room.decals, b.x, b.y, 'crater', '#1d1826', 14);
        const boneCount = b.phase === 2 ? 12 : 8;
        for (let k = 0; k < boneCount; k++) {
          fireEnemyBolt(ctx, b.x, b.y, (k / boneCount) * Math.PI * 2 + b.animTimer, 118, '#ebe1cc', '#ffffff', 4.2);
        }
        if (b.phase === 2) {
          for (let k = 0; k < 4; k++) {
            fireEnemyBolt(ctx, b.x, b.y, (k * Math.PI) / 2, 162, '#ff684d', '#fff0c2', 5.2, undefined, false, 0, undefined, 2);
          }
        }
        if (dist(b.x, b.y, ctx.player.x, ctx.player.y) <= 58) {
          hitPlayer(ctx, 2);
        }
        b.attackCooldown = b.phase === 2 ? 1.15 : 1.45;
      }
      return;
    }

    if (bs.action === 'dash_telegraph') {
      b.vx *= 0.82;
      b.vy *= 0.82;
      bs.actionTimer -= dt;
      if (bs.actionTimer <= 0) {
        bs.action = 'dashing';
        bs.actionTimer = 0.56;
        bs.maxActionTimer = 0.56;
        const dashAng = angleBetween(b.x, b.y, bs.targetX, bs.targetY);
        bs.guardAngle = dashAng;
        b.vx = Math.cos(dashAng) * (b.phase === 2 ? 325 : 285);
        b.vy = Math.sin(dashAng) * (b.phase === 2 ? 325 : 285);
        ctx.sound.playHit(true);
        ctx.particles.spawnBurst(b.x, b.y, 10, '#f0e6d0', 30, 95, 0.16, 0.35, 2);
      }
      return;
    }
    if (bs.action === 'dashing') {
      bs.actionTimer -= dt;
      // Smash straight through Crypt Sarcophagi during charges — crushes his Bone Bulwark into a Stagger!
      let hitSarcophagus = false;
      for (let r = 0; r < ROOM_ROWS; r++) {
        for (let c = 0; c < ROOM_COLS; c++) {
          if (ctx.room.tiles[r][c] !== 'sarcophagus') continue;
          const sx = ROOM_OFFSET_X + c * TILE_SIZE + TILE_SIZE / 2;
          const sy = ROOM_OFFSET_Y + r * TILE_SIZE + TILE_SIZE / 2;
          if (dist(b.x, b.y, sx, sy) <= 34) {
            openSarcophagus(ctx, c, r, ctx.room.enemies.length < 3);
            hitSarcophagus = true;
          }
        }
      }
      if (b.phase === 2 && Math.floor((bs.actionTimer + dt) / 0.12) !== Math.floor(bs.actionTimer / 0.12)) {
        ctx.particles.spawnBurst(b.x, b.y, 4, '#ff7733', 15, 50, 0.15, 0.35, 2);
        ctx.particles.addDecal(ctx.room.decals, b.x, b.y, 'scorch', '#2b1214', 8);
      }
      const hitEdge =
        b.x <= ROOM_OFFSET_X + b.radius + 4 ||
        b.x >= ROOM_OFFSET_X + ROOM_INNER_W - b.radius - 4 ||
        b.y <= ROOM_OFFSET_Y + b.radius + 4 ||
        b.y >= ROOM_OFFSET_Y + ROOM_INNER_H - b.radius - 4;
      if (hitEdge || hitSarcophagus) {
        bs.action = 'idle';
        b.vx *= -0.18;
        b.vy *= -0.18;
        // Tactical Counterplay Payoff: Baiting Ossuary's charge into a Wall or Sarcophagus SHATTERS Bone Bulwark!
        triggerBossVulnerability(ctx, b, 3.4, 1.6, hitSarcophagus ? 'CRYPTSMASH STAGGER!' : 'WALL STAGGER!', true);
        const scatter = b.phase === 2 ? 8 : 6;
        for (let k = 0; k < scatter; k++) {
          fireEnemyBolt(ctx, b.x, b.y, (k / scatter) * Math.PI * 2 + b.animTimer * 0.3, 108, '#f0e6d0', '#ffffff', 4.2);
        }
        b.attackCooldown = 1.85;
      } else if (bs.actionTimer <= 0) {
        bs.action = 'idle';
        bs.guardKind = 'none';
        bs.guardLabel = undefined;
        b.shieldActive = false;
        b.vx *= 0.25;
        b.vy *= 0.25;
        ctx.shake = Math.max(ctx.shake, 5);
        const n = b.phase === 2 ? 12 : 9;
        for (let k = 0; k < n; k++) {
          fireEnemyBolt(ctx, b.x, b.y, (k / n) * Math.PI * 2 + b.animTimer * 0.3, 120, '#f0e6d0', '#ffffff', 4.5);
        }
        b.attackCooldown = b.phase === 2 ? 1.15 : 1.45;
      }
      return;
    }

    const chaseAng = getGroundedChaseAngle(ctx.room, b, ctx.player.x, ctx.player.y);
    b.vx += (Math.cos(chaseAng) * spd - b.vx) * Math.min(1, dt * 3.5);
    b.vy += (Math.sin(chaseAng) * spd - b.vy) * Math.min(1, dt * 3.5);
    if (b.attackCooldown <= 0) {
      const choice = bs.patternIndex % 4;
      bs.patternIndex++;
      if (choice === 0) {
        bs.action = 'dash_telegraph';
        bs.actionTimer = b.phase === 2 ? 0.52 : 0.62;
        bs.maxActionTimer = bs.actionTimer;
        bs.targetX = ctx.player.x;
        bs.targetY = ctx.player.y;
        // Raise Frontal Bone Bulwark (-70% frontal dmg) along the charge axis — bait into wall/sarcophagus to break!
        if ((bs.vulnerableTimer ?? 0) <= 0) {
          bs.guardKind = 'frontal';
          bs.guardMitigation = 0.3;
          bs.guardAngle = angleBetween(b.x, b.y, bs.targetX, bs.targetY);
          bs.guardHalfAngle = 1.05;
          bs.flankBonusMult = 1.25;
          bs.guardLabel = 'BONE BULWARK';
          bs.guardColor = '#ffe580';
          b.shieldActive = true;
        }
        ctx.sound.playBossTelegraph('charge');
        ctx.particles.spawnText(b.x, b.y - 26, 'BULWARK CHARGE!', '#ffe580', 0.72);
      } else if (choice === 1) {
        bs.action = 'crypt_slam';
        bs.actionTimer = 0.58;
        bs.maxActionTimer = 0.58;
        ctx.sound.playBossTelegraph('slam');
        ctx.particles.spawnText(b.x, b.y - 26, 'CRYPT SLAM!', '#f5e8cc', 0.7);
      } else if (choice === 2) {
        const half = b.phase === 2 ? 3 : 2;
        for (let k = -half; k <= half; k++) {
          fireEnemyBolt(ctx, b.x, b.y, toPlayerAng + k * 0.18, 146, '#ff684d', '#ffe6cc', 4);
        }
        b.attackCooldown = b.phase === 2 ? 1.05 : 1.35;
      } else {
        // Raises Frontal Bone Bulwark briefly while unleashing a bone ring!
        if ((bs.vulnerableTimer ?? 0) <= 0 && (bs.guardCooldown ?? 0) <= 0) {
          b.shieldActive = true;
          bs.shieldTimer = 2.4;
          bs.guardKind = 'frontal';
          bs.guardMitigation = 0.3;
          bs.guardAngle = toPlayerAng;
          bs.guardHalfAngle = 1.05;
          bs.flankBonusMult = 1.25;
          bs.guardLabel = 'BONE BULWARK';
          bs.guardColor = '#ffe580';
          ctx.particles.spawnShockwave(b.x, b.y, 44, '#ffe580', 0.28);
          ctx.particles.spawnText(b.x, b.y - 28, 'BONE BULWARK!', '#ffe580', 0.85);
        }
        for (let k = 0; k < 8; k++) {
          fireEnemyBolt(ctx, b.x, b.y, (k / 8) * Math.PI * 2, 112, '#ebe1cc', '#ffffff', 4);
        }
        if (ctx.room.enemies.length < 3) {
          const sx = clamp(b.x + ctx.rng.range(-48, 48), ROOM_OFFSET_X + 36, ROOM_OFFSET_X + ROOM_INNER_W - 36);
          const sy = clamp(b.y + ctx.rng.range(-36, 36), ROOM_OFFSET_Y + 36, ROOM_OFFSET_Y + ROOM_INNER_H - 36);
          ctx.room.enemies.push(spawnEnemy('crawler', sx, sy, 1, 'none', ctx.rng));
        }
        b.attackCooldown = 1.45;
      }
    }
    return;
  }

  // =========================================================================
  // BOSS 2: BLOAT-SLIME MATRIARCH (Gelatinous Carapace — pop BOTH Mitosis Oozelings to Rupture Core!)
  // =========================================================================
  if (b.kind === 'boss_matriarch') {
    const liveOozelings = ctx.room.enemies.filter((e) => e.isOozeling && e.hp > 0).length;
    if (liveOozelings === 0 && bs.guardKind === 'all') {
      bs.guardKind = 'none';
      bs.guardLabel = undefined;
    }
    if (bs.action === 'cistern_surge') {
      b.vx *= 0.82;
      b.vy *= 0.82;
      bs.actionTimer -= dt;
      if (bs.actionTimer <= 0) {
        bs.action = 'idle';
        ctx.sound.playHit(true);
        ctx.particles.spawnShockwave(b.x, b.y, 44, '#66ff7a', 0.28);
        ctx.particles.spawnBurst(b.x, b.y, 16, '#a8ff8c', 35, 110, 0.2, 0.45, 2);
        const bubbles = b.phase === 2 ? 9 : 7;
        for (let k = 0; k < bubbles; k++) {
          const frac = (k / (bubbles - 1)) * 2 - 1;
          const ang = bs.laserAngle + frac * 0.82;
          fireEnemyBolt(ctx, b.x, b.y, ang, 96, '#58f26c', '#ecffd9', 5.5, undefined, false, 2, undefined, 2);
        }
        b.attackCooldown = b.phase === 2 ? 1.15 : 1.45;
      }
      return;
    }
    if (bs.action === 'jump_rise') {
      bs.actionTimer -= dt;
      const t = 1 - clamp(bs.actionTimer / Math.max(0.01, bs.maxActionTimer), 0, 1);
      bs.jumpHeight = t * 88;
      if (t < 0.65) {
        bs.targetX = clamp(ctx.player.x, ROOM_OFFSET_X + 26, ROOM_OFFSET_X + ROOM_INNER_W - 26);
        bs.targetY = clamp(ctx.player.y, ROOM_OFFSET_Y + 26, ROOM_OFFSET_Y + ROOM_INNER_H - 26);
      }
      b.x += (bs.targetX - b.x) * Math.min(1, dt * 4);
      b.y += (bs.targetY - b.y) * Math.min(1, dt * 4);
      b.vx = 0;
      b.vy = 0;
      if (bs.actionTimer <= 0) {
        bs.action = 'jump_fall';
        bs.actionTimer = 0.42;
        bs.maxActionTimer = 0.42;
      }
      return;
    }
    if (bs.action === 'jump_fall') {
      bs.actionTimer -= dt;
      const t = clamp(bs.actionTimer / Math.max(0.01, bs.maxActionTimer), 0, 1);
      bs.jumpHeight = t * t * 88;
      b.x += (bs.targetX - b.x) * Math.min(1, dt * 9);
      b.y += (bs.targetY - b.y) * Math.min(1, dt * 9);
      if (bs.actionTimer <= 0) {
        bs.action = 'idle';
        bs.jumpHeight = 0;
        ctx.sound.playBombExplode();
        ctx.shake = Math.max(ctx.shake, 7.5);
        ctx.particles.spawnShockwave(b.x, b.y, 68, '#57eb6c', 0.34);
        ctx.particles.spawnBurst(b.x, b.y, 24, '#6eff7a', 45, 145, 0.22, 0.5, 3);
        ctx.pools.push({
          x: b.x,
          y: b.y,
          radius: 30,
          kind: 'slime',
          life: 6.0,
          maxLife: 6.0,
          damagePerSec: 1,
          fromPlayer: false,
          tickTimer: 0,
        });
        if (b.phase === 2) {
          // Concentric double splash rings!
          ctx.particles.spawnShockwave(b.x, b.y, 94, '#b3ff80', 0.42);
          for (let k = 0; k < 12; k++) {
            fireEnemyBolt(ctx, b.x, b.y, (k / 12) * Math.PI * 2 + b.animTimer, 134, '#57eb6c', '#e6ffdb', 4.5);
          }
          for (let k = 0; k < 10; k++) {
            fireEnemyBolt(ctx, b.x, b.y, (k / 10) * Math.PI * 2 + b.animTimer + 0.3, 86, '#a8ff78', '#ffffff', 4.0);
          }
        } else {
          for (let k = 0; k < 12; k++) {
            fireEnemyBolt(ctx, b.x, b.y, (k / 12) * Math.PI * 2 + b.animTimer, 118, '#57eb6c', '#e6ffdb', 4.5);
          }
        }
        if (dist(b.x, b.y, ctx.player.x, ctx.player.y) <= 38) {
          hitPlayer(ctx, 2);
        }
        b.attackCooldown = b.phase === 2 ? 1.15 : 1.45;
      }
      return;
    }

    const chaseAng = getGroundedChaseAngle(ctx.room, b, ctx.player.x, ctx.player.y);
    b.vx += (Math.cos(chaseAng) * spd * 0.7 - b.vx) * Math.min(1, dt * 3);
    b.vy += (Math.sin(chaseAng) * spd * 0.7 - b.vy) * Math.min(1, dt * 3);
    if (b.attackCooldown <= 0) {
      const choice = bs.patternIndex % 4;
      bs.patternIndex++;
      if (choice === 0) {
        bs.action = 'jump_rise';
        bs.actionTimer = 0.54;
        bs.maxActionTimer = 0.54;
        bs.targetX = ctx.player.x;
        bs.targetY = ctx.player.y;
        ctx.sound.playBossTelegraph('slam');
        ctx.particles.spawnText(b.x, b.y - 26, 'ACID SLAM!', '#8cff78', 0.7);
        ctx.particles.spawnBurst(b.x, b.y + 8, 10, '#4de05e', 30, 80, 0.16, 0.35, 2);
      } else if (choice === 1) {
        for (let k = -1; k <= 1; k++) {
          const a = toPlayerAng + k * 0.35;
          fireEnemyAcidLob(
            ctx,
            b.x,
            b.y,
            ctx.player.x + Math.cos(a) * (k === 0 ? 0 : 48),
            ctx.player.y + Math.sin(a) * (k === 0 ? 0 : 48),
          );
        }
        b.attackCooldown = b.phase === 2 ? 1.1 : 1.45;
      } else if (choice === 2) {
        bs.action = 'cistern_surge';
        bs.actionTimer = 0.48;
        bs.maxActionTimer = 0.48;
        bs.laserAngle = toPlayerAng;
        ctx.sound.playBossTelegraph('charge');
        ctx.particles.spawnText(b.x, b.y - 26, 'CISTERN SURGE!', '#8cff78', 0.75);
      } else {
        const count = b.phase === 2 ? 12 : 8;
        for (let k = 0; k < count; k++) {
          fireEnemyBolt(ctx, b.x, b.y, (k / count) * Math.PI * 2 + b.animTimer, 108, '#ffe066', '#ffffff', 4);
        }
        if ((bs.vulnerableTimer ?? 0) <= 0 && (bs.guardCooldown ?? 0) <= 0) {
          spawnMatriarchOozelings(ctx, b);
        }
        b.attackCooldown = 1.35;
      }
    }
    return;
  }

  // =========================================================================
  // BOSS 3: GRAND VIVISECTOR MALAKOR (Aether Ward Drone Tether — destroy Drone or Flask to Short-Circuit!)
  // =========================================================================
  if (b.kind === 'boss_malakor') {
    const hasDrone = ctx.room.enemies.some((e) => e.kind === 'oculus_drone' && e.hp > 0);
    if (hasDrone && (bs.vulnerableTimer ?? 0) <= 0) {
      bs.guardKind = 'all';
      bs.guardMitigation = 0.25;
      bs.guardLabel = 'AETHER WARD';
      bs.guardColor = '#5ce1ff';
    } else if (!hasDrone && bs.guardKind === 'all') {
      bs.guardKind = 'none';
      bs.guardLabel = undefined;
    }
    if (bs.action === 'conduit_telegraph') {
      b.vx *= 0.85;
      b.vy *= 0.85;
      bs.actionTimer -= dt;
      if (bs.actionTimer <= 0) {
        bs.action = 'conduit_surge';
        bs.actionTimer = 2.05;
        bs.maxActionTimer = 2.05;
        bs.subTick = 0;
        ctx.sound.playCentralEye();
        ctx.shake = Math.max(ctx.shake, 4.5);
      }
      return;
    }
    if (bs.action === 'conduit_surge') {
      const strafe = steerGroundedLocal(ctx.room, b, toPlayerAng + Math.PI * 0.5, 24);
      b.vx += (Math.cos(strafe) * spd * 0.55 - b.vx) * Math.min(1, dt * 3);
      b.vy += (Math.sin(strafe) * spd * 0.55 - b.vy) * Math.min(1, dt * 3);
      bs.actionTimer -= dt;
      bs.laserAngle += bs.laserSweepDir * (b.phase === 2 ? 1.52 : 1.2) * dt;

      // Electrify all 4 corner pillars with synchronized rotating cyan laser fences!
      const pillars: [number, number][] = [
        [2, 1],
        [10, 1],
        [2, 5],
        [10, 5],
      ];
      for (let i = 0; i < pillars.length; i++) {
        const [pc, pr] = pillars[i];
        const px = ROOM_OFFSET_X + pc * TILE_SIZE + TILE_SIZE / 2;
        const py = ROOM_OFFSET_Y + pr * TILE_SIZE + TILE_SIZE / 2 - 4;
        const a = bs.laserAngle + (i * Math.PI) / 2;
        const ex = px + Math.cos(a) * 88;
        const ey = py + Math.sin(a) * 88;
        ctx.beams.push({
          x1: px,
          y1: py,
          x2: ex,
          y2: ey,
          color: '#5ce1ff',
          coreColor: '#ffffff',
          width: 4.5,
          life: 0.06,
          maxLife: 0.06,
          jagged: true,
          hostile: true,
        });
        const seg = pointToSegmentDistSq(ctx.player.x, ctx.player.y, px, py, ex, ey);
        if (seg.distSq <= (ctx.player.radius + 4) * (ctx.player.radius + 4)) {
          hitPlayer(ctx, 1);
        }
      }

      // Mid-surge cyan pulse volley!
      if (bs.subTick === 0 && bs.actionTimer < 1.05) {
        bs.subTick = 1;
        for (let k = 0; k < 8; k++) {
          fireEnemyBolt(ctx, b.x, b.y, (k / 8) * Math.PI * 2 + b.animTimer, 118, '#5ce1ff', '#ffffff', 4);
        }
        mirrorOculusDroneShot(ctx);
      }

      if (bs.actionTimer <= 0) {
        bs.action = 'idle';
        b.attackCooldown = b.phase === 2 ? 0.95 : 1.25;
      }
      return;
    }
    if (bs.action === 'laser_telegraph') {
      b.vx *= 0.85;
      b.vy *= 0.85;
      bs.actionTimer -= dt;
      if (bs.actionTimer <= 0) {
        bs.action = 'laser_sweep';
        bs.actionTimer = 1.35;
        bs.maxActionTimer = 1.35;
        ctx.sound.playCentralEye();
      }
      return;
    }
    if (bs.action === 'laser_sweep') {
      b.vx *= 0.88;
      b.vy *= 0.88;
      bs.actionTimer -= dt;
      bs.laserAngle += bs.laserSweepDir * (b.phase === 2 ? 1.25 : 0.98) * dt;
      const end = raycastBeam(ctx, b.x, b.y - 4, bs.laserAngle, 320, false);
      ctx.beams.push({
        x1: b.x,
        y1: b.y - 4,
        x2: end.x,
        y2: end.y,
        color: '#4ce0ff',
        coreColor: '#ffffff',
        width: 6,
        life: 0.06,
        maxLife: 0.06,
        hostile: true,
      });
      const seg = pointToSegmentDistSq(ctx.player.x, ctx.player.y, b.x, b.y - 4, end.x, end.y);
      if (seg.distSq <= (ctx.player.radius + 5) * (ctx.player.radius + 5)) {
        hitPlayer(ctx, 2);
      }
      if (bs.actionTimer <= 0) {
        bs.action = 'idle';
        b.attackCooldown = b.phase === 2 ? 1.0 : 1.35;
      }
      return;
    }
    if (bs.action === 'blink_charge') {
      b.vx *= 0.8;
      b.vy *= 0.8;
      bs.actionTimer -= dt;
      if (bs.actionTimer <= 0) {
        // Leave twin volatile alchemy bombs at departure point!
        spawnBomb(ctx, b.x, b.y, false, -75, 0);
        spawnBomb(ctx, b.x, b.y, false, 75, 0);
        ctx.particles.spawnShockwave(b.x, b.y, 38, '#5ce1ff', 0.28);
        b.x = bs.targetX;
        b.y = bs.targetY;
        bs.invulnTimer = Math.max(bs.invulnTimer ?? 0, 0.55);
        ctx.particles.spawnShockwave(b.x, b.y, 48, '#5ce1ff', 0.3);
        ctx.sound.playCentralEye();
        for (let k = 0; k < 12; k++) {
          fireEnemyBolt(ctx, b.x, b.y, (k / 12) * Math.PI * 2 + b.animTimer, 132, '#4ce0ff', '#ffffff', 4);
        }
        mirrorOculusDroneShot(ctx);
        if ((bs.vulnerableTimer ?? 0) <= 0 && (bs.guardCooldown ?? 0) <= 0) {
          spawnMalakorOculusDrone(ctx, b);
        }
        bs.action = 'idle';
        b.attackCooldown = 1.0;
      }
      return;
    }

    const strafe = steerGroundedLocal(ctx.room, b, toPlayerAng + Math.sin(b.animTimer * 1.7) * 1.2, 26);
    b.vx += (Math.cos(strafe) * spd - b.vx) * Math.min(1, dt * 3.2);
    b.vy += (Math.sin(strafe) * spd - b.vy) * Math.min(1, dt * 3.2);
    if (b.attackCooldown <= 0) {
      const choice = bs.patternIndex % 4;
      bs.patternIndex++;
      if (choice === 0) {
        bs.action = 'laser_telegraph';
        bs.actionTimer = 0.65;
        bs.maxActionTimer = 0.65;
        bs.laserArms = 1;
        bs.laserSweepDir = ctx.rng.chance(0.5) ? 1 : -1;
        bs.laserAngle = toPlayerAng - bs.laserSweepDir * 0.72;
        ctx.sound.playBossTelegraph('laser');
        ctx.particles.spawnText(b.x, b.y - 28, 'LANTERN BEAM!', '#7ae8ff', 0.75);
      } else if (choice === 1) {
        const fan = b.phase === 2 ? 3 : 2;
        for (let k = -fan; k <= fan; k++) {
          fireEnemyBolt(ctx, b.x, b.y, toPlayerAng + k * 0.16, 155, '#ff4d6a', '#ffe6eb', 4);
        }
        mirrorOculusDroneShot(ctx);
        if (b.phase === 2) {
          // Phase II: 4-way Volatile Cross-Bombs!
          const dirs = [
            [140, 0],
            [-140, 0],
            [0, 135],
            [0, -135],
          ];
          for (const [vx, vy] of dirs) {
            spawnBomb(ctx, b.x, b.y, false, vx, vy);
          }
          ctx.particles.spawnText(b.x, b.y - 28, 'CROSS-BOMBS!', '#ffb366', 0.75);
        } else {
          spawnBomb(ctx, b.x, b.y, false, Math.cos(toPlayerAng) * 165, Math.sin(toPlayerAng) * 165);
        }
        b.attackCooldown = b.phase === 2 ? 1.15 : 1.45;
      } else if (choice === 2) {
        // Conduit Surge: electrify all 4 corner pillars into rotating laser fences!
        bs.action = 'conduit_telegraph';
        bs.actionTimer = 0.62;
        bs.maxActionTimer = 0.62;
        bs.laserSweepDir = ctx.rng.chance(0.5) ? 1 : -1;
        bs.laserAngle = 0.35;
        ctx.sound.playBossTelegraph('laser');
        ctx.particles.spawnText(b.x, b.y - 28, 'CONDUIT SURGE!', '#5ce1ff', 0.85);
      } else {
        if (b.phase === 2) {
          const quads = [
            [ROOM_OFFSET_X + 80, ROOM_OFFSET_Y + 56],
            [ROOM_OFFSET_X + ROOM_INNER_W - 80, ROOM_OFFSET_Y + 56],
            [ROOM_OFFSET_X + 80, ROOM_OFFSET_Y + ROOM_INNER_H - 56],
            [ROOM_OFFSET_X + ROOM_INNER_W - 80, ROOM_OFFSET_Y + ROOM_INNER_H - 56],
          ].sort((q1, q2) => dist(q2[0], q2[1], b.x, b.y) - dist(q1[0], q1[1], b.x, b.y));
          bs.action = 'blink_charge';
          bs.actionTimer = 0.45;
          bs.maxActionTimer = 0.45;
          bs.targetX = quads[0][0];
          bs.targetY = quads[0][1];
          ctx.sound.playBossTelegraph('blink');
          ctx.particles.spawnText(b.x, b.y - 28, 'AETHER BLINK!', '#8cf0ff', 0.65);
        } else {
          for (let k = 0; k < 12; k++) {
            fireEnemyBolt(ctx, b.x, b.y, (k / 12) * Math.PI * 2 + b.animTimer, 128, '#4ce0ff', '#ffffff', 4);
          }
          if ((bs.vulnerableTimer ?? 0) <= 0 && (bs.guardCooldown ?? 0) <= 0) {
            spawnMalakorOculusDrone(ctx, b);
          }
          b.attackCooldown = 1.35;
        }
      }
    }
    return;
  }

  // =========================================================================
  // BOSS 4: IGNIS-KAR, THE IRON CENSER (Anvil Leap + Twin Censer Orbit + Forge Breath!)
  // =========================================================================
  if (b.kind === 'boss_ignis') {
    if (bs.action === 'anvil_leap_rise') {
      bs.actionTimer -= dt;
      const t = 1 - clamp(bs.actionTimer / Math.max(0.01, bs.maxActionTimer), 0, 1);
      bs.jumpHeight = t * 88;
      if (t < 0.6) {
        bs.targetX = clamp(ctx.player.x, ROOM_OFFSET_X + 34, ROOM_OFFSET_X + ROOM_INNER_W - 34);
        bs.targetY = clamp(ctx.player.y, ROOM_OFFSET_Y + 34, ROOM_OFFSET_Y + ROOM_INNER_H - 34);
      }
      b.x += (bs.targetX - b.x) * Math.min(1, dt * 4.5);
      b.y += (bs.targetY - b.y) * Math.min(1, dt * 4.5);
      b.vx = 0;
      b.vy = 0;
      if (bs.actionTimer <= 0) {
        bs.action = 'anvil_leap_fall';
        bs.actionTimer = 0.38;
        bs.maxActionTimer = 0.38;
      }
      return;
    }
    if (bs.action === 'anvil_leap_fall') {
      bs.actionTimer -= dt;
      const t = clamp(bs.actionTimer / Math.max(0.01, bs.maxActionTimer), 0, 1);
      bs.jumpHeight = t * t * 88;
      b.x += (bs.targetX - b.x) * Math.min(1, dt * 9);
      b.y += (bs.targetY - b.y) * Math.min(1, dt * 9);
      if (bs.actionTimer <= 0) {
        bs.action = 'idle';
        bs.jumpHeight = 0;
        ctx.sound.playBombExplode();
        ctx.shake = Math.max(ctx.shake, 8.5);
        ctx.particles.spawnShockwave(b.x, b.y, 76, '#ff6a1f', 0.36);
        ctx.particles.spawnBurst(b.x, b.y, 26, '#ff8533', 45, 165, 0.22, 0.55, 3);
        ctx.particles.addDecal(ctx.room.decals, b.x, b.y, 'crater', '#1c0b09', 18);

        // Erupt Magma Fissure Lines (`+` or `x`, BOTH in Phase II!)
        const fireAxes = (offset: number) => {
          for (let k = 0; k < 4; k++) {
            const a = (k * Math.PI) / 2 + offset;
            for (const spdWave of [96, 134, 170]) {
              fireEnemyBolt(ctx, b.x, b.y, a, spdWave, '#ff6a1f', '#fff29e', 4.5);
            }
          }
        };
        if (b.phase === 2) {
          fireAxes(0);
          fireAxes(Math.PI / 4);
          ctx.pools.push({
            x: b.x,
            y: b.y,
            radius: 30,
            kind: 'napalm',
            life: 5.5,
            maxLife: 5.5,
            damagePerSec: 1,
            fromPlayer: false,
            tickTimer: 0.25,
          });
        } else {
          fireAxes(bs.patternIndex % 2 === 1 ? Math.PI / 4 : 0);
        }

        if (dist(b.x, b.y, ctx.player.x, ctx.player.y) <= 40) {
          hitPlayer(ctx, 2);
        }
        b.attackCooldown = b.phase === 2 ? 1.05 : 1.35;
      }
      return;
    }
    if (bs.action === 'censer_orbit') {
      const chase = getGroundedChaseAngle(ctx.room, b, ctx.player.x, ctx.player.y);
      b.vx += (Math.cos(chase) * spd * 0.55 - b.vx) * Math.min(1, dt * 3);
      b.vy += (Math.sin(chase) * spd * 0.55 - b.vy) * Math.min(1, dt * 3);
      bs.actionTimer -= dt;
      const prog = 1 - clamp(bs.actionTimer / Math.max(0.01, bs.maxActionTimer), 0, 1);

      // Phase II reverses twin censer spin mid-swing!
      if (b.phase === 2 && bs.subTick === 0 && prog >= 0.5) {
        bs.subTick = 1;
        bs.laserSweepDir *= -1;
        ctx.sound.playBossTelegraph('charge');
        ctx.particles.spawnShockwave(b.x, b.y, 44, '#ffe066', 0.24);
        ctx.particles.spawnText(b.x, b.y - 30, 'REVERSE SWING!', '#ffe066', 0.75);
      }

      bs.laserAngle += bs.laserSweepDir * (b.phase === 2 ? 3.2 : 2.55) * dt;
      const orbitR = 32 + Math.sin(prog * Math.PI) * 66;
      const emitSpark = Math.floor((bs.actionTimer + dt) / 0.22) !== Math.floor(bs.actionTimer / 0.22);

      for (let i = 0; i < 2; i++) {
        const a = bs.laserAngle + i * Math.PI;
        const cx = b.x + Math.cos(a) * orbitR;
        const cy = b.y + Math.sin(a) * (orbitR * 0.82);
        if (dist(cx, cy, ctx.player.x, ctx.player.y) <= 10 + ctx.player.radius) {
          hitPlayer(ctx, 2);
        }
        if (emitSpark) {
          fireEnemyBolt(ctx, cx, cy, a, 108, '#ff7b29', '#fff5bd', 3.6);
          ctx.particles.spawnBurst(cx, cy, 3, '#ffaa33', 15, 50, 0.12, 0.28, 2);
        }
      }

      if (bs.actionTimer <= 0) {
        bs.action = 'idle';
        // Tactical Counterplay Payoff: After Sealed Furnace Twin-Censer spin, Ignis-Kar OVERHEATS & opens Exhaust Vents!
        triggerBossVulnerability(ctx, b, 3.5, 1.75, 'VENTS EXPOSED!', true);
        ctx.particles.spawnBurst(b.x, b.y - 8, 18, '#fff5cc', 25, 110, 0.22, 0.55, 2.5);
        b.attackCooldown = b.phase === 2 ? 2.15 : 2.45;
      }
      return;
    }
    if (bs.action === 'forge_breath') {
      b.vx *= 0.82;
      b.vy *= 0.82;
      bs.actionTimer -= dt;
      const elapsed = bs.maxActionTimer - bs.actionTimer;
      // Gently turn toward player during breath cone
      const diff = Math.atan2(Math.sin(toPlayerAng - bs.laserAngle), Math.cos(toPlayerAng - bs.laserAngle));
      bs.laserAngle += clamp(diff, -0.75 * dt, 0.75 * dt);
      if (elapsed >= 0.42) {
        if (Math.floor((bs.actionTimer + dt) / 0.11) !== Math.floor(bs.actionTimer / 0.11)) {
          const spread = ctx.rng.range(-0.46, 0.46);
          const emberSpd = ctx.rng.range(125, 168);
          fireEnemyBolt(ctx, b.x, b.y, bs.laserAngle + spread, emberSpd, '#ff6a1f', '#fff5bd', 4.0);
          if (b.phase === 2) {
            fireEnemyBolt(ctx, b.x, b.y, bs.laserAngle - spread * 0.8, emberSpd * 0.92, '#ffaa33', '#ffffff', 3.8);
          }
        }
      }
      if (bs.actionTimer <= 0) {
        bs.action = 'idle';
        bs.guardKind = 'none';
        bs.guardLabel = undefined;
        b.attackCooldown = b.phase === 2 ? 0.95 : 1.25;
      }
      return;
    }

    const chaseAng = getGroundedChaseAngle(ctx.room, b, ctx.player.x, ctx.player.y);
    b.vx += (Math.cos(chaseAng) * spd - b.vx) * Math.min(1, dt * 3.2);
    b.vy += (Math.sin(chaseAng) * spd - b.vy) * Math.min(1, dt * 3.2);
    if (b.attackCooldown <= 0) {
      const choice = bs.patternIndex % 3;
      bs.patternIndex++;
      if (choice === 0) {
        bs.guardKind = 'none';
        bs.guardLabel = undefined;
        bs.action = 'anvil_leap_rise';
        bs.actionTimer = 0.52;
        bs.maxActionTimer = 0.52;
        bs.targetX = ctx.player.x;
        bs.targetY = ctx.player.y;
        ctx.sound.playBossTelegraph('slam');
        ctx.particles.spawnText(b.x, b.y - 28, 'ANVIL SLAM!', '#ff9642', 0.75);
      } else if (choice === 1) {
        bs.action = 'censer_orbit';
        bs.actionTimer = 2.2;
        bs.maxActionTimer = 2.2;
        bs.subTick = 0;
        bs.laserSweepDir = ctx.rng.chance(0.5) ? 1 : -1;
        bs.laserAngle = toPlayerAng + Math.PI * 0.5;
        if ((bs.vulnerableTimer ?? 0) <= 0) {
          bs.guardKind = 'all';
          bs.guardMitigation = 0.3;
          bs.guardLabel = 'SEALED FURNACE';
          bs.guardColor = '#ff7b29';
        }
        ctx.sound.playBossTelegraph('charge');
        ctx.particles.spawnText(b.x, b.y - 28, 'SEALED FURNACE!', '#ffaa33', 0.8);
      } else {
        bs.action = 'forge_breath';
        bs.actionTimer = 1.25;
        bs.maxActionTimer = 1.25;
        bs.laserAngle = toPlayerAng;
        if ((bs.vulnerableTimer ?? 0) <= 0) {
          bs.guardKind = 'all';
          bs.guardMitigation = 0.3;
          bs.guardLabel = 'SEALED FURNACE';
          bs.guardColor = '#ff7b29';
        }
        ctx.sound.playBossTelegraph('laser');
        ctx.particles.spawnText(b.x, b.y - 28, 'FORGE BREATH!', '#ff7b29', 0.75);
      }
    }
    return;
  }

  // =========================================================================
  // BOSS 5: VELORA, THE FROSTED MIRROR (Refraction Veil — shatter ALL Floating Frost Mirrors to break!)
  // =========================================================================
  if (b.kind === 'boss_velora') {
    const liveMirrors = ctx.room.enemies.filter((m) => m.kind === 'ice_mirror' && m.hp > 0);
    if (liveMirrors.length > 0 && (bs.vulnerableTimer ?? 0) <= 0) {
      bs.guardKind = 'all';
      bs.guardMitigation = 0.25;
      bs.guardLabel = 'REFRACTION VEIL';
      bs.guardColor = '#80f5ff';
    } else if (liveMirrors.length === 0 && bs.guardKind === 'all') {
      bs.guardKind = 'none';
      bs.guardLabel = undefined;
    }
    if (bs.action === 'mirror_beam_telegraph') {
      b.vx *= 0.85;
      b.vy *= 0.85;
      bs.actionTimer -= dt;
      const mirrors = ctx.room.enemies.filter((m) => m.kind === 'ice_mirror' && m.hp > 0 && m.spawnTimer <= 0);
      if (mirrors.length > 0 && bs.actionTimer > 0.28) {
        const last = mirrors[mirrors.length - 1];
        bs.laserAngle = angleBetween(last.x, last.y, ctx.player.x, ctx.player.y);
      }
      if (bs.actionTimer <= 0) {
        bs.action = 'mirror_beam_fire';
        bs.actionTimer = 1.25;
        bs.maxActionTimer = 1.25;
        ctx.sound.playCentralEye();
      }
      return;
    }
    if (bs.action === 'mirror_beam_fire') {
      b.vx *= 0.88;
      b.vy *= 0.88;
      bs.actionTimer -= dt;
      bs.laserAngle += bs.laserSweepDir * (b.phase === 2 ? 0.56 : 0.34) * dt;
      const mirrors = ctx.room.enemies.filter((m) => m.kind === 'ice_mirror' && m.hp > 0 && m.spawnTimer <= 0);
      const emitBeamSeg = (x1: number, y1: number, x2: number, y2: number) => {
        ctx.beams.push({
          x1,
          y1,
          x2,
          y2,
          color: '#7ae8ff',
          coreColor: '#ffffff',
          width: 5.5,
          life: 0.06,
          maxLife: 0.06,
          hostile: true,
        });
        const seg = pointToSegmentDistSq(ctx.player.x, ctx.player.y, x1, y1, x2, y2);
        if (seg.distSq <= (ctx.player.radius + 4) * (ctx.player.radius + 4)) {
          hitPlayer(ctx, 2);
        }
      };

      if (mirrors.length > 0) {
        let prevX = b.x;
        let prevY = b.y;
        for (const m of mirrors) {
          emitBeamSeg(prevX, prevY, m.x, m.y);
          prevX = m.x;
          prevY = m.y;
        }
        const exit1 = raycastBeam(ctx, prevX, prevY, bs.laserAngle, 290, false);
        emitBeamSeg(prevX, prevY, exit1.x, exit1.y);
        if (b.phase === 2) {
          const exit2 = raycastBeam(ctx, prevX, prevY, bs.laserAngle + Math.PI, 290, false);
          emitBeamSeg(prevX, prevY, exit2.x, exit2.y);
        }
      } else {
        const end = raycastBeam(ctx, b.x, b.y, bs.laserAngle, 300, false);
        emitBeamSeg(b.x, b.y, end.x, end.y);
      }

      if (bs.actionTimer <= 0) {
        bs.action = 'idle';
        b.attackCooldown = b.phase === 2 ? 0.95 : 1.25;
      }
      return;
    }
    if (bs.action === 'blizzard_spiral') {
      const orbit = toPlayerAng + Math.PI * 0.45 * bs.laserSweepDir;
      b.vx += (Math.cos(orbit) * spd * 0.85 - b.vx) * Math.min(1, dt * 3.5);
      b.vy += (Math.sin(orbit) * spd * 0.85 - b.vy) * Math.min(1, dt * 3.5);
      bs.actionTimer -= dt;
      bs.laserAngle += bs.laserSweepDir * 2.1 * dt;
      if (Math.floor((bs.actionTimer + dt) / 0.17) !== Math.floor(bs.actionTimer / 0.17)) {
        const arms = b.phase === 2 ? 5 : 4;
        for (let k = 0; k < arms; k++) {
          fireEnemyBolt(ctx, b.x, b.y, bs.laserAngle + (k / arms) * Math.PI * 2, 126, '#80f5ff', '#ffffff', 4.0);
        }
      }
      if (bs.actionTimer <= 0) {
        bs.action = 'idle';
        b.attackCooldown = b.phase === 2 ? 0.95 : 1.25;
      }
      return;
    }

    const orbit = toPlayerAng + Math.PI * 0.38 * (b.phase === 2 ? -1 : 1);
    b.vx += (Math.cos(orbit) * spd - b.vx) * Math.min(1, dt * 3.2);
    b.vy += (Math.sin(orbit) * spd - b.vy) * Math.min(1, dt * 3.2);
    if (b.attackCooldown <= 0) {
      const choice = bs.patternIndex % 3;
      bs.patternIndex++;
      if (choice === 0) {
        const mirrors =
          (bs.vulnerableTimer ?? 0) <= 0 && (bs.guardCooldown ?? 0) <= 0
            ? ensureVeloraMirrors(ctx, b, b.phase === 2 ? 3 : 2)
            : ctx.room.enemies.filter((m) => m.kind === 'ice_mirror' && m.hp > 0);
        bs.action = 'mirror_beam_telegraph';
        bs.actionTimer = 0.72;
        bs.maxActionTimer = 0.72;
        bs.laserSweepDir = ctx.rng.chance(0.5) ? 1 : -1;
        const anchor = mirrors.length > 0 ? mirrors[mirrors.length - 1] : b;
        bs.laserAngle = angleBetween(anchor.x, anchor.y, ctx.player.x, ctx.player.y);
        ctx.sound.playBossTelegraph('laser');
        ctx.particles.spawnText(b.x, b.y - 28, 'PRISM REFRACTION!', '#a8f2ff', 0.8);
      } else if (choice === 1) {
        bs.action = 'blizzard_spiral';
        bs.actionTimer = 1.65;
        bs.maxActionTimer = 1.65;
        bs.invulnTimer = Math.max(bs.invulnTimer ?? 0, 0.55);
        bs.laserSweepDir = ctx.rng.chance(0.5) ? 1 : -1;
        bs.laserAngle = toPlayerAng;
        ctx.sound.playBossTelegraph('charge');
        ctx.particles.spawnText(b.x, b.y - 28, 'BLIZZARD SPIRAL!', '#c4fbff', 0.8);
      } else {
        const half = b.phase === 2 ? 3 : 2;
        for (let k = -half; k <= half; k++) {
          fireEnemyBolt(ctx, b.x, b.y, toPlayerAng + k * 0.17, 162, '#99f2ff', '#ffffff', 4.2);
        }
        ctx.particles.spawnShockwave(b.x, b.y, 34, '#a8f2ff', 0.24);
        b.attackCooldown = b.phase === 2 ? 1.0 : 1.3;
      }
    }
    return;
  }

  // =========================================================================
  // BOSS 6: XYLOS, THE MYCELIAL OVERMIND (Ironbark Shell — sever Spore Stalks or Scorch Roots to Expose Heart!)
  // =========================================================================
  if (b.kind === 'boss_xylos') {
    const liveStalks = ctx.room.enemies.filter((s) => s.kind === 'spore_stalk' && s.hp > 0);
    if (liveStalks.length > 0 && (bs.vulnerableTimer ?? 0) <= 0) {
      bs.guardKind = 'all';
      bs.guardMitigation = 0.3;
      bs.guardLabel = 'IRONBARK SHELL';
      bs.guardColor = '#a3ff57';
    } else if (liveStalks.length === 0 && bs.guardKind === 'all') {
      bs.guardKind = 'none';
      bs.guardLabel = undefined;
    }
    if (bs.action === 'burrow_dive') {
      b.vx = 0;
      b.vy = 0;
      bs.actionTimer -= dt;
      if (Math.random() < 0.45) {
        ctx.particles.spawnBurst(bs.targetX, bs.targetY, 2, '#f576d1', 12, 45, 0.14, 0.3, 2);
      }
      if (bs.actionTimer <= 0) {
        // Re-emerge violently from the fungal roots at destination quadrant!
        b.x = bs.targetX;
        b.y = bs.targetY;
        b.submergeTimer = 0;
        bs.action = 'idle';
        ctx.sound.playBombExplode();
        ctx.shake = Math.max(ctx.shake, 7.5);
        ctx.particles.spawnShockwave(b.x, b.y, 74, '#a3ff57', 0.34);
        ctx.particles.spawnBurst(b.x, b.y, 26, '#f576d1', 42, 155, 0.2, 0.52, 3);
        ctx.particles.addDecal(ctx.room.decals, b.x, b.y, 'acid_stain', '#3b1540', 18);

        // Spread creeping mycelium under Xylos's emergence tile
        const ec = clamp(Math.floor((b.x - ROOM_OFFSET_X) / TILE_SIZE), 1, ROOM_COLS - 2);
        const er = clamp(Math.floor((b.y - ROOM_OFFSET_Y) / TILE_SIZE), 1, ROOM_ROWS - 2);
        if (ctx.room.tiles[er][ec] === 'floor') {
          ctx.room.tiles[er][ec] = 'mycelium';
        }

        const ring = b.phase === 2 ? 12 : 10;
        for (let k = 0; k < ring; k++) {
          const a = (k / ring) * Math.PI * 2 + toPlayerAng;
          fireEnemyBolt(ctx, b.x, b.y, a, 118, k % 2 === 0 ? '#a3ff57' : '#f576d1', '#f7ffd9', 4.2);
        }
        if (dist(b.x, b.y, ctx.player.x, ctx.player.y) <= 42) {
          hitPlayer(ctx, 2);
        }
        if ((bs.vulnerableTimer ?? 0) <= 0 && (bs.guardCooldown ?? 0) <= 0) {
          ensureXylosStalks(ctx, b, 2);
        }
        b.attackCooldown = b.phase === 2 ? 0.95 : 1.25;
      }
      return;
    }

    if (bs.action === 'mycelial_wave') {
      b.vx *= 0.82;
      b.vy *= 0.82;
      bs.actionTimer -= dt;
      if (Math.floor((bs.actionTimer + dt) / 0.24) !== Math.floor(bs.actionTimer / 0.24)) {
        const tx = ctx.player.x + ctx.rng.range(-56, 56);
        const ty = ctx.player.y + ctx.rng.range(-48, 48);
        fireEnemyAcidLob(ctx, b.x, b.y - 10, tx, ty, 'spore');
        fireEnemyBolt(ctx, b.x, b.y, toPlayerAng + ctx.rng.range(-0.22, 0.22), 146, '#a3ff57', '#ffffff', 3.8);
      }
      if (bs.actionTimer <= 0) {
        bs.action = 'idle';
        b.attackCooldown = b.phase === 2 ? 0.95 : 1.3;
      }
      return;
    }

    if (bs.action === 'biolum_barrage') {
      b.vx *= 0.85;
      b.vy *= 0.85;
      bs.actionTimer -= dt;
      bs.laserAngle += bs.laserSweepDir * 1.95 * dt;
      if (Math.floor((bs.actionTimer + dt) / 0.16) !== Math.floor(bs.actionTimer / 0.16)) {
        const arms = b.phase === 2 ? 4 : 3;
        for (let k = 0; k < arms; k++) {
          const a = bs.laserAngle + (k / arms) * Math.PI * 2;
          fireEnemyBolt(ctx, b.x, b.y, a, 124, k % 2 === 0 ? '#f576d1' : '#a3ff57', '#ffffff', 4.0);
        }
        // Slow drifting bioluminescent spore mines (full heart heavy hit!)
        if (Math.floor(bs.actionTimer * 6) % 3 === 0) {
          fireEnemyBolt(ctx, b.x, b.y, toPlayerAng + ctx.rng.range(-0.6, 0.6), 56, '#e65cb8', '#d9ff8c', 5.5, undefined, false, 0, 4.2, 2);
        }
      }
      if (bs.actionTimer <= 0) {
        bs.action = 'idle';
        if (b.phase === 2) {
          spawnXylosHusks(ctx, b);
        }
        b.attackCooldown = b.phase === 2 ? 0.95 : 1.25;
      }
      return;
    }

    // Slow root-tethered drift toward player between burrowing cycles
    const chase = getGroundedChaseAngle(ctx.room, b, ctx.player.x, ctx.player.y);
    b.vx += (Math.cos(chase) * spd * 0.65 - b.vx) * Math.min(1, dt * 3.0);
    b.vy += (Math.sin(chase) * spd * 0.65 - b.vy) * Math.min(1, dt * 3.0);

    if (b.attackCooldown <= 0) {
      const choice = bs.patternIndex % 3;
      bs.patternIndex++;
      if (choice === 0) {
        // Burrow and re-emerge in a fresh quadrant!
        const quads: [number, number][] = [
          [ROOM_OFFSET_X + ROOM_INNER_W * 0.28, ROOM_OFFSET_Y + ROOM_INNER_H * 0.3],
          [ROOM_OFFSET_X + ROOM_INNER_W * 0.72, ROOM_OFFSET_Y + ROOM_INNER_H * 0.3],
          [ROOM_OFFSET_X + ROOM_INNER_W * 0.28, ROOM_OFFSET_Y + ROOM_INNER_H * 0.7],
          [ROOM_OFFSET_X + ROOM_INNER_W * 0.72, ROOM_OFFSET_Y + ROOM_INNER_H * 0.7],
        ];
        const farQuads = quads.filter(([qx, qy]) => dist(qx, qy, b.x, b.y) > 75);
        const [tx, ty] = ctx.rng.pick(farQuads.length > 0 ? farQuads : quads);
        bs.action = 'burrow_dive';
        bs.actionTimer = 0.78;
        bs.maxActionTimer = 0.78;
        bs.targetX = tx;
        bs.targetY = ty;
        b.submergeTimer = 0.82;
        ctx.sound.playBossTelegraph('slam');
        ctx.particles.spawnShockwave(b.x, b.y, 44, '#f576d1', 0.28);
        ctx.particles.spawnText(b.x, b.y - 28, 'ROOT BURROW!', '#c9ff73', 0.78);
      } else if (choice === 1) {
        bs.action = 'mycelial_wave';
        bs.actionTimer = b.phase === 2 ? 1.15 : 0.92;
        bs.maxActionTimer = bs.actionTimer;
        ctx.sound.playBossTelegraph('charge');
        ctx.particles.spawnText(b.x, b.y - 28, 'MYCELIAL WAVE!', '#f576d1', 0.78);
      } else {
        bs.action = 'biolum_barrage';
        bs.actionTimer = b.phase === 2 ? 1.75 : 1.35;
        bs.maxActionTimer = bs.actionTimer;
        bs.laserSweepDir = ctx.rng.chance(0.5) ? 1 : -1;
        bs.laserAngle = toPlayerAng;
        ctx.sound.playBossTelegraph('laser');
        ctx.particles.spawnText(b.x, b.y - 28, 'BIOLUMINESCENT BARRAGE!', '#a3ff57', 0.85);
      }
    }
    return;
  }

  // =========================================================================
  // BOSS 7: ASTRAEOS, THE GRAND ASTROLABE (Orbital Alignment Ward — shatter the glowing ACTIVE Star Node!)
  // =========================================================================
  if (b.kind === 'boss_astraeos') {
    const liveNodes = ctx.room.enemies.filter((n) => n.kind === 'star_node' && n.hp > 0);
    if (liveNodes.length > 0 && (bs.vulnerableTimer ?? 0) <= 0) {
      bs.guardKind = 'all';
      bs.guardMitigation = 0.25;
      bs.guardLabel = 'ORBITAL WARD';
      bs.guardColor = '#ffe382';
      if (!bs.activeStarNodeId || !liveNodes.some((n) => n.id === bs.activeStarNodeId)) {
        bs.activeStarNodeId = liveNodes[0].id;
        bs.starCycleTimer = 5.0;
      } else {
        bs.starCycleTimer = (bs.starCycleTimer ?? 5.0) - dt;
        if (bs.starCycleTimer <= 0) {
          bs.starCycleTimer = 5.0;
          if (liveNodes.length > 1) {
            const curIdx = liveNodes.findIndex((n) => n.id === bs.activeStarNodeId);
            const nextNode = liveNodes[(curIdx + 1) % liveNodes.length];
            bs.activeStarNodeId = nextNode.id;
            ctx.particles.spawnShockwave(nextNode.x, nextNode.y, 32, '#fff5b8', 0.26);
            ctx.particles.spawnText(nextNode.x, nextNode.y - 16, 'ACTIVE STAR!', '#ffe382', 0.62);
          }
        }
      }
    } else if (liveNodes.length === 0 && bs.guardKind === 'all') {
      bs.guardKind = 'none';
      bs.guardLabel = undefined;
      bs.activeStarNodeId = undefined;
    }
    if (bs.action === 'astral_ring_telegraph') {
      b.vx *= 0.85;
      b.vy *= 0.85;
      bs.actionTimer -= dt;
      if (bs.actionTimer <= 0) {
        bs.action = 'astral_ring_fire';
        bs.actionTimer = b.phase === 2 ? 1.65 : 1.4;
        bs.maxActionTimer = bs.actionTimer;
        ctx.sound.playCentralEye();
      }
      return;
    }

    if (bs.action === 'astral_ring_fire') {
      b.vx *= 0.88;
      b.vy *= 0.88;
      bs.actionTimer -= dt;
      bs.laserAngle += bs.laserSweepDir * (b.phase === 2 ? 0.72 : 0.54) * dt;
      for (let k = 0; k < 4; k++) {
        const a = bs.laserAngle + (k * Math.PI) / 2;
        const end = raycastBeam(ctx, b.x, b.y, a, 320, false);
        ctx.beams.push({
          x1: b.x,
          y1: b.y,
          x2: end.x,
          y2: end.y,
          color: k % 2 === 0 ? '#ffe382' : '#9ce8ff',
          coreColor: '#ffffff',
          width: 5.5,
          life: 0.06,
          maxLife: 0.06,
          hostile: true,
        });
        const seg = pointToSegmentDistSq(ctx.player.x, ctx.player.y, b.x, b.y, end.x, end.y);
        if (seg.distSq <= (ctx.player.radius + 4) * (ctx.player.radius + 4)) {
          hitPlayer(ctx, 2);
        }
      }
      // Phase II synchronized twin-arc bolts spraying between the orbital beam quadrants!
      if (b.phase === 2 && Math.floor((bs.actionTimer + dt) / 0.28) !== Math.floor(bs.actionTimer / 0.28)) {
        for (let k = 0; k < 4; k++) {
          const a = bs.laserAngle + (k * Math.PI) / 2 + Math.PI / 4;
          fireEnemyBolt(ctx, b.x, b.y, a, 128, '#d996ff', '#ffffff', 3.8);
        }
      }
      if (bs.actionTimer <= 0) {
        bs.action = 'idle';
        b.attackCooldown = b.phase === 2 ? 0.9 : 1.2;
      }
      return;
    }

    if (bs.action === 'constellation_telegraph') {
      b.vx *= 0.86;
      b.vy *= 0.86;
      bs.actionTimer -= dt;
      if (bs.actionTimer <= 0) {
        bs.action = 'constellation_fire';
        bs.actionTimer = 1.55;
        bs.maxActionTimer = 1.55;
        ctx.sound.playCentralEye();
      }
      return;
    }

    if (bs.action === 'constellation_fire') {
      const orbit = toPlayerAng + Math.PI * 0.4;
      b.vx += (Math.cos(orbit) * spd * 0.7 - b.vx) * Math.min(1, dt * 3);
      b.vy += (Math.sin(orbit) * spd * 0.7 - b.vy) * Math.min(1, dt * 3);
      bs.actionTimer -= dt;
      const nodes = ctx.room.enemies.filter((n) => n.kind === 'star_node' && n.hp > 0 && n.spawnTimer <= 0);
      if (nodes.length >= 2) {
        // Connect Constellation Star Nodes sequentially around the perimeter loop!
        const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
        const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
        const ordered = [...nodes].sort((a, c) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(c.y - cy, c.x - cx));
        const linkCount = ordered.length >= 3 ? ordered.length : 1;
        for (let i = 0; i < linkCount; i++) {
          const a = ordered[i];
          const c = ordered[(i + 1) % ordered.length];
          ctx.beams.push({
            x1: a.x,
            y1: a.y,
            x2: c.x,
            y2: c.y,
            color: '#ffe382',
            coreColor: '#ffffff',
            width: 4.5,
            life: 0.06,
            maxLife: 0.06,
            hostile: true,
          });
          const seg = pointToSegmentDistSq(ctx.player.x, ctx.player.y, a.x, a.y, c.x, c.y);
          if (seg.distSq <= (ctx.player.radius + 4) * (ctx.player.radius + 4)) {
            hitPlayer(ctx, 2);
          }
        }
      }
      if (Math.floor((bs.actionTimer + dt) / 0.42) !== Math.floor(bs.actionTimer / 0.42)) {
        fireEnemyBolt(ctx, b.x, b.y, toPlayerAng - 0.16, 146, '#9ce8ff', '#ffffff', 3.8);
        fireEnemyBolt(ctx, b.x, b.y, toPlayerAng + 0.16, 146, '#ffe382', '#ffffff', 3.8);
      }
      if (bs.actionTimer <= 0) {
        bs.action = 'idle';
        b.attackCooldown = b.phase === 2 ? 0.9 : 1.25;
      }
      return;
    }

    if (bs.action === 'gravity_pulse') {
      // Phase II Celestial Singularity: smoothly pulls then pushes Beholder while weaving counter-rotating starlight spirals!
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      b.vx += (cx - b.x) * Math.min(1, dt * 3.5);
      b.vy += (cy - b.y) * Math.min(1, dt * 3.5);
      bs.actionTimer -= dt;
      const prog = 1 - clamp(bs.actionTimer / Math.max(0.01, bs.maxActionTimer), 0, 1);
      if (prog < 0.08 && (bs.invulnTimer ?? 0) <= 0) {
        bs.invulnTimer = 0.75;
      }
      const pulling = prog < 0.5;
      const angToBoss = angleBetween(ctx.player.x, ctx.player.y, b.x, b.y);
      const force = pulling ? 175 : -185;
      ctx.player.vx += Math.cos(angToBoss) * force * dt * 2.1;
      ctx.player.vy += Math.sin(angToBoss) * force * dt * 2.1;

      bs.laserAngle += (pulling ? 1.85 : -2.1) * dt;
      if (Math.floor((bs.actionTimer + dt) / 0.17) !== Math.floor(bs.actionTimer / 0.17)) {
        for (let k = 0; k < 4; k++) {
          const a = bs.laserAngle + (k * Math.PI) / 2;
          fireEnemyBolt(ctx, b.x, b.y, a, 122, k % 2 === 0 ? '#ffe382' : '#9ce8ff', '#ffffff', 3.8);
        }
      }
      if (bs.actionTimer <= 0) {
        bs.action = 'idle';
        b.attackCooldown = 0.95;
      }
      return;
    }

    const orbit = toPlayerAng + Math.PI * 0.38 * (b.phase === 2 ? -1 : 1);
    b.vx += (Math.cos(orbit) * spd - b.vx) * Math.min(1, dt * 3.2);
    b.vy += (Math.sin(orbit) * spd - b.vy) * Math.min(1, dt * 3.2);

    if (b.attackCooldown <= 0) {
      const mod = b.phase === 2 ? 4 : 3;
      const choice = bs.patternIndex % mod;
      bs.patternIndex++;
      if (choice === 0) {
        bs.action = 'astral_ring_telegraph';
        bs.actionTimer = 0.68;
        bs.maxActionTimer = 0.68;
        bs.laserSweepDir = ctx.rng.chance(0.5) ? 1 : -1;
        bs.laserAngle = toPlayerAng + Math.PI / 4;
        ctx.sound.playBossTelegraph('laser');
        ctx.particles.spawnText(b.x, b.y - 28, 'ORBITAL BARRAGE!', '#ffe382', 0.8);
      } else if (choice === 1) {
        if ((bs.vulnerableTimer ?? 0) <= 0 && (bs.guardCooldown ?? 0) <= 0) {
          ensureAstraeosStarNodes(ctx, b, 4);
        }
        bs.action = 'constellation_telegraph';
        bs.actionTimer = 0.78;
        bs.maxActionTimer = 0.78;
        ctx.sound.playBossTelegraph('laser');
        ctx.particles.spawnText(b.x, b.y - 28, 'CONSTELLATION WALLS!', '#9ce8ff', 0.85);
      } else if (choice === 2) {
        // Warp Shift to fresh astral quadrant + 10-way starlight nova!
        const quads: [number, number][] = [
          [ROOM_OFFSET_X + ROOM_INNER_W * 0.28, ROOM_OFFSET_Y + ROOM_INNER_H * 0.3],
          [ROOM_OFFSET_X + ROOM_INNER_W * 0.72, ROOM_OFFSET_Y + ROOM_INNER_H * 0.3],
          [ROOM_OFFSET_X + ROOM_INNER_W * 0.28, ROOM_OFFSET_Y + ROOM_INNER_H * 0.7],
          [ROOM_OFFSET_X + ROOM_INNER_W * 0.72, ROOM_OFFSET_Y + ROOM_INNER_H * 0.7],
        ];
        const far = quads.filter(([qx, qy]) => dist(qx, qy, b.x, b.y) > 80);
        const [wx, wy] = ctx.rng.pick(far.length > 0 ? far : quads);
        ctx.particles.spawnShockwave(b.x, b.y, 44, '#9ce8ff', 0.28);
        b.x = wx;
        b.y = wy;
        ctx.sound.playPickup(true);
        ctx.particles.spawnShockwave(b.x, b.y, 52, '#ffe382', 0.32);
        ctx.particles.spawnText(b.x, b.y - 28, 'WARP SHIFT!', '#ffe382', 0.75);
        const ring = b.phase === 2 ? 12 : 10;
        for (let k = 0; k < ring; k++) {
          fireEnemyBolt(ctx, b.x, b.y, (k / ring) * Math.PI * 2 + toPlayerAng, 134, k % 2 === 0 ? '#ffe382' : '#d996ff', '#ffffff', 4.0);
        }
        b.attackCooldown = b.phase === 2 ? 0.9 : 1.15;
      } else {
        bs.action = 'gravity_pulse';
        bs.actionTimer = 1.9;
        bs.maxActionTimer = 1.9;
        bs.laserAngle = toPlayerAng;
        ctx.sound.playBossTelegraph('charge');
        ctx.particles.spawnText(b.x, b.y - 28, 'GRAVITY PULSE!', '#d996ff', 0.85);
      }
    }
    return;
  }

  // =========================================================================
  // FINAL BOSS: XANATHOS, THE UNDYING TYRANT
  // Phase I: Antimagic Focus Cone (Dash behind flank for 1.5x Back-Strike!)
  // Phase II: Imperial Stalk Array Ward (Shatter both Imperial Stalk Nodes!)
  // Phase III: Death Tyrant Berserk (Drops shield — pure high-stakes bullet-hell!)
  // =========================================================================
  if (b.kind === 'boss_xanathos') {
  if (b.phase === 1 && (bs.vulnerableTimer ?? 0) <= 0) {
    if (bs.action === 'laser_sweep') {
      bs.guardKind = 'none';
      bs.guardLabel = undefined;
    } else {
      bs.guardKind = 'frontal';
      bs.guardMitigation = 0.2;
      bs.guardHalfAngle = 0.92;
      bs.flankBonusMult = 1.5;
      bs.guardLabel = 'ANTIMAGIC CONE';
      bs.guardColor = '#ff4757';
      if (bs.guardAngle === undefined) {
        bs.guardAngle = toPlayerAng;
      } else {
        const diff = Math.atan2(Math.sin(toPlayerAng - bs.guardAngle), Math.cos(toPlayerAng - bs.guardAngle));
        bs.guardAngle += clamp(diff, -1.25 * dt, 1.25 * dt);
      }
    }
  } else if (b.phase === 2 && (bs.vulnerableTimer ?? 0) <= 0) {
    const liveImperial = ctx.room.enemies.some((n) => n.kind === 'imperial_node' && n.hp > 0);
    if (liveImperial) {
      bs.guardKind = 'all';
      bs.guardMitigation = 0.25;
      bs.flankBonusMult = undefined;
      bs.guardLabel = 'IMPERIAL WARD';
      bs.guardColor = '#edd06b';
    } else if (bs.guardKind === 'all') {
      bs.guardKind = 'none';
      bs.guardLabel = undefined;
    }
  } else if (b.phase === 3) {
    bs.guardKind = 'none';
    bs.guardLabel = undefined;
    bs.flankBonusMult = undefined;
  }

  if (bs.action === 'laser_telegraph') {
    b.vx *= 0.85;
    b.vy *= 0.85;
    bs.actionTimer -= dt;
    if (bs.actionTimer <= 0) {
      bs.action = 'laser_sweep';
      bs.actionTimer = b.phase === 3 ? 2.3 : 1.95;
      bs.maxActionTimer = bs.actionTimer;
      ctx.sound.playCentralEye();
    }
    return;
  }
  if (bs.action === 'laser_sweep') {
    b.vx *= 0.9;
    b.vy *= 0.9;
    bs.actionTimer -= dt;
    bs.laserAngle += bs.laserSweepDir * (b.phase === 3 ? 1.05 : 0.78) * dt;
    for (let k = 0; k < bs.laserArms; k++) {
      const a = bs.laserAngle + (k / bs.laserArms) * Math.PI * 2;
      const end = raycastBeam(ctx, b.x, b.y, a, 320, false);
      ctx.beams.push({
        x1: b.x,
        y1: b.y,
        x2: end.x,
        y2: end.y,
        color: b.phase === 3 ? '#c85cff' : '#ff3d4a',
        coreColor: '#ffffff',
        width: 6,
        life: 0.06,
        maxLife: 0.06,
        hostile: true,
      });
      const seg = pointToSegmentDistSq(ctx.player.x, ctx.player.y, b.x, b.y, end.x, end.y);
      if (seg.distSq <= (ctx.player.radius + 5) * (ctx.player.radius + 5)) {
        hitPlayer(ctx, 2);
      }
    }
    if (bs.actionTimer <= 0) {
      bs.action = 'idle';
      b.attackCooldown = b.phase === 3 ? 0.95 : 1.2;
    }
    return;
  }
  if (bs.action === 'eye_curtain') {
    // Phase III Signature: Eye-Swarm Bullet Curtain (gap-spaced alternating crimson/violet waves!)
    const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
    const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
    b.vx += (cx - b.x) * Math.min(1, dt * 3.0);
    b.vy += (cy - b.y) * Math.min(1, dt * 3.0);
    bs.actionTimer -= dt;
    bs.laserAngle += 1.45 * dt;
    if (Math.floor((bs.actionTimer + dt) / 0.24) !== Math.floor(bs.actionTimer / 0.24)) {
      bs.subTick += 1;
      const count = 14;
      const offset = (bs.subTick % 2) * (Math.PI / count) + bs.laserAngle * 0.35;
      const col = bs.subTick % 2 === 0 ? '#c85cff' : '#ff4757';
      for (let k = 0; k < count; k++) {
        fireEnemyBolt(ctx, b.x, b.y, (k / count) * Math.PI * 2 + offset, 118, col, '#ffffff', 4.0);
      }
    }
    if (bs.actionTimer <= 0) {
      bs.action = 'idle';
      b.attackCooldown = 1.05;
    }
    return;
  }
  if (bs.action === 'mimic_cast') {
    b.vx *= 0.85;
    b.vy *= 0.85;
    bs.actionTimer -= dt;
    if (bs.actionTimer <= 0) {
      const eyeId = bs.mimicEyeId ?? 'amber';
      const def = EYE_DEFINITIONS[eyeId];
      ctx.sound.playEyeFire(eyeId);
      ctx.particles.spawnShockwave(b.x, b.y, 52, def.color, 0.3);

      // Bespoke Mirror of Paranoia signature attacks for ALL 20 Player Eye Rays!
      if (eyeId === 'chronos') {
        for (let k = 0; k < 6; k++) {
          fireTimeFreezeBolt(ctx, b.x, b.y, toPlayerAng + ((k - 2.5) * 0.42), 156);
        }
      } else if (eyeId === 'leech') {
        for (let k = -3; k <= 3; k++) {
          fireVampiricBolt(ctx, b.x, b.y, toPlayerAng + k * 0.18, 152, b.id);
        }
      } else if (eyeId === 'mirror') {
        for (let k = 0; k < 8; k++) {
          fireEnemyBolt(ctx, b.x, b.y, (k / 8) * Math.PI * 2 + toPlayerAng, 164, def.color, '#ffffff', 3.8, undefined, false, 1);
        }
      } else if (eyeId === 'gravity') {
        const pullA = angleBetween(ctx.player.x, ctx.player.y, b.x, b.y);
        ctx.player.vx += Math.cos(pullA) * 145;
        ctx.player.vy += Math.sin(pullA) * 145;
        ctx.particles.spawnShockwave(b.x, b.y, 92, '#9c8cff', 0.36);
        for (let k = 0; k < 12; k++) {
          fireEnemyBolt(ctx, b.x, b.y, (k / 12) * Math.PI * 2 + b.animTimer, 134, def.color, '#ffffff', 4.4);
        }
      } else if (eyeId === 'mortar') {
        spawnBomb(ctx, b.x, b.y, false, Math.cos(toPlayerAng - 0.25) * 165, Math.sin(toPlayerAng - 0.25) * 165);
        spawnBomb(ctx, b.x, b.y, false, Math.cos(toPlayerAng + 0.25) * 165, Math.sin(toPlayerAng + 0.25) * 165);
        for (let k = 0; k < 10; k++) {
          fireEnemyBolt(ctx, b.x, b.y, (k / 10) * Math.PI * 2, 140, def.color, '#fff5cc', 4.4);
        }
      } else if (eyeId === 'nova') {
        for (let k = 0; k < 10; k++) {
          fireEnemyBolt(ctx, b.x, b.y, (k / 10) * Math.PI * 2 + toPlayerAng, 168, '#ffbe3d', '#ffffff', 4.4);
          fireEnemyBolt(ctx, b.x, b.y, ((k + 0.5) / 10) * Math.PI * 2 + toPlayerAng, 108, '#ff7b29', '#fff5b8', 4.0);
        }
      } else if (eyeId === 'sovereign') {
        const pushA = angleBetween(b.x, b.y, ctx.player.x, ctx.player.y);
        ctx.player.vx += Math.cos(pushA) * 165;
        ctx.player.vy += Math.sin(pushA) * 165;
        for (let k = -4; k <= 4; k++) {
          fireEnemyBolt(ctx, b.x, b.y, toPlayerAng + k * 0.15, 174, def.color, '#fff8cc', 4.4);
        }
      } else if (eyeId === 'cinder') {
        fireEnemyAcidLob(ctx, b.x, b.y, ctx.player.x, ctx.player.y, 'napalm');
        for (let k = 0; k < 12; k++) {
          fireEnemyBolt(ctx, b.x, b.y, (k / 12) * Math.PI * 2 + b.animTimer, 146, def.color, '#fff5b8', 4.4);
        }
      } else if (eyeId === 'bile' || eyeId === 'hive') {
        for (let k = -1; k <= 1; k++) {
          const a = toPlayerAng + k * 0.42;
          fireEnemyAcidLob(ctx, b.x, b.y, ctx.player.x + Math.cos(a) * 44, ctx.player.y + Math.sin(a) * 44, 'slime');
        }
        for (let k = 0; k < 10; k++) {
          fireEnemyBolt(ctx, b.x, b.y, (k / 10) * Math.PI * 2, 132, def.color, '#ffffff', 4.0);
        }
      } else if (eyeId === 'void') {
        for (const a of [toPlayerAng - 0.18, toPlayerAng + 0.18]) {
          const end = raycastBeam(ctx, b.x, b.y, a, 300, false);
          ctx.beams.push({ x1: b.x, y1: b.y, x2: end.x, y2: end.y, color: def.color, coreColor: '#ffffff', width: 6, life: 0.24, maxLife: 0.24, hostile: true });
          const seg = pointToSegmentDistSq(ctx.player.x, ctx.player.y, b.x, b.y, end.x, end.y);
          if (seg.distSq <= (ctx.player.radius + 5) * (ctx.player.radius + 5)) {
            hitPlayer(ctx, 2);
          }
        }
        for (let k = 0; k < 8; k++) {
          fireEnemyBolt(ctx, b.x, b.y, (k / 8) * Math.PI * 2, 138, def.color, '#ffffff', 4.2);
        }
      } else if (eyeId === 'rime' || eyeId === 'thorn' || eyeId === 'wraith' || eyeId === 'amber') {
        for (let k = -4; k <= 4; k++) {
          fireEnemyBolt(ctx, b.x, b.y, toPlayerAng + k * 0.16, 172, def.color, '#ffffff', 4.1);
        }
      } else {
        // tempest, ossuary, enthrall, hex, halo: dense alternating 14-way radial sovereign burst!
        for (let k = 0; k < 14; k++) {
          fireEnemyBolt(ctx, b.x, b.y, (k / 14) * Math.PI * 2 + b.animTimer, k % 2 === 0 ? 156 : 118, def.color, '#ffffff', 4.3);
        }
      }
      bs.action = 'idle';
      b.attackCooldown = b.phase === 3 ? 0.9 : 1.12;
    }
    return;
  }

  const orbit = toPlayerAng + Math.PI * 0.35 * (b.phase % 2 === 0 ? -1 : 1);
  b.vx += (Math.cos(orbit) * spd - b.vx) * Math.min(1, dt * 3.2);
  b.vy += (Math.sin(orbit) * spd - b.vy) * Math.min(1, dt * 3.2);

  if (b.attackCooldown <= 0) {
    const choice = bs.patternIndex % 5;
    bs.patternIndex++;
    if (choice === 0) {
      bs.action = 'laser_telegraph';
      bs.actionTimer = 0.65;
      bs.maxActionTimer = 0.65;
      bs.laserArms = b.phase === 3 ? 3 : 2;
      bs.laserSweepDir = b.phase % 2 === 0 ? -1 : 1;
      bs.laserAngle = toPlayerAng + 0.5;
      ctx.sound.playBossTelegraph('laser');
      ctx.particles.spawnText(
        b.x,
        b.y - 30,
        b.phase === 3 ? 'DEATH WHEEL!' : 'TYRANT GAZE!',
        b.phase === 3 ? '#d896ff' : '#ff6e78',
        0.85,
      );
    } else if (choice === 1 && b.phase >= 2) {
      const playerEyes = ctx.player.slots.filter((s): s is NonNullable<typeof s> => s !== null);
      const copied = playerEyes.length > 0 ? ctx.rng.pick(playerEyes).id : 'amber';
      bs.action = 'mimic_cast';
      bs.actionTimer = 0.58;
      bs.maxActionTimer = 0.58;
      bs.mimicEyeId = copied;
      const def = EYE_DEFINITIONS[copied];
      ctx.sound.playBossTelegraph('mimic');
      ctx.particles.spawnText(b.x, b.y - 30, `MIMICS ${def.name.toUpperCase()}!`, def.color, 0.95);
    } else if (choice === 1 && b.phase === 1) {
      // Phase I Imperial Summon: call 2 orbiting Imperial Stalk Nodes + golden fan!
      ensureXanathosImperialNodes(ctx, b, 2);
      for (let k = -3; k <= 3; k++) {
        fireEnemyBolt(ctx, b.x, b.y, toPlayerAng + k * 0.16, 152, '#ff4757', '#ffe066', 4.0);
      }
      b.attackCooldown = 1.25;
    } else if (choice === 2 && b.phase === 3) {
      // Phase III Eye-Swarm Bullet Curtain!
      bs.action = 'eye_curtain';
      bs.actionTimer = 1.65;
      bs.maxActionTimer = 1.65;
      bs.subTick = 0;
      bs.laserAngle = toPlayerAng;
      ctx.sound.playBossTelegraph('charge');
      ctx.particles.spawnText(b.x, b.y - 32, 'EYE-SWARM CURTAIN!', '#dfa6ff', 0.9);
    } else if (choice === 2) {
      const rings = 14;
      for (let k = 0; k < rings; k++) {
        fireEnemyBolt(ctx, b.x, b.y, (k / rings) * Math.PI * 2 + b.animTimer, 134, '#ff4d4d', '#ffffff', 4.5);
      }
      if (b.phase === 2 && (bs.vulnerableTimer ?? 0) <= 0 && (bs.guardCooldown ?? 0) <= 0) {
        ensureXanathosImperialNodes(ctx, b, 2);
      }
      b.attackCooldown = 1.15;
    } else if (choice === 3 && b.phase >= 2) {
      // Rapid Imperial Quadrant Teleport + radial flash!
      const quads: [number, number][] = [
        [ROOM_OFFSET_X + ROOM_INNER_W * 0.28, ROOM_OFFSET_Y + ROOM_INNER_H * 0.3],
        [ROOM_OFFSET_X + ROOM_INNER_W * 0.72, ROOM_OFFSET_Y + ROOM_INNER_H * 0.3],
        [ROOM_OFFSET_X + ROOM_INNER_W * 0.28, ROOM_OFFSET_Y + ROOM_INNER_H * 0.7],
        [ROOM_OFFSET_X + ROOM_INNER_W * 0.72, ROOM_OFFSET_Y + ROOM_INNER_H * 0.7],
      ];
      const far = quads.filter(([qx, qy]) => dist(qx, qy, b.x, b.y) > 80);
      const [tx, ty] = ctx.rng.pick(far.length > 0 ? far : quads);
      ctx.particles.spawnShockwave(b.x, b.y, 44, '#ff4757', 0.26);
      b.x = tx;
      b.y = ty;
      ctx.sound.playPickup(true);
      ctx.particles.spawnShockwave(b.x, b.y, 50, '#edd06b', 0.3);
      ctx.particles.spawnText(b.x, b.y - 30, 'IMPERIAL BLINK!', '#edd06b', 0.75);
      for (let k = 0; k < 10; k++) {
        fireEnemyBolt(ctx, b.x, b.y, (k / 10) * Math.PI * 2 + toPlayerAng, 144, b.phase === 3 ? '#c85cff' : '#ff4757', '#ffffff', 4.2);
      }
      b.attackCooldown = b.phase === 3 ? 0.85 : 1.05;
    } else {
      for (let k = -4; k <= 4; k++) {
        fireEnemyBolt(ctx, b.x, b.y, toPlayerAng + k * 0.14, 162, '#ffbe3d', '#fff8d6', 4);
      }
      b.attackCooldown = b.phase === 3 ? 0.92 : 1.15;
    }
  }
  return;
  }

  // =========================================================================
  // SECRET BOSS A: HIGH COMMANDER ALDRIC, THE EYE-SLAYER (Tower Aegis + Balcony Volleys + Lance Charge!)
  // =========================================================================
  if (b.kind === 'boss_aldric') {
    // 1. Tick active Balcony Volley Arrow target zones!
    if (bs.volleyZones && bs.volleyZones.length > 0) {
      for (let i = bs.volleyZones.length - 1; i >= 0; i--) {
        const z = bs.volleyZones[i];
        z.timer -= dt;
        if (z.timer <= 0) {
          ctx.sound.playHit(true);
          ctx.particles.spawnShockwave(z.x, z.y, z.radius, '#ffe066', 0.25);
          ctx.particles.spawnBurst(z.x, z.y, 12, '#ff6b52', 30, 110, 0.16, 0.36, 2);
          if (dist(z.x, z.y, ctx.player.x, ctx.player.y) <= z.radius + ctx.player.radius - 3) {
            hitPlayer(ctx, 1);
          }
          bs.volleyZones.splice(i, 1);
        }
      }
    }

    // 2. Maintain Mirrored Tower Aegis frontal shield whenever NOT vulnerable/staggered!
    if ((bs.vulnerableTimer ?? 0) <= 0 && bs.action !== 'aldric_lance_charge') {
      bs.guardKind = 'frontal';
      bs.guardMitigation = 0.22;
      bs.guardHalfAngle = 1.05;
      bs.flankBonusMult = 1.65;
      bs.guardLabel = 'TOWER AEGIS';
      bs.guardColor = '#4c98e8';
      const curAng = bs.guardAngle ?? toPlayerAng;
      const delta = wrapAngle(toPlayerAng - curAng);
      const maxTurn = (b.phase >= 2 ? 2.15 : 1.75) * dt;
      bs.guardAngle = wrapAngle(curAng + clamp(delta, -maxTurn, maxTurn));
    }

    // 3. Active Special Actions
    if (bs.action === 'aldric_lance_windup') {
      bs.actionTimer -= dt;
      b.vx *= 0.72;
      b.vy *= 0.72;
      if (bs.actionTimer > 0.25) {
        bs.laserAngle = toPlayerAng;
        bs.guardAngle = toPlayerAng;
      }
      if (bs.actionTimer <= 0) {
        bs.action = 'aldric_lance_charge';
        bs.actionTimer = 0.72;
        bs.maxActionTimer = 0.72;
        bs.guardKind = 'frontal';
        ctx.sound.playBossTelegraph('charge');
        ctx.particles.spawnShockwave(b.x, b.y, 44, '#ffe066', 0.24);
      }
      return;
    }

    if (bs.action === 'aldric_lance_charge') {
      bs.actionTimer -= dt;
      const chargeSpd = (b.phase >= 2 ? 268 : 242) * speedMult;
      b.vx = Math.cos(bs.laserAngle) * chargeSpd;
      b.vy = Math.sin(bs.laserAngle) * chargeSpd;
      if (Math.random() < dt * 24) {
        ctx.particles.spawnBurst(b.x, b.y, 2, '#ffe066', 18, 60, 0.1, 0.24, 2);
      }
      // Slamming into any outer Grand Hall wall jars loose his Tower Aegis for a massive punish window!
      const margin = b.radius + 7;
      const hitWall =
        b.x <= ROOM_OFFSET_X + margin ||
        b.x >= ROOM_OFFSET_X + ROOM_INNER_W - margin ||
        b.y <= ROOM_OFFSET_Y + margin ||
        b.y >= ROOM_OFFSET_Y + ROOM_INNER_H - margin;
      if (hitWall) {
        b.vx = -Math.cos(bs.laserAngle) * 55;
        b.vy = -Math.sin(bs.laserAngle) * 55;
        bs.action = 'idle';
        b.attackCooldown = 1.65;
        ctx.shake = Math.max(ctx.shake, 7.5);
        ctx.sound.playShieldBlock(true);
        triggerBossVulnerability(ctx, b, 4.2, 1.75, 'AEGIS SHATTERED!', true);
        for (let k = 0; k < 8; k++) {
          fireEnemyBolt(ctx, b.x, b.y, (k / 8) * Math.PI * 2, 138, '#4c98e8', '#ffffff', 3.8);
        }
        return;
      }
      if (bs.actionTimer <= 0) {
        bs.action = 'idle';
        b.attackCooldown = 1.15;
      }
      return;
    }

    if (bs.action === 'aldric_shield_bash') {
      bs.actionTimer -= dt;
      b.vx *= 0.82;
      b.vy *= 0.82;
      if (bs.actionTimer <= 0) {
        ctx.sound.playHit(true);
        ctx.shake = Math.max(ctx.shake, 5.5);
        ctx.particles.spawnShockwave(b.x, b.y, 64, '#4c98e8', 0.3);
        const count = b.phase >= 2 ? 9 : 7;
        for (let k = 0; k < count; k++) {
          const off = (k - (count - 1) / 2) * 0.19;
          fireEnemyBolt(ctx, b.x, b.y, toPlayerAng + off, 165, k % 2 === 0 ? '#4c98e8' : '#ffe066', '#ffffff', 4.1);
        }
        bs.action = 'idle';
        b.attackCooldown = 1.25;
      }
      return;
    }

    // 4. Disciplined Advance with Tower Aegis raised
    const navAng = getGroundedChaseAngle(ctx.room, b, ctx.player.x, ctx.player.y);
    const desired = _dToPlayer < 68 ? toPlayerAng + Math.PI * 0.45 : navAng;
    b.vx += (Math.cos(desired) * spd - b.vx) * Math.min(1, dt * 3.8);
    b.vy += (Math.sin(desired) * spd - b.vy) * Math.min(1, dt * 3.8);

    if (b.attackCooldown <= 0) {
      const step = bs.patternIndex % 4;
      bs.patternIndex++;
      if (step === 0) {
        // Balcony Volley Arrows!
        if (!bs.volleyZones) bs.volleyZones = [];
        const zoneCount = b.phase >= 2 ? 6 : 4;
        for (let z = 0; z < zoneCount; z++) {
          const zx = clamp(
            z === 0 ? ctx.player.x : ctx.player.x + ctx.rng.range(-105, 105),
            ROOM_OFFSET_X + 36,
            ROOM_OFFSET_X + ROOM_INNER_W - 36,
          );
          const zy = clamp(
            z === 0 ? ctx.player.y : ctx.player.y + ctx.rng.range(-68, 68),
            ROOM_OFFSET_Y + 34,
            ROOM_OFFSET_Y + ROOM_INNER_H - 34,
          );
          bs.volleyZones.push({ x: zx, y: zy, timer: 0.88 + z * 0.14, maxTimer: 0.88 + z * 0.14, radius: 26 });
        }
        ctx.sound.playHeroCue('snipe');
        ctx.particles.spawnText(b.x, b.y - 30, 'BALCONY VOLLEY!', '#ffe066', 0.9);
        b.attackCooldown = 1.45;
      } else if (step === 1) {
        // Shield-Wall Wave Bash
        bs.action = 'aldric_shield_bash';
        bs.actionTimer = 0.52;
        bs.maxActionTimer = 0.52;
        ctx.sound.playBossTelegraph('slam');
        ctx.particles.spawnText(b.x, b.y - 30, 'AEGIS WAVE!', '#7ac4ff', 0.85);
      } else if (step === 2) {
        // Radiant Execution Lance Charge!
        bs.action = 'aldric_lance_windup';
        bs.actionTimer = 0.68;
        bs.maxActionTimer = 0.68;
        bs.laserAngle = toPlayerAng;
        ctx.sound.playBossTelegraph('charge');
        ctx.particles.spawnText(b.x, b.y - 30, 'EXECUTION CHARGE!', '#ffe066', 0.9);
      } else {
        // Call 1 Guild Reinforcement Hero if none live + 5-bolt spread
        const liveHelpers = ctx.room.enemies.filter((e) => e.isHero && e.hp > 0).length;
        if (liveHelpers < 1) {
          const helpKind = bs.patternIndex % 2 === 0 ? 'hero_ranger' : 'hero_cleric';
          const hx = clamp(ROOM_OFFSET_X + ROOM_INNER_W / 2 + (b.x > ROOM_OFFSET_X + ROOM_INNER_W / 2 ? -120 : 120), ROOM_OFFSET_X + 42, ROOM_OFFSET_X + ROOM_INNER_W - 42);
          const hy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
          const helper = spawnEnemy(helpKind, hx, hy, Math.max(3, b.floorLevel - 1), 'none', ctx.rng, hard);
          helper.maxHp = Math.round(helper.maxHp * 0.55);
          helper.hp = helper.maxHp;
          helper.spawnTimer = 0.65;
          ctx.room.enemies.push(helper);
          ctx.particles.spawnShockwave(hx, hy, 34, '#4c98e8', 0.28);
          ctx.particles.spawnText(b.x, b.y - 30, 'GUILD REINFORCEMENTS!', '#7ac4ff', 0.95);
        }
        for (let k = -2; k <= 2; k++) {
          fireEnemyBolt(ctx, b.x, b.y, toPlayerAng + k * 0.22, 162, '#ffe066', '#ffffff', 3.9);
        }
        b.attackCooldown = 1.45;
      }
    }
    return;
  }

  // =========================================================================
  // SECRET BOSS B: XYRATH, ELDER BRAIN OF BLACK LOCH (Psionic Membrane + 3 Orbiting Synapse Nodes!)
  // =========================================================================
  if (b.kind === 'boss_xyrath') {
    const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
    const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
    // Gently hover anchored inside the glowing central Brine Vat
    const homeX = cx + Math.cos(b.animTimer * 0.9) * 14;
    const homeY = cy + Math.sin(b.animTimer * 1.1) * 10;
    b.vx += ((homeX - b.x) * 2.4 - b.vx) * Math.min(1, dt * 4.5);
    b.vy += ((homeY - b.y) * 2.4 - b.vy) * Math.min(1, dt * 4.5);

    const liveNodes = ctx.room.enemies.filter((e) => e.kind === 'synapse_node' && e.hp > 0);
    if ((bs.vulnerableTimer ?? 0) <= 0) {
      if (liveNodes.length > 0) {
        bs.guardKind = 'all';
        bs.guardMitigation = 0.2;
        bs.guardLabel = 'PSIONIC MEMBRANE';
        bs.guardColor = '#e85ce0';
      } else if ((bs.guardCooldown ?? 0) <= 0) {
        // Regenerate all 3 Orbiting Synapse Nodes once vulnerability recovery cools down!
        for (let n = 0; n < 3; n++) {
          const a = (n / 3) * Math.PI * 2 + b.animTimer * 0.4;
          const node = spawnEnemy(
            'synapse_node',
            b.x + Math.cos(a) * 68,
            b.y + Math.sin(a) * 52,
            b.floorLevel,
            'none',
            ctx.rng,
            hard,
          );
          node.orbitAngle = a;
          node.spawnTimer = 0.45;
          ctx.room.enemies.push(node);
          ctx.particles.spawnShockwave(node.x, node.y, 26, '#5cf2de', 0.26);
        }
        bs.guardKind = 'all';
        bs.guardMitigation = 0.2;
        bs.guardLabel = 'PSIONIC MEMBRANE';
        bs.guardColor = '#e85ce0';
        ctx.sound.playShieldBlock(true);
        ctx.particles.spawnText(b.x, b.y - 34, 'SYNAPSE NODES REFORMED!', '#5cf2de', 1.0);
      } else {
        bs.guardKind = 'none';
      }
    }

    // Active Attacks
    if (bs.action === 'xyrath_spiral') {
      bs.actionTimer -= dt;
      bs.subTick += dt;
      const tickRate = b.phase >= 2 ? 0.14 : 0.18;
      if (bs.subTick >= tickRate) {
        bs.subTick = 0;
        bs.laserAngle += 0.34;
        const arms = b.phase >= 2 ? 4 : 3;
        for (let k = 0; k < arms; k++) {
          const a1 = bs.laserAngle + (k / arms) * Math.PI * 2;
          const a2 = -bs.laserAngle * 0.85 + (k / arms) * Math.PI * 2;
          fireEnemyBolt(ctx, b.x, b.y, a1, 132, '#e85ce0', '#ffffff', 3.9);
          if (k % 2 === 0) {
            fireEnemyBolt(ctx, b.x, b.y, a2, 118, '#5cf2de', '#ffffff', 3.7);
          }
        }
      }
      if (bs.actionTimer <= 0) {
        bs.action = 'idle';
        b.attackCooldown = 1.25;
      }
      return;
    }

    if (bs.action === 'xyrath_shockwave') {
      bs.actionTimer -= dt;
      if (bs.actionTimer <= 0) {
        ctx.sound.playCentralEye();
        ctx.shake = Math.max(ctx.shake, 5.5);
        ctx.particles.spawnShockwave(b.x, b.y, 130, '#e85ce0', 0.42);
        const ringCount = b.phase >= 2 ? 16 : 12;
        for (let k = 0; k < ringCount; k++) {
          const a = (k / ringCount) * Math.PI * 2 + b.animTimer * 0.3;
          // Leave clean 2-slot Dash openings opposite player & angled!
          if (angleDiff(a, toPlayerAng + 0.55) < 0.24) continue;
          fireEnemyBolt(ctx, b.x, b.y, a, 128, k % 2 === 0 ? '#e85ce0' : '#5cf2de', '#ffffff', 4.3);
        }
        bs.action = 'idle';
        b.attackCooldown = 1.3;
      }
      return;
    }

    if (bs.action === 'xyrath_psi_sweep') {
      bs.actionTimer -= dt;
      const sweepSpeed = (b.phase >= 2 ? 1.02 : 0.82) * bs.laserSweepDir;
      bs.laserAngle += sweepSpeed * dt;
      for (let arm = 0; arm < 2; arm++) {
        const a = bs.laserAngle + arm * Math.PI;
        const end = raycastBeam(ctx, b.x, b.y, a, 320, false);
        ctx.beams.push({
          x1: b.x,
          y1: b.y,
          x2: end.x,
          y2: end.y,
          color: arm === 0 ? '#e85ce0' : '#5cf2de',
          coreColor: '#ffffff',
          width: 6,
          life: 0.06,
          maxLife: 0.06,
          hostile: true,
        });
        const seg = pointToSegmentDistSq(ctx.player.x, ctx.player.y, b.x, b.y, end.x, end.y);
        if (seg.distSq <= (ctx.player.radius + 4) * (ctx.player.radius + 4)) {
          hitPlayer(ctx, 1);
        }
      }
      if (bs.actionTimer <= 0) {
        bs.action = 'idle';
        b.attackCooldown = 1.35;
      }
      return;
    }

    if (b.attackCooldown <= 0) {
      const step = bs.patternIndex % 4;
      bs.patternIndex++;
      if (step === 0) {
        bs.action = 'xyrath_spiral';
        bs.actionTimer = b.phase >= 2 ? 1.85 : 1.55;
        bs.maxActionTimer = bs.actionTimer;
        bs.subTick = 0;
        bs.laserAngle = toPlayerAng;
        ctx.sound.playBossTelegraph('mimic');
        ctx.particles.spawnText(b.x, b.y - 34, 'MIND-BLAST SPIRAL!', '#f578eb', 0.9);
      } else if (step === 1) {
        bs.action = 'xyrath_shockwave';
        bs.actionTimer = 0.72;
        bs.maxActionTimer = 0.72;
        ctx.sound.playBossTelegraph('slam');
        ctx.particles.spawnText(b.x, b.y - 34, 'PSYCHIC SHOCKWAVE!', '#5cf2de', 0.9);
      } else if (step === 2) {
        bs.action = 'xyrath_psi_sweep';
        bs.actionTimer = 1.65;
        bs.maxActionTimer = 1.65;
        bs.laserSweepDir = bs.patternIndex % 2 === 0 ? 1 : -1;
        bs.laserAngle = toPlayerAng + 0.7;
        ctx.sound.playBossTelegraph('laser');
        ctx.particles.spawnText(b.x, b.y - 34, 'TWIN PSI-BEAMS!', '#e85ce0', 0.9);
      } else {
        // Targeted psychic fan + spawn 1 Intellect Devourer in Phase II if < 2 live!
        const devAlive = ctx.room.enemies.filter((e) => e.kind === 'intellect_devourer' && e.hp > 0).length;
        if (b.phase >= 2 && devAlive < 2) {
          const sx = clamp(b.x + (ctx.rng.chance(0.5) ? -88 : 88), ROOM_OFFSET_X + 36, ROOM_OFFSET_X + ROOM_INNER_W - 36);
          const sy = clamp(b.y + ctx.rng.range(-48, 48), ROOM_OFFSET_Y + 36, ROOM_OFFSET_Y + ROOM_INNER_H - 36);
          const dev = spawnEnemy('intellect_devourer', sx, sy, b.floorLevel, 'none', ctx.rng, hard);
          dev.spawnTimer = 0.5;
          ctx.room.enemies.push(dev);
          ctx.particles.spawnShockwave(sx, sy, 28, '#e85ce0', 0.25);
        }
        for (let k = -3; k <= 3; k++) {
          fireEnemyBolt(ctx, b.x, b.y, toPlayerAng + k * 0.19, 152, k % 2 === 0 ? '#5cf2de' : '#e85ce0', '#ffffff', 4.0);
        }
        b.attackCooldown = 1.2;
      }
    }
    return;
  }

  // =========================================================================
  // SECRET BOSS C (v6.0): S'GOTHRA, SOVEREIGN OF THE BLACK LOCH (ABOLETH!)
  // Phase-Gate I (65% HP): Abyssal Submersion + 3 Phantasmal Mirages (shatter to breach!)
  // Phase-Gate II (30% HP): Maelstrom of the Spire + 3 Abyssal Tentacle Spires!
  // Signature Attacks: Enslaving Tri-Eye Gaze, Tentacle Whip Slam, Maelstrom Surge, Mucus Volley!
  // =========================================================================
  if (b.kind === 'boss_aboleth') {
    const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
    const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
    const hpRatio = b.hp / Math.max(1, b.maxHp);

    // Phase-Gate I @ 68% HP: Abyssal Submersion + 3 Phantasmal Mirages!
    // v6.1 Bugfix: Uses dedicated `bs.abolethPhaseTriggered` so universal damage.ts Phase-Gates never swallow S'gothra's signature phases!
    if (hpRatio <= 0.68 && (bs.abolethPhaseTriggered ?? 0) < 1) {
      bs.abolethPhaseTriggered = 1;
      b.phase = 2;
      bs.action = 'aboleth_submerge';
      bs.actionTimer = 9.0;
      bs.maxActionTimer = 9.0;
      bs.guardKind = 'all';
      bs.guardMitigation = 0.08;
      bs.guardLabel = 'ABYSSAL SUBMERSION';
      bs.guardColor = '#4af5d8';
      ctx.sound.playBossIntro();
      ctx.shake = Math.max(ctx.shake, 7.5);
      ctx.particles.spawnShockwave(b.x, b.y, 115, '#4af5d8', 0.45);
      ctx.particles.spawnText(b.x, b.y - 36, 'ABYSSAL SUBMERSION! SHATTER MIRAGES!', '#4af5d8', 1.5);
      for (let m = 0; m < 3; m++) {
        const a = (m / 3) * Math.PI * 2;
        const mx = clamp(cx + Math.cos(a) * 92, ROOM_OFFSET_X + 34, ROOM_OFFSET_X + ROOM_INNER_W - 34);
        const my = clamp(cy + Math.sin(a) * 64, ROOM_OFFSET_Y + 34, ROOM_OFFSET_Y + ROOM_INNER_H - 34);
        const mirage = spawnEnemy('aboleth_mirage', mx, my, b.floorLevel, 'none', ctx.rng, hard);
        mirage.orbitAngle = a;
        mirage.spawnTimer = 0.4;
        ctx.room.enemies.push(mirage);
        ctx.particles.spawnShockwave(mx, my, 32, '#ff4769', 0.28);
      }
      return;
    }

    // Phase-Gate II @ 34% HP: Maelstrom of the Spire + 3 Abyssal Tentacle Spires!
    if (hpRatio <= 0.34 && (bs.abolethPhaseTriggered ?? 0) < 2) {
      bs.abolethPhaseTriggered = 2;
      b.phase = 3;
      bs.action = 'aboleth_maelstrom';
      bs.actionTimer = 10.0;
      bs.maxActionTimer = 10.0;
      bs.laserAngle = toPlayerAng;
      bs.subTick = 0;
      bs.guardKind = 'all';
      bs.guardMitigation = 0.1;
      bs.guardLabel = 'MAELSTROM WARD';
      bs.guardColor = '#78ffe0';
      ctx.sound.playBossIntro();
      ctx.shake = Math.max(ctx.shake, 8.5);
      ctx.particles.spawnShockwave(b.x, b.y, 130, '#78ffe0', 0.5);
      ctx.particles.spawnText(b.x, b.y - 38, 'MAELSTROM OF THE SPIRE! SHATTER SPIRES!', '#78ffe0', 1.6);
      const spireSpots: [number, number][] = [
        [cx - 120, cy - 52],
        [cx + 120, cy - 52],
        [cx, cy + 68],
      ];
      for (const [sx, sy] of spireSpots) {
        const sp = spawnEnemy('aboleth_spire', sx, sy, b.floorLevel, 'none', ctx.rng, hard);
        sp.spawnTimer = 0.45;
        ctx.room.enemies.push(sp);
        ctx.particles.spawnShockwave(sx, sy, 36, '#3ee8c8', 0.3);
      }
      return;
    }

    // Active Phase-Gate I State: Abyssal Submersion (waits until all Mirages shatter or timer expires)
    if (bs.action === 'aboleth_submerge') {
      bs.actionTimer -= dt;
      const liveMirages = ctx.room.enemies.filter((e) => e.kind === 'aboleth_mirage' && e.hp > 0);
      const swirlX = cx + Math.cos(b.animTimer * 1.1) * 32;
      const swirlY = cy + Math.sin(b.animTimer * 1.4) * 20;
      b.vx += ((swirlX - b.x) * 2.5 - b.vx) * Math.min(1, dt * 4);
      b.vy += ((swirlY - b.y) * 2.5 - b.vy) * Math.min(1, dt * 4);
      if (liveMirages.length === 0 || bs.actionTimer <= 0) {
        bs.action = 'idle';
        bs.guardKind = 'none';
        bs.guardLabel = undefined;
        b.attackCooldown = 1.25;
      }
      return;
    }

    // Active Phase-Gate II / Maelstrom State: Gentle Vortex Pull + Counter-Rotating Abyssal Currents!
    if (bs.action === 'aboleth_maelstrom') {
      bs.actionTimer -= dt;
      bs.subTick += dt;
      b.vx += ((cx - b.x) * 2.8 - b.vx) * Math.min(1, dt * 4);
      b.vy += ((cy - b.y) * 2.8 - b.vy) * Math.min(1, dt * 4);
      const liveSpires = ctx.room.enemies.filter((e) => e.kind === 'aboleth_spire' && e.hp > 0);
      if (liveSpires.length > 0 && (bs.vulnerableTimer ?? 0) <= 0) {
        bs.guardKind = 'all';
        bs.guardMitigation = 0.1;
        bs.guardLabel = 'MAELSTROM WARD';
        bs.guardColor = '#78ffe0';
      } else {
        bs.guardKind = 'none';
        bs.guardLabel = undefined;
      }
      // Gentle vortex pull toward center (always escapable by moving/dashing!)
      const pullAng = angleBetween(ctx.player.x, ctx.player.y, b.x, b.y);
      ctx.player.vx += Math.cos(pullAng) * 118 * dt * 2.0;
      ctx.player.vy += Math.sin(pullAng) * 118 * dt * 2.0;

      const tickRate = b.phase >= 3 ? 0.2 : 0.25;
      if (bs.subTick >= tickRate) {
        bs.subTick = 0;
        bs.laserAngle += 0.36;
        const arms = b.phase >= 3 ? 4 : 3;
        for (let k = 0; k < arms; k++) {
          const a = bs.laserAngle + (k / arms) * Math.PI * 2;
          fireEnemyBolt(ctx, b.x, b.y, a, 124, k % 2 === 0 ? '#4af5d8' : '#ff4769', '#ffffff', 3.9);
        }
      }
      if (bs.actionTimer <= 0 || (b.phase >= 3 && liveSpires.length === 0)) {
        bs.action = 'idle';
        if (liveSpires.length === 0) {
          bs.guardKind = 'none';
          bs.guardLabel = undefined;
        }
        b.attackCooldown = 1.2;
      }
      return;
    }

    // Active Attack 1: Enslaving Tri-Eye Gaze (Telegraph -> 3 Fanning Crimson Psionic Beams!)
    if (bs.action === 'aboleth_gaze_telegraph') {
      b.vx *= 0.85;
      b.vy *= 0.85;
      bs.actionTimer -= dt;
      if (bs.actionTimer <= 0) {
        bs.action = 'aboleth_gaze_fire';
        bs.actionTimer = b.phase >= 2 ? 1.55 : 1.3;
        bs.maxActionTimer = bs.actionTimer;
        ctx.sound.playCentralEye();
        ctx.shake = Math.max(ctx.shake, 4.5);
      }
      return;
    }

    if (bs.action === 'aboleth_gaze_fire') {
      b.vx *= 0.86;
      b.vy *= 0.86;
      bs.actionTimer -= dt;
      const sweepRate = (b.phase >= 3 ? 0.72 : b.phase >= 2 ? 0.6 : 0.48) * bs.laserSweepDir;
      bs.laserAngle += sweepRate * dt;
      const spread = 0.56; // Generous dashable corridors between the 3 vertical eye rays!
      for (const idx of [-1, 0, 1]) {
        const a = bs.laserAngle + idx * spread;
        const end = raycastBeam(ctx, b.x, b.y - 4 + idx * 5, a, 320, false);
        ctx.beams.push({
          x1: b.x,
          y1: b.y - 4 + idx * 5,
          x2: end.x,
          y2: end.y,
          color: idx === 0 ? '#ff4769' : '#4af5d8',
          coreColor: '#ffffff',
          width: idx === 0 ? 6.5 : 4.8,
          life: 0.06,
          maxLife: 0.06,
          hostile: true,
        });
        const seg = pointToSegmentDistSq(ctx.player.x, ctx.player.y, b.x, b.y - 4 + idx * 5, end.x, end.y);
        if (seg.distSq <= (ctx.player.radius + 4) * (ctx.player.radius + 4)) {
          hitPlayer(ctx, 1);
        }
      }
      if (bs.actionTimer <= 0) {
        bs.action = 'idle';
        b.attackCooldown = 1.25;
      }
      return;
    }

    // Active Attack 2: Tentacle Whip Slam (8-orb sweeping brine wave + mucus pools!)
    if (bs.action === 'aboleth_whip_slam') {
      bs.actionTimer -= dt;
      b.vx *= 0.82;
      b.vy *= 0.82;
      if (bs.actionTimer <= 0) {
        ctx.sound.playHit(true);
        ctx.shake = Math.max(ctx.shake, 5.5);
        ctx.particles.spawnShockwave(b.x, b.y, 78, '#4af5d8', 0.34);
        const count = b.phase >= 2 ? 9 : 7;
        for (let k = 0; k < count; k++) {
          const off = (k - (count - 1) / 2) * 0.21;
          fireEnemyBolt(ctx, b.x, b.y, toPlayerAng + off, 152, k % 2 === 0 ? '#4af5d8' : '#78ffe0', '#ffffff', 4.2);
        }
        // Splash 2 mucus brine pools flanking the player!
        for (const side of [-1, 1]) {
          const px = clamp(ctx.player.x + Math.cos(toPlayerAng + side * 0.8) * 58, ROOM_OFFSET_X + 28, ROOM_OFFSET_X + ROOM_INNER_W - 28);
          const py = clamp(ctx.player.y + Math.sin(toPlayerAng + side * 0.8) * 58, ROOM_OFFSET_Y + 28, ROOM_OFFSET_Y + ROOM_INNER_H - 28);
          ctx.pools.push({
            x: px,
            y: py,
            radius: 24,
            kind: 'slime',
            life: 4.5,
            maxLife: 4.5,
            damagePerSec: 1,
            fromPlayer: false,
            tickTimer: 0.35,
          });
        }
        bs.action = 'idle';
        b.attackCooldown = 1.2;
      }
      return;
    }

    // Serpentine aquatic figure-8 glide across the submerged Spire Island!
    const figX = cx + Math.sin(b.animTimer * 0.85) * 96;
    const figY = cy + Math.sin(b.animTimer * 1.7) * 44;
    b.vx += ((figX - b.x) * 1.8 - b.vx) * Math.min(1, dt * 3.2);
    b.vy += ((figY - b.y) * 1.8 - b.vy) * Math.min(1, dt * 3.2);

    if (b.attackCooldown <= 0) {
      const mod = b.phase >= 2 ? 4 : 3;
      const step = bs.patternIndex % mod;
      bs.patternIndex++;
      if (step === 0) {
        bs.action = 'aboleth_gaze_telegraph';
        bs.actionTimer = 0.78;
        bs.maxActionTimer = 0.78;
        bs.laserSweepDir = bs.patternIndex % 2 === 0 ? 1 : -1;
        bs.laserAngle = toPlayerAng - bs.laserSweepDir * 0.38;
        ctx.sound.playBossTelegraph('laser');
        ctx.particles.spawnText(b.x, b.y - 36, 'ENSLAVING TRI-EYE GAZE!', '#ff4769', 0.95);
      } else if (step === 1) {
        bs.action = 'aboleth_whip_slam';
        bs.actionTimer = 0.56;
        bs.maxActionTimer = 0.56;
        ctx.sound.playBossTelegraph('slam');
        ctx.particles.spawnText(b.x, b.y - 36, 'TENTACLE WHIP SLAM!', '#4af5d8', 0.9);
      } else if (step === 2) {
        // Tidal Mucus Ring + spawn 1 Skum Servitor if < 2 live!
        const liveSkum = ctx.room.enemies.filter((e) => e.kind === 'skum_servitor' && e.hp > 0).length;
        if (liveSkum < 2) {
          const sx = clamp(b.x + (ctx.rng.chance(0.5) ? -86 : 86), ROOM_OFFSET_X + 34, ROOM_OFFSET_X + ROOM_INNER_W - 34);
          const sy = clamp(b.y + ctx.rng.range(-44, 44), ROOM_OFFSET_Y + 34, ROOM_OFFSET_Y + ROOM_INNER_H - 34);
          const sk = spawnEnemy('skum_servitor', sx, sy, b.floorLevel, 'none', ctx.rng, hard);
          sk.spawnTimer = 0.5;
          ctx.room.enemies.push(sk);
          ctx.particles.spawnShockwave(sx, sy, 28, '#4af5d8', 0.25);
        }
        const ring = b.phase >= 2 ? 12 : 10;
        for (let k = 0; k < ring; k++) {
          fireEnemyBolt(ctx, b.x, b.y, (k / ring) * Math.PI * 2 + b.animTimer * 0.4, 134, k % 2 === 0 ? '#4af5d8' : '#ff4769', '#ffffff', 4.0);
        }
        b.attackCooldown = 1.25;
      } else {
        bs.action = 'aboleth_maelstrom';
        bs.actionTimer = 2.4;
        bs.maxActionTimer = 2.4;
        bs.subTick = 0;
        bs.laserAngle = toPlayerAng;
        ctx.sound.playBossTelegraph('charge');
        ctx.particles.spawnText(b.x, b.y - 36, 'ABYSSAL MAELSTROM!', '#78ffe0', 0.95);
      }
    }
    return;
  }
}
