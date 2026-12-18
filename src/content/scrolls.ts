import { FloorCurse, ScrollId } from '../game/types';

export interface ScrollDefinition {
  id: ScrollId;
  name: string;
  shortName: string;
  color: string;
  isRune: boolean;
  description: string;
}

export const SCROLL_DEFINITIONS: Record<ScrollId, ScrollDefinition> = {
  scroll_all_seeing: {
    id: 'scroll_all_seeing',
    name: 'Scroll of the All-Seeing',
    shortName: 'ALL-SEEING',
    color: '#ffe066',
    isRune: false,
    description: 'Reveals the entire floor map & hidden Secret Rooms.',
  },
  scroll_metamorphosis: {
    id: 'scroll_metamorphosis',
    name: 'Scroll of Metamorphosis',
    shortName: 'METAMORPH',
    color: '#c77dff',
    isRune: false,
    description: 'Rerolls untaken pedestals in this room into fresh Eyes or Relics.',
  },
  scroll_stone: {
    id: 'scroll_stone',
    name: 'Rune of Calcification',
    shortName: 'CALCIFY',
    color: '#e6dfd0',
    isRune: true,
    description: 'Petrifies all foes in the room into fragile stone statues.',
  },
  scroll_blink: {
    id: 'scroll_blink',
    name: 'Scroll of Astral Escape',
    shortName: 'BLINK OUT',
    color: '#5ce1ff',
    isRune: false,
    description: 'Phases you safely to the Reliquary or Start Room.',
  },
  scroll_pack: {
    id: 'scroll_pack',
    name: 'Rune of the Gazer Swarm',
    shortName: 'GAZER PACK',
    color: '#ff708d',
    isRune: true,
    description: 'Unleashes 8 homing Gazer bolts & grants +1 Central Eye charge.',
  },
  scroll_transmute: {
    id: 'scroll_transmute',
    name: 'Scroll of Avarice',
    shortName: 'AVARICE',
    color: '#f5b642',
    isRune: false,
    description: 'Shatters urns & barrels into Gold Teeth + grants 3 Teeth.',
  },
  scroll_forge: {
    id: 'scroll_forge',
    name: 'Scroll of Awakening',
    shortName: 'AWAKEN',
    color: '#ffe066',
    isRune: false,
    description: 'Upgrades 1 random equipped Eye Stalk by +1 Tier (up to Tier III).',
  },
  scroll_mirror: {
    id: 'scroll_mirror',
    name: 'Rune of Duplication',
    shortName: 'DUPLICATE',
    color: '#8cf0ff',
    isRune: true,
    description: 'Duplicates up to 8 loose floor pickups & 1 chest (cannot clone itself or already-cloned loot).',
  },
  scroll_blood_pact: {
    id: 'scroll_blood_pact',
    name: 'Scroll of Forbidden Debt',
    shortName: 'PACT GATE',
    color: '#e04ca8',
    isRune: false,
    description: 'Opens a temporary Eldritch Pact Shrine Portal right in this room.',
  },
  scroll_cleanse: {
    id: 'scroll_cleanse',
    name: 'Rune of Purging',
    shortName: 'PURGE',
    color: '#a8f2ff',
    isRune: true,
    description: 'Clears enemy bullets, heals +1 Blood Heart, +1 Astral Heart, and lifts Floor Curses.',
  },
  scroll_chaos: {
    id: 'scroll_chaos',
    name: 'Scroll of Aberration',
    shortName: 'ABERRATION',
    color: '#c77dff',
    isRune: false,
    description: 'Grafts 2 bonus Tier-II phantom Eye Stalks for the rest of this floor.',
  },
  scroll_feast: {
    id: 'scroll_feast',
    name: 'Rune of Gluttony',
    shortName: 'GLUTTONY',
    color: '#ff8547',
    isRune: true,
    description: 'Crumbles all rocks, urns, and barrels into hearts, teeth, or charge motes.',
  },
  scroll_overcharge: {
    id: 'scroll_overcharge',
    name: 'Rune of the Third Eye',
    shortName: 'OVERCHARGE',
    color: '#ffe880',
    isRune: true,
    description: 'Fills Central Eye charge to 100% and makes your next Central Eye cast trigger TWICE!',
  },
  scroll_judgment: {
    id: 'scroll_judgment',
    name: 'Scroll of Smiting',
    shortName: 'SMITING',
    color: '#fff2a6',
    isRune: false,
    description: 'Calls down heavenly lightning pillars on the 3 highest-HP foes (heavy boss burst + armor melt).',
  },
  scroll_gamble: {
    id: 'scroll_gamble',
    name: 'Rune of the Dice-Eye',
    shortName: 'DICE-EYE',
    color: '#d699ff',
    isRune: true,
    description: 'Rerolls all pedestals & loose pickups in the room with a 35% rare/pact upgrade chance.',
  },
  scroll_shadow: {
    id: 'scroll_shadow',
    name: 'Scroll of the Veil',
    shortName: 'SHADOW VEIL',
    color: '#d28aff',
    isRune: false,
    description: '5s invisibility & phasing; foes lose lock while your first ambush volley deals 2.5x crit!',
  },
  scroll_haste: {
    id: 'scroll_haste',
    name: 'Rune of Quicksilver',
    shortName: 'QUICKSILVER',
    color: '#7cf0ff',
    isRune: true,
    description: 'Grants unlimited instant Dash charges & +25% Move Speed for 7.0s in this chamber!',
  },
  scroll_necromancy: {
    id: 'scroll_necromancy',
    name: 'Scroll of the Ossuary',
    shortName: 'OSSUARY',
    color: '#d28aff',
    isRune: false,
    description: 'Raises 3 friendly Risen Skeleton Warriors (14s) to fight, draw aggro & block incoming bullets!',
  },
};

export const ALL_SCROLL_IDS: ScrollId[] = [
  'scroll_all_seeing',
  'scroll_metamorphosis',
  'scroll_stone',
  'scroll_blink',
  'scroll_pack',
  'scroll_transmute',
  'scroll_forge',
  'scroll_mirror',
  'scroll_blood_pact',
  'scroll_cleanse',
  'scroll_chaos',
  'scroll_feast',
  'scroll_overcharge',
  'scroll_judgment',
  'scroll_gamble',
  'scroll_shadow',
  'scroll_haste',
  'scroll_necromancy',
];

export const CURSE_LABELS: Record<FloorCurse, { name: string; subtitle: string; color: string }> = {
  none: { name: '', subtitle: '', color: '#ffe599' },
  blindfolded: {
    name: 'CURSE OF THE BLINDFOLDED',
    subtitle: 'UNVISITED CHAMBERS SHROUDED ON MAP',
    color: '#b58cff',
  },
  black_tide: {
    name: 'CURSE OF THE BLACK TIDE',
    subtitle: 'LOCH SMUGGLERS TAX SHOPS (+25%) ON THIS TIER',
    color: '#5ce1ff',
  },
  powder_kegs: {
    name: 'CURSE OF VOLATILE STONE',
    subtitle: 'ALCHEMICAL POWDER KEGS PACK EVERY HALL',
    color: '#ff7b47',
  },
};
