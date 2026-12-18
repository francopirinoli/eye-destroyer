import { getBiome } from '../art/palette';
import { ENEMY_ARCHETYPES, FLOOR_BOSSES, spawnEnemy } from '../content/enemies';
import { ALL_CENTRAL_LENS_IDS, ALL_EYE_IDS } from '../content/eyes';
import { HERO_CLASS_META, rollHeroPartyPlan } from '../content/heroParties';
import { RELICS } from '../content/relics';
import { ALL_SCROLL_IDS } from '../content/scrolls';
import { ALL_ARCADE_GAMES, ARCADE_EXCLUSIVE_RELIC_IDS } from '../content/treasury';
import { SeededRNG } from '../engine/rng';
import { progression } from './progression';
import {
  CentralLensId,
  ChampionKind,
  Direction,
  EnemyKind,
  EyeId,
  FloorCurse,
  FloorData,
  HeroEnemyKind,
  MAX_FLOOR_LEVEL,
  Pedestal,
  Pickup,
  ROOM_COLS,
  ROOM_INNER_H,
  ROOM_INNER_W,
  ROOM_OFFSET_X,
  ROOM_OFFSET_Y,
  ROOM_ROWS,
  RoomData,
  RoomType,
  ScrollId,
  SecretCombatVariant,
  SecretFloorEligibility,
  SecretFloorId,
  SecretVaultVariant,
  TILE_SIZE,
  TileKind,
} from './types';

export const ALL_SECRET_VAULT_VARIANTS: SecretVaultVariant[] = [
  'gilded_cache',
  'arcade_alcove',
  'slot_parlor',
  'smuggler_pantry',
  'alchemist_stash',
  'forgotten_forge',
];

export const ALL_SECRET_COMBAT_VARIANTS: SecretCombatVariant[] = [
  'apex_miniboss',
  'rogue_champion',
  'mimic_nest',
  'cursed_reliquary',
];

const TIER_APEX_MINIBOSS_KINDS: Record<number, EnemyKind> = {
  1: 'ossuary_hulk',
  2: 'bloated_toad',
  3: 'tesla_coil_golem',
  4: 'forge_behemoth',
  5: 'glacier_mammoth',
  6: 'mycelial_behemoth',
  7: 'gravity_monolith',
  8: 'abyssal_beholder_hulk',
};

export function roomKey(gx: number, gy: number): string {
  return `${gx},${gy}`;
}

const DIR_OFFSETS: Record<Direction, { dx: number; dy: number; opposite: Direction }> = {
  N: { dx: 0, dy: -1, opposite: 'S' },
  S: { dx: 0, dy: 1, opposite: 'N' },
  E: { dx: 1, dy: 0, opposite: 'W' },
  W: { dx: -1, dy: 0, opposite: 'E' },
};

const ALL_DIRS: Direction[] = ['N', 'S', 'E', 'W'];

// 24 Handcrafted 7x13 Isaac-style room obstacle templates (96+ effective variations with mirroring!)
// Legend: '.' floor, 'R' rock, 'C' cracked rock, 'P' pit, 'U' urn,
//         'S' spikes, 'T' toggle_spikes, 'L' pillar, 'B' explosive barrel, 'G' eye-turret,
//         'K' crypt sarcophagus, 'F' tallow fire-brazier,
//         '>' water_e, '<' water_w, '^' water_n, 'v' water_s, 'V' slime_vent,
//         'E' aether conduit_plate (paired electric laser fences), 'M' volcanic lava_vent,
//         'I' glacial ice_floor, 'X' reflective frost prism_pillar
const COMBAT_TEMPLATES: string[][] = [
  // 0: Classic Four Pillars
  [
    '.............',
    '..U.......U..',
    '...L.....L...',
    '......C......',
    '...L.....L...',
    '..U.......U..',
    '.............',
  ],
  // 1: Center Pit Island
  [
    '.............',
    '...RR...RR...',
    '....PP.PP....',
    '.....P.P.....',
    '....PP.PP....',
    '...RR...RR...',
    '.............',
  ],
  // 2: Diagonal Rocks & Urns
  [
    '.............',
    '..RR.....UU..',
    '...R..C..R...',
    '.....R.R.....',
    '...R..C..R...',
    '..UU.....RR..',
    '.............',
  ],
  // 3: Spike Chokepoints
  [
    '.............',
    '...R.S.S.R...',
    '...R.....R...',
    '.....U.U.....',
    '...R.....R...',
    '...R.S.S.R...',
    '.............',
  ],
  // 4: Twin Chasm Trenches
  [
    '.............',
    '..PPP...PPP..',
    '..P.......P..',
    '......C......',
    '..P.......P..',
    '..PPP...PPP..',
    '.............',
  ],
  // 5: Catacomb Columns & Urns
  [
    '.............',
    '..U.L...L.U..',
    '.............',
    '...R..S..R...',
    '.............',
    '..U.L...L.U..',
    '.............',
  ],
  // 6: Cracked Vault
  [
    '.............',
    '....RCRCR....',
    '....U...U....',
    '.............',
    '....U...U....',
    '....RCRCR....',
    '.............',
  ],
  // 7: Corner Pits Arena
  [
    '.PP.......PP.',
    '.P...U.U...P.',
    '.............',
    '....L...L....',
    '.............',
    '.P...U.U...P.',
    '.PP.......PP.',
  ],
  // 8: Open Skirmish Hall
  [
    '.............',
    '..U.......U..',
    '.....R.R.....',
    '.............',
    '.....R.R.....',
    '..U.......U..',
    '.............',
  ],
  // 9: Crossfire Cover
  [
    '.............',
    '...RR...RR...',
    '..U.......U..',
    '...L..C..L...',
    '..U.......U..',
    '...RR...RR...',
    '.............',
  ],
  // 10: Pit Bridge
  [
    '....P...P....',
    '....P...P....',
    '....P...P....',
    '......U......',
    '....P...P....',
    '....P...P....',
    '....P...P....',
  ],
  // 11: Spiked Sanctum
  [
    '.............',
    '..L..SSS..L..',
    '.............',
    '..U..C.C..U..',
    '.............',
    '..L..SSS..L..',
    '.............',
  ],
  // 12: Powder Keg Chain Reaction!
  [
    '.............',
    '..B...R...B..',
    '....B...B....',
    '...R..C..R...',
    '....B...B....',
    '..B...R...B..',
    '.............',
  ],
  // 13: Twin Eye-Turret Crossfire
  [
    '.............',
    '..G.......U..',
    '....L...L....',
    '.....B.B.....',
    '....L...L....',
    '..U.......G..',
    '.............',
  ],
  // 14: Mechanical Spike Gauntlet
  [
    '.............',
    '...T.T.T.T...',
    '..R.......R..',
    '....T.B.T....',
    '..R.......R..',
    '...T.T.T.T...',
    '.............',
  ],
  // 15: Central Turret Shrine
  [
    '.............',
    '..U..R.R..U..',
    '....P...P....',
    '......G......',
    '....P...P....',
    '..U..R.R..U..',
    '.............',
  ],
  // 16: Kegs & Pits Canyon
  [
    '.............',
    '..PP..B..PP..',
    '..P..R.R..P..',
    '....B...B....',
    '..P..R.R..P..',
    '..PP..B..PP..',
    '.............',
  ],
  // 17: Checkerboard Retractable Trap Floor
  [
    '.............',
    '...T..L..T...',
    '....T...T....',
    '..L...B...L..',
    '....T...T....',
    '...T..L..T...',
    '.............',
  ],
  // 18: Alchemist's Munitions Room
  [
    '.............',
    '..U.B...B.U..',
    '...R.....R...',
    '.....BCB.....',
    '...R.....R...',
    '..U.B...B.U..',
    '.............',
  ],
  // 19: Four-Corner Turret Sanctum
  [
    '.............',
    '..G.......G..',
    '....L...L....',
    '.....T.T.....',
    '....L...L....',
    '..U.......U..',
    '.............',
  ],
  // 20: Narrow Stone Cloister
  [
    '.............',
    '..RRR...RRR..',
    '..R...T...R..',
    '....L.B.L....',
    '..R...T...R..',
    '..RRR...RRR..',
    '.............',
  ],
  // 21: Chasm Diamond
  [
    '.............',
    '.....PPP.....',
    '....P...P....',
    '...P..C..P...',
    '....P...P....',
    '.....PPP.....',
    '.............',
  ],
  // 22: Urn Reliquary Storage
  [
    '.............',
    '..UU..L..UU..',
    '..U...B...U..',
    '....T...T....',
    '..U...B...U..',
    '..UU..L..UU..',
    '.............',
  ],
  // 23: Twin Bridges Over Abyss
  [
    '...PP...PP...',
    '...PP.B.PP...',
    '.............',
    '...P..G..P...',
    '.............',
    '...PP.B.PP...',
    '...PP...PP...',
  ],
];

// Bespoke biome-specific room templates showcasing each depth's signature mechanics!
const BIOME_TEMPLATES: Partial<Record<number, string[][]>> = {
  // DEPTH I: THE INKED CATACOMBS — Rattling Sarcophagi ('K') & Tallow Fire-Braziers ('F')
  1: [
    // Catacomb Coffin Hall
    [
      '.............',
      '..K..F.F..K..',
      '.............',
      '...L..U..L...',
      '.............',
      '..K..F.F..K..',
      '.............',
    ],
    // Brazier Reliquary Nave
    [
      '.............',
      '..U..K.K..U..',
      '...F.....F...',
      '.....R.R.....',
      '...F.....F...',
      '..U..K.K..U..',
      '.............',
    ],
    // Twin Crypt Cloister
    [
      '.............',
      '..K...L...K..',
      '...R..F..R...',
      '.....C.......',
      '...R..F..R...',
      '..K...L...K..',
      '.............',
    ],
    // Ossuary Brazier Crossfire
    [
      '.............',
      '..F.......K..',
      '....L...L....',
      '.....F.F.....',
      '....L...L....',
      '..K.......F..',
      '.............',
    ],
    // Sarcophagus Vault
    [
      '.............',
      '..PP.K.K.PP..',
      '..P.......P..',
      '....F...F....',
      '..P.......P..',
      '..PP.K.K.PP..',
      '.............',
    ],
  ],
  // DEPTH II: THE SUNKEN CISTERNS — Flooded Current Channels ('>'/'<'/'^'/'v') & Bubbling Ooze Grates ('V')
  2: [
    // Twin Aqueduct Sluices
    [
      '.............',
      '..>>>>>>>>>..',
      '....U.V.U....',
      '...L..C..L...',
      '....U.V.U....',
      '..<<<<<<<<<..',
      '.............',
    ],
    // Whirlpool Cistern Basin
    [
      '.............',
      '..V.>>>>>.V..',
      '...^..L..v...',
      '...^.L.L.v...',
      '...^..L..v...',
      '..V.<<<<<.V..',
      '.............',
    ],
    // Sluice Gate Spillway
    [
      '....P...P....',
      '..U.v.S.v.U..',
      '....v.V.v....',
      '...L.....L...',
      '....^.V.^....',
      '..U.^.S.^.U..',
      '....P...P....',
    ],
    // Flooded Sewer Culvert
    [
      '.............',
      '..R..V.V..R..',
      '..>>>>.<<<<..',
      '.....PCP.....',
      '..>>>>.<<<<..',
      '..R..V.V..R..',
      '.............',
    ],
    // Abyssal Cistern Crossing
    [
      '.PP.......PP.',
      '.P..>>S<<..P.',
      '....V...V....',
      '...L..U..L...',
      '....V...V....',
      '.P..>>S<<..P.',
      '.PP.......PP.',
    ],
  ],
  // DEPTH III: ALCHEMIST'S CRUCIBLE — Paired Aether Conduit Plates ('E'), Volatile Flasks ('U') & Powder Kegs ('B')
  3: [
    // Twin Aether Conduit Rails
    [
      '.............',
      '..E.......E..',
      '...U..B..U...',
      '....L...L....',
      '...U..B..U...',
      '..E.......E..',
      '.............',
    ],
    // Volatile Crucible Vault
    [
      '.............',
      '..B.E...E.B..',
      '...U..L..U...',
      '....B.C.B....',
      '...U..L..U...',
      '..B.E...E.B..',
      '.............',
    ],
    // Vivisector's Testing Chamber
    [
      '.............',
      '..U..E.E..U..',
      '...L.....L...',
      '.....B.B.....',
      '...L.....L...',
      '..U..E.E..U..',
      '.............',
    ],
    // Alchemical Munitions Bay
    [
      '.............',
      '..U.B.E.B.U..',
      '...L.....L...',
      '..B..U.U..B..',
      '...L.....L...',
      '..U.B.E.B.U..',
      '.............',
    ],
    // High-Voltage Cloister
    [
      '.............',
      '..PP.E.E.PP..',
      '..P..U.U..P..',
      '....B...B....',
      '..P..U.U..P..',
      '..PP.E.E.PP..',
      '.............',
    ],
  ],
  // DEPTH IV: THE ASHEN FORGE — Volcanic Magma Vents ('M'), Molten Slag Chasms ('P'), Slag Crucibles ('U') & Charcoal Kegs ('B')
  4: [
    // Crucible Foundry Floor
    [
      '.............',
      '..M..U.U..M..',
      '....L...L....',
      '...B..C..B...',
      '....L...L....',
      '..M..U.U..M..',
      '.............',
    ],
    // Rivers of Molten Slag
    [
      '...P.....P...',
      '...P.M.M.P...',
      '...P..U..P...',
      '.....L.L.....',
      '...P..U..P...',
      '...P.M.M.P...',
      '...P.....P...',
    ],
    // The Anvil Chamber
    [
      '.............',
      '..R..M.M..R..',
      '...B.....B...',
      '...M..C..M...',
      '...B.....B...',
      '..R..M.M..R..',
      '.............',
    ],
    // Bellows Gauntlet
    [
      '.PP.......PP.',
      '.P..M.T.M..P.',
      '...U.....U...',
      '....L.B.L....',
      '...U.....U...',
      '.P..M.T.M..P.',
      '.PP.......PP.',
    ],
    // Obsidian Slag Bridge
    [
      '.............',
      '..PP.B.B.PP..',
      '..P..M.M..P..',
      '...L..U..L...',
      '..P..M.M..P..',
      '..PP.B.B.PP..',
      '.............',
    ],
  ],
  // DEPTH V: THE HOARFROST SANCTUM — Glacial Ice Floors ('I'), Reflective Frost Prism Pillars ('X') & Frozen Reliquaries ('U')
  5: [
    // Hall of Frozen Mirrors
    [
      '.............',
      '..U.IIIII.U..',
      '...IXIIIXI...',
      '...IIIIIII...',
      '...IXIIIXI...',
      '..U.IIIII.U..',
      '.............',
    ],
    // Permafrost Ricochet Gallery
    [
      '.............',
      '..S.IIXII.S..',
      '...IXIIIXI...',
      '..IIIIXIIII..',
      '...IXIIIXI...',
      '..S.IIXII.S..',
      '.............',
    ],
    // Glacial Crevice Crossing
    [
      '...P.....P...',
      '...P.III.P...',
      '..U..IXI..U..',
      '...IIICIII...',
      '..U..IXI..U..',
      '...P.III.P...',
      '...P.....P...',
    ],
    // Cathedral Ice Nave
    [
      '.............',
      '..X..III..X..',
      '..U.IIIII.U..',
      '....IIXII....',
      '..U.IIIII.U..',
      '..X..III..X..',
      '.............',
    ],
    // Shattered Prism Vault
    [
      '.II.......II.',
      '.II.U.T.U.II.',
      '....X...X....',
      '...II.C.II...',
      '....X...X....',
      '.II.U.T.U.II.',
      '.II.......II.',
    ],
  ],
  // DEPTH VI: THE MYCELIAL ABYSS — Volatile Spore Bulbs ('Q'), Creeping Mycelium Mats ('Y'), Spore Pods ('U') & Root Chasms ('P')
  6: [
    // Overgrown Mycelium Basin
    [
      '.............',
      '..Q.YYYYY.Q..',
      '...Y..U..Y...',
      '...YY.Q.YY...',
      '...Y..U..Y...',
      '..Q.YYYYY.Q..',
      '.............',
    ],
    // Spore-Pod Root Nursery
    [
      '.............',
      '..U..Q.Q..U..',
      '..YYY...YYY..',
      '...Y..C..Y...',
      '..YYY...YYY..',
      '..U..Q.Q..U..',
      '.............',
    ],
    // Bioluminescent Root Crossing
    [
      '...P.....P...',
      '...P.YYY.P...',
      '..Q..YQY..Q..',
      '.....YYY.....',
      '..Q..YQY..Q..',
      '...P.YYY.P...',
      '...P.....P...',
    ],
    // Fungal Sanctuary Ring
    [
      '.............',
      '..Q..YYY..Q..',
      '..Y.L...L.Y..',
      '..Y..Q.Q..Y..',
      '..Y.L...L.Y..',
      '..Q..YYY..Q..',
      '.............',
    ],
    // Living Spore Trench
    [
      '.PP.......PP.',
      '.P..Q.Y.Q..P.',
      '...YYYYYYY...',
      '..U..YQY..U..',
      '...YYYYYYY...',
      '.P..Q.Y.Q..P.',
      '.PP.......PP.',
    ],
  ],
  // DEPTH VII: THE ASTRAL OBSERVATORY — Paired Warp Sigils ('W'), Astral Relay Beacons ('A'), Starfield Chasms ('P') & Orreries ('U')
  7: [
    // Twin Warp Portal Gallery
    [
      '.............',
      '..W..P.P..W..',
      '...U..A..U...',
      '....P...P....',
      '...U..A..U...',
      '..W..P.P..W..',
      '.............',
    ],
    // Starlight Chasm Bridges
    [
      '...P.....P...',
      '..WP..A..PW..',
      '...P..U..P...',
      '.....L.L.....',
      '...P..U..P...',
      '..WP..A..PW..',
      '...P.....P...',
    ],
    // Celestial Orrery Sanctum
    [
      '.............',
      '..U.W...W.U..',
      '....P.A.P....',
      '...P..C..P...',
      '....P.A.P....',
      '..U.W...W.U..',
      '.............',
    ],
    // Astral Relay Crossroads
    [
      '.PP.......PP.',
      '.P..W...W..P.',
      '....U...U....',
      '...A..L..A...',
      '....U...U....',
      '.P..W...W..P.',
      '.PP.......PP.',
    ],
    // Horizon Vault of Portals
    [
      '.............',
      '..W..U.U..L..',
      '....P...P....',
      '..A...C...A..',
      '....P...P....',
      '..L..U.U..W..',
      '.............',
    ],
  ],
  // DEPTH VIII: THRONE OF THE FIRST EYE — Imperial Gauntlet Rooms with Vigilance Obelisks ('O'), Pillars ('L') & Obsidian Amphorae ('U')
  8: [
    // Hall of the Watching Obelisks
    [
      '.............',
      '..O..U.U..O..',
      '....L...L....',
      '...T..C..T...',
      '....L...L....',
      '..O..U.U..O..',
      '.............',
    ],
    // Imperial Crimson Nave
    [
      '.............',
      '..U.L...L.U..',
      '...O.....O...',
      '....P.C.P....',
      '...O.....O...',
      '..U.L...L.U..',
      '.............',
    ],
    // Throne Guard Crossing
    [
      '...P.....P...',
      '..LP..O..PL..',
      '...U.....U...',
      '.....L.L.....',
      '...U.....U...',
      '..LP..O..PL..',
      '...P.....P...',
    ],
    // Sanctum of Paranoia
    [
      '.............',
      '..O..T.T..L..',
      '...U..B..U...',
      '..L...C...L..',
      '...U..B..U...',
      '..L..T.T..O..',
      '.............',
    ],
    // Twin Vigilance Cloister
    [
      '.PP.......PP.',
      '.P..L.O.L..P.',
      '....U...U....',
      '...T..B..T...',
      '....U...U....',
      '.P..L.O.L..P.',
      '.PP.......PP.',
    ],
  ],
};

