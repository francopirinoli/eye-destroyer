import { ENEMY_ARCHETYPES, FLOOR_BOSSES, spawnEnemy } from '../content/enemies';
import {
  ALL_CENTRAL_LENS_IDS,
  ALL_EYE_IDS,
  CENTRAL_LENSES,
  evaluateSynergies,
  EYE_DEFINITIONS,
  SYNERGY_RULES,
} from '../content/eyes';
import { RELICS } from '../content/relics';
import { ALL_SCROLL_IDS, SCROLL_DEFINITIONS } from '../content/scrolls';
import { COMPLETION_MARK_DEFS, getUnlockForReward, UNLOCK_DEFINITIONS } from '../content/unlocks';
import { BEHOLDER_VARIANTS } from '../content/variants';
import { SoundEngine } from '../engine/audio';
import { InputState } from '../engine/input';
import { ParticleSystem } from '../engine/particles';
import { SeededRNG } from '../engine/rng';
import {
  acquireRelic,
  createEquippedEye,
  createInitialPlayer,
  damagePlayer,
  equipCentralLens,
  getEffectiveDamageMult,
  getEffectiveFireRateMult,
  getEffectiveShopPrice,
  getSynergyPower,
  updatePlayerMovement,
} from '../game/beholder';
import {
  activateCentralEye,
  CombatContext,
  interactRoomFeature,
  updateCombat,
  useHeldScroll,
} from '../game/combat';
import { breakTile, damageEnemy, detonateBrazier, explodeBomb, hitPlayer, popSporeBulb } from '../game/combat/damage';
import { checkRoomClear, updatePickupsAndPedestals, updateRoomHazardsAndArena } from '../game/combat/interactions';
import { fireEnemyBolt, spawnPlayerProjectile } from '../game/combat/projectiles';
import {
  LootPoolState,
  makePedestal,
  makePickup,
  pickEyeFromPool,
  pickLensFromPool,
  pickRelicFromPool,
  pickScrollFromPool,
  roomKey,
} from '../game/dungeon';
import { progression } from '../game/progression';
import { createTentacleRigs, snapTentaclesToPlayer, updateTentacles } from '../game/tentacles';
import {
  BeholderVariantId,
  CentralLensId,
  Enemy,
  EyeId,
  FloorData,
  ROOM_COLS,
  ROOM_INNER_H,
  ROOM_INNER_W,
  ROOM_OFFSET_X,
  ROOM_OFFSET_Y,
  ROOM_ROWS,
  RoomData,
  ScrollId,
  TILE_SIZE,
  TileKind,
} from '../game/types';

export interface AuditAssertionResult {
  id: string;
  category: 'core' | 'synergy' | 'lens' | 'relic' | 'scroll' | 'boss' | 'progression' | 'beholder';
  label: string;
  passed: boolean;
  detail: string;
}

export interface EyeAuditMetric {
  eyeId: EyeId;
  name: string;
  archetype: string;
  t1SingleDps: number;
  t2SingleDps: number;
  t3SingleDps: number;
  t1CrowdDps: number;
  aoeFactor: number;
  statusApplied: string[];
  flag: 'OK' | 'LOW' | 'HIGH' | 'FAIL';
  error?: string;
}

export interface VariantAuditMetric {
  variantId: BeholderVariantId;
  name: string;
  startingEyes: string;
  effectiveHits: number;
  singleDps: number;
  crowdDps: number;
  ratioVsOculus: number;
  flag: 'OK' | 'LOW' | 'HIGH' | 'FAIL';
  error?: string;
}

export interface FullAuditReport {
  timestamp: string;
  durationMs: number;
  totalPassed: number;
  totalFailed: number;
  totalWarnings: number;
  assertions: AuditAssertionResult[];
  eyeMetrics: EyeAuditMetric[];
  variantMetrics: VariantAuditMetric[];
}

function createSilentSound(): SoundEngine {
  return new Proxy(
    {},
    {
      get: (_target, prop) => {
        if (prop === 'isMuted' || prop === 'isMusicEnabled' || prop === 'isComposedTrack') {
          return () => false;
        }
        return () => undefined;
      },
    },
  ) as unknown as SoundEngine;
}

function createCleanRoom(floorLevel = 1): RoomData {
  const tiles: TileKind[][] = Array.from({ length: ROOM_ROWS }, () =>
    Array.from({ length: ROOM_COLS }, () => 'floor' as TileKind),
  );
  return {
    gx: 5,
    gy: 5,
    type: 'combat',
    visited: true,
    cleared: false,
    clearRewardGiven: false,
    tiles,
    enemies: [],
    pickups: [],
    pedestals: [],
    chests: [],
    machines: [],
    decals: [],
    doors: {},
    trapdoorOpen: false,
    pactPortalOpen: false,
    roomSeed: 1337,
    hazardClock: 0,
    turretTimer: 99,
    sarcophagusTimer: 99,
    slimeVentTimer: 99,
    lavaVentTimer: 99,
    vigilanceCooldown: 0,
  };
}

function createDummyEnemy(id: number, x: number, y: number, hp = 10000, isBoss = false): Enemy {
  const e = spawnEnemy('crawler', x, y, 1, 'none', new SeededRNG('AUDIT'));
  e.id = id;
  e.name = isBoss ? 'Audit Boss Dummy' : `Audit Dummy ${id}`;
  e.hp = hp;
  e.maxHp = hp;
  e.speed = 0;
  e.isBoss = isBoss;
  e.radius = isBoss ? 14 : 10;
  e.spawnTimer = 0;
  e.attackCooldown = 999;
  return e;
}

function createTestContext(
  variantId: BeholderVariantId = 'oculus',
  floorLevel = 1,
  seed = 'AUDIT-SEED',
): { ctx: CombatContext; flags: { died: boolean; victory: boolean; descended: boolean; blinked: boolean } } {
  const rng = new SeededRNG(seed);
  const player = createInitialPlayer(variantId);
  player.x = ROOM_OFFSET_X + 120;
  player.y = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
  player.aimAngle = 0;

  const tentacles = createTentacleRigs(player.x, player.y);
  snapTentaclesToPlayer(tentacles, player.x, player.y);

  const room = createCleanRoom(floorLevel);
  const rooms = new Map<string, RoomData>();
  rooms.set(roomKey(5, 5), room);

  const floor: FloorData = {
    level: floorLevel,
    biomeName: `Audit Depth ${floorLevel}`,
    curse: 'none',
    mapRevealed: false,
    rooms,
    currentGx: 5,
    currentGy: 5,
    bossGx: 5,
    bossGy: 5,
  };

  const lootPool: LootPoolState = {
    seenEyes: new Set<EyeId>(),
    seenRelics: new Set<string>(),
    seenLenses: new Set<CentralLensId>(),
  };

  const flags = { died: false, victory: false, descended: false, blinked: false };

  const ctx: CombatContext = {
    player,
    tentacles,
    floor,
    room,
    projectiles: [],
    beams: [],
    pools: [],
    bombs: [],
    particles: new ParticleSystem(),
    sound: createSilentSound(),
    rng,
    lootPool,
    hitStop: 0,
    shake: 0,
    banner: null,
    kills: 0,
    onPlayerDied: () => {
      flags.died = true;
    },
    onVictory: () => {
      flags.victory = true;
    },
    onDescendFloor: () => {
      flags.descended = true;
    },
    onEnterPactRoom: () => undefined,
    onTeleportBlink: () => {
      flags.blinked = true;
    },
  };

  return { ctx, flags };
}

function stepSimulation(
  ctx: CombatContext,
  durationSec: number,
  isFiring: boolean,
  pinTargets: Array<{ enemy: Enemy; x: number; y: number }> = [],
  dt = 1 / 60,
  fixedAimAngle?: number,
): void {
  const steps = Math.round(durationSec / dt);
  for (let s = 0; s < steps; s++) {
    // Keep player pinned in clean range and keep stationary test dummies from drifting off screen
    ctx.player.vx = 0;
    ctx.player.vy = 0;
    ctx.player.invulnTimer = Math.max(0, ctx.player.invulnTimer - dt);
    ctx.player.biteCooldown = Math.max(0, ctx.player.biteCooldown - dt);
    ctx.player.frenzyTimer = Math.max(0, (ctx.player.frenzyTimer ?? 0) - dt);
    ctx.player.bloodEclipseBuffTimer = Math.max(0, (ctx.player.bloodEclipseBuffTimer ?? 0) - dt);
    ctx.player.shadowVeilTimer = Math.max(0, (ctx.player.shadowVeilTimer ?? 0) - dt);
    ctx.player.shadowAmbushWindow = Math.max(0, (ctx.player.shadowAmbushWindow ?? 0) - dt);
    ctx.player.capacitorDischargeWindow = Math.max(0, (ctx.player.capacitorDischargeWindow ?? 0) - dt);
    if (ctx.player.fungalColony) {
      ctx.player.rootedTimer = Math.min(1.0, (ctx.player.rootedTimer ?? 0) + dt);
      if (ctx.player.rootedTimer >= 0.6) ctx.player.rootedStance = true;
    }
    if (ctx.player.revolvingAperture) {
      if (isFiring) {
        ctx.player.ophanimSpinSpeed = Math.min(2.6, Math.max(0.55, (ctx.player.ophanimSpinSpeed ?? 0) + dt * 1.45));
      } else {
        ctx.player.ophanimSpinSpeed = Math.max(0, (ctx.player.ophanimSpinSpeed ?? 0) - dt * 6.5);
      }
      ctx.player.ophanimSpinAngle =
        ((ctx.player.ophanimSpinAngle ?? 0) + (ctx.player.ophanimSpinSpeed ?? 0) * dt) % (Math.PI * 2);
    }
    if (ctx.player.tectonicFissure) {
      ctx.player.tectonicFissure.timer = Math.max(0, ctx.player.tectonicFissure.timer - dt);
      if (ctx.player.tectonicFissure.timer <= 0) ctx.player.tectonicFissure = null;
    }
    if (ctx.player.centralActiveTimer > 0) {
      ctx.player.centralActiveTimer = Math.max(0, ctx.player.centralActiveTimer - dt);
    }
    for (const pin of pinTargets) {
      if (pin.enemy.hp > 0) {
        pin.enemy.x = pin.x;
        pin.enemy.y = pin.y;
        pin.enemy.vx = 0;
        pin.enemy.vy = 0;
        pin.enemy.attackCooldown = 999;
      }
    }
    if (pinTargets.length > 0) {
      ctx.player.aimX = pinTargets[0].x;
      ctx.player.aimY = pinTargets[0].y;
      ctx.player.aimAngle =
        fixedAimAngle !== undefined
          ? fixedAimAngle
          : Math.atan2(pinTargets[0].y - ctx.player.y, pinTargets[0].x - ctx.player.x);
    } else if (fixedAimAngle !== undefined) {
      ctx.player.aimAngle = fixedAimAngle;
    }
    updateTentacles(ctx.tentacles, ctx.player, ctx.room.enemies, s * dt, dt, isFiring);
    updateCombat(ctx, isFiring, dt);
  }
}

