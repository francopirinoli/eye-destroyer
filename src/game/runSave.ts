import { evaluateSynergies } from '../content/eyes';
import { VARIANT_BY_ID } from '../content/variants';
import { SeededRNG } from '../engine/rng';
import { LootPoolState, promoteBarrelsInRoom } from './dungeon';
import {
  BeholderVariantId,
  CentralLensId,
  EyeId,
  FloorData,
  PlayerState,
  ROOM_ENTRY_SPAWN_DELAY,
  ROOM_INNER_H,
  ROOM_INNER_W,
  ROOM_OFFSET_X,
  ROOM_OFFSET_Y,
  RoomData,
} from './types';

export const ACTIVE_RUN_SAVE_KEY = 'eye_destroyer_active_run_v3';
const SAVE_VERSION = 3;

export interface SavedRunSummary {
  version: number;
  savedAt: number;
  seedString: string;
  variantId: BeholderVariantId;
  variantName: string;
  floorLevel: number;
  biomeName: string;
  hardMode: boolean;
  equippedEyes: number;
  redHp: number;
  maxRedHp: number;
  astralHp: number;
  boneArmor: number;
  kills: number;
}

export interface ActiveRunSnapshot {
  rng: SeededRNG;
  lootPool: LootPoolState;
  player: PlayerState;
  floor: FloorData;
  inPactRoom: boolean;
  pactRoom: RoomData | null;
  pactReturnGx: number;
  pactReturnGy: number;
  kills: number;
  elapsedTime: number;
  hardMode: boolean;
}

type SerializedPlayerState = Omit<
  PlayerState,
  | 'phaseHitIds'
  | 'chronoEchoDamage'
  | 'bloodEclipseHitIds'
  | 'dashAfterimages'
  | 'mirrorClone'
  | 'ophanimTurrets'
  | 'tectonicFissure'
  | 'chaosPhantomEyes'
>;

export interface SerializedRunSave {
  version: number;
  savedAt: number;
  summary: SavedRunSummary;
  seedString: string;
  rngState: number;
  hardMode: boolean;
  kills: number;
  elapsedTime: number;
  player: SerializedPlayerState;
  floor: {
    level: number;
    biomeName: string;
    curse: FloorData['curse'];
    hardMode: boolean;
    mapRevealed: boolean;
    currentGx: number;
    currentGy: number;
    bossGx: number;
    bossGy: number;
    secretFloorId?: FloorData['secretFloorId'];
    returnToTier?: number;
    guildBannersRemaining?: number;
    rooms: [string, RoomData][];
  };
  inPactRoom: boolean;
  pactRoom: RoomData | null;
  pactReturnGx: number;
  pactReturnGy: number;
  lootPool: {
    seenEyes: EyeId[];
    seenRelics: string[];
    seenLenses: CentralLensId[];
  };
}

export interface RestoredRunState {
  rng: SeededRNG;
  lootPool: LootPoolState;
  player: PlayerState;
  floor: FloorData;
  inPactRoom: boolean;
  pactRoom: RoomData | null;
  pactReturnGx: number;
  pactReturnGy: number;
  kills: number;
  elapsedTime: number;
  hardMode: boolean;
  summary: SavedRunSummary;
}

function cloneJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/** Pure deterministic serializer turning live run state into a JSON-safe payload. */
export function serializeActiveRun(state: ActiveRunSnapshot): SerializedRunSave {
  const { player, floor, rng, lootPool } = state;
  const variant = VARIANT_BY_ID[player.variantId];
  const equippedEyes = player.slots.filter((s) => s !== null).length;
  const savedAt = Date.now();

  const summary: SavedRunSummary = {
    version: SAVE_VERSION,
    savedAt,
    seedString: rng.seedString,
    variantId: player.variantId,
    variantName: variant?.name ?? player.variantId.toUpperCase(),
    floorLevel: floor.level,
    biomeName: floor.biomeName,
    hardMode: Boolean(state.hardMode || floor.hardMode),
    equippedEyes,
    redHp: player.redHp,
    maxRedHp: player.maxRedHp,
    astralHp: player.astralHp,
    boneArmor: player.boneArmor,
    kills: state.kills,
  };

  // Strip non-JSON Sets/Maps and transient room-only clones/turrets
  const {
    phaseHitIds: _pHit,
    chronoEchoDamage: _cEcho,
    bloodEclipseHitIds: _bHit,
    dashAfterimages: _dAfter,
    mirrorClone: _mClone,
    ophanimTurrets: _oTurrets,
    tectonicFissure: _tFissure,
    chaosPhantomEyes: _cEyes,
    ...serializablePlayer
  } = player;
  void _pHit;
  void _cEcho;
  void _bHit;
  void _dAfter;
  void _mClone;
  void _oTurrets;
  void _tFissure;
  void _cEyes;

  return {
    version: SAVE_VERSION,
    savedAt,
    summary,
    seedString: rng.seedString,
    rngState: rng.getState(),
    hardMode: summary.hardMode,
    kills: state.kills,
    elapsedTime: state.elapsedTime,
    player: cloneJson(serializablePlayer),
    floor: {
      level: floor.level,
      biomeName: floor.biomeName,
      curse: floor.curse,
      hardMode: summary.hardMode,
      mapRevealed: floor.mapRevealed,
      currentGx: floor.currentGx,
      currentGy: floor.currentGy,
      bossGx: floor.bossGx,
      bossGy: floor.bossGy,
      secretFloorId: floor.secretFloorId,
      returnToTier: floor.returnToTier,
      guildBannersRemaining: floor.guildBannersRemaining,
      rooms: Array.from(floor.rooms.entries()).map(([k, rm]) => [k, cloneJson(rm)]),
    },
    inPactRoom: state.inPactRoom,
    pactRoom: state.pactRoom ? cloneJson(state.pactRoom) : null,
    pactReturnGx: state.pactReturnGx,
    pactReturnGy: state.pactReturnGy,
    lootPool: {
      seenEyes: Array.from(lootPool.seenEyes),
      seenRelics: Array.from(lootPool.seenRelics),
      seenLenses: Array.from(lootPool.seenLenses),
    },
  };
}

