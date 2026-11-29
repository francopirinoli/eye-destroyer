import type { MusicTrackId } from '../engine/music';
import type { BeholderVariantId } from '../game/types';

// Unified Old-School Dark-Fantasy / Dungeon-Synth Limited Color Palettes
// Hue-shifted 6-tone architectural ramps (cool indigo/plum shadows -> warm parchment/ochre rims)

export type BiomeId =
  | 'catacombs'
  | 'cisterns'
  | 'crucible'
  | 'forge'
  | 'sanctum'
  | 'abyss'
  | 'observatory'
  | 'throne';

export interface BiomePalette {
  id: BiomeId;
  level: number;
  name: string;
  subtitle: string;
  musicTrack: MusicTrackId;
  // 6-tone hue-shifted stone ramp
  ink: string;        // Deepest universal plum/indigo outline & void
  shadow: string;     // Darkest masonry shadow & deep mortar
  wallDark: string;   // Recessed stone & heavy brick shade
  wallMid: string;    // Base wall masonry
  wallLight: string;  // Lit stone face / inner bevel
  wallTrim: string;   // Warm candlelight stone rim highlight
  // Floor stone ramp (slightly subdued so entities & rays pop!)
  floorDark: string;
  floorA: string;
  floorB: string;
  floorCrack: string;
  floorHighlight: string;
  // Pit & chasm tones
  pitBg: string;
  pitWallDark: string;
  pitLip: string;
  // Biome storytelling accent ramp (bone / moss / copper / brass)
  accentDark: string;
  accentMid: string;
  accentBright: string;
  // Torch / Sconce flame & Bayer-dithered light ramp
  torchCore: string;
  torchMid: string;
  torchOuter: string;
  torchDither: string;
  // Outer border void & ambient mote color
  ambientTint: string;
  moteColor: string;
  // Optional royal cloth / tapestry & carved relief eye colors (Depth VIII per-Beholder Throne themes!)
  clothDark?: string;
  clothMid?: string;
  eyeGlow?: string;
}