function runCoreRegressionTests(): AuditAssertionResult[] {
  const out: AuditAssertionResult[] = [];

  // 1. Blue Heart (Astral Heart) half-damage deduction test
  {
    const p = createInitialPlayer('oculus');
    p.astralHp = 2;
    p.boneArmor = 0;
    const hit1 = damagePlayer(p, 1);
    const afterHit1 = p.astralHp;
    p.invulnTimer = 0;
    const hit2 = damagePlayer(p, 1);
    const afterHit2 = p.astralHp;
    const ok = hit1.tookDamage && afterHit1 === 1 && hit2.tookDamage && afterHit2 === 0;
    out.push({
      id: 'blue_heart_half_damage',
      category: 'core',
      label: 'Blue Hearts deduct 1 half-heart on first hit (2 -> 1 -> 0)',
      passed: ok,
      detail: `After hit 1: ${afterHit1}, after hit 2: ${afterHit2}`,
    });
  }

  // 2. Central Eye Pedestal [E] Swap & Per-Lens Charge Preservation
  {
    const { ctx } = createTestContext('oculus');
    const ped = makePedestal(ctx.player.x, ctx.player.y, 'lens', 'gorgon', undefined, undefined, ctx.rng);
    ctx.room.pedestals.push(ped);
    ctx.player.centralCharge = 2; // Partially charged Antimagic (2/3)

    // Walking on pedestal must NOT auto-overwrite!
    updatePickupsAndPedestals(ctx, 1 / 60);
    const noAutoOverwrite = ctx.player.centralLens === 'antimagic' && !ped.taken;

    // Press [E] to swap -> equips Gorgon (full 4/4), drops Antimagic onto pedestal with 2/3 stored!
    const swapped1 = interactRoomFeature(ctx);
    const afterSwap1 =
      swapped1 &&
      ctx.player.centralLens === 'gorgon' &&
      ctx.player.centralCharge === CENTRAL_LENSES.gorgon.maxCharge &&
      ped.itemId === 'antimagic' &&
      ped.storedCharge === 2 &&
      !ped.taken;

    // Spend Gorgon charge to 0, then press [E] to swap back -> recovers Antimagic with 2/3 and drops Gorgon with 0!
    ctx.player.centralCharge = 0;
    const swapped2 = interactRoomFeature(ctx);
    const afterSwap2 =
      swapped2 &&
      ctx.player.centralLens === 'antimagic' &&
      ctx.player.centralCharge === 2 &&
      ped.itemId === 'gorgon' &&
      ped.storedCharge === 0 &&
      !ped.taken;

    out.push({
      id: 'central_lens_swap',
      category: 'core',
      label: 'Central Eye pedestals require [E] swap and preserve per-lens charge',
      passed: noAutoOverwrite && afterSwap1 && afterSwap2,
      detail: `noAuto=${noAutoOverwrite}, swap1=${afterSwap1}, swap2=${afterSwap2}`,
    });
  }

  // 3. Lit Brazier Touch + Detonation Symmetry
  {
    const { ctx } = createTestContext('oculus');
    const col = 5;
    const row = 3;
    ctx.room.tiles[row][col] = 'brazier';
    const bx = ROOM_OFFSET_X + col * TILE_SIZE + TILE_SIZE / 2;
    const by = ROOM_OFFSET_Y + row * TILE_SIZE + TILE_SIZE / 2;
    ctx.player.x = bx - 16;
    ctx.player.y = by;
    const moveInput: InputState = {
      moveX: 1,
      moveY: 0,
      aimX: bx,
      aimY: by,
      aimAngle: 0,
      useArrowAim: false,
      firing: false,
      centralEyePressed: false,
      bombPressed: false,
      useScrollPressed: false,
      interactPressed: false,
      wheelTogglePressed: false,
      pauseTogglePressed: false,
      mutedTogglePressed: false,
      musicTogglePressed: false,
      restartHeldSeconds: 0,
    };
    const moveRes = updatePlayerMovement(ctx.player, moveInput, ctx.room, 0.08);

    const hpBeforeBlast = ctx.player.astralHp + ctx.player.redHp;
    ctx.player.x = bx - 22;
    ctx.player.y = by;
    ctx.player.invulnTimer = 0;
    detonateBrazier(ctx, col, row);
    const hpAfterBlast = ctx.player.astralHp + ctx.player.redHp;

    const ok = moveRes.touchedBrazier && hpAfterBlast < hpBeforeBlast;
    out.push({
      id: 'hazard_brazier',
      category: 'core',
      label: 'Lit Braziers scorch player on contact and point-blank detonation',
      passed: ok,
      detail: `touchedBrazier=${moveRes.touchedBrazier}, blastDmg=${hpBeforeBlast - hpAfterBlast}`,
    });
  }

  // 4. Volcanic Magma Vent Direct Eruption (hurts even levitating players!)
  {
    const { ctx } = createTestContext('oculus');
    ctx.player.stats.trueLevitation = true;
    const col = 4;
    const row = 3;
    ctx.room.tiles[row][col] = 'lava_vent';
    ctx.room.lavaVentTimer = 0.01;
    ctx.room.enemies.push(createDummyEnemy(901, ROOM_OFFSET_X + 340, ROOM_OFFSET_Y + 110, 500));
    ctx.player.x = ROOM_OFFSET_X + col * TILE_SIZE + TILE_SIZE / 2;
    ctx.player.y = ROOM_OFFSET_Y + row * TILE_SIZE + TILE_SIZE / 2;
    const before = ctx.player.astralHp + ctx.player.redHp;
    updateRoomHazardsAndArena(ctx, 0.05);
    const after = ctx.player.astralHp + ctx.player.redHp;
    out.push({
      id: 'hazard_lava_vent',
      category: 'core',
      label: 'Volcanic Magma Vent vertical eruption harms player (including levitation)',
      passed: after < before,
      detail: `HP before=${before}, after=${after}`,
    });
  }

  // 5. Spore Bulb Pop & Floor 3 Alchemy Flask Splash Harm Player
  {
    const { ctx } = createTestContext('oculus', 3);
    ctx.room.tiles[3][4] = 'spore_bulb';
    ctx.player.x = ROOM_OFFSET_X + 4 * TILE_SIZE + TILE_SIZE / 2 + 12;
    ctx.player.y = ROOM_OFFSET_Y + 3 * TILE_SIZE + TILE_SIZE / 2;
    const beforeSpore = ctx.player.astralHp + ctx.player.redHp;
    popSporeBulb(ctx, 4, 3);
    const sporeDmg = beforeSpore - (ctx.player.astralHp + ctx.player.redHp);

    ctx.player.invulnTimer = 0;
    ctx.room.tiles[3][5] = 'urn';
    ctx.player.x = ROOM_OFFSET_X + 5 * TILE_SIZE + TILE_SIZE / 2 + 10;
    ctx.player.y = ROOM_OFFSET_Y + 3 * TILE_SIZE + TILE_SIZE / 2;
    const beforeFlask = ctx.player.astralHp + ctx.player.redHp;
    breakTile(ctx, 5, 3, false);
    const flaskDmg = beforeFlask - (ctx.player.astralHp + ctx.player.redHp);

    out.push({
      id: 'hazard_spore_and_flask',
      category: 'core',
      label: 'Spore Bulbs & Depth III Alchemy Flasks harm point-blank players',
      passed: sporeDmg > 0 && flaskDmg > 0,
      detail: `sporeDmg=${sporeDmg}, flaskDmg=${flaskDmg}`,
    });
  }

  // 6. Boss HP Escalation & Full-Heart (2 half-heart) Heavy Boss Projectile
  {
    const bossKinds = [1, 2, 3, 4, 5, 6, 7, 8].map((lvl) => FLOOR_BOSSES[lvl].kind);
    const hpOk =
      ENEMY_ARCHETYPES.boss_ossuary.hp >= 550 &&
      ENEMY_ARCHETYPES.boss_xanathos.hp >= 4500 &&
      bossKinds.every((k, idx) => idx === 0 || ENEMY_ARCHETYPES[k].hp > ENEMY_ARCHETYPES[bossKinds[idx - 1]].hp);

    const { ctx } = createTestContext('oculus');
    ctx.player.astralHp = 0;
    ctx.player.boneArmor = 0;
    ctx.player.redHp = 6;
    fireEnemyBolt(ctx, ctx.player.x + 2, ctx.player.y, Math.PI, 60, '#ff4757', '#ffffff', 5.5, undefined, false, 0, 2, 2);
    stepSimulation(ctx, 0.05, false);
    const dmgDealt = 6 - ctx.player.redHp;
    out.push({
      id: 'boss_hp_and_full_heart',
      category: 'boss',
      label: 'All 8 Bosses have scaled HP pools and heavy boss orbs deal a Full Heart (2)',
      passed: hpOk && dmgDealt === 2,
      detail: `hpMonotonic=${hpOk} (${ENEMY_ARCHETYPES.boss_ossuary.hp}..${ENEMY_ARCHETYPES.boss_xanathos.hp}), heavyOrbDmg=${dmgDealt}`,
    });
  }

  return out;
}