function charToTile(ch: string): TileKind {
  switch (ch) {
    case 'R':
      return 'rock';
    case 'C':
      return 'cracked_rock';
    case 'P':
      return 'pit';
    case 'U':
      return 'urn';
    case 'S':
      return 'spikes';
    case 'T':
      return 'toggle_spikes';
    case 'L':
      return 'pillar';
    case 'B':
      return 'barrel';
    case 'G':
      return 'turret';
    case 'K':
      return 'sarcophagus';
    case 'F':
      return 'brazier';
    case '>':
      return 'water_e';
    case '<':
      return 'water_w';
    case '^':
      return 'water_n';
    case 'v':
      return 'water_s';
    case 'V':
      return 'slime_vent';
    case 'E':
      return 'conduit_plate';
    case 'M':
      return 'lava_vent';
    case 'I':
      return 'ice_floor';
    case 'X':
      return 'prism_pillar';
    case 'Q':
      return 'spore_bulb';
    case 'Y':
      return 'mycelium';
    case 'W':
      return 'warp_sigil';
    case 'A':
      return 'astral_beacon';
    case 'O':
      return 'vigilance_pillar';
    default:
      return 'floor';
  }
}

function emptyTiles(): TileKind[][] {
  return Array.from({ length: ROOM_ROWS }, () => Array<TileKind>(ROOM_COLS).fill('floor'));
}

function clearDoorClearances(tiles: TileKind[][]): void {
  const safeCoords: [number, number][] = [
    [0, 5], [0, 6], [0, 7], [1, 6],
    [6, 5], [6, 6], [6, 7], [5, 6],
    [2, 0], [3, 0], [4, 0], [3, 1],
    [2, 12], [3, 12], [4, 12], [3, 11],
  ];
  for (const [r, c] of safeCoords) {
    tiles[r][c] = 'floor';
  }
}

export function tileCenter(col: number, row: number): { x: number; y: number } {
  return {
    x: ROOM_OFFSET_X + col * TILE_SIZE + TILE_SIZE / 2,
    y: ROOM_OFFSET_Y + row * TILE_SIZE + TILE_SIZE / 2,
  };
}

let nextPedestalId = 1;
let nextPickupId = 1;
let nextMachineId = 1;
let nextChestId = 1;
let nextBarrelId = 1;

/** Promotes static `'barrel'` map tiles into heavy body-pushable dynamic BarrelEntity objects. */
export function promoteBarrelsInRoom(room: RoomData): void {
  if (!room.barrels) room.barrels = [];
  for (let r = 0; r < ROOM_ROWS; r++) {
    for (let c = 0; c < ROOM_COLS; c++) {
      if (room.tiles[r][c] === 'barrel') {
        room.tiles[r][c] = 'floor';
        room.barrels.push({
          id: nextBarrelId++,
          x: ROOM_OFFSET_X + c * TILE_SIZE + TILE_SIZE / 2,
          y: ROOM_OFFSET_Y + r * TILE_SIZE + TILE_SIZE / 2,
          vx: 0,
          vy: 0,
          radius: 11,
          pushSoundCd: 0,
        });
      }
    }
  }
}

export function makeChest(
  x: number,
  y: number,
  tier: 'iron' | 'gilded' = 'iron',
  isMimic = false,
  rng?: SeededRNG,
): RoomData['chests'][0] {
  return {
    id: nextChestId++,
    x,
    y,
    locked: true,
    opened: false,
    isMimic,
    tier,
    tellPhase: (rng ? rng.next() : Math.random()) * Math.PI * 2,
  };
}

export function makePickup(
  kind: Pickup['kind'],
  x: number,
  y: number,
  vx = 0,
  vy = 0,
  price?: number,
  scrollId?: ScrollId,
  rng?: SeededRNG,
): Pickup {
  return {
    id: nextPickupId++,
    kind,
    scrollId,
    x,
    y,
    vx,
    vy,
    bobPhase: (rng ? rng.next() : Math.random()) * Math.PI * 2,
    price,
  };
}

export function makePedestal(
  x: number,
  y: number,
  itemType: Pedestal['itemType'],
  itemId: string,
  priceTeeth?: number,
  priceHearts?: number,
  rng?: SeededRNG,
): Pedestal {
  return {
    id: nextPedestalId++,
    x,
    y,
    itemType,
    itemId,
    priceTeeth,
    priceHearts,
    taken: false,
    bobPhase: (rng ? rng.next() : Math.random()) * Math.PI * 2,
  };
}

export interface LootPoolState {
  seenEyes: Set<EyeId>;
  seenRelics: Set<string>;
  seenLenses: Set<CentralLensId>;
}

export function pickEyeFromPool(rng: SeededRNG, pool: LootPoolState, preferNew = true): EyeId {
  const unlocked = ALL_EYE_IDS.filter((id) => progression.isEyeUnlocked(id));
  const eligible = unlocked.length > 0 ? unlocked : ALL_EYE_IDS;
  const unseen = eligible.filter((id) => !pool.seenEyes.has(id));
  const chosen = preferNew && unseen.length > 0 ? rng.pick(unseen) : rng.pick(eligible);
  pool.seenEyes.add(chosen);
  return chosen;
}

export function pickRelicFromPool(rng: SeededRNG, pool: LootPoolState, pactOnly = false): string {
  const unlocked = RELICS.filter(
    (r) => !r.arcadeOnly && (pactOnly ? true : !r.pactOnly) && progression.isRelicUnlocked(r.id),
  );
  const eligible =
    unlocked.length > 0
      ? unlocked
      : RELICS.filter((r) => !r.arcadeOnly && !r.secretOnly && (pactOnly ? true : !r.pactOnly));
  const candidates = eligible.filter((r) => !pool.seenRelics.has(r.id));
  const chosen = (candidates.length > 0 ? rng.pick(candidates) : rng.pick(eligible)).id;
  pool.seenRelics.add(chosen);
  return chosen;
}

export function pickArcadeRelicFromPool(rng: SeededRNG, pool: LootPoolState): string {
  const unseen = ARCADE_EXCLUSIVE_RELIC_IDS.filter((id) => !pool.seenRelics.has(id));
  const chosen = unseen.length > 0 ? rng.pick(unseen) : rng.pick(ARCADE_EXCLUSIVE_RELIC_IDS);
  pool.seenRelics.add(chosen);
  return chosen;
}

/** Picks an unseen Isaac-style Underdark Feast (+1 Max Blood Heart) relic; falls back to normal relics once all 6 have been seen. */
export function pickFoodRelicFromPool(rng: SeededRNG, pool: LootPoolState): string {
  const unseenFood = RELICS.filter((r) => r.isFood && !pool.seenRelics.has(r.id));
  if (unseenFood.length > 0) {
    const chosen = rng.pick(unseenFood).id;
    pool.seenRelics.add(chosen);
    return chosen;
  }
  return pickRelicFromPool(rng, pool, false);
}

/** Populates (or restocks!) Morgath's Black Market consumables & pedestals, scaling with Spire Treasury unlocks! */
export function populateShopMerchandise(
  room: RoomData,
  rng: SeededRNG,
  floorLevel: number,
  lootPool: LootPoolState,
  curse: FloorCurse = 'none',
): void {
  const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
  const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
  const taxMult = curse === 'black_tide' ? 1.25 : 1.0;
  const priceOf = (base: number) => Math.max(1, Math.round(base * taxMult));
  const expanded = progression.hasTreasuryMilestone(50);
  const allowShopLens = progression.hasTreasuryMilestone(300);

  room.pickups = [];
  room.pedestals = [];

  room.pickups.push(makePickup('red_heart', cx - 108, cy + 16, 0, 0, priceOf(5 + Math.floor(floorLevel / 3)), undefined, rng));
  room.pickups.push(makePickup('astral_heart', cx - 68, cy + 16, 0, 0, priceOf(8 + Math.floor(floorLevel / 2)), undefined, rng));
  room.pickups.push(makePickup(rng.chance(0.55) ? 'key' : 'bomb', cx - 28, cy + 16, 0, 0, priceOf(6 + Math.floor(floorLevel / 3)), undefined, rng));
  room.pickups.push(makePickup('scroll', cx + 12, cy + 16, 0, 0, priceOf(8 + floorLevel), pickScrollFromPool(rng), rng));

  const addShopPedestal = (px: number, py: number) => {
    if (allowShopLens && rng.chance(0.22)) {
      const lens = pickLensFromPool(rng, lootPool);
      if (lens) {
        room.pedestals.push(makePedestal(px, py, 'lens', lens, priceOf(20 + floorLevel * 3), undefined, rng));
        return;
      }
    }
    if (rng.chance(0.5)) {
      room.pedestals.push(
        makePedestal(px, py, 'eye', pickEyeFromPool(rng, lootPool, true), priceOf(16 + floorLevel * 3), undefined, rng),
      );
    } else {
      room.pedestals.push(
        makePedestal(px, py, 'relic', pickRelicFromPool(rng, lootPool, false), priceOf(18 + floorLevel * 3), undefined, rng),
      );
    }
  };

  if (expanded) {
    addShopPedestal(cx + 62, cy + 6);
    addShopPedestal(cx + 114, cy + 6);
  } else {
    addShopPedestal(cx + 84, cy + 6);
  }
}

export function pickScrollFromPool(rng: SeededRNG): ScrollId {
  const unlocked = ALL_SCROLL_IDS.filter((id) => progression.isScrollUnlocked(id));
  return rng.pick(unlocked.length > 0 ? unlocked : ALL_SCROLL_IDS);
}

export function pickLensFromPool(
  rng: SeededRNG,
  pool: LootPoolState,
  excludeId?: CentralLensId,
): CentralLensId | null {
  const unlocked = ALL_CENTRAL_LENS_IDS.filter((id) => progression.isLensUnlocked(id) && id !== excludeId);
  const unseen = unlocked.filter((id) => !pool.seenLenses.has(id));
  const list = unseen.length > 0 ? unseen : unlocked;
  if (list.length === 0) return null;
  const chosen = rng.pick(list);
  pool.seenLenses.add(chosen);
  return chosen;
}

