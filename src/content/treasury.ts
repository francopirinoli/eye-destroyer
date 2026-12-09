import { ArcadeGameId } from '../game/types';

export interface TreasuryMilestone {
  threshold: number;
  id: string;
  name: string;
  shortDesc: string;
  color: string;
}

/** Persistent Cross-Run Spire Treasury Donation Milestones (0 -> 999 Gold Teeth)! */
export const TREASURY_MILESTONES: TreasuryMilestone[] = [
  {
    threshold: 50,
    id: 'shop_expansion',
    name: 'Expanded Black Market',
    shortDesc: 'Morgath stocks +1 extra Eye/Relic Pedestal in every Shop.',
    color: '#7cd9eb',
  },
  {
    threshold: 150,
    id: 'restock_lever',
    name: "Morgath's Restock Lever",
    shortDesc: 'Adds a 10T Restock Lever inside every Shop to reroll all merchandise.',
    color: '#6ef0d4',
  },
  {
    threshold: 300,
    id: 'sovereign_credit',
    name: "Sovereign's Credit",
    shortDesc: 'Permanent 15% Shop discount & rare Central Eye Lenses appear in Shops.',
    color: '#ffe066',
  },
  {
    threshold: 500,
    id: 'vault_lord_signet',
    name: "Vault-Lord's Signet",
    shortDesc: "Unlocks exclusive Relic Vault-Lord's Signet (+2% Dmg per 10T carried).",
    color: '#ffaa44',
  },
  {
    threshold: 750,
    id: 'smuggler_stash',
    name: "Smuggler's Starter Stash",
    shortDesc: 'Every future run starts with +5 Gold Teeth, +1 Key & +1 Bomb.',
    color: '#c77dff',
  },
  {
    threshold: 999,
    id: 'gilded_spire_crown',
    name: 'Gilded Spire Crown',
    shortDesc: 'Permanent +2 Luck & Donation Coffers grant a free Astral Heart per floor!',
    color: '#fff2a6',
  },
];

export const MAX_TREASURY_DONATION = 999;

export interface ArcadeCabinetInfo {
  id: ArcadeGameId;
  title: string;
  shortLabel: string;
  genre: string;
  accentColor: string;
  controlsHint: string;
  howToPlay: string;
  costTeeth: number;
  maxTicketsHint: string;
}

export const ALL_ARCADE_GAMES: ArcadeGameId[] = [
  'beholder_dodge',
  'mimic_smash',
  'abyssal_claw',
  'loch_breaker',
  'drow_runes',
  'spire_flap',
];

export const ARCADE_CABINETS: Record<ArcadeGameId, ArcadeCabinetInfo> = {
  beholder_dodge: {
    id: 'beholder_dodge',
    title: 'BEHOLDER DODGE',
    shortLabel: 'DODGE',
    genre: 'MICRO BULLET-HELL',
    accentColor: '#5ce1ff',
    controlsHint: 'WASD / ARROWS or MOUSE',
    howToPlay: 'Survive 12s weaving through crimson Underdark volleys & snatch gold pips (+2 Tickets each)!',
    costTeeth: 8,
    maxTicketsHint: 'UP TO 28 TIX + CHUTE BONUS',
  },
  mimic_smash: {
    id: 'mimic_smash',
    title: 'MIMIC SMASH',
    shortLabel: 'MIMIC',
    genre: 'REFLEX GALLERY',
    accentColor: '#ff7052',
    controlsHint: 'CLICK or KEYS [1–9]',
    howToPlay: 'Smash snapping Mimics (+2T) & Gilded Mimics (+4T) for 12s. SPARE friendly Deep Gnomes!',
    costTeeth: 8,
    maxTicketsHint: 'UP TO 28 TIX + CHUTE BONUS',
  },
  abyssal_claw: {
    id: 'abyssal_claw',
    title: 'ABYSSAL CLAW',
    shortLabel: 'CLAW',
    genre: 'CRANE TIMING',
    accentColor: '#ffd54f',
    controlsHint: 'SPACE / CLICK TO DROP',
    howToPlay: 'Time 3 swinging crane drops to snag Gems, Golden Tickets & Relic Crates from Black Loch!',
    costTeeth: 8,
    maxTicketsHint: 'UP TO 28 TIX + CHUTE BONUS',
  },
  loch_breaker: {
    id: 'loch_breaker',
    title: 'LOCH BREAKER',
    shortLabel: 'BREAK',
    genre: 'UNDERDARK ARKANOID',
    accentColor: '#6ef0d4',
    controlsHint: 'A/D, ARROWS or MOUSE',
    howToPlay: 'Deflect the glowing Eye-Orb to shatter crystal stalactite bricks for 14s!',
    costTeeth: 8,
    maxTicketsHint: 'UP TO 28 TIX + CHUTE BONUS',
  },
  drow_runes: {
    id: 'drow_runes',
    title: 'DROW RUNES',
    shortLabel: 'RUNES',
    genre: 'MEMORY SEQUENCE',
    accentColor: '#d480ff',
    controlsHint: 'CLICK or KEYS [1–4]',
    howToPlay: 'Memorize and repeat up to 5 escalating glowing House Xorlarrin rune sequences!',
    costTeeth: 8,
    maxTicketsHint: 'UP TO 28 TIX + CHUTE BONUS',
  },
  spire_flap: {
    id: 'spire_flap',
    title: 'SPIRE FLAP',
    shortLabel: 'FLAP',
    genre: 'STALACTITE FLYER',
    accentColor: '#a3ff57',
    controlsHint: 'SPACE / CLICK TO FLAP',
    howToPlay: 'Thread your mini-Beholder through tight stalactite pillars for 14s (+3 Tickets per gap)!',
    costTeeth: 8,
    maxTicketsHint: 'UP TO 28 TIX + CHUTE BONUS',
  },
};

export const ARCADE_EXCLUSIVE_RELIC_IDS: string[] = [
  'quarter_cornea',
  'highscore_monocle',
  'pinball_iris',
  'pixel_afterglow',
];