function benchmarkAllEyes(): EyeAuditMetric[] {
  const results: EyeAuditMetric[] = [];

  for (const eyeId of ALL_EYE_IDS) {
    const def = EYE_DEFINITIONS[eyeId];
    try {
      // Slot 2 (Right Flank) muzzle extends ~24px right of player.x, so add +22px to preserve true muzzle-to-target distance!
      const testRange =
        eyeId === 'halo'
          ? 34
          : eyeId === 'thorn' || eyeId === 'quasar' || eyeId === 'cinder_mine'
            ? 96
            : eyeId === 'cinder' || eyeId === 'spore' || eyeId === 'abyss_maw'
              ? 110
              : 128;
      const tierDps: number[] = [];
      const statuses = new Set<string>();

      for (const tier of [1, 2, 3] as const) {
        const { ctx } = createTestContext('oculus', 1, `EYE-${eyeId}-T${tier}`);
        ctx.player.slots = Array(8).fill(null);
        // Equip on Slot 2 (Right Flank, tip y ≈ player.y - 9) to benchmark horizontal parallel aiming cleanly!
        ctx.player.slots[2] = createEquippedEye(eyeId, tier);
        ctx.player.synergies = [];
        ctx.player.stats.damageMult = 1;
        ctx.player.stats.fireRateMult = 1;

        const targetX = ctx.player.x + testRange;
        const targetY = eyeId === 'halo' ? ctx.player.y : ctx.player.y - 9;
        const dummy = createDummyEnemy(100 + tier, targetX, targetY, 20000, true);
        ctx.room.enemies.push(dummy);

        const simSec = 8.0;
        stepSimulation(ctx, simSec, true, [{ enemy: dummy, x: targetX, y: targetY }], 1 / 60, 0);

        const dealt = 20000 - dummy.hp;
        if (dummy.igniteTimer > 0) statuses.add('Ignite');
        if (dummy.chillTimer > 0) statuses.add('Chill');
        if (dummy.bleedTimer > 0) statuses.add('Bleed');
        if (dummy.hexTimer > 0) statuses.add('Hex');
        if (dummy.stasisTimer > 0) statuses.add('Stasis');
        if (dummy.armorMeltTimer > 0) statuses.add('Melt');
        if (dummy.petrifiedTimer > 0 || dummy.calcify > 0) statuses.add('Calcify');
        if (dummy.charmedTimer > 0) statuses.add('Charm');
        if ((dummy.gildedTimer ?? 0) > 0) statuses.add('Gilded');
        if ((dummy.parasiteTimer ?? 0) > 0) statuses.add('Parasite');
        if ((dummy.soulTetherTimer ?? 0) > 0) statuses.add('Tether');
        if (dummy.blindTimer > 0) statuses.add('Blind');

        tierDps.push(Number.isFinite(dealt) ? dealt / simSec : NaN);
      }

      // Crowd / AoE test (4 clustered dummies at Tier 1)
      const { ctx: crowdCtx } = createTestContext('oculus', 1, `EYE-${eyeId}-CROWD`);
      crowdCtx.player.slots = Array(8).fill(null);
      crowdCtx.player.slots[2] = createEquippedEye(eyeId, 1);
      crowdCtx.player.synergies = [];
      const baseTx = crowdCtx.player.x + testRange;
      const baseTy = eyeId === 'halo' ? crowdCtx.player.y : crowdCtx.player.y - 9;
      const offsets: [number, number][] =
        eyeId === 'halo'
          ? [
              [34, 0],
              [0, 34],
              [-34, 0],
              [0, -34],
            ]
          : [
              [0, 0],
              [22, -20],
              [22, 20],
              [42, 0],
            ];
      const crowdPins = offsets.map(([ox, oy], idx) => {
        const px = eyeId === 'halo' ? crowdCtx.player.x + ox : baseTx + ox;
        const py = eyeId === 'halo' ? crowdCtx.player.y + oy : baseTy + oy;
        const d = createDummyEnemy(200 + idx, px, py, 10000, false);
        crowdCtx.room.enemies.push(d);
        return { enemy: d, x: px, y: py };
      });

      const crowdSimSec = 6.0;
      stepSimulation(crowdCtx, crowdSimSec, true, crowdPins, 1 / 60, 0);
      const crowdDealt = crowdPins.reduce((sum, p) => sum + (10000 - p.enemy.hp), 0);
      const t1CrowdDps = crowdDealt / crowdSimSec;
      const t1Single = tierDps[0];
      const aoeFactor = t1Single > 0 ? t1CrowdDps / t1Single : 0;

      const valid = tierDps.every((v) => Number.isFinite(v) && v > 0) && Number.isFinite(t1CrowdDps);
      const flag: EyeAuditMetric['flag'] = !valid
        ? 'FAIL'
        : t1Single > 33 || t1CrowdDps > 95
          ? 'HIGH'
          : t1Single < 8
            ? 'LOW'
            : 'OK';

      results.push({
        eyeId,
        name: def.name,
        archetype: def.archetype,
        t1SingleDps: Number(t1Single.toFixed(1)),
        t2SingleDps: Number(tierDps[1].toFixed(1)),
        t3SingleDps: Number(tierDps[2].toFixed(1)),
        t1CrowdDps: Number(t1CrowdDps.toFixed(1)),
        aoeFactor: Number(aoeFactor.toFixed(2)),
        statusApplied: Array.from(statuses),
        flag,
      });
    } catch (err) {
      results.push({
        eyeId,
        name: def.name,
        archetype: def.archetype,
        t1SingleDps: 0,
        t2SingleDps: 0,
        t3SingleDps: 0,
        t1CrowdDps: 0,
        aoeFactor: 0,
        statusApplied: [],
        flag: 'FAIL',
        error: String(err),
      });
    }
  }

  return results;
}

function auditSynergies(): AuditAssertionResult[] {
  return SYNERGY_RULES.map((rule) => {
    try {
      const { ctx } = createTestContext('oculus', 1, `SYN-${rule.id}`);
      ctx.player.slots = Array(8).fill(null);
      ctx.player.slots[1] = createEquippedEye(rule.eyeA, 2);
      ctx.player.slots[2] = createEquippedEye(rule.eyeB, 2);
      ctx.player.synergies = evaluateSynergies(ctx.player.slots);

      const detected = ctx.player.synergies.some((s) => s.id === rule.id);
      const d1 = createDummyEnemy(301, ctx.player.x + 84, ctx.player.y - 10, 10000, false);
      const d2 = createDummyEnemy(302, ctx.player.x + 104, ctx.player.y - 20, 10000, false);
      ctx.room.enemies.push(d1, d2);
      stepSimulation(
        ctx,
        3.0,
        true,
        [
          { enemy: d1, x: d1.x, y: d1.y },
          { enemy: d2, x: d2.x, y: d2.y },
        ],
        1 / 60,
        0,
      );
      const dealt = 20000 - d1.hp - d2.hp;
      return {
        id: `syn_${rule.id}`,
        category: 'synergy',
        label: `Synergy: ${rule.name} (${rule.eyeA} + ${rule.eyeB})`,
        passed: detected && dealt > 0 && Number.isFinite(dealt),
        detail: `active=${detected}, 3sDmg=${dealt.toFixed(1)}`,
      };
    } catch (err) {
      return {
        id: `syn_${rule.id}`,
        category: 'synergy',
        label: `Synergy: ${rule.name}`,
        passed: false,
        detail: `ERROR: ${String(err)}`,
      };
    }
  });
}

