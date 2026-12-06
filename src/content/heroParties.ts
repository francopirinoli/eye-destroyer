import { SeededRNG } from '../engine/rng';
import { EnemyKind, HeroEnemyKind } from '../game/types';

export interface HeroClassMeta {
  kind: HeroEnemyKind;
  title: string;
  shortTag: string;
  role: 'frontline' | 'backline';
  accentColor: string;
}

export const HERO_CLASS_META: Record<HeroEnemyKind, HeroClassMeta> = {
  hero_fighter: {
    kind: 'hero_fighter',
    title: 'Vanguard Fighter',
    shortTag: 'FTR',
    role: 'frontline',
    accentColor: '#69b3ff',
  },
  hero_barbarian: {
    kind: 'hero_barbarian',
    title: 'Blood Berserker',
    shortTag: 'BAR',
    role: 'frontline',
    accentColor: '#ff5c52',
  },
  hero_wizard: {
    kind: 'hero_wizard',
    title: 'Arcane Wizard',
    shortTag: 'WIZ',
    role: 'backline',
    accentColor: '#8d7dff',
  },
  hero_cleric: {
    kind: 'hero_cleric',
    title: 'Sun Cleric',
    shortTag: 'CLR',
    role: 'backline',
    accentColor: '#ffe066',
  },
  hero_rogue: {
    kind: 'hero_rogue',
    title: 'Shadow Rogue',
    shortTag: 'ROG',
    role: 'frontline',
    accentColor: '#57e393',
  },
  hero_ranger: {
    kind: 'hero_ranger',
    title: 'Wildwood Ranger',
    shortTag: 'RNG',
    role: 'backline',
    accentColor: '#9be04a',
  },
};

export const ALL_HERO_KINDS: HeroEnemyKind[] = [
  'hero_fighter',
  'hero_barbarian',
  'hero_wizard',
  'hero_cleric',
  'hero_rogue',
  'hero_ranger',
];

export function isHeroKind(kind: EnemyKind): kind is HeroEnemyKind {
  return (
    kind === 'hero_fighter' ||
    kind === 'hero_barbarian' ||
    kind === 'hero_wizard' ||
    kind === 'hero_cleric' ||
    kind === 'hero_rogue' ||
    kind === 'hero_ranger'
  );
}

const COMPANY_NAMES_BY_LEVEL: Record<number, string[]> = {
  1: ['THE COPPER BLADES', 'TORCHBEARERS OF OAKENHOLD', 'THE FIRST WATCH'],
  2: ['ORDER OF THE ASHEN LANTERN', 'THE GILDED DELVERS', 'CRIMSON BANNER CO.'],
  3: ['THE IRON VANGUARD', 'DAWNBREAK COMPANY', 'BLADES OF HIGH CITADEL'],
  4: ['CINDERBORN TEMPLARS', 'THE OBSIDIAN ACCORD', 'ANVILGUARD COMPANY'],
  5: ['FROSTBOUND WARDENS', 'SILVER GLACIER ORDER', 'WINTERWATCH SENTINELS'],
  6: ['SPOREBREAKER EXPEDITION', 'THE DEEPWOOD PURGERS', 'VERDANT CRUSADERS'],
  7: ['ASTRAL DAWN COVENANT', 'STARLIGHT INQUISITORS', 'ORRERY JUSTICARS'],
  8: ['CHAMPIONS OF THE SILVER CROWN', 'ORDER OF THE SEVERED EYE', 'GODSLAYER PARAGONS'],
};

export interface GuildRankMeta {
  rank: 1 | 2 | 3 | 4;
  title: string;
  color: string;
  tacticNote: string;
}

/** Escalating Ranks of The Guild of the Severed Eye across Tiers I–VIII of the Hanging Spire! */
export function getGuildRankMeta(floorLevel: number): GuildRankMeta {
  if (floorLevel <= 2) {
    return {
      rank: 1,
      title: 'BRONZE SCOUTS',
      color: '#e09b58',
      tacticNote: 'COORDINATED SQUAD · PROTECTIVE VANGUARD',
    };
  }
  if (floorLevel <= 4) {
    return {
      rank: 2,
      title: 'SILVER VETERANS',
      color: '#a8d0ff',
      tacticNote: 'COMBO TACTICS · HASTE TETHER & BULWARK TAUNT',
    };
  }
  if (floorLevel <= 6) {
    return {
      rank: 3,
      title: 'GOLD INQUISITORS',
      color: '#ffe066',
      tacticNote: 'CLERIC REVIVE CHANNEL & RANGER SNARE TRAPS',
    };
  }
  return {
    rank: 4,
    title: 'MYTHRIL PARAGONS',
    color: '#9cf5ff',
    tacticNote: 'GUILD OATH BANNER ACTIVE · SMASH TOTEM FIRST!',
  };
}

