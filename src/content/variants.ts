import { BeholderVariantId, CentralLensId, EyeId } from '../game/types';

export interface BeholderVariantDef {
  id: BeholderVariantId;
  name: string;
  title: string;
  accentColor: string;
  bodyHueOverlay: string | null; // Optional subtle pixel tint accent
  redHp: number; // half-hearts
  astralHp: number;
  boneArmor: number;
  teeth: number;
  keys: number;
  bombs: number;
  startingEyes: { slot: number; id: EyeId }[];
  startingLens: CentralLensId;
  startingRelics: string[];
  damageMult: number;
  fireRateMult: number;
  rangeMult: number;
  speed: number;
  // Distinct lineage innate mechanics
  explosionImmune: boolean;
  astralMantle: boolean;
  synergyMastery: boolean;
  blastSiphon: boolean;
  broodMastery: boolean;
  universalRicochet: boolean;
  clockworkOverclock: boolean;
  passiveName: string;
  passiveDesc: string;
  summary: string;
}

export const BEHOLDER_VARIANTS: BeholderVariantDef[] = [
  {
    id: 'oculus',
    name: 'OCULUS',
    title: 'The Imperial Tyrant',
    accentColor: '#f5b33d',
    bodyHueOverlay: null,
    redHp: 6,
    astralHp: 2,
    boneArmor: 0,
    teeth: 2,
    keys: 1,
    bombs: 1,
    startingEyes: [{ slot: 0, id: 'amber' }],
    startingLens: 'antimagic',
    startingRelics: [],
    damageMult: 1.0,
    fireRateMult: 1.0,
    rangeMult: 1.0,
    speed: 114,
    explosionImmune: false,
    astralMantle: false,
    synergyMastery: true,
    blastSiphon: false,
    broodMastery: false,
    universalRicochet: false,
    clockworkOverclock: false,
    passiveName: 'Crown of Eight',
    passiveDesc: 'Synergies hit +30% harder & full 8-stalk wheels suffer 40% less cadence slowdown.',
    summary: 'Tactical sovereign. Antimagic Cone clears bullets while Crown of Eight scales huge 8-eye builds.',
  },
  {
    id: 'cindermaw',
    name: 'CINDERMAW',
    title: 'The Furnace Juggernaut',
    accentColor: '#ff5c38',
    bodyHueOverlay: 'rgba(190, 45, 25, 0.22)',
    redHp: 4,
    astralHp: 0,
    boneArmor: 2,
    teeth: 0,
    keys: 0,
    bombs: 2,
    startingEyes: [{ slot: 0, id: 'cinder' }],
    startingLens: 'cataclysm',
    startingRelics: [],
    damageMult: 1.15,
    fireRateMult: 1.0,
    rangeMult: 1.0,
    speed: 126,
    explosionImmune: true,
    astralMantle: false,
    synergyMastery: false,
    blastSiphon: true,
    broodMastery: false,
    universalRicochet: false,
    clockworkOverclock: false,
    passiveName: 'Slag Furnace',
    passiveDesc: 'Blast-immune! Ignited & explosive kills erupt in fiery cinder-pops and recharge +18% Central Eye.',
    summary: 'Close-range demolitionist. Pyroclasm Nova shatters rooms while burning kills chain-detonate.',
  },
  {
    id: 'oracle',
    name: 'BLIND ORACLE',
    title: 'The Brood Prophet',
    accentColor: '#66e0a3',
    bodyHueOverlay: 'rgba(42, 118, 96, 0.22)',
    redHp: 2,
    astralHp: 6,
    boneArmor: 0,
    teeth: 1,
    keys: 1,
    bombs: 0,
    startingEyes: [
      { slot: 0, id: 'hive' },
      { slot: 1, id: 'enthrall' },
    ],
    startingLens: 'gorgon',
    startingRelics: ['third_eye_crown'],
    damageMult: 0.94,
    fireRateMult: 0.94,
    rangeMult: 1.1,
    speed: 112,
    explosionImmune: false,
    astralMantle: false,
    synergyMastery: false,
    blastSiphon: false,
    broodMastery: true,
    universalRicochet: false,
    clockworkOverclock: false,
    passiveName: 'Hive Mind',
    passiveDesc: 'Starts with Brood Tyranny active! Gazers & Charmed foes deal +35% dmg; hatches 2 Gazers entering combat.',
    summary: 'Swarm & mind-control tactician. Gorgon Stare petrifies foes and spawns Gazers from shattered stone.',
  },
  {
    id: 'prism_weaver',
    name: 'PRISM-WEAVER',
    title: 'The Crystal Savant',
    accentColor: '#7ce8ff',
    bodyHueOverlay: 'rgba(65, 165, 210, 0.20)',
    redHp: 4,
    astralHp: 2,
    boneArmor: 0,
    teeth: 1,
    keys: 1,
    bombs: 1,
    startingEyes: [
      { slot: 0, id: 'mirror' },
      { slot: 1, id: 'rime' },
    ],
    startingLens: 'prism',
    startingRelics: [],
    damageMult: 0.96,
    fireRateMult: 1.0,
    rangeMult: 1.15,
    speed: 116,
    explosionImmune: false,
    astralMantle: false,
    synergyMastery: false,
    blastSiphon: false,
    broodMastery: false,
    universalRicochet: true,
    clockworkOverclock: false,
    passiveName: 'Refraction Geometry',
    passiveDesc: 'EVERY projectile gains +2 wall bounces & +20% dmg per ricochet! Starts with Diamond Hail.',
    summary: 'Ricochet trick-shot wizard. Bank any eye off walls for stacked damage & fire Prism Hyper-Beams.',
  },
  {
    id: 'specter',
    name: 'PALE SPECTER',
    title: 'The Phantom Sovereign',
    accentColor: '#d28aff',
    bodyHueOverlay: 'rgba(180, 145, 235, 0.28)',
    redHp: 0,
    astralHp: 2,
    boneArmor: 0,
    teeth: 2,
    keys: 1,
    bombs: 0,
    startingEyes: [
      { slot: 0, id: 'wraith' },
      { slot: 2, id: 'leech' },
    ],
    startingLens: 'phase_rift',
    startingRelics: ['aether_float'],
    damageMult: 1.32,
    fireRateMult: 1.06,
    rangeMult: 1.15,
    speed: 130,
    explosionImmune: false,
    astralMantle: true,
    synergyMastery: false,
    blastSiphon: false,
    broodMastery: false,
    universalRicochet: false,
    clockworkOverclock: false,
    passiveName: 'Astral Mantle',
    passiveDesc: 'HARDCORE: True Flight + 1 regenerating shield/room (2 hits = death). +25% shot speed; flawless rooms grant +1 Charge.',
    summary: 'High-risk glass phantom. Spectral Phase blinks through danger into invulnerable Ghostwalk.',
  },
  {
    id: 'chronarch',
    name: 'CHRONARCH',
    title: 'The Clockwork Sovereign',
    accentColor: '#5ee6d0',
    bodyHueOverlay: 'rgba(65, 195, 175, 0.18)',
    redHp: 2,
    astralHp: 2,
    boneArmor: 2,
    teeth: 2,
    keys: 1,
    bombs: 0,
    startingEyes: [
      { slot: 0, id: 'chronos' },
      { slot: 1, id: 'gravity' },
    ],
    startingLens: 'chronostasis',
    startingRelics: [],
    damageMult: 1.0,
    fireRateMult: 1.05,
    rangeMult: 1.05,
    speed: 106,
    explosionImmune: false,
    astralMantle: false,
    synergyMastery: false,
    blastSiphon: false,
    broodMastery: false,
    universalRicochet: false,
    clockworkOverclock: true,
    passiveName: 'Clockwork Overclock',
    passiveDesc: 'Every 5th eye-stalk shot fires an instant free Echo volley! Starts with Event Horizon active.',
    summary: 'Time-bending brass automaton. Chrono Singularity freezes enemies & bullets to 20% speed for bullet-time slaughter.',
  },
];

export const VARIANT_BY_ID: Record<BeholderVariantId, BeholderVariantDef> = Object.fromEntries(
  BEHOLDER_VARIANTS.map((v) => [v.id, v]),
) as Record<BeholderVariantId, BeholderVariantDef>;