/** Pure deserializer rebuilding Map/Set/RNG structures and applying fair Isaac-style room resume safety. */
export function deserializeActiveRun(raw: SerializedRunSave | null | undefined): RestoredRunState | null {
  if (!raw || typeof raw !== 'object' || raw.version !== SAVE_VERSION) return null;
  if (!raw.player || !raw.floor || !Array.isArray(raw.floor.rooms) || raw.floor.rooms.length === 0) return null;
  if (typeof raw.seedString !== 'string' || !Number.isFinite(raw.rngState)) return null;
  if (!VARIANT_BY_ID[raw.player.variantId]) return null;

  const rng = SeededRNG.fromState(raw.seedString, raw.rngState);

  const rooms = new Map<string, RoomData>();
  for (const entry of raw.floor.rooms) {
    if (!Array.isArray(entry) || entry.length !== 2) continue;
    const [key, rm] = entry;
    const restoredRoom = cloneJson(rm);
    // Fair room resume: any uncleared room's live foes materialize cleanly with full spawnTimer & full HP
    if (!restoredRoom.cleared && Array.isArray(restoredRoom.enemies)) {
      for (const e of restoredRoom.enemies) {
        if (e.hp > 0) {
          e.hp = e.maxHp;
          e.vx = 0;
          e.vy = 0;
          e.spawnTimer = ROOM_ENTRY_SPAWN_DELAY;
          e.spawnMaxTimer = ROOM_ENTRY_SPAWN_DELAY;
          e.telegraphTimer = 0;
          e.beamActiveTimer = 0;
          e.submergeTimer = 0;
          e.shellTimer = 0;
          e.inhaleTimer = 0;
          e.coilTargetId = null;
          e.coilChargeTimer = 0;
          e.coolingTimer = 0;
          e.wardTimer = 0;
          e.repelPulseTimer = 0;
          e.chillTimer = 0;
          e.igniteTimer = 0;
          e.petrifiedTimer = 0;
          e.stasisTimer = 0;
          if (e.bossState) {
            e.bossState.action = 'idle';
            e.bossState.actionTimer = 0;
            e.bossState.jumpHeight = 0;
          }
          if (e.heroState) {
            e.heroState.action = 'idle';
            e.heroState.actionTimer = 0;
            e.heroState.vanishTimer = 0;
          }
        }
      }
    }
    // Normalize any legacy saved Pact pedestals back to 1 Red Heart (2 half-hearts)
    if (Array.isArray(restoredRoom.pedestals)) {
      for (const ped of restoredRoom.pedestals) {
        if (ped.priceHearts && ped.priceHearts > 2) {
          ped.priceHearts = 2;
        }
      }
    }
    promoteBarrelsInRoom(restoredRoom);
    rooms.set(key, restoredRoom);
  }

  const currentKey = `${raw.floor.currentGx},${raw.floor.currentGy}`;
  const currentRoom = rooms.get(currentKey);
  if (!currentRoom) return null;

  const floor: FloorData = {
    level: raw.floor.level,
    biomeName: raw.floor.biomeName,
    curse: raw.floor.curse,
    hardMode: Boolean(raw.hardMode || raw.floor.hardMode),
    mapRevealed: Boolean(raw.floor.mapRevealed),
    rooms,
    currentGx: raw.floor.currentGx,
    currentGy: raw.floor.currentGy,
    bossGx: raw.floor.bossGx,
    bossGy: raw.floor.bossGy,
    secretFloorId: raw.floor.secretFloorId,
    returnToTier: raw.floor.returnToTier,
    guildBannersRemaining: raw.floor.guildBannersRemaining,
  };

  const pClone = cloneJson(raw.player);
  const player: PlayerState = {
    ...pClone,
    arcadeTickets: pClone.arcadeTickets ?? 0,
    guildSeals: pClone.guildSeals ?? 0,
    runPartiesSlain: pClone.runPartiesSlain ?? 0,
    vx: 0,
    vy: 0,
    invulnTimer: Math.max(0.6, pClone.invulnTimer ?? 0),
    centralActiveTimer: 0,
    dashTimer: 0,
    dashEndTrigger: false,
    dashInvulnTimer: 0,
    quicksilverTimer: 0,
    phaseHitIds: new Set<number>(),
    chronoEchoDamage: new Map<number, number>(),
    bloodEclipseHitIds: new Set<number>(),
    dashAfterimages: [],
    mirrorClone: null,
    ophanimTurrets: [],
    tectonicFissure: null,
    chaosPhantomEyes: [],
  };
  player.synergies = evaluateSynergies(player.slots, player.crossWheelSynergies);

  // If resuming inside an active uncleared combat room, place player cleanly near the south-center entry!
  if (!raw.inPactRoom && !currentRoom.cleared) {
    player.x = ROOM_OFFSET_X + ROOM_INNER_W / 2;
    player.y = ROOM_OFFSET_Y + ROOM_INNER_H - 36;
  }

  const lootPool: LootPoolState = {
    seenEyes: new Set<EyeId>(Array.isArray(raw.lootPool?.seenEyes) ? raw.lootPool.seenEyes : []),
    seenRelics: new Set<string>(Array.isArray(raw.lootPool?.seenRelics) ? raw.lootPool.seenRelics : []),
    seenLenses: new Set<CentralLensId>(Array.isArray(raw.lootPool?.seenLenses) ? raw.lootPool.seenLenses : []),
  };

  const restoredPactRoom = raw.pactRoom ? cloneJson(raw.pactRoom) : null;
  if (restoredPactRoom && Array.isArray(restoredPactRoom.pedestals)) {
    for (const ped of restoredPactRoom.pedestals) {
      if (ped.priceHearts && ped.priceHearts > 2) {
        ped.priceHearts = 2;
      }
    }
  }

  return {
    rng,
    lootPool,
    player,
    floor,
    inPactRoom: Boolean(raw.inPactRoom && restoredPactRoom),
    pactRoom: restoredPactRoom,
    pactReturnGx: Number.isFinite(raw.pactReturnGx) ? raw.pactReturnGx : floor.currentGx,
    pactReturnGy: Number.isFinite(raw.pactReturnGy) ? raw.pactReturnGy : floor.currentGy,
    kills: Math.max(0, raw.kills ?? 0),
    elapsedTime: Math.max(0, raw.elapsedTime ?? 0),
    hardMode: Boolean(raw.hardMode || floor.hardMode),
    summary: raw.summary,
  };
}

export function saveActiveRun(state: ActiveRunSnapshot): boolean {
  if (typeof localStorage === 'undefined') return false;
  try {
    const payload = serializeActiveRun(state);
    localStorage.setItem(ACTIVE_RUN_SAVE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function getSavedRunSummary(): SavedRunSummary | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const str = localStorage.getItem(ACTIVE_RUN_SAVE_KEY);
    if (!str) return null;
    const parsed = JSON.parse(str) as Partial<SerializedRunSave>;
    if (!parsed || parsed.version !== SAVE_VERSION || !parsed.summary) return null;
    if (!VARIANT_BY_ID[parsed.summary.variantId]) return null;
    return parsed.summary;
  } catch {
    return null;
  }
}

export function loadActiveRun(): RestoredRunState | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const str = localStorage.getItem(ACTIVE_RUN_SAVE_KEY);
    if (!str) return null;
    const parsed = JSON.parse(str) as SerializedRunSave;
    const restored = deserializeActiveRun(parsed);
    if (!restored) {
      clearActiveRunSave();
      return null;
    }
    return restored;
  } catch {
    clearActiveRunSave();
    return null;
  }
}

export function clearActiveRunSave(): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(ACTIVE_RUN_SAVE_KEY);
  } catch {
    // ignore storage restriction
  }
}