export const BIOMES: BiomePalette[] = [
  // DEPTH I: THE INKED CATACOMBS — twilight plum-slate, parchment stone, bone ochre, tallow amber
  {
    id: 'catacombs',
    level: 1,
    name: 'THE INKED CATACOMBS',
    subtitle: 'DEPTH I',
    musicTrack: 'floor1',
    ink: '#0b0812',
    shadow: '#171221',
    wallDark: '#262033',
    wallMid: '#3a3347',
    wallLight: '#564d61',
    wallTrim: '#7e7280',
    floorDark: '#231e2b',
    floorA: '#322c38',
    floorB: '#2b2632',
    floorCrack: '#191421',
    floorHighlight: '#463e4d',
    pitBg: '#07050c',
    pitWallDark: '#1c1726',
    pitLip: '#4b4354',
    accentDark: '#695c54',
    accentMid: '#a39382',
    accentBright: '#d9cbb4',
    torchCore: '#fff3c4',
    torchMid: '#f5b642',
    torchOuter: '#c95c28',
    torchDither: '#f5b642',
    ambientTint: '#0e0a14',
    moteColor: '#c9bca8',
  },
  // DEPTH II: THE SUNKEN CISTERNS — abyssal navy, wet sea-slate ashlar, verdigris moss, wisp green
  {
    id: 'cisterns',
    level: 2,
    name: 'THE SUNKEN CISTERNS',
    subtitle: 'DEPTH II',
    musicTrack: 'floor2',
    ink: '#070a12',
    shadow: '#101a26',
    wallDark: '#192b3b',
    wallMid: '#264154',
    wallLight: '#3c6173',
    wallTrim: '#638c94',
    floorDark: '#152530',
    floorA: '#213745',
    floorB: '#1c303d',
    floorCrack: '#0f1c26',
    floorHighlight: '#325161',
    pitBg: '#04080f',
    pitWallDark: '#112230',
    pitLip: '#3e6673',
    accentDark: '#1d4d3e',
    accentMid: '#3a876c',
    accentBright: '#7bd1a2',
    torchCore: '#e6fff2',
    torchMid: '#5be09b',
    torchOuter: '#258a6a',
    torchDither: '#5be09b',
    ambientTint: '#080e16',
    moteColor: '#82d9b9',
  },
  // DEPTH III: ALCHEMIST'S CRUCIBLE — occult indigo-plum, sooty violet stone, tarnished copper, aether cyan
  {
    id: 'crucible',
    level: 3,
    name: "ALCHEMIST'S CRUCIBLE",
    subtitle: 'DEPTH III',
    musicTrack: 'floor3',
    ink: '#0c0714',
    shadow: '#1b1126',
    wallDark: '#2c1c3d',
    wallMid: '#422a57',
    wallLight: '#624178',
    wallTrim: '#8c6699',
    floorDark: '#20142b',
    floorA: '#30203d',
    floorB: '#281a33',
    floorCrack: '#160d21',
    floorHighlight: '#473157',
    pitBg: '#07040d',
    pitWallDark: '#211330',
    pitLip: '#664675',
    accentDark: '#693d29',
    accentMid: '#a86743',
    accentBright: '#dba06b',
    torchCore: '#e6fbff',
    torchMid: '#5ce1ff',
    torchOuter: '#2d7fb8',
    torchDither: '#5ce1ff',
    ambientTint: '#0e0814',
    moteColor: '#80e5ff',
  },
  // DEPTH IV: THE ASHEN FORGE — volcanic obsidian, blackened iron, molten magma pits, blazing embers
  {
    id: 'forge',
    level: 4,
    name: 'THE ASHEN FORGE',
    subtitle: 'DEPTH IV',
    musicTrack: 'floor4',
    ink: '#0d0607',
    shadow: '#1a0e0e',
    wallDark: '#291918',
    wallMid: '#3d2522',
    wallLight: '#5c382f',
    wallTrim: '#8a523c',
    floorDark: '#1c1112',
    floorA: '#291a1a',
    floorB: '#221516',
    floorCrack: '#12090a',
    floorHighlight: '#452b26',
    pitBg: '#b83214',
    pitWallDark: '#361914',
    pitLip: '#783b28',
    accentDark: '#7a2f14',
    accentMid: '#d45c20',
    accentBright: '#ff9c38',
    torchCore: '#fff6bf',
    torchMid: '#ff8533',
    torchOuter: '#cc3614',
    torchDither: '#ff7b29',
    ambientTint: '#100708',
    moteColor: '#ff9642',
  },
  // DEPTH V: THE HOARFROST SANCTUM — glacial sapphire-slate, silver-ice marble, prismatic crystal, frost torches
  {
    id: 'sanctum',
    level: 5,
    name: 'THE HOARFROST SANCTUM',
    subtitle: 'DEPTH V',
    musicTrack: 'floor5',
    ink: '#070b17',
    shadow: '#0d1629',
    wallDark: '#1b314d',
    wallMid: '#264466',
    wallLight: '#457199',
    wallTrim: '#72a6c7',
    floorDark: '#192b40',
    floorA: '#263f57',
    floorB: '#20374d',
    floorCrack: '#101d2e',
    floorHighlight: '#476e8c',
    pitBg: '#071124',
    pitWallDark: '#17304d',
    pitLip: '#6ca3c4',
    accentDark: '#2c6885',
    accentMid: '#68b9db',
    accentBright: '#a8f2ff',
    torchCore: '#ffffff',
    torchMid: '#a6f4ff',
    torchOuter: '#4298cc',
    torchDither: '#85ebff',
    ambientTint: '#080e1c',
    moteColor: '#d9f8ff',
  },
  // DEPTH VI: THE MYCELIAL ABYSS — deep fungal umber-plum, mossy root-stone, neon-magenta & chartreuse spores
  {
    id: 'abyss',
    level: 6,
    name: 'THE MYCELIAL ABYSS',
    subtitle: 'DEPTH VI',
    musicTrack: 'floor6',
    ink: '#0d0612',
    shadow: '#170c1f',
    wallDark: '#261b33',
    wallMid: '#372947',
    wallLight: '#523e63',
    wallTrim: '#786085',
    floorDark: '#1c1624',
    floorA: '#282033',
    floorB: '#221b2c',
    floorCrack: '#130d1a',
    floorHighlight: '#3f324d',
    pitBg: '#09060d',
    pitWallDark: '#1c1526',
    pitLip: '#4b5944',
    accentDark: '#7a225c',
    accentMid: '#c4459b',
    accentBright: '#f576d1',
    torchCore: '#f2ffcf',
    torchMid: '#a3ff57',
    torchOuter: '#4db83b',
    torchDither: '#92f24b',
    ambientTint: '#0e0814',
    moteColor: '#b5ff6b',
  },
  // DEPTH VII: THE ASTRAL OBSERVATORY — cosmic midnight-indigo, star-inlaid marble, antique astrolabe gold, starlight sconces
  {
    id: 'observatory',
    level: 7,
    name: 'THE ASTRAL OBSERVATORY',
    subtitle: 'DEPTH VII',
    musicTrack: 'floor7',
    ink: '#060714',
    shadow: '#0d1026',
    wallDark: '#192040',
    wallMid: '#263059',
    wallLight: '#405082',
    wallTrim: '#7888b8',
    floorDark: '#161b33',
    floorA: '#222947',
    floorB: '#1c233d',
    floorCrack: '#0f1329',
    floorHighlight: '#3b4873',
    pitBg: '#040512',
    pitWallDark: '#161d3b',
    pitLip: '#a8893c',
    accentDark: '#8c6520',
    accentMid: '#d9a838',
    accentBright: '#ffe382',
    torchCore: '#ffffff',
    torchMid: '#9ce8ff',
    torchOuter: '#9b66e6',
    torchDither: '#b89eff',
    ambientTint: '#070817',
    moteColor: '#ffe382',
  },
  // FINALE: THRONE OF THE FIRST EYE — obsidian basalt, dried-blood crimson, gilded brass, ember red
  {
    id: 'throne',
    level: 8,
    name: 'THRONE OF THE FIRST EYE',
    subtitle: 'SANCTUM FINALE',
    musicTrack: 'throne',
    ink: '#0d0509',
    shadow: '#1f0d14',
    wallDark: '#361620',
    wallMid: '#52222c',
    wallLight: '#78353c',
    wallTrim: '#a85752',
    floorDark: '#210e15',
    floorA: '#301720',
    floorB: '#28121a',
    floorCrack: '#17080e',
    floorHighlight: '#47242e',
    pitBg: '#080205',
    pitWallDark: '#290d16',
    pitLip: '#7d393d',
    accentDark: '#785020',
    accentMid: '#ba8832',
    accentBright: '#edd06b',
    torchCore: '#fff0bd',
    torchMid: '#ff5c47',
    torchOuter: '#ab1f28',
    torchDither: '#ff5c47',
    ambientTint: '#10060a',
    moteColor: '#ff7b59',
    clothDark: '#6e1624',
    clothMid: '#a82334',
    eyeGlow: '#ff4757',
  },
];

