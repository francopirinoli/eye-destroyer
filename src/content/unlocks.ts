export type UnlockCategory = 'depths' | 'victories' | 'combat' | 'mastery' | 'secrets';

export type UnlockRewardType = 'character' | 'eye' | 'lens' | 'scroll' | 'relic';

export interface UnlockDefinition {
  id: string;
  name: string;
  category: UnlockCategory;
  conditionText: string;
  rewardType: UnlockRewardType;
  rewardId: string;
  rewardName: string;
  color: string;
}

export interface CompletionMarkDef {
  key: keyof CompletionMarks;
  label: string;
  shortTag: string;
  glyph: string;
  desc: string;
  color: string;
}

export interface CompletionMarks {
  depth2: boolean;
  depth4: boolean;
  depth6: boolean;
  victory: boolean;
  heroParty: boolean;
  flawlessBoss: boolean;
  pactMaster: boolean;
}

export const COMPLETION_MARK_DEFS: CompletionMarkDef[] = [
  {
    key: 'depth2',
    label: 'Sunken Sovereign',
    shortTag: 'D2',
    glyph: 'II',
    desc: 'Clear Depth II (Bloat-Slime Matriarch)',
    color: '#6ef582',
  },
  {
    key: 'depth4',
    label: 'Forge Breaker',
    shortTag: 'D4',
    glyph: 'IV',
    desc: 'Clear Depth IV (Ignis-Kar, Iron Censer)',
    color: '#ff8533',
  },
  {
    key: 'depth6',
    label: 'Root Severer',
    shortTag: 'D6',
    glyph: 'VI',
    desc: 'Clear Depth VI (Xylos, Mycelial Overmind)',
    color: '#f576d1',
  },
  {
    key: 'victory',
    label: 'Throne Reclaimed',
    shortTag: 'WIN',
    glyph: '★',
    desc: 'Vanquish Xanathos on Depth VIII',
    color: '#ffe066',
  },
  {
    key: 'heroParty',
    label: 'Guild Slayer',
    shortTag: 'HERO',
    glyph: '⚔',
    desc: 'Defeat a 4-Hero Adventuring Party',
    color: '#78b8ff',
  },
  {
    key: 'flawlessBoss',
    label: 'Untouched Gaze',
    shortTag: 'NOHIT',
    glyph: '◈',
    desc: 'Defeat any Floor Boss without taking damage',
    color: '#7cf0ff',
  },
  {
    key: 'pactMaster',
    label: 'Blood Debtor',
    shortTag: 'PACT',
    glyph: '✦',
    desc: 'Accept 3+ Pact Shrine Deals in a single run',
    color: '#e04ca8',
  },
];

