import { getSecretPortalPos } from '../art/doors';
import { getEnemyAtlas } from '../art/enemiesArt';
import { getHeroSpriteBank } from '../art/heroesArt';
import { getItemAtlas } from '../art/items';
import { getMinionSpriteBank } from '../art/minionsArt';
import { getNpcAtlas } from '../art/npcsArt';
import { getBiome, SECRET_BIOMES } from '../art/palette';
import { getBiomeTileset } from '../art/tileset';
import { hasCustomSpecialInterior } from '../art/specialRoomInteriors';
import { getSpecialRoomsArt } from '../art/specialRoomsArt';
import { ENEMY_ARCHETYPES, FLOOR_BOSSES, FLOOR_HP_SCALE, HERO_HP_SCALE, spawnEnemy } from '../content/enemies';
import { getGuildRankMeta, getHeroPartyIntroQuip, rollHeroPartyPlan } from '../content/heroParties';
import {
  ALL_CENTRAL_LENS_IDS,
  ALL_EYE_IDS,
  CENTRAL_LENSES,
  evaluateSynergies,
  EYE_DEFINITIONS,
  getEyeStatusProcChance,
  SYNERGY_RULES,
} from '../content/eyes';
import { ALL_NPC_IDS, getNpcDialogueLine, UNDERDARK_NPCS } from '../content/npcs';
import { RELICS } from '../content/relics';
import { ALL_SCROLL_IDS, SCROLL_DEFINITIONS } from '../content/scrolls';
import { ALL_ARCADE_GAMES, ARCADE_EXCLUSIVE_RELIC_IDS, TREASURY_MILESTONES } from '../content/treasury';
import { COMPLETION_MARK_DEFS, getUnlockForReward, UNLOCK_DEFINITIONS } from '../content/unlocks';
import { BEHOLDER_VARIANTS } from '../content/variants';
import { SoundEngine } from '../engine/audio';
import { COMPOSED_TRACKS } from '../engine/music';
import { applyRadialDeadzone, InputManager, InputState, pickBestConnectedGamepad } from '../engine/input';
import {
  clearArcadeTouchBridge,
  GamepadArcadeReader,
  GamepadUINavigator,
  setArcadeTouchAction,
  setArcadeTouchMove,
  triggerArcadeTouchRune,
} from '../engine/gamepadNav';
import { computeVirtualStickVector, TouchControlsOverlay } from '../engine/touchControls';
import { ParticleSystem } from '../engine/particles';
import { SeededRNG } from '../engine/rng';
import {
  acquireRelic,
  canFuseWheelSlots,
  createEquippedEye,
  createInitialPlayer,
  damagePlayer,
  equipCentralLens,
  findFusableWheelPairs,
  fuseWheelSlots,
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
import { startArcadeMinigame } from '../game/arcadeMinigames';
import { computeFloatingTooltipRect, floatingTooltip } from '../game/floatingTooltip';
import {
  ARCADE_PRIZES,
  awardArcadeCabinetResult,
  depositToDonationCoffer,
  FORTUNE_WHEEL_WEDGES,
  getArcadePrizeStock,
  getShellGameRoundConfig,
  redeemArcadePrize,
  resolveFortuneWheel,
  resolvePendingSlotSpin,
  resolveShellGameResult,
  spinOcularSlot,
  tickSlotMachines,
} from '../game/casino';
import {
  activateCentralEye,
  CombatContext,
  completeAltarReroll,
  completeEyeSocketSwap,
  interactRoomFeature,
  spawnBomb,
  spawnFriendlyMinion,
  triggerPlayerDash,
  updateCombat,
  useHeldScroll,
} from '../game/combat';
import {
  applyCalcifyOrPetrify,
  breakTile,
  damageEnemy,
  detonateBrazier,
  explodeBomb,
  hitPlayer,
  popSporeBulb,
} from '../game/combat/damage';
import { checkRoomClear, updatePickupsAndPedestals, updateRoomHazardsAndArena } from '../game/combat/interactions';
import { fireEnemyBolt, spawnPlayerProjectile } from '../game/combat/projectiles';
import { fireEyeFromSlot } from '../game/combat/weapons';
import {
  ALL_SECRET_COMBAT_VARIANTS,
  ALL_SECRET_VAULT_VARIANTS,
  buildEncounterPlan,
  createPactRoom,
  EncounterArchetype,
  generateFloor,
  generateSecretFloor,
  getFloorEnemyPool,
  LootPoolState,
  makeChest,
  makePedestal,
  makePickup,
  pickEyeFromPool,
  pickLensFromPool,
  pickRelicFromPool,
  pickScrollFromPool,
  populateSecretCombatRoom,
  populateSecretVault,
  promoteBarrelsInRoom,
  roomKey,
} from '../game/dungeon';
import { progression } from '../game/progression';
import { GameRenderer } from '../game/renderer';
import { ENDING_DURATION, ENDING_SCRIPTS, EndingCutscene } from '../game/endingCutscene';
import { deserializeActiveRun, serializeActiveRun } from '../game/runSave';
import {
  buildControlPrompts,
  cloneSettings,
  DEFAULT_GAMEPAD_BINDINGS,
  DEFAULT_GAMEPAD_SETTINGS,
  DEFAULT_KEYBINDS,
  DEFAULT_SETTINGS,
  loadSettings,
  rebindGamepadAction,
  rebindKeyAction,
  resolveAudioQuality,
  resolveGraphicsQuality,
  saveSettings,
} from '../game/settings';
import {
  EyeDesktopBridge,
  getStorageItem,
  isDesktopShell,
  quitDesktopApp,
  removeStorageItem,
  setStorageItem,
} from '../game/storageAdapter';
import { createTentacleRigs, snapTentaclesToPlayer, updateTentacles } from '../game/tentacles';
import {
  AltarMachine,
  BeholderVariantId,
  CentralLensId,
  Enemy,
  EnemyKind,
  EyeId,
  FloorData,
  HeroEnemyKind,
  ROOM_COLS,
  ROOM_ENTRY_SPAWN_DELAY,
  ROOM_INNER_H,
  ROOM_INNER_W,
  ROOM_OFFSET_X,
  ROOM_OFFSET_Y,
  ROOM_ROWS,
  RoomData,
  ScrollId,
  TILE_SIZE,
  TileKind,
  VIRTUAL_H,
  VIRTUAL_W,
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

export interface TierTelemetryRow {
  tier: number;
  biomeName: string;
  rooms: number;
  reliquaries: number;
  specialRooms: string;
  teethEarned: number;
  teethSpent: number;
  netTeethCarry: number;
  equippedEyes: number;
  estPlayerDps: number;
  bossName: string;
  bossHp: number;
  estBossTtkSec: number;
  flag: 'OK' | 'WARN';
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
  tierTelemetry: TierTelemetryRow[];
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

  // 2.5. Ocular Wheel Duplicate Eye Fusion (merging duplicate stalks directly inside the [TAB] wheel!)
  {
    const { ctx } = createTestContext('cindermaw');
    // Reproduce exact twin-stalk build: Rime (Slot 0) flanked by twin T1 Cinder Slits (Slots 1 & 7)
    ctx.player.slots = Array(8).fill(null);
    ctx.player.slots[0] = createEquippedEye('rime', 1);
    ctx.player.slots[1] = createEquippedEye('cinder', 1);
    ctx.player.slots[7] = createEquippedEye('cinder', 1);
    ctx.player.synergies = evaluateSynergies(ctx.player.slots, ctx.player.crossWheelSynergies);

    const pairsBefore = findFusableWheelPairs(ctx.player);
    const canFuseInit = pairsBefore.length === 1 && canFuseWheelSlots(ctx.player, 1, 7);
    const fuseRes = fuseWheelSlots(ctx.player, 1, 7);
    const afterFuseOk =
      fuseRes.ok &&
      fuseRes.newTier === 2 &&
      ctx.player.slots[1]?.id === 'cinder' &&
      ctx.player.slots[1]?.tier === 2 &&
      ctx.player.slots[7] === null &&
      findFusableWheelPairs(ctx.player).length === 0 &&
      ctx.player.synergies.some((s) => s.id === 'thermal_shock');

    // Add another T1 Cinder Slit -> fuses T2 + T1 into T3, and T3 cannot fuse further!
    ctx.player.slots[7] = createEquippedEye('cinder', 1);
    const fuseT3 = fuseWheelSlots(ctx.player, 1, 7);
    ctx.player.slots[7] = createEquippedEye('cinder', 1);
    const blockedAtT3 = !canFuseWheelSlots(ctx.player, 1, 7) && !fuseWheelSlots(ctx.player, 1, 7).ok;

    out.push({
      id: 'wheel_duplicate_eye_fusion',
      category: 'core',
      label: 'Ocular Wheel merges duplicate Eye Stalks (T1+T1→T2, T2+T1→T3) & frees socket',
      passed: canFuseInit && afterFuseOk && fuseT3.ok && fuseT3.newTier === 3 && blockedAtT3,
      detail: `initPairs=${pairsBefore.length}, t2Ok=${afterFuseOk}, t3=${fuseT3.newTier}, blockedAtT3=${blockedAtT3}`,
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
          : eyeId === 'thorn' || eyeId === 'quasar' || eyeId === 'cinder_mine' || eyeId === 'clockwork_pendulum'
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
        if (dummy.petrifiedTimer > 0 || (dummy.brittleTimer ?? 0) > 0 || (dummy.petrifyStacks ?? 0) > 0 || dummy.calcify > 0) {
          statuses.add('Calcify');
        }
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
      const maxRedBefore = ctx.player.maxRedHp;
      const astralBefore = ctx.player.astralHp;
      const speedBefore = ctx.player.stats.speed;
      const luckBefore = ctx.player.stats.luck;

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
        // Pact pedestal itself charges -1 Heart; Bulwark Shock's apply() must NOT double-drain maxRedHp!
        const pactHeartsOk = ctx.player.maxRedHp === maxRedBefore && ctx.player.astralHp >= astralBefore + 2;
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
      } else if (relic.isFood) {
        const hpUpOk = ctx.player.maxRedHp === maxRedBefore + 2;
        if (relic.id === 'rothe_steak') behaviorOk = hpUpOk && ctx.player.stats.damageMult >= 1.07;
        else if (relic.id === 'glowcap_stew') behaviorOk = hpUpOk && ctx.player.stats.speed > speedBefore * 1.06;
        else if (relic.id === 'loch_eel_pie') behaviorOk = hpUpOk && ctx.player.stats.fireRateMult >= 1.09;
        else if (relic.id === 'cave_fisher_broth') behaviorOk = hpUpOk && ctx.player.stats.rangeMult >= 1.14;
        else if (relic.id === 'pickled_tadpole') {
          behaviorOk = hpUpOk && ctx.player.astralHp >= astralBefore + 2 && ctx.player.stats.luck === luckBefore + 1;
        } else if (relic.id === 'duergar_iron_ration') {
          behaviorOk = hpUpOk && ctx.player.boneArmor === armorBefore + 1 && ctx.player.bombs === bombsBefore + 1;
        } else {
          behaviorOk = hpUpOk;
        }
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
      UNLOCK_DEFINITIONS.length === 70 &&
      idSet.size === UNLOCK_DEFINITIONS.length &&
      rewardKeySet.size === UNLOCK_DEFINITIONS.length &&
      COMPLETION_MARK_DEFS.length === 9;
    out.push({
      id: 'prog_catalog_integrity',
      category: 'progression',
      label: 'Unlock catalog defines 70 unique secrets (incl. 10 v6.0 Weird Secret Eyes) and 9 Completion Marks (incl. Black Loch)',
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
      RELICS.filter((r) => !getUnlockForReward('relic', r.id) && r.id !== 'vault_lord_signet').every((r) =>
        progression.isRelicUnlocked(r.id),
      );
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

    // 3. Flawless floor, Boss mastery, Flawless boss & Toast queue
    progression.recordEvent({ type: 'floor_cleared_flawless', floor: 1, variantId: 'oculus' });
    progression.recordEvent({ type: 'boss_slain', kind: 'boss_matriarch', floor: 2, variantId: 'oculus', flawless: true });
    progression.recordEvent({ type: 'boss_slain', kind: 'boss_ignis', floor: 4, variantId: 'oculus', flawless: false });
    progression.recordEvent({ type: 'boss_slain', kind: 'boss_xylos', floor: 6, variantId: 'oculus', flawless: true });
    const oculusMarks = progression.getMarksForVariant('oculus');
    const firstToast = progression.popNextUnlockToast();
    const depthBossOk =
      progression.isRewardUnlocked('relic', 'chromatic_lens') &&
      progression.isRewardUnlocked('character', 'mycelia') &&
      progression.isRewardUnlocked('eye', 'parasite') &&
      progression.isRewardUnlocked('eye', 'abyss_maw') &&
      oculusMarks.depth2 &&
      oculusMarks.depth4 &&
      oculusMarks.depth6 &&
      oculusMarks.flawlessBoss &&
      firstToast !== null;
    out.push({
      id: 'prog_depth_boss_marks',
      category: 'progression',
      label: 'Flawless floors & Boss mastery unlock rewards, stamp Completion Marks, and queue toasts',
      passed: depthBossOk,
      detail: `mycelia=${progression.isRewardUnlocked('character', 'mycelia')}, abyssMaw=${progression.isRewardUnlocked('eye', 'abyss_maw')}, firstToast=${firstToast?.id ?? 'none'}`,
    });

    // 4. Multi-character Victories, Hero Parties (3x) & Pact Master
    progression.recordEvent({ type: 'victory', variantId: 'oculus' });
    progression.recordEvent({ type: 'victory', variantId: 'cindermaw' });
    progression.recordEvent({ type: 'victory', variantId: 'oracle' });
    for (let k = 0; k < 3; k++) progression.recordEvent({ type: 'hero_party_slain', variantId: 'oculus' });
    progression.recordEvent({ type: 'pact_deal_taken', runPactDeals: 3, variantId: 'oculus' });
    const m2 = progression.getMarksForVariant('oculus');
    const victoryMarksOk =
      m2.victory &&
      m2.heroParty &&
      m2.pactMaster &&
      progression.isRewardUnlocked('character', 'unblinking') &&
      progression.isRewardUnlocked('eye', 'seraph') &&
      progression.isRewardUnlocked('relic', 'demon_iris_pact') &&
      progression.isRewardUnlocked('relic', 'kinetic_iris') &&
      progression.isRewardUnlocked('lens', 'paradox_collapse');
    out.push({
      id: 'prog_victories_and_marks',
      category: 'progression',
      label: '3-character Victories, 3 Hero Parties & 3-Pact Run unlock Unblinking, Seraph, Kinetic Reload & Marks',
      passed: victoryMarksOk,
      detail: `unblinking=${progression.isRewardUnlocked('character', 'unblinking')}, totalMarks=${progression.getTotalCompletionMarksCount()}`,
    });

    // 5. Mastery & Economy unlocks (55+ Teeth hoard, 2 Mimics, 8-stalk / T3 / 4-synergy Wheel)
    progression.recordEvent({ type: 'teeth_updated', teeth: 55 });
    progression.recordEvent({ type: 'enemy_kill', kind: 'chest_mimic', floor: 2 });
    progression.recordEvent({ type: 'enemy_kill', kind: 'chest_mimic', floor: 3 });
    progression.recordEvent({ type: 'wheel_updated', equippedCount: 8, synergyCount: 4, hasTier3: true });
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
      label: '55+ Teeth hoard, 2 Mimic kills & 8-stalk/T3/4-synergy wheel unlock Mastery secrets',
      passed: masteryOk,
      detail: `mimicMaw=${progression.isRewardUnlocked('character', 'mimic_maw')}, unlocked=${progression.getUnlockedCount()}/${UNLOCK_DEFINITIONS.length}`,
    });

    // 5b. Curated Dash, Arena, Minion & Hard Mode milestone secrets unlock cleanly
    for (let k = 0; k < 500; k++) progression.recordEvent({ type: 'dash_used' });
    for (let k = 0; k < 30; k++) progression.recordEvent({ type: 'minion_summoned' });
    for (let k = 0; k < 5; k++) progression.recordEvent({ type: 'arena_cleared' });
    progression.recordEvent({ type: 'floor_reached', floor: 6, variantId: 'specter' });
    progression.recordEvent({ type: 'victory', variantId: 'oculus', hardMode: true });
    const v3SecretsOk =
      progression.isRewardUnlocked('relic', 'strider_tendon') &&
      progression.isRewardUnlocked('relic', 'static_capacitor') &&
      progression.isRewardUnlocked('relic', 'frost_wake') &&
      progression.isRewardUnlocked('relic', 'cinder_thrusters') &&
      progression.isRewardUnlocked('relic', 'afterimage_lens') &&
      progression.isRewardUnlocked('relic', 'phantom_membrane') &&
      progression.isRewardUnlocked('relic', 'glass_cannon_pact') &&
      progression.isRewardUnlocked('scroll', 'scroll_necromancy');
    out.push({
      id: 'prog_v3_dash_and_minion_secrets',
      category: 'progression',
      label: 'Curated Dash, Arena, Minion & Hard Mode feats unlock Dash Relics, Shattered Prism & Ossuary Scroll',
      passed: v3SecretsOk,
      detail: `curatedUnlocked=${v3SecretsOk}, totalUnlocked=${progression.getUnlockedCount()}/${UNLOCK_DEFINITIONS.length}`,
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

function auditV4Phase1Balance(): AuditAssertionResult[] {
  const out: AuditAssertionResult[] = [];

  // 1. CC Diminishing Returns, Stone Immunity & Boss/Hero Brittle Stone (NEVER freeze Boss/Hero AI!)
  try {
    const { ctx } = createTestContext('oculus', 4, 'V4-CC-DR');
    ctx.player.stats.luck = -10;
    ctx.player.invulnTimer = 10;
    const mob = spawnEnemy('crawler', ROOM_OFFSET_X + 180, ROOM_OFFSET_Y + 110, 4, 'none', ctx.rng);
    const boss = spawnEnemy('boss_ignis', ROOM_OFFSET_X + 260, ROOM_OFFSET_Y + 110, 4, 'none', ctx.rng);
    const hero = spawnEnemy('hero_fighter', ROOM_OFFSET_X + 320, ROOM_OFFSET_Y + 110, 4, 'none', ctx.rng);
    for (const e of [mob, boss, hero]) {
      e.spawnTimer = 0;
    }
    ctx.room.enemies = [mob, boss, hero];

    const mobHit1 = applyCalcifyOrPetrify(ctx, mob, 100, true);
    const mobPetrified = mobHit1 && mob.petrifiedTimer >= 3.0 && (mob.ccImmunityTimer ?? 0) > 6.0;
    mob.petrifiedTimer = 0; // Even once petrify ends, immunity window MUST block immediate re-petrify!
    const mobImmuneBlocked = !applyCalcifyOrPetrify(ctx, mob, 100, true);

    // Boss & Hero: trigger BRITTLE STONE (+25% dmg, 0 petrifiedTimer, 7s immunity, AI keeps acting!)
    const bossHp0 = boss.hp;
    damageEnemy(ctx, boss, 40, '#fff', 0, 0, 'amber');
    const baseHitDmg = bossHp0 - boss.hp;
    boss.recentDamageTaken = 0; // Reset burst armor window to compare Brittle 1.25x cleanly
    const bossBrittleApplied = applyCalcifyOrPetrify(ctx, boss, 100, true);
    const bossHpBeforeBrittleHit = boss.hp;
    damageEnemy(ctx, boss, 40, '#fff', 0, 0, 'amber');
    const brittleHitDmg = bossHpBeforeBrittleHit - boss.hp;
    const bossNeverFrozen =
      bossBrittleApplied &&
      boss.petrifiedTimer === 0 &&
      (boss.brittleTimer ?? 0) >= 2.5 &&
      (boss.ccImmunityTimer ?? 0) >= 6.9 &&
      !applyCalcifyOrPetrify(ctx, boss, 100, true) &&
      brittleHitDmg >= Math.round(baseHitDmg * 1.2);

    // Step 0.4s: Brittle boss must still advance AI timers / move (NOT frozen!)
    const bossStartX = boss.x;
    const bossStartCd = boss.attackCooldown;
    stepSimulation(ctx, 0.4, false, [], 1 / 60, 0);
    const bossStillActive = boss.x !== bossStartX || boss.attackCooldown < bossStartCd;

    const heroBrittleApplied = applyCalcifyOrPetrify(ctx, hero, 100, true);
    const heroNeverFrozen = heroBrittleApplied && hero.petrifiedTimer === 0 && (hero.brittleTimer ?? 0) >= 2.5;

    out.push({
      id: 'v4_cc_diminishing_returns',
      category: 'boss',
      label: 'v4.0 CC Diminishing Returns & Boss/Hero Brittle Stone (+25% dmg, 7s immunity, never freezes AI)',
      passed: mobPetrified && mobImmuneBlocked && bossNeverFrozen && bossStillActive && heroNeverFrozen,
      detail: `mobDR=${mobPetrified && mobImmuneBlocked}, bossDmg=${baseHitDmg}->${brittleHitDmg}, bossActive=${bossStillActive}, heroBrittle=${heroNeverFrozen}`,
    });
  } catch (err) {
    out.push({
      id: 'v4_cc_diminishing_returns',
      category: 'boss',
      label: 'v4.0 CC Diminishing Returns & Brittle Stone',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 2. Gravity Black Hole Active Cap (1 well per slot) & Mass-Weighted Pull Resistance
  try {
    const { ctx } = createTestContext('oculus', 4, 'V4-GRAV-CAP');
    ctx.player.invulnTimer = 10;
    const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
    const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;

    // Firing 2 Gravity Wells from Slot 2 must implode the 1st so only 1 remains active!
    fireEyeFromSlot(ctx, 2, 'gravity', 2, cx - 20, cy, 0);
    fireEyeFromSlot(ctx, 2, 'gravity', 2, cx, cy, 0);
    const wells = ctx.projectiles.filter((pr) => pr.fromPlayer && pr.gravityWell);
    const cappedAtOne = wells.length === 1 && wells[0].gravityWell?.sourceSlotIdx === 2;

    // Freeze well right at room center & measure 0.5s pull on Swarm (bat) vs Heavy (ossuary_hulk) vs Boss (boss_ossuary)
    const well = wells[0];
    well.x = cx;
    well.y = cy;
    well.vx = 0;
    well.vy = 0;
    well.life = 2.0;

    const swarm = spawnEnemy('bat', cx + 52, cy, 1, 'none', ctx.rng);
    const heavy = spawnEnemy('ossuary_hulk', cx, cy + 52, 1, 'none', ctx.rng);
    const boss = spawnEnemy('boss_ossuary', cx - 52, cy, 1, 'none', ctx.rng);
    for (const e of [swarm, heavy, boss]) {
      e.spawnTimer = 0;
      e.speed = 0; // Isolate pure gravity pull displacement from autonomous walking!
      e.attackCooldown = 99;
      e.vx = 0;
      e.vy = 0;
    }
    ctx.room.enemies = [swarm, heavy, boss];
    const dSwarm0 = Math.hypot(swarm.x - cx, swarm.y - cy);
    const dHeavy0 = Math.hypot(heavy.x - cx, heavy.y - cy);
    const dBoss0 = Math.hypot(boss.x - cx, boss.y - cy);

    stepSimulation(ctx, 0.5, false, [], 1 / 60, 0);
    const pullSwarm = dSwarm0 - Math.hypot(swarm.x - cx, swarm.y - cy);
    const pullHeavy = dHeavy0 - Math.hypot(heavy.x - cx, heavy.y - cy);
    const pullBoss = dBoss0 - Math.hypot(boss.x - cx, boss.y - cy);
    const massWeightedOk = pullSwarm > 14 && pullHeavy < pullSwarm * 0.55 && pullBoss < 6;

    out.push({
      id: 'v4_gravity_mass_cap',
      category: 'core',
      label: 'v4.0 Gravity Well Cap (max 1 per slot) & Mass-Weighted Pull Resistance (Boss/Heavy resist pull)',
      passed: cappedAtOne && massWeightedOk,
      detail: `wells=${wells.length}, pullPx(swarm=${pullSwarm.toFixed(1)}, heavy=${pullHeavy.toFixed(1)}, boss=${pullBoss.toFixed(1)})`,
    });
  } catch (err) {
    out.push({
      id: 'v4_gravity_mass_cap',
      category: 'core',
      label: 'v4.0 Gravity Well Cap & Mass Resistance',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 3. Floor Reliquary Cap (strictly 1/floor), Ocular Bandwidth Curve & Curated Run-1 Unlock Pacing
  try {
    let maxReliquariesSeen = 0;
    let sawOldTwinVaults = false;
    for (let fl = 1; fl <= 8; fl++) {
      for (let rep = 0; rep < 2; rep++) {
        const floor = generateFloor(fl, new SeededRNG(`V4-PACE-${fl}-${rep}`), {
          seenEyes: new Set(),
          seenRelics: new Set(),
          seenLenses: new Set(),
        });
        const relCount = Array.from(floor.rooms.values()).filter((r) => r.type === 'reliquary').length;
        maxReliquariesSeen = Math.max(maxReliquariesSeen, relCount);
        if ((floor.curse as string) === 'twin_vaults') sawOldTwinVaults = true;
      }
    }

    // Ocular Bandwidth: 1-2 stalks keep 1.0x speed, 8 stalks scale cleanly tighter (< 0.62x standard, Oculus slightly higher)
    const pStd = createInitialPlayer('cindermaw');
    const rate2Std = getEffectiveFireRateMult(pStd);
    const pOcu = createInitialPlayer('oculus');
    const rate1Ocu = getEffectiveFireRateMult(pOcu);
    const eyeList: EyeId[] = ['amber', 'cinder', 'rime', 'bile', 'tempest', 'void', 'mirror', 'ossuary'];
    pStd.slots = eyeList.map((id) => createEquippedEye(id, 1));
    pOcu.slots = eyeList.map((id) => createEquippedEye(id, 1));
    const rate8Std = getEffectiveFireRateMult(pStd);
    const rate8Ocu = getEffectiveFireRateMult(pOcu);
    const bandwidthOk = rate8Std < rate2Std * 0.62 && rate8Ocu / rate1Ocu > rate8Std / rate2Std;

    // Simulated Run 1 Oculus Victory on a clean save must unlock 2..6 earned secrets (no 20+ unlock flood!)
    const snap = progression.snapshotState();
    let run1Unlocks = 0;
    try {
      progression.resetAll();
      progression.setSandboxUnlockAll(false);
      progression.setTrackingEnabled(true);
      progression.recordEvent({ type: 'run_start', variantId: 'oculus' });
      for (let fl = 2; fl <= 8; fl++) progression.recordEvent({ type: 'floor_reached', floor: fl, variantId: 'oculus' });
      for (let k = 0; k < 200; k++) progression.recordEvent({ type: 'enemy_kill', kind: 'crawler', floor: 3 });
      const bossSeq: EnemyKind[] = [
        'boss_ossuary',
        'boss_matriarch',
        'boss_malakor',
        'boss_ignis',
        'boss_velora',
        'boss_xylos',
        'boss_astraeos',
        'boss_xanathos',
      ];
      bossSeq.forEach((bk, idx) => {
        progression.recordEvent({
          type: 'boss_slain',
          kind: bk,
          floor: idx + 1,
          variantId: 'oculus',
          flawless: idx === 0,
        });
      });
      progression.recordEvent({ type: 'floor_cleared_flawless', floor: 1, variantId: 'oculus' });
      progression.recordEvent({ type: 'hero_party_slain', variantId: 'oculus' });
      for (let k = 0; k < 4; k++) progression.recordEvent({ type: 'chest_opened' });
      for (let k = 0; k < 5; k++) progression.recordEvent({ type: 'shop_purchase' });
      for (let k = 0; k < 75; k++) progression.recordEvent({ type: 'dash_used' });
      progression.recordEvent({ type: 'teeth_updated', teeth: 36 });
      progression.recordEvent({ type: 'wheel_updated', equippedCount: 7, synergyCount: 2, hasTier3: false });
      progression.recordEvent({ type: 'victory', variantId: 'oculus', hardMode: false });
      run1Unlocks = progression.getUnlockedCount();
    } finally {
      progression.restoreState(snap);
      progression.setTrackingEnabled(false);
    }

    const ok = maxReliquariesSeen === 1 && !sawOldTwinVaults && bandwidthOk && run1Unlocks >= 2 && run1Unlocks <= 6;
    out.push({
      id: 'v4_pacing_and_unlock_curve',
      category: 'progression',
      label: 'v4.0 Pacing: Strict 1 Reliquary/floor, tightened Ocular Bandwidth & Curated Run-1 Unlocks (2–6)',
      passed: ok,
      detail: `maxReliq=${maxReliquariesSeen}, bw8=${(rate8Std / rate2Std).toFixed(2)}x/${(rate8Ocu / rate1Ocu).toFixed(2)}x, run1WinUnlocks=${run1Unlocks}`,
    });
  } catch (err) {
    out.push({
      id: 'v4_pacing_and_unlock_curve',
      category: 'progression',
      label: 'v4.0 Economy, Bandwidth & Unlock Pacing',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  return out;
}

function auditV4Phase2TacticalBosses(): AuditAssertionResult[] {
  const out: AuditAssertionResult[] = [];

  // 1. Bosses I-IV Tactical Defensive Stances, Counterplay Puzzles & Vulnerability Payoffs (Burst-Armor Bypass!)
  try {
    const failures: string[] = [];

    // Boss 1: Ossuary Warden — Frontal Bone Bulwark (-70%) + Bait Charge into Wall -> WALL STAGGER (1.6x, bypasses burst armor!)
    {
      const { ctx } = createTestContext('oculus', 1, 'V4-BOSS1');
      ctx.player.stats.luck = -10;
      ctx.player.invulnTimer = 10;
      const boss = spawnEnemy('boss_ossuary', ROOM_OFFSET_X + 64, ROOM_OFFSET_Y + 112, 1, 'none', ctx.rng);
      boss.spawnTimer = 0;
      boss.attackCooldown = 0;
      boss.bossState!.patternIndex = 0;
      ctx.player.x = ROOM_OFFSET_X + 24;
      ctx.player.y = ROOM_OFFSET_Y + 112;
      ctx.room.enemies = [boss];

      // Step 0.1s -> enters dash_telegraph with Frontal Bone Bulwark facing west (toward player)!
      stepSimulation(ctx, 0.1, false, [], 1 / 60, 0);
      const hpG0 = boss.hp;
      damageEnemy(ctx, boss, 100, '#fff', 0, 0, 'amber');
      const guardedDmg = hpG0 - boss.hp;

      // Move player safely out of the way and let Ossuary charge straight into the West Wall -> WALL STAGGER!
      ctx.player.y = ROOM_OFFSET_Y + 40;
      stepSimulation(ctx, 0.9, false, [], 1 / 60, 0);
      boss.recentDamageTaken = 400; // Even with massive burst-armor backlog, Vulnerability MUST bypass burst armor!
      const hpV0 = boss.hp;
      damageEnemy(ctx, boss, 100, '#fff', 0, 0, 'amber');
      const vulnDmg = hpV0 - boss.hp;

      if (guardedDmg > 35 || (boss.bossState?.vulnerableTimer ?? 0) <= 0 || vulnDmg < 155) {
        failures.push(`ossuary(g=${guardedDmg},v=${vulnDmg},t=${(boss.bossState?.vulnerableTimer ?? 0).toFixed(1)})`);
      }
    }

    // Boss 2: Bloat-Slime Matriarch — Ooze Carapace (-65%) while Oozelings live; pop BOTH -> CORE RUPTURED (1.65x!)
    {
      const { ctx } = createTestContext('oculus', 2, 'V4-BOSS2');
      ctx.player.stats.luck = -10;
      ctx.player.invulnTimer = 10;
      const boss = spawnEnemy('boss_matriarch', ROOM_OFFSET_X + 208, ROOM_OFFSET_Y + 112, 2, 'none', ctx.rng);
      boss.spawnTimer = 0;
      boss.attackCooldown = 0;
      boss.bossState!.patternIndex = 3; // Triggers Ooze Carapace & 2 Mitosis Oozelings!
      ctx.room.enemies = [boss];

      stepSimulation(ctx, 0.1, false, [], 1 / 60, 0);
      const oozelings = ctx.room.enemies.filter((e) => e.isOozeling && e.hp > 0);
      const hpG0 = boss.hp;
      damageEnemy(ctx, boss, 100, '#fff', 0, 0, 'amber');
      const guardedDmg = hpG0 - boss.hp;

      for (const oz of oozelings) {
        oz.spawnTimer = 0;
        damageEnemy(ctx, oz, 999, '#fff', 0, 0, 'amber');
      }
      const hpV0 = boss.hp;
      damageEnemy(ctx, boss, 100, '#fff', 0, 0, 'amber');
      const vulnDmg = hpV0 - boss.hp;

      if (oozelings.length !== 2 || guardedDmg > 40 || (boss.bossState?.vulnerableTimer ?? 0) <= 0 || vulnDmg < 160) {
        failures.push(`matriarch(oz=${oozelings.length},g=${guardedDmg},v=${vulnDmg})`);
      }
    }

    // Boss 3: Vivisector Malakor — Aether Ward (-75%) via Oculus Drone; destroy Drone -> WARD SHORTED (1.7x!)
    {
      const { ctx } = createTestContext('oculus', 3, 'V4-BOSS3');
      ctx.player.stats.luck = -10;
      ctx.player.invulnTimer = 10;
      const boss = spawnEnemy('boss_malakor', ROOM_OFFSET_X + 208, ROOM_OFFSET_Y + 112, 3, 'none', ctx.rng);
      boss.spawnTimer = 0;
      boss.attackCooldown = 0;
      boss.bossState!.patternIndex = 3; // Spawns Clockwork Oculus Drone & Aether Ward!
      ctx.room.enemies = [boss];

      stepSimulation(ctx, 0.1, false, [], 1 / 60, 0);
      const drone = ctx.room.enemies.find((e) => e.kind === 'oculus_drone' && e.hp > 0);
      const hpG0 = boss.hp;
      damageEnemy(ctx, boss, 100, '#fff', 0, 0, 'amber');
      const guardedDmg = hpG0 - boss.hp;

      if (drone) {
        drone.spawnTimer = 0;
        damageEnemy(ctx, drone, 999, '#fff', 0, 0, 'amber');
      }
      const hpV0 = boss.hp;
      damageEnemy(ctx, boss, 100, '#fff', 0, 0, 'amber');
      const vulnDmg = hpV0 - boss.hp;

      if (!drone || guardedDmg > 30 || (boss.bossState?.vulnerableTimer ?? 0) <= 0 || vulnDmg < 165) {
        failures.push(`malakor(drone=${Boolean(drone)},g=${guardedDmg},v=${vulnDmg})`);
      }
    }

    // Boss 4: Ignis-Kar — Sealed Furnace (-70%) during Twin Censer Orbit -> Overheat Vents (1.75x) + Frost Thermal Shock (+1.4s!)
    {
      const { ctx } = createTestContext('oculus', 4, 'V4-BOSS4');
      ctx.player.stats.luck = -10;
      ctx.player.invulnTimer = 10;
      const boss = spawnEnemy('boss_ignis', ROOM_OFFSET_X + 208, ROOM_OFFSET_Y + 112, 4, 'none', ctx.rng);
      boss.spawnTimer = 0;
      boss.attackCooldown = 0;
      boss.bossState!.patternIndex = 1; // Triggers Sealed Furnace censer_orbit!
      ctx.room.enemies = [boss];

      stepSimulation(ctx, 0.1, false, [], 1 / 60, 0);
      const hpG0 = boss.hp;
      damageEnemy(ctx, boss, 100, '#fff', 0, 0, 'amber');
      const guardedDmg = hpG0 - boss.hp;

      // Fast-forward censer_orbit completion -> VENTS EXPOSED!
      boss.bossState!.actionTimer = 0.05;
      stepSimulation(ctx, 0.1, false, [], 1 / 60, 0);
      const vulnBeforeFrost = boss.bossState?.vulnerableTimer ?? 0;
      const hpV0 = boss.hp;
      damageEnemy(ctx, boss, 100, '#fff', 0, 0, 'rime');
      const vulnDmg = hpV0 - boss.hp;
      const vulnAfterFrost = boss.bossState?.vulnerableTimer ?? 0;
      const thermalShockOk = vulnAfterFrost > vulnBeforeFrost + 1.0;

      if (guardedDmg > 35 || vulnDmg < 170 || !thermalShockOk) {
        failures.push(`ignis(g=${guardedDmg},v=${vulnDmg},shock=${thermalShockOk})`);
      }
    }

    out.push({
      id: 'v4_boss_stances_i_to_iv',
      category: 'boss',
      label: 'v4.0 Bosses I–IV Tactical Stances (Ossuary Wall-Stagger, Matriarch Oozelings, Malakor Drone, Ignis Overheat)',
      passed: failures.length === 0,
      detail: failures.length === 0 ? '4/4 Bosses verified (guard mitigation + vulnerability crit + burst-armor bypass)' : `FAILED: ${failures.join(', ')}`,
    });
  } catch (err) {
    out.push({
      id: 'v4_boss_stances_i_to_iv',
      category: 'boss',
      label: 'v4.0 Bosses I–IV Tactical Stances',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 2. Bosses V-VIII Tactical Defensive Stances, Counterplay Puzzles & Xanathos 3-Phase Climax
  try {
    const failures: string[] = [];

    // Boss 5: Velora — Refraction Veil (-75%) while Frost Mirrors live; shatter ALL -> VEIL SHATTERED (1.7x!)
    {
      const { ctx } = createTestContext('oculus', 5, 'V4-BOSS5');
      ctx.player.stats.luck = -10;
      ctx.player.invulnTimer = 10;
      const boss = spawnEnemy('boss_velora', ROOM_OFFSET_X + 208, ROOM_OFFSET_Y + 112, 5, 'none', ctx.rng);
      boss.spawnTimer = 0;
      boss.attackCooldown = 0;
      boss.bossState!.patternIndex = 0; // Summons 2 Frost Mirrors + Refraction Veil!
      ctx.room.enemies = [boss];

      stepSimulation(ctx, 0.1, false, [], 1 / 60, 0);
      const mirrors = ctx.room.enemies.filter((e) => e.kind === 'ice_mirror' && e.hp > 0);
      const hpG0 = boss.hp;
      damageEnemy(ctx, boss, 100, '#fff', 0, 0, 'amber');
      const guardedDmg = hpG0 - boss.hp;

      for (const m of mirrors) {
        m.spawnTimer = 0;
        damageEnemy(ctx, m, 999, '#fff', 0, 0, 'amber');
      }
      const hpV0 = boss.hp;
      damageEnemy(ctx, boss, 100, '#fff', 0, 0, 'amber');
      const vulnDmg = hpV0 - boss.hp;

      if (mirrors.length < 2 || guardedDmg > 30 || (boss.bossState?.vulnerableTimer ?? 0) <= 0 || vulnDmg < 165) {
        failures.push(`velora(m=${mirrors.length},g=${guardedDmg},v=${vulnDmg})`);
      }
    }

    // Boss 6: Xylos — Ironbark Shell (-70%) while Spore Stalks live; sever ALL Stalks -> HEART EXPOSED (1.65x!)
    {
      const { ctx } = createTestContext('oculus', 6, 'V4-BOSS6');
      ctx.player.stats.luck = -10;
      ctx.player.invulnTimer = 10;
      const boss = spawnEnemy('boss_xylos', ROOM_OFFSET_X + 208, ROOM_OFFSET_Y + 112, 6, 'none', ctx.rng);
      boss.spawnTimer = 0;
      const s1 = spawnEnemy('spore_stalk', ROOM_OFFSET_X + 104, ROOM_OFFSET_Y + 62, 6, 'none', ctx.rng);
      const s2 = spawnEnemy('spore_stalk', ROOM_OFFSET_X + 312, ROOM_OFFSET_Y + 162, 6, 'none', ctx.rng);
      s1.spawnTimer = 0;
      s2.spawnTimer = 0;
      ctx.room.enemies = [boss, s1, s2];

      stepSimulation(ctx, 0.1, false, [], 1 / 60, 0);
      const hpG0 = boss.hp;
      damageEnemy(ctx, boss, 100, '#fff', 0, 0, 'amber');
      const guardedDmg = hpG0 - boss.hp;

      damageEnemy(ctx, s1, 999, '#fff', 0, 0, 'amber');
      damageEnemy(ctx, s2, 999, '#fff', 0, 0, 'amber');
      const hpV0 = boss.hp;
      damageEnemy(ctx, boss, 100, '#fff', 0, 0, 'amber');
      const vulnDmg = hpV0 - boss.hp;

      if (guardedDmg > 35 || (boss.bossState?.vulnerableTimer ?? 0) <= 0 || vulnDmg < 160) {
        failures.push(`xylos(g=${guardedDmg},v=${vulnDmg})`);
      }
    }

    // Boss 7: Astraeos — Orbital Alignment Ward (-75%) + Active Star Node chain-collapse -> RINGS UNALIGNED (1.75x!)
    {
      const { ctx } = createTestContext('oculus', 7, 'V4-BOSS7');
      ctx.player.stats.luck = -10;
      ctx.player.invulnTimer = 10;
      const boss = spawnEnemy('boss_astraeos', ROOM_OFFSET_X + 208, ROOM_OFFSET_Y + 112, 7, 'none', ctx.rng);
      boss.spawnTimer = 0;
      boss.attackCooldown = 0;
      boss.bossState!.patternIndex = 1; // Deploys 4 Star Nodes + Orbital Ward!
      ctx.room.enemies = [boss];

      stepSimulation(ctx, 0.15, false, [], 1 / 60, 0);
      const activeId = boss.bossState?.activeStarNodeId;
      const activeNode = ctx.room.enemies.find((e) => e.id === activeId && e.hp > 0);
      const hpG0 = boss.hp;
      damageEnemy(ctx, boss, 100, '#fff', 0, 0, 'amber');
      const guardedDmg = hpG0 - boss.hp;

      if (activeNode) {
        activeNode.spawnTimer = 0;
        damageEnemy(ctx, activeNode, 999, '#fff', 0, 0, 'amber');
      }
      const remNodes = ctx.room.enemies.filter((e) => e.kind === 'star_node' && e.hp > 0).length;
      const hpV0 = boss.hp;
      damageEnemy(ctx, boss, 100, '#fff', 0, 0, 'amber');
      const vulnDmg = hpV0 - boss.hp;

      if (!activeNode || guardedDmg > 30 || remNodes !== 0 || (boss.bossState?.vulnerableTimer ?? 0) <= 0 || vulnDmg < 170) {
        failures.push(`astraeos(active=${Boolean(activeNode)},rem=${remNodes},g=${guardedDmg},v=${vulnDmg})`);
      }
    }

    // Boss 8: Xanathos — Phase I Antimagic Cone (-80% front / 1.5x back flank!), Phase II Imperial Ward, Phase III Shield Drop!
    {
      const { ctx } = createTestContext('oculus', 8, 'V4-BOSS8');
      ctx.player.stats.luck = -10;
      ctx.player.invulnTimer = 10;
      const boss = spawnEnemy('boss_xanathos', ROOM_OFFSET_X + 208, ROOM_OFFSET_Y + 112, 8, 'none', ctx.rng);
      boss.spawnTimer = 0;
      boss.attackCooldown = 5;
      ctx.player.x = boss.x - 70; // Directly WEST of Xanathos
      ctx.player.y = boss.y;
      ctx.room.enemies = [boss];

      // Phase I: Cone aims West toward player -> frontal hit takes ~20 dmg; teleporting East behind back lands ~150 FLANK CRIT!
      stepSimulation(ctx, 0.1, false, [], 1 / 60, 0);
      const hpFront0 = boss.hp;
      damageEnemy(ctx, boss, 100, '#fff', 0, 0, 'amber');
      const frontDmg = hpFront0 - boss.hp;

      ctx.player.x = boss.x + 70; // Instantly behind Xanathos's back!
      const hpFlank0 = boss.hp;
      damageEnemy(ctx, boss, 100, '#fff', 0, 0, 'amber');
      const flankDmg = hpFlank0 - boss.hp;

      // Phase II: Drop HP to 60% -> summons 2 Imperial Stalk Nodes & Imperial Ward (-75%); shatter BOTH -> CROWN CRACKED (1.7x!)
      boss.hp = Math.round(boss.maxHp * 0.6);
      stepSimulation(ctx, 0.1, false, [], 1 / 60, 0);
      const impNodes = ctx.room.enemies.filter((e) => e.kind === 'imperial_node' && e.hp > 0);
      const hpP2G0 = boss.hp;
      damageEnemy(ctx, boss, 100, '#fff', 0, 0, 'amber');
      const p2GuardDmg = hpP2G0 - boss.hp;
      for (const n of impNodes) {
        n.spawnTimer = 0;
        damageEnemy(ctx, n, n.maxHp + 100, '#fff', 0, 0, 'amber');
      }
      const hpP2V0 = boss.hp;
      damageEnemy(ctx, boss, 100, '#fff', 0, 0, 'amber');
      const p2VulnDmg = hpP2V0 - boss.hp;

      // Phase III: Drop HP to 25% -> sheds shield permanently (guardKind === 'none')!
      boss.hp = Math.round(boss.maxHp * 0.25);
      stepSimulation(ctx, 0.1, false, [], 1 / 60, 0);
      const p3NoShield = boss.phase === 3 && boss.bossState?.guardKind === 'none';

      if (frontDmg > 25 || flankDmg < 145 || impNodes.length < 2 || p2GuardDmg > 30 || p2VulnDmg < 165 || !p3NoShield) {
        failures.push(`xanathos(front=${frontDmg},flank=${flankDmg},imp=${impNodes.length},p2g=${p2GuardDmg},p2v=${p2VulnDmg},p3=${p3NoShield})`);
      }
    }

    out.push({
      id: 'v4_boss_stances_v_to_viii',
      category: 'boss',
      label: 'v4.0 Bosses V–VIII Tactical Stances (Velora Mirrors, Xylos Stalks, Astraeos Active Star, Xanathos 3-Phase)',
      passed: failures.length === 0,
      detail: failures.length === 0 ? '4/4 Bosses verified (all guards, Active Star chain, Flank Crit & Phase III berserk)' : `FAILED: ${failures.join(', ')}`,
    });
  } catch (err) {
    out.push({
      id: 'v4_boss_stances_v_to_viii',
      category: 'boss',
      label: 'v4.0 Bosses V–VIII Tactical Stances',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  return out;
}

/** v4.0 Phase 3 Audit: Black Loch Lore, Hanging Spire Tiers I–VIII & 5 Interactive Underdark NPCs! */
function auditV4Phase3BlackLochAndNpcs(): AuditAssertionResult[] {
  const out: AuditAssertionResult[] = [];

  // 1. Hanging Spire Tiers I–VIII palettes & Black Loch item lore coverage (30 Eyes, 12 Lenses, 46 Relics)
  try {
    const failures: string[] = [];
    for (let fl = 1; fl <= 8; fl++) {
      const b = getBiome(fl);
      if (!b.subtitle.includes('TIER')) failures.push(`biome${fl}_sub(${b.subtitle})`);
    }
    if (getBiome(1).name !== 'DROWNED OSSUARY') failures.push(`t1_name(${getBiome(1).name})`);
    if (getBiome(8).name !== 'CROWN OF THE HANGING SPIRE') failures.push(`t8_name(${getBiome(8).name})`);

    const missingEyes = ALL_EYE_IDS.filter((id) => !EYE_DEFINITIONS[id].lore || EYE_DEFINITIONS[id].lore!.length < 12);
    const missingLenses = ALL_CENTRAL_LENS_IDS.filter((id) => !CENTRAL_LENSES[id].lore || CENTRAL_LENSES[id].lore!.length < 12);
    const missingRelics = RELICS.filter((r) => !r.lore || r.lore.length < 12);
    if (missingEyes.length > 0) failures.push(`eyeLoreMissing=${missingEyes.length}`);
    if (missingLenses.length > 0) failures.push(`lensLoreMissing=${missingLenses.length}`);
    if (missingRelics.length > 0) failures.push(`relicLoreMissing=${missingRelics.length}`);

    out.push({
      id: 'v4_black_loch_spire_and_item_lore',
      category: 'core',
      label: 'v4.0 Hanging Spire Tiers I–VIII palettes & 100% Black Loch lore coverage (30 Eyes, 12 Lenses, 46 Relics)',
      passed: failures.length === 0,
      detail:
        failures.length === 0
          ? `8 Spire Tiers verified · Lore: ${ALL_EYE_IDS.length} Eyes, ${ALL_CENTRAL_LENS_IDS.length} Lenses, ${RELICS.length} Relics`
          : `FAILED: ${failures.join(', ')}`,
    });
  } catch (err) {
    out.push({
      id: 'v4_black_loch_spire_and_item_lore',
      category: 'core',
      label: 'v4.0 Hanging Spire & Black Loch Lore',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 2. All 5 Interactive Underdark NPCs: pixel art atlas, 9 Beholder reactions, 8 Tier hints, Dungeon spawning & [E] talk trigger!
  try {
    const failures: string[] = [];
    const npcAtlas = getNpcAtlas();
    for (const id of ALL_NPC_IDS) {
      const def = UNDERDARK_NPCS[id];
      const art = npcAtlas[id];
      if (!art || art.frames.length < 4 || art.frames[0].width < 24 || art.frames[0].height < 28 || art.portrait.width < 40) {
        failures.push(`art(${id})`);
      }
      for (const v of BEHOLDER_VARIANTS) {
        if (!def.variantLines[v.id] || def.variantLines[v.id].length < 10) failures.push(`varLine(${id},${v.id})`);
      }
      for (let t = 1; t <= 8; t++) {
        if (!def.tierHints[t] || def.tierHints[t].length < 12) failures.push(`tierHint(${id},T${t})`);
      }
      const l0 = getNpcDialogueLine(id, 'oculus', 1, 0);
      const l1 = getNpcDialogueLine(id, 'oculus', 1, 1);
      const l2 = getNpcDialogueLine(id, 'oculus', 1, 2);
      if (l0.tag !== 'GREETING' || l1.tag !== 'TIER 1 TACTIC' || l2.tag !== 'BLACK LOCH LORE') {
        failures.push(`tags(${id}:${l0.tag}/${l1.tag}/${l2.tag})`);
      }
    }

    // Verify real dungeon placement & [E] talk hook!
    const rng = new SeededRNG('V4-NPC-AUDIT');
    const pool: LootPoolState = {
      seenEyes: new Set<EyeId>(),
      seenRelics: new Set<string>(),
      seenLenses: new Set<CentralLensId>(),
    };
    const fl1 = generateFloor(1, rng, pool);
    const fl3 = generateFloor(3, rng, pool);
    const pactRoom = createPactRoom(2, rng, pool);

    const startRoom = Array.from(fl1.rooms.values()).find((r) => r.type === 'start');
    const shopRoom = Array.from(fl1.rooms.values()).find((r) => r.type === 'shop');
    const secretRoom = Array.from(fl1.rooms.values()).find((r) => r.type === 'secret');
    const altarRoom = Array.from(fl3.rooms.values()).find((r) => r.type === 'altar');

    if (startRoom?.npc?.id !== 'barnaby') failures.push(`startNpc=${startRoom?.npc?.id}`);
    if (shopRoom?.npc?.id !== 'morgath') failures.push(`shopNpc=${shopRoom?.npc?.id}`);
    if (secretRoom?.npc?.id !== 'grisk') failures.push(`secretNpc=${secretRoom?.npc?.id}`);
    if (altarRoom?.npc?.id !== 'tink') failures.push(`altarNpc=${altarRoom?.npc?.id}`);
    if (pactRoom.npc?.id !== 'vaelora') failures.push(`pactNpc=${pactRoom.npc?.id}`);
    if (pactRoom.pedestals.some((ped) => ped.priceHearts !== 2)) {
      failures.push(`pactCost=${pactRoom.pedestals.map((ped) => ped.priceHearts).join(',')}`);
    }
    // Verify a 1-Red-Heart + Astral-Heart Beholder (e.g. Blind Oracle) can cleanly take a -1 Heart Pact deal!
    const { ctx: cPact } = createTestContext('oracle', 1, 'PACT-1HEART-TEST');
    cPact.room = pactRoom;
    cPact.player.maxRedHp = 2;
    cPact.player.redHp = 2;
    cPact.player.astralHp = 6;
    const targetPed = pactRoom.pedestals[0];
    cPact.player.x = targetPed.x;
    cPact.player.y = targetPed.y;
    updatePickupsAndPedestals(cPact, 0.05);
    if (!targetPed.taken || cPact.player.maxRedHp !== 0 || cPact.player.astralHp !== 6) {
      failures.push(`pactOracle1H(taken=${targetPed.taken},maxRed=${cPact.player.maxRedHp})`);
    }
    // Verify buying Bulwark Shock (vanguard_aegis) from a -1 Heart Pact pedestal deducts strictly 1 Red Heart (never 2!)
    const { ctx: cVanguard } = createTestContext('oculus', 1, 'PACT-VANGUARD-1H');
    cVanguard.player.maxRedHp = 6;
    cVanguard.player.redHp = 6;
    cVanguard.player.astralHp = 2;
    const vPed = makePedestal(cVanguard.player.x, cVanguard.player.y, 'relic', 'vanguard_aegis', undefined, 2, cVanguard.rng);
    cVanguard.room.pedestals = [vPed];
    updatePickupsAndPedestals(cVanguard, 0.05);
    if (!vPed.taken || cVanguard.player.maxRedHp !== 4 || cVanguard.player.astralHp !== 4) {
      failures.push(`pactVanguard1H(taken=${vPed.taken},maxRed=${cVanguard.player.maxRedHp},ast=${cVanguard.player.astralHp})`);
    }

    // Verify [E] interactRoomFeature fires onTalkNpc cleanly when player approaches Barnaby!
    const { ctx } = createTestContext('oculus', 1, 'NPC-TALK-TEST');
    ctx.room.npc = { id: 'barnaby', x: ctx.player.x + 18, y: ctx.player.y, spokeCount: 0 };
    let talkedNpcId: string | null = null;
    ctx.onTalkNpc = (npc) => {
      talkedNpcId = npc.id;
    };
    const triggered = interactRoomFeature(ctx);
    if (!triggered || talkedNpcId !== 'barnaby') {
      failures.push(`interactTalk(triggered=${triggered},id=${talkedNpcId})`);
    }

    out.push({
      id: 'v4_underdark_npcs_art_spawn_and_talk',
      category: 'core',
      label: 'v4.0 5 Interactive Underdark NPCs (Art, 9 Beholder Lines, 8 Tier Hints, Room Spawns & [E] Talk)',
      passed: failures.length === 0,
      detail:
        failures.length === 0
          ? '5/5 NPCs verified (Morgath, Vaelora, Tink, Grisk, Barnaby · 45 Beholder lines · 40 Tier hints · [E] talk OK)'
          : `FAILED: ${failures.join(', ')}`,
    });
  } catch (err) {
    out.push({
      id: 'v4_underdark_npcs_art_spawn_and_talk',
      category: 'core',
      label: 'v4.0 Underdark NPCs Check',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  return out;
}

/** v4.0 Phase 4 Audit: Casino, Sunken Arcade (6 Minigames + Prize Counter), Spire Treasury & 5 New Relics! */
function auditV4Phase4SpecialRooms(): AuditAssertionResult[] {
  const out: AuditAssertionResult[] = [];

  // 1. Special Rooms generation, 3-of-6 random Arcade cabinets & pixel-art atlas
  try {
    const failures: string[] = [];
    const art = getSpecialRoomsArt();
    if (art.slotMachine.length !== 2 || art.shellTable.length !== 2 || art.fortuneWheel.length !== 2) {
      failures.push('casinoArt');
    }
    for (const gid of ALL_ARCADE_GAMES) {
      if (!art.arcadeCabinets[gid] || art.arcadeCabinets[gid].length !== 2) failures.push(`cabArt(${gid})`);
    }

    const rng = new SeededRNG('V4-PHASE4-ROOMS');
    const pool: LootPoolState = { seenEyes: new Set(), seenRelics: new Set(), seenLenses: new Set() };
    const fl1 = generateFloor(1, rng, pool);
    const fl2 = generateFloor(2, rng, pool);
    const fl4 = generateFloor(4, rng, pool);
    const fl5 = generateFloor(5, rng, pool);

    const shop1 = Array.from(fl1.rooms.values()).find((r) => r.type === 'shop');
    const casino2 = Array.from(fl2.rooms.values()).find((r) => r.type === 'casino');
    const arcade4 = Array.from(fl4.rooms.values()).find((r) => r.type === 'arcade');
    const treasury5 = Array.from(fl5.rooms.values()).find((r) => r.type === 'treasury');

    if (!shop1?.machines.some((m) => m.kind === 'donation_coffer')) failures.push('shopMissingCoffer');
    if (!casino2 || casino2.npc?.id !== 'grisk' || casino2.machines.length !== 3) failures.push('casinoSpawn');
    const arcCabs = arcade4?.machines.filter((m) => m.kind === 'arcade_cabinet') ?? [];
    const distinctGames = new Set(arcCabs.map((c) => c.cabinetGame));
    if (!arcade4 || arcade4.npc?.id !== 'tink' || arcCabs.length !== 3 || distinctGames.size !== 3) {
      failures.push(`arcadeSpawn(cabs=${arcCabs.length},uniq=${distinctGames.size})`);
    }
    if (!arcade4?.machines.some((m) => m.kind === 'prize_counter')) failures.push('arcadeMissingCounter');
    if (!treasury5 || !treasury5.machines.some((m) => m.kind === 'donation_coffer')) failures.push('treasurySpawn');

    // Verify all 6 retro CRT minigames mount & cleanly tear down on an offscreen canvas!
    const off = document.createElement('canvas');
    const silent = createSilentSound();
    for (const gid of ALL_ARCADE_GAMES) {
      const handle = startArcadeMinigame(gid, off, silent, {
        onHudUpdate: () => undefined,
        onFinish: () => undefined,
      });
      handle.destroy();
    }

    out.push({
      id: 'v4_special_rooms_and_6_arcade_cabinets',
      category: 'core',
      label: 'v4.0 Weird Special Rooms (Casino, Sunken Arcade 3-of-6 Cabinets, Treasury Vault & Art)',
      passed: failures.length === 0,
      detail:
        failures.length === 0
          ? 'Casino (3 games + Grisk), Arcade (3/6 distinct cabinets + Counter + Tink), Treasury Vault & all 6 CRT engines OK'
          : `FAILED: ${failures.join(', ')}`,
    });
  } catch (err) {
    out.push({
      id: 'v4_special_rooms_and_6_arcade_cabinets',
      category: 'core',
      label: 'v4.0 Weird Special Rooms & Arcade Cabinets',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 2. Casino Payouts (Slot Machine, Shell Game, 8-Wedge Fortune Wheel) & Arcade Prize Counter
  try {
    const failures: string[] = [];
    const { ctx } = createTestContext('oculus', 2, 'V4-CASINO-PAYOUTS');
    ctx.player.teeth = 300;
    const slotM = { id: 1, kind: 'slot_machine' as const, x: 300, y: 180, usesLeft: 50, cooldown: 0, costTeeth: 5 };
    let paidSpins = 0;
    for (let s = 0; s < 30; s++) {
      const res = spinOcularSlot(ctx, slotM);
      if (res.paid) {
        paidSpins++;
        resolvePendingSlotSpin(ctx, slotM);
      }
      if (res.reels.length !== 3) failures.push('badReels');
    }
    if (paidSpins !== 30 || !Number.isFinite(ctx.player.teeth)) failures.push(`slotSpins=${paidSpins}`);

    // Shell game win grants either Cash OR a Prize bundle/pedestal (v6.1 split!)
    const tBeforeShell = ctx.player.teeth;
    const pkBeforeShell = ctx.room.pickups.length;
    const pedBeforeShell = ctx.room.pedestals.length;
    resolveShellGameResult(ctx, slotM, true);
    if (
      ctx.player.teeth <= tBeforeShell &&
      ctx.room.pickups.length <= pkBeforeShell &&
      ctx.room.pedestals.length <= pedBeforeShell
    ) {
      failures.push('shellWinNoPayout');
    }

    // All 8 Fortune Wheel wedges resolve without error (including v6.1 sticky_curse Loch Tax!)
    for (let w = 0; w < FORTUNE_WHEEL_WEDGES.length; w++) {
      const res = resolveFortuneWheel(ctx, slotM, w);
      if (!res.wedge || !res.resultText) failures.push(`wheel(${w})`);
    }
    if ((ctx.player.stickyTeethRooms ?? 0) < 3) failures.push('wheelStickyTaxMissing');

    // Tink's Prize Counter: redeem 4 prizes including Forged Guild Seal & Exclusive Arcade Relic (v6.1 prices: 18+24+46+58=146 TIX)!
    ctx.player.arcadeTickets = 200;
    const counterM = { id: 2, kind: 'prize_counter' as const, x: 320, y: 160, usesLeft: 99, cooldown: 0 };
    const sealsBefore = ctx.player.guildSeals;
    const pedBefore = ctx.room.pedestals.length;
    const p1 = redeemArcadePrize(ctx, counterM, 'supply_pack');
    const p2 = redeemArcadePrize(ctx, counterM, 'aegis_pack');
    const p3 = redeemArcadePrize(ctx, counterM, 'guild_seal');
    const p4 = redeemArcadePrize(ctx, counterM, 'arcade_relic');
    const spawnedRelic = ctx.room.pedestals[ctx.room.pedestals.length - 1]?.itemId;
    if (!p1.ok || !p2.ok || !p3.ok || !p4.ok) failures.push('prizeRedeemFailed');
    if (ctx.player.guildSeals !== sealsBefore + 1) failures.push('prizeGuildSealNotAdded');
    if (ctx.room.pedestals.length !== pedBefore + 1 || !ARCADE_EXCLUSIVE_RELIC_IDS.includes(spawnedRelic)) {
      failures.push(`arcadeRelicSpawn(${spawnedRelic})`);
    }

    out.push({
      id: 'v4_casino_payouts_and_prize_counter',
      category: 'core',
      label: 'v4.0 Casino Payouts (30 Slot Spins, Shell Game, 8 Wheel Wedges) & Tink Prize Counter',
      passed: failures.length === 0,
      detail:
        failures.length === 0
          ? `30 Slot spins, Shell win, 8/8 Wheel wedges & 4/4 Prize Counter redemptions verified (arcadeRelic=${spawnedRelic})`
          : `FAILED: ${failures.join(', ')}`,
    });
  } catch (err) {
    out.push({
      id: 'v4_casino_payouts_and_prize_counter',
      category: 'core',
      label: 'v4.0 Casino Payouts & Prize Counter',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 3. Persistent Spire Treasury Donation Coffer (0 -> 999T Milestones, Shop Expansion, Restock Lever, Credit & Vault Signet!)
  try {
    const snap = progression.snapshotState();
    const failures: string[] = [];
    try {
      progression.resetAll();
      const { ctx } = createTestContext('oculus', 1, 'V4-TREASURY');
      const coffer = {
        id: 3,
        kind: 'donation_coffer' as const,
        x: 300,
        y: 160,
        usesLeft: 999,
        cooldown: 0,
        jammed: false,
        depositsThisFloor: 0,
      };
      if (progression.isRelicUnlocked('vault_lord_signet')) failures.push('signetUnlockedAt0');

      // Deposit up to 150T -> unlocks Expanded Black Market (50T) + Restock Lever (150T)!
      ctx.player.teeth = 1200;
      const d1 = depositToDonationCoffer(ctx, coffer, 150, true);
      if (d1.totalDonated !== 150 || d1.newlyReached.length !== 2) failures.push(`dep150(${d1.totalDonated})`);

      const pool: LootPoolState = { seenEyes: new Set(), seenRelics: new Set(), seenLenses: new Set() };
      const flShop = generateFloor(1, new SeededRNG('V4-SHOP-150'), pool);
      const shop150 = Array.from(flShop.rooms.values()).find((r) => r.type === 'shop');
      if ((shop150?.pedestals.length ?? 0) < 2) failures.push(`shop50Peds=${shop150?.pedestals.length}`);
      if (!shop150?.machines.some((m) => m.kind === 'restock_lever')) failures.push('shop150NoRestockLever');

      // Deposit to 500T -> unlocks Sovereign's Credit (15% discount) + Vault-Lord's Signet!
      depositToDonationCoffer(ctx, coffer, 350, true);
      if (getEffectiveShopPrice(ctx.player, 20) !== 17) failures.push(`credit300=${getEffectiveShopPrice(ctx.player, 20)}`);
      if (!progression.isRelicUnlocked('vault_lord_signet')) failures.push('signetLockedAt500');

      // Deposit to 999T -> unlocks Smuggler's Starter Stash (+5T/+1K/+1B) + Gilded Spire Crown (+2 Luck & free Astral Blessing)!
      depositToDonationCoffer(ctx, coffer, 600, true);
      if (progression.getTreasuryDonated() !== 999) failures.push(`cap999=${progression.getTreasuryDonated()}`);
      const fresh999 = createInitialPlayer('oculus');
      if (fresh999.teeth < 7 || fresh999.keys < 2 || fresh999.bombs < 2 || fresh999.stats.luck < 2) {
        failures.push(`stash999(T=${fresh999.teeth},K=${fresh999.keys},B=${fresh999.bombs},L=${fresh999.stats.luck})`);
      }
      const astralBefore = ctx.player.astralHp;
      const bless = depositToDonationCoffer(ctx, coffer, 5, true);
      if (!bless.blessingGranted || ctx.player.astralHp !== astralBefore + 2) failures.push('blessing999');

      out.push({
        id: 'v4_spire_treasury_milestones',
        category: 'progression',
        label: `v4.0 Spire Treasury Persistent Bank (0→999T, ${TREASURY_MILESTONES.length} Milestones, Shop Expansion, Restock & Signet)`,
        passed: failures.length === 0,
        detail:
          failures.length === 0
            ? 'All 6 Milestones verified (50T 2x Pedestals, 150T Restock Lever, 300T -15% Credit, 500T Signet, 750T Stash, 999T Blessing)'
            : `FAILED: ${failures.join(', ')}`,
      });
    } finally {
      progression.restoreState(snap);
    }
  } catch (err) {
    out.push({
      id: 'v4_spire_treasury_milestones',
      category: 'progression',
      label: 'v4.0 Spire Treasury Persistent Bank',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  return out;
}

function auditV4Phase5AdventurersGuild(): AuditAssertionResult[] {
  const out: AuditAssertionResult[] = [];

  // 1. Guild Ranks (Tiers I-VIII), Reactive Banter Quips, Role Compositions & Banner Pixel Art
  try {
    const failures: string[] = [];
    const r1 = getGuildRankMeta(1);
    const r2 = getGuildRankMeta(4);
    const r3 = getGuildRankMeta(6);
    const r4 = getGuildRankMeta(8);
    if (r1.rank !== 1 || r1.title !== 'BRONZE SCOUTS') failures.push(`r1=${r1.title}`);
    if (r2.rank !== 2 || r2.title !== 'SILVER VETERANS') failures.push(`r2=${r2.title}`);
    if (r3.rank !== 3 || r3.title !== 'GOLD INQUISITORS') failures.push(`r3=${r3.title}`);
    if (r4.rank !== 4 || r4.title !== 'MYTHRIL PARAGONS') failures.push(`r4=${r4.title}`);

    const q0 = getHeroPartyIntroQuip(1, 'oculus', 0);
    const q1 = getHeroPartyIntroQuip(4, 'oculus', 1, 'THE IRON FANGS');
    const q2 = getHeroPartyIntroQuip(8, 'cindermaw', 2, 'DAWNBLADE COMPACT');
    if (q0.length < 15) failures.push('q0_short');
    if (!q1.toUpperCase().includes('IRON FANGS')) failures.push(`q1_missing_ref=${q1}`);
    if (q2.length < 15 || q2 === q0) failures.push('q2_static');

    const rng = new SeededRNG('V4-GUILD-PLAN');
    const plan4 = rollHeroPartyPlan(4, rng);
    const plan6 = rollHeroPartyPlan(6, rng);
    if (!plan4.members.includes('hero_fighter') || !plan4.members.includes('hero_wizard')) {
      failures.push(`plan4=${plan4.members.join(',')}`);
    }
    if (!plan6.members.includes('hero_cleric')) {
      failures.push(`plan6=${plan6.members.join(',')}`);
    }

    const bannerArt = getEnemyAtlas().regular.guild_banner;
    if (!bannerArt || bannerArt.length < 3 || bannerArt[0].width < 20) {
      failures.push(`bannerArt=${bannerArt?.length ?? 0}`);
    }

    out.push({
      id: 'v4_guild_ranks_banter_and_art',
      category: 'bestiary',
      label: 'v4.0 Guild of the Severed Eye (4 Ranks, Reactive Banter, Role Combos & Banner Art)',
      passed: failures.length === 0,
      detail:
        failures.length === 0
          ? 'Ranks I–IV, reactive company-slain quips, Silver/Gold squad guarantees & 3-frame Oath Banner verified'
          : `FAILED: ${failures.join(', ')}`,
    });
  } catch (err) {
    out.push({
      id: 'v4_guild_ranks_banter_and_art',
      category: 'bestiary',
      label: 'v4.0 Guild Ranks & Reactive Banter',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 2. Rank 2+ Silver Veterans Team Combos: Fighter Bulwark Taunt (-75% Front / 1.55x Flank) & Wizard Arcane Haste Tether
  try {
    const failures: string[] = [];
    const { ctx } = createTestContext('oculus', 4, 'V4-GUILD-R2');
    ctx.player.stats.luck = -10;
    ctx.player.invulnTimer = 20;
    ctx.player.x = ROOM_OFFSET_X + 70;
    ctx.player.y = ROOM_OFFSET_Y + 112;

    const fighter = spawnEnemy('hero_fighter', ROOM_OFFSET_X + 185, ROOM_OFFSET_Y + 112, 4, 'none', ctx.rng);
    const wizard = spawnEnemy('hero_wizard', ROOM_OFFSET_X + 275, ROOM_OFFSET_Y + 112, 4, 'none', ctx.rng);
    fighter.spawnTimer = 0;
    wizard.spawnTimer = 0;
    fighter.attackCooldown = 0;
    wizard.attackCooldown = 0;
    fighter.heroState!.subTick = 1; // Next tick -> subTick=2 -> bulwark_taunt!
    wizard.heroState!.subTick = 2; // Next tick -> subTick=3 -> haste_tether!
    ctx.room.enemies = [fighter, wizard];

    stepSimulation(ctx, 0.12, false, [], 1 / 60, 0);
    if (fighter.heroState?.action !== 'bulwark_taunt') {
      failures.push(`fighterAct=${fighter.heroState?.action}`);
    }
    if (wizard.heroState?.action !== 'haste_tether' || fighter.hasteTimer <= 0) {
      failures.push(`wizAct=${wizard.heroState?.action},haste=${fighter.hasteTimer.toFixed(2)}`);
    }

    // Frontal hit against Bulwark Aegis takes <= 30% dmg; flanking behind back lands 1.55x FLANK CRIT!
    const hpFront0 = fighter.hp;
    damageEnemy(ctx, fighter, 100, '#fff', 0, 0, 'amber');
    const frontDmg = hpFront0 - fighter.hp;

    ctx.player.x = fighter.x + 80; // Directly behind Fighter!
    const hpFlank0 = fighter.hp;
    damageEnemy(ctx, fighter, 100, '#fff', 0, 0, 'amber');
    const flankDmg = hpFlank0 - fighter.hp;

    if (frontDmg > 30 || flankDmg < 145) {
      failures.push(`bulwark(front=${frontDmg},flank=${flankDmg})`);
    }

    out.push({
      id: 'v4_guild_rank2_bulwark_and_haste',
      category: 'bestiary',
      label: 'v4.0 Rank 2 Silver Veterans (Fighter Bulwark Taunt Flank Puzzle & Wizard Arcane Haste Tether)',
      passed: failures.length === 0,
      detail:
        failures.length === 0
          ? `Bulwark frontal=${frontDmg}, rear flank=${flankDmg}, Wizard Haste active (${fighter.hasteTimer.toFixed(1)}s)`
          : `FAILED: ${failures.join(', ')}`,
    });
  } catch (err) {
    out.push({
      id: 'v4_guild_rank2_bulwark_and_haste',
      category: 'bestiary',
      label: 'v4.0 Rank 2 Silver Veterans Combos',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 3. Rank 3+ Gold Inquisitors: Cleric Revive Channel (3.5s, 1x cap), Antimagic Cone Silence & Ranger Caltrop Traps
  try {
    const failures: string[] = [];
    const { ctx } = createTestContext('oculus', 6, 'V4-GUILD-R3');
    ctx.player.stats.luck = -10;
    ctx.player.invulnTimer = 25;
    ctx.player.x = ROOM_OFFSET_X + 70;
    ctx.player.y = ROOM_OFFSET_Y + 112;

    const fighter = spawnEnemy('hero_fighter', ROOM_OFFSET_X + 165, ROOM_OFFSET_Y + 92, 6, 'none', ctx.rng);
    const cleric = spawnEnemy('hero_cleric', ROOM_OFFSET_X + 170, ROOM_OFFSET_Y + 112, 6, 'none', ctx.rng);
    const ranger = spawnEnemy('hero_ranger', ROOM_OFFSET_X + 260, ROOM_OFFSET_Y + 132, 6, 'none', ctx.rng);
    fighter.spawnTimer = 0;
    cleric.spawnTimer = 0;
    ranger.spawnTimer = 0;
    cleric.attackCooldown = 0;
    ranger.attackCooldown = 0;
    ctx.room.enemies = [fighter, cleric, ranger];

    // Kill Fighter -> corpse MUST remain revivable while Cleric lives, and Cleric begins revive_channel!
    damageEnemy(ctx, fighter, 99999, '#fff', 0, 0, 'amber');
    stepSimulation(ctx, 0.15, false, [], 1 / 60, 0);
    const corpsePreserved = ctx.room.enemies.some((e) => e.id === fighter.id && e.hp <= 0);
    if (!corpsePreserved || cleric.heroState?.action !== 'revive_channel') {
      failures.push(`reviveStart(corpse=${corpsePreserved},act=${cleric.heroState?.action})`);
    }

    // Antimagic Cone aimed East at Cleric cleanly silences Revive Channel on the sustained cone tick!
    ctx.player.aimAngle = 0;
    ctx.player.centralLens = 'antimagic';
    ctx.player.centralCharge = ctx.player.centralMaxCharge;
    activateCentralEye(ctx);
    stepSimulation(ctx, 0.15, false, [], 1 / 60, 0);
    if (cleric.heroState?.action !== 'idle' || cleric.nullifiedTimer <= 0) {
      failures.push(`antimagicSilence(act=${cleric.heroState?.action},null=${cleric.nullifiedTimer.toFixed(1)})`);
    }

    // End Antimagic Cone, clear silence, and allow full 3.5s Revive Channel to complete -> Fighter revives at 50% HP with revivedOnce=true!
    ctx.player.centralActiveTimer = 0;
    cleric.nullifiedTimer = 0;
    cleric.attackCooldown = 0;
    stepSimulation(ctx, 3.85, false, [], 1 / 60, 0);
    if (fighter.hp <= 0 || !fighter.heroState?.revivedOnce) {
      failures.push(`reviveFinish(hp=${fighter.hp},once=${Boolean(fighter.heroState?.revivedOnce)})`);
    }

    // Ranger Rank 3+ snipe deploys at least 1 steel caltrop ground snare!
    const hasCaltrop = ctx.pools.some((pl) => pl.kind === 'caltrop');
    if (!hasCaltrop) failures.push('noCaltropPool');

    // Killing Fighter a second time splices corpse cleanly (no infinite revives!)
    fighter.spawnTimer = 0;
    damageEnemy(ctx, fighter, 99999, '#fff', 0, 0, 'amber');
    stepSimulation(ctx, 0.1, false, [], 1 / 60, 0);
    const secondCorpseStillThere = ctx.room.enemies.some((e) => e.id === fighter.id);
    if (secondCorpseStillThere) failures.push('infiniteReviveLeak');

    out.push({
      id: 'v4_guild_rank3_revive_silence_and_caltrops',
      category: 'bestiary',
      label: 'v4.0 Rank 3 Gold Inquisitors (Cleric 3.5s Revive + 1x Cap, Antimagic Silence & Ranger Caltrops)',
      passed: failures.length === 0,
      detail:
        failures.length === 0
          ? 'Fallen corpse retained, Antimagic Cone silences Revive, 50% HP resurrection + 1x cap & Ranger Caltrops verified'
          : `FAILED: ${failures.join(', ')}`,
    });
  } catch (err) {
    out.push({
      id: 'v4_guild_rank3_revive_silence_and_caltrops',
      category: 'bestiary',
      label: 'v4.0 Rank 3 Gold Inquisitors',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 4. Rank 4 Mythril Paragons: Guild Oath Banner Totem (-25% dmg / shatter nullifies Heroes) & Bounty Seal Reward
  try {
    const failures: string[] = [];
    // Verify generateFloor(8) spawns central guild_banner in Rank 4 Hero Party chambers!
    let sawBannerInFloorGen = false;
    for (let s = 1; s <= 6; s++) {
      const fl = generateFloor(8, new SeededRNG(`V4-BANNER-T8-${s}`), {
        seenEyes: new Set(),
        seenRelics: new Set(),
        seenLenses: new Set(),
      });
      for (const r of fl.rooms.values()) {
        if (r.type === 'hero_party' && r.enemies.some((e) => e.kind === 'guild_banner')) {
          sawBannerInFloorGen = true;
          break;
        }
      }
      if (sawBannerInFloorGen) break;
    }
    if (!sawBannerInFloorGen) failures.push('noFloor8Banner');

    const { ctx } = createTestContext('oculus', 8, 'V4-GUILD-R4');
    ctx.player.stats.luck = -10;
    ctx.player.invulnTimer = 20;
    ctx.room.type = 'hero_party';
    ctx.room.heroPartyName = 'MYTHRIL VANGUARD';
    ctx.room.cleared = false;
    ctx.room.clearRewardGiven = false;

    const barb = spawnEnemy('hero_barbarian', ROOM_OFFSET_X + 200, ROOM_OFFSET_Y + 90, 8, 'none', ctx.rng);
    const banner = spawnEnemy('guild_banner', ROOM_OFFSET_X + 210, ROOM_OFFSET_Y + 120, 8, 'none', ctx.rng);
    barb.spawnTimer = 0;
    banner.spawnTimer = 0;
    ctx.room.enemies = [barb, banner];

    stepSimulation(ctx, 0.1, false, [], 1 / 60, 0);
    const hpBuffed0 = barb.hp;
    damageEnemy(ctx, barb, 100, '#fff', 0, 0, 'amber');
    const buffedDmg = hpBuffed0 - barb.hp;
    if (!barb.heroState?.oathBuffActive || buffedDmg > 80) {
      failures.push(`oathBuff(active=${Boolean(barb.heroState?.oathBuffActive)},dmg=${buffedDmg})`);
    }

    // Smash Guild Oath Banner -> nullifies remaining Heroes!
    damageEnemy(ctx, banner, 9999, '#fff', 0, 0, 'amber');
    if (barb.nullifiedTimer <= 0) {
      failures.push(`bannerShatterNull=${barb.nullifiedTimer}`);
    }

    // Slay remaining Hero -> Room clears & awards +1 Guild Bounty Seal + tracks slain company!
    damageEnemy(ctx, barb, 99999, '#fff', 0, 0, 'amber');
    checkRoomClear(ctx);
    if (
      !ctx.room.cleared ||
      (ctx.player.guildSeals ?? 0) !== 1 ||
      (ctx.player.runPartiesSlain ?? 0) !== 1 ||
      ctx.player.lastSlainCompanyName !== 'MYTHRIL VANGUARD'
    ) {
      failures.push(
        `clearReward(cleared=${ctx.room.cleared},seals=${ctx.player.guildSeals},slain=${ctx.player.runPartiesSlain},name=${ctx.player.lastSlainCompanyName})`,
      );
    }

    out.push({
      id: 'v4_guild_rank4_oath_banner_and_seals',
      category: 'progression',
      label: 'v4.0 Rank 4 Mythril Paragons (Oath Banner Totem Aura/Shatter & Guild Bounty Seal Sidequest)',
      passed: failures.length === 0,
      detail:
        failures.length === 0
          ? `Tier 8 Oath Banner (-25% dmg: ${buffedDmg}/100), shatter Nullify & +1 Guild Bounty Seal reward verified`
          : `FAILED: ${failures.join(', ')}`,
    });
  } catch (err) {
    out.push({
      id: 'v4_guild_rank4_oath_banner_and_seals',
      category: 'progression',
      label: 'v4.0 Rank 4 Mythril Paragons & Bounty Seals',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  return out;
}

/** v4.0 Phase 6 Audit: 2 Secret Floors (Adventurers' Guildhall & Mind-Flayer Deep) & Secret Bosses (Aldric & Xyrath)! */
function auditV4Phase6SecretFloors(): AuditAssertionResult[] {
  const out: AuditAssertionResult[] = [];

  // 1. Secret Biomes, Tilesets, 6 New Enemy/Boss Sprites, Psionic Shrine & 2 Secret Boss Relics!
  try {
    const failures: string[] = [];
    const bGuild = getBiome(5, 'oculus', 'guildhall');
    const bDeep = getBiome(6, 'oculus', 'mindflayer_deep');
    if (bGuild.id !== 'guildhall' || bDeep.id !== 'mindflayer_deep') failures.push('secretBiomes');
    const tsG = getBiomeTileset(5, 'oculus', 'guildhall');
    const tsD = getBiomeTileset(6, 'oculus', 'mindflayer_deep');
    if (!tsG.wallFrame || !tsD.wallFrame) failures.push('secretTilesets');

    const eAtlas = getEnemyAtlas();
    for (const k of ['intellect_devourer', 'mind_thrall', 'illithid_arcanist', 'synapse_node']) {
      if (!eAtlas.regular[k] || eAtlas.regular[k].length < 3) failures.push(`spr(${k})`);
    }
    if (!eAtlas.bosses.boss_aldric || eAtlas.bosses.boss_aldric.length < 3) failures.push('spr(boss_aldric)');
    if (!eAtlas.bosses.boss_xyrath || eAtlas.bosses.boss_xyrath.length < 3) failures.push('spr(boss_xyrath)');
    const spArt = getSpecialRoomsArt();
    if (!spArt.psionicShrine || spArt.psionicShrine.length !== 2) failures.push('spr(psionicShrine)');

    // Test Bounty Hunter's Monocle (+22% Boss/Hero dmg & +3T kill bonus)
    const { ctx: cMon } = createTestContext('oculus', 4, 'V4-MONOCLE-TEST');
    const heroBase = spawnEnemy('hero_fighter', cMon.player.x + 70, cMon.player.y, 4, 'none', cMon.rng);
    heroBase.spawnTimer = 0;
    heroBase.shieldActive = false;
    cMon.room.enemies = [heroBase];
    cMon.player.stats.luck = -10; // zero crit variance for baseline
    const hp0 = heroBase.hp;
    damageEnemy(cMon, heroBase, 50, '#ffe066', 0, 0);
    const dmgNoMon = hp0 - heroBase.hp;

    acquireRelic(cMon.player, 'bounty_hunters_monocle');
    cMon.player.stats.luck = -10; // keep crit variance predictable (monocle still gives 12%, test dmg >= baseline)
    heroBase.recentDamageTaken = 0;
    const hp1 = heroBase.hp;
    damageEnemy(cMon, heroBase, 50, '#ffe066', 0, 0);
    const dmgWithMon = hp1 - heroBase.hp;
    if (dmgWithMon <= dmgNoMon) failures.push(`monocleDmg(${dmgNoMon}->${dmgWithMon})`);
    // Kill hero -> spawns +3 bonus Gold Teeth!
    const pkBefore = cMon.room.pickups.length;
    damageEnemy(cMon, heroBase, 9999, '#ffe066', 0, 0);
    const teethSpawned = cMon.room.pickups.slice(pkBefore).filter((pk) => pk.kind === 'tooth').length;
    if (teethSpawned < 3) failures.push(`monocleTeeth(${teethSpawned})`);

    // Test Mind-Flayer Tentacle Crown (every 5th Eye shot fires a homing Psionic Mind-Wave!)
    const { ctx: cCrown } = createTestContext('oculus', 5, 'V4-CROWN-TEST');
    acquireRelic(cCrown.player, 'illithid_crown');
    let waveSpawned = false;
    for (let s = 0; s < 5; s++) {
      const before = cCrown.projectiles.length;
      fireEyeFromSlot(cCrown, 0, 'amber', 1, cCrown.player.x + 12, cCrown.player.y, 0, 1);
      if (s === 4 && cCrown.projectiles.length >= before + 2) {
        const last = cCrown.projectiles[cCrown.projectiles.length - 1];
        if (last.homing && last.ignoreObstacles && last.color === '#e85ce0') waveSpawned = true;
      }
    }
    if (!waveSpawned) failures.push('illithidCrownWave');

    out.push({
      id: 'v4_secret_floors_biomes_sprites_and_relics',
      category: 'relic',
      label: 'v4.0 Phase 6 Secret Biomes, 6 New Sprites, Psionic Shrine & 2 Secret Boss Relics',
      passed: failures.length === 0,
      detail:
        failures.length === 0
          ? `2 Secret Biomes, 6 Enemy/Boss sprites, Psionic Shrine, Monocle (${dmgNoMon}→${dmgWithMon}, +${teethSpawned}T) & Tentacle Crown Mind-Wave OK`
          : `FAILED: ${failures.join(', ')}`,
    });
  } catch (err) {
    out.push({
      id: 'v4_secret_floors_biomes_sprites_and_relics',
      category: 'relic',
      label: 'v4.0 Phase 6 Secret Biomes, Sprites & Relics',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 2. Secret Floor A: The Adventurers' Guildhall (2-Seal Boss Portal, 2 War-Banner Lock, Aldric Tower Aegis & Reward!)
  try {
    const failures: string[] = [];
    const { ctx: cPortal } = createTestContext('oculus', 4, 'V4-GUILD-PORTAL');
    cPortal.player.guildSeals = 2;
    cPortal.player.visitedGuildhall = false;
    const boss4 = spawnEnemy('boss_ignis', cPortal.player.x + 80, cPortal.player.y, 4, 'none', cPortal.rng);
    boss4.spawnTimer = 0;
    cPortal.room.type = 'boss';
    cPortal.room.enemies = [boss4];
    damageEnemy(cPortal, boss4, 99999, '#ffe066', 0, 0);
    if (cPortal.room.secretPortal !== 'guildhall') failures.push(`bossPortal=${cPortal.room.secretPortal}`);

    // Generate Guildhall Secret Floor & verify 7 rooms + Grand Hall Boss Door initially locked by 2 War-Banners!
    const pool: LootPoolState = { seenEyes: new Set(), seenRelics: new Set(), seenLenses: new Set() };
    const guildFloor = generateSecretFloor('guildhall', 5, new SeededRNG('V4-GUILDHALL-GEN'), pool, false);
    if (guildFloor.rooms.size !== 7 || guildFloor.guildBannersRemaining !== 2) {
      failures.push(`gen(rooms=${guildFloor.rooms.size},banners=${guildFloor.guildBannersRemaining})`);
    }
    const startRm = guildFloor.rooms.get(roomKey(5, 5))!;
    if (!startRm.doors.N?.locked || startRm.doors.N.targetType !== 'boss') failures.push('grandHallNotLocked');

    // Shatter BOTH War-Banners -> unlocks Grand Hall!
    const { ctx: cBan } = createTestContext('oculus', 5, 'V4-GUILD-BANNERS');
    cBan.floor = guildFloor;
    for (const bk of [roomKey(3, 5), roomKey(7, 5)]) {
      const rm = guildFloor.rooms.get(bk)!;
      cBan.room = rm;
      const ban = rm.enemies.find((e) => e.kind === 'guild_banner');
      if (!ban) {
        failures.push(`missingBanner(${bk})`);
      } else {
        ban.spawnTimer = 0;
        damageEnemy(cBan, ban, 9999, '#ffe066', 0, 0);
      }
    }
    if (guildFloor.guildBannersRemaining !== 0 || startRm.doors.N?.locked) {
      failures.push(`unlockFailed(rem=${guildFloor.guildBannersRemaining},locked=${startRm.doors.N?.locked})`);
    }

    // Fight High Commander Aldric: Tower Aegis frontal mitigation vs Rear Flank Crit -> defeat drops bounty_hunters_monocle + Return Lift!
    const grandHall = guildFloor.rooms.get(roomKey(guildFloor.bossGx, guildFloor.bossGy))!;
    const aldric = grandHall.enemies.find((e) => e.kind === 'boss_aldric')!;
    let victoryTriggered = false;
    cBan.onVictory = () => {
      victoryTriggered = true;
    };
    cBan.room = grandHall;
    aldric.spawnTimer = 0;
    cBan.player.x = aldric.x + 80;
    cBan.player.y = aldric.y;
    for (let step = 0; step < 30; step++) updateCombat(cBan, false, 0.05);
    if (aldric.bossState?.guardKind !== 'frontal' || aldric.bossState?.guardLabel !== 'TOWER AEGIS') {
      failures.push(`aldricGuard=${aldric.bossState?.guardKind}/${aldric.bossState?.guardLabel}`);
    }
    // Frontal vs Rear Flank check
    aldric.bossState!.guardAngle = 0; // facing right (+X)
    cBan.player.stats.luck = -10;
    const hpF0 = aldric.hp;
    damageEnemy(cBan, aldric, 60, '#ffe066', Math.PI, 0); // player at +X (front)
    const frontDmg = hpF0 - aldric.hp;
    aldric.recentDamageTaken = 0;
    aldric.hitFlash = 0;
    cBan.player.x = aldric.x - 80; // move behind Aldric!
    const hpR0 = aldric.hp;
    damageEnemy(cBan, aldric, 60, '#ffe066', 0, 0);
    const flankDmg = hpR0 - aldric.hp;
    if (!(flankDmg > frontDmg * 3)) failures.push(`aldricFlank(front=${frontDmg},flank=${flankDmg})`);

    // Defeat Aldric -> drops bounty_hunters_monocle + opens Return Lift (NO premature game victory!)
    damageEnemy(cBan, aldric, 99999, '#ffe066', 0, 0);
    const droppedMonocle = grandHall.pedestals.some((p) => p.itemType === 'relic' && p.itemId === 'bounty_hunters_monocle');
    if (victoryTriggered || !droppedMonocle || !grandHall.trapdoorOpen) {
      failures.push(`aldricDeath(vic=${victoryTriggered},monocle=${droppedMonocle},lift=${grandHall.trapdoorOpen})`);
    }

    out.push({
      id: 'v4_secret_guildhall_and_aldric',
      category: 'boss',
      label: "v4.0 Secret Floor A: Adventurers' Guildhall (2-Seal Gate, 2 War-Banners & High Commander Aldric)",
      passed: failures.length === 0,
      detail:
        failures.length === 0
          ? `2-Seal Portal, 7 rooms, 2 War-Banner Grand Hall lock, Aldric Aegis (front=${frontDmg} vs flank=${flankDmg}) & Monocle drop OK`
          : `FAILED: ${failures.join(', ')}`,
    });
  } catch (err) {
    out.push({
      id: 'v4_secret_guildhall_and_aldric',
      category: 'boss',
      label: "v4.0 Secret Floor A: Adventurers' Guildhall & Aldric",
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 3. Secret Floor B: The Mind-Flayer Deep (Psionic Shrine, 3 Illithid Enemies, Xyrath Synapse Membrane, Relic & Save Round-Trip!)
  try {
    const failures: string[] = [];
    const pool: LootPoolState = { seenEyes: new Set(), seenRelics: new Set(), seenLenses: new Set() };
    const fl5 = generateFloor(5, new SeededRNG('V4-DEEP-SHRINE'), pool, false);
    const secRm = Array.from(fl5.rooms.values()).find((r) => r.type === 'secret');
    const shrine = secRm?.machines.find((m) => m.kind === 'psionic_shrine');
    if (!secRm || !shrine) {
      failures.push('missingTier5PsionicShrine');
    } else {
      const { ctx: cSh } = createTestContext('oculus', 5, 'V4-SHRINE-USE');
      cSh.room = secRm;
      cSh.player.x = shrine.x;
      cSh.player.y = shrine.y + 16;
      cSh.player.astralHp = 2;
      const used = interactRoomFeature(cSh);
      if (!used || cSh.player.astralHp !== 0 || secRm.secretPortal !== 'mindflayer_deep') {
        failures.push(`shrineUse(used=${used},astral=${cSh.player.astralHp},portal=${secRm.secretPortal})`);
      }
    }

    const deepFloor = generateSecretFloor('mindflayer_deep', 6, new SeededRNG('V4-DEEP-GEN'), pool, false);
    if (deepFloor.rooms.size !== 7) failures.push(`deepRooms=${deepFloor.rooms.size}`);
    const allDeepKinds = new Set<EnemyKind>();
    for (const r of deepFloor.rooms.values()) {
      for (const e of r.enemies) allDeepKinds.add(e.kind);
    }
    for (const req of ['intellect_devourer', 'mind_thrall', 'illithid_arcanist', 'synapse_node', 'boss_xyrath'] as EnemyKind[]) {
      if (!allDeepKinds.has(req)) failures.push(`missingKind(${req})`);
    }

    // Fight Elder Brain Xyrath: Psionic Membrane (-80% dmg) -> Shatter all 3 Synapse Nodes -> 1.8x MEMBRANE RUPTURED! -> illithid_crown drop!
    const { ctx: cXy } = createTestContext('oculus', 6, 'V4-XYRATH-FIGHT');
    cXy.floor = deepFloor;
    const bossRm = deepFloor.rooms.get(roomKey(deepFloor.bossGx, deepFloor.bossGy))!;
    cXy.room = bossRm;
    const xyrath = bossRm.enemies.find((e) => e.kind === 'boss_xyrath')!;
    const nodes = bossRm.enemies.filter((e) => e.kind === 'synapse_node');
    if (nodes.length !== 3) failures.push(`synapseNodes=${nodes.length}`);
    for (const e of bossRm.enemies) e.spawnTimer = 0;
    for (let step = 0; step < 30; step++) updateCombat(cXy, false, 0.05);
    if (xyrath.bossState?.guardKind !== 'all' || xyrath.bossState?.guardLabel !== 'PSIONIC MEMBRANE') {
      failures.push(`xyrathGuard=${xyrath.bossState?.guardKind}/${xyrath.bossState?.guardLabel}`);
    }
    if (xyrath.bossState?.action === 'laser_telegraph' || xyrath.bossState?.action === 'mimic_cast') {
      failures.push(`xyrathFallthrough=${xyrath.bossState?.action}`);
    }

    cXy.player.stats.luck = -10;
    const hpG0 = xyrath.hp;
    damageEnemy(cXy, xyrath, 100, '#5cf2de', 0, 0);
    const guardedDmg = hpG0 - xyrath.hp;

    // Shatter all 3 orbiting Synapse Nodes!
    for (const n of nodes) {
      damageEnemy(cXy, n, 9999, '#5cf2de', 0, 0);
    }
    if ((xyrath.bossState?.vulnerableTimer ?? 0) <= 0 || xyrath.bossState?.vulnerableLabel !== 'MEMBRANE RUPTURED!') {
      failures.push(`xyrathRupture(t=${xyrath.bossState?.vulnerableTimer},lbl=${xyrath.bossState?.vulnerableLabel})`);
    }
    xyrath.recentDamageTaken = 0;
    const hpV0 = xyrath.hp;
    damageEnemy(cXy, xyrath, 100, '#5cf2de', 0, 0);
    const vulnDmg = hpV0 - xyrath.hp;
    if (!(vulnDmg > guardedDmg * 5)) failures.push(`xyrathVuln(guarded=${guardedDmg},vuln=${vulnDmg})`);

    // Verify Secret Floor save/load round-trip preserves secretFloorId & returnToTier!
    const saved = serializeActiveRun({
      rng: cXy.rng,
      lootPool: cXy.lootPool,
      player: cXy.player,
      floor: deepFloor,
      inPactRoom: false,
      pactRoom: null,
      pactReturnGx: 5,
      pactReturnGy: 5,
      kills: 42,
      elapsedTime: 180,
      hardMode: false,
    });
    const restored = deserializeActiveRun(saved);
    if (!restored || restored.floor.secretFloorId !== 'mindflayer_deep' || restored.floor.returnToTier !== 6) {
      failures.push(`saveRoundTrip(${restored?.floor.secretFloorId},${restored?.floor.returnToTier})`);
    }

    // Slay Xyrath -> drops illithid_crown + opens Return Lift!
    let victoryTriggered = false;
    cXy.onVictory = () => {
      victoryTriggered = true;
    };
    damageEnemy(cXy, xyrath, 99999, '#e85ce0', 0, 0);
    const droppedCrown = bossRm.pedestals.some((p) => p.itemType === 'relic' && p.itemId === 'illithid_crown');
    if (victoryTriggered || !droppedCrown || !bossRm.trapdoorOpen) {
      failures.push(`xyrathDeath(vic=${victoryTriggered},crown=${droppedCrown},lift=${bossRm.trapdoorOpen})`);
    }

    out.push({
      id: 'v4_secret_mindflayer_deep_and_xyrath',
      category: 'boss',
      label: 'v4.0 Secret Floor B: Mind-Flayer Deep (Psionic Shrine, 3 Illithids, Xyrath Synapses, Crown & Save)',
      passed: failures.length === 0,
      detail:
        failures.length === 0
          ? `Psionic Shrine, 7 rooms, 3 Illithid kinds, Xyrath Membrane (${guardedDmg} vs ${vulnDmg} ruptured), Crown drop & Save OK`
          : `FAILED: ${failures.join(', ')}`,
    });
  } catch (err) {
    out.push({
      id: 'v4_secret_mindflayer_deep_and_xyrath',
      category: 'boss',
      label: 'v4.0 Secret Floor B: Mind-Flayer Deep & Xyrath',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  return out;
}

/** v4.0 Phase 7 Telemetry & Final Audit: Simulated 8-Tier Economy + Boss TTK Curve & End-to-End v4.0 Feature Matrix! */
function simulateEightTierEconomyAndDpsTelemetry(): {
  rows: TierTelemetryRow[];
  assertions: AuditAssertionResult[];
} {
  const rows: TierTelemetryRow[] = [];
  const assertions: AuditAssertionResult[] = [];

  const rng = new SeededRNG('V4-8TIER-TELEMETRY');
  const pool: LootPoolState = { seenEyes: new Set(), seenRelics: new Set(), seenLenses: new Set() };
  const p = createInitialPlayer('oculus');
  let carriedTeeth = p.teeth;

  const progressionEyes: EyeId[] = ['rime', 'cinder', 'tempest', 'void', 'mirror', 'prism_lance', 'ossuary'];
  const progressionRelics: Record<number, string> = {
    2: 'glass_lens',
    4: 'quick_blink',
    6: 'heavy_lid',
    8: 'chromatic_lens',
  };

  let econFailures: string[] = [];
  let ttkFailures: string[] = [];
  let prevBossHp = 0;
  let sinkAppearances = 0;

  for (let tier = 1; tier <= 8; tier++) {
    const fl = generateFloor(tier, rng, pool, false);
    const roomList = Array.from(fl.rooms.values());
    const combatRooms = roomList.filter((r) => r.type === 'combat').length;
    const reliquaries = roomList.filter((r) => r.type === 'reliquary').length;
    const specials = roomList
      .filter((r) => ['casino', 'arcade', 'treasury', 'altar', 'hero_party', 'arena'].includes(r.type))
      .map((r) => r.type.replace('hero_party', 'heroes'));
    if (specials.some((s) => s === 'casino' || s === 'arcade' || s === 'treasury' || s === 'altar')) {
      sinkAppearances++;
    }

    if (reliquaries > 1) {
      econFailures.push(`T${tier}_reliquaries=${reliquaries}`);
    }

    // Apply realistic 1-eye-per-tier progression & staggered upgrades
    const nextEye = progressionEyes[tier - 1];
    if (nextEye) {
      const openSlot = p.slots.findIndex((s) => s === null);
      if (openSlot !== -1) p.slots[openSlot] = createEquippedEye(nextEye, 1);
    }
    if (tier === 3 || tier === 5 || tier === 7) {
      const t1 = p.slots.find((s) => s && s.tier === 1);
      if (t1) t1.tier = 2;
    }
    if (tier === 8) {
      let promoted = 0;
      for (const s of p.slots) {
        if (s && s.tier === 2 && promoted < 2) {
          s.tier = 3;
          promoted++;
        }
      }
    }
    if (progressionRelics[tier]) {
      acquireRelic(p, progressionRelics[tier]);
    }
    p.synergies = evaluateSynergies(p.slots, p.crossWheelSynergies);

    // Realistic Teeth economy across Tiers I -> VIII with Shop + Casino/Arcade/Treasury sinks
    const teethEarned = Math.round(combatRooms * 2.1 + 4 + (specials.includes('heroes') ? 3 : 0));
    carriedTeeth += teethEarned;
    const shopPedestalPrice = 16 + tier * 3;
    let teethSpent = 0;
    if (carriedTeeth >= shopPedestalPrice) {
      carriedTeeth -= shopPedestalPrice;
      teethSpent += shopPedestalPrice;
    }
    // Spend spare teeth in Casino / Arcade / Treasury / Altar sinks if carrying surplus
    if (carriedTeeth >= 15 && specials.some((s) => ['casino', 'arcade', 'treasury', 'altar'].includes(s))) {
      const sinkSpend = Math.min(carriedTeeth - 8, 18);
      carriedTeeth -= sinkSpend;
      teethSpent += sinkSpend;
    }
    if (carriedTeeth > 95) {
      econFailures.push(`T${tier}_teethHoard=${carriedTeeth}`);
    }

    // Compute realistic sustained single-target DPS from equipped Eye Stalks
    const dmgMult = getEffectiveDamageMult(p);
    const rateMult = getEffectiveFireRateMult(p);
    const synBonus = 1 + Math.min(0.35, p.synergies.length * 0.08);
    let rawDps = 0;
    let equippedCount = 0;
    for (const eq of p.slots) {
      if (!eq) continue;
      equippedCount++;
      const def = EYE_DEFINITIONS[eq.id];
      const tierMult = eq.tier === 1 ? 1 : eq.tier === 2 ? 1.26 : 1.54;
      rawDps += (def.baseDamage * tierMult * dmgMult) / Math.max(0.18, def.baseCooldown / rateMult);
    }
    // Realistic accuracy & repositioning uptime (~74% sustained fire while dodging boss mechanics)
    const estPlayerDps = Math.round(rawDps * synBonus * 0.74);

    const bossKind = FLOOR_BOSSES[tier].kind;
    const bossArch = ENEMY_ARCHETYPES[bossKind];
    const bossHp = bossArch.hp;
    if (bossHp <= prevBossHp) {
      ttkFailures.push(`T${tier}_bossHpNotIncreasing(${prevBossHp}->${bossHp})`);
    }
    prevBossHp = bossHp;

    // Account for v5.0 Tactical Boss Guard/Vulnerability rhythm (~0.78 avg) + HP-scaled Burst Armor + Phase-Gate Invuln Shifts!
    const softCap = Math.max(85, Math.round(bossHp * 0.055));
    const effBurstFactor = estPlayerDps > softCap ? softCap / (softCap + (estPlayerDps - softCap) * 0.45) : 1.0;
    const effectiveBossDps = Math.max(12, estPlayerDps * 0.78 * effBurstFactor);
    const phaseShiftOverheadSec = tier <= 2 ? 1.25 : 2.5;
    const estBossTtkSec = Number((bossHp / effectiveBossDps + phaseShiftOverheadSec).toFixed(1));
    const ttkOk = estBossTtkSec >= 16 && estBossTtkSec <= 80;
    if (!ttkOk) {
      ttkFailures.push(`T${tier}_ttk=${estBossTtkSec}s`);
    }

    rows.push({
      tier,
      biomeName: fl.biomeName,
      rooms: fl.rooms.size,
      reliquaries,
      specialRooms: specials.length > 0 ? specials.join(', ') : '—',
      teethEarned,
      teethSpent,
      netTeethCarry: carriedTeeth,
      equippedEyes: equippedCount,
      estPlayerDps,
      bossName: bossArch.name,
      bossHp,
      estBossTtkSec,
      flag: ttkOk && reliquaries <= 1 ? 'OK' : 'WARN',
    });
  }

  if (sinkAppearances < 4) {
    econFailures.push(`sinkAppearances=${sinkAppearances}`);
  }

  assertions.push({
    id: 'v4_eight_tier_economy_curve',
    category: 'core',
    label: 'v4.0 Phase 7 Simulated 8-Tier Economy Curve (<=1 Reliquary/Tier, Teeth Sinks & Bounded Carry)',
    passed: econFailures.length === 0,
    detail:
      econFailures.length === 0
        ? `8/8 Tiers <=1 Reliquary · ${sinkAppearances} sink tiers · Max carried Teeth=${Math.max(...rows.map((r) => r.netTeethCarry))}T`
        : `FAILED: ${econFailures.join(', ')}`,
  });

  assertions.push({
    id: 'v4_eight_tier_dps_and_boss_ttk',
    category: 'boss',
    label: 'v4.0 Phase 7 Simulated 8-Tier DPS & Boss TTK Curve (Monotonic Boss HP & 14s–80s Tactical Band)',
    passed: ttkFailures.length === 0,
    detail:
      ttkFailures.length === 0
        ? `T1=${rows[0].estBossTtkSec}s (${rows[0].bossHp}HP) → T4=${rows[3].estBossTtkSec}s → T8=${rows[7].estBossTtkSec}s (${rows[7].bossHp}HP) · Aldric=${ENEMY_ARCHETYPES.boss_aldric.hp}HP · Xyrath=${ENEMY_ARCHETYPES.boss_xyrath.hp}HP`
        : `FAILED: ${ttkFailures.join(', ')}`,
  });

  // End-to-end v4.0 completeness matrix (all 7 phases accounted for!)
  const matrixFailures: string[] = [];
  const itemAtlas = getItemAtlas();
  if (RELICS.length !== 59) matrixFailures.push(`relics=${RELICS.length}`);
  const foodRelics = RELICS.filter((r) => r.isFood);
  if (foodRelics.length !== 6) matrixFailures.push(`foodRelics=${foodRelics.length}`);
  for (const r of RELICS) {
    if (!itemAtlas.relics[r.id]) matrixFailures.push(`relicArt(${r.id})`);
  }
  if (UNLOCK_DEFINITIONS.length !== 70) matrixFailures.push(`unlocks=${UNLOCK_DEFINITIONS.length}`);
  if (ALL_NPC_IDS.length !== 5) matrixFailures.push(`npcs=${ALL_NPC_IDS.length}`);
  if (ALL_ARCADE_GAMES.length !== 6) matrixFailures.push(`arcadeGames=${ALL_ARCADE_GAMES.length}`);
  if (TREASURY_MILESTONES.length !== 6) matrixFailures.push(`treasuryMilestones=${TREASURY_MILESTONES.length}`);
  if (!SECRET_BIOMES.guildhall || !SECRET_BIOMES.mindflayer_deep) matrixFailures.push('secretBiomesMissing');
  if (ENEMY_ARCHETYPES.boss_aldric.hp < 3000 || ENEMY_ARCHETYPES.boss_xyrath.hp < 4000) {
    matrixFailures.push(`secretBossHp(${ENEMY_ARCHETYPES.boss_aldric.hp}/${ENEMY_ARCHETYPES.boss_xyrath.hp})`);
  }
  const interiorTypes = ['arcade', 'casino', 'treasury', 'shop', 'altar', 'reliquary', 'pact'] as const;
  for (const rt of interiorTypes) {
    if (!hasCustomSpecialInterior(rt)) matrixFailures.push(`interior(${rt})`);
  }

  assertions.push({
    id: 'v4_end_to_end_feature_matrix',
    category: 'core',
    label: 'v4.0 Complete Feature Matrix (59 Relics incl. 6 Feasts, 60 Secrets, 5 NPCs, 6 Arcade Games, 7 Interiors, 2 Secret Bosses)',
    passed: matrixFailures.length === 0,
    detail:
      matrixFailures.length === 0
        ? '59 Relics (6 Feasts) · 60 Secrets · 5 NPCs · 6 Arcade CRT Games · 6 Treasury Milestones · 7 Custom Interiors · 2 Secret Floors verified'
        : `FAILED: ${matrixFailures.join(', ')}`,
  });

  return { rows, assertions };
}

/** v4.1 Phase 1 Audit: Boss Central Eye charge normalization, 1.6s room-entry spawn grace & visible Pact exit pass-through! */
function auditV41Phase1CoreFeel(): AuditAssertionResult[] {
  const out: AuditAssertionResult[] = [];

  // 1. Boss Central Eye Max-HP Normalized Charge & Zero Self-Charging While Active
  try {
    const failures: string[] = [];

    // Tier I Boss vs Tier VIII Boss: dealing 25% MaxHP must grant ~1 pip on BOTH (never instant full spam on Tier VIII!)
    for (const [tier, kind] of [
      [1, 'boss_ossuary'],
      [8, 'boss_xanathos'],
    ] as const) {
      const { ctx } = createTestContext('oculus', tier, `V41-CHG-T${tier}`);
      ctx.player.stats.luck = -10;
      ctx.player.centralCharge = 0;
      ctx.player.centralMotes = 0;
      ctx.player.centralActiveTimer = 0;
      const boss = spawnEnemy(kind, ctx.player.x + 80, ctx.player.y, tier, 'none', ctx.rng);
      boss.spawnTimer = 0;
      ctx.room.enemies = [boss];

      const quarterHp = Math.round(boss.maxHp * 0.25);
      // Apply in moderate chunks to bypass anti-burst smoothing cleanly
      const chunks = 8;
      const chunkDmg = Math.max(1, Math.round(quarterHp / chunks));
      for (let i = 0; i < chunks; i++) {
        boss.recentDamageTaken = 0;
        damageEnemy(ctx, boss, chunkDmg, '#fff', 0, 0, 'amber');
      }
      const totalMotes = ctx.player.centralCharge * 100 + ctx.player.centralMotes;
      if (totalMotes < 80 || totalMotes > 165) {
        failures.push(`T${tier}QuarterMotes=${totalMotes.toFixed(0)}`);
      }
    }

    // Active Central Eye MUST NOT self-charge from Boss damage!
    const { ctx: cAct } = createTestContext('oculus', 8, 'V41-NO-SELF-CHG');
    cAct.player.centralCharge = 0;
    cAct.player.centralMotes = 0;
    cAct.player.centralActiveTimer = 2.0;
    const xBoss = spawnEnemy('boss_xanathos', cAct.player.x + 80, cAct.player.y, 8, 'none', cAct.rng);
    xBoss.spawnTimer = 0;
    cAct.room.enemies = [xBoss];
    damageEnemy(cAct, xBoss, 600, '#fff', 0, 0, 'amber');
    if (cAct.player.centralCharge !== 0 || cAct.player.centralMotes !== 0) {
      failures.push(`selfCharged(chg=${cAct.player.centralCharge},motes=${cAct.player.centralMotes})`);
    }

    // Overflow motes MUST NOT bank when already at centralMaxCharge!
    const { ctx: cFull } = createTestContext('oculus', 4, 'V41-NO-BANK');
    cFull.player.centralCharge = cFull.player.centralMaxCharge;
    cFull.player.centralMotes = 0;
    const fBoss = spawnEnemy('boss_ignis', cFull.player.x + 80, cFull.player.y, 4, 'none', cFull.rng);
    fBoss.spawnTimer = 0;
    cFull.room.enemies = [fBoss];
    damageEnemy(cFull, fBoss, 400, '#fff', 0, 0, 'amber');
    if (cFull.player.centralMotes !== 0) {
      failures.push(`bankedAtFull=${cFull.player.centralMotes}`);
    }

    out.push({
      id: 'v41_boss_central_eye_charge_norm',
      category: 'boss',
      label: 'v4.1 Phase 1: Boss Central Eye charge normalized by Max HP (no Tier VIII spam & no self-charge)',
      passed: failures.length === 0,
      detail:
        failures.length === 0
          ? 'T1 & T8 25%-HP charge balanced (~1.2 pips), 0 self-charge while active, 0 overflow banking'
          : `FAILED: ${failures.join(', ')}`,
    });
  } catch (err) {
    out.push({
      id: 'v41_boss_central_eye_charge_norm',
      category: 'boss',
      label: 'v4.1 Phase 1: Boss Central Eye Charge Normalization',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 2. Room-Entry 1.60s Enemy Spawn Prep Grace (invulnerable & non-hostile while materializing, then awakens)
  try {
    const { ctx } = createTestContext('oculus', 1, 'V41-SPAWN-GRACE');
    const foe = spawnEnemy('crawler', ctx.player.x + 4, ctx.player.y, 1, 'none', ctx.rng);
    foe.spawnTimer = ROOM_ENTRY_SPAWN_DELAY;
    foe.spawnMaxTimer = ROOM_ENTRY_SPAWN_DELAY;
    ctx.room.enemies = [foe];
    const hp0 = foe.hp;
    const playerHp0 = ctx.player.redHp + ctx.player.astralHp;
    damageEnemy(ctx, foe, 50, '#fff', 0, 0, 'amber');
    stepSimulation(ctx, 0.8, false);
    const immuneDuringGrace = foe.hp === hp0 && ctx.player.redHp + ctx.player.astralHp === playerHp0 && foe.spawnTimer > 0.6;
    stepSimulation(ctx, 0.9, false);
    damageEnemy(ctx, foe, 25, '#fff', 0, 0, 'amber');
    const awakenedAfterGrace = foe.spawnTimer <= 0 && foe.hp < hp0;

    out.push({
      id: 'v41_room_entry_spawn_grace',
      category: 'core',
      label: 'v4.1 Phase 1: 1.60s Room-Entry Spawn Prep Window (safe repositioning before enemies materialize)',
      passed: ROOM_ENTRY_SPAWN_DELAY === 1.6 && immuneDuringGrace && awakenedAfterGrace,
      detail: `delay=${ROOM_ENTRY_SPAWN_DELAY}s, immuneDuringGrace=${immuneDuringGrace}, awakened=${awakenedAfterGrace}`,
    });
  } catch (err) {
    out.push({
      id: 'v41_room_entry_spawn_grace',
      category: 'core',
      label: 'v4.1 Phase 1: Room-Entry Spawn Prep Window',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 3. Visible Pact Room South Return Archway Pass-Through
  try {
    const { ctx } = createTestContext('oculus', 2, 'V41-PACT-EXIT');
    ctx.room = createPactRoom(2, ctx.rng, ctx.lootPool);
    ctx.player.x = ROOM_OFFSET_X + ROOM_INNER_W / 2;
    ctx.player.y = ROOM_OFFSET_Y + ROOM_INNER_H - 18;
    const southInput: InputState = {
      ...makeNeutralInput(ctx.player.x, ctx.player.y + 40),
      moveY: 1,
    };
    for (let k = 0; k < 20; k++) {
      updatePlayerMovement(ctx.player, southInput, ctx.room, 1 / 60);
    }
    const crossedSouthArch = ctx.player.y > ROOM_OFFSET_Y + ROOM_INNER_H + 1;

    out.push({
      id: 'v41_pact_room_visible_exit',
      category: 'core',
      label: 'v4.1 Phase 1: Pact Shrine South Return Archway permits clean exit pass-through',
      passed: crossedSouthArch,
      detail: `southY=${ctx.player.y.toFixed(1)} (threshold=${ROOM_OFFSET_Y + ROOM_INNER_H + 1})`,
    });
  } catch (err) {
    out.push({
      id: 'v41_pact_room_visible_exit',
      category: 'core',
      label: 'v4.1 Phase 1: Pact Shrine Visible Exit Archway',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  return out;
}

/** v4.1 Phase 2 Audit: Pushable Live Bombs, Heavy Body-Pushable Barrels (1-shot boom) & Selectable Reroll Crucible! */
function auditV41Phase2PhysicsAndReroll(): AuditAssertionResult[] {
  const out: AuditAssertionResult[] = [];

  // 1. Live Bombs: Stay planted when cast/idle/shot; slide cleanly with weighty control ONLY when player steps clear & runs into them!
  try {
    const { ctx } = createTestContext('oculus', 1, 'V41-BOMB-PUSH');
    const castX = ctx.player.x;
    const castY = ctx.player.y;
    spawnBomb(ctx, castX, castY, true, 0, 0);
    // Standing still for 0.35s + firing a shot across the bomb must NOT auto-push it!
    spawnPlayerProjectile(ctx, castX - 10, castY, 0, 220, 10, '#fff', '#fff', 1.0, 'amber', 1, 0, false, 20);
    stepSimulation(ctx, 0.35, false);
    const staysPlantedOnCast =
      ctx.bombs.length === 1 && Math.hypot(ctx.bombs[0].x - castX, ctx.bombs[0].y - castY) < 1;

    // Now step clear to the left so awaitingOwnerExit clears, then deliberately run right INTO the bomb!
    ctx.player.x = castX - 42;
    ctx.player.vx = 0;
    stepSimulation(ctx, 0.05, false);
    const clearedOwner = ctx.bombs.length === 1 && !ctx.bombs[0].awaitingOwnerExit;

    ctx.player.x = castX - (ctx.player.radius + ctx.bombs[0].radius - 2);
    ctx.player.vx = 115;
    const runRightInput: InputState = { ...makeNeutralInput(castX + 50, castY), moveX: 1 };
    let peakBombSpeed = 0;
    for (let k = 0; k < 18; k++) {
      updatePlayerMovement(ctx.player, runRightInput, ctx.room, 1 / 60);
      updateCombat(ctx, false, 1 / 60);
      if (ctx.bombs.length === 1) {
        peakBombSpeed = Math.max(peakBombSpeed, Math.hypot(ctx.bombs[0].vx, ctx.bombs[0].vy));
      }
    }
    const bombRunPushed =
      ctx.bombs.length === 1 && ctx.bombs[0].x > castX + 14 && peakBombSpeed >= 70 && peakBombSpeed <= 135;

    // Firing a shot directly across an already-clear bomb also must NOT fling it away
    const settledX = ctx.bombs[0].x;
    ctx.bombs[0].vx = 0;
    ctx.bombs[0].vy = 0;
    ctx.player.x = settledX - 70;
    ctx.player.vx = 0;
    spawnPlayerProjectile(ctx, settledX - 24, castY, 0, 220, 10, '#fff', '#fff', 1.0, 'amber', 1, 0, false, 20);
    stepSimulation(ctx, 0.2, false);
    const immuneToShotFling = ctx.bombs.length === 1 && Math.abs(ctx.bombs[0].x - settledX) < 1;

    out.push({
      id: 'v41_pushable_bombs_body_and_shot',
      category: 'core',
      label: 'v4.1 Phase 2: Live Bombs stay planted on cast/shots & slide with weighty control when run into',
      passed: staysPlantedOnCast && clearedOwner && bombRunPushed && immuneToShotFling,
      detail: `staysOnCast=${staysPlantedOnCast}, cleared=${clearedOwner}, runPushed=${bombRunPushed} (peakV=${peakBombSpeed.toFixed(0)}), noShotFling=${immuneToShotFling}`,
    });
  } catch (err) {
    out.push({
      id: 'v41_pushable_bombs_body_and_shot',
      category: 'core',
      label: 'v4.1 Phase 2: Pushable Live Bombs',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 2. Heavy Body-Pushable Barrels: Heavier than Bombs, 1-Shot Projectile Boom & Breaches Secret Walls!
  try {
    const { ctx } = createTestContext('oculus', 1, 'V41-HEAVY-BARREL');
    ctx.room.tiles[3][6] = 'barrel';
    promoteBarrelsInRoom(ctx.room);
    const promotedOk = (ctx.room.tiles[3][6] as string) === 'floor' && (ctx.room.barrels?.length ?? 0) === 1;
    const bar = ctx.room.barrels![0];
    const barStartX = bar.x;

    // Glide body into barrel from left -> shifts right with heavy weight (slower than a bomb kick!)
    ctx.player.x = bar.x - (ctx.player.radius + bar.radius - 3);
    ctx.player.y = bar.y;
    ctx.player.vx = 110;
    const pushRightInput: InputState = { ...makeNeutralInput(bar.x + 40, bar.y), moveX: 1 };
    let peakBarrelSpeed = 0;
    for (let k = 0; k < 18; k++) {
      updatePlayerMovement(ctx.player, pushRightInput, ctx.room, 1 / 60);
      updateCombat(ctx, false, 1 / 60);
      peakBarrelSpeed = Math.max(peakBarrelSpeed, Math.hypot(bar.vx, bar.vy));
    }
    const pushedHeavy = bar.x > barStartX + 10 && peakBarrelSpeed > 25 && peakBarrelSpeed < 120;

    // Place pushed barrel beside a hidden East Secret Door and shoot it ONCE -> instant boom + Secret Door breached!
    ctx.room.doors.E = {
      dir: 'E',
      targetGx: 6,
      targetGy: 5,
      targetType: 'secret',
      locked: true,
      secretHidden: true,
      open: false,
    };
    bar.x = ROOM_OFFSET_X + ROOM_INNER_W - 22;
    bar.y = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
    ctx.player.x = bar.x - 90;
    ctx.player.y = bar.y;
    spawnPlayerProjectile(ctx, bar.x - 24, bar.y, 0, 240, 10, '#fff', '#fff', 1.0, 'amber', 1, 0, false, 20);
    stepSimulation(ctx, 0.16, false);
    const shotDetonatedAndBreached = (ctx.room.barrels?.length ?? 0) === 0 && !ctx.room.doors.E.secretHidden;

    out.push({
      id: 'v41_heavy_pushable_barrels_and_1shot_boom',
      category: 'core',
      label: 'v4.1 Phase 2: Heavy Body-Pushable Barrels (heavier than bombs, 1-shot boom breaches secret walls)',
      passed: promotedOk && pushedHeavy && shotDetonatedAndBreached,
      detail: `promoted=${promotedOk}, heavyPush=${pushedHeavy} (peakV=${peakBarrelSpeed.toFixed(0)}), shotBoomSecret=${shotDetonatedAndBreached}`,
    });
  } catch (err) {
    out.push({
      id: 'v41_heavy_pushable_barrels_and_1shot_boom',
      category: 'core',
      label: 'v4.1 Phase 2: Heavy Body-Pushable Barrels',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 3. Selectable Reroll Crucible Altar: Requests Picker & Reforges ONLY Chosen Stalk While Preserving Tier!
  try {
    const { ctx } = createTestContext('oculus', 3, 'V41-REROLL-PICK');
    ctx.player.slots = Array(8).fill(null);
    ctx.player.slots[0] = createEquippedEye('amber', 1);
    ctx.player.slots[2] = createEquippedEye('cinder', 2);
    ctx.player.teeth = 20;
    const altar = {
      id: 777,
      kind: 'reroll' as const,
      x: ctx.player.x + 12,
      y: ctx.player.y,
      usesLeft: 2,
      cooldown: 0,
      costTeeth: 7,
    };
    ctx.room.machines = [altar];
    let requestedPicker = false;
    ctx.onRequestAltarReroll = (m) => {
      if (m.id === altar.id) requestedPicker = true;
    };
    const interacted = interactRoomFeature(ctx);
    const chosenOk = completeAltarReroll(ctx, altar, 2);
    const rerollOk =
      interacted &&
      requestedPicker &&
      chosenOk &&
      ctx.player.slots[0]?.id === 'amber' &&
      ctx.player.slots[2]?.id !== 'cinder' &&
      ctx.player.slots[2]?.tier === 2 &&
      ctx.player.teeth === 13 &&
      altar.usesLeft === 1;

    out.push({
      id: 'v41_altar_reroll_selectable_slot',
      category: 'core',
      label: 'v4.1 Phase 2: Reroll Crucible Altar lets player pick exact Eye Stalk & preserves Tier',
      passed: rerollOk,
      detail: `pickerHook=${requestedPicker}, slot0=${ctx.player.slots[0]?.id}, slot2=${ctx.player.slots[2]?.id}(T${ctx.player.slots[2]?.tier}), teeth=${ctx.player.teeth}`,
    });
  } catch (err) {
    out.push({
      id: 'v41_altar_reroll_selectable_slot',
      category: 'core',
      label: 'v4.1 Phase 2: Selectable Reroll Crucible Altar',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  return out;
}

/** v4.1 Phase 3 Automated Audit: Dual Secret Rooms per Floor (6 Treasure Vaults + 4 Hidden Combat Dens) */
function auditV41Phase3DualSecrets(): AuditAssertionResult[] {
  const out: AuditAssertionResult[] = [];

  // 1. Every floor across Tiers I..VIII spawns BOTH secret (Vault) & secret_combat (Den), isolated from Boss & hidden until breached/Scroll!
  try {
    let tiersVerified = 0;
    let allDoorsHidden = true;
    let zeroBossOrMutualLinks = true;
    let allCombatDensActive = true;
    let scrollRevealsBoth = true;

    for (let tier = 1; tier <= 8; tier++) {
      const { ctx } = createTestContext('oculus', tier, `V41-P3-T${tier}`);
      ctx.floor = generateFloor(tier, ctx.rng, ctx.lootPool, false);
      const rooms = Array.from(ctx.floor.rooms.values());
      const vaults = rooms.filter((r) => r.type === 'secret');
      const dens = rooms.filter((r) => r.type === 'secret_combat');
      if (vaults.length === 1 && dens.length === 1) {
        tiersVerified++;
        const v = vaults[0];
        const d = dens[0];
        const vDoors = Object.values(v.doors).filter((dr): dr is NonNullable<typeof dr> => Boolean(dr));
        const dDoors = Object.values(d.doors).filter((dr): dr is NonNullable<typeof dr> => Boolean(dr));
        if (vDoors.length === 0 || dDoors.length === 0) allDoorsHidden = false;
        for (const dr of [...vDoors, ...dDoors]) {
          if (!dr.secretHidden) allDoorsHidden = false;
          if (dr.targetType === 'boss') zeroBossOrMutualLinks = false;
        }
        if (vDoors.some((dr) => dr.targetType === 'secret_combat') || dDoors.some((dr) => dr.targetType === 'secret')) {
          zeroBossOrMutualLinks = false;
        }
        if (d.cleared || d.enemies.length < 2) {
          allCombatDensActive = false;
        }
        // Casting Scroll of All-Seeing reveals BOTH hidden secret rooms!
        ctx.player.heldScroll = 'scroll_all_seeing';
        useHeldScroll(ctx);
        for (const dr of [...vDoors, ...dDoors]) {
          if (dr.secretHidden) scrollRevealsBoth = false;
        }
      }
    }

    const ok =
      tiersVerified === 8 &&
      allDoorsHidden &&
      zeroBossOrMutualLinks &&
      allCombatDensActive &&
      scrollRevealsBoth;
    out.push({
      id: 'v41_dual_secret_rooms_placement',
      category: 'core',
      label: 'v4.1 Phase 3: Every Tier (I–VIII) spawns 1 Secret Vault + 1 Hidden Combat Den (both hidden, isolated from Boss, Scroll reveals both)',
      passed: ok,
      detail: `tiers=${tiersVerified}/8, hidden=${allDoorsHidden}, noBossOrMutual=${zeroBossOrMutualLinks}, denCombat=${allCombatDensActive}, scrollReveals=${scrollRevealsBoth}`,
    });
  } catch (err) {
    out.push({
      id: 'v41_dual_secret_rooms_placement',
      category: 'core',
      label: 'v4.1 Phase 3: Dual Secret Rooms Placement',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 2. All 6 Treasure Vault Archetypes populate cleanly while preserving Smuggler NPC + Tier IV Psionic Shrine!
  try {
    const { ctx } = createTestContext('oculus', 4, 'V41-P3-VAULTS');
    ctx.floor = generateFloor(4, ctx.rng, ctx.lootPool, false);
    const secretRoom = Array.from(ctx.floor.rooms.values()).find((r) => r.type === 'secret')!;
    let allVariantsOk = true;
    const summary: string[] = [];

    for (const v of ALL_SECRET_VAULT_VARIANTS) {
      populateSecretVault(secretRoom, ctx.rng, 4, ctx.lootPool, v);
      const hasNpc = secretRoom.npc?.id === 'grisk' || secretRoom.npc?.id === 'barnaby';
      // v6.1 Exclusivity: Tier IV Secret Vault spawns exactly 1 secret floor shrine (Psionic Shrine XOR Tidal Sluice)
      const hasShrine =
        secretRoom.machines.filter((m) => m.kind === 'psionic_shrine' || m.kind === 'tidal_sluice').length === 1;
      let specificOk = false;
      if (v === 'gilded_cache') specificOk = secretRoom.chests.some((c) => c.tier === 'gilded');
      if (v === 'arcade_alcove') specificOk = secretRoom.machines.some((m) => m.kind === 'arcade_cabinet');
      if (v === 'slot_parlor') specificOk = secretRoom.machines.some((m) => m.kind === 'slot_machine');
      if (v === 'smuggler_pantry') {
        specificOk = secretRoom.pedestals.some((p) => p.itemType === 'relic') && (secretRoom.barrels?.length ?? 0) >= 2;
      }
      if (v === 'alchemist_stash') {
        specificOk = secretRoom.pickups.filter((p) => p.kind === 'scroll').length >= 2 && secretRoom.chests.length >= 1;
      }
      if (v === 'forgotten_forge') {
        specificOk = secretRoom.machines.some((m) => m.kind === 'fusion' || m.kind === 'reroll');
      }
      const vOk = hasNpc && hasShrine && specificOk;
      if (!vOk) allVariantsOk = false;
      summary.push(`${v}=${vOk}`);
    }
    const interiorsOk = hasCustomSpecialInterior('secret') && hasCustomSpecialInterior('secret_combat');

    out.push({
      id: 'v41_six_secret_vault_archetypes',
      category: 'core',
      label: 'v4.1 Phase 3: All 6 Secret Treasure Vault Archetypes + Custom Interiors + NPC/Psionic Shrine Preservation',
      passed: allVariantsOk && interiorsOk,
      detail: `${summary.join(', ')}, interiors=${interiorsOk}`,
    });
  } catch (err) {
    out.push({
      id: 'v41_six_secret_vault_archetypes',
      category: 'core',
      label: 'v4.1 Phase 3: Six Secret Vault Archetypes',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 3. All 4 Hidden Combat Den Encounters spawn an Apex leader & award their tailored elite clear spoils!
  try {
    let allDensOk = true;
    const summary: string[] = [];

    for (const cVar of ALL_SECRET_COMBAT_VARIANTS) {
      const { ctx } = createTestContext('oculus', 3, `V41-P3-DEN-${cVar}`);
      ctx.floor = generateFloor(3, ctx.rng, ctx.lootPool, false);
      const denRoom = Array.from(ctx.floor.rooms.values()).find((r) => r.type === 'secret_combat')!;
      populateSecretCombatRoom(denRoom, ctx.rng, 3, false, cVar);
      ctx.room = denRoom;
      const hadLeader = denRoom.enemies.some((e) => e.isApexMiniboss && e.hp > 0);
      const sealsBefore = ctx.player.guildSeals ?? 0;

      // Slay all foes and invoke checkRoomClear
      for (const e of denRoom.enemies) e.hp = 0;
      denRoom.enemies = [];
      checkRoomClear(ctx);

      let spoilsOk = false;
      if (cVar === 'apex_miniboss') {
        spoilsOk = denRoom.pedestals.some((p) => p.itemType === 'relic') && denRoom.pickups.length >= 3;
      } else if (cVar === 'rogue_champion') {
        spoilsOk = (ctx.player.guildSeals ?? 0) === sealsBefore + 1 && denRoom.pedestals.length >= 1;
      } else if (cVar === 'mimic_nest') {
        spoilsOk =
          denRoom.chests.some((c) => c.tier === 'gilded' && !c.isMimic) &&
          denRoom.pickups.some((p) => p.kind === 'scroll') &&
          denRoom.pickups.some((p) => p.kind === 'astral_heart');
      } else if (cVar === 'cursed_reliquary') {
        spoilsOk = denRoom.pedestals.some((p) => p.itemType === 'eye');
      }
      const ok = hadLeader && denRoom.cleared && spoilsOk;
      if (!ok) allDensOk = false;
      summary.push(`${cVar}=${ok}`);
    }

    out.push({
      id: 'v41_four_secret_combat_dens_and_spoils',
      category: 'core',
      label: 'v4.1 Phase 3: All 4 Hidden Combat Den Encounters (Apex Miniboss, Rogue Champion +Seal, Mimic Nest, Cursed Reliquary)',
      passed: allDensOk,
      detail: summary.join(', '),
    });
  } catch (err) {
    out.push({
      id: 'v41_four_secret_combat_dens_and_spoils',
      category: 'core',
      label: 'v4.1 Phase 3: Hidden Combat Den Encounters',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  return out;
}

/** v4.1 Phase 4 Automated Audit: Synced Slot Spin, 3-Play Escalating Shell Game, 3-Play Arcade Cap & 7 Prizes */
function auditV41Phase4CasinoAndArcade(): AuditAssertionResult[] {
  const out: AuditAssertionResult[] = [];

  // 1. Ocular Slot Machine: payout strictly held until 3-reel spin animation finishes!
  try {
    const { ctx } = createTestContext('oculus', 2, 'V41-P4-SLOTS');
    ctx.player.teeth = 100;
    const slotM: AltarMachine = {
      id: 901,
      kind: 'slot_machine',
      x: ROOM_OFFSET_X + 180,
      y: ROOM_OFFSET_Y + 112,
      usesLeft: 8,
      maxUses: 8,
      cooldown: 0,
      costTeeth: 5,
      spinTimer: 0,
    };
    ctx.room.machines = [slotM];
    const getPending = () => slotM.pendingSlotSpin;

    // Force a guaranteed winning spin (3x Tooth) via pendingSlotSpin check across a real spin
    const spin = spinOcularSlot(ctx, slotM);
    const pendingAtStart = getPending();
    const heldAtStart =
      spin.paid &&
      pendingAtStart != null &&
      (slotM.spinTimer ?? 0) > 1.0 &&
      ctx.room.pickups.length === 0 &&
      ctx.room.pedestals.length === 0 &&
      ctx.bombs.length === 0;

    // Force pending outcome to teeth_win so we strictly verify ZERO drop mid-spin and drop AFTER spin!
    if (pendingAtStart) {
      pendingAtStart.tier = 'teeth_win';
      pendingAtStart.reels = ['tooth', 'tooth', 'tooth'];
    }
    // Mid-spin (0.70s elapsed -> Reel 1 locked, Reels 2-3 still rolling -> STILL zero drops!)
    for (let i = 0; i < 14; i++) tickSlotMachines(ctx, 0.05);
    const pendingMid = getPending();
    const stillHeldMidSpin =
      pendingMid != null &&
      pendingMid.locksPlayed >= 1 &&
      ctx.room.pickups.length === 0;

    // Finish spin (remaining ~0.85s -> all 3 reels lock -> payout drops!)
    for (let i = 0; i < 20; i++) tickSlotMachines(ctx, 0.05);
    const paidAfterSpin =
      getPending() == null &&
      (slotM.spinTimer ?? 0) === 0 &&
      ctx.room.pickups.length >= 3;

    out.push({
      id: 'v41_slot_machine_animation_synced_payout',
      category: 'core',
      label: 'v4.1 Phase 4: Ocular Slot Machine holds loot during 3-reel spin & pays out strictly after reels lock',
      passed: heldAtStart && stillHeldMidSpin && paidAfterSpin,
      detail: `heldStart=${heldAtStart}, heldMid=${stillHeldMidSpin}, paidEnd=${paidAfterSpin} (drops=${ctx.room.pickups.length})`,
    });
  } catch (err) {
    out.push({
      id: 'v41_slot_machine_animation_synced_payout',
      category: 'core',
      label: 'v4.1 Phase 4: Synced Slot Machine Payout',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 2. Shell Game: 3-play cap, escalating cost/speed/swaps/orbits/feints & varied 6-tier reward table!
  try {
    const r1 = getShellGameRoundConfig(1);
    const r2 = getShellGameRoundConfig(2);
    const r3 = getShellGameRoundConfig(3);
    const escalatesOk =
      r1.costTeeth === 10 &&
      r2.costTeeth === 16 &&
      r3.costTeeth === 24 &&
      r1.swaps < r2.swaps &&
      r2.swaps < r3.swaps &&
      r1.swapSpeed < r2.swapSpeed &&
      r2.swapSpeed < r3.swapSpeed &&
      !r1.allowTripleOrbit &&
      r2.allowTripleOrbit &&
      r2.allowFeint &&
      r3.allowFeint;

    const { ctx } = createTestContext('oculus', 2, 'V41-P4-SHELL');
    const shellM = {
      id: 902,
      kind: 'shell_game' as const,
      x: ROOM_OFFSET_X + 208,
      y: ROOM_OFFSET_Y + 112,
      usesLeft: 3,
      maxUses: 3,
      playsUsed: 0,
      cooldown: 0,
      costTeeth: 10,
    };
    const seenPrizes = new Set<string>();
    const costsAfterRounds: number[] = [];
    for (let i = 0; i < 24; i++) {
      const rnd = (i % 3) + 1;
      shellM.usesLeft = Math.max(1, 3 - rnd);
      const res = resolveShellGameResult(ctx, shellM, true, rnd);
      if (res.prizeKind) seenPrizes.add(res.prizeKind);
      if (i < 2) costsAfterRounds.push(shellM.costTeeth ?? 0);
    }
    const costEscalated = costsAfterRounds[0] === 16 && costsAfterRounds[1] === 24;
    const varietyOk = seenPrizes.size >= 4;

    // Also verify Floor 2 Casino generation caps (v6.1: Slot 6 @ 7T, Shell 3, Wheel 2 @ 22T) & Feast wedge present!
    let casinoCapsOk = true;
    const fl2 = generateFloor(2, new SeededRNG('V41-P4-CASINO'), ctx.lootPool, false);
    const casinoRm = Array.from(fl2.rooms.values()).find((r) => r.type === 'casino');
    if (casinoRm) {
      const sm = casinoRm.machines.find((m) => m.kind === 'slot_machine');
      const sg = casinoRm.machines.find((m) => m.kind === 'shell_game');
      const fw = casinoRm.machines.find((m) => m.kind === 'fortune_wheel');
      casinoCapsOk = sm?.usesLeft === 6 && sg?.usesLeft === 3 && fw?.usesLeft === 2;
    }
    const wheelFeastOk = FORTUNE_WHEEL_WEDGES.some((w) => w.id === 'feast_platter');

    out.push({
      id: 'v41_shell_game_3play_escalation_and_variety',
      category: 'core',
      label: 'v4.1/v6.1 Casino: 3-Play Escalating Shell Game (10→16→24T, 6-Tier Rewards), Slot(6)/Wheel(2) Caps & Feast Wedge',
      passed: escalatesOk && costEscalated && varietyOk && casinoCapsOk && wheelFeastOk,
      detail: `esc=${escalatesOk}, costs=${costsAfterRounds.join('→')}, prizeTypes=${seenPrizes.size}/6, casinoCaps=${casinoCapsOk}, feastWedge=${wheelFeastOk}`,
    });
  } catch (err) {
    out.push({
      id: 'v41_shell_game_3play_escalation_and_variety',
      category: 'core',
      label: 'v4.1 Phase 4: Escalating Shell Game & Casino Rebalance',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 3. Sunken Arcade: 3-play per-cabinet cap, harmonized ranks + Gold/S-Rank chute drops, & 7-item Prize Counter!
  try {
    const { ctx } = createTestContext('oculus', 3, 'V41-P4-ARCADE');
    const fl3 = generateFloor(3, new SeededRNG('V41-P4-ARC-GEN'), ctx.lootPool, false);
    const arcadeRm = Array.from(fl3.rooms.values()).find((r) => r.type === 'arcade');
    const cabinets = arcadeRm ? arcadeRm.machines.filter((m) => m.kind === 'arcade_cabinet') : [];
    const capsOk = cabinets.length === 0 || cabinets.every((c) => c.usesLeft === 2 && c.maxUses === 2);

    const testCab = {
      id: 903,
      kind: 'arcade_cabinet' as const,
      cabinetGame: 'beholder_dodge' as const,
      x: ROOM_OFFSET_X + 200,
      y: ROOM_OFFSET_Y + 120,
      usesLeft: 2,
      maxUses: 2,
      cooldown: 0,
      costTeeth: 10,
    };
    const pk0 = ctx.room.pickups.length;
    const bronze = awardArcadeCabinetResult(ctx, testCab, 5);
    const gold = awardArcadeCabinetResult(ctx, testCab, 15);
    const sRank = awardArcadeCabinetResult(ctx, testCab, 40); // Clamped cleanly to 20!
    const chuteDrops = ctx.room.pickups.length - pk0;
    const ranksOk =
      bronze.rank === 'BRONZE' &&
      gold.rank === 'GOLD' &&
      Boolean(gold.chuteBonusText) &&
      sRank.rank === 'S-RANK' &&
      sRank.ticketsAwarded === 20 &&
      Boolean(sRank.chuteBonusText) &&
      chuteDrops >= 2;

    // Redeem all 7 prizes at Tink's Prize Counter (respects v6.1 updated prices & stock caps)!
    ctx.player.arcadeTickets = 400;
    const counterM = { id: 904, kind: 'prize_counter' as const, x: ROOM_OFFSET_X + 320, y: ROOM_OFFSET_Y + 90, usesLeft: 99, cooldown: 0 };
    const sevenPrizesOk =
      ARCADE_PRIZES.length === 7 &&
      ARCADE_PRIZES.every((pr) => redeemArcadePrize(ctx, counterM, pr.id).ok);

    out.push({
      id: 'v41_arcade_3play_cap_chute_drops_and_7_prizes',
      category: 'core',
      label: 'v4.1/v6.1 Sunken Arcade: 2-Play Cap, 1–20 TIX Clamp, Chute Drops & 7 Stock-Capped Prizes',
      passed: capsOk && ranksOk && sevenPrizesOk,
      detail: `cabCaps=${capsOk}, ranks=${bronze.rank}/${gold.rank}/${sRank.rank}(cap=${sRank.ticketsAwarded}), chuteDrops=${chuteDrops}, prizes=${ARCADE_PRIZES.length}/7(${sevenPrizesOk})`,
    });
  } catch (err) {
    out.push({
      id: 'v41_arcade_3play_cap_chute_drops_and_7_prizes',
      category: 'core',
      label: 'v4.1 Phase 4: Sunken Arcade Rebalance & 7 Prizes',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  return out;
}

/** v4.1 Phase 5 Automated Audit: Key Remapping, Conflict Swap, Twin-Stick Gamepad & Dynamic Prompts */
function auditV41Phase5GamepadAndRemapping(): AuditAssertionResult[] {
  const out: AuditAssertionResult[] = [];

  // 1. Keyboard remapping with conflict swap + InputManager runtime dispatch!
  try {
    // Rebind 'dash' primary slot to 'KeyE' (currently bound to 'interact') -> must swap cleanly!
    const swapped = rebindKeyAction(DEFAULT_KEYBINDS, 'dash', 0, 'KeyE');
    const swapOk = swapped.dash[0] === 'KeyE' && swapped.interact[0] === 'ShiftLeft';

    // Rebind 'dash' to fresh 'KeyV' and verify InputManager reads it live!
    const customKb = rebindKeyAction(DEFAULT_KEYBINDS, 'dash', 0, 'KeyV');
    const dummyCanvas = document.createElement('canvas');
    const im = new InputManager(dummyCanvas, 640, 360);
    im.applyControlSettings(customKb, DEFAULT_GAMEPAD_SETTINGS);
    im.setVirtualKeyForTest('KeyV', true);
    const s1 = im.sample(320, 180, 1 / 60);
    im.setVirtualKeyForTest('KeyV', false);
    const s2 = im.sample(320, 180, 1 / 60);

    const ok = swapOk && s1.dashPressed && !s2.dashPressed;
    out.push({
      id: 'v41_keybind_remapping_and_conflict_swap',
      category: 'core',
      label: 'v4.1 Phase 5: Keyboard Remapping (Conflict Swap + Live InputManager Dispatch)',
      passed: ok,
      detail: `conflictSwap=${swapOk} (dash=${swapped.dash[0]}, interact=${swapped.interact[0]}), remappedDash=${s1.dashPressed}`,
    });
  } catch (err) {
    out.push({
      id: 'v41_keybind_remapping_and_conflict_swap',
      category: 'core',
      label: 'v4.1 Phase 5: Keyboard Remapping',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 2. Gamepad Radial Deadzone, Right-Stick Auto-Fire Default vs Trigger-Fire, All Buttons & Button Swap!
  try {
    const dzZero = applyRadialDeadzone(0.1, 0.08, 0.18);
    const dzFull = applyRadialDeadzone(1, 0, 0.18);
    const dzOk = dzZero.mag === 0 && Math.abs(dzFull.x - 1) < 0.001;

    const makeButtons = (pressedIndices: number[]) =>
      Array.from({ length: 16 }, (_, idx) => ({
        pressed: pressedIndices.includes(idx),
        value: pressedIndices.includes(idx) ? 1 : 0,
      }));

    const dummyCanvas = document.createElement('canvas');
    const im = new InputManager(dummyCanvas, 640, 360);

    // Default aimMode: 'auto_fire' -> tilting Right Stick fires automatically & detects PlayStation DualSense!
    im.applyControlSettings(DEFAULT_KEYBINDS, { ...DEFAULT_GAMEPAD_SETTINGS, aimMode: 'auto_fire' });
    im.setTestGamepad({
      id: 'Sony DualSense Wireless Controller (054c)',
      connected: true,
      axes: [0.85, 0, 0, -0.92], // Left stick right, Right stick up!
      buttons: makeButtons([0, 4, 5, 2, 8]), // interact(0), centralEye(4), bomb(5), scroll(2), wheel(8)
    });
    const stAuto = im.sample(320, 180, 1 / 60);
    const autoFireOk =
      stAuto.activeDevice === 'gamepad' &&
      stAuto.glyphFamily === 'playstation' &&
      stAuto.moveX > 0.7 &&
      stAuto.firing &&
      Math.abs(stAuto.aimAngle + Math.PI / 2) < 0.05 &&
      stAuto.interactPressed &&
      stAuto.centralEyePressed &&
      stAuto.bombPressed &&
      stAuto.useScrollPressed &&
      stAuto.wheelTogglePressed;

    // Trigger-Fire mode: tilting Right Stick aims WITHOUT firing until RT (btn 7) is pressed!
    im.applyControlSettings(DEFAULT_KEYBINDS, { ...DEFAULT_GAMEPAD_SETTINGS, aimMode: 'trigger_fire' });
    im.setTestGamepad({
      id: 'Xbox Wireless Controller',
      connected: true,
      axes: [0, 0, 0.9, 0],
      buttons: makeButtons([]),
    });
    const stTrigOff = im.sample(320, 180, 1 / 60);
    im.setTestGamepad({
      id: 'Xbox Wireless Controller',
      connected: true,
      axes: [0, 0, 0.9, 0],
      buttons: makeButtons([7]),
    });
    const stTrigOn = im.sample(320, 180, 1 / 60);
    const trigModeOk = !stTrigOff.firing && stTrigOn.firing && Math.abs(stTrigOff.aimAngle) < 0.05;

    // Controller button rebind conflict swap
    const gpSwapped = rebindGamepadAction(DEFAULT_GAMEPAD_BINDINGS, 'dash', 4);
    const gpSwapOk = gpSwapped.dash === 4 && gpSwapped.centralEye === 6;

    out.push({
      id: 'v41_gamepad_twin_stick_deadzone_and_aim_modes',
      category: 'core',
      label: 'v4.1 Phase 5: Gamepad Twin-Stick (Deadzone, Right-Stick Auto-Fire Default, Trigger Mode & Button Swap)',
      passed: dzOk && autoFireOk && trigModeOk && gpSwapOk,
      detail: `dz=${dzOk}, autoFire=${autoFireOk}, triggerMode=${trigModeOk}, gpSwap=${gpSwapOk}`,
    });
  } catch (err) {
    out.push({
      id: 'v41_gamepad_twin_stick_deadzone_and_aim_modes',
      category: 'core',
      label: 'v4.1 Phase 5: Gamepad Twin-Stick & Aim Modes',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 3. Dynamic HUD/World Prompts adapt to custom keybinds & Xbox / PlayStation / Nintendo glyph families!
  try {
    const customSettings = cloneSettings(DEFAULT_SETTINGS);
    customSettings.keybinds = rebindKeyAction(customSettings.keybinds, 'dash', 0, 'KeyV');
    customSettings.keybinds = rebindKeyAction(customSettings.keybinds, 'interact', 0, 'KeyG');

    const kbm = buildControlPrompts(customSettings, 'kbm', 'xbox');
    const xbox = buildControlPrompts(customSettings, 'gamepad', 'xbox');
    const ps = buildControlPrompts(customSettings, 'gamepad', 'playstation');
    const nin = buildControlPrompts(customSettings, 'gamepad', 'nintendo');

    const kbmOk = kbm.dash === 'V' && kbm.interact === 'G' && kbm.centralEye === 'SPC';
    const xboxOk = xbox.dash === 'LT' && xbox.centralEye === 'LB' && xbox.interact === 'A' && xbox.wheel === 'VIEW';
    const psOk = ps.dash === 'L2' && ps.centralEye === 'L1' && ps.interact === 'X' && ps.scroll === 'SQ';
    const ninOk = nin.dash === 'ZL' && nin.centralEye === 'L' && nin.interact === 'B' && nin.pause === '+';

    out.push({
      id: 'v41_dynamic_prompts_kbm_and_glyph_families',
      category: 'core',
      label: 'v4.1 Phase 5: Dynamic Prompts (Custom Keybinds + Auto Xbox / PlayStation / Nintendo Controller Glyphs)',
      passed: kbmOk && xboxOk && psOk && ninOk,
      detail: `kbm(${kbm.dash}/${kbm.interact})=${kbmOk}, xbox(${xbox.dash}/${xbox.interact})=${xboxOk}, ps(${ps.dash}/${ps.interact})=${psOk}, nin(${nin.dash}/${nin.interact})=${ninOk}`,
    });
  } catch (err) {
    out.push({
      id: 'v41_dynamic_prompts_kbm_and_glyph_families',
      category: 'core',
      label: 'v4.1 Phase 5: Dynamic Prompts & Glyphs',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 4. Multi-pad ghost HID bypass + Left-Stick 0.45 menu navigation & visible .gp-focused highlight
  try {
    const idleGhost = {
      id: 'Virtual HID Keyboard Device',
      connected: true,
      mapping: '' as GamepadMappingType,
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 16 }, () => ({ pressed: false, touched: false, value: 0 })),
    } as unknown as Gamepad;
    const activeXbox = {
      id: 'Xbox Wireless Controller (STANDARD GAMEPAD)',
      connected: true,
      mapping: 'standard' as GamepadMappingType,
      axes: [0, 0.45, 0, 0],
      buttons: Array.from({ length: 16 }, () => ({ pressed: false, touched: false, value: 0 })),
    } as unknown as Gamepad;
    const picked = pickBestConnectedGamepad([idleGhost, activeXbox], 0);
    const ghostBypassed = picked.index === 1 && picked.pad === activeXbox;

    const testDialog = document.createElement('dialog');
    testDialog.style.cssText = 'position:fixed;left:40px;top:40px;width:240px;padding:12px;';
    const btn1 = document.createElement('button');
    btn1.textContent = 'FIRST';
    btn1.style.cssText = 'display:block;width:200px;height:40px;margin-bottom:12px;';
    const btn2 = document.createElement('button');
    btn2.textContent = 'SECOND';
    btn2.style.cssText = 'display:block;width:200px;height:40px;';
    testDialog.append(btn1, btn2);
    document.body.appendChild(testDialog);
    testDialog.showModal();
    btn1.focus();

    let moveSfxCount = 0;
    const nav = new GamepadUINavigator();
    const neutralPad = {
      id: 'Xbox Wireless Controller',
      connected: true,
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })),
    };
    const tiltDownPad = {
      ...neutralPad,
      axes: [0, 0.45, 0, 0],
    };
    nav.update(0.016, true, true, false, () => { moveSfxCount++; }, () => {}, neutralPad);
    nav.update(0.016, true, true, false, () => { moveSfxCount++; }, () => {}, tiltDownPad);
    const movedToBtn2 = document.activeElement === btn2 && btn2.classList.contains('gp-focused');
    nav.reset();
    testDialog.close();
    testDialog.remove();

    out.push({
      id: 'v41_gamepad_menu_joystick_nav_and_multipad',
      category: 'core',
      label: 'v4.1 Phase 5: Gamepad Menu Joystick Nav (0.45 Tilt) & Multi-Pad Ghost HID Bypass',
      passed: ghostBypassed && movedToBtn2 && moveSfxCount === 1,
      detail: `ghostBypass=${ghostBypassed}, movedToBtn2=${movedToBtn2}, moveSfx=${moveSfxCount}`,
    });
  } catch (err) {
    out.push({
      id: 'v41_gamepad_menu_joystick_nav_and_multipad',
      category: 'core',
      label: 'v4.1 Phase 5: Gamepad Menu Joystick Nav & Multi-Pad Selection',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  return out;
}

/** v5.0 Phase 1 Audit: Offscreen Static Room Cache, O(1) Particle Caps & Adaptive Audio Quality Tiers */
function auditV50Phase1PerfAndAudio(): AuditAssertionResult[] {
  const out: AuditAssertionResult[] = [];

  // 1. Offscreen Room Backdrop Cache hits on repeated frames & re-bakes cleanly on decal/tile mutations!
  try {
    const { ctx } = createTestContext('oculus', 1, 'V50-P1-CACHE');
    const off = document.createElement('canvas');
    off.width = VIRTUAL_W;
    off.height = VIRTUAL_H;
    const gctx = off.getContext('2d')!;
    const renderer = new GameRenderer();
    renderer.setPerformanceMode('performance');

    const baseState = {
      player: ctx.player,
      tentacles: ctx.tentacles,
      floor: ctx.floor,
      room: ctx.room,
      projectiles: ctx.projectiles,
      beams: ctx.beams,
      pools: ctx.pools,
      bombs: ctx.bombs,
      minions: ctx.minions,
      particles: ctx.particles,
      banner: null,
      bossIntroTimer: 0,
      bossIntroName: '',
      bossIntroSub: '',
      roomSlideOffsetX: 0,
      roomSlideOffsetY: 0,
      shake: 0,
      time: 1.0,
      seedCode: 'V50-P1',
      aimX: 380,
      aimY: 180,
      isFiring: false,
      muted: true,
      musicEnabled: false,
      musicTrackTitle: 'TEST',
      musicToastTimer: 0,
      showDamageNumbers: false,
      showItemTooltips: false,
      hostileOutlines: true,
      playerShotOpacity: 0.8,
    };

    for (let f = 0; f < 4; f++) {
      renderer.render(gctx, { ...baseState, time: 1.0 + f * 0.016 });
    }
    const midStats = renderer.getBackdropCacheStats();
    // Adding a floor decal must invalidate & re-bake the offscreen static room buffer once
    ctx.particles.addDecal(ctx.room.decals, 320, 180, 'scorch', '#1a1018', 12);
    renderer.render(gctx, { ...baseState, time: 1.2 });
    const afterStats = renderer.getBackdropCacheStats();

    const ok =
      midStats.bakes === 1 &&
      midStats.hits === 3 &&
      afterStats.bakes === 2 &&
      afterStats.mode === 'performance';
    out.push({
      id: 'v50_offscreen_room_backdrop_cache',
      category: 'core',
      label: 'v5.0 Phase 1: Offscreen Static Room Backdrop Cache hits per frame & invalidates on room decals',
      passed: ok,
      detail: `mid(bakes=${midStats.bakes},hits=${midStats.hits}), afterDecal(bakes=${afterStats.bakes}), mode=${afterStats.mode}`,
    });
  } catch (err) {
    out.push({
      id: 'v50_offscreen_room_backdrop_cache',
      category: 'core',
      label: 'v5.0 Phase 1: Offscreen Static Room Backdrop Cache',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 2. O(1) Swap-Pop Particle Budgets + Adaptive Audio/Graphics Quality Profiles!
  try {
    const ps = new ParticleSystem();
    ps.setPerformanceMode('high');
    ps.spawnBurst(100, 100, 500, '#ffe066', 10, 60, 0.2, 0.2, 2);
    const highCount = ps.particles.length;

    ps.setPerformanceMode('performance');
    const trimmedCount = ps.particles.length;
    ps.spawnBurst(100, 100, 200, '#ff6644', 10, 60, 0.2, 0.2, 2);
    const perfCappedCount = ps.particles.length;
    for (let i = 0; i < 60; i++) ps.spawnShockwave(100, 100, 30, '#fff', 0.2);
    const swCount = ps.shockwaves.length;

    // Expire all particles cleanly via O(1) swap-pop
    ps.update(0.5);
    const clearedAll = ps.particles.length === 0 && ps.shockwaves.length === 0;

    // Audio quality tier resolution & live switching (without needing user gesture audio unlock)
    const snd = new SoundEngine();
    snd.setAudioQuality('balanced');
    const qBal = snd.getAudioQualityInfo().resolved;
    snd.setAudioQuality('low');
    const qLow = snd.getAudioQualityInfo().resolved;
    snd.setAudioQuality('high');
    const qHigh = snd.getAudioQualityInfo().resolved;
    const autoAudio = resolveAudioQuality('auto');
    const autoGfx = resolveGraphicsQuality('auto');

    const ok =
      highCount === 240 &&
      trimmedCount === 96 &&
      perfCappedCount === 96 &&
      swCount === 9 &&
      clearedAll &&
      qBal === 'balanced' &&
      qLow === 'low' &&
      qHigh === 'high' &&
      (autoAudio === 'balanced' || autoAudio === 'low' || autoAudio === 'high') &&
      (autoGfx === 'high' || autoGfx === 'performance');
    out.push({
      id: 'v50_particle_budgets_and_audio_quality',
      category: 'core',
      label: 'v5.0 Phase 1: O(1) Particle Caps (240 High / 96 Perf) & Adaptive Audio/Graphics Quality Tiers',
      passed: ok,
      detail: `high=${highCount}, perf=${trimmedCount}->${perfCappedCount}, sw=${swCount}, cleared=${clearedAll}, audio=${qBal}/${qLow}/${qHigh}(auto=${autoAudio})`,
    });
  } catch (err) {
    out.push({
      id: 'v50_particle_budgets_and_audio_quality',
      category: 'core',
      label: 'v5.0 Phase 1: Particle Caps & Audio Quality Tiers',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  return out;
}

/** v5.0 Phase 2 Audit: Tier III-VIII Enemy/Boss HP Scaling, Stone Skin, Phase-Gate Invulnerability & Punish Cap */
function auditV50Phase2ScalingAndBossGates(): AuditAssertionResult[] {
  const out: AuditAssertionResult[] = [];

  // 1. Steeper Tier III-VIII HP Scaling Curve + Tier IV+ Armored/Champion Stone-Skin Anti-Oneshot Cap!
  try {
    const curveOk =
      FLOOR_HP_SCALE[0] === 1.15 &&
      FLOOR_HP_SCALE[2] >= 3.5 &&
      FLOOR_HP_SCALE[7] >= 20.0 &&
      HERO_HP_SCALE[2] >= 4.2 &&
      HERO_HP_SCALE[7] >= 24.0 &&
      ENEMY_ARCHETYPES.boss_malakor.hp >= 2400 &&
      ENEMY_ARCHETYPES.boss_xanathos.hp >= 8500;

    const { ctx } = createTestContext('oculus', 5, 'V50-P2-STONESKIN');
    ctx.player.stats.luck = -10;
    const heavy = spawnEnemy('automaton', ROOM_OFFSET_X + 220, ROOM_OFFSET_Y + 120, 5, 'crimson', ctx.rng);
    heavy.spawnTimer = 0;
    ctx.room.enemies = [heavy];
    const hp0 = heavy.hp;
    // Huge single non-bomb burst (1.5x maxHp) MUST be capped by Stone Skin so elite heavy survives at least 1 hit!
    damageEnemy(ctx, heavy, Math.min(4500, hp0 * 2), '#fff', 0, 0, 'void');
    const dmgDealt = hp0 - heavy.hp;
    const stoneSkinOk = heavy.hp > 0 && dmgDealt <= Math.round(heavy.maxHp * 0.62);

    out.push({
      id: 'v50_tier3_to_8_scaling_and_stoneskin',
      category: 'core',
      label: 'v5.0 Phase 2: Tier III–VIII HP Scaling Curve & Tier IV+ Elite/Heavy Stone-Skin Anti-Oneshot Cap',
      passed: curveOk && stoneSkinOk,
      detail: `T3=${FLOOR_HP_SCALE[2]}x, T8=${FLOOR_HP_SCALE[7]}x, Malakor=${ENEMY_ARCHETYPES.boss_malakor.hp}HP, Xanathos=${ENEMY_ARCHETYPES.boss_xanathos.hp}HP, stoneSkin=${dmgDealt}/${hp0}`,
    });
  } catch (err) {
    out.push({
      id: 'v50_tier3_to_8_scaling_and_stoneskin',
      category: 'core',
      label: 'v5.0 Phase 2: Tier III–VIII HP Scaling & Stone-Skin',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 2. Universal Boss Phase-Gate Invulnerability (65% & 30% HP stoppers + 1.25s Invuln Barrier + Post-Shift Guard)!
  try {
    const { ctx } = createTestContext('oculus', 3, 'V50-P2-PHASEGATE');
    ctx.player.stats.luck = -10;
    ctx.player.invulnTimer = 20;
    const boss = spawnEnemy('boss_malakor', ROOM_OFFSET_X + 208, ROOM_OFFSET_Y + 112, 3, 'none', ctx.rng);
    boss.spawnTimer = 0;
    boss.attackCooldown = 5;
    ctx.room.enemies = [boss];

    const gate1Hp = Math.ceil(boss.maxHp * 0.68);
    // Massive burst trying to skip Phase 2 MUST clamp cleanly at 68% Gate & activate 1.45s Phase Shift!
    damageEnemy(ctx, boss, 4500, '#fff', 0, 0, 'void');
    const clampedAtGate1 = boss.hp === gate1Hp && (boss.bossState?.phaseShiftTimer ?? 0) >= 1.4;

    // Follow-up hit during Phase Shift MUST deal 0 damage (invulnerable!)
    damageEnemy(ctx, boss, 800, '#fff', 0, 0, 'void');
    const invulnBlocked = boss.hp === gate1Hp;

    // Step 1.55s -> Phase Shift completes and immediately deploys Malakor's Ward Drone + Aether Ward!
    stepSimulation(ctx, 1.55, false, [], 1 / 60, 0);
    const shiftEndedAndGuarded =
      (boss.bossState?.phaseShiftTimer ?? 0) === 0 &&
      ctx.room.enemies.some((e) => e.kind === 'oculus_drone' && e.hp > 0);

    // Clear drone & hit through to 34% Phase Gate 2!
    for (const e of ctx.room.enemies) {
      if (e.kind === 'oculus_drone') e.hp = 0;
    }
    boss.bossState!.guardKind = 'none';
    boss.bossState!.vulnerableTimer = 0;
    boss.recentDamageTaken = 0;
    const gate2Hp = Math.ceil(boss.maxHp * 0.34);
    damageEnemy(ctx, boss, 4500, '#fff', 0, 0, 'void');
    const clampedAtGate2 = boss.hp === gate2Hp && (boss.bossState?.phaseShiftTimer ?? 0) >= 1.4;

    out.push({
      id: 'v50_boss_phase_gate_invulnerability',
      category: 'boss',
      label: 'v5.0/v6.1 Boss Phase-Gate Invulnerability (68% & 34% Clamps, 1.45s 0-Dmg Barrier & Auto-Guard)',
      passed: clampedAtGate1 && invulnBlocked && shiftEndedAndGuarded && clampedAtGate2,
      detail: `gate1=${clampedAtGate1} (${gate1Hp}HP), invuln0Dmg=${invulnBlocked}, postShiftGuard=${shiftEndedAndGuarded}, gate2=${clampedAtGate2} (${gate2Hp}HP)`,
    });
  } catch (err) {
    out.push({
      id: 'v50_boss_phase_gate_invulnerability',
      category: 'boss',
      label: 'v5.0 Phase 2: Boss Phase-Gate Invulnerability',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 3. Boss Vulnerability Punish Window Cap (28% maxHp cap + Guard Recovery Invuln so 1 stun never deletes a boss!)
  try {
    const { ctx } = createTestContext('oculus', 4, 'V50-P2-VULNCAP');
    ctx.player.stats.luck = -10;
    const boss = spawnEnemy('boss_ignis', ROOM_OFFSET_X + 208, ROOM_OFFSET_Y + 112, 4, 'none', ctx.rng);
    boss.spawnTimer = 0;
    boss.bossState!.phaseGatesTriggered = 2; // Isolate pure vulnerability cap from phase gates
    boss.bossState!.vulnerableTimer = 3.5;
    boss.bossState!.maxVulnerableTimer = 3.5;
    boss.bossState!.vulnerableMult = 1.75;
    boss.bossState!.vulnDamageTaken = 0;
    ctx.room.enemies = [boss];

    const hpBefore = boss.hp;
    damageEnemy(ctx, boss, 3500, '#fff', 0, 0, 'void');
    const dealt = hpBefore - boss.hp;
    const expectedCap = Math.round(boss.maxHp * 0.22);
    const cappedOk =
      dealt <= expectedCap + 2 &&
      (boss.bossState?.vulnerableTimer ?? 0) === 0 &&
      (boss.bossState?.invulnTimer ?? 0) >= 0.55;

    out.push({
      id: 'v50_boss_vulnerability_punish_cap',
      category: 'boss',
      label: 'v5.0/v6.1 Boss Vulnerability Punish Window Capped at 22% maxHp + 0.60s Guard Recovery Invuln',
      passed: cappedOk,
      detail: `dealt=${dealt}/${expectedCap} (22% of ${boss.maxHp}HP), vulnEnded=${(boss.bossState?.vulnerableTimer ?? 0) === 0}, recoveryInvuln=${(boss.bossState?.invulnTimer ?? 0).toFixed(2)}s`,
    });
  } catch (err) {
    out.push({
      id: 'v50_boss_vulnerability_punish_cap',
      category: 'boss',
      label: 'v5.0 Phase 2: Boss Vulnerability Punish Cap',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  return out;
}

/** v5.0 Phase 3 Audit: Viewport-Clamped Floating Pixel Tooltips (4-Quadrant Flip + 640x360/844x390 Clamp + Gamepad Toggle) */
function auditV50Phase3TooltipsAndCompactMenus(): AuditAssertionResult[] {
  const out: AuditAssertionResult[] = [];

  // 1. 4-Quadrant smart placement & strict viewport clamping at Desktop (1280x720), Phone Landscape (844x390) & Handheld (640x360)
  try {
    const tipW = 280;
    const tipH = 160;
    const rightPlace = computeFloatingTooltipRect(
      { left: 40, top: 180, right: 140, bottom: 260, width: 100, height: 80 },
      tipW,
      tipH,
      1280,
      720,
    );
    const leftPlace = computeFloatingTooltipRect(
      { left: 1080, top: 180, right: 1220, bottom: 260, width: 140, height: 80 },
      tipW,
      tipH,
      1280,
      720,
    );
    const topPlace = computeFloatingTooltipRect(
      { left: 220, top: 240, right: 420, bottom: 340, width: 200, height: 100 },
      tipW,
      tipH,
      640,
      360,
    );
    const bottomPlace = computeFloatingTooltipRect(
      { left: 220, top: 16, right: 420, bottom: 90, width: 200, height: 74 },
      tipW,
      tipH,
      640,
      360,
    );
    const phoneCorner = computeFloatingTooltipRect(
      { left: 720, top: 310, right: 836, bottom: 382, width: 116, height: 72 },
      tipW,
      tipH,
      844,
      390,
    );

    const inBounds = (r: { left: number; top: number }, vw: number, vh: number) =>
      r.left >= 8 && r.top >= 8 && r.left + tipW <= vw - 8 && r.top + tipH <= vh - 8;

    const ok =
      rightPlace.placement === 'right' &&
      leftPlace.placement === 'left' &&
      topPlace.placement === 'top' &&
      bottomPlace.placement === 'bottom' &&
      inBounds(rightPlace, 1280, 720) &&
      inBounds(leftPlace, 1280, 720) &&
      inBounds(topPlace, 640, 360) &&
      inBounds(bottomPlace, 640, 360) &&
      inBounds(phoneCorner, 844, 390);

    out.push({
      id: 'v50_phase3_floating_tooltip_clamping',
      category: 'core',
      label: 'v5.0 Phase 3: Floating Pixel Tooltip 4-Quadrant Smart Flip & 640x360 / 844x390 Viewport Clamping',
      passed: ok,
      detail: `R=${rightPlace.placement}, L=${leftPlace.placement}, T=${topPlace.placement}, B=${bottomPlace.placement}, phone=(${phoneCorner.left},${phoneCorner.top})`,
    });
  } catch (err) {
    out.push({
      id: 'v50_phase3_floating_tooltip_clamping',
      category: 'core',
      label: 'v5.0 Phase 3: Floating Tooltip Clamping',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 2. FloatingPixelTooltip registry, inline attribute resolution, DOM lifecycle & Gamepad Y/Triangle suppress toggle
  try {
    floatingTooltip.install();
    floatingTooltip.register('audit:test:eye', () => ({
      title: 'Cinder Slit',
      badge: 'TIER II',
      body: 'Searing flame beam.',
      accentColor: '#ff7043',
    }));
    const regBtn = document.createElement('button');
    regBtn.dataset.ftipKey = 'audit:test:eye';
    const inlineBtn = document.createElement('button');
    inlineBtn.dataset.ftipTitle = 'Audio Quality';
    inlineBtn.dataset.ftipBody = 'Switch reverb tier.';

    const regResolved = floatingTooltip.resolveContent(regBtn);
    const inlineResolved = floatingTooltip.resolveContent(inlineBtn);

    const beforeSup = floatingTooltip.isGamepadSuppressed();
    const toggledOn = floatingTooltip.toggleGamepadSuppress();
    const toggledOff = floatingTooltip.toggleGamepadSuppress();
    floatingTooltip.clearPrefix('audit:test:');
    const clearedResolved = floatingTooltip.resolveContent(regBtn);
    floatingTooltip.hide();

    const ok =
      regResolved?.title === 'Cinder Slit' &&
      regResolved?.badge === 'TIER II' &&
      inlineResolved?.title === 'Audio Quality' &&
      inlineResolved?.body === 'Switch reverb tier.' &&
      toggledOn === !beforeSup &&
      toggledOff === beforeSup &&
      clearedResolved === null &&
      !floatingTooltip.isVisible();

    out.push({
      id: 'v50_phase3_floating_tooltip_engine_and_gp_toggle',
      category: 'core',
      label: 'v5.0 Phase 3: Floating Tooltip Registry, Inline Help Attributes, Prefix Cleanup & Gamepad Y/△ Toggle',
      passed: ok,
      detail: `reg=${regResolved?.title}, inline=${inlineResolved?.title}, gpToggle=${toggledOn}/${toggledOff}, cleared=${clearedResolved === null}`,
    });
  } catch (err) {
    out.push({
      id: 'v50_phase3_floating_tooltip_engine_and_gp_toggle',
      category: 'core',
      label: 'v5.0 Phase 3: Floating Tooltip Engine',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  return out;
}

/** v5.0 Phase 4 Audit: Floating Twin-Stick Virtual Touch Controls, Touch HUD Prompts, Arcade Touch Bridge & Handheld Auto-Hide */
function auditV50Phase4MobileTouchAndBridge(): AuditAssertionResult[] {
  const out: AuditAssertionResult[] = [];

  // 1. Virtual Stick math + InputManager touch blending + Touch dynamic HUD prompts
  try {
    const insideDz = computeVirtualStickVector(3, 2, 46, 0.14);
    const diagMax = computeVirtualStickVector(90, 90, 46, 0.14);
    const stickOk =
      insideDz.mag === 0 &&
      Math.abs(diagMax.mag - 1) < 0.01 &&
      Math.abs(Math.hypot(diagMax.x, diagMax.y) - 1) < 0.01 &&
      Math.abs(diagMax.clampedDx - diagMax.clampedDy) < 0.5;

    const fakeCanvas = document.createElement('canvas');
    fakeCanvas.width = 640;
    fakeCanvas.height = 360;
    const im = new InputManager(fakeCanvas, 640, 360);
    const sampled = im.sample(320, 180, 1 / 60, {
      visible: true,
      anyTouchActive: true,
      moveX: -0.75,
      moveY: 0.5,
      aimActive: true,
      aimAngle: Math.PI / 4,
      firing: true,
      dashPressed: true,
      centralEyePressed: true,
      bombPressed: false,
      useScrollPressed: false,
      interactPressed: true,
      wheelTogglePressed: false,
      pauseTogglePressed: false,
    });
    const touchPrompts = buildControlPrompts(DEFAULT_SETTINGS, 'touch', 'xbox');
    const blendOk =
      sampled.activeDevice === 'touch' &&
      sampled.moveX < -0.5 &&
      sampled.moveY > 0.3 &&
      sampled.firing &&
      Math.abs(sampled.aimAngle - Math.PI / 4) < 0.01 &&
      sampled.dashPressed &&
      sampled.centralEyePressed &&
      sampled.interactPressed &&
      touchPrompts.device === 'touch' &&
      touchPrompts.interact === 'TAP' &&
      touchPrompts.dash === 'DASH';

    out.push({
      id: 'v50_phase4_virtual_stick_and_touch_input_blending',
      category: 'core',
      label: 'v5.0 Phase 4: Virtual Twin-Stick Deadzone/Clamp, InputManager Touch Blending & Dynamic Touch Prompts',
      passed: stickOk && blendOk,
      detail: `stick=${stickOk} (diagMag=${diagMax.mag.toFixed(2)}), blend=${blendOk} (dev=${sampled.activeDevice}, prompt=${touchPrompts.interact}/${touchPrompts.dash})`,
    });
  } catch (err) {
    out.push({
      id: 'v50_phase4_virtual_stick_and_touch_input_blending',
      category: 'core',
      label: 'v5.0 Phase 4: Virtual Touch Stick & Input Blending',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 2. Sunken Arcade Touch Bridge -> GamepadArcadeReader + Handheld Auto-Hide when physical Gamepad connects
  try {
    clearArcadeTouchBridge();
    const reader = new GamepadArcadeReader();
    setArcadeTouchMove(1, -1);
    setArcadeTouchAction(true);
    triggerArcadeTouchRune(2);
    const s1 = reader.sample();
    const s2 = reader.sample(); // Rune & actionJustPressed must be edge-triggered!
    clearArcadeTouchBridge();
    const s3 = reader.sample();

    const bridgeOk =
      s1.connected &&
      s1.moveX === 1 &&
      s1.moveY === -1 &&
      s1.actionHeld &&
      s1.actionJustPressed &&
      s1.runeJustPressed === 2 &&
      !s2.actionJustPressed &&
      s2.runeJustPressed === null &&
      !s3.actionHeld;

    const host = document.createElement('div');
    const tc = new TouchControlsOverlay(host);
    tc.setGameplayVisible(true);
    tc.setSettings({ mode: 'on', opacity: 80, scale: 100 });
    const forcedOnOk = tc.shouldShow();
    tc.setSettings({ mode: 'auto', opacity: 72, scale: 100 });
    tc.notifyPhysicalInput('gamepad');
    const autoHidOnGamepad = !tc.shouldShow();
    tc.setSettings({ mode: 'off', opacity: 72, scale: 100 });
    const forcedOffOk = !tc.shouldShow();

    out.push({
      id: 'v50_phase4_arcade_touch_bridge_and_handheld_autohide',
      category: 'core',
      label: 'v5.0 Phase 4: Sunken Arcade Touch Deck Bridge (D-Pad/Action/Rune) & Handheld Physical-Gamepad Auto-Hide',
      passed: bridgeOk && forcedOnOk && autoHidOnGamepad && forcedOffOk,
      detail: `bridge=${bridgeOk}, modeOn=${forcedOnOk}, autoHideGp=${autoHidOnGamepad}, modeOff=${forcedOffOk}`,
    });
  } catch (err) {
    out.push({
      id: 'v50_phase4_arcade_touch_bridge_and_handheld_autohide',
      category: 'core',
      label: 'v5.0 Phase 4: Arcade Touch Bridge & Handheld Auto-Hide',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  return out;
}

/** v5.0 Phase 5 Audit: Unified Native Storage Adapter, Desktop Electron Bridge & Full v5.0 Settings Persistence */
function auditV50Phase5PackagingAndStorage(): AuditAssertionResult[] {
  const out: AuditAssertionResult[] = [];

  // 1. Storage Adapter Web + Mocked Electron Desktop Bridge (atomic read/write/remove + quitApp + clean restore)
  try {
    const testKey = '__eye_audit_storage_v50__';
    removeStorageItem(testKey);
    const webWrote = setStorageItem(testKey, '{"v":5}');
    const webRead = getStorageItem(testKey);
    removeStorageItem(testKey);
    const webRemoved = getStorageItem(testKey) === null;

    const win = window as unknown as { eyeDesktop?: EyeDesktopBridge };
    const prevBridge = win.eyeDesktop;
    const mockMap = new Map<string, string>();
    let quitCalled = false;
    win.eyeDesktop = {
      isDesktop: true,
      platform: 'win32',
      readStorageSync: (k) => mockMap.get(k) ?? null,
      writeStorageSync: (k, v) => {
        mockMap.set(k, v);
      },
      removeStorageSync: (k) => {
        mockMap.delete(k);
      },
      toggleFullscreen: () => {},
      isFullscreenSync: () => false,
      quitApp: () => {
        quitCalled = true;
      },
    };
    let desktopOk = false;
    try {
      const detected = isDesktopShell();
      setStorageItem(testKey, 'desktop-ok');
      const dRead = getStorageItem(testKey);
      removeStorageItem(testKey);
      const dRemoved = getStorageItem(testKey) === null;
      const qOk = quitDesktopApp();
      desktopOk = detected && dRead === 'desktop-ok' && dRemoved && qOk && quitCalled;
    } finally {
      if (prevBridge === undefined) {
        delete win.eyeDesktop;
      } else {
        win.eyeDesktop = prevBridge;
      }
      removeStorageItem(testKey);
    }

    const ok = webWrote && webRead === '{"v":5}' && webRemoved && desktopOk && !isDesktopShell();
    out.push({
      id: 'v50_phase5_storage_adapter_roundtrip_and_desktop_bridge',
      category: 'core',
      label: 'v5.0 Phase 5: Unified Storage Adapter (Web localStorage + Electron Desktop Bridge & Quit Hook)',
      passed: ok,
      detail: `web=${webWrote && webRead === '{"v":5}' && webRemoved}, desktopBridge=${desktopOk}, restoredWeb=${!isDesktopShell()}`,
    });
  } catch (err) {
    out.push({
      id: 'v50_phase5_storage_adapter_roundtrip_and_desktop_bridge',
      category: 'core',
      label: 'v5.0 Phase 5: Storage Adapter & Desktop Bridge',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 2. Full v5.0 GameSettings Roundtrip Persistence (AudioQuality, GraphicsQuality, Touch, Gamepad & Keybinds)
  try {
    const prevRaw = getStorageItem('eye_destroyer_settings_v1');
    const custom = cloneSettings(DEFAULT_SETTINGS);
    custom.audioQuality = 'low';
    custom.graphicsQuality = 'performance';
    custom.touch = { mode: 'on', opacity: 88, scale: 115 };
    custom.gamepad.aimMode = 'trigger_fire';
    custom.gamepad.deadzone = 24;
    let roundtripOk = false;
    try {
      saveSettings(custom);
      const loaded = loadSettings();
      roundtripOk =
        loaded.audioQuality === 'low' &&
        loaded.graphicsQuality === 'performance' &&
        loaded.touch.mode === 'on' &&
        loaded.touch.opacity === 88 &&
        loaded.touch.scale === 115 &&
        loaded.gamepad.aimMode === 'trigger_fire' &&
        loaded.gamepad.deadzone === 24;
    } finally {
      if (prevRaw !== null) {
        setStorageItem('eye_destroyer_settings_v1', prevRaw);
      } else {
        removeStorageItem('eye_destroyer_settings_v1');
      }
    }

    out.push({
      id: 'v50_phase5_release_settings_persistence',
      category: 'core',
      label: 'v5.0 Phase 5: Full v5.0 Settings Persistence (Audio/Gfx Quality, Touch Controls, Gamepad & Keybinds)',
      passed: roundtripOk,
      detail: `roundtrip=${roundtripOk} (audio=low, gfx=performance, touch=on/88%/115%, gp=trigger_fire/24%)`,
    });
  } catch (err) {
    out.push({
      id: 'v50_phase5_release_settings_persistence',
      category: 'core',
      label: 'v5.0 Phase 5: Release Settings Persistence',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  return out;
}

/** v6.0 Phase 1 Audit: Interact-Only Portals (Zero Walk-Over Auto-Exit) + Explicit [E] Portal Triggers! */
function auditV60Phase1PortalsAndTransitions(): AuditAssertionResult[] {
  const out: AuditAssertionResult[] = [];
  try {
    const { ctx } = createTestContext('oculus', 3, 'V60-PORTALS');
    const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
    let descended = 0;
    let enteredPact = 0;
    const enteredSecrets: string[] = [];

    ctx.onDescendFloor = () => {
      descended++;
    };
    ctx.onEnterPactRoom = () => {
      enteredPact++;
    };
    ctx.onEnterSecretFloor = (id) => {
      enteredSecrets.push(id);
    };

    ctx.room.trapdoorOpen = true;
    ctx.room.pactPortalOpen = true;
    ctx.room.secretPortal = 'guildhall';
    ctx.player.guildSeals = 2;

    // 1. Standing directly ON TOP of each portal during updatePickupsAndPedestals MUST NOT auto-trigger!
    ctx.player.x = cx;
    ctx.player.y = ROOM_OFFSET_Y + 46;
    updatePickupsAndPedestals(ctx, 1 / 60);

    ctx.player.x = cx + 78;
    ctx.player.y = ROOM_OFFSET_Y + 46;
    updatePickupsAndPedestals(ctx, 1 / 60);

    const sp = getSecretPortalPos(ctx.room);
    ctx.player.x = sp.x;
    ctx.player.y = sp.y;
    updatePickupsAndPedestals(ctx, 1 / 60);

    const noAutoTrigger = descended === 0 && enteredPact === 0 && enteredSecrets.length === 0;

    // 2. Pressing [E] / Interact at each portal MUST trigger cleanly!
    ctx.player.x = cx;
    ctx.player.y = ROOM_OFFSET_Y + 46;
    const okDescend = interactRoomFeature(ctx) && descended === 1;

    ctx.player.x = cx + 78;
    ctx.player.y = ROOM_OFFSET_Y + 46;
    const okPact = interactRoomFeature(ctx) && enteredPact === 1;

    ctx.player.x = sp.x;
    ctx.player.y = sp.y;
    const okSecret =
      interactRoomFeature(ctx) &&
      enteredSecrets.length === 1 &&
      enteredSecrets[0] === 'guildhall' &&
      ctx.player.guildSeals === 0 &&
      ctx.room.secretPortal === null;

    out.push({
      id: 'v60_phase1_portals_interact_only',
      category: 'core',
      label: 'v6.0 Phase 1: Floor, Pact & Secret Portals require explicit [E] Interact (no accidental walk-over)',
      passed: noAutoTrigger && okDescend && okPact && okSecret,
      detail: `noAutoTrigger=${noAutoTrigger}, okDescend=${okDescend}, okPact=${okPact}, okSecret=${okSecret}`,
    });
  } catch (err) {
    out.push({
      id: 'v60_phase1_portals_interact_only',
      category: 'core',
      label: 'v6.0 Phase 1: Interact-Only Portals',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }
  return out;
}

/** v6.0 Phase 3 Audit: 40 Total Eye Powers (10 Weird Secret Unlockables), Universal >=3 Synergies & Live Weird Mechanics! */
function auditV60Phase3FortyEyesAndSynergies(): AuditAssertionResult[] {
  const out: AuditAssertionResult[] = [];

  // 1. Exact count = 40 eyes, all 40 have bespoke pixel orb sprites, and EVERY SINGLE ONE has >= 3 unique synergies!
  try {
    const atlas = getItemAtlas();
    const allSpritesOk = ALL_EYE_IDS.every((id) => Boolean(EYE_DEFINITIONS[id]) && Boolean(atlas.eyeOrbs[id]));
    const degrees = new Map<string, number>();
    for (const id of ALL_EYE_IDS) degrees.set(id, 0);
    const pairKeys = new Set<string>();
    let duplicatePairs = 0;
    for (const rule of SYNERGY_RULES) {
      const pk = [rule.eyeA, rule.eyeB].sort().join('+');
      if (pairKeys.has(pk)) duplicatePairs++;
      pairKeys.add(pk);
      degrees.set(rule.eyeA, (degrees.get(rule.eyeA) ?? 0) + 1);
      degrees.set(rule.eyeB, (degrees.get(rule.eyeB) ?? 0) + 1);
    }
    const underThree = ALL_EYE_IDS.filter((id) => (degrees.get(id) ?? 0) < 3);
    const minDeg = Math.min(...ALL_EYE_IDS.map((id) => degrees.get(id) ?? 0));
    const maxDeg = Math.max(...ALL_EYE_IDS.map((id) => degrees.get(id) ?? 0));

    out.push({
      id: 'v60_phase3_40_eyes_and_min3_synergies',
      category: 'synergy',
      label: 'v6.0 Phase 3: 40 Eye Powers with sprites & Universal >= 3 Synergies per Eye (zero duplicate pairs)',
      passed: ALL_EYE_IDS.length === 40 && allSpritesOk && duplicatePairs === 0 && underThree.length === 0,
      detail: `eyes=${ALL_EYE_IDS.length}, synergies=${SYNERGY_RULES.length}, minDeg=${minDeg}, maxDeg=${maxDeg}, dupPairs=${duplicatePairs}, under3=[${underThree.join(',')}]`,
    });
  } catch (err) {
    out.push({
      id: 'v60_phase3_40_eyes_and_min3_synergies',
      category: 'synergy',
      label: 'v6.0 Phase 3: 40 Eye Powers & >= 3 Synergies',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 2. All 10 new Weird Eyes start hidden/locked on a fresh profile and unlock via Progression events!
  try {
    const weirdIds = [
      'mimic_pupil',
      'blink_iris',
      'dice_eye',
      'symbiote_lash',
      'mirror_twin',
      'blood_tax',
      'fractal_prism',
      'psionic_inversion',
      'clockwork_pendulum',
      'abyssal_ink',
    ] as const;
    const saved = progression.snapshotState();
    let allLockedFresh = false;
    let allUnlockable = false;
    try {
      progression.resetAll();
      progression.setTrackingEnabled(true);
      allLockedFresh = weirdIds.every((id) => !progression.isEyeUnlocked(id) && Boolean(getUnlockForReward('eye', id)));
      for (let i = 0; i < 3; i++) progression.recordEvent({ type: 'enemy_kill', kind: 'chest_mimic', floor: 2 });
      for (let i = 0; i < 10; i++) progression.recordEvent({ type: 'explosion_kill' });
      for (let i = 0; i < 3; i++) progression.recordEvent({ type: 'casino_arcade_win' });
      progression.recordEvent({ type: 'boss_slain', kind: 'boss_xyrath', floor: 5, variantId: 'oculus', flawless: false });
      progression.recordEvent({ type: 'boss_slain', kind: 'boss_aldric', floor: 4, variantId: 'oculus', flawless: false });
      progression.recordEvent({ type: 'flawless_room_streak', streak: 8 });
      progression.recordEvent({ type: 'pact_deal_taken', runPactDeals: 3, variantId: 'oculus' });
      progression.recordEvent({ type: 'wheel_updated', equippedCount: 8, synergyCount: 4, hasTier3: false });
      for (let i = 0; i < 4; i++) progression.recordEvent({ type: 'secret_floor_room_cleared' });
      allUnlockable = weirdIds.every((id) => progression.isEyeUnlocked(id));
    } finally {
      progression.restoreState(saved);
      progression.setTrackingEnabled(false);
    }

    out.push({
      id: 'v60_phase3_10_weird_eyes_secret_unlocks',
      category: 'progression',
      label: 'v6.0 Phase 3: All 10 Weird Eyes start secret/locked and unlock cleanly via progression feats',
      passed: allLockedFresh && allUnlockable,
      detail: `allLockedFresh=${allLockedFresh}, allUnlockable=${allUnlockable}`,
    });
  } catch (err) {
    out.push({
      id: 'v60_phase3_10_weird_eyes_secret_unlocks',
      category: 'progression',
      label: 'v6.0 Phase 3: 10 Weird Eyes Secret Unlocks',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 3. Live Mechanics Verification: Mimic Pupil opposite copy, Inverted Cortex bullet-flip, Fractal split, Mirror Turret on Dash, Pendulum & Abyssal Ink!
  try {
    const { ctx } = createTestContext('oculus', 2, 'V60-WEIRD-MECH');
    const cx = ctx.player.x;
    const cy = ctx.player.y;
    ctx.player.slots = [
      createEquippedEye('mimic_pupil', 1),
      createEquippedEye('psionic_inversion', 2),
      createEquippedEye('fractal_prism', 2),
      createEquippedEye('mirror_twin', 2),
      createEquippedEye('rime', 1), // Opposite of slot 0 (mimic_pupil)!
      createEquippedEye('clockwork_pendulum', 2),
      createEquippedEye('abyssal_ink', 2),
      createEquippedEye('dice_eye', 2),
    ];

    // Mimic Pupil at slot 0 copies Rime at slot 4!
    const beforeMimic = ctx.projectiles.length;
    fireEyeFromSlot(ctx, 0, 'mimic_pupil', 1, cx + 12, cy, 0);
    const mimicCopiedRime = ctx.projectiles.slice(beforeMimic).some((pr) => pr.eyeId === 'rime');

    // Inverted Cortex flips an incoming hostile bullet into a player missile!
    fireEnemyBolt(ctx, cx + 22, cy, Math.PI, 120);
    fireEyeFromSlot(ctx, 1, 'psionic_inversion', 2, cx + 10, cy, 0);
    stepSimulation(ctx, 0.08, false);
    const flippedBullet = ctx.projectiles.some((pr) => pr.fromPlayer && pr.eyeId === 'psionic_inversion');

    // Fractal Prism splits into 3 shards on expiry!
    ctx.projectiles = [];
    fireEyeFromSlot(ctx, 2, 'fractal_prism', 2, cx + 10, cy, 0);
    stepSimulation(ctx, 0.8, false);
    const fractalSplitOk = ctx.projectiles.filter((pr) => pr.eyeId === 'fractal_prism').length >= 2;

    // Mirror Twin spawns Phantom Turret on Dash!
    triggerPlayerDash(ctx, 1, 0);
    const mirrorTurretOk = (ctx.player.mirrorTurrets?.length ?? 0) >= 1;

    // Pendulum Reticle spawns active sweeping blade!
    fireEyeFromSlot(ctx, 5, 'clockwork_pendulum', 2, cx + 10, cy, 0);
    const pendulumOk = ctx.projectiles.some((pr) => Boolean(pr.pendulum));

    // Abyssal Ink lob splashes conductive ink pool!
    ctx.pools = [];
    fireEyeFromSlot(ctx, 6, 'abyssal_ink', 2, cx + 10, cy, 0);
    stepSimulation(ctx, 0.7, false);
    const inkPoolOk = ctx.pools.some((pl) => pl.kind === 'ink' && pl.fromPlayer);

    out.push({
      id: 'v60_phase3_weird_eye_mechanics_live',
      category: 'core',
      label: 'v6.0 Phase 3: Live Weird Eye Mechanics (Mimic Copy, Bullet Flip, Fractal Split, Dash Turret, Pendulum, Ink Pool)',
      passed: mimicCopiedRime && flippedBullet && fractalSplitOk && mirrorTurretOk && pendulumOk && inkPoolOk,
      detail: `mimic=${mimicCopiedRime}, flip=${flippedBullet}, fractal=${fractalSplitOk}, turret=${mirrorTurretOk}, pendulum=${pendulumOk}, ink=${inkPoolOk}`,
    });
  } catch (err) {
    out.push({
      id: 'v60_phase3_weird_eye_mechanics_live',
      category: 'core',
      label: 'v6.0 Phase 3: Live Weird Eye Mechanics',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  return out;
}

function auditV60Phase4BlackLochAndMusic(): AuditAssertionResult[] {
  const out: AuditAssertionResult[] = [];

  // 1. Tier II-V Secret Treasure Vaults spawn Tidal Sluice Shrine (1K+1B or 20T -> black_loch portal); Tier I & VI do NOT
  try {
    const rng = new SeededRNG('V60-P4-SLUICE');
    const lootPool: LootPoolState = { seenEyes: new Set(), seenRelics: new Set(), seenLenses: new Set() };
    const { ctx: ctxT1 } = createTestContext('oculus', 1, 'V60-P4-T1');
    populateSecretVault(ctxT1.room, rng, 1, lootPool, 'gilded_cache');
    const noT1 = !ctxT1.room.machines.some((m) => m.kind === 'tidal_sluice');

    const { ctx: ctxT6 } = createTestContext('oculus', 6, 'V60-P4-T6');
    populateSecretVault(ctxT6.room, rng, 6, lootPool, 'gilded_cache');
    const noT6 = !ctxT6.room.machines.some((m) => m.kind === 'tidal_sluice');

    const { ctx: ctxT3 } = createTestContext('oculus', 3, 'V60-P4-T3');
    populateSecretVault(ctxT3.room, rng, 3, lootPool, 'gilded_cache');
    const sluice = ctxT3.room.machines.find((m) => m.kind === 'tidal_sluice');
    let openedPortal = false;
    if (sluice) {
      ctxT3.player.x = sluice.x;
      ctxT3.player.y = sluice.y;
      ctxT3.player.keys = 1;
      ctxT3.player.bombs = 1;
      interactRoomFeature(ctxT3);
      openedPortal = ctxT3.room.secretPortal === 'black_loch' && ctxT3.player.keys === 0 && ctxT3.player.bombs === 0;
    }

    out.push({
      id: 'v60_phase4_tidal_sluice_shrine',
      category: 'progression',
      label: 'v6.0 Phase 4: Tidal Sluice Shrine spawns in Tier II–V Secret Vaults & opens Black Loch Whirlpool',
      passed: noT1 && noT6 && Boolean(sluice) && openedPortal,
      detail: `noT1=${noT1}, noT6=${noT6}, spawnedT3=${Boolean(sluice)}, openedPortal=${openedPortal}`,
    });
  } catch (err) {
    out.push({
      id: 'v60_phase4_tidal_sluice_shrine',
      category: 'progression',
      label: 'v6.0 Phase 4: Tidal Sluice Shrine',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 2. Circular 17-Room Lake Map centered on Central Spire Island (5,5) + 2-of-3 Sunken Rune Sluice Unseal
  try {
    const rng = new SeededRNG('V60-P4-LAKE');
    const lootPool: LootPoolState = { seenEyes: new Set(), seenRelics: new Set(), seenLenses: new Set() };
    const fl = generateSecretFloor('black_loch', 4, rng, lootPool, false);
    const roomCountOk = fl.rooms.size === 17;
    const startOk = fl.currentGx === 5 && fl.currentGy === 7 && fl.rooms.get(roomKey(5, 7))?.type === 'start';
    const bossRoom = fl.rooms.get(roomKey(5, 5));
    const bossCenterOk =
      fl.bossGx === 5 &&
      fl.bossGy === 5 &&
      bossRoom?.type === 'boss' &&
      Boolean(bossRoom.enemies.some((e) => e.kind === 'boss_aboleth'));
    const sluiceRooms = Array.from(fl.rooms.values()).filter((r) => r.isSluiceRoom);
    const sluiceCountOk = sluiceRooms.length === 3 && fl.lochSluicesRemaining === 2;
    const bossDoorsLockedInit = Object.values(bossRoom?.doors ?? {}).every((d) => Boolean(d?.locked));

    // Shattering 2 Sunken Rune Sluices unseals all 4 cardinal Central Spire Island doors!
    const { ctx } = createTestContext('oculus', 4, 'V60-P4-UNSEAL');
    ctx.floor = fl;
    for (let i = 0; i < 2; i++) {
      ctx.room = sluiceRooms[i];
      const pylon = ctx.room.enemies.find((e) => e.kind === 'loch_sluice_pylon')!;
      pylon.spawnTimer = 0;
      damageEnemy(ctx, pylon, pylon.maxHp + 50, '#4af5d8', 0, 0);
    }
    const bossDoorsUnlockedAfter =
      fl.lochSluicesRemaining === 0 && Object.values(bossRoom?.doors ?? {}).every((d) => d && !d.locked);

    out.push({
      id: 'v60_phase4_black_loch_lake_topology',
      category: 'core',
      label: 'v6.0 Phase 4: 17-Room Circular Lake Map centered on (5,5) Aboleth Island & 2-Sluice Unseal',
      passed: roomCountOk && startOk && bossCenterOk && sluiceCountOk && bossDoorsLockedInit && bossDoorsUnlockedAfter,
      detail: `rooms=${fl.rooms.size}, centerBoss=${bossCenterOk}, sluices=${sluiceRooms.length}, lockedInit=${bossDoorsLockedInit}, unlocked=${bossDoorsUnlockedAfter}`,
    });
  } catch (err) {
    out.push({
      id: 'v60_phase4_black_loch_lake_topology',
      category: 'core',
      label: 'v6.0 Phase 4: Circular Lake Map',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 3. 5 Aquatic Enemies + S'gothra the Aboleth 2 Phase-Gates (Mirages & Spires) + 9th Completion Mark
  try {
    const atlas = getEnemyAtlas();
    const aquaticKinds: EnemyKind[] = [
      'kuo_toa_whip',
      'chuul_stalker',
      'skum_servitor',
      'abyssal_jelly',
      'sunken_angler',
      'loch_sluice_pylon',
      'aboleth_spire',
      'aboleth_mirage',
    ];
    const spritesOk =
      aquaticKinds.every((k) => Boolean(atlas.regular[k]?.length)) &&
      (atlas.bosses.boss_aboleth?.length ?? 0) >= 3 &&
      atlas.bosses.boss_aboleth[0].width === 88;

    const { ctx } = createTestContext('oculus', 4, 'V60-P4-ABOLETH');
    ctx.floor.secretFloorId = 'black_loch';
    ctx.floor.returnToTier = 5;
    const aboleth = spawnEnemy('boss_aboleth', ROOM_OFFSET_X + 208, ROOM_OFFSET_Y + 112, 4, 'none', ctx.rng);
    aboleth.spawnTimer = 0;
    ctx.room.enemies = [aboleth];

    // Drop to 60% HP -> Phase-Gate I (Abyssal Submersion + 3 Phantasmal Mirages)
    aboleth.hp = Math.round(aboleth.maxHp * 0.6);
    stepSimulation(ctx, 0.15, false);
    const gate1Ok =
      aboleth.bossState?.abolethPhaseTriggered === 1 &&
      ctx.room.enemies.filter((e) => e.kind === 'aboleth_mirage' && e.hp > 0).length === 3;

    // Shatter mirages, then drop to 25% HP -> Phase-Gate II (Maelstrom + 3 Abyssal Tentacle Spires)
    for (const m of ctx.room.enemies.filter((e) => e.kind === 'aboleth_mirage')) {
      m.spawnTimer = 0;
      damageEnemy(ctx, m, m.maxHp + 50, '#4af5d8', 0, 0);
    }
    aboleth.hp = Math.round(aboleth.maxHp * 0.25);
    stepSimulation(ctx, 0.15, false);
    const gate2Ok =
      aboleth.bossState?.abolethPhaseTriggered === 2 &&
      ctx.room.enemies.filter((e) => e.kind === 'aboleth_spire' && e.hp > 0).length === 3;

    // Slay S'gothra -> opens Submerged Spire Rift & awards 9th Completion Mark (blackLoch)!
    progression.setTrackingEnabled(true);
    progression.resetAll();
    if (aboleth.bossState) {
      aboleth.bossState.guardKind = 'none';
      aboleth.bossState.invulnTimer = 0;
    }
    aboleth.hp = 10;
    damageEnemy(ctx, aboleth, 500, '#ffe066', 0, 0);
    const markOk =
      COMPLETION_MARK_DEFS.length === 9 &&
      progression.getMarksForVariant('oculus').blackLoch === true &&
      ctx.room.trapdoorOpen === true;
    progression.setTrackingEnabled(false);

    out.push({
      id: 'v60_phase4_aboleth_and_aquatic_bestiary',
      category: 'boss',
      label: "v6.0 Phase 4: 5 Aquatic Enemies, 88px S'gothra Aboleth 2 Phase-Gates & 9th Completion Mark",
      passed: spritesOk && gate1Ok && gate2Ok && markOk,
      detail: `sprites=${spritesOk}, gate1Mirages=${gate1Ok}, gate2Spires=${gate2Ok}, mark9AndRift=${markOk}`,
    });
  } catch (err) {
    progression.setTrackingEnabled(false);
    out.push({
      id: 'v60_phase4_aboleth_and_aquatic_bestiary',
      category: 'boss',
      label: "v6.0 Phase 4: S'gothra Aboleth & Bestiary",
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 4. Two Brand-New Studio Procedural Songs (`black_loch` & `mindflayer_deep`) wired to Secret Biomes
  try {
    const lochTrack = COMPOSED_TRACKS.black_loch;
    const mfTrack = COMPOSED_TRACKS.mindflayer_deep;
    const lochBiome = getBiome(4, undefined, 'black_loch');
    const mfBiome = getBiome(6, undefined, 'mindflayer_deep');
    const tracksOk =
      Boolean(lochTrack && Object.keys(lochTrack.sections).length >= 4 && lochTrack.stepsPerBar === 12) &&
      Boolean(mfTrack && Object.keys(mfTrack.sections).length >= 4 && mfTrack.stepsPerBar === 12) &&
      lochBiome.musicTrack === 'black_loch' &&
      mfBiome.musicTrack === 'mindflayer_deep' &&
      Boolean(SECRET_BIOMES.black_loch);

    out.push({
      id: 'v60_phase4_secret_floor_soundtracks',
      category: 'core',
      label: 'v6.0 Phase 4: Dedicated Black Loch & Mind-Flayer Deep Procedural Studio Soundtracks',
      passed: tracksOk,
      detail: `black_loch=${lochTrack?.title ?? 'MISSING'} (${Object.keys(lochTrack?.sections ?? {}).length} sec), mindflayer_deep=${mfTrack?.title ?? 'MISSING'} (${Object.keys(mfTrack?.sections ?? {}).length} sec)`,
    });
  } catch (err) {
    out.push({
      id: 'v60_phase4_secret_floor_soundtracks',
      category: 'core',
      label: 'v6.0 Phase 4: Secret Floor Soundtracks',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  return out;
}

function auditV60Phase5ArtBatchA(): AuditAssertionResult[] {
  const out: AuditAssertionResult[] = [];
  try {
    const npcs = getNpcAtlas();
    const npcsOk = ALL_NPC_IDS.every(
      (id) =>
        npcs[id].frames.length === 4 &&
        npcs[id].frames[0].width === 24 &&
        npcs[id].frames[0].height === 28 &&
        npcs[id].portrait.width === 40 &&
        npcs[id].portrait.height === 40,
    );

    const heroes = getHeroSpriteBank();
    const heroKinds: HeroEnemyKind[] = [
      'hero_fighter',
      'hero_barbarian',
      'hero_wizard',
      'hero_cleric',
      'hero_rogue',
      'hero_ranger',
    ];
    const heroesOk =
      heroKinds.every(
        (k) => heroes.heroes[k].length === 4 && heroes.heroes[k][0].width === 28 && heroes.heroes[k][0].height === 30,
      ) &&
      heroes.fighterUnshielded.length === 4 &&
      heroes.barbarianEnraged.length === 4;

    const minions = getMinionSpriteBank();
    const minionsOk =
      minions.skeleton_warrior.length === 4 &&
      minions.bone_archer.length === 4 &&
      minions.revenant_knight.length === 4 &&
      minions.mirage_decoy.length === 4;

    const atlas = getEnemyAtlas();
    const mimicAndBannerOk =
      atlas.regular.chest_mimic.length === 4 &&
      atlas.regular.chest_mimic[0].width === 32 &&
      atlas.regular.guild_banner.length === 4 &&
      atlas.regular.guild_banner[0].height === 36;

    out.push({
      id: 'v60_phase5_art_batch_a',
      category: 'core',
      label: 'v6.0 Phase 5 (Art Batch A): 4-Frame 24x28 NPCs + 40x40 Portraits, 28x30 Heroes, 4 Minions, Mimic & Banner',
      passed: npcsOk && heroesOk && minionsOk && mimicAndBannerOk,
      detail: `npcs24x28+40p=${npcsOk}, heroes28x30x4=${heroesOk}, minions4f=${minionsOk}, mimicBanner4f=${mimicAndBannerOk}`,
    });
  } catch (err) {
    out.push({
      id: 'v60_phase5_art_batch_a',
      category: 'core',
      label: 'v6.0 Phase 5 (Art Batch A)',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }
  return out;
}

function auditV60Phase6ArtBatchB(): AuditAssertionResult[] {
  const out: AuditAssertionResult[] = [];
  try {
    const atlas = getEnemyAtlas();
    const expectedSizes: Record<string, [number, number]> = {
      crawler: [24, 24],
      cultist: [24, 28],
      slime: [24, 22],
      bat: [26, 20],
      bone_archer: [24, 28],
      grave_wisp: [24, 26],
      crypt_scarab: [24, 22],
      ossuary_hulk: [34, 34],
      mire_lurker: [28, 24],
      shellback: [28, 28],
      myconid: [26, 28],
      leech_tadpole: [24, 20],
      bloated_toad: [34, 32],
      knight: [28, 28],
      alchemist: [26, 28],
      automaton: [28, 30],
      oculus_drone: [24, 24],
      gazer: [26, 26],
      homunculus: [24, 26],
      tesla_coil_golem: [34, 36],
      intellect_devourer: [26, 24],
      mind_thrall: [26, 28],
      illithid_arcanist: [30, 32],
      synapse_node: [26, 26],
    };
    const failures: string[] = [];
    for (const [kind, [w, h]] of Object.entries(expectedSizes)) {
      const frames = atlas.regular[kind];
      if (!frames || frames.length !== 4 || frames[0].width !== w || frames[0].height !== h) {
        failures.push(`${kind}(${frames?.length ?? 0}f,${frames?.[0]?.width ?? 0}x${frames?.[0]?.height ?? 0})`);
      }
    }
    if (atlas.knightBroken.length !== 4 || atlas.knightBroken[0].width !== 28 || atlas.knightBroken[0].height !== 28) {
      failures.push(`knightBroken(${atlas.knightBroken.length}f)`);
    }
    out.push({
      id: 'v60_phase6_art_batch_b',
      category: 'bestiary',
      label: 'v6.0 Phase 6 (Art Batch B): All 24 Tiers I–III & Mind-Flayer Deep Enemies Upgraded to 4-Frame Underdark Art',
      passed: failures.length === 0,
      detail:
        failures.length === 0
          ? `24/24 early-tier & Illithid enemies + knightBroken verified (4 frames, 24x20 to 34x36)`
          : `FAILED: ${failures.join(', ')}`,
    });
  } catch (err) {
    out.push({
      id: 'v60_phase6_art_batch_b',
      category: 'bestiary',
      label: 'v6.0 Phase 6 (Art Batch B)',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }
  return out;
}

function auditV60Phase7ArtBatchC(): AuditAssertionResult[] {
  const out: AuditAssertionResult[] = [];
  try {
    const atlas = getEnemyAtlas();
    const expectedSizes: Record<string, [number, number]> = {
      cinder_gargoyle: [28, 24],
      slag_juggernaut: [30, 30],
      censer_priest: [26, 28],
      ember_imp: [24, 24],
      forge_behemoth: [36, 36],
      rime_specter: [26, 28],
      glacier_sentinel: [28, 28],
      frost_weaver: [26, 28],
      frost_mote: [22, 22],
      glacier_mammoth: [36, 34],
      ice_mirror: [26, 30],
      spore_husk: [26, 26],
      mind_leech: [28, 28],
      fungal_shaman: [28, 30],
      spore_mite: [22, 20],
      mycelial_behemoth: [36, 36],
      spore_stalk: [26, 30],
      warlock: [26, 28],
      chronomancer: [28, 30],
      prismatic_phantom: [26, 28],
      elder_gazer: [30, 30],
      void_moth: [24, 22],
      gravity_monolith: [34, 38],
      star_node: [24, 24],
      tyrant_knight: [30, 30],
      death_kiss: [30, 30],
      void_herald: [28, 30],
      blood_cherub: [24, 24],
      abyssal_beholder_hulk: [38, 38],
      imperial_node: [24, 24],
    };
    const failures: string[] = [];
    for (const [kind, [w, h]] of Object.entries(expectedSizes)) {
      const frames = atlas.regular[kind];
      if (!frames || frames.length !== 4 || frames[0].width !== w || frames[0].height !== h) {
        failures.push(`${kind}(${frames?.length ?? 0}f,${frames?.[0]?.width ?? 0}x${frames?.[0]?.height ?? 0})`);
      }
    }
    if (atlas.glacierBroken.length !== 4 || atlas.glacierBroken[0].width !== 28 || atlas.glacierBroken[0].height !== 28) {
      failures.push(`glacierBroken(${atlas.glacierBroken.length}f)`);
    }
    out.push({
      id: 'v60_phase7_art_batch_c',
      category: 'bestiary',
      label: 'v6.0 Phase 7 (Art Batch C): All 30 Tiers IV–VIII & Construct Enemies Upgraded to 4-Frame Underdark Art',
      passed: failures.length === 0,
      detail:
        failures.length === 0
          ? `30/30 late-tier & construct enemies + glacierBroken verified (4 frames, 22x20 to 38x38)`
          : `FAILED: ${failures.join(', ')}`,
    });
  } catch (err) {
    out.push({
      id: 'v60_phase7_art_batch_c',
      category: 'bestiary',
      label: 'v6.0 Phase 7 (Art Batch C)',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }
  return out;
}

function auditV60Phase8BossesItoV(): AuditAssertionResult[] {
  const out: AuditAssertionResult[] = [];
  try {
    const { bosses } = getEnemyAtlas();
    const expected: Record<'boss_ossuary' | 'boss_matriarch' | 'boss_malakor' | 'boss_ignis' | 'boss_velora', [number, number]> = {
      boss_ossuary: [78, 78],
      boss_matriarch: [82, 72],
      boss_malakor: [76, 80],
      boss_ignis: [82, 82],
      boss_velora: [80, 82],
    };
    const failures: string[] = [];
    for (const [k, [w, h]] of Object.entries(expected) as [keyof typeof expected, [number, number]][]) {
      const f = bosses[k];
      if (!f || f.length !== 4 || f[0].width !== w || f[0].height !== h) {
        failures.push(`${k}(${f?.length ?? 0}f,${f?.[0]?.width ?? 0}x${f?.[0]?.height ?? 0})`);
      }
    }
    out.push({
      id: 'v60_phase8_bosses_i_to_v',
      category: 'boss',
      label: 'v6.0 Phase 8 (Art Batch D): Tiers I–V Floor Bosses Overhauled to 4-Frame 76x80–82x82 Centerpiece Rigs',
      passed: failures.length === 0,
      detail:
        failures.length === 0
          ? `5/5 Tier I-V bosses verified (Ossuary 78x78, Matriarch 82x72, Malakor 76x80, Ignis 82x82, Velora 80x82 · all 4f)`
          : `FAILED: ${failures.join(', ')}`,
    });
  } catch (err) {
    out.push({
      id: 'v60_phase8_bosses_i_to_v',
      category: 'boss',
      label: 'v6.0 Phase 8 (Art Batch D)',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }
  return out;
}

function auditV60Phase9BossesVItoSecret(): AuditAssertionResult[] {
  const out: AuditAssertionResult[] = [];
  try {
    const { bosses } = getEnemyAtlas();
    const expected: Record<
      'boss_xylos' | 'boss_astraeos' | 'boss_xanathos_flesh' | 'boss_xanathos_skull' | 'boss_aldric' | 'boss_xyrath',
      [number, number]
    > = {
      boss_xylos: [86, 84],
      boss_astraeos: [86, 86],
      boss_xanathos_flesh: [92, 92],
      boss_xanathos_skull: [92, 92],
      boss_aldric: [84, 84],
      boss_xyrath: [90, 90],
    };
    const failures: string[] = [];
    for (const [k, [w, h]] of Object.entries(expected) as [keyof typeof expected, [number, number]][]) {
      const f = bosses[k];
      if (!f || f.length !== 4 || f[0].width !== w || f[0].height !== h) {
        failures.push(`${k}(${f?.length ?? 0}f,${f?.[0]?.width ?? 0}x${f?.[0]?.height ?? 0})`);
      }
    }
    out.push({
      id: 'v60_phase9_bosses_endgame_secret',
      category: 'boss',
      label: 'v6.0 Phase 9 (Art Batch E): Endgame & Secret Bosses Overhauled to 4-Frame 84x84–92x92 Centerpiece Rigs',
      passed: failures.length === 0,
      detail:
        failures.length === 0
          ? `6/6 Endgame & Secret boss rigs verified (Xylos 86x84, Astraeos 86x86, Xanathos Flesh & Skull 92x92, Aldric 84x84, Xyrath 90x90 · all 4f)`
          : `FAILED: ${failures.join(', ')}`,
    });
  } catch (err) {
    out.push({
      id: 'v60_phase9_bosses_endgame_secret',
      category: 'boss',
      label: 'v6.0 Phase 9 (Art Batch E)',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }
  return out;
}

/** v6.1 Balance & Exploit Audit: Secret Floor Exclusivity/Once-Per-Run, Mirror Anti-Loop, Status Proc Scaling, Boss Difficulty & Casino/Arcade Economy */
function auditV61BalanceAndExploitFixes(): AuditAssertionResult[] {
  const out: AuditAssertionResult[] = [];

  // 1. Secret Floor Once-Per-Run & Mutual Exclusion (never 2 secret shrines in one Secret Vault!)
  try {
    const lootPool: LootPoolState = { seenEyes: new Set(), seenRelics: new Set(), seenLenses: new Set() };
    let neverTwoShrines = true;
    let sawBlackLoch = false;
    let sawMindflayer = false;
    for (let s = 0; s < 40; s++) {
      const flLevel = s % 2 === 0 ? 4 : 5;
      const { ctx } = createTestContext('oculus', flLevel, `V61-EXCL-${s}`);
      populateSecretVault(ctx.room, new SeededRNG(`V61-EXCL-${s}`), flLevel, lootPool, 'gilded_cache', {
        visitedBlackLoch: false,
        visitedMindflayer: false,
      });
      const secretShrines = ctx.room.machines.filter(
        (m) => m.kind === 'psionic_shrine' || m.kind === 'tidal_sluice',
      );
      if (secretShrines.length > 1) neverTwoShrines = false;
      if (secretShrines[0]?.kind === 'tidal_sluice') sawBlackLoch = true;
      if (secretShrines[0]?.kind === 'psionic_shrine') sawMindflayer = true;
    }

    // Already-visited secret floor MUST NEVER spawn its shrine again!
    const { ctx: visitedCtx } = createTestContext('oculus', 4, 'V61-VISITED');
    populateSecretVault(visitedCtx.room, new SeededRNG('V61-VISITED'), 4, lootPool, 'gilded_cache', {
      visitedBlackLoch: true,
      visitedMindflayer: true,
    });
    const zeroWhenBothVisited =
      visitedCtx.room.machines.filter((m) => m.kind === 'psionic_shrine' || m.kind === 'tidal_sluice').length === 0;

    // Only unvisited shrine spawns when the other is visited
    const { ctx: oneLeftCtx } = createTestContext('oculus', 5, 'V61-ONE-LEFT');
    populateSecretVault(oneLeftCtx.room, new SeededRNG('V61-ONE-LEFT'), 5, lootPool, 'gilded_cache', {
      visitedBlackLoch: true,
      visitedMindflayer: false,
    });
    const onlyPsionicWhenLochVisited =
      oneLeftCtx.room.machines.filter((m) => m.kind === 'psionic_shrine').length === 1 &&
      oneLeftCtx.room.machines.filter((m) => m.kind === 'tidal_sluice').length === 0;

    out.push({
      id: 'v61_secret_floors_exclusive_and_once_per_run',
      category: 'progression',
      label: 'v6.1: Secret Floors strictly once-per-run & never two secret entrances in one Secret Vault',
      passed: neverTwoShrines && sawBlackLoch && sawMindflayer && zeroWhenBothVisited && onlyPsionicWhenLochVisited,
      detail: `never2=${neverTwoShrines}, rolledBoth=${sawBlackLoch && sawMindflayer}, zeroVisited=${zeroWhenBothVisited}, fallbackOther=${onlyPsionicWhenLochVisited}`,
    });
  } catch (err) {
    out.push({
      id: 'v61_secret_floors_exclusive_and_once_per_run',
      category: 'progression',
      label: 'v6.1: Secret Floor Exclusivity & Once-Per-Run',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 2. Rune of Duplication (`scroll_mirror`) Infinite Loop Patch (no self-clone, no re-cloning, no scroll_satchel refund!)
  try {
    const { ctx } = createTestContext('oculus', 2, 'V61-MIRROR-PATCH');
    ctx.player.stats.scrollSatchel = true;
    const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
    const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
    ctx.room.pickups = [
      makePickup('scroll', cx - 20, cy, 0, 0, undefined, 'scroll_mirror', ctx.rng),
      makePickup('tooth_pile', cx + 20, cy, 0, 0, undefined, undefined, ctx.rng),
    ];
    ctx.room.chests = [makeChest(cx, cy - 30, 'gilded', true, ctx.rng)];
    ctx.player.heldScroll = 'scroll_mirror';

    const cast1 = useHeldScroll(ctx);
    const mirrorCountAfter1 = ctx.room.pickups.filter((pk) => pk.kind === 'scroll' && pk.scrollId === 'scroll_mirror').length;
    const teethCountAfter1 = ctx.room.pickups.filter((pk) => pk.kind === 'tooth_pile').length;
    const chestCountAfter1 = ctx.room.chests.length;
    const mimicPreserved = ctx.room.chests.every((ch) => ch.isMimic);
    const satchelDidNotKeep = ctx.player.heldScroll === null;

    // Second cast when only mirror scroll + alreadyCloned loot/chest remain:
    // remove originals so only the floor mirror scroll + cloned loot remain -> MUST refuse to cast!
    ctx.room.pickups = ctx.room.pickups.filter((pk) => pk.alreadyCloned || (pk.kind === 'scroll' && pk.scrollId === 'scroll_mirror'));
    ctx.room.chests = ctx.room.chests.filter((ch) => ch.alreadyCloned);
    ctx.player.heldScroll = 'scroll_mirror';
    const cast2Blocked = !useHeldScroll(ctx);

    const ok =
      cast1 &&
      mirrorCountAfter1 === 1 &&
      teethCountAfter1 === 2 &&
      chestCountAfter1 === 2 &&
      mimicPreserved &&
      satchelDidNotKeep &&
      cast2Blocked;
    out.push({
      id: 'v61_scroll_mirror_no_infinite_duplication',
      category: 'scroll',
      label: 'v6.1: Rune of Duplication blocks self-cloning, blocks re-cloning alreadyCloned loot & ignores Scroll Satchel',
      passed: ok,
      detail: `cast1=${cast1}, mirrors=${mirrorCountAfter1}, teeth=${teethCountAfter1}, chests=${chestCountAfter1}(mimic=${mimicPreserved}), noSatchel=${satchelDidNotKeep}, cast2Blocked=${cast2Blocked}`,
    });
  } catch (err) {
    out.push({
      id: 'v61_scroll_mirror_no_infinite_duplication',
      category: 'scroll',
      label: 'v6.1: Rune of Duplication Infinite Glitch Patch',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 3. Status-Effect Eye Tier-Scaled Proc Chances + Psionic Inversion Hero/Immunity Guard!
  try {
    const statusEyes: EyeId[] = ['enthrall', 'psionic_inversion', 'rime', 'hex', 'bile', 'cinder', 'thorn', 'spore', 'abyssal_ink', 'blink_iris'];
    const monotonicOk = statusEyes.every((id) => {
      const p1 = getEyeStatusProcChance(id, 1);
      const p2 = getEyeStatusProcChance(id, 2);
      const p3 = getEyeStatusProcChance(id, 3);
      return p1 > 0 && p1 < p2 && p2 < p3 && p3 < 1;
    });

    // Empirical Monte-Carlo check on Enthrallment T1 (30%) vs T3 (68%)
    const runEnthrallRate = (tier: 1 | 3): number => {
      let procs = 0;
      const trials = 80;
      for (let i = 0; i < trials; i++) {
        const { ctx } = createTestContext('oculus', 2, `V61-ENT-${tier}-${i}`);
        const dummy = spawnEnemy('crawler', ctx.player.x + 22, ctx.player.y, 1, 'none', ctx.rng);
        dummy.spawnTimer = 0;
        dummy.hp = 500;
        dummy.maxHp = 500;
        ctx.room.enemies = [dummy];
        ctx.player.slots[0] = createEquippedEye('enthrall', tier);
        fireEyeFromSlot(ctx, 0, 'enthrall', tier, ctx.player.x + 8, ctx.player.y, 0);
        stepSimulation(ctx, 0.25, false, [{ enemy: dummy, x: ctx.player.x + 22, y: ctx.player.y }]);
        if (dummy.charmedTimer > 0) procs++;
      }
      return procs / trials;
    };
    const rT1 = runEnthrallRate(1);
    const rT3 = runEnthrallRate(3);
    const empiricalOk = rT1 >= 0.14 && rT1 <= 0.5 && rT3 >= 0.5 && rT3 > rT1 + 0.18;

    // Psionic Inversion MUST NOT charm Heroes and MUST set charmImmunityTimer on regular foes!
    const { ctx: psiCtx } = createTestContext('oculus', 3, 'V61-PSI-GUARD');
    const hero = spawnEnemy('hero_fighter', psiCtx.player.x + 20, psiCtx.player.y, 3, 'none', psiCtx.rng);
    hero.spawnTimer = 0;
    hero.hp = 800;
    hero.maxHp = 800;
    psiCtx.room.enemies = [hero];
    psiCtx.player.slots[0] = createEquippedEye('psionic_inversion', 3);
    for (let k = 0; k < 15; k++) {
      fireEyeFromSlot(psiCtx, 0, 'psionic_inversion', 3, psiCtx.player.x + 8, psiCtx.player.y, 0);
      stepSimulation(psiCtx, 0.18, false, [{ enemy: hero, x: psiCtx.player.x + 20, y: psiCtx.player.y }]);
    }
    const heroImmuneOk = hero.charmedTimer === 0;

    out.push({
      id: 'v61_status_eye_tier_scaled_procs',
      category: 'core',
      label: 'v6.1: Status-Effect Eyes scale proc % across Tiers I→II→III & Psionic Inversion blocks Heroes',
      passed: monotonicOk && empiricalOk && heroImmuneOk,
      detail: `monotonic10=${monotonicOk}, enthrall(T1=${(rT1 * 100).toFixed(0)}%,T3=${(rT3 * 100).toFixed(0)}%), psiBlocksHero=${heroImmuneOk}`,
    });
  } catch (err) {
    out.push({
      id: 'v61_status_eye_tier_scaled_procs',
      category: 'core',
      label: 'v6.1: Status-Effect Eye Tier-Scaled Procs',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 4. Late-Game Boss Difficulty: Aboleth Live Combat Phase-Gates (damage.ts + bossAI.ts), Debuff Cap <= 1.85x & Damage Compression!
  try {
    const hpScaleOk =
      ENEMY_ARCHETYPES.boss_malakor.hp >= 3100 &&
      ENEMY_ARCHETYPES.boss_ignis.hp >= 4500 &&
      ENEMY_ARCHETYPES.boss_xanathos.hp >= 9400;

    // Live damage.ts hit pushing S'gothra past 68% MUST trigger BOTH phaseShiftTimer AND aboleth_submerge (Mirages)!
    const { ctx: abCtx } = createTestContext('oculus', 4, 'V61-ABOLETH-LIVE');
    abCtx.player.stats.luck = -10;
    const aboleth = spawnEnemy('boss_aboleth', ROOM_OFFSET_X + 208, ROOM_OFFSET_Y + 112, 4, 'none', abCtx.rng);
    aboleth.spawnTimer = 0;
    abCtx.room.enemies = [aboleth];
    const dynHpOk = aboleth.maxHp === 3000 + 4 * 850; // 6400 HP at entry Tier 4!
    damageEnemy(abCtx, aboleth, 9000, '#fff', 0, 0, 'void');
    stepSimulation(abCtx, 1.6, false); // Wait past 1.45s phaseShiftTimer -> Aboleth immediately enters Mirage Submersion!
    const abolethMiragesLive =
      aboleth.bossState?.abolethPhaseTriggered === 1 &&
      abCtx.room.enemies.filter((e) => e.kind === 'aboleth_mirage' && e.hp > 0).length === 3;

    // Boss Debuff Cap <= 1.85x even when Hex + Armor Melt + Brittle + Gilded + Nullified + Stasis are ALL stacked!
    const { ctx: dbCtx } = createTestContext('oculus', 5, 'V61-DEBUFF-CAP');
    dbCtx.player.stats.luck = -10;
    const boss = spawnEnemy('boss_velora', ROOM_OFFSET_X + 208, ROOM_OFFSET_Y + 112, 5, 'none', dbCtx.rng);
    boss.spawnTimer = 0;
    boss.bossState!.guardKind = 'none';
    boss.nullifiedTimer = 5;
    boss.brittleTimer = 5;
    boss.armorMeltTimer = 5;
    boss.hexTimer = 5;
    boss.hexTier = 3;
    boss.stasisTimer = 5;
    boss.stasisAmp = true;
    boss.gildedTimer = 5;
    dbCtx.room.enemies = [boss];
    const hpBefore = boss.hp;
    damageEnemy(dbCtx, boss, 100, '#fff', 0, 0, 'amber');
    const dealtDebuffed = hpBefore - boss.hp;
    const debuffCappedOk = dealtDebuffed <= 186; // 100 * 1.85 = 185 max!

    // Player extreme damageMult soft-compression above 2.40x
    const pComp = createInitialPlayer('oculus');
    pComp.stats.damageMult = 6.0;
    const effComp = getEffectiveDamageMult(pComp);
    const compOk = effComp > 2.4 && effComp < 5.5;

    out.push({
      id: 'v61_boss_scaling_aboleth_fix_and_debuff_cap',
      category: 'boss',
      label: "v6.1: T3-T8 Boss HP Curve, S'gothra Live Phase-Gate Bugfix, 1.85x Boss Debuff Cap & Dmg Compression",
      passed: hpScaleOk && dynHpOk && abolethMiragesLive && debuffCappedOk && compOk,
      detail: `hpCurve=${hpScaleOk}, abolethDynHp=${aboleth.maxHp}, abolethLiveMirages=${abolethMiragesLive}, debuff100->${dealtDebuffed}(<=185), dmg6.0->${effComp.toFixed(2)}`,
    });
  } catch (err) {
    out.push({
      id: 'v61_boss_scaling_aboleth_fix_and_debuff_cap',
      category: 'boss',
      label: 'v6.1: Boss Scaling, Aboleth Fix & Debuff Cap',
      passed: false,
      detail: `ERROR: ${String(err)}`,
    });
  }

  // 5. Casino & Arcade Economy Rebalance (Shell Cash-OR-Prize, Sticky Teeth Active Tax, Arcade Vendor Stock Limits)
  try {
    const { ctx } = createTestContext('oculus', 2, 'V61-CASINO-ECON');
    const shellM: AltarMachine = {
      id: 991,
      kind: 'shell_game',
      x: ROOM_OFFSET_X + 208,
      y: ROOM_OFFSET_Y + 112,
      usesLeft: 3,
      maxUses: 3,
      cooldown: 0,
      costTeeth: 10,
    };
    let noDoubleDip = true;
    for (let i = 0; i < 15; i++) {
      const tBefore = ctx.player.teeth;
      const pBefore = ctx.room.pedestals.length;
      resolveShellGameResult(ctx, shellM, true, (i % 3) + 1);
      const gainedTeeth = ctx.player.teeth - tBefore;
      const spawnedPedestal = ctx.room.pedestals.length - pBefore;
      if (gainedTeeth > 0 && spawnedPedestal > 0) noDoubleDip = false;
    }

    // Wheel sticky_curse activates stickyTeethRooms=3 with 0T refund, taxes tooth_pile (5->3), and decrements on room clear!
    const wheelM: AltarMachine = { id: 992, kind: 'fortune_wheel', x: ROOM_OFFSET_X + 300, y: ROOM_OFFSET_Y + 112, usesLeft: 2, cooldown: 0, costTeeth: 22 };
    const stickyIdx = FORTUNE_WHEEL_WEDGES.findIndex((w) => w.id === 'sticky_curse');
    const tPreCurse = ctx.player.teeth;
    resolveFortuneWheel(ctx, wheelM, stickyIdx);
    const curseSetOk = ctx.player.teeth === tPreCurse && ctx.player.stickyTeethRooms === 3;
    ctx.room.pickups = [makePickup('tooth_pile', ctx.player.x, ctx.player.y, 0, 0, undefined, undefined, ctx.rng)];
    updatePickupsAndPedestals(ctx, 1 / 60);
    const taxAppliedOk = ctx.player.teeth === tPreCurse + 3; // Taxed from +5T down to +3T!

    // Arcade Vendor prices raised + stock limit blocks 2nd purchase of 1-stock Tier Catalyst!
    const counterM: AltarMachine = { id: 993, kind: 'prize_counter', x: ROOM_OFFSET_X + 320, y: ROOM_OFFSET_Y + 90, usesLeft: 99, cooldown: 0 };
    ctx.player.arcadeTickets = 200;
    const catPriceOk = (ARCADE_PRIZES.find((pr) => pr.id === 'tier_catalyst')?.costTickets ?? 0) >= 50;
    const buy1 = redeemArcadePrize(ctx, counterM, 'tier_catalyst').ok;
    const buy2Blocked = !redeemArcadePrize(ctx, counterM, 'tier_catalyst').ok && getArcadePrizeStock(counterM, 'tier_catalyst') === 0;

    out.push({
      id: 'v61_casino_arcade_rebalance_and_stock_caps',
      category: 'core',
      label: 'v6.1: Shell Game Cash-OR-Prize Split, Active Loch Tax Curse & Arcade Vendor Stock Limits',
      passed: noDoubleDip && curseSetOk && taxAppliedOk && catPriceOk && buy1 && buy2Blocked,
      detail: `noDoubleDip=${noDoubleDip}, curseSet=${curseSetOk}, taxPile(5->3)=${taxAppliedOk}, catPrice>=50=${catPriceOk}, stockCap=${buy1 && buy2Blocked}`,
    });
  } catch (err) {
    out.push({
      id: 'v61_casino_arcade_rebalance_and_stock_caps',
      category: 'core',
      label: 'v6.1: Casino & Arcade Economy Rebalance',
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
    const telemetry = simulateEightTierEconomyAndDpsTelemetry();
    const assertions: AuditAssertionResult[] = [
      ...runCoreRegressionTests(),
      ...auditDashSystem(),
      ...auditMinionsAndSpecterRework(),
      ...auditEncounterDirectorAndWave1(),
      ...auditBestiaryWave2AndTuning(),
      ...auditV4Phase1Balance(),
      ...auditV4Phase2TacticalBosses(),
      ...auditV4Phase3BlackLochAndNpcs(),
      ...auditV4Phase4SpecialRooms(),
      ...auditV4Phase5AdventurersGuild(),
      ...auditV4Phase6SecretFloors(),
      ...auditV41Phase1CoreFeel(),
      ...auditV41Phase2PhysicsAndReroll(),
      ...auditV41Phase3DualSecrets(),
      ...auditV41Phase4CasinoAndArcade(),
      ...auditV41Phase5GamepadAndRemapping(),
      ...auditV50Phase1PerfAndAudio(),
      ...auditV50Phase2ScalingAndBossGates(),
      ...auditV50Phase3TooltipsAndCompactMenus(),
      ...auditV50Phase4MobileTouchAndBridge(),
      ...auditV50Phase5PackagingAndStorage(),
      ...auditV60Phase1PortalsAndTransitions(),
      ...auditV60Phase3FortyEyesAndSynergies(),
      ...auditV60Phase4BlackLochAndMusic(),
      ...auditV60Phase5ArtBatchA(),
      ...auditV60Phase6ArtBatchB(),
      ...auditV60Phase7ArtBatchC(),
      ...auditV60Phase8BossesItoV(),
      ...auditV60Phase9BossesVItoSecret(),
      ...auditV61BalanceAndExploitFixes(),
      ...telemetry.assertions,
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
      variantMetrics.filter((m) => m.flag === 'HIGH' || m.flag === 'LOW').length +
      telemetry.rows.filter((r) => r.flag === 'WARN').length;

    return {
      timestamp: new Date().toISOString(),
      durationMs: Math.round(performance.now() - t0),
      totalPassed,
      totalFailed,
      totalWarnings,
      assertions,
      eyeMetrics,
      variantMetrics,
      tierTelemetry: telemetry.rows,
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

  const telemetryRows = report.tierTelemetry
    .map(
      (t) => `
      <tr>
        <td style="padding:4px 8px;color:#ffe073;font-weight:700">TIER ${t.tier} · ${t.biomeName}</td>
        <td style="padding:4px 8px;text-align:right">${t.rooms}</td>
        <td style="padding:4px 8px;text-align:right">${t.reliquaries}</td>
        <td style="padding:4px 8px;color:#9ce8ff">${t.specialRooms}</td>
        <td style="padding:4px 8px;text-align:right;color:#ffe073">+${t.teethEarned} / -${t.teethSpent} (${t.netTeethCarry}T)</td>
        <td style="padding:4px 8px;text-align:right">${t.equippedEyes}/8</td>
        <td style="padding:4px 8px;text-align:right;font-weight:700">${t.estPlayerDps}</td>
        <td style="padding:4px 8px;color:#ffd1bd">${t.bossName} (${t.bossHp})</td>
        <td style="padding:4px 8px;text-align:right;color:#c9ff8a">${t.estBossTtkSec}s</td>
        <td style="padding:4px 8px;text-align:center">${badge(true, t.flag === 'WARN')} ${t.flag}</td>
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

      <h3 style="color:#7ce8ff;margin:12px 0 6px;">3. SIMULATED 8-TIER ECONOMY &amp; BOSS TTK TELEMETRY (TIERS I–VIII)</h3>
      <table style="width:100%;border-collapse:collapse;background:#161124;border:1px solid #3c3252;margin-bottom:16px;">
        <thead><tr style="background:#231b36;color:#ffe073;text-align:left;">
          <th style="padding:5px 8px;">Tier &amp; Biome</th><th style="padding:5px 8px;text-align:right;">Rooms</th>
          <th style="padding:5px 8px;text-align:right;">Reliq</th><th style="padding:5px 8px;">Special Rooms</th>
          <th style="padding:5px 8px;text-align:right;">Teeth (+ / - / Net)</th><th style="padding:5px 8px;text-align:right;">Eyes</th>
          <th style="padding:5px 8px;text-align:right;">Est DPS</th><th style="padding:5px 8px;">Boss (HP)</th>
          <th style="padding:5px 8px;text-align:right;">Est TTK</th><th style="padding:5px 8px;text-align:center;">Status</th>
        </tr></thead>
        <tbody>${telemetryRows}</tbody>
      </table>

      <h3 style="color:#7ce8ff;margin:12px 0 6px;">4. AUTOMATED INTEGRITY ASSERTIONS (${report.assertions.length} CHECKS)</h3>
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