function auditCentralLenses(): AuditAssertionResult[] {
  return ALL_CENTRAL_LENS_IDS.map((lensId) => {
    const def = CENTRAL_LENSES[lensId];
    try {
      const { ctx } = createTestContext('oculus', 1, `LENS-${lensId}`);
      // Place starter Amber eye in Slot 2 (Right Flank, y - 9) so horizontal aim engages d1 cleanly!
      ctx.player.slots = Array(8).fill(null);
      ctx.player.slots[2] = createEquippedEye('amber', 1);
      equipCentralLens(ctx.player, lensId);
      const d1 = createDummyEnemy(401, ctx.player.x + 70, ctx.player.y - 11, 5000, false);
      const d2 = createDummyEnemy(402, ctx.player.x + 95, ctx.player.y + 6, 5000, false);
      ctx.room.enemies.push(d1, d2);
      // Place a breakable rock along aim line for rock-shattering lenses & enemy bullets for dispel/transmute lenses!
      if (lensId === 'tectonic_gaze' || lensId === 'cataclysm') {
        ctx.room.tiles[3][7] = 'rock';
      }
      fireEnemyBolt(ctx, ctx.player.x + 56, ctx.player.y - 11, Math.PI, 40);
      fireEnemyBolt(ctx, ctx.player.x + 68, ctx.player.y, Math.PI, 40);

      activateCentralEye(ctx);
      const drained = ctx.player.centralCharge === 0;
      const started = ctx.player.centralActiveTimer > 0;
      const hadBloom = lensId === 'bloom_rift' ? ctx.pools.some((pl) => pl.kind === 'mycelium_bloom') : true;
      const hadTurrets = lensId === 'paradox_collapse' ? (ctx.player.ophanimTurrets?.length ?? 0) >= 2 : true;
      const hadClone = lensId === 'mirror_clone' ? Boolean(ctx.player.mirrorClone) : true;
      const hadBloodBuff = lensId === 'blood_eclipse' ? (ctx.player.bloodEclipseBuffTimer ?? 0) > 0 : true;
      const hadFissure = lensId === 'tectonic_gaze' ? Boolean(ctx.player.tectonicFissure) && ctx.room.tiles[3][7] === 'floor' : true;
      const convertedBullets =
        lensId === 'avarice_maw'
          ? ctx.projectiles.every((pr) => pr.fromPlayer) && ctx.room.pickups.some((pk) => pk.kind === 'tooth')
          : true;

      stepSimulation(
        ctx,
        def.duration + 0.25,
        true,
        [
          { enemy: d1, x: d1.x, y: d1.y },
          { enemy: d2, x: d2.x, y: d2.y },
        ],
        1 / 60,
        0,
      );
      const finished = ctx.player.centralActiveTimer === 0;
      const dealt = 10000 - d1.hp - d2.hp;
      const specialOk = hadBloom && hadTurrets && hadClone && hadBloodBuff && hadFissure && convertedBullets;
      const ok = drained && started && finished && specialOk && Number.isFinite(dealt) && dealt > 0;
      return {
        id: `lens_${lensId}`,
        category: 'lens',
        label: `Central Eye: ${def.name} (${def.maxCharge}p / ${def.duration}s)`,
        passed: ok,
        detail: `drained=${drained}, active=${started}, ended=${finished}, special=${specialOk}, dmg=${dealt.toFixed(1)}`,
      };
    } catch (err) {
      return {
        id: `lens_${lensId}`,
        category: 'lens',
        label: `Central Eye: ${def.name}`,
        passed: false,
        detail: `ERROR: ${String(err)}`,
      };
    }
  });
}