export const UNLOCK_DEFINITIONS: UnlockDefinition[] = [
  // =========================================================================
  // 3 QUIRKY UNLOCKABLE BEHOLDER CHARACTERS
  // =========================================================================
  {
    id: 'unlock_char_mimic_maw',
    name: 'THE GILDED HOARDER',
    category: 'secrets',
    conditionText: 'Hold 25+ Gold Teeth at once OR slay a Chest Mimic on Depth II+',
    rewardType: 'character',
    rewardId: 'mimic_maw',
    rewardName: 'Beholder: MIMIC-MAW',
    color: '#ffd54f',
  },
  {
    id: 'unlock_char_mycelia',
    name: 'SYMBIOTIC AWAKENING',
    category: 'depths',
    conditionText: 'Defeat Xylos, Mycelial Overmind on Depth VI',
    rewardType: 'character',
    rewardId: 'mycelia',
    rewardName: 'Beholder: MYCELIA',
    color: '#a3ff57',
  },
  {
    id: 'unlock_char_unblinking',
    name: 'TRIPLE SOVEREIGNTY',
    category: 'victories',
    conditionText: 'Defeat Xanathos (Depth VIII) with 3 different Beholders',
    rewardType: 'character',
    rewardId: 'unblinking',
    rewardName: 'Beholder: THE UNBLINKING',
    color: '#e0a8ff',
  },

  // =========================================================================
  // 10 NEW UNLOCKABLE EYE STALKS
  // =========================================================================
  {
    id: 'unlock_eye_midas',
    name: 'GOLDEN APPETITE',
    category: 'mastery',
    conditionText: 'Hold 15+ Gold Teeth at once in a single run',
    rewardType: 'eye',
    rewardId: 'midas',
    rewardName: 'Eye: Gilded Iris',
    color: '#ffd54f',
  },
  {
    id: 'unlock_eye_spore',
    name: 'ABYSSAL MYCOSIS',
    category: 'depths',
    conditionText: 'Reach Depth VI — Mycelial Abyss',
    rewardType: 'eye',
    rewardId: 'spore',
    rewardName: 'Eye: Mycelial Cap',
    color: '#c9ff73',
  },
  {
    id: 'unlock_eye_parasite',
    name: 'OOZE HARVESTER',
    category: 'depths',
    conditionText: 'Defeat Bloat-Slime Matriarch on Depth II',
    rewardType: 'eye',
    rewardId: 'parasite',
    rewardName: 'Eye: Brood Larva',
    color: '#6ef582',
  },
  {
    id: 'unlock_eye_prism_lance',
    name: 'CRYSTAL ASCENSION',
    category: 'victories',
    conditionText: 'Defeat Xanathos as Prism-Weaver',
    rewardType: 'eye',
    rewardId: 'prism_lance',
    rewardName: 'Eye: Refracted Lance',
    color: '#7ce8ff',
  },
  {
    id: 'unlock_eye_echo_orb',
    name: 'TEMPORAL SOVEREIGN',
    category: 'victories',
    conditionText: 'Defeat Xanathos as Chronarch',
    rewardType: 'eye',
    rewardId: 'echo_orb',
    rewardName: 'Eye: Paradox Echo',
    color: '#5ee6d0',
  },
  {
    id: 'unlock_eye_quasar',
    name: 'ARENA CHAMPION',
    category: 'combat',
    conditionText: 'Clear a Gaze Challenge Arena',
    rewardType: 'eye',
    rewardId: 'quasar',
    rewardName: 'Eye: Quasar Whip',
    color: '#ff9642',
  },
  {
    id: 'unlock_eye_cinder_mine',
    name: 'FURNACE EMPEROR',
    category: 'victories',
    conditionText: 'Defeat Xanathos as Cindermaw',
    rewardType: 'eye',
    rewardId: 'cinder_mine',
    rewardName: 'Eye: Pyre Mine',
    color: '#ff5c38',
  },
  {
    id: 'unlock_eye_vortex_chain',
    name: 'INTO THE CRUCIBLE',
    category: 'depths',
    conditionText: 'Reach Depth IV — The Ashen Forge',
    rewardType: 'eye',
    rewardId: 'vortex_chain',
    rewardName: 'Eye: Tether Hook',
    color: '#9c8cff',
  },
  {
    id: 'unlock_eye_seraph',
    name: 'BANE OF THE GUILD',
    category: 'combat',
    conditionText: 'Vanquish a 4-Hero Adventuring Party',
    rewardType: 'eye',
    rewardId: 'seraph',
    rewardName: 'Eye: Seraphic Flare',
    color: '#fff2a6',
  },
  {
    id: 'unlock_eye_abyss_maw',
    name: 'PERFECT PREDATOR',
    category: 'mastery',
    conditionText: 'Defeat any Floor Boss without taking damage',
    rewardType: 'eye',
    rewardId: 'abyss_maw',
    rewardName: 'Eye: Abyssal Fang',
    color: '#e03a77',
  },

  // =========================================================================
  // 6 NEW UNLOCKABLE CENTRAL EYE LENSES
  // =========================================================================
  {
    id: 'unlock_lens_avarice_maw',
    name: 'TEETH IN THE BOX',
    category: 'secrets',
    conditionText: 'Slay a Chest Mimic',
    rewardType: 'lens',
    rewardId: 'avarice_maw',
    rewardName: 'Central Eye: Devouring Vault',
    color: '#ffd54f',
  },
  {
    id: 'unlock_lens_bloom_rift',
    name: 'PROPHET OF THE HIVEMIND',
    category: 'victories',
    conditionText: 'Defeat Xanathos as Blind Oracle',
    rewardType: 'lens',
    rewardId: 'bloom_rift',
    rewardName: 'Central Eye: Fungal Overgrowth',
    color: '#72f2b3',
  },
  {
    id: 'unlock_lens_paradox_collapse',
    name: 'CROWN RECLAIMED',
    category: 'victories',
    conditionText: 'Defeat Xanathos as Oculus',
    rewardType: 'lens',
    rewardId: 'paradox_collapse',
    rewardName: 'Central Eye: Ophanim Overdrive',
    color: '#f5b33d',
  },
  {
    id: 'unlock_lens_mirror_clone',
    name: 'SYNAPTIC HARMONY',
    category: 'mastery',
    conditionText: 'Have 3+ Adjacent Eye Synergies active simultaneously',
    rewardType: 'lens',
    rewardId: 'mirror_clone',
    rewardName: 'Central Eye: Astral Doppelganger',
    color: '#8cf0ff',
  },
  {
    id: 'unlock_lens_blood_eclipse',
    name: 'DARK BARGAINER',
    category: 'secrets',
    conditionText: 'Accept 3 Eldritch Pact Shrine deals across runs',
    rewardType: 'lens',
    rewardId: 'blood_eclipse',
    rewardName: 'Central Eye: Sanguine Eclipse',
    color: '#e63946',
  },
  {
    id: 'unlock_lens_tectonic_gaze',
    name: 'SLAG BREAKER',
    category: 'depths',
    conditionText: 'Defeat Ignis-Kar, Iron Censer on Depth IV',
    rewardType: 'lens',
    rewardId: 'tectonic_gaze',
    rewardName: 'Central Eye: Tectonic Rupture',
    color: '#ff6a1f',
  },

  // =========================================================================
  // 10 NEW UNLOCKABLE CONSUMABLES (SCROLLS & RUNES)
  // =========================================================================
  {
    id: 'unlock_scroll_forge',
    name: 'APEX EVOLUTION',
    category: 'mastery',
    conditionText: 'Fuse or awaken any Eye Stalk to Tier III',
    rewardType: 'scroll',
    rewardId: 'scroll_forge',
    rewardName: 'Scroll of Awakening',
    color: '#ffe066',
  },
  {
    id: 'unlock_scroll_mirror',
    name: 'VAULT PLUNDERER',
    category: 'mastery',
    conditionText: 'Open 3 Locked Treasure Chests across runs',
    rewardType: 'scroll',
    rewardId: 'scroll_mirror',
    rewardName: 'Rune of Duplication',
    color: '#8cf0ff',
  },
  {
    id: 'unlock_scroll_blood_pact',
    name: 'FIRST BLOOD OATH',
    category: 'secrets',
    conditionText: 'Enter an Eldritch Pact Shrine',
    rewardType: 'scroll',
    rewardId: 'scroll_blood_pact',
    rewardName: 'Scroll of Forbidden Debt',
    color: '#e04ca8',
  },
  {
    id: 'unlock_scroll_cleanse',
    name: 'FROSTED PILGRIM',
    category: 'depths',
    conditionText: 'Reach Depth V — Hoarfrost Sanctum',
    rewardType: 'scroll',
    rewardId: 'scroll_cleanse',
    rewardName: 'Rune of Purging',
    color: '#a8f2ff',
  },
  {
    id: 'unlock_scroll_chaos',
    name: 'OCTAGON OF EYES',
    category: 'mastery',
    conditionText: 'Fill all 8 Eye Stalk sockets at once',
    rewardType: 'scroll',
    rewardId: 'scroll_chaos',
    rewardName: 'Scroll of Aberration',
    color: '#c77dff',
  },
  {
    id: 'unlock_scroll_feast',
    name: 'HUNGRY TYRANT',
    category: 'combat',
    conditionText: 'Slay 50 dungeon enemies across runs',
    rewardType: 'scroll',
    rewardId: 'scroll_feast',
    rewardName: 'Rune of Gluttony',
    color: '#ff8547',
  },
  {
    id: 'unlock_scroll_overcharge',
    name: 'WIDE AWAKE',
    category: 'combat',
    conditionText: 'Activate your Central Eye power 10 times across runs',
    rewardType: 'scroll',
    rewardId: 'scroll_overcharge',
    rewardName: 'Rune of the Third Eye',
    color: '#ffe880',
  },
  {
    id: 'unlock_scroll_judgment',
    name: 'SOVEREIGN EXECUTIONER',
    category: 'combat',
    conditionText: 'Defeat 5 Floor Bosses across runs',
    rewardType: 'scroll',
    rewardId: 'scroll_judgment',
    rewardName: 'Scroll of Smiting',
    color: '#fff2a6',
  },
  {
    id: 'unlock_scroll_gamble',
    name: 'OCULAR ALCHEMIST',
    category: 'mastery',
    conditionText: 'Use Altar of Grafting machines 3 times across runs',
    rewardType: 'scroll',
    rewardId: 'scroll_gamble',
    rewardName: 'Rune of the Dice-Eye',
    color: '#d699ff',
  },
  {
    id: 'unlock_scroll_shadow',
    name: 'PHANTOM ASCENSION',
    category: 'victories',
    conditionText: 'Defeat Xanathos as Pale Specter',
    rewardType: 'scroll',
    rewardId: 'scroll_shadow',
    rewardName: 'Scroll of the Veil',
    color: '#d28aff',
  },

  // =========================================================================
  // 20 NEW UNLOCKABLE RELICS
  // =========================================================================
  {
    id: 'unlock_relic_chromatic_lens',
    name: 'INTO THE CISTERNS',
    category: 'depths',
    conditionText: 'Reach Depth II — Sunken Cisterns',
    rewardType: 'relic',
    rewardId: 'chromatic_lens',
    rewardName: 'Relic: Chromatic Aberration',
    color: '#ff9eb0',
  },
  {
    id: 'unlock_relic_optic_capacitor',
    name: 'ALCHEMICAL DEPTHS',
    category: 'depths',
    conditionText: 'Reach Depth III — Alchemist\'s Crucible',
    rewardType: 'relic',
    rewardId: 'optic_capacitor',
    rewardName: 'Relic: Optic Capacitor',
    color: '#5ce1ff',
  },
  {
    id: 'unlock_relic_crying_ducts',
    name: 'CENTURION OF RUIN',
    category: 'combat',
    conditionText: 'Slay 100 dungeon enemies across runs',
    rewardType: 'relic',
    rewardId: 'crying_ducts',
    rewardName: 'Relic: Lachrymal Flood',
    color: '#78b8ff',
  },
  {
    id: 'unlock_relic_spectral_cornea',
    name: 'BEHIND THE WALLS',
    category: 'secrets',
    conditionText: 'Reveal a Hidden Secret Room',
    rewardType: 'relic',
    rewardId: 'spectral_cornea',
    rewardName: 'Relic: Spectral Cornea',
    color: '#78f5d6',
  },
  {
    id: 'unlock_relic_heavy_lid',
    name: 'WARDEN SHATTERED',
    category: 'depths',
    conditionText: 'Defeat The Ossuary Warden on Depth I',
    rewardType: 'relic',
    rewardId: 'heavy_lid',
    rewardName: 'Relic: Lead Eyelid',
    color: '#d6cfc2',
  },
  {
    id: 'unlock_relic_adrenaline_optic',
    name: 'UNBLINKING PERFECTION',
    category: 'mastery',
    conditionText: 'Defeat 3 Floor Bosses flawlessly across runs',
    rewardType: 'relic',
    rewardId: 'adrenaline_optic',
    rewardName: 'Relic: Adrenaline Iris',
    color: '#ff6b6b',
  },
  {
    id: 'unlock_relic_golden_tooth_crown',
    name: 'PATRON OF THE VAULT',
    category: 'mastery',
    conditionText: 'Purchase 5 Shop items across runs',
    rewardType: 'relic',
    rewardId: 'golden_tooth_crown',
    rewardName: 'Relic: Miser\'s Crown',
    color: '#ffd54f',
  },
  {
    id: 'unlock_relic_skeleton_key_eye',
    name: 'MASTER LOCKPICK',
    category: 'mastery',
    conditionText: 'Open 8 Locked Treasure Chests across runs',
    rewardType: 'relic',
    rewardId: 'skeleton_key_eye',
    rewardName: 'Relic: Master Keyhole',
    color: '#ffe98c',
  },
  {
    id: 'unlock_relic_black_powder_sac',
    name: 'VIVISECTOR UNDONE',
    category: 'depths',
    conditionText: 'Defeat Vivisector Malakor on Depth III',
    rewardType: 'relic',
    rewardId: 'black_powder_sac',
    rewardName: 'Relic: Demolitionist Sac',
    color: '#ff7b29',
  },
  {
    id: 'unlock_relic_scroll_satchel',
    name: 'KEEPER OF RUNES',
    category: 'mastery',
    conditionText: 'Cast 8 Scrolls or Runes across runs',
    rewardType: 'relic',
    rewardId: 'scroll_satchel',
    rewardName: 'Relic: Archivist\'s Satchel',
    color: '#d8a6ff',
  },
  {
    id: 'unlock_relic_abyssal_magnet',
    name: 'STARLIT HORIZON',
    category: 'depths',
    conditionText: 'Reach Depth VII — Astral Observatory',
    rewardType: 'relic',
    rewardId: 'abyssal_magnet',
    rewardName: 'Relic: Graviton Iris',
    color: '#9c8cff',
  },
  {
    id: 'unlock_relic_mirror_shard_cloak',
    name: 'SHATTERED REFLECTION',
    category: 'depths',
    conditionText: 'Defeat Velora, Frosted Mirror on Depth V',
    rewardType: 'relic',
    rewardId: 'mirror_shard_cloak',
    rewardName: 'Relic: Mirror-Shard Cloak',
    color: '#99f2ff',
  },
  {
    id: 'unlock_relic_astral_battery',
    name: 'ASTROLABE BROKEN',
    category: 'depths',
    conditionText: 'Defeat Astraeos, Grand Astrolabe on Depth VII',
    rewardType: 'relic',
    rewardId: 'astral_battery',
    rewardName: 'Relic: Astral Dynamo',
    color: '#ffe382',
  },
  {
    id: 'unlock_relic_chitin_carapace',
    name: 'SCOURGE OF ADVENTURERS',
    category: 'combat',
    conditionText: 'Vanquish 3 Adventuring Hero Parties across runs',
    rewardType: 'relic',
    rewardId: 'chitin_carapace',
    rewardName: 'Relic: Chitin Carapace',
    color: '#e8dec8',
  },
  {
    id: 'unlock_relic_sanguine_chalice',
    name: 'BLOOD HARVEST',
    category: 'combat',
    conditionText: 'Slay 250 dungeon enemies across runs',
    rewardType: 'relic',
    rewardId: 'sanguine_chalice',
    rewardName: 'Relic: Sanguine Chalice',
    color: '#d90429',
  },
  {
    id: 'unlock_relic_parasitic_twins',
    name: 'OVERMIND ASCENDED',
    category: 'victories',
    conditionText: 'Defeat Xanathos as Mycelia',
    rewardType: 'relic',
    rewardId: 'parasitic_twins',
    rewardName: 'Relic: Twin Orbiters',
    color: '#a3ff57',
  },
  {
    id: 'unlock_relic_glass_cannon_pact',
    name: 'GATES OF THE THRONE',
    category: 'depths',
    conditionText: 'Reach Depth VIII — Throne of the First Eye',
    rewardType: 'relic',
    rewardId: 'glass_cannon_pact',
    rewardName: 'PACT Relic: Shattered Prism',
    color: '#ff5cb8',
  },
  {
    id: 'unlock_relic_demon_iris_pact',
    name: 'SOUL MORTGAGE',
    category: 'secrets',
    conditionText: 'Accept 3 Pact Shrine Deals in a single run',
    rewardType: 'relic',
    rewardId: 'demon_iris_pact',
    rewardName: 'PACT Relic: Abyssal Pact-Eye',
    color: '#b5179e',
  },
  {
    id: 'unlock_relic_soul_ledger_pact',
    name: 'GOLDEN TYRANT',
    category: 'victories',
    conditionText: 'Defeat Xanathos as Mimic-Maw',
    rewardType: 'relic',
    rewardId: 'soul_ledger_pact',
    rewardName: 'PACT Relic: Soul Ledger',
    color: '#ffd54f',
  },
  {
    id: 'unlock_relic_crown_of_xanathos',
    name: 'APOTHEOSIS OF THE FIRST EYE',
    category: 'victories',
    conditionText: 'Defeat Xanathos as The Unblinking OR earn 20+ Completion Marks',
    rewardType: 'relic',
    rewardId: 'crown_of_xanathos',
    rewardName: 'Secret Relic: Xanathos\'s Shattered Crown',
    color: '#fff2a6',
  },
];

export const UNLOCK_BY_ID: Record<string, UnlockDefinition> = Object.fromEntries(
  UNLOCK_DEFINITIONS.map((u) => [u.id, u]),
);

const UNLOCK_BY_REWARD_KEY = new Map<string, UnlockDefinition>(
  UNLOCK_DEFINITIONS.map((u) => [`${u.rewardType}:${u.rewardId}`, u]),
);

/** Returns the unlock definition that gates a specific content ID, or undefined if it is starter/always-unlocked content! */
export function getUnlockForReward(rewardType: UnlockRewardType, rewardId: string): UnlockDefinition | undefined {
  return UNLOCK_BY_REWARD_KEY.get(`${rewardType}:${rewardId}`);
}