// Per-Beholder Depth VIII Throne of the First Eye color schemes — used across Intro Cutscene,
// Fullscreen Title Hall, and in-game Floor 8 so each Beholder reclaims THEIR OWN imperial sanctum!
export const THRONE_BIOMES_BY_VARIANT: Record<BeholderVariantId, BiomePalette> = {
  // OCULUS — Imperial Crimson & Gilded Brass
  oculus: BIOMES[7],
  // CINDERMAW — Volcanic Basalt & Molten Furnace
  cindermaw: {
    ...BIOMES[7],
    ink: '#0d0604',
    shadow: '#1c0c08',
    wallDark: '#30150d',
    wallMid: '#4d2214',
    wallLight: '#75361e',
    wallTrim: '#ab582e',
    floorDark: '#1c0d09',
    floorA: '#2b150e',
    floorB: '#24110b',
    floorCrack: '#140805',
    floorHighlight: '#472417',
    pitBg: '#b83214',
    pitWallDark: '#30130c',
    pitLip: '#8a3d20',
    accentDark: '#874010',
    accentMid: '#e07a22',
    accentBright: '#ffd566',
    torchCore: '#fff8c4',
    torchMid: '#ff7824',
    torchOuter: '#c42e0c',
    torchDither: '#ff7824',
    ambientTint: '#110705',
    moteColor: '#ff9038',
    clothDark: '#6b1c0b',
    clothMid: '#b83914',
    eyeGlow: '#ff7b24',
  },
  // BLIND ORACLE — Verdant Jade-Obsidian & Eldritch Emerald
  oracle: {
    ...BIOMES[7],
    ink: '#050d0b',
    shadow: '#0c1c18',
    wallDark: '#143028',
    wallMid: '#214d40',
    wallLight: '#33705d',
    wallTrim: '#579c84',
    floorDark: '#0e211c',
    floorA: '#17332b',
    floorB: '#122923',
    floorCrack: '#091713',
    floorHighlight: '#275245',
    pitBg: '#030807',
    pitWallDark: '#112922',
    pitLip: '#3b7361',
    accentDark: '#23664b',
    accentMid: '#4ac78e',
    accentBright: '#a6ffd0',
    torchCore: '#e8fff4',
    torchMid: '#57f0a6',
    torchOuter: '#1c8f62',
    torchDither: '#57f0a6',
    ambientTint: '#060f0c',
    moteColor: '#75f5b8',
    clothDark: '#124a38',
    clothMid: '#238262',
    eyeGlow: '#66ffad',
  },
  // PRISM-WEAVER — Royal Sapphire Marble & Prismatic Diamond
  prism_weaver: {
    ...BIOMES[7],
    ink: '#050814',
    shadow: '#0c142b',
    wallDark: '#15254d',
    wallMid: '#223b73',
    wallLight: '#365da3',
    wallTrim: '#6392cf',
    floorDark: '#0f1a36',
    floorA: '#192a52',
    floorB: '#142245',
    floorCrack: '#0a1226',
    floorHighlight: '#2c4880',
    pitBg: '#030612',
    pitWallDark: '#122247',
    pitLip: '#4b78bd',
    accentDark: '#266994',
    accentMid: '#5cc8ff',
    accentBright: '#d4fbff',
    torchCore: '#ffffff',
    torchMid: '#7ce8ff',
    torchOuter: '#2c7ec9',
    torchDither: '#7ce8ff',
    ambientTint: '#060a17',
    moteColor: '#99f0ff',
    clothDark: '#173470',
    clothMid: '#285eb8',
    eyeGlow: '#80f0ff',
  },
  // PALE SPECTER — Phantom Amethyst & Bone-Silver Necropolis
  specter: {
    ...BIOMES[7],
    ink: '#090512',
    shadow: '#160c26',
    wallDark: '#261442',
    wallMid: '#3d2166',
    wallLight: '#5c368f',
    wallTrim: '#8b63bd',
    floorDark: '#180d2b',
    floorA: '#261642',
    floorB: '#1e1136',
    floorCrack: '#110821',
    floorHighlight: '#3d2566',
    pitBg: '#06020d',
    pitWallDark: '#1f1038',
    pitLip: '#6a449e',
    accentDark: '#5b308a',
    accentMid: '#b366ff',
    accentBright: '#eedbff',
    torchCore: '#f7ecff',
    torchMid: '#c978ff',
    torchOuter: '#6b28b8',
    torchDither: '#c978ff',
    ambientTint: '#0b0614',
    moteColor: '#d99eff',
    clothDark: '#3f156b',
    clothMid: '#6e28b3',
    eyeGlow: '#d28aff',
  },
  // CHRONARCH — Antique Clockwork Brass & Chronos Teal-Obsidian
  chronarch: {
    ...BIOMES[7],
    ink: '#060c10',
    shadow: '#0d1a21',
    wallDark: '#162d38',
    wallMid: '#244757',
    wallLight: '#3b6c80',
    wallTrim: '#6ea1b0',
    floorDark: '#102029',
    floorA: '#19303d',
    floorB: '#142733',
    floorCrack: '#0a141a',
    floorHighlight: '#2c5063',
    pitBg: '#04090d',
    pitWallDark: '#122630',
    pitLip: '#9e7a34',
    accentDark: '#87631e',
    accentMid: '#d9a838',
    accentBright: '#ffe68c',
    torchCore: '#e6fffb',
    torchMid: '#5ee6d0',
    torchOuter: '#1c8c85',
    torchDither: '#5ee6d0',
    ambientTint: '#070e12',
    moteColor: '#ffe382',
    clothDark: '#16454d',
    clothMid: '#247580',
    eyeGlow: '#5ee6d0',
  },
};

export function getBiome(level: number, variantId?: BeholderVariantId): BiomePalette {
  const idx = Math.min(BIOMES.length - 1, Math.max(0, level - 1));
  if (idx === BIOMES.length - 1 && variantId && THRONE_BIOMES_BY_VARIANT[variantId]) {
    return THRONE_BIOMES_BY_VARIANT[variantId];
  }
  return BIOMES[idx];
}
