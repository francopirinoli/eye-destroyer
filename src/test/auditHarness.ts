import { getEnemyAtlas } from '../art/enemiesArt';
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
  getEffectiveDashCooldown,
  getEffectiveDashDistance,
  getEffectiveDashMaxCharges,
  getEffectiveFireRateMult,
  getEffectiveShopPrice,
  getSynergyPower,
  needsEyeSocketSwap,
  previewEyeSwapSynergies,
  updatePlayerMovement,
} from '../game/beholder';
import {
  activateCentralEye,
  CombatContext,
  completeEyeSocketSwap,
  interactRoomFeature,
  spawnFriendlyMinion,
  triggerPlayerDash,
  updateCombat,
  useHeldScroll,
} from '../game/combat';
import { breakTile, damageEnemy, detonateBrazier, explodeBomb, hitPlayer, popSporeBulb } from '../game/combat/damage';
import { checkRoomClear, updatePickupsAndPedestals, updateRoomHazardsAndArena } from '../game/combat/interactions';
import { fireEnemyBolt, spawnPlayerProjectile } from '../game/combat/projectiles';
import {
  buildEncounterPlan,
  EncounterArchetype,
  generateFloor,
  getFloorEnemyPool,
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
import { ENDING_DURATION, ENDING_SCRIPTS, EndingCutscene } from '../game/endingCutscene';
import { deserializeActiveRun, serializeActiveRun } from '../game/runSave';
import { createTentacleRigs, snapTentaclesToPlayer, updateTentacles } from '../game/tentacles';
import {
  BeholderVariantId,
  CentralLensId,
  Enemy,
  EnemyKind,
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
  category: 'core' | 'synergy' | 'lens' | 'relic' | 'scroll' | 'boss' | 'progression' | 'beholder' | 'bestiary';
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
    minions: [],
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
      dashPressed: false,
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
      const hadLegion =
        lensId === 'necrotic_legion'
          ? ctx.minions.filter((m) => m.kind === 'skeleton_warrior').length >= 2 &&
            ctx.minions.some((m) => m.kind === 'bone_archer')
          : true;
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
        def.duration + 0.55,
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
      const specialOk = hadBloom && hadLegion && hadTurrets && hadClone && hadBloodBuff && hadFissure && convertedBullets;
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
      } else if (relic.id === 'quicksilver_gland') {
        behaviorOk =
          getEffectiveDashMaxCharges(ctx.player) === 3 &&
          ctx.player.dashCharges === 3 &&
          ctx.player.stats.speed > 114 * 1.06;
      } else if (relic.id === 'chronos_spur') {
        const fastCd = getEffectiveDashCooldown(ctx.player) < 2.3;
        triggerPlayerDash(ctx, 1, 0);
        behaviorOk = fastCd && ctx.player.dashHasteBuffTimer > 1.0 && getEffectiveFireRateMult(ctx.player) > 1.2;
      } else if (relic.id === 'strider_tendon') {
        const longer = getEffectiveDashDistance(ctx.player) > 80;
        const spikeCol = Math.floor((ctx.player.x + 28 - ROOM_OFFSET_X) / TILE_SIZE);
        const spikeRow = Math.floor((ctx.player.y - ROOM_OFFSET_Y) / TILE_SIZE);
        ctx.room.tiles[spikeRow][spikeCol] = 'spikes';
        triggerPlayerDash(ctx, 1, 0);
        const neutral = makeNeutralInput(ctx.player.x + 80, ctx.player.y);
        let stepped = false;
        for (let k = 0; k < 10; k++) {
          if (updatePlayerMovement(ctx.player, neutral, ctx.room, 1 / 60).steppedSpikes) stepped = true;
        }
        behaviorOk = longer && !stepped;
      } else if (relic.id === 'phantom_membrane') {
        const slowerCd = getEffectiveDashCooldown(ctx.player) > 3.4;
        ctx.player.invulnTimer = 0;
        const hp0 = ctx.player.redHp + ctx.player.astralHp;
        fireEnemyBolt(ctx, ctx.player.x + 18, ctx.player.y, Math.PI, 40, '#ff4057', '#ffffff', 5);
        triggerPlayerDash(ctx, 1, 0);
        const phased = ctx.player.dashInvulnTimer >= 0.09;
        const neutral = makeNeutralInput(ctx.player.x + 80, ctx.player.y);
        for (let k = 0; k < 4; k++) {
          updatePlayerMovement(ctx.player, neutral, ctx.room, 1 / 60);
          updateCombat(ctx, false, 1 / 60);
        }
        const specterTest = createTestContext('specter', 1, 'RELIC-PHANTOM-SPEC').ctx;
        acquireRelic(specterTest.player, 'phantom_membrane');
        behaviorOk =
          slowerCd &&
          phased &&
          ctx.player.redHp + ctx.player.astralHp === hp0 &&
          getEffectiveDashMaxCharges(specterTest.player) === 2;
      } else if (relic.id === 'cinder_thrusters') {
        d.x = ctx.player.x + 64;
        d.y = ctx.player.y;
        triggerPlayerDash(ctx, 1, 0);
        const neutral = makeNeutralInput(ctx.player.x + 80, ctx.player.y);
        for (let k = 0; k < 12; k++) {
          updatePlayerMovement(ctx.player, neutral, ctx.room, 1 / 60);
          updateCombat(ctx, false, 1 / 60);
        }
        behaviorOk = ctx.pools.some((pl) => pl.kind === 'napalm' && pl.fromPlayer) && d.hp < 5000 && d.igniteTimer > 0;
      } else if (relic.id === 'frost_wake') {
        d.x = ctx.player.x + 34;
        d.y = ctx.player.y;
        triggerPlayerDash(ctx, 1, 0);
        const rimeShards = ctx.projectiles.filter((pr) => pr.fromPlayer && pr.eyeId === 'rime').length;
        behaviorOk = rimeShards === 3 && d.chillTimer > 0;
      } else if (relic.id === 'static_capacitor') {
        d.x = ctx.player.x + 36;
        d.y = ctx.player.y;
        triggerPlayerDash(ctx, 1, 0);
        const neutral = makeNeutralInput(ctx.player.x + 80, ctx.player.y);
        for (let k = 0; k < 12; k++) {
          updatePlayerMovement(ctx.player, neutral, ctx.room, 1 / 60);
          updateCombat(ctx, false, 1 / 60);
        }
        behaviorOk = d.hp < 5000 && ctx.beams.some((b) => b.jagged && b.color === '#5ca8ff');
      } else if (relic.id === 'afterimage_lens') {
        triggerPlayerDash(ctx, 1, 0);
        const decoy = ctx.minions.find((m) => m.kind === 'mirage_decoy');
        if (decoy) {
          fireEnemyBolt(ctx, decoy.x + 6, decoy.y, Math.PI, 120, '#ff4057', '#ffffff', 4);
          stepSimulation(ctx, 0.12, false, [], 1 / 60, 0);
        }
        const burstBolts = ctx.projectiles.filter((pr) => pr.fromPlayer && pr.eyeId === 'mirror').length;
        behaviorOk = Boolean(decoy) && burstBolts >= 6;
      } else if (relic.id === 'kinetic_iris') {
        ctx.player.slots[2]!.cooldown = 3.0;
        triggerPlayerDash(ctx, 1, 0);
        behaviorOk =
          ctx.player.slots[2]!.cooldown === 0 &&
          ctx.player.kineticReloadWindow > 0 &&
          getEffectiveDamageMult(ctx.player) >= 1.34;
      } else if (relic.id === 'vanguard_aegis') {
        const pactHeartsOk = ctx.player.maxRedHp === 4 && ctx.player.astralHp >= 4;
        triggerPlayerDash(ctx, 1, 0);
        const neutral = makeNeutralInput(ctx.player.x + 80, ctx.player.y);
        for (let k = 0; k < 9; k++) {
          updatePlayerMovement(ctx.player, neutral, ctx.room, 1 / 60);
          updateCombat(ctx, false, 1 / 60);
        }
        // Spawn hostile bullet 24px beside dash landing right before dash finishes -> Bulwark Shock vaporizes it!
        fireEnemyBolt(ctx, ctx.player.x + 22, ctx.player.y, Math.PI, 10, '#ff4057', '#ffffff', 4);
        for (let k = 0; k < 4; k++) {
          updatePlayerMovement(ctx.player, neutral, ctx.room, 1 / 60);
          updateCombat(ctx, false, 1 / 60);
        }
        behaviorOk = pactHeartsOk && ctx.projectiles.every((pr) => pr.fromPlayer);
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
    // Exercise a live Dash with all 46 Relics (including all 10 Dash Relics!) simultaneously active!
    triggerPlayerDash(ctx, 1, 0);
    const neutral = makeNeutralInput(d.x, d.y);
    for (let k = 0; k < 14; k++) {
      updatePlayerMovement(ctx.player, neutral, ctx.room, 1 / 60);
      updateCombat(ctx, true, 1 / 60);
    }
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
      if (scrollId === 'scroll_haste') {
        const dashBefore = ctx.player.dashCharges;
        const freeDash = triggerPlayerDash(ctx, 1, 0);
        effectOk = effectOk && ctx.player.quicksilverTimer > 5 && freeDash && ctx.player.dashCharges === dashBefore;
      }
      if (scrollId === 'scroll_necromancy') {
        effectOk = effectOk && ctx.minions.filter((m) => m.kind === 'skeleton_warrior').length >= 3;
      }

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
      UNLOCK_DEFINITIONS.length === 58 &&
      idSet.size === UNLOCK_DEFINITIONS.length &&
      rewardKeySet.size === UNLOCK_DEFINITIONS.length &&
      COMPLETION_MARK_DEFS.length === 8;
    out.push({
      id: 'prog_catalog_integrity',
      category: 'progression',
      label: 'Unlock catalog defines 58 unique secrets (49 v2.0 + 9 v3.0) and 8 Completion Marks (incl. Hard Mode)',
      passed: catalogOk,
      detail: `unlocks=${UNLOCK_DEFINITIONS.length}, uniqueIds=${idSet.size}, uniqueRewards=${rewardKeySet.size}, marks=${COMPLETION_MARK_DEFS.length}`,
    });

    // 2. Fresh save keeps starter content (including basic Dash starters) unlocked & gates all 58 secret rewards!
    progression.resetAll();
    const dashStartersOpen =
      progression.isRelicUnlocked('quicksilver_gland') &&
      progression.isRelicUnlocked('chronos_spur') &&
      progression.isScrollUnlocked('scroll_haste');
    const startersUnlocked =
      dashStartersOpen &&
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
      label: 'Fresh save keeps starters (incl. Quicksilver Gland, Chronos Escapement, Rune of Quicksilver) unlocked & gates 58 secrets',
      passed: startersUnlocked && allV2Locked && poolGated && progression.getUnlockedCount() === 0,
      detail: `dashStarters=${dashStartersOpen}, starters=${startersUnlocked}, allSecretsLocked=${allV2Locked}, poolGated=${poolGated}`,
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
      detail: `mimicMaw=${progression.isRewardUnlocked('character', 'mimic_maw')}, unlocked=${progression.getUnlockedCount()}/${UNLOCK_DEFINITIONS.length}`,
    });

    // 5b. v3.0 Dash & Minion milestone secrets unlock cleanly via dash_used / minion_summoned events
    for (let k = 0; k < 150; k++) progression.recordEvent({ type: 'dash_used' });
    for (let k = 0; k < 12; k++) progression.recordEvent({ type: 'minion_summoned' });
    progression.recordEvent({ type: 'floor_reached', floor: 4, variantId: 'specter' });
    const v3SecretsOk =
      progression.isRewardUnlocked('relic', 'strider_tendon') &&
      progression.isRewardUnlocked('relic', 'static_capacitor') &&
      progression.isRewardUnlocked('relic', 'frost_wake') &&
      progression.isRewardUnlocked('relic', 'cinder_thrusters') &&
      progression.isRewardUnlocked('relic', 'afterimage_lens') &&
      progression.isRewardUnlocked('relic', 'phantom_membrane') &&
      progression.isRewardUnlocked('scroll', 'scroll_necromancy');
    out.push({
      id: 'prog_v3_dash_and_minion_secrets',
      category: 'progression',
      label: 'v3.0 Dash & Minion milestones unlock Dash Relics, Phantom Membrane & Scroll of the Ossuary',
      passed: v3SecretsOk,
      detail: `v3Unlocked=${v3SecretsOk}, totalUnlocked=${progression.getUnlockedCount()}/${UNLOCK_DEFINITIONS.length}`,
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
      label: 'Sandbox Unlock-All cleanly unlocks/relocks all 58 secrets without mutating earned achievements',
      passed: allOpenInSandbox && countStillZero && reLockedAfterSandbox,
      detail: `sandboxOpen=${allOpenInSandbox}, earnedStill0=${countStillZero}, relocked=${reLockedAfterSandbox}`,
    });
  } finally {
    progression.setTrackingEnabled(false);
  }

  return out;
}