// Biome-curated enemy rosters so every depth has a rich mix of Swarm, Skirmisher, Ranged, Heavy, and Weird monsters!
const FLOOR_ENEMY_ROSTERS: Record<number, EnemyKind[]> = {
  1: ['crawler', 'crypt_scarab', 'bat', 'slime', 'bone_archer', 'cultist', 'grave_wisp', 'ossuary_hulk'],
  2: ['leech_tadpole', 'slime', 'bat', 'mire_lurker', 'myconid', 'shellback', 'knight', 'bloated_toad'],
  3: ['homunculus', 'cultist', 'alchemist', 'gazer', 'warlock', 'automaton', 'knight', 'tesla_coil_golem'],
  4: ['ember_imp', 'cinder_gargoyle', 'censer_priest', 'cultist', 'slag_juggernaut', 'knight', 'forge_behemoth'],
  5: ['frost_mote', 'rime_specter', 'glacier_sentinel', 'frost_weaver', 'glacier_mammoth', 'gazer', 'warlock'],
  6: ['spore_mite', 'spore_husk', 'mind_leech', 'fungal_shaman', 'mycelial_behemoth', 'myconid', 'slime'],
  7: ['void_moth', 'chronomancer', 'prismatic_phantom', 'elder_gazer', 'gravity_monolith', 'warlock', 'gazer'],
  8: ['blood_cherub', 'tyrant_knight', 'death_kiss', 'void_herald', 'abyssal_beholder_hulk', 'elder_gazer', 'chronomancer'],
};

export function getFloorEnemyPool(floorLevel: number): EnemyKind[] {
  const roster = FLOOR_ENEMY_ROSTERS[floorLevel];
  if (roster && roster.length > 0) return roster;
  const kinds: EnemyKind[] = [];
  for (const arch of Object.values(ENEMY_ARCHETYPES)) {
    if (!arch.isBoss && !arch.isHero && arch.minFloor <= floorLevel) {
      kinds.push(arch.kind);
    }
  }
  return kinds;
}

export type EncounterArchetype =
  | 'heavy_escorts'
  | 'twin_anchors'
  | 'swarm_rush'
  | 'tactical_crossfire'
  | 'mixed_garrison'
  | 'champion_guard';

export interface EncounterSpawnSpec {
  kind: EnemyKind;
  forcedChampion?: ChampionKind;
}

export interface EncounterPlan {
  archetype: EncounterArchetype;
  budget: number;
  spentThreat: number;
  spawns: EncounterSpawnSpec[];
  maxTotalCap: number;
  maxRangedCap: number;
  maxAnchorCap: number;
}

/**
 * Threat-Budget Encounter Director (v3.0):
 * Replaces raw flat room-scaling counts (up to 20 ranged spammers!) with curated, role-balanced
 * encounter archetypes and strict per-room caps on total enemies, ranged shooters, and giant anchors.
 */
export function buildEncounterPlan(
  floorLevel: number,
  rng: SeededRNG,
  prevArchetype?: EncounterArchetype,
  hardMode = false,
): EncounterPlan {
  const fl = Math.max(1, Math.min(MAX_FLOOR_LEVEL, floorLevel));
  const pool = getFloorEnemyPool(fl);

  const byRole = {
    swarm: pool.filter((k) => ENEMY_ARCHETYPES[k].role === 'swarm'),
    skirmisher: pool.filter((k) => ENEMY_ARCHETYPES[k].role === 'skirmisher'),
    ranged: pool.filter((k) => ENEMY_ARCHETYPES[k].role === 'ranged'),
    heavy: pool.filter((k) => ENEMY_ARCHETYPES[k].role === 'heavy'),
    weird: pool.filter((k) => ENEMY_ARCHETYPES[k].role === 'weird'),
  };

  const lightMeleePool: EnemyKind[] = [...byRole.swarm, ...byRole.skirmisher];
  const anchorPool: EnemyKind[] = [...byRole.heavy, ...byRole.weird];
  const nonRangedPool: EnemyKind[] =
    lightMeleePool.length > 0 ? lightMeleePool : pool.filter((k) => ENEMY_ARCHETYPES[k].role !== 'ranged');

  // Prefer native current-floor anchors slightly so players frequently meet each biome's signature giant!
  const pickWeightedAnchor = (exclude?: EnemyKind): EnemyKind | null => {
    const candidates = anchorPool.filter((k) => k !== exclude);
    const list = candidates.length > 0 ? candidates : anchorPool;
    if (list.length === 0) return null;
    const native = list.filter((k) => ENEMY_ARCHETYPES[k].minFloor === fl);
    if (native.length > 0 && rng.chance(0.68)) return rng.pick(native);
    return rng.pick(list);
  };

  const pickWeightedLight = (): EnemyKind => {
    const list = lightMeleePool.length > 0 ? lightMeleePool : pool;
    const native = list.filter((k) => ENEMY_ARCHETYPES[k].minFloor === fl);
    if (native.length > 0 && rng.chance(0.55)) return rng.pick(native);
    return rng.pick(list);
  };

  // Controlled threat budget scaling from Depth I (~5.5-7.0) to Depth VIII (~14.2-16.0); Hard Mode (NG+) +32% budget & wider caps!
  const baseBudget = 5.4 + (fl - 1) * 1.3;
  const budget = Math.round((baseBudget + rng.range(-0.35, 1.35)) * (hardMode ? 1.32 : 1) * 10) / 10;

  // Pick a varied Encounter Archetype appropriate to this floor's roster
  const availableArchetypes: EncounterArchetype[] = ['mixed_garrison'];
  if (anchorPool.length > 0 && lightMeleePool.length > 0) availableArchetypes.push('heavy_escorts');
  if (anchorPool.length > 0 && fl >= 2) availableArchetypes.push('twin_anchors');
  if (lightMeleePool.length > 0) availableArchetypes.push('swarm_rush');
  if (byRole.ranged.length > 0) availableArchetypes.push('tactical_crossfire');
  if (fl >= 3 && (anchorPool.length > 0 || byRole.skirmisher.length > 0)) availableArchetypes.push('champion_guard');

  const nonRepeating =
    prevArchetype && availableArchetypes.length > 1
      ? availableArchetypes.filter((a) => a !== prevArchetype)
      : availableArchetypes;
  const archetype = rng.pick(nonRepeating);

  const baseTotalCap =
    archetype === 'swarm_rush'
      ? fl <= 1
        ? 6
        : fl <= 2
          ? 7
          : fl <= 4
            ? 8
            : 9
      : fl <= 1
        ? 5
        : fl <= 2
          ? 6
          : fl <= 4
            ? 7
            : 8;
  const maxTotalCap = baseTotalCap + (hardMode ? 2 : 0);
  const maxRangedCap = (fl <= 2 ? 2 : fl <= 5 ? 3 : 4) + (hardMode ? 1 : 0);
  const maxAnchorCap = hardMode
    ? fl <= 4
      ? 2
      : 3
    : archetype === 'twin_anchors'
      ? 2
      : fl <= 2
        ? 1
        : 2;

  const spawns: EncounterSpawnSpec[] = [];
  let spentThreat = 0;
  let rangedCount = 0;
  let anchorCount = 0;

  const tryAdd = (kind: EnemyKind, forcedChampion?: ChampionKind, ignoreBudget = false): boolean => {
    if (spawns.length >= maxTotalCap) return false;
    const arch = ENEMY_ARCHETYPES[kind];
    const isRanged = arch.role === 'ranged';
    const isAnchor = arch.role === 'heavy' || arch.role === 'weird';
    if (isRanged && rangedCount >= maxRangedCap) return false;
    if (isAnchor && anchorCount >= maxAnchorCap) return false;
    const cost = arch.threatCost + (forcedChampion && forcedChampion !== 'none' ? 1.5 : 0);
    if (!ignoreBudget && spentThreat + cost > budget + 0.85 && spawns.length >= 2) return false;
    spawns.push({ kind, forcedChampion });
    spentThreat += cost;
    if (isRanged) rangedCount++;
    if (isAnchor) anchorCount++;
    return true;
  };

  if (archetype === 'heavy_escorts') {
    const anchor = pickWeightedAnchor();
    if (anchor) tryAdd(anchor, undefined, true);
    let safety = 0;
    while (spentThreat < budget - 0.3 && spawns.length < maxTotalCap && safety++ < 16) {
      if (!tryAdd(pickWeightedLight())) break;
    }
  } else if (archetype === 'twin_anchors') {
    const first = pickWeightedAnchor();
    if (first) tryAdd(first, undefined, true);
    const second = pickWeightedAnchor(first ?? undefined);
    if (second) tryAdd(second, undefined, true);
    let safety = 0;
    while (spentThreat < budget - 0.4 && spawns.length < Math.min(maxTotalCap, hardMode ? 7 : 5) && safety++ < 12) {
      const k = lightMeleePool.length > 0 ? pickWeightedLight() : rng.pick(pool);
      if (!tryAdd(k)) break;
    }
  } else if (archetype === 'swarm_rush') {
    const rushPool = nonRangedPool.length > 0 ? nonRangedPool : pool;
    const packKind = rng.pick(rushPool);
    // Spawn a cohesive pack + 1-2 mixed flankers for crisp Dash-kiting!
    let safety = 0;
    while (spentThreat < budget - 0.2 && spawns.length < maxTotalCap && safety++ < 18) {
      const k = rng.chance(0.58) ? packKind : rng.pick(rushPool);
      if (!tryAdd(k)) break;
    }
  } else if (archetype === 'tactical_crossfire') {
    const targetRanged = Math.min(maxRangedCap, (fl <= 2 ? 2 : 3) + (hardMode ? 1 : 0));
    for (let i = 0; i < targetRanged; i++) {
      if (byRole.ranged.length > 0) tryAdd(rng.pick(byRole.ranged), undefined, i < 2);
    }
    // Add frontline screeners so snipers aren't alone
    if (byRole.heavy.length > 0 && spentThreat + 2.5 <= budget + 0.6) {
      tryAdd(rng.pick(byRole.heavy));
    }
    let safety = 0;
    while (spentThreat < budget - 0.3 && spawns.length < maxTotalCap && safety++ < 14) {
      const k = lightMeleePool.length > 0 ? pickWeightedLight() : rng.pick(pool);
      if (!tryAdd(k)) break;
    }
  } else if (archetype === 'champion_guard') {
    const champs: ChampionKind[] = ['crimson', 'swift', 'arcane', 'gilded'];
    const champKind = rng.pick(champs);
    const center = pickWeightedAnchor() ?? rng.pick(pool);
    tryAdd(center, champKind, true);
    let safety = 0;
    while (spentThreat < budget - 0.3 && spawns.length < Math.min(maxTotalCap, hardMode ? 8 : 6) && safety++ < 14) {
      const k = rng.chance(0.35) && byRole.ranged.length > 0 ? rng.pick(byRole.ranged) : pickWeightedLight();
      if (!tryAdd(k)) break;
    }
  } else {
    // 'mixed_garrison': 1 anchor + 1-2 ranged + melee/skirmisher escort
    const anchor = pickWeightedAnchor();
    if (anchor) tryAdd(anchor, undefined, true);
    if (byRole.ranged.length > 0) tryAdd(rng.pick(byRole.ranged), undefined, true);
    let safety = 0;
    while (spentThreat < budget - 0.3 && spawns.length < maxTotalCap && safety++ < 16) {
      const pickRanged = byRole.ranged.length > 0 && rangedCount < maxRangedCap && rng.chance(0.34);
      const k = pickRanged ? rng.pick(byRole.ranged) : pickWeightedLight();
      if (!tryAdd(k)) break;
    }
  }

  // Guarantee at least 2 enemies in any combat room
  while (spawns.length < 2) {
    const fallback = lightMeleePool.length > 0 ? rng.pick(lightMeleePool) : rng.pick(pool);
    spawns.push({ kind: fallback });
    spentThreat += ENEMY_ARCHETYPES[fallback].threatCost;
  }

  return {
    archetype,
    budget,
    spentThreat: Math.round(spentThreat * 10) / 10,
    spawns,
    maxTotalCap,
    maxRangedCap,
    maxAnchorCap,
  };
}

function populateCombatRoom(
  room: RoomData,
  rng: SeededRNG,
  floorLevel: number,
  curse: FloorCurse,
  chestBudget: { remaining: number },
  directorState?: { lastArchetype?: EncounterArchetype },
  hardMode = false,
): void {
  const biomeSet = BIOME_TEMPLATES[floorLevel];
  const template = biomeSet && biomeSet.length > 0 && rng.chance(0.62) ? rng.pick(biomeSet) : rng.pick(COMBAT_TEMPLATES);
  const flipX = rng.chance(0.5);
  const flipY = rng.chance(0.5);

  const tiles = emptyTiles();
  for (let r = 0; r < ROOM_ROWS; r++) {
    for (let c = 0; c < ROOM_COLS; c++) {
      const sr = flipY ? ROOM_ROWS - 1 - r : r;
      const sc = flipX ? ROOM_COLS - 1 - c : c;
      let t = charToTile(template[sr][sc]);
      if (flipX) {
        if (t === 'water_e') t = 'water_w';
        else if (t === 'water_w') t = 'water_e';
      }
      if (flipY) {
        if (t === 'water_n') t = 'water_s';
        else if (t === 'water_s') t = 'water_n';
      }
      // Under Curse of Volatile Stone, replace some urns/rocks with explosive powder kegs!
      if (curse === 'powder_kegs' && (t === 'urn' || t === 'rock') && rng.chance(0.42)) {
        t = 'barrel';
      }
      tiles[r][c] = t;
    }
  }
  clearDoorClearances(tiles);
  room.tiles = tiles;

  const spawnCandidates: [number, number][] = [];
  for (let r = 1; r < ROOM_ROWS - 1; r++) {
    for (let c = 2; c < ROOM_COLS - 2; c++) {
      const tk = tiles[r][c];
      if (
        tk === 'floor' ||
        tk === 'ice_floor' ||
        tk === 'mycelium' ||
        tk === 'water_n' ||
        tk === 'water_s' ||
        tk === 'water_e' ||
        tk === 'water_w'
      ) {
        spawnCandidates.push([r, c]);
      }
    }
  }
  rng.shuffle(spawnCandidates);

  const plan = buildEncounterPlan(floorLevel, rng, directorState?.lastArchetype, hardMode);
  if (directorState) directorState.lastArchetype = plan.archetype;

  // Prefer room-interior tiles for large Anchors (radius >= 12) so giant beasts never wedge into tight wall corners!
  const openInterior: [number, number][] = [];
  const perimeterTiles: [number, number][] = [];
  for (const tileCoord of spawnCandidates) {
    const [r, c] = tileCoord;
    if (r >= 2 && r <= ROOM_ROWS - 3 && c >= 3 && c <= ROOM_COLS - 4) {
      openInterior.push(tileCoord);
    } else {
      perimeterTiles.push(tileCoord);
    }
  }
  const orderedSpots: [number, number][] = [...openInterior, ...perimeterTiles];
  const sortedSpawns = [...plan.spawns].sort(
    (a, b) => ENEMY_ARCHETYPES[b.kind].radius - ENEMY_ARCHETYPES[a.kind].radius,
  );

  const count = Math.min(orderedSpots.length, sortedSpawns.length);
  for (let i = 0; i < count; i++) {
    const [r, c] = orderedSpots[i];
    const pos = tileCenter(c, r);
    const spec = sortedSpawns[i];
    room.enemies.push(spawnEnemy(spec.kind, pos.x, pos.y, floorLevel, spec.forcedChampion, rng, hardMode));
  }

  // Scarce Combat Room Locked Chest (capped per floor so upgrades & Keys stay precious!)
  if (chestBudget.remaining > 0 && rng.chance(0.22)) {
    const chestSpot = orderedSpots.find(
      ([r, c], idx) => idx >= count && tiles[r][c] === 'floor' && r >= 1 && r <= ROOM_ROWS - 2 && c >= 2 && c <= ROOM_COLS - 3,
    );
    if (chestSpot) {
      const pos = tileCenter(chestSpot[1], chestSpot[0]);
      const isGilded = rng.chance(0.15);
      const isMimic = rng.chance(isGilded ? 0.22 : 0.28);
      room.chests.push(makeChest(pos.x, pos.y, isGilded ? 'gilded' : 'iron', isMimic, rng));
      chestBudget.remaining -= 1;
    }
  }
}