const FIRST_MEET_QUIPS: Record<string, string> = {
  oculus: '"HOLD THE LINE! THAT IS THE CROWNED TYRANT ON THE GUILD BOUNTY POSTER!"',
  cindermaw: '"SHIELD WALL UP! THE GUILD SAID THIS ONE BREATHES VOLCANIC SLAG!"',
  oracle: '"EYES SHARP — THIS IS THE BLIND ORACLE! WATCH FOR BROOD SWARMS!"',
  prism_weaver: '"SPREAD OUT! ITS PRISM RAYS RICOCHET OFF EVERY STONE WALL!"',
  specter: '"HOLY WATER READY! A SPECTRAL BEHOLDER HAUNTS THIS TIER!"',
  chronarch: '"DO NOT BLINK! THAT BRASS ABERRATION BENDS TIME ITSELF!"',
  mimic_maw: '"GUARD YOUR COIN PURSES — THAT GILDED MAW EATS TREASURE WHOLE!"',
  mycelia: '"TORCHES HIGH! THE MYCELIAL TYRANT IS SPREADING TOXIC SPORES!"',
  unblinking: '"BY THE SEVEN GODS... HOW MANY EYES DOES THIS MONSTER HAVE?!"',
};

/** Generates a dramatic reactive Guild of the Severed Eye battle-cry on entering a Hero Party chamber! */
export function getHeroPartyIntroQuip(
  floorLevel: number,
  variantId: string,
  partiesSlainSoFar: number,
  lastSlainCompany?: string,
): string {
  if (partiesSlainSoFar >= 2) {
    return `"${partiesSlainSoFar} GUILD COMPANIES SLAIN ALREADY?! PLANT THE BANNER — NO MERCY!"`;
  }
  if (partiesSlainSoFar === 1) {
    const prev = lastSlainCompany ?? 'OUR SCOUTS';
    return `"CAREFUL — WORD REACHED BLACK LOCH THIS MONSTER WIPED OUT ${prev}!"`;
  }
  if (floorLevel >= 7) {
    return '"FOR THE GUILD OF THE SEVERED EYE! CLAIM THE SUMMIT BOUNTY!"';
  }
  return FIRST_MEET_QUIPS[variantId] ?? '"FOR THE GUILD OF THE SEVERED EYE! BRING DOWN THE ABERRATION!"';
}

export interface HeroPartyPlan {
  companyName: string;
  level: number;
  rank: GuildRankMeta;
  members: HeroEnemyKind[]; // Always 4 distinct classes: 2 frontline/mid + 2 backline/support
}

/**
 * Generates a balanced, distinct 4-Hero Adventuring Party scaled to the floor level (Lv. 1-8):
 * - Always guarantees at least 1 heavy Frontliner (Fighter or Barbarian)
 * - Always guarantees at least 1 Arcane/Support Caster (Cleric or Wizard; guarantees Cleric on Tier V+ for Revive tension!)
 * - Rounds out the party with 2 more distinct classes so every encounter mixes melee pressure,
 *   healing/revive priority targets, and flanking/sniping threats!
 */
export function rollHeroPartyPlan(floorLevel: number, rng: SeededRNG): HeroPartyPlan {
  const lv = Math.min(8, Math.max(1, floorLevel));
  const companyName = rng.pick(COMPANY_NAMES_BY_LEVEL[lv] ?? COMPANY_NAMES_BY_LEVEL[1]);
  const rank = getGuildRankMeta(lv);

  const primaryFront =
    lv >= 3 && lv <= 4 ? 'hero_fighter' : rng.pick<HeroEnemyKind>(['hero_fighter', 'hero_barbarian']);
  const primarySupport =
    lv >= 5 ? 'hero_cleric' : rng.pick<HeroEnemyKind>(['hero_cleric', 'hero_wizard']);

  const chosen: HeroEnemyKind[] = [primaryFront, primarySupport];
  // Guarantee Wizard on Tiers III-IV so Silver Veterans reliably showcase Arcane Haste Tether!
  if (lv >= 3 && lv <= 4 && !chosen.includes('hero_wizard')) {
    chosen.push('hero_wizard');
  }
  const remaining = ALL_HERO_KINDS.filter((k) => !chosen.includes(k));
  rng.shuffle(remaining);
  while (chosen.length < 4 && remaining.length > 0) {
    chosen.push(remaining.shift()!);
  }

  // Sort frontline first so formation places tanks forward and casters/archers behind!
  chosen.sort((a, b) => {
    const ra = HERO_CLASS_META[a].role === 'frontline' ? 0 : 1;
    const rb = HERO_CLASS_META[b].role === 'frontline' ? 0 : 1;
    return ra - rb;
  });

  return {
    companyName,
    level: lv,
    rank,
    members: chosen,
  };
}