function auditRelics(): AuditAssertionResult[] {
  const out: AuditAssertionResult[] = [];

  for (const relic of RELICS) {
    try {
      const { ctx } = createTestContext('oculus', 1, `RELIC-${relic.id}`);
      // Align starter Amber eye in Slot 2 for clean horizontal aiming during relic behavioral checks
      ctx.player.slots = Array(8).fill(null);
      ctx.player.slots[2] = createEquippedEye('amber', 1);
      const keysBefore = ctx.player.keys;
      const bombsBefore = ctx.player.bombs;
      const armorBefore = ctx.player.boneArmor;

      acquireRelic(ctx.player, relic.id);
      const d = createDummyEnemy(501, ctx.player.x + 84, ctx.player.y - 9, 5000, false);
      ctx.room.enemies.push(d);

      let behaviorOk = true;
      if (relic.id === 'chromatic_lens') {
        stepSimulation(ctx, 2.6, true, [{ enemy: d, x: d.x, y: d.y }], 1 / 60, 0);
        behaviorOk = d.igniteTimer > 0 || d.chillTimer > 0 || d.bleedTimer > 0 || d.hexTimer > 0;
      } else if (relic.id === 'optic_capacitor') {
        ctx.player.slots[2]!.cooldown = 0;
        const baseDmg = getEffectiveDamageMult(ctx.player);
        stepSimulation(ctx, 0.05, true, [{ enemy: d, x: d.x, y: d.y }], 1 / 60, 0);
        behaviorOk = (ctx.player.capacitorDischargeWindow ?? 0) > 0 && getEffectiveDamageMult(ctx.player) > baseDmg * 1.7;
      } else if (relic.id === 'crying_ducts') {
        const weak = createDummyEnemy(502, ctx.player.x + 56, ctx.player.y - 9, 5, false);
        ctx.room.enemies.push(weak);
        const beforeProj = ctx.projectiles.length;
        damageEnemy(ctx, weak, 20, '#fff', 0, 10, 'amber');
        behaviorOk = ctx.projectiles.length >= beforeProj + 4;
      } else if (relic.id === 'spectral_cornea') {
        const pr = spawnPlayerProjectile(ctx, ctx.player.x, ctx.player.y, 0, 200, 10, '#fff', '#fff', 1, 'amber', 1, 0, false, 10);
        behaviorOk = Boolean(pr.ignoreObstacles);
      } else if (relic.id === 'heavy_lid') {
        behaviorOk =
          ctx.player.stats.damageMult >= 1.4 &&
          ctx.player.stats.knockbackMult >= 1.55 &&
          ctx.player.stats.fireRateMult <= 0.85;
      } else if (relic.id === 'adrenaline_optic') {
        const rateBefore = getEffectiveFireRateMult(ctx.player);
        ctx.room.type = 'combat';
        ctx.room.cleared = false;
        ctx.room.clearRewardGiven = false;
        ctx.room.enemies = [];
        ctx.player.tookDamageInRoom = false;
        checkRoomClear(ctx);
        behaviorOk = (ctx.player.adrenalineStacks ?? 0) === 1 && getEffectiveFireRateMult(ctx.player) > rateBefore;
      } else if (relic.id === 'golden_tooth_crown') {
        behaviorOk = getEffectiveShopPrice(ctx.player, 12) === 9;
      } else if (relic.id === 'skeleton_key_eye') {
        behaviorOk = ctx.player.keys === keysBefore + 3;
      } else if (relic.id === 'black_powder_sac') {
        const b = { id: 901, x: ctx.player.x + 90, y: ctx.player.y, vx: 0, vy: 0, fuse: 0, maxFuse: 1.5, radius: 8, fromPlayer: true };
        explodeBomb(ctx, b);
        behaviorOk = ctx.player.bombs === bombsBefore + 3 && ctx.pools.some((pl) => pl.kind === 'napalm' && pl.fromPlayer);
      } else if (relic.id === 'scroll_satchel') {
        behaviorOk = ctx.player.heldScroll !== null;
      } else if (relic.id === 'abyssal_magnet') {
        const pk = makePickup('tooth', ctx.player.x + 190, ctx.player.y, 0, 0, undefined, undefined, ctx.rng);
        ctx.room.pickups.push(pk);
        const startX = pk.x;
        updatePickupsAndPedestals(ctx, 0.2);
        behaviorOk = pk.x < startX - 10;
      } else if (relic.id === 'mirror_shard_cloak') {
        ctx.player.invulnTimer = 0;
        const projBefore = ctx.projectiles.length;
        hitPlayer(ctx, 1);
        behaviorOk = ctx.projectiles.length >= projBefore + 6;
      } else if (relic.id === 'astral_battery') {
        ctx.player.centralCharge = 0;
        ctx.player.centralMotes = 0;
        ctx.player.centralActiveTimer = 1.0;
        const weak = createDummyEnemy(503, ctx.player.x + 56, ctx.player.y - 9, 5, false);
        ctx.room.enemies.push(weak);
        damageEnemy(ctx, weak, 20, '#fff', 0, 10, 'amber');
        behaviorOk = ctx.player.centralMotes >= 25;
      } else if (relic.id === 'chitin_carapace') {
        behaviorOk = ctx.player.boneArmor === Math.min(6, armorBefore + 2);
      } else if (relic.id === 'sanguine_chalice') {
        ctx.player.redHp = Math.max(2, ctx.player.maxRedHp - 2);
        const hpBefore = ctx.player.redHp;
        ctx.player.sanguineKillCounter = 14;
        const weak = createDummyEnemy(504, ctx.player.x + 56, ctx.player.y - 9, 5, false);
        ctx.room.enemies.push(weak);
        damageEnemy(ctx, weak, 20, '#fff', 0, 10, 'amber');
        behaviorOk = ctx.player.redHp === hpBefore + 1;
      } else if (relic.id === 'parasitic_twins') {
        ctx.player.twinOrbiterCooldown = 0;
        ctx.player.slots[2]!.cooldown = 5;
        stepSimulation(ctx, 0.05, true, [{ enemy: d, x: d.x, y: d.y }], 1 / 60, 0);
        behaviorOk = ctx.projectiles.length >= 2;
      } else if (relic.id === 'glass_cannon_pact') {
        behaviorOk = ctx.player.maxRedHp <= 4 && ctx.player.astralHp >= 2 && ctx.player.stats.damageMult >= 1.55;
      } else if (relic.id === 'demon_iris_pact') {
        const pr = spawnPlayerProjectile(ctx, ctx.player.x, ctx.player.y, 0, 200, 10, '#fff', '#fff', 1, 'amber', 1, 0, false, 10);
        behaviorOk = pr.piercing === true;
      } else if (relic.id === 'soul_ledger_pact') {
        const dmgWithAstral = getEffectiveDamageMult(ctx.player);
        const astBefore = ctx.player.astralHp;
        ctx.room.pickups.push(makePickup('red_heart', ctx.player.x, ctx.player.y, 0, 0, undefined, undefined, ctx.rng));
        updatePickupsAndPedestals(ctx, 0.05);
        behaviorOk = dmgWithAstral >= 1.24 && ctx.player.astralHp === Math.min(12, astBefore + 1);
      } else if (relic.id === 'crown_of_xanathos') {
        behaviorOk = ctx.player.stats.damageMult >= 1.19 && getSynergyPower(ctx.player) >= 1.3;
      } else {
        stepSimulation(ctx, 1.5, true, [{ enemy: d, x: d.x, y: d.y }], 1 / 60, 0);
      }

      const statsOk =
        Number.isFinite(ctx.player.stats.damageMult) &&
        Number.isFinite(ctx.player.stats.fireRateMult) &&
        Number.isFinite(ctx.player.stats.speed) &&
        ctx.player.stats.damageMult > 0 &&
        ctx.player.stats.fireRateMult > 0;
      out.push({
        id: `relic_${relic.id}`,
        category: 'relic',
        label: `Relic: ${relic.name}`,
        passed: statsOk && behaviorOk && ctx.player.relicIds.includes(relic.id),
        detail: `dmgMult=${ctx.player.stats.damageMult.toFixed(2)}, fireMult=${ctx.player.stats.fireRateMult.toFixed(2)}, hookOk=${behaviorOk}`,
      });
    } catch (err) {
      out.push({
        id: `relic_${relic.id}`,
        category: 'relic',
        label: `Relic: ${relic.name}`,
        passed: false,
        detail: `ERROR: ${String(err)}`,
      });
    }
  }

  // All-Relics simultaneous stack stress test!
  try {
    const { ctx } = createTestContext('oculus', 1, 'RELIC-ALL-STACK');
    for (const r of RELICS) {
      acquireRelic(ctx.player, r.id);
    }
    const d = createDummyEnemy(599, ctx.player.x + 90, ctx.player.y - 24, 20000, true);
    ctx.room.enemies.push(d);
    stepSimulation(ctx, 2.5, true, [{ enemy: d, x: d.x, y: d.y }], 1 / 60, 0);
    const dealt = 20000 - d.hp;
    const capRespected = ctx.player.maxRedHp <= 4;
    out.push({
      id: 'relic_stack_stress',
      category: 'relic',
      label: `All ${RELICS.length} Relics stacked simultaneously (crash, NaN & cap stress test)`,
      passed: Number.isFinite(dealt) && dealt > 0 && capRespected,
      detail: `2.5s stacked damage=${dealt.toFixed(1)}, maxRedHp=${ctx.player.maxRedHp}`,
    });
  } catch (err) {
    out.push({
      id: 'relic_stack_stress',
      category: 'relic',
      label: `All ${RELICS.length} Relics stacked simultaneously`,
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  return out;
}

function auditScrolls(): AuditAssertionResult[] {
  return ALL_SCROLL_IDS.map((scrollId: ScrollId) => {
    const def = SCROLL_DEFINITIONS[scrollId];
    try {
      const { ctx, flags } = createTestContext('oculus', 1, `SCROLL-${scrollId}`);
      ctx.player.heldScroll = scrollId;
      ctx.player.centralCharge = 0;
      ctx.player.redHp = Math.max(2, ctx.player.maxRedHp - 2);
      ctx.floor.curse = 'blindfolded';
      ctx.room.tiles[3][7] = 'urn';
      ctx.room.tiles[2][7] = 'rock';
      const ped = makePedestal(ctx.player.x + 80, ctx.player.y, 'eye', 'amber', undefined, undefined, ctx.rng);
      ctx.room.pedestals.push(ped);
      // Place a loose pickup far enough away so player doesn't immediately collect it during 0.5s sim
      ctx.room.pickups.push(makePickup('tooth', ctx.player.x + 160, ctx.player.y + 60, 0, 0, undefined, undefined, ctx.rng));
      fireEnemyBolt(ctx, ctx.player.x + 130, ctx.player.y + 40, 0, 20);
      const d = createDummyEnemy(601, ctx.player.x + 110, ctx.player.y, 2000, false);
      ctx.room.enemies.push(d);

      const teethBefore = ctx.player.teeth;
      const redBefore = ctx.player.redHp;
      const astralBefore = ctx.player.astralHp;
      const pickupsBefore = ctx.room.pickups.length;
      const castOk = useHeldScroll(ctx);
      const overchargeArmed = Boolean(ctx.player.centralOvercharge);
      const veilStarted = (ctx.player.shadowVeilTimer ?? 0) > 0 && Boolean(ctx.player.shadowAmbushReady);

      // For scroll_overcharge, also exercise firing the 2x overcharged Central Eye!
      let overchargeFiredCleanly = true;
      if (scrollId === 'scroll_overcharge') {
        equipCentralLens(ctx.player, 'paradox_collapse');
        ctx.player.centralOvercharge = overchargeArmed;
        activateCentralEye(ctx);
        overchargeFiredCleanly = !ctx.player.centralOvercharge && (ctx.player.ophanimTurrets?.length ?? 0) >= 4;
      }

      // For scroll_shadow, verify 2.5x ambush damage multiplier triggers cleanly on first shot!
      let ambushVerified = true;
      if (scrollId === 'scroll_shadow') {
        ctx.player.slots[0]!.cooldown = 0;
        const baseDmgMult = getEffectiveDamageMult(ctx.player);
        stepSimulation(ctx, 0.05, true, [{ enemy: d, x: d.x, y: d.y }]);
        ambushVerified = (ctx.player.shadowAmbushWindow ?? 0) > 0 && getEffectiveDamageMult(ctx.player) > baseDmgMult * 2.2;
      } else {
        stepSimulation(ctx, 0.5, false, [{ enemy: d, x: d.x, y: d.y }]);
      }

      let effectOk = castOk && ctx.player.heldScroll === null;
      if (scrollId === 'scroll_all_seeing') effectOk = effectOk && ctx.floor.mapRevealed;
      if (scrollId === 'scroll_metamorphosis') effectOk = effectOk && ped.itemId !== 'amber';
      if (scrollId === 'scroll_stone') effectOk = effectOk && d.petrifiedTimer > 0;
      if (scrollId === 'scroll_blink') effectOk = effectOk && flags.blinked;
      if (scrollId === 'scroll_pack') effectOk = effectOk && ctx.player.centralCharge >= 1;
      if (scrollId === 'scroll_transmute') effectOk = effectOk && ctx.player.teeth >= teethBefore + 3;
      if (scrollId === 'scroll_forge') effectOk = effectOk && (ctx.player.slots[0]?.tier ?? 1) === 2;
      if (scrollId === 'scroll_mirror') effectOk = effectOk && ctx.room.pickups.length >= pickupsBefore * 2;
      if (scrollId === 'scroll_blood_pact') effectOk = effectOk && ctx.room.pactPortalOpen;
      if (scrollId === 'scroll_cleanse') {
        effectOk =
          effectOk &&
          (ctx.floor.curse as string) === 'none' &&
          ctx.player.redHp > redBefore &&
          ctx.player.astralHp > astralBefore &&
          ctx.projectiles.every((pr) => pr.fromPlayer);
      }
      if (scrollId === 'scroll_chaos') effectOk = effectOk && (ctx.player.chaosPhantomEyes?.length ?? 0) === 2;
      if (scrollId === 'scroll_feast') {
        effectOk =
          effectOk &&
          (ctx.room.tiles[2][7] as TileKind) === 'floor' &&
          (ctx.room.tiles[3][7] as TileKind) === 'floor';
      }
      if (scrollId === 'scroll_overcharge') effectOk = effectOk && overchargeArmed && overchargeFiredCleanly;
      if (scrollId === 'scroll_judgment') effectOk = effectOk && d.hp < 2000 - 50 && d.armorMeltTimer > 0;
      if (scrollId === 'scroll_gamble') effectOk = effectOk && (ped.itemId !== 'amber' || ped.itemType !== 'eye');
      if (scrollId === 'scroll_shadow') effectOk = effectOk && veilStarted && ambushVerified;

      return {
        id: `scroll_${scrollId}`,
        category: 'scroll',
        label: `Consumable: ${def.name}`,
        passed: effectOk,
        detail: `cast=${castOk}, effectVerified=${effectOk}`,
      };
    } catch (err) {
      return {
        id: `scroll_${scrollId}`,
        category: 'scroll',
        label: `Consumable: ${def.name}`,
        passed: false,
        detail: `ERROR: ${String(err)}`,
      };
    }
  });
}

function benchmarkAllVariants(): VariantAuditMetric[] {
  const raw: VariantAuditMetric[] = [];
  let oculusDps = 20;

  for (const v of BEHOLDER_VARIANTS) {
    try {
      const { ctx } = createTestContext(v.id, 1, `VAR-${v.id}-S`);
      // Position player lower in the chamber and aim straight UP along Top Crown (Slot 0)'s natural firing arc!
      ctx.player.x = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      ctx.player.y = ROOM_OFFSET_Y + ROOM_INNER_H - 42;
      snapTentaclesToPlayer(ctx.tentacles, ctx.player.x, ctx.player.y);
      const targetX = ctx.player.x;
      const targetY = ctx.player.y - 108;
      const dummy = createDummyEnemy(701, targetX, targetY, 20000, true);
      ctx.room.enemies.push(dummy);
      stepSimulation(ctx, 8.0, true, [{ enemy: dummy, x: targetX, y: targetY }], 1 / 60, -Math.PI / 2);
      const singleDps = (20000 - dummy.hp) / 8.0;

      const { ctx: cCtx } = createTestContext(v.id, 1, `VAR-${v.id}-C`);
      cCtx.player.x = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      cCtx.player.y = ROOM_OFFSET_Y + ROOM_INNER_H - 42;
      snapTentaclesToPlayer(cCtx.tentacles, cCtx.player.x, cCtx.player.y);
      const pins = [
        [0, -96],
        [-22, -118],
        [22, -118],
        [0, -138],
      ].map(([ox, oy], idx) => {
        const d = createDummyEnemy(710 + idx, cCtx.player.x + ox, cCtx.player.y + oy, 10000, false);
        cCtx.room.enemies.push(d);
        return { enemy: d, x: d.x, y: d.y };
      });
      stepSimulation(cCtx, 6.0, true, pins, 1 / 60, -Math.PI / 2);
      const crowdDps = pins.reduce((s, p) => s + (10000 - p.enemy.hp), 0) / 6.0;

      if (v.id === 'oculus') oculusDps = Math.max(1, singleDps);

      const effHits = v.redHp + v.astralHp + v.boneArmor * 2;
      raw.push({
        variantId: v.id,
        name: v.name,
        startingEyes: v.startingEyes.map((e) => e.id).join(' + '),
        effectiveHits: effHits,
        singleDps: Number(singleDps.toFixed(1)),
        crowdDps: Number(crowdDps.toFixed(1)),
        ratioVsOculus: 1,
        flag: 'OK',
      });
    } catch (err) {
      raw.push({
        variantId: v.id,
        name: v.name,
        startingEyes: v.startingEyes.map((e) => e.id).join(' + '),
        effectiveHits: 0,
        singleDps: 0,
        crowdDps: 0,
        ratioVsOculus: 0,
        flag: 'FAIL',
        error: String(err),
      });
    }
  }

  for (const row of raw) {
    if (row.flag === 'FAIL') continue;
    row.ratioVsOculus = Number((row.singleDps / oculusDps).toFixed(2));
    if (row.ratioVsOculus > 1.7 || row.singleDps > 42) {
      row.flag = 'HIGH';
    } else if (row.ratioVsOculus < 0.55) {
      row.flag = 'LOW';
    } else {
      row.flag = 'OK';
    }
  }

  return raw;
}

function auditQuirkyBeholders(): AuditAssertionResult[] {
  const out: AuditAssertionResult[] = [];

  // 1. Mimic-Maw: Greed dmg scaling (+2%/Tooth), Tooth spill on hit, Red Heart -> Teeth, Teeth-paid Pact Deal!
  try {
    const { ctx } = createTestContext('mimic_maw', 1, 'VAR-MIMIC-MAW');
    const dmgAt10 = getEffectiveDamageMult(ctx.player);
    ctx.player.teeth = 30;
    const dmgAt30 = getEffectiveDamageMult(ctx.player);
    const greedScaleOk = dmgAt30 > dmgAt10 * 1.3;

    // Hit spills 3-5 flashing teeth with despawnTimer
    ctx.player.boneArmor = 0;
    const teethBeforeHit = ctx.player.teeth;
    hitPlayer(ctx, 1);
    const spilledPickups = ctx.room.pickups.filter((pk) => pk.kind === 'tooth' && pk.despawnTimer !== undefined);
    const spillOk = ctx.player.teeth < teethBeforeHit && spilledPickups.length >= 3 && spilledPickups.length <= 5;

    // Red Heart pickup converts into +2 Teeth
    ctx.room.pickups = [makePickup('red_heart', ctx.player.x, ctx.player.y, 0, 0, undefined, undefined, ctx.rng)];
    const teethBeforeHeart = ctx.player.teeth;
    updatePickupsAndPedestals(ctx, 0.05);
    const heartToTeethOk = ctx.player.teeth === teethBeforeHeart + 2;

    // Pact Deal pedestal (-1 Heart = priceHearts: 2) paid with 10 Teeth while keeping maxRedHp intact!
    ctx.player.teeth = 14;
    const maxRedBefore = ctx.player.maxRedHp;
    ctx.room.pedestals = [makePedestal(ctx.player.x, ctx.player.y, 'relic', 'split_cornea', undefined, 2, ctx.rng)];
    updatePickupsAndPedestals(ctx, 0.05);
    const pactPaidGoldOk =
      ctx.room.pedestals[0].taken &&
      ctx.player.teeth === 4 &&
      ctx.player.maxRedHp === maxRedBefore &&
      ctx.player.runPactDeals === 1;

    out.push({
      id: 'beholder_mimic_maw_greed',
      category: 'beholder',
      label: "Mimic-Maw: Devourer's Greed scaling, Tooth spill, Heart-to-Teeth & Gold-paid Pact",
      passed: greedScaleOk && spillOk && heartToTeethOk && pactPaidGoldOk,
      detail: `scale=${greedScaleOk} (${dmgAt10.toFixed(2)}->${dmgAt30.toFixed(2)}), spill=${spilledPickups.length}, heart2T=${heartToTeethOk}, goldPact=${pactPaidGoldOk}`,
    });
  } catch (err) {
    out.push({
      id: 'beholder_mimic_maw_greed',
      category: 'beholder',
      label: "Mimic-Maw: Devourer's Greed mechanics",
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 2. Mycelia: 360° auto-targeting rear/side enemies, Rooted Stance (+35% rate + spore puff), Eye graft mutation!
  try {
    const { ctx } = createTestContext('mycelia', 1, 'VAR-MYCELIA');
    const rearDummy = createDummyEnemy(810, ctx.player.x - 95, ctx.player.y, 5000, false);
    ctx.room.enemies.push(rearDummy);
    const baseRate = getEffectiveFireRateMult(ctx.player);
    // Aim straight RIGHT (0) while enemy is straight LEFT (Math.PI) -> Mycelia's stalks MUST auto-track LEFT & damage it!
    stepSimulation(ctx, 2.5, true, [{ enemy: rearDummy, x: rearDummy.x, y: rearDummy.y }], 1 / 60, 0);
    const rootedRate = getEffectiveFireRateMult(ctx.player);
    const autoTrackOk = rearDummy.hp < 5000;
    const rootedOk = Boolean(ctx.player.rootedStance) && rootedRate > baseRate * 1.3 && ctx.pools.some((pl) => pl.kind === 'spore' && pl.fromPlayer);

    // Grafting an Eye pedestal pops a defensive Spore Mutation (+armor or +hp)
    ctx.pools = [];
    const armorBefore = ctx.player.boneArmor;
    ctx.room.pedestals = [makePedestal(ctx.player.x, ctx.player.y, 'eye', 'amber', undefined, undefined, ctx.rng)];
    updatePickupsAndPedestals(ctx, 0.05);
    const graftMutationOk =
      ctx.room.pedestals[0].taken &&
      ctx.pools.some((pl) => pl.kind === 'spore' && pl.fromPlayer) &&
      ctx.player.boneArmor === armorBefore + 1;

    out.push({
      id: 'beholder_mycelia_colony',
      category: 'beholder',
      label: 'Mycelia: 360° auto-targeting, Rooted Stance (+35% rate + spores) & Graft Mutation',
      passed: autoTrackOk && rootedOk && graftMutationOk,
      detail: `autoDmg=${(5000 - rearDummy.hp).toFixed(1)}, rooted=${rootedOk} (${baseRate.toFixed(2)}->${rootedRate.toFixed(2)}), graftMut=${graftMutationOk}`,
    });
  } catch (err) {
    out.push({
      id: 'beholder_mycelia_colony',
      category: 'beholder',
      label: 'Mycelia: Symbiotic Overgrowth mechanics',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 3. The Unblinking: Cross-Wheel opposite synergies (0<->4) & Revolving Aperture spin + +65% focus amplification!
  try {
    const { ctx } = createTestContext('unblinking', 1, 'VAR-UNBLINKING');
    ctx.player.slots = Array(8).fill(null);
    ctx.player.slots[0] = createEquippedEye('prism_lance', 1);
    ctx.player.slots[4] = createEquippedEye('mirror', 1); // Opposite slot (0 <-> 4)
    const crossSyns = evaluateSynergies(ctx.player.slots, ctx.player.crossWheelSynergies);
    const normalSyns = evaluateSynergies(ctx.player.slots, false);
    const crossWheelOk = crossSyns.some((s) => s.id === 'prism_railgun') && normalSyns.length === 0;

    // Revolving Aperture spins while holding fire and highlights aligned Aperture slot
    const spinBefore = ctx.player.ophanimSpinAngle ?? 0;
    const dummy = createDummyEnemy(820, ctx.player.x, ctx.player.y - 105, 5000, false);
    ctx.room.enemies.push(dummy);
    stepSimulation(ctx, 1.5, true, [{ enemy: dummy, x: dummy.x, y: dummy.y }], 1 / 60, -Math.PI / 2);
    const spinAfter = ctx.player.ophanimSpinAngle ?? 0;
    const spinOk = spinAfter !== spinBefore && (ctx.player.ophanimSpinSpeed ?? 0) > 1.5 && dummy.hp < 5000;

    out.push({
      id: 'beholder_unblinking_paradox',
      category: 'beholder',
      label: 'The Unblinking: Cross-Wheel opposite Synergies (0↔4) & Revolving Aperture spin',
      passed: crossWheelOk && spinOk,
      detail: `crossWheel=${crossWheelOk}, spin=${spinAfter.toFixed(2)}rad, dmg=${(5000 - dummy.hp).toFixed(1)}`,
    });
  } catch (err) {
    out.push({
      id: 'beholder_unblinking_paradox',
      category: 'beholder',
      label: 'The Unblinking: Paradoxical Revolver mechanics',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  return out;
}

function auditProgressionAndUnlocks(): AuditAssertionResult[] {
  const out: AuditAssertionResult[] = [];
  progression.setTrackingEnabled(true);

  try {
    // 1. Unlock catalog uniqueness & completeness
    const idSet = new Set(UNLOCK_DEFINITIONS.map((u) => u.id));
    const rewardKeySet = new Set(UNLOCK_DEFINITIONS.map((u) => `${u.rewardType}:${u.rewardId}`));
    const catalogOk =
      UNLOCK_DEFINITIONS.length === 49 &&
      idSet.size === UNLOCK_DEFINITIONS.length &&
      rewardKeySet.size === UNLOCK_DEFINITIONS.length &&
      COMPLETION_MARK_DEFS.length === 7;
    out.push({
      id: 'prog_catalog_integrity',
      category: 'progression',
      label: 'Unlock catalog defines 49 unique secrets and 7 Completion Marks',
      passed: catalogOk,
      detail: `unlocks=${UNLOCK_DEFINITIONS.length}, uniqueIds=${idSet.size}, uniqueRewards=${rewardKeySet.size}, marks=${COMPLETION_MARK_DEFS.length}`,
    });

    // 2. Fresh save keeps all v1.0 starter content unlocked & all 49 v2.0 rewards locked (and gates loot pool!)
    progression.resetAll();
    const startersUnlocked =
      BEHOLDER_VARIANTS.filter((v) => !getUnlockForReward('character', v.id)).every((v) => progression.isVariantUnlocked(v.id)) &&
      ALL_EYE_IDS.filter((id) => !getUnlockForReward('eye', id)).every((id) => progression.isEyeUnlocked(id)) &&
      ALL_CENTRAL_LENS_IDS.filter((id) => !getUnlockForReward('lens', id)).every((id) => progression.isLensUnlocked(id)) &&
      ALL_SCROLL_IDS.filter((id) => !getUnlockForReward('scroll', id)).every((id) => progression.isScrollUnlocked(id)) &&
      RELICS.filter((r) => !getUnlockForReward('relic', r.id)).every((r) => progression.isRelicUnlocked(r.id));
    const allV2Locked = UNLOCK_DEFINITIONS.every((u) => !progression.isRewardUnlocked(u.rewardType, u.rewardId));
    const testRng = new SeededRNG('POOL-GATE');
    const poolState: LootPoolState = { seenEyes: new Set(), seenRelics: new Set(), seenLenses: new Set() };
    let rolledLockedEye = false;
    let rolledLockedLens = false;
    let rolledLockedScroll = false;
    let rolledLockedRelic = false;
    for (let k = 0; k < 35; k++) {
      const rolledEye = pickEyeFromPool(testRng, poolState, true);
      if (getUnlockForReward('eye', rolledEye)) rolledLockedEye = true;
      const rolledLens = pickLensFromPool(testRng, poolState);
      if (rolledLens && getUnlockForReward('lens', rolledLens)) rolledLockedLens = true;
      const rolledScroll = pickScrollFromPool(testRng);
      if (getUnlockForReward('scroll', rolledScroll)) rolledLockedScroll = true;
      const rolledRelic = pickRelicFromPool(testRng, poolState, false);
      if (getUnlockForReward('relic', rolledRelic)) rolledLockedRelic = true;
    }
    const poolGated = !rolledLockedEye && !rolledLockedLens && !rolledLockedScroll && !rolledLockedRelic;
    out.push({
      id: 'prog_starters_unlocked',
      category: 'progression',
      label: 'Fresh save keeps v1.0 starters unlocked, locks all 49 v2.0 secrets, and gates Eye/Lens/Scroll/Relic drops',
      passed: startersUnlocked && allV2Locked && poolGated && progression.getUnlockedCount() === 0,
      detail: `starters=${startersUnlocked}, allV2Locked=${allV2Locked}, poolGated=${poolGated}`,
    });

    // 3. Depth reach, Boss defeats, Flawless boss & Toast queue
    progression.recordEvent({ type: 'floor_reached', floor: 6, variantId: 'oculus' });
    progression.recordEvent({ type: 'boss_slain', kind: 'boss_matriarch', floor: 2, variantId: 'oculus', flawless: true });
    progression.recordEvent({ type: 'boss_slain', kind: 'boss_ignis', floor: 4, variantId: 'oculus', flawless: false });
    progression.recordEvent({ type: 'boss_slain', kind: 'boss_xylos', floor: 6, variantId: 'oculus', flawless: false });
    const oculusMarks = progression.getMarksForVariant('oculus');
    const firstToast = progression.popNextUnlockToast();
    const depthBossOk =
      progression.isRewardUnlocked('relic', 'chromatic_lens') &&
      progression.isRewardUnlocked('character', 'mycelia') &&
      progression.isRewardUnlocked('eye', 'abyss_maw') &&
      oculusMarks.depth2 &&
      oculusMarks.depth4 &&
      oculusMarks.depth6 &&
      oculusMarks.flawlessBoss &&
      firstToast !== null;
    out.push({
      id: 'prog_depth_boss_marks',
      category: 'progression',
      label: 'Depth milestones & boss kills unlock rewards, stamp Completion Marks, and queue toasts',
      passed: depthBossOk,
      detail: `mycelia=${progression.isRewardUnlocked('character', 'mycelia')}, abyssMaw=${progression.isRewardUnlocked('eye', 'abyss_maw')}, firstToast=${firstToast?.id ?? 'none'}`,
    });

    // 4. Multi-character Victories, Hero Party & Pact Master
    progression.recordEvent({ type: 'victory', variantId: 'oculus' });
    progression.recordEvent({ type: 'victory', variantId: 'cindermaw' });
    progression.recordEvent({ type: 'victory', variantId: 'oracle' });
    progression.recordEvent({ type: 'hero_party_slain', variantId: 'oculus' });
    progression.recordEvent({ type: 'pact_deal_taken', runPactDeals: 3, variantId: 'oculus' });
    const m2 = progression.getMarksForVariant('oculus');
    const victoryMarksOk =
      m2.victory &&
      m2.heroParty &&
      m2.pactMaster &&
      progression.isRewardUnlocked('character', 'unblinking') &&
      progression.isRewardUnlocked('eye', 'seraph') &&
      progression.isRewardUnlocked('relic', 'demon_iris_pact') &&
      progression.isRewardUnlocked('lens', 'paradox_collapse');
    out.push({
      id: 'prog_victories_and_marks',
      category: 'progression',
      label: '3-character Victories, Hero Party & 3-Pact Run unlock Unblinking, Seraph, and all 7 Marks',
      passed: victoryMarksOk,
      detail: `unblinking=${progression.isRewardUnlocked('character', 'unblinking')}, totalMarks=${progression.getTotalCompletionMarksCount()}`,
    });

    // 5. Mastery & Economy unlocks (Teeth, Mimic, Wheel Synergies/T3/8-Eyes)
    progression.recordEvent({ type: 'teeth_updated', teeth: 25 });
    progression.recordEvent({ type: 'enemy_kill', kind: 'chest_mimic', floor: 2 });
    progression.recordEvent({ type: 'wheel_updated', equippedCount: 8, synergyCount: 3, hasTier3: true });
    const masteryOk =
      progression.isRewardUnlocked('eye', 'midas') &&
      progression.isRewardUnlocked('character', 'mimic_maw') &&
      progression.isRewardUnlocked('lens', 'avarice_maw') &&
      progression.isRewardUnlocked('lens', 'mirror_clone') &&
      progression.isRewardUnlocked('scroll', 'scroll_forge') &&
      progression.isRewardUnlocked('scroll', 'scroll_chaos');
    out.push({
      id: 'prog_mastery_and_mimic',
      category: 'progression',
      label: 'Teeth hoard, Mimic kill, and 8-stalk/T3/3-synergy wheel unlock Mastery secrets',
      passed: masteryOk,
      detail: `mimicMaw=${progression.isRewardUnlocked('character', 'mimic_maw')}, unlocked=${progression.getUnlockedCount()}/49`,
    });

    // 6. Sandbox Unlock-All toggle overrides locks cleanly without dirtying earned count
    progression.resetAll();
    progression.setSandboxUnlockAll(true);
    const allOpenInSandbox = UNLOCK_DEFINITIONS.every((u) => progression.isRewardUnlocked(u.rewardType, u.rewardId));
    const countStillZero = progression.getUnlockedCount() === 0;
    progression.setSandboxUnlockAll(false);
    const reLockedAfterSandbox = UNLOCK_DEFINITIONS.every((u) => !progression.isRewardUnlocked(u.rewardType, u.rewardId));
    out.push({
      id: 'prog_sandbox_toggle',
      category: 'progression',
      label: 'Sandbox Unlock-All cleanly unlocks/relocks all 49 secrets without mutating earned achievements',
      passed: allOpenInSandbox && countStillZero && reLockedAfterSandbox,
      detail: `sandboxOpen=${allOpenInSandbox}, earnedStill0=${countStillZero}, relocked=${reLockedAfterSandbox}`,
    });
  } finally {
    progression.setTrackingEnabled(false);
  }

  return out;
}

export function runFullGameAudit(): FullAuditReport {
  const t0 = performance.now();
  const savedProfile = progression.snapshotState();
  progression.setPersistEnabled(false);
  progression.setTrackingEnabled(false);

  try {
    const assertions: AuditAssertionResult[] = [
      ...runCoreRegressionTests(),
      ...auditProgressionAndUnlocks(),
      ...auditQuirkyBeholders(),
      ...auditSynergies(),
      ...auditCentralLenses(),
      ...auditRelics(),
      ...auditScrolls(),
    ];
    const eyeMetrics = benchmarkAllEyes();
    const variantMetrics = benchmarkAllVariants();

    const eyeFails = eyeMetrics.filter((m) => m.flag === 'FAIL').length;
    const varFails = variantMetrics.filter((m) => m.flag === 'FAIL').length;
    const assertFails = assertions.filter((a) => !a.passed).length;

    const totalFailed = assertFails + eyeFails + varFails;
    const totalPassed =
      assertions.filter((a) => a.passed).length +
      eyeMetrics.filter((m) => m.flag !== 'FAIL').length +
      variantMetrics.filter((m) => m.flag !== 'FAIL').length;
    const totalWarnings =
      eyeMetrics.filter((m) => m.flag === 'HIGH' || m.flag === 'LOW').length +
      variantMetrics.filter((m) => m.flag === 'HIGH' || m.flag === 'LOW').length;

    return {
      timestamp: new Date().toISOString(),
      durationMs: Math.round(performance.now() - t0),
      totalPassed,
      totalFailed,
      totalWarnings,
      assertions,
      eyeMetrics,
      variantMetrics,
    };
  } finally {
    progression.restoreState(savedProfile);
    progression.setTrackingEnabled(true);
    progression.setPersistEnabled(true);
  }
}

/** Renders a clean dark-fantasy live Audit Dashboard into `#overlay-root` for `/?test=audit`. */
export function renderAuditDashboard(container: HTMLElement, onReturnToTitle: () => void): FullAuditReport {
  const report = runFullGameAudit();
  (window as unknown as { __EYE_AUDIT_REPORT__: FullAuditReport }).__EYE_AUDIT_REPORT__ = report;

  const badge = (ok: boolean, warn = false) =>
    ok
      ? warn
        ? '<span style="color:#ffd166;font-weight:700">WARN</span>'
        : '<span style="color:#6ef582;font-weight:700">PASS</span>'
      : '<span style="color:#ff596c;font-weight:700">FAIL</span>';

  const eyeRows = report.eyeMetrics
    .map(
      (e) => `
      <tr>
        <td style="padding:4px 8px;color:#fff2cc">${e.name} <span style="color:#9e92b5">(${e.eyeId})</span></td>
        <td style="padding:4px 8px;color:#bfb3d4">${e.archetype}</td>
        <td style="padding:4px 8px;text-align:right;font-weight:700">${e.t1SingleDps}</td>
        <td style="padding:4px 8px;text-align:right">${e.t2SingleDps}</td>
        <td style="padding:4px 8px;text-align:right">${e.t3SingleDps}</td>
        <td style="padding:4px 8px;text-align:right;color:#9ce8ff">${e.t1CrowdDps}</td>
        <td style="padding:4px 8px;text-align:right">${e.aoeFactor}x</td>
        <td style="padding:4px 8px;color:#c9ff8a">${e.statusApplied.join(', ') || '—'}</td>
        <td style="padding:4px 8px;text-align:center">${badge(e.flag !== 'FAIL', e.flag === 'HIGH' || e.flag === 'LOW')} ${e.flag}</td>
      </tr>`,
    )
    .join('');

  const varRows = report.variantMetrics
    .map(
      (v) => `
      <tr>
        <td style="padding:4px 8px;color:#ffe073;font-weight:700">${v.name}</td>
        <td style="padding:4px 8px;color:#cfc4e0">${v.startingEyes}</td>
        <td style="padding:4px 8px;text-align:right">${v.effectiveHits}</td>
        <td style="padding:4px 8px;text-align:right;font-weight:700">${v.singleDps}</td>
        <td style="padding:4px 8px;text-align:right;color:#9ce8ff">${v.crowdDps}</td>
        <td style="padding:4px 8px;text-align:right">${v.ratioVsOculus}x</td>
        <td style="padding:4px 8px;text-align:center">${badge(v.flag !== 'FAIL', v.flag === 'HIGH' || v.flag === 'LOW')} ${v.flag}</td>
      </tr>`,
    )
    .join('');

  const assertRows = report.assertions
    .map(
      (a) => `
      <tr>
        <td style="padding:3px 8px;text-transform:uppercase;color:#a89cc2">${a.category}</td>
        <td style="padding:3px 8px;color:#f5ebd6">${a.label}</td>
        <td style="padding:3px 8px;color:#b8accf">${a.detail}</td>
        <td style="padding:3px 8px;text-align:center">${badge(a.passed)}</td>
      </tr>`,
    )
    .join('');

  container.innerHTML = `
    <div id="audit-dashboard" style="position:fixed;inset:0;z-index:9999;background:#0d0916;color:#f0e6d2;font-family:monospace;font-size:12px;overflow:auto;padding:18px 24px;box-sizing:border-box;">
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #594f6e;padding-bottom:10px;margin-bottom:14px;">
        <div>
          <div style="font-size:18px;font-weight:700;color:#ffe073;letter-spacing:1px;">EYE DESTROYER · AUTOMATED COMBAT & BALANCE AUDIT</div>
          <div id="audit-summary-line" style="margin-top:4px;color:#d6cce6;">
            PASSED: <strong style="color:#6ef582">${report.totalPassed}</strong> |
            FAILED: <strong style="color:${report.totalFailed ? '#ff596c' : '#6ef582'}">${report.totalFailed}</strong> |
            BALANCE FLAGS: <strong style="color:${report.totalWarnings ? '#ffd166' : '#6ef582'}">${report.totalWarnings}</strong> |
            RUNTIME: ${report.durationMs}ms
          </div>
        </div>
        <div style="display:flex;gap:8px;">
          <button id="audit-rerun-btn" style="background:#2e2445;color:#ffe073;border:1px solid #d4a64a;padding:6px 12px;cursor:pointer;font-family:inherit;">↻ RE-RUN AUDIT</button>
          <button id="audit-menu-btn" style="background:#241c36;color:#dfd3ba;border:1px solid #6b5e85;padding:6px 12px;cursor:pointer;font-family:inherit;">← MAIN MENU</button>
        </div>
      </div>

      <h3 style="color:#7ce8ff;margin:12px 0 6px;">1. PLAYABLE BEHOLDER LINEAGES (FLOOR 1 BENCHMARK)</h3>
      <table style="width:100%;border-collapse:collapse;background:#161124;border:1px solid #3c3252;margin-bottom:16px;">
        <thead><tr style="background:#231b36;color:#ffe073;text-align:left;">
          <th style="padding:5px 8px;">Beholder</th><th style="padding:5px 8px;">Starting Eyes</th>
          <th style="padding:5px 8px;text-align:right;">Eff. Hits</th><th style="padding:5px 8px;text-align:right;">Single DPS</th>
          <th style="padding:5px 8px;text-align:right;">4-Pack DPS</th><th style="padding:5px 8px;text-align:right;">vs Oculus</th>
          <th style="padding:5px 8px;text-align:center;">Status</th>
        </tr></thead>
        <tbody>${varRows}</tbody>
      </table>

      <h3 style="color:#7ce8ff;margin:12px 0 6px;">2. ALL EYE STALKS BENCHMARK (${report.eyeMetrics.length} EYES · T1/T2/T3)</h3>
      <table style="width:100%;border-collapse:collapse;background:#161124;border:1px solid #3c3252;margin-bottom:16px;">
        <thead><tr style="background:#231b36;color:#ffe073;text-align:left;">
          <th style="padding:5px 8px;">Eye</th><th style="padding:5px 8px;">Archetype</th>
          <th style="padding:5px 8px;text-align:right;">T1 DPS</th><th style="padding:5px 8px;text-align:right;">T2 DPS</th>
          <th style="padding:5px 8px;text-align:right;">T3 DPS</th><th style="padding:5px 8px;text-align:right;">T1 Crowd</th>
          <th style="padding:5px 8px;text-align:right;">AoE</th><th style="padding:5px 8px;">Statuses</th>
          <th style="padding:5px 8px;text-align:center;">Flag</th>
        </tr></thead>
        <tbody>${eyeRows}</tbody>
      </table>

      <h3 style="color:#7ce8ff;margin:12px 0 6px;">3. AUTOMATED INTEGRITY ASSERTIONS (${report.assertions.length} CHECKS)</h3>
      <table style="width:100%;border-collapse:collapse;background:#161124;border:1px solid #3c3252;">
        <thead><tr style="background:#231b36;color:#ffe073;text-align:left;">
          <th style="padding:5px 8px;">Group</th><th style="padding:5px 8px;">Check</th>
          <th style="padding:5px 8px;">Observed</th><th style="padding:5px 8px;text-align:center;">Result</th>
        </tr></thead>
        <tbody>${assertRows}</tbody>
      </table>
    </div>
  `;

  container.querySelector('#audit-rerun-btn')?.addEventListener('click', () => {
    renderAuditDashboard(container, onReturnToTitle);
  });
  container.querySelector('#audit-menu-btn')?.addEventListener('click', () => {
    window.history.replaceState({}, '', window.location.pathname);
    container.innerHTML = '';
    onReturnToTitle();
  });

  return report;
}