/**
 * Populates a floor's Treasure Secret Vault (`type: 'secret'`) with 1 of 6 curated Underdark room archetypes.
 * Always preserves the secret-room smuggler NPC (Grisk/Barnaby) and the Tier IV–VI Psionic Shrine to Mind-Flayer Deep.
 */
export function populateSecretVault(
  room: RoomData,
  rng: SeededRNG,
  floorLevel: number,
  lootPool: LootPoolState,
  forcedVariant?: SecretVaultVariant,
  secretEligibility?: SecretFloorEligibility,
): void {
  const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
  const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
  const variant = forcedVariant ?? rng.pick(ALL_SECRET_VAULT_VARIANTS);

  room.secretVaultVariant = variant;
  room.cleared = true;
  room.enemies = [];
  room.pickups = [];
  room.pedestals = [];
  room.machines = [];
  room.chests = [];
  room.barrels = [];

  const tiles = emptyTiles();
  tiles[1][1] = 'urn';
  tiles[1][11] = 'urn';
  tiles[5][1] = 'urn';
  tiles[5][11] = 'urn';

  room.npc = { id: floorLevel % 2 === 1 ? 'grisk' : 'barnaby', x: cx - 104, y: cy - 52, spokeCount: 0 };

  // v6.1 Secret Floor Exclusivity & Once-Per-Run Guards:
  // Each secret branch is strictly accessible once per run, and a Secret Treasure Vault NEVER
  // spawns both secret-floor shrines at once (Tiers IV–V roll 1 eligible shrine at a single slot).
  const eligibleShrines: Array<'psionic_shrine' | 'tidal_sluice'> = [];
  if (floorLevel >= 4 && floorLevel <= 6 && !secretEligibility?.visitedMindflayer) {
    eligibleShrines.push('psionic_shrine');
  }
  if (floorLevel >= 2 && floorLevel <= 5 && !secretEligibility?.visitedBlackLoch) {
    eligibleShrines.push('tidal_sluice');
  }
  if (eligibleShrines.length > 0) {
    const chosenShrine = eligibleShrines.length === 1 ? eligibleShrines[0] : rng.pick(eligibleShrines);
    room.machines.push({
      id: nextMachineId++,
      kind: chosenShrine,
      x: cx + 104,
      y: cy - 48,
      usesLeft: 1,
      cooldown: 0,
      costTeeth: chosenShrine === 'psionic_shrine' ? 25 : 20,
    });
  }

  switch (variant) {
    case 'gilded_cache': {
      tiles[2][3] = 'cracked_rock';
      tiles[4][9] = 'cracked_rock';
      room.chests.push(makeChest(cx, cy - 6, 'gilded', rng.chance(0.2), rng));
      room.pickups.push(
        makePickup('tooth_pile', cx - 44, cy + 32, 0, 0, undefined, undefined, rng),
        makePickup(rng.chance(0.55) ? 'bomb' : 'key', cx + 44, cy + 32, 0, 0, undefined, undefined, rng),
      );
      break;
    }
    case 'arcade_alcove': {
      const gameId = rng.pick(ALL_ARCADE_GAMES);
      room.machines.push({
        id: nextMachineId++,
        kind: 'arcade_cabinet',
        cabinetGame: gameId,
        x: cx,
        y: cy - 4,
        usesLeft: 2,
        maxUses: 2,
        playsUsed: 0,
        cooldown: 0,
        costTeeth: 8, // Discounted smuggler cabinet (2 plays max)
      });
      room.pickups.push(
        makePickup('tooth_pile', cx - 58, cy + 32, 0, 0, undefined, undefined, rng),
        makePickup('bomb', cx + 58, cy + 32, 0, 0, undefined, undefined, rng),
      );
      break;
    }
    case 'slot_parlor': {
      tiles[1][3] = 'cracked_rock';
      tiles[5][9] = 'cracked_rock';
      room.machines.push({
        id: nextMachineId++,
        kind: 'slot_machine',
        x: cx,
        y: cy - 4,
        usesLeft: 4,
        maxUses: 4,
        playsUsed: 0,
        cooldown: 0,
        costTeeth: 6, // Discounted secret parlor machine (4 spins max)
        lastReels: ['tooth', 'eye', 'crown'],
        spinTimer: 0,
        spinDuration: 1.45,
        pendingSlotSpin: null,
      });
      room.pickups.push(
        makePickup('tooth_pile', cx - 56, cy + 34, 0, 0, undefined, undefined, rng),
        makePickup('tooth', cx + 56, cy + 34, 0, 0, undefined, undefined, rng),
      );
      break;
    }
    case 'smuggler_pantry': {
      tiles[2][3] = 'barrel';
      tiles[4][9] = 'barrel';
      const feastId = pickFoodRelicFromPool(rng, lootPool);
      room.pedestals.push(makePedestal(cx, cy - 4, 'relic', feastId, undefined, undefined, rng));
      room.pickups.push(
        makePickup('half_heart', cx - 48, cy + 34, 0, 0, undefined, undefined, rng),
        makePickup('tooth', cx + 48, cy + 34, 0, 0, undefined, undefined, rng),
      );
      break;
    }
    case 'alchemist_stash': {
      tiles[2][3] = 'pillar';
      tiles[4][9] = 'pillar';
      room.chests.push(makeChest(cx, cy - 22, 'iron', false, rng));
      room.pickups.push(
        makePickup('scroll', cx - 54, cy + 8, 0, 0, undefined, pickScrollFromPool(rng), rng),
        makePickup('scroll', cx + 54, cy + 8, 0, 0, undefined, pickScrollFromPool(rng), rng),
        makePickup('astral_heart', cx - 26, cy + 38, 0, 0, undefined, undefined, rng),
        makePickup('bone_armor', cx + 26, cy + 38, 0, 0, undefined, undefined, rng),
      );
      break;
    }
    case 'forgotten_forge': {
      tiles[1][3] = 'pillar';
      tiles[5][9] = 'pillar';
      tiles[5][3] = 'cracked_rock';
      tiles[1][9] = 'cracked_rock';
      const isFusion = rng.chance(0.5);
      room.machines.push({
        id: nextMachineId++,
        kind: isFusion ? 'fusion' : 'reroll',
        x: cx,
        y: cy - 4,
        usesLeft: isFusion ? 1 : 2,
        cooldown: 0,
        costTeeth: isFusion ? 10 : 5, // Discounted secret forge!
      });
      room.pickups.push(makePickup('tooth_pile', cx, cy + 36, 0, 0, undefined, undefined, rng));
      break;
    }
  }

  clearDoorClearances(tiles);
  room.tiles = tiles;
  promoteBarrelsInRoom(room);
}

/**
 * Populates a floor's Hidden Combat Miniboss Den (`type: 'secret_combat'`) with 1 of 4 high-reward ambush encounters.
 */
export function populateSecretCombatRoom(
  room: RoomData,
  rng: SeededRNG,
  floorLevel: number,
  hardMode = false,
  forcedVariant?: SecretCombatVariant,
): void {
  const fl = Math.max(1, Math.min(MAX_FLOOR_LEVEL, floorLevel));
  const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
  const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
  const variant = forcedVariant ?? rng.pick(ALL_SECRET_COMBAT_VARIANTS);

  room.secretCombatVariant = variant;
  room.cleared = false;
  room.clearRewardGiven = false;
  room.bossIntroShown = false;
  room.enemies = [];
  room.pickups = [];
  room.pedestals = [];
  room.machines = [];
  room.chests = [];
  room.barrels = [];

  const tiles = emptyTiles();
  tiles[1][2] = 'pillar';
  tiles[1][10] = 'pillar';
  tiles[5][2] = 'pillar';
  tiles[5][10] = 'pillar';
  tiles[2][4] = 'barrel';
  tiles[4][8] = 'barrel';
  tiles[2][1] = 'urn';
  tiles[4][11] = 'urn';
  clearDoorClearances(tiles);
  room.tiles = tiles;
  promoteBarrelsInRoom(room);

  const pool = getFloorEnemyPool(fl);
  const escortPool = pool.filter(
    (k) =>
      ENEMY_ARCHETYPES[k].role === 'swarm' ||
      ENEMY_ARCHETYPES[k].role === 'skirmisher' ||
      ENEMY_ARCHETYPES[k].role === 'ranged',
  );
  const pickEscort = (): EnemyKind => rng.pick(escortPool.length > 0 ? escortPool : pool);

  switch (variant) {
    case 'apex_miniboss': {
      const apexKind = TIER_APEX_MINIBOSS_KINDS[fl] ?? 'ossuary_hulk';
      const apex = spawnEnemy(apexKind, cx, cy - 8, fl, rng.chance(0.5) ? 'crimson' : 'gilded', rng, hardMode);
      apex.isApexMiniboss = true;
      apex.maxHp = Math.round(apex.maxHp * 1.9);
      apex.hp = apex.maxHp;
      apex.radius = Math.min(20, Math.round(apex.radius * 1.15));
      apex.name = `APEX ${apex.name}`;
      room.enemies.push(apex);
      room.enemies.push(
        spawnEnemy(pickEscort(), cx - 92, cy + 36, fl, 'none', rng, hardMode),
        spawnEnemy(pickEscort(), cx + 92, cy + 36, fl, 'none', rng, hardMode),
      );
      room.bossName = apex.name;
      room.bossSubtitle = 'HIDDEN APEX MINIBOSS · ELITE RELIC SPOILS';
      break;
    }
    case 'rogue_champion': {
      const champKinds: HeroEnemyKind[] = [
        'hero_fighter',
        'hero_barbarian',
        'hero_wizard',
        'hero_ranger',
        'hero_rogue',
      ];
      const chosenHero = rng.pick(champKinds);
      const heroLv = Math.min(4, Math.max(1, Math.ceil(fl / 2) + (fl >= 2 ? 1 : 0)));
      const champ = spawnEnemy(chosenHero, cx, cy - 8, heroLv, 'none', rng, hardMode);
      champ.isApexMiniboss = true;
      champ.maxHp = Math.round(champ.maxHp * 1.45);
      champ.hp = champ.maxHp;
      champ.name = `ROGUE ${champ.name}`;
      room.enemies.push(champ);
      room.enemies.push(
        spawnEnemy(pickEscort(), cx - 92, cy + 32, fl, 'none', rng, hardMode),
        spawnEnemy(pickEscort(), cx + 92, cy + 32, fl, 'none', rng, hardMode),
      );
      room.bossName = champ.name;
      room.bossSubtitle = 'RENEGADE GUILD CHAMPION · +1 BOUNTY SEAL';
      break;
    }
    case 'mimic_nest': {
      const alphaMimic = spawnEnemy('chest_mimic', cx - 54, cy + 10, fl, 'gilded', rng, hardMode);
      alphaMimic.isGildedMimic = true;
      alphaMimic.isApexMiniboss = true;
      alphaMimic.maxHp = Math.round(alphaMimic.maxHp * 1.55);
      alphaMimic.hp = alphaMimic.maxHp;
      alphaMimic.name = 'GILDED ALPHA MIMIC';
      const ironMimic = spawnEnemy('chest_mimic', cx + 54, cy + 10, fl, 'none', rng, hardMode);
      room.enemies.push(alphaMimic, ironMimic);
      // Genuine vault chest + tooth hoard waiting for the victor!
      room.chests.push(makeChest(cx, cy - 34, 'gilded', false, rng));
      room.pickups.push(makePickup('tooth_pile', cx, cy + 46, 0, 0, undefined, undefined, rng));
      room.bossName = 'GILDED MIMIC BROOD';
      room.bossSubtitle = 'GUARDING A GENUINE VAULT CHEST';
      break;
    }
    case 'cursed_reliquary': {
      const anchorPool = pool.filter(
        (k) => ENEMY_ARCHETYPES[k].role === 'heavy' || ENEMY_ARCHETYPES[k].role === 'weird',
      );
      const leaderKind = anchorPool.length > 0 ? rng.pick(anchorPool) : pickEscort();
      const leader = spawnEnemy(leaderKind, cx, cy - 10, fl, rng.chance(0.5) ? 'arcane' : 'crimson', rng, hardMode);
      leader.isApexMiniboss = true;
      leader.maxHp = Math.round(leader.maxHp * 1.4);
      leader.hp = leader.maxHp;
      leader.name = `CURSED ${leader.name}`;
      room.enemies.push(leader);
      const flankSpots: [number, number][] = [
        [cx - 94, cy + 28],
        [cx + 94, cy + 28],
        [cx, cy + 52],
      ];
      for (const [fx, fy] of flankSpots) {
        room.enemies.push(spawnEnemy(pickEscort(), fx, fy, fl, 'none', rng, hardMode));
      }
      room.bossName = 'CURSED RELIQUARY GUARD';
      room.bossSubtitle = 'VANQUISH TO UNSEAL AN OCULAR STALK';
      break;
    }
  }
}

