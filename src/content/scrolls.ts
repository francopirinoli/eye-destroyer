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
};

export const ALL_SCROLL_IDS: ScrollId[] = [
  'scroll_all_seeing',
  'scroll_metamorphosis',
  'scroll_stone',
  'scroll_blink',
  'scroll_pack',
  'scroll_transmute',
];

export const CURSE_LABELS: Record<FloorCurse, { name: string; subtitle: string; color: string }> = {
  none: { name: '', subtitle: '', color: '#ffe599' },
  blindfolded: {
    name: 'CURSE OF THE BLINDFOLDED',
    subtitle: 'UNVISITED CHAMBERS SHROUDED ON MAP',
    color: '#b58cff',
  },
  twin_vaults: {
    name: 'CURSE OF TWIN VAULTS',
    subtitle: 'AN EXTRA RELIQUARY HIDES ON THIS FLOOR',
    color: '#ffd559',
  },
  powder_kegs: {
    name: 'CURSE OF VOLATILE STONE',
    subtitle: 'ALCHEMICAL POWDER KEGS PACK EVERY HALL',
    color: '#ff7b47',
  },
};