function makeNeutralInput(aimX: number, aimY: number, moveX = 0, moveY = 0, aimAngle = 0): InputState {
  return {
    moveX,
    moveY,
    aimX,
    aimY,
    aimAngle,
    useArrowAim: false,
    firing: false,
    centralEyePressed: false,
    dashPressed: false,
    bombPressed: false,
    useScrollPressed: false,
    interactPressed: false,
    wheelTogglePressed: false,
    pauseTogglePressed: false,
    mutedTogglePressed: false,
    musicTogglePressed: false,
    restartHeldSeconds: 0,
  };
}

function auditDashSystem(): AuditAssertionResult[] {
  const out: AuditAssertionResult[] = [];
  const dt = 1 / 60;

  // 1. Charge consumption, anti-spam guard, dash distance & sequential recharge (Oculus Prime: 2 charges, 3.0s CD)
  try {
    const { ctx } = createTestContext('oculus', 1, 'DASH-CORE');
    const startX = ctx.player.x;
    const maxCh = getEffectiveDashMaxCharges(ctx.player);
    const cd = getEffectiveDashCooldown(ctx.player);
    const d1 = triggerPlayerDash(ctx, 1, 0);
    const spamBlocked = !triggerPlayerDash(ctx, 1, 0);
    const moveRight = makeNeutralInput(ctx.player.x + 80, ctx.player.y, 0, 0, 0);
    for (let i = 0; i < 16; i++) {
      updatePlayerMovement(ctx.player, moveRight, ctx.room, dt);
      updateCombat(ctx, false, dt);
    }
    const movedPx = ctx.player.x - startX;
    const d2 = triggerPlayerDash(ctx, 1, 0);
    // Advance past grace timer while charges == 0 -> must block!
    for (let i = 0; i < 18; i++) {
      updatePlayerMovement(ctx.player, moveRight, ctx.room, dt);
      updateCombat(ctx, false, dt);
    }
    const emptyBlocked = !triggerPlayerDash(ctx, 1, 0) && ctx.player.dashCharges === 0;
    // Wait full 2 * cd seconds to confirm sequential recharge back to maxCh
    const rechargeSteps = Math.ceil((cd * 2 + 0.25) / dt);
    for (let i = 0; i < rechargeSteps; i++) {
      updatePlayerMovement(ctx.player, moveRight, ctx.room, dt);
    }
    const rechargedOk = ctx.player.dashCharges === maxCh && ctx.player.dashRechargeProgress === 0;
    const ok =
      maxCh === 2 &&
      d1 &&
      spamBlocked &&
      movedPx >= 48 &&
      movedPx <= 95 &&
      d2 &&
      emptyBlocked &&
      rechargedOk;
    out.push({
      id: 'dash_charges_and_recharge',
      category: 'core',
      label: 'Dash consumes charges, blocks spam, travels ~62px, and recharges sequentially',
      passed: ok,
      detail: `d1=${d1}, spamBlk=${spamBlocked}, dist=${movedPx.toFixed(1)}px, d2=${d2}, emptyBlk=${emptyBlocked}, recharged=${ctx.player.dashCharges}/${maxCh}`,
    });
  } catch (err) {
    out.push({
      id: 'dash_charges_and_recharge',
      category: 'core',
      label: 'Dash charge & recharge loop',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 2. Standard Dash preserves normal bullet hurtbox (NO free i-frames!)
  try {
    const { ctx } = createTestContext('oculus', 1, 'DASH-HURTBOX');
    ctx.player.invulnTimer = 0;
    const hpBefore = ctx.player.redHp + ctx.player.astralHp;
    // Spawn hostile bullet 28px straight ahead along dash line
    fireEnemyBolt(ctx, ctx.player.x + 28, ctx.player.y, Math.PI, 40, '#ff4057', '#ffffff', 5);
    const dashed = triggerPlayerDash(ctx, 1, 0);
    const idleIn = makeNeutralInput(ctx.player.x + 80, ctx.player.y, 0, 0, 0);
    for (let i = 0; i < 12; i++) {
      updatePlayerMovement(ctx.player, idleIn, ctx.room, dt);
      updateCombat(ctx, false, dt);
    }
    const hpAfter = ctx.player.redHp + ctx.player.astralHp;
    const hurtOk = dashed && ctx.player.dashInvulnTimer === 0 && hpAfter < hpBefore;
    out.push({
      id: 'dash_standard_preserves_hurtbox',
      category: 'core',
      label: 'Standard Dash preserves normal hurtbox (dashing into an enemy bullet deals damage)',
      passed: hurtOk,
      detail: `dashed=${dashed}, dashInvuln=${ctx.player.dashInvulnTimer}, dmgTaken=${hpBefore - hpAfter}`,
    });
  } catch (err) {
    out.push({
      id: 'dash_standard_preserves_hurtbox',
      category: 'core',
      label: 'Standard Dash hurtbox check',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 3. Pale Specter Passive Spectral Phase Blink-Dash: teleports over rock & bullet invulnerably + Phase Slices enemy!
  try {
    const { ctx } = createTestContext('specter', 1, 'DASH-SPECTER');
    // Place solid rock pillar directly in front (col 5, row 3) and place player to its left (col 4, row 3)
    const rockCol = 5;
    const rockRow = 3;
    ctx.room.tiles[rockRow][rockCol] = 'rock';
    ctx.player.x = ROOM_OFFSET_X + 4 * TILE_SIZE + TILE_SIZE / 2;
    ctx.player.y = ROOM_OFFSET_Y + rockRow * TILE_SIZE + TILE_SIZE / 2;
    ctx.player.invulnTimer = 0;
    const hpBefore = ctx.player.astralHp + ctx.player.redHp;

    // Put a hostile bullet on the rock and an enemy right along the blink path
    const enemyOnPath = createDummyEnemy(701, ctx.player.x + 48, ctx.player.y, 500, false);
    ctx.room.enemies.push(enemyOnPath);
    fireEnemyBolt(ctx, ctx.player.x + 42, ctx.player.y, Math.PI, 20, '#ff4057', '#ffffff', 5);
    fireEnemyBolt(ctx, ctx.player.x + 86, ctx.player.y, Math.PI, 10, '#ff4057', '#ffffff', 5);

    const startX = ctx.player.x;
    const blinked = triggerPlayerDash(ctx, 1, 0);
    const idleIn = makeNeutralInput(ctx.player.x + 60, ctx.player.y, 0, 0, 0);
    for (let i = 0; i < 8; i++) {
      updatePlayerMovement(ctx.player, idleIn, ctx.room, dt);
      updateCombat(ctx, false, dt);
    }
    const crossedRock = ctx.player.x > startX + 55;
    const invulnHeld = ctx.player.astralHp + ctx.player.redHp === hpBefore;
    const phaseSliced = enemyOnPath.hp < 500 && enemyOnPath.hexTimer > 0;
    out.push({
      id: 'dash_specter_blink_phase_slice',
      category: 'beholder',
      label: 'Pale Specter Blink-Dash teleports safely past rocks/bullets with invuln + Phase Slice (+Hex)',
      passed: blinked && crossedRock && invulnHeld && phaseSliced,
      detail: `dx=${(ctx.player.x - startX).toFixed(1)}px, noDmg=${invulnHeld}, sliceDmg=${(500 - enemyOnPath.hp).toFixed(1)}, hex=${enemyOnPath.hexTimer.toFixed(1)}s`,
    });
  } catch (err) {
    out.push({
      id: 'dash_specter_blink_phase_slice',
      category: 'beholder',
      label: 'Pale Specter Blink-Dash check',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 4. All 9 Beholders' Unique Dash Traits Verification
  try {
    const failures: string[] = [];

    // Cindermaw: Blaze Ram drops Napalm wake pools (departure + mid-glide)
    {
      const { ctx } = createTestContext('cindermaw', 1, 'DASH-CINDER');
      triggerPlayerDash(ctx, 1, 0);
      const idleIn = makeNeutralInput(ctx.player.x + 80, ctx.player.y, 0, 0, 0);
      for (let i = 0; i < 12; i++) {
        updatePlayerMovement(ctx.player, idleIn, ctx.room, dt);
        updateCombat(ctx, false, dt);
      }
      const napalms = ctx.pools.filter((pl) => pl.kind === 'napalm' && pl.fromPlayer).length;
      if (napalms < 2) failures.push(`cindermaw(napalms=${napalms})`);
    }

    // Blind Oracle: Swarm Step hatches 1 homing mini-Gazer
    {
      const { ctx } = createTestContext('oracle', 1, 'DASH-ORACLE');
      ctx.room.enemies.push(createDummyEnemy(702, ctx.player.x + 90, ctx.player.y, 400, false));
      triggerPlayerDash(ctx, 0, -1);
      const gazers = ctx.projectiles.filter((pr) => pr.fromPlayer && pr.isGazerSummon).length;
      if (gazers < 1) failures.push(`oracle(gazers=${gazers})`);
    }

    // Prism-Weaver: Refraction Slide fires 2 backward ricochet shards
    {
      const { ctx } = createTestContext('prism_weaver', 1, 'DASH-PRISM');
      triggerPlayerDash(ctx, 1, 0);
      const shards = ctx.projectiles.filter((pr) => pr.fromPlayer && pr.eyeId === 'mirror' && pr.bouncesLeft >= 3).length;
      if (shards !== 2) failures.push(`prism_weaver(shards=${shards})`);
    }

    // Chronarch: Chrono Snap leaves a Stasis Bubble at departure
    {
      const { ctx } = createTestContext('chronarch', 1, 'DASH-CHRONO');
      triggerPlayerDash(ctx, 1, 0);
      const stasis = ctx.pools.filter((pl) => pl.kind === 'stasis' && pl.fromPlayer).length;
      if (stasis < 1) failures.push(`chronarch(stasis=${stasis})`);
    }

    // Mimic-Maw: Vault Lunge magnetically pulls spilled Gold Teeth from 110px away
    {
      const { ctx } = createTestContext('mimic_maw', 1, 'DASH-MIMIC');
      const tooth = makePickup('tooth', ctx.player.x + 110, ctx.player.y, 0, 0, undefined, undefined, ctx.rng);
      ctx.room.pickups.push(tooth);
      const startToothX = tooth.x;
      triggerPlayerDash(ctx, 0, 1);
      const idleIn = makeNeutralInput(ctx.player.x + 80, ctx.player.y, 0, 0, 0);
      for (let i = 0; i < 10; i++) {
        updatePlayerMovement(ctx.player, idleIn, ctx.room, dt);
        updateCombat(ctx, false, dt);
      }
      if (tooth.x >= startToothX - 25) failures.push(`mimic_maw(toothDelta=${(startToothX - tooth.x).toFixed(1)})`);
    }

    // Mycelia: Spore Hop drops blinding spore cloud & halves next Rooted windup (~0.3s)
    {
      const { ctx } = createTestContext('mycelia', 1, 'DASH-MYCELIA');
      const foe = createDummyEnemy(703, ctx.player.x + 22, ctx.player.y, 400, false);
      ctx.room.enemies.push(foe);
      triggerPlayerDash(ctx, -1, 0);
      const idleIn = makeNeutralInput(ctx.player.x + 80, ctx.player.y, 0, 0, 0);
      // Finish 0.16s dash + stand still for just 0.32s (less than normal 0.60s!) -> must already be rootedStance!
      for (let i = 0; i < 30; i++) {
        updatePlayerMovement(ctx.player, idleIn, ctx.room, dt);
        updateCombat(ctx, false, dt);
      }
      const hasSpore = ctx.pools.some((pl) => pl.kind === 'spore' && pl.fromPlayer);
      if (!hasSpore || foe.blindTimer <= 0 || !ctx.player.rootedStance) {
        failures.push(`mycelia(spore=${hasSpore},blind=${foe.blindTimer.toFixed(1)},rooted=${ctx.player.rootedStance})`);
      }
    }

    // The Unblinking: Aperture Shift snaps ophanimSpinAngle forward +45° (Math.PI / 4)
    {
      const { ctx } = createTestContext('unblinking', 1, 'DASH-UNBLINKING');
      ctx.player.ophanimSpinAngle = 0;
      triggerPlayerDash(ctx, 1, 0);
      const delta = Math.abs((ctx.player.ophanimSpinAngle ?? 0) - Math.PI / 4);
      if (delta > 0.01) failures.push(`unblinking(spin=${(ctx.player.ophanimSpinAngle ?? 0).toFixed(3)})`);
    }

    out.push({
      id: 'dash_all_9_beholder_traits',
      category: 'beholder',
      label: 'All 9 Beholder lineages execute unique Dash traits with zero errors',
      passed: failures.length === 0,
      detail: failures.length === 0 ? '9/9 lineages verified (Oculus..Unblinking)' : `FAILED: ${failures.join(', ')}`,
    });
  } catch (err) {
    out.push({
      id: 'dash_all_9_beholder_traits',
      category: 'beholder',
      label: 'All 9 Beholder Dash traits',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  return out;
}

function auditMinionsAndSpecterRework(): AuditAssertionResult[] {
  const out: AuditAssertionResult[] = [];
  const dt = 1 / 60;

  // 1. Pale Specter's Gravecaller's Gaze summons 2 Skeleton Warriors + 1 Bone Archer (and Armored Revenant Knight with Crown/Overcharge)
  try {
    const { ctx } = createTestContext('specter', 1, 'MINION-LEGION');
    ctx.player.slots = Array(8).fill(null); // Remove player stalks so ALL damage comes purely from minions!
    const dummy = createDummyEnemy(760, ctx.player.x + 86, ctx.player.y, 2000, false);
    ctx.room.enemies.push(dummy);

    activateCentralEye(ctx);
    const wCount = ctx.minions.filter((m) => m.kind === 'skeleton_warrior').length;
    const aCount = ctx.minions.filter((m) => m.kind === 'bone_archer').length;

    // Simulate 2.4s without firing -> Skeletons + Bone Archer must engage and deal significant damage!
    stepSimulation(ctx, 2.4, false, [{ enemy: dummy, x: dummy.x, y: dummy.y }], dt, 0);
    const minionDmg = 2000 - dummy.hp;

    // Now test Overcharge / Third-Eye Crown bonus Armored Revenant Knight!
    ctx.minions.length = 0;
    ctx.player.centralActiveTimer = 0;
    ctx.player.centralCharge = ctx.player.centralMaxCharge;
    ctx.player.stats.thirdEyeCrown = true;
    activateCentralEye(ctx);
    const hasRevenant = ctx.minions.some((m) => m.kind === 'revenant_knight');

    const ok =
      ctx.player.centralLens === 'necrotic_legion' &&
      wCount === 2 &&
      aCount === 1 &&
      minionDmg >= 40 &&
      hasRevenant;
    out.push({
      id: 'specter_necrotic_legion_combat',
      category: 'beholder',
      label: "Pale Specter Gravecaller's Gaze raises 2 Warriors + 1 Archer (+ Revenant w/ Crown) that autonomously deal damage",
      passed: ok,
      detail: `warriors=${wCount}, archers=${aCount}, revenant=${hasRevenant}, autonomousDmg=${minionDmg.toFixed(1)}`,
    });
  } catch (err) {
    out.push({
      id: 'specter_necrotic_legion_combat',
      category: 'beholder',
      label: "Pale Specter Gravecaller's Gaze summon & combat",
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 2. Friendly Undead Minions physically intercept & block incoming hostile bullets before they reach Pale Specter!
  try {
    const { ctx } = createTestContext('specter', 1, 'MINION-BLOCK');
    ctx.player.invulnTimer = 0;
    const hpBefore = ctx.player.astralHp + ctx.player.redHp;
    const shieldSkel = spawnFriendlyMinion(ctx, 'skeleton_warrior', ctx.player.x + 28, ctx.player.y, 10);
    const skelHpBefore = shieldSkel.hp;
    // Fire hostile bullet straight toward Pale Specter right through the Skeleton Warrior!
    fireEnemyBolt(ctx, ctx.player.x + 48, ctx.player.y, Math.PI, 160, '#ff4057', '#ffffff', 4.5);

    stepSimulation(ctx, 0.35, false, [], dt, 0);
    const playerUnharmed = ctx.player.astralHp + ctx.player.redHp === hpBefore;
    const bulletConsumed = ctx.projectiles.every((pr) => pr.fromPlayer);
    const minionAbsorbed = shieldSkel.hp < skelHpBefore;

    out.push({
      id: 'minion_bullet_blocking',
      category: 'core',
      label: 'Friendly Undead Minions physically block hostile bullets, absorbing impact to protect the Beholder',
      passed: playerUnharmed && bulletConsumed && minionAbsorbed,
      detail: `playerSafe=${playerUnharmed}, bulletStopped=${bulletConsumed}, minionDmg=${(skelHpBefore - shieldSkel.hp).toFixed(0)}`,
    });
  } catch (err) {
    out.push({
      id: 'minion_bullet_blocking',
      category: 'core',
      label: 'Friendly Minion bullet blocking',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 3. Regular enemies naturally draw aggro onto nearby frontline Skeleton Warriors / Revenant Knights!
  try {
    const { ctx } = createTestContext('specter', 1, 'MINION-AGGRO');
    // Put Pale Specter far left and enemy right next to a frontline Revenant Knight on the right
    ctx.player.x = ROOM_OFFSET_X + 60;
    ctx.player.y = ROOM_OFFSET_Y + 110;
    const rev = spawnFriendlyMinion(ctx, 'revenant_knight', ROOM_OFFSET_X + 330, ROOM_OFFSET_Y + 110, 12);
    const foe = spawnEnemy('crawler', ROOM_OFFSET_X + 275, ROOM_OFFSET_Y + 110, 1, 'none', ctx.rng);
    foe.spawnTimer = 0;
    foe.hp = 600;
    foe.maxHp = 600;
    ctx.room.enemies.push(foe);
    const startFoeX = foe.x;

    // Without minions, crawler would run LEFT toward player (x=60). With Revenant at x=330, crawler must run RIGHT toward Revenant!
    for (let s = 0; s < 25; s++) {
      updateCombat(ctx, false, dt);
    }
    const pulledRight = foe.x > startFoeX + 8 || rev.hp < rev.maxHp;
    out.push({
      id: 'minion_enemy_aggro',
      category: 'core',
      label: 'Frontline Skeleton Warriors & Revenant Knights draw regular enemy aggro away from the Beholder',
      passed: pulledRight,
      detail: `foeStartX=${startFoeX.toFixed(1)}, foeEndX=${foe.x.toFixed(1)}, revHp=${rev.hp}/${rev.maxHp}`,
    });
  } catch (err) {
    out.push({
      id: 'minion_enemy_aggro',
      category: 'core',
      label: 'Friendly Minion enemy aggro',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  return out;
}

function auditEncounterDirectorAndWave1(): AuditAssertionResult[] {
  const out: AuditAssertionResult[] = [];

  // 1. Threat-Budget Encounter Director across ALL 8 Depths × 20 rooms (160 rooms!)
  try {
    let totalRooms = 0;
    let maxEnemiesSeen = 0;
    let maxRangedViolation = 0;
    let maxAnchorViolation = 0;
    let lowVarietyFloors = 0;
    const floorSummary: string[] = [];

    for (let fl = 1; fl <= 8; fl++) {
      const rng = new SeededRNG(`DIRECTOR-FL-${fl}`);
      const seenArch = new Set<EncounterArchetype>();
      let prev: EncounterArchetype | undefined;
      let sumCount = 0;
      const expectedRangedCap = fl <= 2 ? 2 : fl <= 5 ? 3 : 4;
      for (let i = 0; i < 20; i++) {
        const plan = buildEncounterPlan(fl, rng, prev);
        prev = plan.archetype;
        seenArch.add(plan.archetype);
        totalRooms++;
        sumCount += plan.spawns.length;
        maxEnemiesSeen = Math.max(maxEnemiesSeen, plan.spawns.length);
        const rangedCount = plan.spawns.filter((s) => ENEMY_ARCHETYPES[s.kind].role === 'ranged').length;
        const anchorCount = plan.spawns.filter((s) => {
          const r = ENEMY_ARCHETYPES[s.kind].role;
          return r === 'heavy' || r === 'weird';
        }).length;
        if (rangedCount > expectedRangedCap) maxRangedViolation++;
        if (anchorCount > 2) maxAnchorViolation++;
      }
      if (seenArch.size < 4) lowVarietyFloors++;
      floorSummary.push(`D${fl}:${(sumCount / 20).toFixed(1)}avg(${seenArch.size}arch)`);
    }

    const wave1PresenceOk =
      getFloorEnemyPool(1).includes('crypt_scarab') &&
      getFloorEnemyPool(1).includes('ossuary_hulk') &&
      getFloorEnemyPool(2).includes('leech_tadpole') &&
      getFloorEnemyPool(2).includes('bloated_toad') &&
      getFloorEnemyPool(3).includes('homunculus') &&
      getFloorEnemyPool(3).includes('tesla_coil_golem') &&
      getFloorEnemyPool(4).includes('ember_imp') &&
      getFloorEnemyPool(4).includes('forge_behemoth');

    const passed =
      totalRooms === 160 &&
      maxEnemiesSeen <= 9 &&
      maxRangedViolation === 0 &&
      maxAnchorViolation === 0 &&
      lowVarietyFloors === 0 &&
      wave1PresenceOk;

    out.push({
      id: 'v3_encounter_director',
      category: 'bestiary',
      label: 'Threat-Budget Encounter Director (160 rooms across Depths I-VIII)',
      passed,
      detail: `maxCount=${maxEnemiesSeen}<=9, rangedViol=${maxRangedViolation}, anchorViol=${maxAnchorViolation}, wave1InRosters=${wave1PresenceOk} | ${floorSummary.join(' ')}`,
    });
  } catch (err) {
    out.push({
      id: 'v3_encounter_director',
      category: 'bestiary',
      label: 'Threat-Budget Encounter Director',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 2. All 8 Wave 1 Bestiary Enemies: Sprite Atlas + Live AI 2.5s Smoke Simulation
  const wave1Kinds: { kind: EnemyKind; floor: number; minFrames: number }[] = [
    { kind: 'crypt_scarab', floor: 1, minFrames: 3 },
    { kind: 'ossuary_hulk', floor: 1, minFrames: 3 },
    { kind: 'leech_tadpole', floor: 2, minFrames: 2 },
    { kind: 'bloated_toad', floor: 2, minFrames: 3 },
    { kind: 'homunculus', floor: 3, minFrames: 3 },
    { kind: 'tesla_coil_golem', floor: 3, minFrames: 3 },
    { kind: 'ember_imp', floor: 4, minFrames: 3 },
    { kind: 'forge_behemoth', floor: 4, minFrames: 4 },
  ];

  try {
    const atlas = getEnemyAtlas();
    const missingSprites: string[] = [];
    const simFailures: string[] = [];

    for (const spec of wave1Kinds) {
      const frames = atlas.regular[spec.kind];
      if (!frames || frames.length < spec.minFrames || frames.some((f) => f.width <= 0 || f.height <= 0)) {
        missingSprites.push(`${spec.kind}(${frames ? `${frames.length}f` : 'undef'})`);
      }
      const { ctx } = createTestContext('oculus', spec.floor, `WAVE1-SMOKE-${spec.kind}`);
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      ctx.player.x = cx - 90;
      ctx.player.y = cy;
      ctx.player.invulnTimer = 10;
      const mob = spawnEnemy(spec.kind, cx + 40, cy, spec.floor, 'none', ctx.rng);
      mob.spawnTimer = 0;
      mob.attackCooldown = 0.05;
      ctx.room.enemies = [mob];
      if (spec.kind === 'tesla_coil_golem') {
        const buddy = spawnEnemy('crawler', cx + 115, cy + 20, spec.floor, 'none', ctx.rng);
        buddy.spawnTimer = 0;
        ctx.room.enemies.push(buddy);
      }
      stepSimulation(ctx, 2.5, false, [], 1 / 60, 0);
      if (!Number.isFinite(mob.x) || !Number.isFinite(mob.y) || !Number.isFinite(mob.hp)) {
        simFailures.push(spec.kind);
      }
    }

    out.push({
      id: 'v3_wave1_sprites_and_ai_smoke',
      category: 'bestiary',
      label: 'Bestiary Wave 1 (8 Depths I-IV Monsters): Pixel Art Atlas & 2.5s AI Smoke',
      passed: missingSprites.length === 0 && simFailures.length === 0,
      detail: `checked=8/8, atlasKeys=${Object.keys(atlas.regular).length}, missingSprites=${missingSprites.length}${missingSprites.length ? `[${missingSprites.join(',')}]` : ''}, aiNaN=${simFailures.length}`,
    });
  } catch (err) {
    out.push({
      id: 'v3_wave1_sprites_and_ai_smoke',
      category: 'bestiary',
      label: 'Bestiary Wave 1 Sprites & AI Smoke',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 3. Wave 1 Signature Mechanics Functional Assertions
  try {
    // (a) Crypt Scarab: first hit curls shell -> second hit deflected (0 dmg & consumes shell) -> third hit lands
    const { ctx: cScarab } = createTestContext('oculus', 1, 'WAVE1-SCARAB');
    cScarab.player.stats.luck = -10;
    const scarab = spawnEnemy('crypt_scarab', ROOM_OFFSET_X + 200, ROOM_OFFSET_Y + 120, 1, 'none', cScarab.rng);
    scarab.spawnTimer = 0;
    scarab.hp = 60;
    scarab.maxHp = 60;
    cScarab.room.enemies = [scarab];
    damageEnemy(cScarab, scarab, 8, '#fff', 0, 0, 'amber');
    const curledAfterHit1 = scarab.shellTimer > 0 && scarab.shellHits === 1;
    const hpAfterHit1 = scarab.hp;
    damageEnemy(cScarab, scarab, 12, '#fff', 0, 0, 'amber');
    const deflectedHit2 = scarab.hp === hpAfterHit1 && scarab.shellTimer === 0;
    damageEnemy(cScarab, scarab, 10, '#fff', 0, 0, 'amber');
    const landedHit3 = scarab.hp < hpAfterHit1;
    const scarabOk = curledAfterHit1 && deflectedHit2 && landedHit3;

    // (b) Bone Reliquary Hulk: spills 2 fragile Crawlers on death
    const { ctx: cHulk } = createTestContext('oculus', 1, 'WAVE1-HULK');
    const hulk = spawnEnemy('ossuary_hulk', ROOM_OFFSET_X + 220, ROOM_OFFSET_Y + 120, 1, 'none', cHulk.rng);
    hulk.spawnTimer = 0;
    cHulk.room.enemies = [hulk];
    damageEnemy(cHulk, hulk, 9999, '#fff', 0, 0, 'amber');
    const spawnedCrawlers = cHulk.room.enemies.filter((e) => e.kind === 'crawler' && e.hp > 0);
    const hulkOk = spawnedCrawlers.length === 2;

    // (c) Abyssal Gulper (Bloated Toad): Inhale pulls Beholder inward
    const { ctx: cToad } = createTestContext('oculus', 2, 'WAVE1-TOAD');
    cToad.player.x = ROOM_OFFSET_X + 120;
    cToad.player.y = ROOM_OFFSET_Y + 120;
    cToad.player.invulnTimer = 5;
    const toad = spawnEnemy('bloated_toad', ROOM_OFFSET_X + 230, ROOM_OFFSET_Y + 120, 2, 'none', cToad.rng);
    toad.spawnTimer = 0;
    toad.inhaleTimer = 1.4;
    cToad.room.enemies = [toad];
    const startDist = Math.hypot(toad.x - cToad.player.x, toad.y - cToad.player.y);
    stepSimulation(cToad, 0.45, false, [], 1 / 60, 0);
    const endDist = Math.hypot(toad.x - cToad.player.x, toad.y - cToad.player.y);
    const toadOk = endDist < startDist - 8;

    // (d) Vial Homunculus: death splash hurts adjacent enemy + melts armor + leaves neutral acid pool
    const { ctx: cHom } = createTestContext('oculus', 3, 'WAVE1-HOMUNC');
    const hom = spawnEnemy('homunculus', ROOM_OFFSET_X + 200, ROOM_OFFSET_Y + 120, 3, 'none', cHom.rng);
    const bystander = spawnEnemy('automaton', ROOM_OFFSET_X + 224, ROOM_OFFSET_Y + 120, 3, 'none', cHom.rng);
    hom.spawnTimer = 0;
    bystander.spawnTimer = 0;
    const bystanderHp0 = bystander.hp;
    cHom.room.enemies = [hom, bystander];
    damageEnemy(cHom, hom, 9999, '#fff', 0, 0, 'amber');
    const homOk =
      bystander.hp < bystanderHp0 &&
      bystander.armorMeltTimer > 0 &&
      cHom.pools.some((pl) => pl.kind === 'acid' && pl.neutral);

    // (e) Aether Pylon Construct (Tesla Coil Golem): links to adjacent ally & activates live tether
    const { ctx: cPylon } = createTestContext('oculus', 3, 'WAVE1-PYLON');
    cPylon.player.x = ROOM_OFFSET_X + 60;
    cPylon.player.y = ROOM_OFFSET_Y + 60;
    cPylon.player.invulnTimer = 5;
    const pylon = spawnEnemy('tesla_coil_golem', ROOM_OFFSET_X + 210, ROOM_OFFSET_Y + 120, 3, 'none', cPylon.rng);
    const ally = spawnEnemy('crawler', ROOM_OFFSET_X + 290, ROOM_OFFSET_Y + 120, 3, 'none', cPylon.rng);
    pylon.spawnTimer = 0;
    pylon.attackCooldown = 0;
    ally.spawnTimer = 0;
    cPylon.room.enemies = [pylon, ally];
    stepSimulation(cPylon, 0.2, false, [], 1 / 60, 0);
    const linkedTelegraph = pylon.coilTargetId === ally.id && (pylon.coilChargeTimer ?? 0) > 1.2;
    stepSimulation(cPylon, 0.95, false, [], 1 / 60, 0);
    const linkedLive = pylon.coilTargetId === ally.id && (pylon.coilChargeTimer ?? 0) > 0 && (pylon.coilChargeTimer ?? 0) <= 1.2;
    const pylonOk = linkedTelegraph && linkedLive;

    // (f) Molten Anvil Colossus (Forge Behemoth): exposed cooling vent takes +55% bonus damage
    const { ctx: cForge } = createTestContext('oculus', 4, 'WAVE1-FORGE');
    cForge.player.stats.luck = -10; // Disable random crit variance for deterministic weak-spot verification
    const fNorm = spawnEnemy('forge_behemoth', ROOM_OFFSET_X + 180, ROOM_OFFSET_Y + 120, 4, 'none', cForge.rng);
    const fVent = spawnEnemy('forge_behemoth', ROOM_OFFSET_X + 260, ROOM_OFFSET_Y + 120, 4, 'none', cForge.rng);
    fNorm.spawnTimer = 0;
    fVent.spawnTimer = 0;
    fNorm.coolingTimer = 0;
    fVent.coolingTimer = 2.0;
    const hp0 = fNorm.hp;
    cForge.room.enemies = [fNorm, fVent];
    damageEnemy(cForge, fNorm, 20, '#fff', 0, 0, 'amber');
    damageEnemy(cForge, fVent, 20, '#fff', 0, 0, 'amber');
    const normTaken = hp0 - fNorm.hp;
    const ventTaken = hp0 - fVent.hp;
    const forgeOk = ventTaken >= Math.round(normTaken * 1.5);

    out.push({
      id: 'v3_wave1_signature_mechanics',
      category: 'bestiary',
      label: 'Wave 1 Mechanics: Scarab Shell, Hulk Split, Toad Inhale, Homunculus Blast, Pylon Arc, Forge Vent',
      passed: scarabOk && hulkOk && toadOk && homOk && pylonOk && forgeOk,
      detail: `scarab=${scarabOk}, hulkSplit=${spawnedCrawlers.length}, toadPull=${Math.round(startDist - endDist)}px, homBlast=${homOk}, pylonArc=${pylonOk}, forgeVent=${normTaken}->${ventTaken}`,
    });
  } catch (err) {
    out.push({
      id: 'v3_wave1_signature_mechanics',
      category: 'bestiary',
      label: 'Wave 1 Signature Mechanics',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  return out;
}

function auditBestiaryWave2AndTuning(): AuditAssertionResult[] {
  const out: AuditAssertionResult[] = [];

  // 1. Wave 2 Roster Coverage (Depths V-VIII) + Pixel Art Atlas (51 total regular keys) + 2.5s AI Smoke
  const wave2Kinds: { kind: EnemyKind; floor: number; minFrames: number }[] = [
    { kind: 'frost_mote', floor: 5, minFrames: 3 },
    { kind: 'glacier_mammoth', floor: 5, minFrames: 3 },
    { kind: 'spore_mite', floor: 6, minFrames: 2 },
    { kind: 'mycelial_behemoth', floor: 6, minFrames: 3 },
    { kind: 'void_moth', floor: 7, minFrames: 3 },
    { kind: 'gravity_monolith', floor: 7, minFrames: 3 },
    { kind: 'blood_cherub', floor: 8, minFrames: 3 },
    { kind: 'abyssal_beholder_hulk', floor: 8, minFrames: 4 },
  ];

  try {
    const wave2InRosters =
      getFloorEnemyPool(5).includes('frost_mote') &&
      getFloorEnemyPool(5).includes('glacier_mammoth') &&
      getFloorEnemyPool(6).includes('spore_mite') &&
      getFloorEnemyPool(6).includes('mycelial_behemoth') &&
      getFloorEnemyPool(7).includes('void_moth') &&
      getFloorEnemyPool(7).includes('gravity_monolith') &&
      getFloorEnemyPool(8).includes('blood_cherub') &&
      getFloorEnemyPool(8).includes('abyssal_beholder_hulk');

    const atlas = getEnemyAtlas();
    const missingSprites: string[] = [];
    const simFailures: string[] = [];

    for (const spec of wave2Kinds) {
      const frames = atlas.regular[spec.kind];
      if (!frames || frames.length < spec.minFrames || frames.some((f) => f.width <= 0 || f.height <= 0)) {
        missingSprites.push(`${spec.kind}(${frames ? `${frames.length}f` : 'undef'})`);
      }
      const { ctx } = createTestContext('oculus', spec.floor, `WAVE2-SMOKE-${spec.kind}`);
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      ctx.player.x = cx - 95;
      ctx.player.y = cy;
      ctx.player.invulnTimer = 10;
      const mob = spawnEnemy(spec.kind, cx + 40, cy, spec.floor, 'none', ctx.rng);
      mob.spawnTimer = 0;
      mob.attackCooldown = 0.05;
      ctx.room.enemies = [mob];
      stepSimulation(ctx, 2.5, false, [], 1 / 60, 0);
      if (!Number.isFinite(mob.x) || !Number.isFinite(mob.y) || !Number.isFinite(mob.hp)) {
        simFailures.push(spec.kind);
      }
    }

    out.push({
      id: 'v3_wave2_sprites_and_ai_smoke',
      category: 'bestiary',
      label: 'Bestiary Wave 2 (8 Depths V-VIII Monsters): Rosters, Pixel Art & 2.5s AI Smoke',
      passed: wave2InRosters && missingSprites.length === 0 && simFailures.length === 0,
      detail: `rosters=${wave2InRosters}, atlasKeys=${Object.keys(atlas.regular).length}, missingSprites=${missingSprites.length}, aiNaN=${simFailures.length}`,
    });
  } catch (err) {
    out.push({
      id: 'v3_wave2_sprites_and_ai_smoke',
      category: 'bestiary',
      label: 'Bestiary Wave 2 Sprites & AI Smoke',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 2. Wave 2 Signature Mechanics Verification
  try {
    // (a) Frost Mote: bursts into 4 frost shards on death
    const { ctx: cMote } = createTestContext('oculus', 5, 'WAVE2-MOTE');
    const mote = spawnEnemy('frost_mote', ROOM_OFFSET_X + 200, ROOM_OFFSET_Y + 120, 5, 'none', cMote.rng);
    mote.spawnTimer = 0;
    cMote.room.enemies = [mote];
    damageEnemy(cMote, mote, 9999, '#fff', 0, 0, 'amber');
    const moteOk = cMote.projectiles.filter((pr) => !pr.fromPlayer).length >= 4;

    // (b) Glacier Mammoth: Glacial Slide Charge wall crash bursts 6 icy shards!
    const { ctx: cMam } = createTestContext('oculus', 5, 'WAVE2-MAMMOTH');
    cMam.player.invulnTimer = 5;
    const mam = spawnEnemy('glacier_mammoth', ROOM_OFFSET_X + 34, ROOM_OFFSET_Y + 120, 5, 'none', cMam.rng);
    mam.spawnTimer = 0;
    mam.telegraphTimer = 0;
    mam.stateTimer = 1.0;
    mam.telegraphAngle = Math.PI; // Slam straight into west wall!
    cMam.room.enemies = [mam];
    stepSimulation(cMam, 0.3, false, [], 1 / 60, 0);
    const mamOk = (mam.stateTimer as number) === 0 && cMam.projectiles.filter((pr) => !pr.fromPlayer).length >= 6;

    // (c) Spore Mite: pops toxic spore pool on death
    const { ctx: cMite } = createTestContext('oculus', 6, 'WAVE2-MITE');
    const mite = spawnEnemy('spore_mite', ROOM_OFFSET_X + 200, ROOM_OFFSET_Y + 120, 6, 'none', cMite.rng);
    mite.spawnTimer = 0;
    cMite.room.enemies = [mite];
    damageEnemy(cMite, mite, 9999, '#fff', 0, 0, 'amber');
    const miteOk = cMite.pools.some((pl) => pl.kind === 'spore' && !pl.fromPlayer);

    // (d) Mycelial Behemoth: births Spore Mites (capped <= 4)
    const { ctx: cBrood } = createTestContext('oculus', 6, 'WAVE2-BROOD');
    cBrood.player.invulnTimer = 5;
    const brood = spawnEnemy('mycelial_behemoth', ROOM_OFFSET_X + 220, ROOM_OFFSET_Y + 120, 6, 'none', cBrood.rng);
    brood.spawnTimer = 0;
    brood.attackCooldown = 0;
    brood.actionPhase = 0;
    cBrood.room.enemies = [brood];
    stepSimulation(cBrood, 0.15, false, [], 1 / 60, 0);
    const broodMites = cBrood.room.enemies.filter((e) => e.kind === 'spore_mite').length;
    const broodOk = broodMites >= 1 && broodMites <= 4;

    // (e) Void Moth: drops Star-Dust Mine that pops into 4 starlight sparks on expiry
    const { ctx: cMoth } = createTestContext('oculus', 7, 'WAVE2-MOTH');
    cMoth.player.invulnTimer = 5;
    const moth = spawnEnemy('void_moth', ROOM_OFFSET_X + 210, ROOM_OFFSET_Y + 120, 7, 'none', cMoth.rng);
    moth.spawnTimer = 0;
    moth.attackCooldown = 0;
    cMoth.room.enemies = [moth];
    stepSimulation(cMoth, 0.1, false, [], 1 / 60, 0);
    const droppedMine = cMoth.projectiles.some((pr) => pr.starMine && !pr.fromPlayer);
    moth.attackCooldown = 9;
    stepSimulation(cMoth, 1.55, false, [], 1 / 60, 0);
    const minePopped = cMoth.projectiles.filter((pr) => !pr.fromPlayer && !pr.starMine).length >= 4;
    const mothOk = droppedMine && minePopped;

    // (f) Gravity Monolith: pulls Beholder inward during inhaleTimer then unleashes Repulsion Ring (8 bolts)!
    const { ctx: cGrav } = createTestContext('oculus', 7, 'WAVE2-GRAV');
    cGrav.player.x = ROOM_OFFSET_X + 115;
    cGrav.player.y = ROOM_OFFSET_Y + 120;
    cGrav.player.invulnTimer = 5;
    const grav = spawnEnemy('gravity_monolith', ROOM_OFFSET_X + 225, ROOM_OFFSET_Y + 120, 7, 'none', cGrav.rng);
    grav.spawnTimer = 0;
    grav.inhaleTimer = 0.6;
    cGrav.room.enemies = [grav];
    const d0 = Math.hypot(grav.x - cGrav.player.x, grav.y - cGrav.player.y);
    stepSimulation(cGrav, 0.4, false, [], 1 / 60, 0);
    const dPulled = Math.hypot(grav.x - cGrav.player.x, grav.y - cGrav.player.y);
    stepSimulation(cGrav, 0.35, false, [], 1 / 60, 0);
    const gravOk = dPulled < d0 - 8 && cGrav.projectiles.filter((pr) => !pr.fromPlayer).length >= 8;

    // (g) Blood Cherub: fires twin parallel ruby lances
    const { ctx: cCherub } = createTestContext('oculus', 8, 'WAVE2-CHERUB');
    cCherub.player.invulnTimer = 5;
    const cherub = spawnEnemy('blood_cherub', ROOM_OFFSET_X + 220, ROOM_OFFSET_Y + 120, 8, 'none', cCherub.rng);
    cherub.spawnTimer = 0;
    cherub.telegraphTimer = 0.08;
    cherub.telegraphAngle = Math.PI;
    cCherub.room.enemies = [cherub];
    stepSimulation(cCherub, 0.15, false, [], 1 / 60, 0);
    const cherubOk = cCherub.projectiles.filter((pr) => !pr.fromPlayer).length >= 2;

    // (h) Abyssal Beholder Hulk: Antimagic Ward cuts non-piercing dmg by ~55% AND Eye-Beam emits hostile laser!
    const { ctx: cDread } = createTestContext('oculus', 8, 'WAVE2-DREAD');
    cDread.player.stats.luck = -10;
    cDread.player.invulnTimer = 5;
    const dNorm = spawnEnemy('abyssal_beholder_hulk', ROOM_OFFSET_X + 180, ROOM_OFFSET_Y + 120, 8, 'none', cDread.rng);
    const dWard = spawnEnemy('abyssal_beholder_hulk', ROOM_OFFSET_X + 260, ROOM_OFFSET_Y + 120, 8, 'none', cDread.rng);
    dNorm.spawnTimer = 0;
    dWard.spawnTimer = 0;
    dWard.wardTimer = 1.8;
    const dHp0 = dNorm.hp;
    cDread.room.enemies = [dNorm, dWard];
    damageEnemy(cDread, dNorm, 40, '#fff', 0, 0, 'amber');
    damageEnemy(cDread, dWard, 40, '#fff', 0, 0, 'amber');
    const wardMitigated = dHp0 - dWard.hp <= Math.round((dHp0 - dNorm.hp) * 0.55);
    dNorm.beamActiveTimer = 0.4;
    dNorm.beamAngle = Math.PI;
    stepSimulation(cDread, 0.05, false, [], 1 / 60, 0);
    const dreadBeamOk = cDread.beams.some((b) => Boolean(b.hostile));
    const dreadOk = wardMitigated && dreadBeamOk;

    out.push({
      id: 'v3_wave2_signature_mechanics',
      category: 'bestiary',
      label: 'Wave 2 Mechanics: Frost Burst, Glacier Crash, Spore Brood, Star Mines, Gravity Flip, Twin Lances, Dread Ward/Beam',
      passed: moteOk && mamOk && miteOk && broodOk && mothOk && gravOk && cherubOk && dreadOk,
      detail: `mote=${moteOk}, glacierCrash=${mamOk}, mitePool=${miteOk}, brood=${broodMites}, starMine=${mothOk}, grav=${gravOk}, cherub=${cherubOk}, dread=${dreadOk}`,
    });
  } catch (err) {
    out.push({
      id: 'v3_wave2_signature_mechanics',
      category: 'bestiary',
      label: 'Wave 2 Signature Mechanics',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 3. Full-Wheel Eye Socket Swap Selector Logic & Pedestal Tier Preservation
  try {
    const { ctx } = createTestContext('oculus', 1, 'V3-EYESWAP');
    const fullIds: EyeId[] = ['amber', 'cinder', 'rime', 'bile', 'tempest', 'void', 'mirror', 'ossuary'];
    ctx.player.slots = fullIds.map((id, idx) => createEquippedEye(id, idx === 1 ? 2 : 1));
    ctx.player.synergies = evaluateSynergies(ctx.player.slots, ctx.player.crossWheelSynergies);

    // (a) Full wheel + non-fusing Eye pedestal skips auto-pickup on touch!
    const swapPed = makePedestal(ctx.player.x, ctx.player.y, 'eye', 'prism_lance', undefined, undefined, ctx.rng);
    ctx.room.pedestals = [swapPed];
    updatePickupsAndPedestals(ctx, 0.05);
    const skippedAutoPickup = !swapPed.taken && needsEyeSocketSwap(ctx.player, 'prism_lance');

    // (b) Explicit [E] triggers onRequestEyeSwap callback (not silent overwrite!)
    let modalRequested = false;
    ctx.onRequestEyeSwap = () => {
      modalRequested = true;
    };
    const interacted = interactRoomFeature(ctx);

    // (c) Synergy preview & completeEyeSocketSwap replaces chosen Tier 2 slot (slot 1: cinder T2) and preserves cinder T2 on pedestal!
    const preview = previewEyeSwapSynergies(ctx.player, 1, 'prism_lance');
    const previewValid = Array.isArray(preview.gained) && Array.isArray(preview.lost);
    const swapped = completeEyeSocketSwap(ctx, swapPed, 1);
    const graftedNew = ctx.player.slots[1]?.id === 'prism_lance' && ctx.player.slots[1]?.tier === 1;
    const droppedOldPreserved = !swapPed.taken && swapPed.itemId === 'cinder' && swapPed.storedTier === 2;

    // (d) Swapping back preserves cinder's Tier 2 cleanly!
    const swappedBack = completeEyeSocketSwap(ctx, swapPed, 1);
    const tierPreservedBack = ctx.player.slots[1]?.id === 'cinder' && ctx.player.slots[1]?.tier === 2;

    // (e) Matching <T3 Eye on full wheel STILL auto-fuses on touch!
    const fusePed = makePedestal(ctx.player.x, ctx.player.y, 'eye', 'amber', undefined, undefined, ctx.rng);
    ctx.room.pedestals = [fusePed];
    updatePickupsAndPedestals(ctx, 0.05);
    const autoFusedDuplicate = fusePed.taken && ctx.player.slots[0]?.tier === 2;

    const ok =
      skippedAutoPickup &&
      interacted &&
      modalRequested &&
      previewValid &&
      swapped &&
      graftedNew &&
      droppedOldPreserved &&
      swappedBack &&
      tierPreservedBack &&
      autoFusedDuplicate;
    out.push({
      id: 'v3_eye_socket_swap_selector',
      category: 'core',
      label: 'Full-Wheel Eye Socket Swap Selector (Skip Touch, [E] Picker, Tier Preserve & Auto-Fuse)',
      passed: ok,
      detail: `skipTouch=${skippedAutoPickup}, eModal=${modalRequested}, swapped=${graftedNew}, preservedT2=${droppedOldPreserved && tierPreservedBack}, dupFuse=${autoFusedDuplicate}`,
    });
  } catch (err) {
    out.push({
      id: 'v3_eye_socket_swap_selector',
      category: 'core',
      label: 'Full-Wheel Eye Socket Swap Selector',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 4. Run Autosave Deterministic Serialize/Deserialize Round-Trip (RNG, Floor Map, Loot Sets, Player & Fair Room Resume)
  try {
    const { ctx } = createTestContext('prism_weaver', 3, 'V3-AUTOSAVE');
    ctx.player.teeth = 19;
    ctx.player.keys = 3;
    ctx.player.redHp = 2;
    ctx.player.astralHp = 4;
    ctx.player.heldScroll = 'scroll_haste';
    acquireRelic(ctx.player, 'quicksilver_gland');
    ctx.lootPool.seenEyes.add('prism_lance');
    ctx.lootPool.seenRelics.add('quicksilver_gland');
    ctx.room.cleared = false;
    const foe = spawnEnemy('ossuary_hulk', ROOM_OFFSET_X + 220, ROOM_OFFSET_Y + 120, 3, 'none', ctx.rng);
    foe.hp = Math.max(1, foe.maxHp - 40);
    foe.spawnTimer = 0;
    ctx.room.enemies = [foe];

    const serialized = serializeActiveRun({
      rng: ctx.rng,
      lootPool: ctx.lootPool,
      player: ctx.player,
      floor: ctx.floor,
      inPactRoom: false,
      pactRoom: null,
      pactReturnGx: ctx.floor.currentGx,
      pactReturnGy: ctx.floor.currentGy,
      kills: 42,
      elapsedTime: 184.5,
      hardMode: true,
    });
    const expectedNext = [ctx.rng.next(), ctx.rng.next(), ctx.rng.next()];
    const jsonRoundTrip = JSON.parse(JSON.stringify(serialized));
    const restored = deserializeActiveRun(jsonRoundTrip);

    const rngMatches =
      restored !== null &&
      expectedNext.every((val) => Math.abs(val - restored.rng.next()) < 1e-12);
    const restoredRoom = restored?.floor.rooms.get(roomKey(restored.floor.currentGx, restored.floor.currentGy));
    const playerOk =
      restored !== null &&
      restored.player.variantId === 'prism_weaver' &&
      restored.player.teeth === 19 &&
      restored.player.keys === 3 &&
      restored.player.heldScroll === 'scroll_haste' &&
      restored.player.relicIds.includes('quicksilver_gland') &&
      restored.player.phaseHitIds instanceof Set &&
      restored.player.chronoEchoDamage instanceof Map &&
      restored.hardMode === true &&
      restored.kills === 42;
    const setsAndFairRoomOk =
      restored !== null &&
      restored.lootPool.seenEyes.has('prism_lance') &&
      restored.lootPool.seenRelics.has('quicksilver_gland') &&
      Boolean(restoredRoom) &&
      restoredRoom!.enemies.length === 1 &&
      restoredRoom!.enemies[0].hp === restoredRoom!.enemies[0].maxHp &&
      restoredRoom!.enemies[0].spawnTimer > 0.5;

    out.push({
      id: 'v3_run_autosave_roundtrip',
      category: 'core',
      label: 'Run Autosave Round-Trip (SeededRNG, Floor Map, Loot Sets, Player & Fair Room Resume)',
      passed: rngMatches && playerOk && setsAndFairRoomOk,
      detail: `rngSync=${rngMatches}, playerOk=${playerOk}, mapAndFairRoom=${setsAndFairRoomOk}`,
    });
  } catch (err) {
    out.push({
      id: 'v3_run_autosave_roundtrip',
      category: 'core',
      label: 'Run Autosave Round-Trip',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 5. Per-Beholder Hard Mode (NG+) Unlock Gating, Ascended Crown Mark & Combat Scaling
  try {
    const snap = progression.snapshotState();
    try {
      progression.resetAll();
      progression.setSandboxUnlockAll(false);
      progression.setTrackingEnabled(true);

      const lockedBefore =
        !progression.isHardModeUnlocked('oculus') && !progression.isHardModeUnlocked('cindermaw');

      // Normal victory with Oculus unlocks Hard Mode ONLY for Oculus!
      progression.recordEvent({ type: 'victory', variantId: 'oculus', hardMode: false });
      const perBeholderGated =
        progression.isHardModeUnlocked('oculus') &&
        !progression.isHardModeUnlocked('cindermaw') &&
        !progression.getMarksForVariant('oculus').hardVictory;

      // Hard Mode victory with Oculus earns the Ascended Crown mark!
      progression.recordEvent({ type: 'victory', variantId: 'oculus', hardMode: true });
      const hardCrownEarned = Boolean(progression.getMarksForVariant('oculus').hardVictory);

      // Verify Enemy/Boss HP scaling & Encounter Director Threat Budget / Cap scaling
      const normMob = spawnEnemy('crawler', 200, 200, 3, 'none', new SeededRNG('HM-TEST'), false);
      const hardMob = spawnEnemy('crawler', 200, 200, 3, 'none', new SeededRNG('HM-TEST'), true);
      const normBoss = spawnEnemy('boss_ignis', 200, 200, 4, 'none', new SeededRNG('HM-BOSS'), false);
      const hardBoss = spawnEnemy('boss_ignis', 200, 200, 4, 'none', new SeededRNG('HM-BOSS'), true);
      const mobRatio = hardMob.maxHp / Math.max(1, normMob.maxHp);
      const bossRatio = hardBoss.maxHp / Math.max(1, normBoss.maxHp);

      let normBudgetSum = 0;
      let hardBudgetSum = 0;
      let capsExpanded = true;
      for (let s = 0; s < 12; s++) {
        const nPlan = buildEncounterPlan(5, new SeededRNG(`HM-PLAN-${s}`), undefined, false);
        const hPlan = buildEncounterPlan(5, new SeededRNG(`HM-PLAN-${s}`), undefined, true);
        normBudgetSum += nPlan.budget;
        hardBudgetSum += hPlan.budget;
        if (hPlan.maxTotalCap < nPlan.maxTotalCap + 2 || hPlan.maxRangedCap < nPlan.maxRangedCap + 1) {
          capsExpanded = false;
        }
      }
      const budgetRatio = hardBudgetSum / Math.max(1, normBudgetSum);

      const hardFloor = generateFloor(
        4,
        new SeededRNG('HM-FLOOR'),
        { seenEyes: new Set(), seenRelics: new Set(), seenLenses: new Set() },
        true,
      );
      const floorStamped = Boolean(hardFloor.hardMode);

      const ok =
        lockedBefore &&
        perBeholderGated &&
        hardCrownEarned &&
        mobRatio >= 1.27 &&
        mobRatio <= 1.33 &&
        bossRatio >= 1.33 &&
        bossRatio <= 1.37 &&
        budgetRatio >= 1.28 &&
        capsExpanded &&
        floorStamped;
      out.push({
        id: 'v3_hard_mode_unlock_and_scaling',
        category: 'core',
        label: 'Per-Beholder Hard Mode (NG+) Unlock Gating, Ascended Crown & Scaling (+30% Mob / +35% Boss / +32% Budget)',
        passed: ok,
        detail: `perCharGate=${lockedBefore && perBeholderGated}, hardCrown=${hardCrownEarned}, mob=${mobRatio.toFixed(2)}x, boss=${bossRatio.toFixed(2)}x, budget=${budgetRatio.toFixed(2)}x, caps=${capsExpanded}`,
      });
    } finally {
      progression.restoreState(snap);
      progression.setTrackingEnabled(false);
    }
  } catch (err) {
    out.push({
      id: 'v3_hard_mode_unlock_and_scaling',
      category: 'core',
      label: 'Per-Beholder Hard Mode (NG+)',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 6. All 9 Unique Beholder Game-Clear Ending Cinematics (Step, Offscreen 640x360 Render, Uniqueness & Completion)
  try {
    const offscreen = document.createElement('canvas');
    offscreen.width = 640;
    offscreen.height = 360;
    const octx = offscreen.getContext('2d')!;
    const silentSound = new SoundEngine();
    silentSound.toggleMute();
    const titles = new Set<string>();
    const failures: string[] = [];

    for (const v of BEHOLDER_VARIANTS) {
      const script = ENDING_SCRIPTS[v.id];
      if (!script || script.captions.length !== 3) {
        failures.push(`${v.id}:missingScript`);
        continue;
      }
      titles.add(script.title);
      let completedCount = 0;
      const cut = new EndingCutscene(v.id, v.id === 'specter', silentSound, () => {
        completedCount++;
      });
      // Step through Beat 1, Beat 2, Beat 3 and render key moments onto the offscreen canvas
      for (const targetT of [1.2, 4.6, 8.2, ENDING_DURATION + 0.1]) {
        while (!cut.isFinished() && cut.getTime() < targetT) {
          cut.update(0.1);
        }
        cut.render(octx);
      }
      if (!cut.isFinished() || completedCount !== 1) {
        failures.push(`${v.id}:didNotFinish(${completedCount})`);
      }
    }

    // Verify skip() triggers onComplete exactly once
    let skipCalls = 0;
    const skipCut = new EndingCutscene('oculus', false, silentSound, () => {
      skipCalls++;
    });
    skipCut.update(0.2);
    skipCut.skip();
    skipCut.skip();
    if (!skipCut.isFinished() || skipCalls !== 1) {
      failures.push(`skipOnce(${skipCalls})`);
    }

    const ok = failures.length === 0 && titles.size === BEHOLDER_VARIANTS.length;
    out.push({
      id: 'v3_nine_ending_cinematics',
      category: 'core',
      label: '9 Unique Beholder Game-Clear Ending Cinematics (Unique Scripts, 3-Beat Render, Completion & Skip)',
      passed: ok,
      detail: ok
        ? `9/9 unique endings rendered & completed cleanly (${titles.size} distinct titles, skipOnce=true)`
        : `FAILED: ${failures.join(', ')}`,
    });
  } catch (err) {
    out.push({
      id: 'v3_nine_ending_cinematics',
      category: 'core',
      label: '9 Unique Beholder Game-Clear Ending Cinematics',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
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
      ...auditDashSystem(),
      ...auditMinionsAndSpecterRework(),
      ...auditEncounterDirectorAndWave1(),
      ...auditBestiaryWave2AndTuning(),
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