function populateSpecialRoom(
  room: RoomData,
  rng: SeededRNG,
  floorLevel: number,
  lootPool: LootPoolState,
  hardMode = false,
  curse: FloorCurse = 'none',
  secretEligibility?: SecretFloorEligibility,
): void {
  const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
  const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;

  if (room.type === 'start') {
    room.tiles = emptyTiles();
    room.tiles[1][1] = 'urn';
    room.tiles[1][11] = 'urn';
    room.tiles[5][1] = 'urn';
    room.tiles[5][11] = 'urn';
    room.cleared = true;
    room.visited = true;
    if (floorLevel === 1) {
      room.npc = { id: 'barnaby', x: cx + 126, y: cy - 62, spokeCount: 0 };
    }
    return;
  }

  if (room.type === 'reliquary') {
    const tiles = emptyTiles();
    tiles[1][3] = 'pillar';
    tiles[1][9] = 'pillar';
    tiles[5][3] = 'pillar';
    tiles[5][9] = 'pillar';
    tiles[2][2] = 'urn';
    tiles[4][10] = 'urn';
    clearDoorClearances(tiles);
    room.tiles = tiles;
    room.cleared = true;

    const eyeId = pickEyeFromPool(rng, lootPool, true);
    room.pedestals.push(makePedestal(cx, cy, 'eye', eyeId, undefined, undefined, rng));
    return;
  }

  if (room.type === 'shop') {
    const tiles = emptyTiles();
    tiles[1][2] = 'pillar';
    tiles[1][10] = 'pillar';
    tiles[5][2] = 'urn';
    tiles[5][10] = 'urn';
    clearDoorClearances(tiles);
    room.tiles = tiles;
    room.cleared = true;
    room.npc = { id: 'morgath', x: cx - 12, y: cy - 58, spokeCount: 0 };

    // Persistent Spire Donation Coffer in upper-left alcove + Restock Lever (150T Treasury Milestone!) in upper-right!
    room.machines.push({
      id: nextMachineId++,
      kind: 'donation_coffer',
      x: cx - 124,
      y: cy - 54,
      usesLeft: 999,
      cooldown: 0,
      costTeeth: 5,
      jammed: false,
      depositsThisFloor: 0,
    });
    if (progression.hasTreasuryMilestone(150)) {
      room.machines.push({
        id: nextMachineId++,
        kind: 'restock_lever',
        x: cx + 124,
        y: cy - 54,
        usesLeft: 3,
        cooldown: 0,
        costTeeth: 10,
      });
    }

    populateShopMerchandise(room, rng, floorLevel, lootPool, curse);
    return;
  }

  if (room.type === 'casino') {
    // THE GILDED GULLET (Underdark Casino) — hosted by Sly-Tooth Grisk!
    const tiles = emptyTiles();
    clearDoorClearances(tiles);
    room.tiles = tiles;
    room.cleared = true;
    room.npc = { id: 'grisk', x: cx, y: cy - 66, spokeCount: 0 };

    room.machines.push(
      {
        id: nextMachineId++,
        kind: 'slot_machine',
        x: cx - 92,
        y: cy + 4,
        usesLeft: 6,
        maxUses: 6,
        playsUsed: 0,
        cooldown: 0,
        costTeeth: 7,
        lastReels: ['tooth', 'eye', 'crown'],
        spinTimer: 0,
        spinDuration: 1.45,
        pendingSlotSpin: null,
      },
      {
        id: nextMachineId++,
        kind: 'shell_game',
        x: cx,
        y: cy + 6,
        usesLeft: 3,
        maxUses: 3,
        playsUsed: 0,
        cooldown: 0,
        costTeeth: 10,
      },
      {
        id: nextMachineId++,
        kind: 'fortune_wheel',
        x: cx + 92,
        y: cy + 4,
        usesLeft: 2,
        maxUses: 2,
        playsUsed: 0,
        cooldown: 0,
        costTeeth: 22,
      },
    );
    return;
  }

  if (room.type === 'arcade') {
    // THE SUNKEN ARCADE (Svirfneblin Minigame Parlor) — hosted by Old Tink-Spindle!
    // Randomly selects 3 distinct cabinets from the 6 classic Underdark retro minigames (capped at 2 plays per cabinet per visit).
    const tiles = emptyTiles();
    clearDoorClearances(tiles);
    room.tiles = tiles;
    room.cleared = true;
    room.npc = { id: 'tink', x: cx - 118, y: cy - 58, spokeCount: 0 };

    const pickedGames = rng.shuffle([...ALL_ARCADE_GAMES]).slice(0, 3);
    const cabXs = [cx - 88, cx, cx + 88];
    for (let i = 0; i < 3; i++) {
      room.machines.push({
        id: nextMachineId++,
        kind: 'arcade_cabinet',
        cabinetGame: pickedGames[i],
        x: cabXs[i],
        y: cy + 12,
        usesLeft: 2,
        maxUses: 2,
        playsUsed: 0,
        cooldown: 0,
        costTeeth: 10,
      });
    }
    room.machines.push({
      id: nextMachineId++,
      kind: 'prize_counter',
      x: cx + 114,
      y: cy - 56,
      usesLeft: 99,
      cooldown: 0,
      prizeStock: {
        supply_pack: 2,
        aegis_pack: 2,
        feast_box: 1,
        eye_capsule: 1,
        guild_seal: 1,
        tier_catalyst: 1,
        arcade_relic: 1,
      },
    });
    return;
  }

  if (room.type === 'treasury') {
    // THE SPIRE TREASURY (Grand Donation Vault & Tooth Hoard)
    const tiles = emptyTiles();
    clearDoorClearances(tiles);
    room.tiles = tiles;
    room.cleared = true;
    room.npc = { id: floorLevel % 2 === 0 ? 'barnaby' : 'morgath', x: cx - 116, y: cy - 54, spokeCount: 0 };

    room.machines.push({
      id: nextMachineId++,
      kind: 'donation_coffer',
      x: cx,
      y: cy - 10,
      usesLeft: 999,
      cooldown: 0,
      costTeeth: 5,
      jammed: false,
      depositsThisFloor: 0,
    });
    // Gleaming tooth piles & vault bonus!
    room.pickups.push(
      makePickup('tooth_pile', cx - 64, cy + 30, 0, 0, undefined, undefined, rng),
      makePickup('tooth_pile', cx + 64, cy + 30, 0, 0, undefined, undefined, rng),
    );
    if (rng.chance(0.55)) {
      room.pickups.push(makePickup('key', cx, cy + 42, 0, 0, undefined, undefined, rng));
    }
    return;
  }

  if (room.type === 'altar') {
    // ALTAR OF GRAFTING: Reroll Crucible (7T, 2x), Anvil of Fusion (14T, 1x), Blood Offering Bowl (2x)
    const tiles = emptyTiles();
    tiles[1][2] = 'pillar';
    tiles[1][10] = 'pillar';
    tiles[5][2] = 'pillar';
    tiles[5][10] = 'pillar';
    tiles[2][1] = 'urn';
    tiles[4][11] = 'urn';
    clearDoorClearances(tiles);
    room.tiles = tiles;
    room.cleared = true;
    room.npc = { id: 'tink', x: cx, y: cy - 66, spokeCount: 0 };

    room.machines.push(
      { id: nextMachineId++, kind: 'reroll', x: cx - 82, y: cy - 4, usesLeft: 2, cooldown: 0, costTeeth: 7 },
      { id: nextMachineId++, kind: 'fusion', x: cx, y: cy - 8, usesLeft: 1, cooldown: 0, costTeeth: 14 },
      { id: nextMachineId++, kind: 'blood_bowl', x: cx + 82, y: cy - 4, usesLeft: 2, cooldown: 0 },
    );
    return;
  }

  if (room.type === 'arena') {
    // GAZE CHALLENGE ARENA: Peaceful until touching the central Challenge Idol -> 3-wave ambush -> Eye + Relic!
    const tiles = emptyTiles();
    tiles[1][3] = 'pillar';
    tiles[1][9] = 'pillar';
    tiles[5][3] = 'pillar';
    tiles[5][9] = 'pillar';
    tiles[2][2] = 'barrel';
    tiles[4][10] = 'barrel';
    clearDoorClearances(tiles);
    room.tiles = tiles;
    room.cleared = true;
    room.arena = {
      active: false,
      completed: false,
      wave: 0,
      maxWaves: 3,
      waveDelayTimer: 0,
    };
    return;
  }

  if (room.type === 'secret') {
    populateSecretVault(room, rng, floorLevel, lootPool, undefined, secretEligibility);
    return;
  }

  if (room.type === 'secret_combat') {
    populateSecretCombatRoom(room, rng, floorLevel, hardMode);
    return;
  }

  if (room.type === 'boss') {
    const tiles = emptyTiles();
    if (floorLevel === 1) {
      // Depth I Ossuary Warden Arena: 4 stone crypt sarcophagi (smashable in Phase II!) + 2 glowing braziers!
      tiles[1][2] = 'sarcophagus';
      tiles[1][10] = 'sarcophagus';
      tiles[5][2] = 'sarcophagus';
      tiles[5][10] = 'sarcophagus';
      tiles[3][2] = 'brazier';
      tiles[3][10] = 'brazier';
    } else if (floorLevel === 2) {
      // Depth II Bloat-Slime Matriarch Cistern Arena: pillars + flooded current trenches + 2 bubbling ooze grates!
      tiles[1][2] = 'pillar';
      tiles[1][10] = 'pillar';
      tiles[5][2] = 'pillar';
      tiles[5][10] = 'pillar';
      tiles[1][4] = 'water_e';
      tiles[1][5] = 'water_e';
      tiles[1][7] = 'water_e';
      tiles[1][8] = 'water_e';
      tiles[5][4] = 'water_w';
      tiles[5][5] = 'water_w';
      tiles[5][7] = 'water_w';
      tiles[5][8] = 'water_w';
      tiles[2][3] = 'slime_vent';
      tiles[4][9] = 'slime_vent';
    } else if (floorLevel === 3) {
      // Depth III Malakor Crucible Arena: 4 electrified corner pillars (Conduit Surge!) + 4 volatile alchemy flasks!
      tiles[1][2] = 'pillar';
      tiles[1][10] = 'pillar';
      tiles[5][2] = 'pillar';
      tiles[5][10] = 'pillar';
      tiles[2][1] = 'urn';
      tiles[4][1] = 'urn';
      tiles[2][11] = 'urn';
      tiles[4][11] = 'urn';
    } else if (floorLevel === 4) {
      // Depth IV Ignis-Kar Forge Arena: 4 corner Magma Vents (awaken in Phase II!), 2 obsidian pillars & corner lava pits!
      tiles[0][0] = 'pit';
      tiles[0][12] = 'pit';
      tiles[6][0] = 'pit';
      tiles[6][12] = 'pit';
      tiles[1][2] = 'lava_vent';
      tiles[1][10] = 'lava_vent';
      tiles[5][2] = 'lava_vent';
      tiles[5][10] = 'lava_vent';
      tiles[3][2] = 'pillar';
      tiles[3][10] = 'pillar';
    } else if (floorLevel === 5) {
      // Depth V Velora Hoarfrost Arena: 4 Reflective Frost Prism Pillars + 4 Frozen Reliquary blocks!
      tiles[1][2] = 'prism_pillar';
      tiles[1][10] = 'prism_pillar';
      tiles[5][2] = 'prism_pillar';
      tiles[5][10] = 'prism_pillar';
      tiles[2][1] = 'urn';
      tiles[4][1] = 'urn';
      tiles[2][11] = 'urn';
      tiles[4][11] = 'urn';
    } else if (floorLevel === 6) {
      // Depth VI Xylos Mycelial Overmind Arena: Creeping Mycelium root patches + 4 Volatile Spore Bulbs + Spore Pods!
      tiles[1][2] = 'spore_bulb';
      tiles[1][10] = 'spore_bulb';
      tiles[5][2] = 'spore_bulb';
      tiles[5][10] = 'spore_bulb';
      for (const [mr, mc] of [
        [2, 5], [2, 6], [2, 7],
        [3, 5], [3, 6], [3, 7],
        [4, 5], [4, 6], [4, 7],
        [1, 6], [5, 6],
      ]) {
        tiles[mr][mc] = 'mycelium';
      }
      tiles[2][1] = 'urn';
      tiles[4][1] = 'urn';
      tiles[2][11] = 'urn';
      tiles[4][11] = 'urn';
    } else if (floorLevel === 7) {
      // Depth VII Astraeos Grand Astrolabe Arena: 4 starfield corner chasms, 4 paired Warp Sigils & 4 Star-Glass Orreries!
      tiles[0][0] = 'pit';
      tiles[0][12] = 'pit';
      tiles[6][0] = 'pit';
      tiles[6][12] = 'pit';
      tiles[1][2] = 'warp_sigil';
      tiles[1][10] = 'warp_sigil';
      tiles[5][2] = 'warp_sigil';
      tiles[5][10] = 'warp_sigil';
      tiles[2][1] = 'urn';
      tiles[4][1] = 'urn';
      tiles[2][11] = 'urn';
      tiles[4][11] = 'urn';
    } else if (floorLevel === 8) {
      // Depth VIII Xanathos Imperial Throne Arena: 2 flanking Vigilance Obelisks + 2 Imperial Pillars + 4 Obsidian Amphorae!
      tiles[1][2] = 'vigilance_pillar';
      tiles[5][10] = 'vigilance_pillar';
      tiles[5][2] = 'pillar';
      tiles[1][10] = 'pillar';
      tiles[2][1] = 'urn';
      tiles[4][1] = 'urn';
      tiles[2][11] = 'urn';
      tiles[4][11] = 'urn';
    } else {
      tiles[1][2] = 'pillar';
      tiles[1][10] = 'pillar';
      tiles[5][2] = 'pillar';
      tiles[5][10] = 'pillar';
    }
    clearDoorClearances(tiles);
    room.tiles = tiles;

    const bossInfo = FLOOR_BOSSES[Math.min(MAX_FLOOR_LEVEL, floorLevel)];
    const boss = spawnEnemy(bossInfo.kind, cx, cy - 12, floorLevel, undefined, rng, hardMode);
    room.enemies.push(boss);
    room.bossName = boss.name;
    room.bossSubtitle = bossInfo.subtitle;
    room.bossIntroShown = false;
    return;
  }

  if (room.type === 'hero_party') {
    // 4-HERO ADVENTURING PARTY MINIBOSS CHAMBER (1 Guaranteed per Floor, Lv. 1 -> Lv. 4 Scaling!)
    const tiles = emptyTiles();
    tiles[1][3] = 'pillar';
    tiles[1][9] = 'pillar';
    tiles[5][3] = 'pillar';
    tiles[5][9] = 'pillar';
    tiles[2][1] = 'urn';
    tiles[4][11] = 'urn';
    clearDoorClearances(tiles);
    room.tiles = tiles;
    room.cleared = false;

    const plan = rollHeroPartyPlan(floorLevel, rng);
    const formation: [number, number][] = [
      [cx - 32, cy - 34], // Frontline 1
      [cx - 32, cy + 34], // Frontline 2
      [cx + 46, cy - 36], // Backline 1
      [cx + 46, cy + 36], // Backline 2
    ];
    room.heroPartyName = plan.companyName;
    room.heroPartyLevel = plan.level;
    room.heroPartyRankTitle = plan.rank.title;
    room.heroPartyRankColor = plan.rank.color;
    room.bossName = `LV.${plan.level} ${plan.companyName}`;
    room.bossSubtitle = `${plan.rank.title} · ${plan.rank.tacticNote}`;
    room.bossIntroShown = false;
    room.heroPartyRoster = [];

    for (let i = 0; i < plan.members.length; i++) {
      const kind = plan.members[i];
      const [hx, hy] = formation[i];
      const hero = spawnEnemy(kind, hx, hy, plan.level, undefined, rng, hardMode);
      room.enemies.push(hero);
      const meta = HERO_CLASS_META[kind];
      room.heroPartyRoster.push({
        id: hero.id,
        kind,
        shortTag: meta.shortTag,
        accentColor: meta.accentColor,
        maxHp: hero.maxHp,
      });
    }

    // Rank 4 (Tiers VII–VIII Mythril Paragons): plant a central Guild Oath Banner Totem buffing all Heroes until smashed!
    if (plan.rank.rank >= 4) {
      const banner = spawnEnemy('guild_banner', cx, cy, plan.level, 'none', rng, hardMode);
      room.enemies.push(banner);
    }
    return;
  }

  if (room.type === 'pact') {
    const tiles = emptyTiles();
    tiles[1][3] = 'pillar';
    tiles[1][9] = 'pillar';
    tiles[5][3] = 'pillar';
    tiles[5][9] = 'pillar';
    clearDoorClearances(tiles);
    room.tiles = tiles;
    room.cleared = true;
    room.npc = { id: 'vaelora', x: cx, y: cy - 58, spokeCount: 0 };

    const corruptEye = rng.pick<EyeId>(['void', 'cinder', 'tempest', 'ossuary']);
    const pactRelic = pickRelicFromPool(rng, lootPool, true);
    // Pact Deals cost 1 Blood Heart container (2 half-hearts) for corrupted power!
    room.pedestals.push(makePedestal(cx - 52, cy, 'eye', corruptEye, undefined, 2, rng));
    room.pedestals.push(makePedestal(cx + 52, cy, 'relic', pactRelic, undefined, 2, rng));
  }
}

