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

export interface HeroPartyPlan {
  companyName: string;
  level: number;
  members: HeroEnemyKind[]; // Always 4 distinct classes: 2 frontline/mid + 2 backline/support
}

/**
 * Generates a balanced, distinct 4-Hero Adventuring Party scaled to the floor level (Lv. 1-8):
 * - Always guarantees at least 1 heavy Frontliner (Fighter or Barbarian)
 * - Always guarantees at least 1 Arcane/Support Caster (Cleric or Wizard)
 * - Rounds out the party with 2 more distinct classes so every encounter mixes melee pressure,
 *   healing/casting priority targets, and flanking/sniping threats!
 */
export function rollHeroPartyPlan(floorLevel: number, rng: SeededRNG): HeroPartyPlan {
  const lv = Math.min(8, Math.max(1, floorLevel));
  const companyName = rng.pick(COMPANY_NAMES_BY_LEVEL[lv] ?? COMPANY_NAMES_BY_LEVEL[1]);

  const primaryFront = rng.pick<HeroEnemyKind>(['hero_fighter', 'hero_barbarian']);
  const primarySupport = rng.pick<HeroEnemyKind>(['hero_cleric', 'hero_wizard']);

  const chosen: HeroEnemyKind[] = [primaryFront, primarySupport];
  const remaining = ALL_HERO_KINDS.filter((k) => !chosen.includes(k));
  rng.shuffle(remaining);
  chosen.push(remaining[0], remaining[1]);

  // Sort frontline first so formation places tanks forward and casters/archers behind!
  chosen.sort((a, b) => {
    const ra = HERO_CLASS_META[a].role === 'frontline' ? 0 : 1;
    const rb = HERO_CLASS_META[b].role === 'frontline' ? 0 : 1;
    return ra - rb;
  });

  return {
    companyName,
    level: lv,
    members: chosen,
  };
}