export function generateFloor(
  floorLevel: number,
  baseRng: SeededRNG,
  lootPool: LootPoolState,
  hardMode = false,
  secretEligibility?: SecretFloorEligibility,
): FloorData {
  const rng = baseRng.fork(floorLevel * 7919);

  // Occasional atmospheric Tier Curse on Tiers II..VIII!
  let curse: FloorCurse = 'none';
  if (floorLevel >= 2 && rng.chance(0.42)) {
    curse = rng.pick<FloorCurse>(['blindfolded', 'black_tide', 'powder_kegs']);
  }

  const targetRooms = 11 + floorLevel * 2 + rng.int(0, 1);
  const startGx = 5;
  const startGy = 5;

  const occupied = new Map<string, { gx: number; gy: number; dist: number }>();
  const queue: { gx: number; gy: number; dist: number }[] = [];

  const startCell = { gx: startGx, gy: startGy, dist: 0 };
  occupied.set(roomKey(startGx, startGy), startCell);
  queue.push(startCell);

  const countNeighbors = (gx: number, gy: number): number => {
    let n = 0;
    for (const d of ALL_DIRS) {
      const off = DIR_OFFSETS[d];
      if (occupied.has(roomKey(gx + off.dx, gy + off.dy))) n++;
    }
    return n;
  };

  let attempts = 0;
  while (occupied.size < targetRooms && attempts < 280) {
    attempts++;
    const current = queue.length > 0 ? queue.shift()! : rng.pick(Array.from(occupied.values()));
    const dirs = rng.shuffle([...ALL_DIRS]);
    for (const d of dirs) {
      if (occupied.size >= targetRooms) break;
      const off = DIR_OFFSETS[d];
      const nx = current.gx + off.dx;
      const ny = current.gy + off.dy;
      if (nx < 1 || nx > 9 || ny < 1 || ny > 9) continue;
      const k = roomKey(nx, ny);
      if (occupied.has(k)) continue;
      if (countNeighbors(nx, ny) >= 2) continue;
      if (rng.chance(0.58) || occupied.size < 5) {
        const nextCell = { gx: nx, gy: ny, dist: current.dist + 1 };
        occupied.set(k, nextCell);
        queue.push(nextCell);
      }
    }
  }

  const cells = Array.from(occupied.values());
  const deadEnds = cells
    .filter((c) => !(c.gx === startGx && c.gy === startGy) && countNeighbors(c.gx, c.gy) === 1)
    .sort((a, b) => b.dist - a.dist);

  const typeMap = new Map<string, RoomType>();
  typeMap.set(roomKey(startGx, startGy), 'start');

  const sortedByDist = cells
    .filter((c) => !(c.gx === startGx && c.gy === startGy))
    .sort((a, b) => b.dist - a.dist);
  const bossCell = deadEnds[0] ?? sortedByDist[0];
  typeMap.set(roomKey(bossCell.gx, bossCell.gy), 'boss');

  const remainingDeadEnds = deadEnds.filter((c) => c !== bossCell);
  const takeSpecialCell = () =>
    remainingDeadEnds.shift() ??
    sortedByDist.find((c) => !typeMap.has(roomKey(c.gx, c.gy)));

  const reliquaryCell = takeSpecialCell();
  if (reliquaryCell) typeMap.set(roomKey(reliquaryCell.gx, reliquaryCell.gy), 'reliquary');

  const shopCell = takeSpecialCell();
  if (shopCell) typeMap.set(roomKey(shopCell.gx, shopCell.gy), 'shop');

  // Rotate quirky Underdark Special Rooms cleanly across Tiers II–VII so every climb surprises the player!
  // Tier II: Casino (Gilded Gullet), Tier III: Tink's Altar, Tier IV: Sunken Arcade, Tier V: Casino/Arcade, Tier VI: Altar, Tier VII: Arcade/Casino
  if (floorLevel === 2) {
    const cCell = takeSpecialCell();
    if (cCell) typeMap.set(roomKey(cCell.gx, cCell.gy), 'casino');
  } else if (floorLevel === 3 || floorLevel === 6) {
    const altarCell = takeSpecialCell();
    if (altarCell) typeMap.set(roomKey(altarCell.gx, altarCell.gy), 'altar');
  } else if (floorLevel === 4) {
    const arcCell = takeSpecialCell();
    if (arcCell) typeMap.set(roomKey(arcCell.gx, arcCell.gy), 'arcade');
  } else if (floorLevel === 5 || floorLevel === 7) {
    const quirkCell = takeSpecialCell();
    if (quirkCell) {
      const pickQuirk: RoomType = floorLevel === 5 ? (rng.chance(0.55) ? 'casino' : 'arcade') : rng.chance(0.55) ? 'arcade' : 'casino';
      typeMap.set(roomKey(quirkCell.gx, quirkCell.gy), pickQuirk);
    }
  }

  // Occasional Grand Spire Treasury Vault on Tiers IV–VII (guaranteed on Tier V so players see the dedicated Vault!)
  if (floorLevel === 5 || (floorLevel >= 3 && floorLevel <= 7 && rng.chance(0.28))) {
    const tCell = takeSpecialCell();
    if (tCell) typeMap.set(roomKey(tCell.gx, tCell.gy), 'treasury');
  }

  if (floorLevel === 2 || floorLevel === 5 || floorLevel === 8) {
    const heroPartyCell = takeSpecialCell();
    if (heroPartyCell) typeMap.set(roomKey(heroPartyCell.gx, heroPartyCell.gy), 'hero_party');
  } else if (floorLevel >= 3) {
    const challengeRoll = rng.next();
    if (challengeRoll < 0.4) {
      const arenaCell = takeSpecialCell();
      if (arenaCell) typeMap.set(roomKey(arenaCell.gx, arenaCell.gy), 'arena');
    } else if (challengeRoll < 0.65) {
      const heroPartyCell = takeSpecialCell();
      if (heroPartyCell) typeMap.set(roomKey(heroPartyCell.gx, heroPartyCell.gy), 'hero_party');
    }
  }

  // Strictly 1 Ocular Reliquary per tier so builds grow steadily across Tiers I -> VIII instead of snowballing by Tier II!

  // Place Secret Room adjacent to >= 2 rooms (never touching Boss)
  let secretCell: { gx: number; gy: number } | null = null;
  let bestSecretScore = -1;
  for (let gx = 1; gx <= 9; gx++) {
    for (let gy = 1; gy <= 9; gy++) {
      const k = roomKey(gx, gy);
      if (occupied.has(k)) continue;
      let touchesBoss = false;
      let adj = 0;
      for (const d of ALL_DIRS) {
        const off = DIR_OFFSETS[d];
        const nk = roomKey(gx + off.dx, gy + off.dy);
        if (occupied.has(nk)) {
          adj++;
          if (typeMap.get(nk) === 'boss') touchesBoss = true;
        }
      }
      if (!touchesBoss && adj >= 2 && adj > bestSecretScore) {
        bestSecretScore = adj;
        secretCell = { gx, gy };
      }
    }
  }
  if (!secretCell) {
    for (const c of cells) {
      if (typeMap.get(roomKey(c.gx, c.gy)) === 'boss') continue;
      for (const d of ALL_DIRS) {
        const off = DIR_OFFSETS[d];
        const nx = c.gx + off.dx;
        const ny = c.gy + off.dy;
        if (nx >= 1 && nx <= 9 && ny >= 1 && ny <= 9 && !occupied.has(roomKey(nx, ny))) {
          secretCell = { gx: nx, gy: ny };
          break;
        }
      }
      if (secretCell) break;
    }
  }
  if (secretCell) {
    occupied.set(roomKey(secretCell.gx, secretCell.gy), { gx: secretCell.gx, gy: secretCell.gy, dist: 99 });
    typeMap.set(roomKey(secretCell.gx, secretCell.gy), 'secret');
  }

  // Place 2nd Secret Room (Hidden Combat Den) adjacent to strictly 1 non-Boss, non-Start, non-Secret room!
  const collectCombatSecretCandidates = (allowStartNeighbor: boolean, allowMultiNeighbor: boolean): { gx: number; gy: number }[] => {
    const cands: { gx: number; gy: number }[] = [];
    for (let gx = 1; gx <= 9; gx++) {
      for (let gy = 1; gy <= 9; gy++) {
        const k = roomKey(gx, gy);
        if (occupied.has(k)) continue;
        let adj = 0;
        let forbidden = false;
        for (const d of ALL_DIRS) {
          const off = DIR_OFFSETS[d];
          const nk = roomKey(gx + off.dx, gy + off.dy);
          if (occupied.has(nk)) {
            adj++;
            const nType = typeMap.get(nk);
            if (nType === 'boss' || nType === 'secret') forbidden = true;
            if (!allowStartNeighbor && nType === 'start') forbidden = true;
          }
        }
        if (!forbidden && (allowMultiNeighbor ? adj >= 1 : adj === 1)) {
          cands.push({ gx, gy });
        }
      }
    }
    return cands;
  };
  const idealCombatCands = collectCombatSecretCandidates(false, false);
  const fallbackCombatCands =
    idealCombatCands.length > 0
      ? idealCombatCands
      : collectCombatSecretCandidates(true, false);
  const lastResortCombatCands =
    fallbackCombatCands.length > 0
      ? fallbackCombatCands
      : collectCombatSecretCandidates(true, true);
  const secretCombatCell = lastResortCombatCands.length > 0 ? rng.pick(lastResortCombatCands) : null;
  if (secretCombatCell) {
    occupied.set(roomKey(secretCombatCell.gx, secretCombatCell.gy), {
      gx: secretCombatCell.gx,
      gy: secretCombatCell.gy,
      dist: 100,
    });
    typeMap.set(roomKey(secretCombatCell.gx, secretCombatCell.gy), 'secret_combat');
  }

  const rooms = new Map<string, RoomData>();
  for (const [k, cell] of occupied.entries()) {
    const type: RoomType = typeMap.get(k) ?? 'combat';
    const room: RoomData = {
      gx: cell.gx,
      gy: cell.gy,
      type,
      visited: type === 'start',
      cleared: type !== 'combat' && type !== 'boss' && type !== 'hero_party' && type !== 'secret_combat',
      tiles: emptyTiles(),
      doors: {},
      enemies: [],
      pickups: [],
      pedestals: [],
      machines: [],
      chests: [],
      hazardClock: rng.range(0, 2),
      turretTimer: 1.8,
      sarcophagusTimer: rng.range(3.6, 5.2),
      slimeVentTimer: rng.range(2.8, 4.2),
      lavaVentTimer: rng.range(2.6, 3.6),
      decals: [],
      trapdoorOpen: false,
      pactPortalOpen: false,
      roomSeed: rng.int(1, 999999),
    };
    rooms.set(k, room);
  }

  const chestBudget = { remaining: floorLevel <= 3 ? 1 : 2 };
  const directorState: { lastArchetype?: EncounterArchetype } = {};
  for (const room of rooms.values()) {
    for (const dir of ALL_DIRS) {
      const off = DIR_OFFSETS[dir];
      const neighbor = rooms.get(roomKey(room.gx + off.dx, room.gy + off.dy));
      if (!neighbor) continue;

      const isRoomSecret = room.type === 'secret' || room.type === 'secret_combat';
      const isNeighborSecret = neighbor.type === 'secret' || neighbor.type === 'secret_combat';
      if (
        (room.type === 'boss' && isNeighborSecret) ||
        (neighbor.type === 'boss' && isRoomSecret) ||
        (room.type === 'secret' && neighbor.type === 'secret_combat') ||
        (room.type === 'secret_combat' && neighbor.type === 'secret')
      ) {
        continue;
      }

      const isSecretLink = isRoomSecret || isNeighborSecret;
      const needsKey =
        (neighbor.type === 'shop' && room.type !== 'shop') ||
        (neighbor.type === 'reliquary' && floorLevel >= 2 && room.type !== 'reliquary');

      room.doors[dir] = {
        dir,
        targetGx: neighbor.gx,
        targetGy: neighbor.gy,
        targetType: neighbor.type,
        locked: needsKey,
        secretHidden: isSecretLink,
        open: room.cleared && !needsKey && !isSecretLink,
      };
    }

    if (room.type === 'combat') {
      populateCombatRoom(room, rng, floorLevel, curse, chestBudget, directorState, hardMode);
    } else {
      populateSpecialRoom(room, rng, floorLevel, lootPool, hardMode, curse, secretEligibility);
    }
    promoteBarrelsInRoom(room);
  }

  return {
    level: floorLevel,
    biomeName: getBiome(floorLevel).name,
    curse,
    hardMode,
    mapRevealed: false,
    rooms,
    currentGx: startGx,
    currentGy: startGy,
    bossGx: bossCell.gx,
    bossGy: bossCell.gy,
  };
}

export function unlockGuildhallBossDoor(floor: FloorData): void {
  const startRoom = floor.rooms.get(roomKey(5, 5));
  const bossRoom = floor.rooms.get(roomKey(floor.bossGx, floor.bossGy));
  if (startRoom) {
    for (const d of Object.values(startRoom.doors)) {
      if (d && d.targetType === 'boss') {
        d.locked = false;
        d.open = startRoom.cleared && !d.secretHidden;
      }
    }
  }
  if (bossRoom) {
    for (const d of Object.values(bossRoom.doors)) {
      if (d) {
        d.locked = false;
        d.open = bossRoom.cleared && !d.secretHidden;
      }
    }
  }
}

export function unlockLochBossIsland(floor: FloorData): void {
  const causeways: [number, number][] = [
    [5, 4],
    [5, 6],
    [4, 5],
    [6, 5],
  ];
  for (const [gx, gy] of causeways) {
    const r = floor.rooms.get(roomKey(gx, gy));
    if (!r) continue;
    for (const d of Object.values(r.doors)) {
      if (d && d.targetType === 'boss') {
        d.locked = false;
        d.open = r.cleared && !d.secretHidden;
      }
    }
  }
  const bossRoom = floor.rooms.get(roomKey(floor.bossGx, floor.bossGy));
  if (bossRoom) {
    for (const d of Object.values(bossRoom.doors)) {
      if (d) {
        d.locked = false;
        d.open = bossRoom.cleared && !d.secretHidden;
      }
    }
  }
}

/**
 * Generates any of the 3 curated Secret Branch Floors:
 *  - 'guildhall': The Adventurers' Guildhall (7 rooms, 2 War-Banner halls gating Grand Hall Boss High Commander Aldric)
 *  - 'mindflayer_deep': The Mind-Flayer Deep (7 rooms, 3 Illithid archetypes + Elder Brain Xyrath & 3 Orbiting Synapse Nodes)
 *  - 'black_loch': The Black Loch (17-room circular subterranean lake! 3 Sunken Rune Sluices (shatter 2 to unseal Central Spire Island) + S'gothra the Aboleth!)
 */
export function generateSecretFloor(
  secretId: SecretFloorId,
  returnToTier: number,
  baseRng: SeededRNG,
  lootPool: LootPoolState,
  hardMode = false,
): FloorData {
  const rng = baseRng.fork(SeededRNG.hashString(`secret_${secretId}_t${returnToTier}`));
  const effectiveLevel =
    secretId === 'black_loch'
      ? Math.max(3, Math.min(6, returnToTier))
      : secretId === 'guildhall'
        ? Math.max(4, Math.min(7, returnToTier))
        : Math.max(5, Math.min(7, returnToTier));
  const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
  const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;

  const makeBlankRoom = (gx: number, gy: number, type: RoomType): RoomData => ({
    gx,
    gy,
    type,
    visited: type === 'start',
    cleared: type === 'start' || type === 'shop' || type === 'reliquary',
    tiles: emptyTiles(),
    doors: {},
    enemies: [],
    pickups: [],
    pedestals: [],
    machines: [],
    chests: [],
    hazardClock: rng.range(0, 2),
    turretTimer: 2.0,
    sarcophagusTimer: 99,
    slimeVentTimer: 99,
    lavaVentTimer: 99,
    decals: [],
    trapdoorOpen: false,
    pactPortalOpen: false,
    secretPortal: null,
    roomSeed: rng.int(1, 999999),
  });

  const rooms = new Map<string, RoomData>();
  let bossGx = 5;
  let bossGy = 4;

  const linkAllAdjacent = (lockBossDoor: boolean) => {
    for (const room of rooms.values()) {
      for (const dir of ALL_DIRS) {
        const off = DIR_OFFSETS[dir];
        const neighbor = rooms.get(roomKey(room.gx + off.dx, room.gy + off.dy));
        if (!neighbor) continue;
        const locked = lockBossDoor && (neighbor.type === 'boss' || room.type === 'boss');
        room.doors[dir] = {
          dir,
          targetGx: neighbor.gx,
          targetGy: neighbor.gy,
          targetType: neighbor.type,
          locked,
          secretHidden: false,
          open: room.cleared && !locked,
        };
      }
    }
  };

  if (secretId === 'guildhall') {
    // 7-Room Symmetrical Guildhall:
    //        (5,4) Grand Hall [BOSS: ALDRIC, locked until 2 War-Banners shattered!]
    // (3,5) [Banner W] - (4,5) [Barracks W] - (5,5) [Start] - (6,5) [Barracks E] - (7,5) [Banner E]
    //                                          (5,6) [Armory Shop]
    bossGx = 5;
    bossGy = 4;
    const start = makeBlankRoom(5, 5, 'start');
    start.tiles[1][2] = 'pillar';
    start.tiles[1][10] = 'pillar';
    start.tiles[5][2] = 'pillar';
    start.tiles[5][10] = 'pillar';
    start.npc = { id: 'barnaby', x: cx - 92, y: cy - 34, spokeCount: 0 };
    clearDoorClearances(start.tiles);
    rooms.set(roomKey(5, 5), start);

    const armory = makeBlankRoom(5, 6, 'shop');
    populateSpecialRoom(armory, rng, effectiveLevel, lootPool, hardMode, 'none');
    rooms.set(roomKey(5, 6), armory);

    // West & East Barracks Patrols (2-Hero skirmish rooms)
    const westPatrol = makeBlankRoom(4, 5, 'combat');
    westPatrol.tiles[1][3] = 'pillar';
    westPatrol.tiles[5][3] = 'pillar';
    westPatrol.tiles[1][9] = 'pillar';
    westPatrol.tiles[5][9] = 'pillar';
    westPatrol.tiles[2][1] = 'urn';
    westPatrol.tiles[4][11] = 'urn';
    clearDoorClearances(westPatrol.tiles);
    westPatrol.enemies.push(
      spawnEnemy('hero_fighter', cx - 34, cy - 26, effectiveLevel, 'none', rng, hardMode),
      spawnEnemy('hero_ranger', cx + 44, cy + 24, effectiveLevel, 'none', rng, hardMode),
      spawnEnemy('hero_rogue', cx + 36, cy - 30, effectiveLevel, 'none', rng, hardMode),
    );
    rooms.set(roomKey(4, 5), westPatrol);

    const eastPatrol = makeBlankRoom(6, 5, 'combat');
    eastPatrol.tiles[1][2] = 'barrel';
    eastPatrol.tiles[5][10] = 'barrel';
    eastPatrol.tiles[2][4] = 'pillar';
    eastPatrol.tiles[4][8] = 'pillar';
    clearDoorClearances(eastPatrol.tiles);
    eastPatrol.enemies.push(
      spawnEnemy('hero_barbarian', cx - 36, cy + 24, effectiveLevel, 'none', rng, hardMode),
      spawnEnemy('hero_wizard', cx + 46, cy - 26, effectiveLevel, 'none', rng, hardMode),
      spawnEnemy('hero_cleric', cx + 42, cy + 28, effectiveLevel, 'none', rng, hardMode),
    );
    rooms.set(roomKey(6, 5), eastPatrol);

    // West & East War-Banner Halls (shattering BOTH Guild Oath Banners unlocks the Grand Hall!)
    const makeBannerHall = (gx: number, gy: number, company: string, heroes: [HeroEnemyKind, HeroEnemyKind, HeroEnemyKind]): RoomData => {
      const hall = makeBlankRoom(gx, gy, 'hero_party');
      hall.isBannerRoom = true;
      hall.tiles[1][2] = 'pillar';
      hall.tiles[1][10] = 'pillar';
      hall.tiles[5][2] = 'pillar';
      hall.tiles[5][10] = 'pillar';
      hall.tiles[2][1] = 'urn';
      hall.tiles[4][11] = 'urn';
      clearDoorClearances(hall.tiles);
      hall.heroPartyName = company;
      hall.heroPartyLevel = effectiveLevel;
      hall.heroPartyRankTitle = 'GUILD GARRISON';
      hall.heroPartyRankColor = '#ffe066';
      hall.bossName = company;
      hall.bossSubtitle = 'SHATTER THE WAR-BANNER TO UNSEAL THE GRAND HALL';
      hall.bossIntroShown = false;
      hall.heroPartyRoster = [];
      const spots: [number, number][] = [
        [cx - 48, cy - 32],
        [cx + 48, cy - 32],
        [cx, cy + 44],
      ];
      for (let i = 0; i < heroes.length; i++) {
        const hKind = heroes[i];
        const h = spawnEnemy(hKind, spots[i][0], spots[i][1], effectiveLevel, 'none', rng, hardMode);
        hall.enemies.push(h);
        const meta = HERO_CLASS_META[hKind];
        hall.heroPartyRoster.push({
          id: h.id,
          kind: hKind,
          shortTag: meta.shortTag,
          accentColor: meta.accentColor,
          maxHp: h.maxHp,
        });
      }
      hall.enemies.push(spawnEnemy('guild_banner', cx, cy, effectiveLevel, 'none', rng, hardMode));
      return hall;
    };

    rooms.set(roomKey(3, 5), makeBannerHall(3, 5, 'WEST WING GARRISON', ['hero_fighter', 'hero_cleric', 'hero_ranger']));
    rooms.set(roomKey(7, 5), makeBannerHall(7, 5, 'EAST WING GARRISON', ['hero_barbarian', 'hero_wizard', 'hero_rogue']));

    // Grand Hall Boss Room: High Commander Aldric, The Eye-Slayer!
    const grandHall = makeBlankRoom(5, 4, 'boss');
    grandHall.tiles[1][2] = 'pillar';
    grandHall.tiles[1][10] = 'pillar';
    grandHall.tiles[5][2] = 'pillar';
    grandHall.tiles[5][10] = 'pillar';
    grandHall.tiles[2][1] = 'urn';
    grandHall.tiles[4][1] = 'urn';
    grandHall.tiles[2][11] = 'urn';
    grandHall.tiles[4][11] = 'urn';
    clearDoorClearances(grandHall.tiles);
    const aldric = spawnEnemy('boss_aldric', cx, cy - 18, effectiveLevel, 'none', rng, hardMode);
    grandHall.enemies.push(aldric);
    grandHall.bossName = aldric.name;
    grandHall.bossSubtitle = 'THE EYE-SLAYER · GRAND MASTER OF THE GUILD';
    grandHall.bossIntroShown = false;
    rooms.set(roomKey(5, 4), grandHall);

    linkAllAdjacent(true);

    return {
      level: effectiveLevel,
      biomeName: getBiome(effectiveLevel, undefined, 'guildhall').name,
      curse: 'none',
      hardMode,
      mapRevealed: true,
      rooms,
      currentGx: 5,
      currentGy: 5,
      bossGx,
      bossGy,
      secretFloorId: 'guildhall',
      returnToTier,
      guildBannersRemaining: 2,
    };
  }

  // SECRET FLOOR C: THE BLACK LOCH (17-Room Circular Lake Map centered on the Submerged Spire Island!)
  //                 [4,3]Reliq - [5,3]SluiceN - [6,3]Reef
  //                     |             |             |
  //                 [4,4]Kelp  - [5,4]CauseN  - [6,4]Shoals
  //                     |             |             |
  //    [3,5]SluiceW-[4,5]CauseW-[5,5]ABOLETH  -[6,5]CauseE-[7,5]SluiceE
  //                     |             |             |
  //                 [4,6]Trench- [5,6]CauseS  - [6,6]Basin
  //                     |             |             |
  //                 [4,7]Shop  - [5,7]JettyS  - [6,7]Grotto
  if (secretId === 'black_loch') {
    bossGx = 5;
    bossGy = 5;

    // 1. Southern Arrival Jetty (Start)
    const jetty = makeBlankRoom(5, 7, 'start');
    jetty.tiles[0][0] = 'pit';
    jetty.tiles[0][1] = 'pit';
    jetty.tiles[0][11] = 'pit';
    jetty.tiles[0][12] = 'pit';
    jetty.tiles[6][0] = 'pit';
    jetty.tiles[6][12] = 'pit';
    jetty.tiles[2][3] = 'water_n';
    jetty.tiles[2][9] = 'water_n';
    jetty.tiles[4][2] = 'bubble_vent';
    jetty.tiles[4][10] = 'bubble_vent';
    jetty.npc = { id: 'barnaby', x: cx - 96, y: cy - 34, spokeCount: 0 };
    clearDoorClearances(jetty.tiles);
    rooms.set(roomKey(5, 7), jetty);

    // 2. Bone-Raft Black Market Shop (South-West Cove)
    const shop = makeBlankRoom(4, 7, 'shop');
    populateSpecialRoom(shop, rng, effectiveLevel, lootPool, hardMode, 'none');
    shop.tiles[0][0] = 'pit';
    shop.tiles[0][12] = 'pit';
    shop.tiles[6][0] = 'pit';
    shop.tiles[6][12] = 'pit';
    rooms.set(roomKey(4, 7), shop);

    // 3. Drowned Reliquary Cove (North-West Cove — free Eye/Relic + Astral Heart!)
    const reliq = makeBlankRoom(4, 3, 'reliquary');
    populateSpecialRoom(reliq, rng, effectiveLevel, lootPool, hardMode, 'none');
    reliq.tiles[0][0] = 'pit';
    reliq.tiles[0][12] = 'pit';
    reliq.tiles[6][0] = 'pit';
    reliq.tiles[6][12] = 'pit';
    reliq.tiles[2][2] = 'bubble_vent';
    reliq.tiles[4][10] = 'bubble_vent';
    reliq.pickups.push(makePickup('astral_heart', cx, cy + 44, 0, 0, undefined, undefined, rng));
    rooms.set(roomKey(4, 3), reliq);

    // Helper for aquatic Black Loch combat & causeway rooms
    const makeLochCombat = (
      gx: number,
      gy: number,
      template: 'currents_h' | 'currents_v' | 'whirlpool' | 'kelp_reef' | 'abyss_pits',
      kinds: EnemyKind[],
      currentDir: 'water_n' | 'water_s' | 'water_e' | 'water_w' = 'water_n',
    ): RoomData => {
      const r = makeBlankRoom(gx, gy, 'combat');
      r.bubbleVentTimer = 2.6;
      if (template === 'currents_h') {
        for (let c = 3; c <= 9; c++) {
          r.tiles[2][c] = currentDir;
          r.tiles[4][c] = currentDir;
        }
        r.tiles[1][2] = 'pit';
        r.tiles[5][2] = 'pit';
        r.tiles[1][10] = 'pit';
        r.tiles[5][10] = 'pit';
        r.tiles[3][4] = 'bubble_vent';
        r.tiles[3][8] = 'bubble_vent';
      } else if (template === 'currents_v') {
        for (let row = 1; row <= 5; row++) {
          r.tiles[row][4] = currentDir;
          r.tiles[row][8] = currentDir;
        }
        r.tiles[0][0] = 'pit';
        r.tiles[0][12] = 'pit';
        r.tiles[6][0] = 'pit';
        r.tiles[6][12] = 'pit';
        r.tiles[2][6] = 'bubble_vent';
        r.tiles[4][6] = 'bubble_vent';
      } else if (template === 'whirlpool') {
        r.tiles[1][3] = 'water_e';
        r.tiles[1][4] = 'water_e';
        r.tiles[1][8] = 'water_e';
        r.tiles[1][9] = 'water_e';
        r.tiles[5][3] = 'water_w';
        r.tiles[5][4] = 'water_w';
        r.tiles[5][8] = 'water_w';
        r.tiles[5][9] = 'water_w';
        r.tiles[2][2] = 'water_n';
        r.tiles[4][2] = 'water_n';
        r.tiles[2][10] = 'water_s';
        r.tiles[4][10] = 'water_s';
        r.tiles[3][6] = 'bubble_vent';
        r.tiles[2][5] = 'pillar';
        r.tiles[4][7] = 'pillar';
      } else if (template === 'kelp_reef') {
        r.tiles[1][2] = 'pillar';
        r.tiles[5][2] = 'pillar';
        r.tiles[1][10] = 'pillar';
        r.tiles[5][10] = 'pillar';
        r.tiles[2][4] = 'bubble_vent';
        r.tiles[4][8] = 'bubble_vent';
        r.tiles[3][3] = 'water_s';
        r.tiles[3][9] = 'water_n';
        r.tiles[2][1] = 'urn';
        r.tiles[4][11] = 'urn';
      } else {
        r.tiles[1][2] = 'pit';
        r.tiles[1][3] = 'pit';
        r.tiles[5][2] = 'pit';
        r.tiles[5][3] = 'pit';
        r.tiles[1][9] = 'pit';
        r.tiles[1][10] = 'pit';
        r.tiles[5][9] = 'pit';
        r.tiles[5][10] = 'pit';
        r.tiles[3][5] = 'bubble_vent';
        r.tiles[3][7] = 'bubble_vent';
      }
      clearDoorClearances(r.tiles);
      const spots: [number, number][] = [
        [cx - 88, cy - 42],
        [cx + 88, cy - 42],
        [cx - 76, cy + 44],
        [cx + 76, cy + 44],
        [cx, cy - 22],
      ];
      kinds.forEach((k, idx) => {
        const [sx, sy] = spots[idx % spots.length];
        r.enemies.push(spawnEnemy(k, sx, sy, effectiveLevel, undefined, rng, hardMode));
      });
      return r;
    };

    // 4. Three Sunken Rune Sluice Chambers (West 3,5 | North 5,3 | East 7,5 — shatter any 2 to unseal Central Spire Island!)
    const makeSluiceChamber = (gx: number, gy: number, title: string, guards: EnemyKind[]): RoomData => {
      const r = makeBlankRoom(gx, gy, 'combat');
      r.isSluiceRoom = true;
      r.bubbleVentTimer = 2.4;
      r.tiles[0][0] = 'pit';
      r.tiles[0][12] = 'pit';
      r.tiles[6][0] = 'pit';
      r.tiles[6][12] = 'pit';
      r.tiles[1][3] = 'pillar';
      r.tiles[5][3] = 'pillar';
      r.tiles[1][9] = 'pillar';
      r.tiles[5][9] = 'pillar';
      r.tiles[2][4] = 'bubble_vent';
      r.tiles[4][8] = 'bubble_vent';
      clearDoorClearances(r.tiles);
      r.bossName = title;
      r.bossSubtitle = 'SHATTER THE SUNKEN RUNE SLUICE (2 NEEDED TO UNSEAL SPIRE ISLAND)';
      r.bossIntroShown = false;
      r.enemies.push(spawnEnemy('loch_sluice_pylon', cx, cy, effectiveLevel, 'none', rng, hardMode));
      const gSpots: [number, number][] = [
        [cx - 82, cy - 36],
        [cx + 82, cy - 36],
        [cx - 68, cy + 42],
        [cx + 68, cy + 42],
      ];
      guards.forEach((k, idx) => {
        const [sx, sy] = gSpots[idx % gSpots.length];
        r.enemies.push(spawnEnemy(k, sx, sy, effectiveLevel, 'none', rng, hardMode));
      });
      return r;
    };

    rooms.set(roomKey(3, 5), makeSluiceChamber(3, 5, 'WEST RUNE SLUICE', ['kuo_toa_whip', 'chuul_stalker', 'skum_servitor']));
    rooms.set(roomKey(5, 3), makeSluiceChamber(5, 3, 'NORTH RUNE SLUICE', ['sunken_angler', 'abyssal_jelly', 'kuo_toa_whip']));
    rooms.set(roomKey(7, 5), makeSluiceChamber(7, 5, 'EAST RUNE SLUICE', ['chuul_stalker', 'abyssal_jelly', 'skum_servitor']));

    // 5. Outer Cove Combat Rooms (East-South & North-East)
    rooms.set(roomKey(6, 7), makeLochCombat(6, 7, 'kelp_reef', ['skum_servitor', 'skum_servitor', 'kuo_toa_whip', 'abyssal_jelly']));
    rooms.set(roomKey(6, 3), makeLochCombat(6, 3, 'abyss_pits', ['sunken_angler', 'abyssal_jelly', 'abyssal_jelly', 'kuo_toa_whip']));

    // 6. Four Inner Lagoon Corners (forming the circular lake basin)
    rooms.set(roomKey(4, 6), makeLochCombat(4, 6, 'whirlpool', ['skum_servitor', 'skum_servitor', 'chuul_stalker', 'kuo_toa_whip']));
    rooms.set(roomKey(6, 6), makeLochCombat(6, 6, 'abyss_pits', ['kuo_toa_whip', 'abyssal_jelly', 'skum_servitor', 'sunken_angler']));
    rooms.set(roomKey(4, 4), makeLochCombat(4, 4, 'kelp_reef', ['chuul_stalker', 'sunken_angler', 'skum_servitor', 'abyssal_jelly']));
    rooms.set(roomKey(6, 4), makeLochCombat(6, 4, 'whirlpool', ['kuo_toa_whip', 'kuo_toa_whip', 'chuul_stalker', 'abyssal_jelly']));

    // 7. Four Cardinal Submerged Causeways leading inward to the Central Spire Island (5,5)!
    rooms.set(roomKey(5, 6), makeLochCombat(5, 6, 'currents_v', ['skum_servitor', 'skum_servitor', 'kuo_toa_whip', 'abyssal_jelly'], 'water_n'));
    rooms.set(roomKey(5, 4), makeLochCombat(5, 4, 'currents_v', ['sunken_angler', 'chuul_stalker', 'abyssal_jelly', 'kuo_toa_whip'], 'water_s'));
    rooms.set(roomKey(4, 5), makeLochCombat(4, 5, 'currents_h', ['kuo_toa_whip', 'chuul_stalker', 'skum_servitor', 'skum_servitor'], 'water_e'));
    rooms.set(roomKey(6, 5), makeLochCombat(6, 5, 'currents_h', ['sunken_angler', 'abyssal_jelly', 'kuo_toa_whip', 'chuul_stalker'], 'water_w'));

    // 8. Central Spire Island (5,5) — BOSS: S'gothra, Sovereign of the Black Loch!
    const island = makeBlankRoom(5, 5, 'boss');
    island.bubbleVentTimer = 3.0;
    island.tiles[0][0] = 'pit';
    island.tiles[0][1] = 'pit';
    island.tiles[0][11] = 'pit';
    island.tiles[0][12] = 'pit';
    island.tiles[6][0] = 'pit';
    island.tiles[6][1] = 'pit';
    island.tiles[6][11] = 'pit';
    island.tiles[6][12] = 'pit';
    island.tiles[1][2] = 'bubble_vent';
    island.tiles[1][10] = 'bubble_vent';
    island.tiles[5][2] = 'bubble_vent';
    island.tiles[5][10] = 'bubble_vent';
    island.tiles[2][3] = 'water_s';
    island.tiles[2][9] = 'water_s';
    island.tiles[4][3] = 'water_n';
    island.tiles[4][9] = 'water_n';
    clearDoorClearances(island.tiles);
    const aboleth = spawnEnemy('boss_aboleth', cx, cy - 10, effectiveLevel, 'none', rng, hardMode);
    island.enemies.push(aboleth);
    island.bossName = aboleth.name;
    island.bossSubtitle = 'SOVEREIGN OF THE BLACK LOCH · GUARDIAN OF THE SUBMERGED SPIRE';
    island.bossIntroShown = false;
    rooms.set(roomKey(5, 5), island);

    // Link all orthogonal neighbors & lock the 4 Central Spire Island doors until 2 Rune Sluices shatter!
    linkAllAdjacent(true);

    return {
      level: effectiveLevel,
      biomeName: getBiome(effectiveLevel, undefined, 'black_loch').name,
      curse: 'none',
      hardMode,
      mapRevealed: true,
      rooms,
      currentGx: 5,
      currentGy: 7,
      bossGx,
      bossGy,
      secretFloorId: 'black_loch',
      returnToTier,
      lochSluicesRemaining: 2,
    };
  }

  // SECRET FLOOR B: THE MIND-FLAYER DEEP (7-Room Submerged Illithid Grotto!)
  //                  (5,3) [BOSS: XYRATH, ELDER BRAIN]
  // (4,4) [Reliquary] - (5,4) [Synapse Hall] - (6,4) [Brood Cavern]
  // (4,5) [Brine W]   - (5,5) [Arrival Start] - (6,5) [Brine E]
  bossGx = 5;
  bossGy = 3;
  const start = makeBlankRoom(5, 5, 'start');
  start.tiles[0][0] = 'pit';
  start.tiles[0][12] = 'pit';
  start.tiles[6][0] = 'pit';
  start.tiles[6][12] = 'pit';
  start.npc = { id: 'barnaby', x: cx - 94, y: cy - 36, spokeCount: 0 };
  clearDoorClearances(start.tiles);
  rooms.set(roomKey(5, 5), start);

  const makeDeepCombat = (gx: number, gy: number, template: 'trenches' | 'islands' | 'pillars' | 'ring', kinds: EnemyKind[]): RoomData => {
    const r = makeBlankRoom(gx, gy, 'combat');
    if (template === 'trenches') {
      r.tiles[1][2] = 'pit';
      r.tiles[1][3] = 'pit';
      r.tiles[5][2] = 'pit';
      r.tiles[5][3] = 'pit';
      r.tiles[1][9] = 'pit';
      r.tiles[1][10] = 'pit';
      r.tiles[5][9] = 'pit';
      r.tiles[5][10] = 'pit';
      r.tiles[3][4] = 'pillar';
      r.tiles[3][8] = 'pillar';
    } else if (template === 'islands') {
      r.tiles[1][3] = 'pillar';
      r.tiles[5][3] = 'pillar';
      r.tiles[1][9] = 'pillar';
      r.tiles[5][9] = 'pillar';
      r.tiles[2][5] = 'pit';
      r.tiles[4][7] = 'pit';
    } else if (template === 'pillars') {
      r.tiles[1][2] = 'pillar';
      r.tiles[1][10] = 'pillar';
      r.tiles[5][2] = 'pillar';
      r.tiles[5][10] = 'pillar';
      r.tiles[2][1] = 'urn';
      r.tiles[4][11] = 'urn';
    } else {
      r.tiles[0][0] = 'pit';
      r.tiles[0][12] = 'pit';
      r.tiles[6][0] = 'pit';
      r.tiles[6][12] = 'pit';
      r.tiles[2][3] = 'pillar';
      r.tiles[4][9] = 'pillar';
    }
    clearDoorClearances(r.tiles);
    const spawnSpots: [number, number][] = [
      [cx - 86, cy - 42],
      [cx + 86, cy - 42],
      [cx - 72, cy + 44],
      [cx + 72, cy + 44],
      [cx, cy - 18],
    ];
    kinds.forEach((k, idx) => {
      const [sx, sy] = spawnSpots[idx % spawnSpots.length];
      r.enemies.push(spawnEnemy(k, sx, sy, effectiveLevel, undefined, rng, hardMode));
    });
    return r;
  };

  rooms.set(
    roomKey(4, 5),
    makeDeepCombat(4, 5, 'trenches', ['intellect_devourer', 'intellect_devourer', 'mind_thrall', 'mind_thrall', 'illithid_arcanist']),
  );
  rooms.set(
    roomKey(6, 5),
    makeDeepCombat(6, 5, 'islands', ['intellect_devourer', 'mind_thrall', 'mind_thrall', 'illithid_arcanist', 'illithid_arcanist']),
  );
  rooms.set(
    roomKey(5, 4),
    makeDeepCombat(5, 4, 'pillars', ['intellect_devourer', 'mind_thrall', 'mind_thrall', 'illithid_arcanist']),
  );
  rooms.set(
    roomKey(6, 4),
    makeDeepCombat(6, 4, 'ring', ['intellect_devourer', 'intellect_devourer', 'intellect_devourer', 'illithid_arcanist', 'mind_thrall']),
  );

  // Submerged Psionic Reliquary (free Eye/Relic + Astral Heart to prep for Xyrath!)
  const deepReliq = makeBlankRoom(4, 4, 'reliquary');
  populateSpecialRoom(deepReliq, rng, effectiveLevel, lootPool, hardMode, 'none');
  deepReliq.pickups.push(makePickup('astral_heart', cx, cy + 42, 0, 0, undefined, undefined, rng));
  rooms.set(roomKey(4, 4), deepReliq);

  // Elder Brain Brine Sanctum: Xyrath + 3 Orbiting Psionic Synapse Nodes!
  const xyrathRoom = makeBlankRoom(5, 3, 'boss');
  xyrathRoom.tiles[0][0] = 'pit';
  xyrathRoom.tiles[0][1] = 'pit';
  xyrathRoom.tiles[0][11] = 'pit';
  xyrathRoom.tiles[0][12] = 'pit';
  xyrathRoom.tiles[6][0] = 'pit';
  xyrathRoom.tiles[6][12] = 'pit';
  xyrathRoom.tiles[1][2] = 'pillar';
  xyrathRoom.tiles[1][10] = 'pillar';
  xyrathRoom.tiles[5][2] = 'pillar';
  xyrathRoom.tiles[5][10] = 'pillar';
  clearDoorClearances(xyrathRoom.tiles);
  const xyrath = spawnEnemy('boss_xyrath', cx, cy, effectiveLevel, 'none', rng, hardMode);
  xyrathRoom.enemies.push(xyrath);
  for (let n = 0; n < 3; n++) {
    const a = (n / 3) * Math.PI * 2;
    const node = spawnEnemy('synapse_node', cx + Math.cos(a) * 66, cy + Math.sin(a) * 52, effectiveLevel, 'none', rng, hardMode);
    node.orbitAngle = a;
    xyrathRoom.enemies.push(node);
  }
  xyrathRoom.bossName = xyrath.name;
  xyrathRoom.bossSubtitle = 'ELDER BRAIN OF BLACK LOCH · SHATTER THE SYNAPSE NODES';
  xyrathRoom.bossIntroShown = false;
  rooms.set(roomKey(5, 3), xyrathRoom);

  linkAllAdjacent(false);

  return {
    level: effectiveLevel,
    biomeName: getBiome(effectiveLevel, undefined, 'mindflayer_deep').name,
    curse: 'none',
    hardMode,
    mapRevealed: true,
    rooms,
    currentGx: 5,
    currentGy: 5,
    bossGx,
    bossGy,
    secretFloorId: 'mindflayer_deep',
    returnToTier,
  };
}

export function syncRoomDoorStates(room: RoomData, allRooms: Map<string, RoomData>): void {
  for (const door of Object.values(room.doors)) {
    if (!door) continue;
    door.open = room.cleared && !door.locked && !door.secretHidden;
    const neighbor = allRooms.get(roomKey(door.targetGx, door.targetGy));
    if (neighbor) {
      const opp = DIR_OFFSETS[door.dir].opposite;
      const nDoor = neighbor.doors[opp];
      if (nDoor) {
        if (!door.locked) nDoor.locked = false;
        if (!door.secretHidden) nDoor.secretHidden = false;
      }
    }
  }
}

export function createPactRoom(floorLevel: number, rng: SeededRNG, lootPool: LootPoolState): RoomData {
  const room: RoomData = {
    gx: 99,
    gy: 99,
    type: 'pact',
    visited: true,
    cleared: true,
    tiles: emptyTiles(),
    doors: {},
    enemies: [],
    pickups: [],
    pedestals: [],
    machines: [],
    chests: [],
    hazardClock: 0,
    turretTimer: 0,
    sarcophagusTimer: 0,
    slimeVentTimer: 0,
    lavaVentTimer: 0,
    decals: [],
    trapdoorOpen: false,
    pactPortalOpen: false,
    roomSeed: rng.int(1, 99999),
  };
  populateSpecialRoom(room, rng, floorLevel, lootPool);
  return room;
}
