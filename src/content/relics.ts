import { PlayerState } from '../game/types';
import { BLACK_LOCH_RELIC_LORE } from './blackLochLore';

export interface RelicDefinition {
  id: string;
  name: string;
  subtitle: string;
  lore?: string;
  color: string;
  pactOnly?: boolean;
  arcadeOnly?: boolean;
  secretOnly?: boolean;
  isFood?: boolean;
  apply: (player: PlayerState) => void;
}

export const RELICS: RelicDefinition[] = [
  {
    id: 'split_cornea',
    name: 'Split Cornea',
    subtitle: 'Double Vision — Projectile eyes fire twin bolts (-15% Blink)',
    color: '#ffd166',
    apply: (p) => {
      p.stats.splitShot = true;
      p.stats.fireRateMult *= 0.85;
    },
  },
  {
    id: 'homing_iris',
    name: 'Homing Iris',
    subtitle: 'Seeker Sight — Bolts curve toward enemies',
    color: '#c77dff',
    apply: (p) => {
      p.stats.homing = true;
    },
  },
  {
    id: 'bouncing_vitreous',
    name: 'Bouncing Vitreous',
    subtitle: 'Ricochet — Projectiles bounce +2 times off walls',
    color: '#64dfdf',
    apply: (p) => {
      p.stats.extraBounces += 2;
    },
  },
  {
    id: 'aether_float',
    name: 'Aether Float',
    subtitle: 'True Levitation — Glide freely over Abyssal Pits & Spikes (+15% Speed)',
    color: '#80ed99',
    apply: (p) => {
      p.stats.trueLevitation = true;
      p.stats.speed *= 1.15;
    },
  },
  {
    id: 'glass_lens',
    name: 'Glass Lens',
    subtitle: '+30% Ocular Power & wider rays (-12% Blink)',
    color: '#ff9f1c',
    apply: (p) => {
      p.stats.glassLens = true;
      p.stats.damageMult *= 1.3;
      p.stats.fireRateMult *= 0.88;
    },
  },
  {
    id: 'quick_blink',
    name: 'Caffeinated Nerves',
    subtitle: '+20% Blink Rate & +8% Drift Speed',
    color: '#72efdd',
    apply: (p) => {
      p.stats.fireRateMult *= 1.2;
      p.stats.speed *= 1.08;
    },
  },
  {
    id: 'bloodshot_fury',
    name: 'Bloodshot Fury',
    subtitle: 'Lower Blood Hearts massively boost Blink Rate & Damage',
    color: '#e63946',
    apply: (p) => {
      p.stats.bloodshotFury = true;
      p.maxRedHp += 2;
      p.redHp = Math.min(p.maxRedHp, p.redHp + 2);
    },
  },
  {
    id: 'paranoid_reflex',
    name: 'Paranoid Reflex',
    subtitle: 'Taking damage unleashes a 360-degree panic nova',
    color: '#ff6b6b',
    apply: (p) => {
      p.stats.paranoidReflex = true;
      p.astralHp += 2;
    },
  },
  {
    id: 'vampiric_fangs',
    name: 'Vampiric Fangs',
    subtitle: 'Central maw lunges at nearby foes & drains life on bite kills',
    color: '#d90429',
    apply: (p) => {
      p.stats.vampiricFangs = true;
    },
  },
  {
    id: 'inkwell_gland',
    name: 'Inkwell Gland',
    subtitle: 'Slain enemies burst into blinding ink pools',
    color: '#7b2cbf',
    apply: (p) => {
      p.stats.inkwellGland = true;
      p.stats.damageMult *= 1.12;
    },
  },
  {
    id: 'third_eye_crown',
    name: 'Third-Eye Crown',
    subtitle: 'Central Eye charges faster & widens by +35%',
    color: '#ffe066',
    apply: (p) => {
      p.stats.thirdEyeCrown = true;
      p.centralCharge = p.centralMaxCharge;
    },
  },
  {
    id: 'twin_nerve',
    name: 'Twin-Linked Nerve',
    subtitle: 'Adjacent Eye Synergies trigger at +50% potency (+15% Dmg)',
    color: '#9bf6ff',
    apply: (p) => {
      p.stats.twinLinkedNerve = true;
      p.stats.damageMult *= 1.15;
    },
  },
  {
    id: 'polyp_stalk',
    name: 'Polyp Stalk',
    subtitle: 'Grows a phantom 9th stalk mimicking a random eye each room',
    color: '#ff70a6',
    apply: (p) => {
      p.stats.polypStalk = true;
    },
  },
  {
    id: 'bone_carapace_plate',
    name: 'Ossified Hide',
    subtitle: '+1 Max Blood Heart & +1 Bone Armor Plate',
    color: '#e8dec8',
    apply: (p) => {
      p.maxRedHp += 2;
      p.redHp = Math.min(p.maxRedHp, p.redHp + 2);
      p.boneArmor += 1;
    },
  },
  {
    id: 'cursed_monocle',
    name: 'Cursed Monocle',
    subtitle: 'PACT: +50% Ocular Power & +20% Range, but hits deal double red damage',
    color: '#b5179e',
    pactOnly: true,
    apply: (p) => {
      p.stats.cursedMonocle = true;
      p.stats.damageMult *= 1.5;
      p.stats.rangeMult *= 1.2;
    },
  },
  {
    id: 'cataract_veil',
    name: 'Cataract Veil',
    subtitle: '+20% Gaze Reach, +1 Astral Heart & +2 Luck',
    color: '#a8dadc',
    apply: (p) => {
      p.stats.cataractVeil = true;
      p.stats.rangeMult *= 1.2;
      p.stats.luck += 2;
      p.astralHp += 2;
    },
  },
  // =========================================================================
  // PHASE 6: 20 NEW UNLOCKABLE v2.0 RELICS
  // =========================================================================
  {
    id: 'chromatic_lens',
    name: 'Chromatic Aberration',
    subtitle: 'Every 4th shot applies a cycling elemental status (Burn / Chill / Bleed / Hex)',
    color: '#ff9eb0',
    apply: (p) => {
      p.stats.chromaticLens = true;
    },
  },
  {
    id: 'optic_capacitor',
    name: 'Optic Capacitor',
    subtitle: 'Pausing fire for 1.2s supercharges your next volley (+85% Dmg & larger shots)',
    color: '#5ce1ff',
    apply: (p) => {
      p.stats.opticCapacitor = true;
      p.capacitorCharged = true;
    },
  },
  {
    id: 'crying_ducts',
    name: 'Lachrymal Flood',
    subtitle: 'Slain enemies splash 4 weeping tear bolts outward in a cross',
    color: '#78b8ff',
    apply: (p) => {
      p.stats.cryingDucts = true;
    },
  },
  {
    id: 'spectral_cornea',
    name: 'Spectral Cornea',
    subtitle: 'All projectiles phase cleanly through rocks, pillars, and urns',
    color: '#78f5d6',
    apply: (p) => {
      p.stats.spectralCornea = true;
    },
  },
  {
    id: 'heavy_lid',
    name: 'Lead Eyelid',
    subtitle: '+45% Damage & +60% Knockback, -20% Blink Rate & -8% Speed',
    color: '#d6cfc2',
    apply: (p) => {
      p.stats.damageMult *= 1.45;
      p.stats.knockbackMult *= 1.6;
      p.stats.fireRateMult *= 0.8;
      p.stats.speed *= 0.92;
    },
  },
  {
    id: 'adrenaline_optic',
    name: 'Adrenaline Iris',
    subtitle: 'Flawless room clears stack +8% Blink Rate & +4% Speed for the floor (up to 5x)',
    color: '#ff6b6b',
    apply: (p) => {
      p.stats.adrenalineOptic = true;
    },
  },
  {
    id: 'golden_tooth_crown',
    name: "Miser's Crown",
    subtitle: '+18% Tooth drop chance & 25% Shop discount',
    color: '#ffd54f',
    apply: (p) => {
      p.stats.goldenToothCrown = true;
      p.teeth += 3;
    },
  },
  {
    id: 'skeleton_key_eye',
    name: 'Master Keyhole',
    subtitle: '+3 Keys; locked chests have a 30% chance to open without spending a Key',
    color: '#ffe98c',
    apply: (p) => {
      p.stats.skeletonKeyEye = true;
      p.keys += 3;
    },
  },
  {
    id: 'black_powder_sac',
    name: 'Demolitionist Sac',
    subtitle: '+3 Bombs, +35% blast radius, bombs leave Napalm & grant +1 Bone Armor on 3+ kills',
    color: '#ff7b29',
    apply: (p) => {
      p.stats.blackPowderSac = true;
      p.bombs += 3;
    },
  },
  {
    id: 'scroll_satchel',
    name: "Archivist's Satchel",
    subtitle: '+1 Scroll immediately; 35% chance for cast Scrolls & Runes not to be consumed',
    color: '#d8a6ff',
    apply: (p) => {
      p.stats.scrollSatchel = true;
    },
  },
  {
    id: 'abyssal_magnet',
    name: 'Graviton Iris',
    subtitle: 'Room-wide pickup magnet + mild bolt homing',
    color: '#9c8cff',
    apply: (p) => {
      p.stats.abyssalMagnet = true;
    },
  },
  {
    id: 'mirror_shard_cloak',
    name: 'Mirror-Shard Cloak',
    subtitle: 'Taking damage reflects 6 ricochet prism darts + grants +1 Astral Heart',
    color: '#99f2ff',
    apply: (p) => {
      p.stats.mirrorShardCloak = true;
      p.astralHp = Math.min(12, p.astralHp + 2);
    },
  },
  {
    id: 'astral_battery',
    name: 'Astral Dynamo',
    subtitle: 'Boss room entry auto-fills Central Eye to 100%; Central Eye kills refund 25% charge',
    color: '#ffe382',
    apply: (p) => {
      p.stats.astralBattery = true;
      p.centralCharge = p.centralMaxCharge;
    },
  },
  {
    id: 'chitin_carapace',
    name: 'Chitin Carapace',
    subtitle: '+2 Bone Armor immediately & regenerates +1 Bone Armor on every new Depth',
    color: '#e8dec8',
    apply: (p) => {
      p.stats.chitinCarapace = true;
      p.boneArmor = Math.min(6, p.boneArmor + 2);
    },
  },
  {
    id: 'sanguine_chalice',
    name: 'Sanguine Chalice',
    subtitle: 'Every 15th kill heals 1/2 Blood Heart (or grants 1/2 Astral Heart if full)',
    color: '#d90429',
    apply: (p) => {
      p.stats.sanguineChalice = true;
    },
  },
  {
    id: 'parasitic_twins',
    name: 'Twin Orbiters',
    subtitle: '2 permanent orbiting mini-Gazers that shoot amber bolts whenever you fire',
    color: '#a3ff57',
    apply: (p) => {
      p.stats.parasiticTwins = true;
    },
  },
  {
    id: 'glass_cannon_pact',
    name: 'Shattered Prism',
    subtitle: 'PACT: +60% Damage & +25% Blink Rate; caps Max Red HP at 2 Hearts (converts excess to Astral)',
    color: '#ff5cb8',
    pactOnly: true,
    apply: (p) => {
      p.stats.glassCannonPact = true;
      p.stats.damageMult *= 1.6;
      p.stats.fireRateMult *= 1.25;
      if (p.maxRedHp > 4) {
        const excess = p.maxRedHp - 4;
        p.maxRedHp = 4;
        p.redHp = Math.min(p.redHp, p.maxRedHp);
        p.astralHp = Math.min(12, p.astralHp + excess);
      }
    },
  },
  {
    id: 'demon_iris_pact',
    name: 'Abyssal Pact-Eye',
    subtitle: 'PACT: All Eye Stalks gain Piercing + 20% chance to inflict Malice Hex on hit',
    color: '#b5179e',
    pactOnly: true,
    apply: (p) => {
      p.stats.demonIrisPact = true;
    },
  },
  {
    id: 'soul_ledger_pact',
    name: 'Soul Ledger',
    subtitle: 'PACT: Red Heart pickups become Half Astral Hearts + +25% Damage while holding Astral Hearts',
    color: '#ffd54f',
    pactOnly: true,
    apply: (p) => {
      p.stats.soulLedgerPact = true;
      p.astralHp = Math.min(12, p.astralHp + 2);
    },
  },
  {
    id: 'crown_of_xanathos',
    name: "Xanathos's Shattered Crown",
    subtitle: 'SECRET: +20% ALL Stats (+2 Luck) & +35% bonus Adjacent Synergy potency!',
    color: '#fff2a6',
    apply: (p) => {
      p.stats.crownOfXanathos = true;
      p.stats.damageMult *= 1.2;
      p.stats.fireRateMult *= 1.2;
      p.stats.rangeMult *= 1.2;
      p.stats.speed *= 1.2;
      p.stats.projSpeedMult *= 1.2;
      p.stats.luck += 2;
    },
  },
  // =========================================================================
  // 10 NEW v3.0 DASH-INTERACTING RELICS (46 TOTAL!)
  // =========================================================================
  {
    id: 'quicksilver_gland',
    name: 'Quicksilver Gland',
    subtitle: '+1 Max Dash Charge & +8% Move Speed',
    color: '#7cf0ff',
    apply: (p) => {
      p.stats.bonusDashCharges += 1;
      p.dashCharges += 1;
      p.stats.speed *= 1.08;
    },
  },
  {
    id: 'chronos_spur',
    name: 'Chronos Escapement',
    subtitle: '-28% Dash Cooldown & dashing grants +25% Blink Rate for 1.2s',
    color: '#5ee6d0',
    apply: (p) => {
      p.stats.dashCooldownMult *= 0.72;
      p.stats.chronosSpur = true;
    },
  },
  {
    id: 'strider_tendon',
    name: 'Abyssal Strider Tendon',
    subtitle: '+35% Dash Distance & Speed; dashes glide safely over Pits & Spikes',
    color: '#7dff9b',
    apply: (p) => {
      p.stats.dashDistanceMult *= 1.35;
      p.stats.striderTendon = true;
    },
  },
  {
    id: 'phantom_membrane',
    name: 'Phantom Membrane',
    subtitle: 'PACT: Upgrades Dash to phase through bullets for 0.10s (+0.6s CD); on Pale Specter grants +1 Blink Charge!',
    color: '#d28aff',
    pactOnly: true,
    apply: (p) => {
      p.stats.phantomMembrane = true;
      if (p.dashStyle === 'blink') {
        p.stats.bonusDashCharges += 1;
        p.dashCharges += 1;
      } else {
        p.stats.dashFlatCooldownAdd += 0.6;
      }
    },
  },
  {
    id: 'cinder_thrusters',
    name: 'Brimstone Wake',
    subtitle: 'Dashing leaves a blazing Napalm trail & erupts a fiery shock-pop at landing',
    color: '#ff6a24',
    apply: (p) => {
      p.stats.cinderThrusters = true;
    },
  },
  {
    id: 'frost_wake',
    name: 'Hoarfrost Slipstream',
    subtitle: 'Dashing fires 3 trailing Frost Shards backward & Chills nearby foes',
    color: '#8cf0ff',
    apply: (p) => {
      p.stats.frostWake = true;
    },
  },
  {
    id: 'static_capacitor',
    name: 'Voltaic Dash-Coil',
    subtitle: 'Dashing arcs a crackling Tempest lightning tether between departure & arrival',
    color: '#5ca8ff',
    apply: (p) => {
      p.stats.staticCapacitor = true;
    },
  },
  {
    id: 'afterimage_lens',
    name: 'Mirage Decoy',
    subtitle: 'Dashing leaves a 2.5s Spectral Decoy that draws enemy fire & bursts into prism bolts when struck',
    color: '#c799ff',
    apply: (p) => {
      p.stats.afterimageLens = true;
    },
  },
  {
    id: 'kinetic_iris',
    name: 'Kinetic Reload',
    subtitle: 'Dashing instantly resets all 8 Eye Stalk cooldowns & grants +35% Damage on the immediate volley',
    color: '#ffe066',
    apply: (p) => {
      p.stats.kineticIris = true;
    },
  },
  {
    id: 'vanguard_aegis',
    name: 'Bulwark Shock',
    subtitle: 'PACT: Ending a dash emits a 38px bullet-vaporizing pulse (+1 Astral Heart)',
    color: '#ffd54f',
    pactOnly: true,
    apply: (p) => {
      p.stats.vanguardAegis = true;
      p.astralHp = Math.min(12, p.astralHp + 2);
    },
  },
  // =========================================================================
  // 5 NEW v4.0 ARCADE & TREASURY RELICS (51 TOTAL!)
  // =========================================================================
  {
    id: 'quarter_cornea',
    name: 'Quarter-Fed Cornea',
    subtitle: 'ARCADE: Collecting Gold Teeth triggers 3.5s +22% Blink Frenzy (+1 Luck & +5T)',
    color: '#ffd54f',
    arcadeOnly: true,
    apply: (p) => {
      p.stats.quarterCornea = true;
      p.stats.luck += 1;
      p.teeth += 5;
    },
  },
  {
    id: 'highscore_monocle',
    name: 'High-Score Monocle',
    subtitle: 'ARCADE: Flawless room clears stack +4% Ocular Power (up to +32%) & award +2 Gold Teeth',
    color: '#6ef0d4',
    arcadeOnly: true,
    apply: (p) => {
      p.stats.highscoreMonocle = true;
      p.highscoreStacks = Math.max(1, p.highscoreStacks ?? 0);
    },
  },
  {
    id: 'pinball_iris',
    name: 'Pinball Bumper Iris',
    subtitle: 'ARCADE: +2 Projectile Bounces; every ricochet boosts bolt damage by +25%',
    color: '#ff70c8',
    arcadeOnly: true,
    apply: (p) => {
      p.stats.pinballIris = true;
      p.stats.extraBounces += 2;
    },
  },
  {
    id: 'pixel_afterglow',
    name: 'Pixelated Afterglow',
    subtitle: 'ARCADE: Dashing fires a 4-way CRT phosphor bolt cross (+10% Move Speed)',
    color: '#5ce1ff',
    arcadeOnly: true,
    apply: (p) => {
      p.stats.pixelAfterglow = true;
      p.stats.speed *= 1.1;
    },
  },
  {
    id: 'vault_lord_signet',
    name: "Vault-Lord's Signet",
    subtitle: 'TREASURY: +2% Ocular Power per 10 Gold Teeth held (up to +36%) & +12 Gold Teeth',
    color: '#ffaa44',
    apply: (p) => {
      p.stats.vaultLordSignet = true;
      p.teeth += 12;
    },
  },
  // =========================================================================
  // 2 NEW v4.0 PHASE 6 SECRET FLOOR BOSS RELICS (53 TOTAL!)
  // =========================================================================
  {
    id: 'bounty_hunters_monocle',
    name: "Bounty Hunter's Monocle",
    subtitle: 'SECRET: +22% Damage vs Bosses & Heroes, +12% Crit Chance, +3 Gold Teeth per Hero/Boss kill',
    color: '#ffe066',
    secretOnly: true,
    apply: (p) => {
      p.stats.bountyHuntersMonocle = true;
      p.stats.luck += 1;
    },
  },
  {
    id: 'illithid_crown',
    name: 'Mind-Flayer Tentacle Crown',
    subtitle: 'SECRET: +18% Ocular Power, +15% Blink Rate; every 5th Eye shot fires a homing Psionic Mind-Wave',
    color: '#e052d4',
    secretOnly: true,
    apply: (p) => {
      p.stats.illithidCrown = true;
      p.stats.damageMult *= 1.18;
      p.stats.fireRateMult *= 1.15;
    },
  },
  // =========================================================================
  // 6 NEW ISAAC-STYLE UNDERDARK FEAST HP-UP RELICS (59 TOTAL!)
  // =========================================================================
  {
    id: 'rothe_steak',
    name: 'Charred Rothé Steak',
    subtitle: 'FEAST: +1 Max Blood Heart, Full Red Heal & +8% Ocular Power',
    color: '#ff785a',
    isFood: true,
    apply: (p) => {
      p.maxRedHp += 2;
      p.redHp = p.maxRedHp;
      p.stats.damageMult *= 1.08;
    },
  },
  {
    id: 'glowcap_stew',
    name: 'Deep-Mushroom Stew',
    subtitle: 'FEAST: +1 Max Blood Heart, Heals 1 Heart & +8% Move Speed',
    color: '#78f0a8',
    isFood: true,
    apply: (p) => {
      p.maxRedHp += 2;
      p.redHp = Math.min(p.maxRedHp, p.redHp + 2);
      p.stats.speed *= 1.08;
    },
  },
  {
    id: 'loch_eel_pie',
    name: 'Black Loch Eel Pie',
    subtitle: 'FEAST: +1 Max Blood Heart, Heals 1 Heart & +10% Blink Rate',
    color: '#f2b857',
    isFood: true,
    apply: (p) => {
      p.maxRedHp += 2;
      p.redHp = Math.min(p.maxRedHp, p.redHp + 2);
      p.stats.fireRateMult *= 1.1;
    },
  },
  {
    id: 'cave_fisher_broth',
    name: 'Cave-Fisher Marrow',
    subtitle: 'FEAST: +1 Max Blood Heart, Heals 1 Heart & +15% Gaze Reach',
    color: '#99d9ff',
    isFood: true,
    apply: (p) => {
      p.maxRedHp += 2;
      p.redHp = Math.min(p.maxRedHp, p.redHp + 2);
      p.stats.rangeMult *= 1.15;
    },
  },
  {
    id: 'pickled_tadpole',
    name: 'Pickled Brine-Tadpole',
    subtitle: 'FEAST: +1 Max Blood Heart, +1 Astral Heart & +1 Luck',
    color: '#8cd4ff',
    isFood: true,
    apply: (p) => {
      p.maxRedHp += 2;
      p.redHp = Math.min(p.maxRedHp, p.redHp + 2);
      p.astralHp = Math.min(12, p.astralHp + 2);
      p.stats.luck += 1;
    },
  },
  {
    id: 'duergar_iron_ration',
    name: 'Duergar Iron Ration',
    subtitle: 'FEAST: +1 Max Blood Heart, +1 Bone Armor & +1 Bomb',
    color: '#e6cf9e',
    isFood: true,
    apply: (p) => {
      p.maxRedHp += 2;
      p.redHp = Math.min(p.maxRedHp, p.redHp + 2);
      p.boneArmor = Math.min(6, p.boneArmor + 1);
      p.bombs += 1;
    },
  },
];

for (const relic of RELICS) {
  relic.lore = BLACK_LOCH_RELIC_LORE[relic.id];
}

export const RELIC_BY_ID: Record<string, RelicDefinition> = Object.fromEntries(
  RELICS.map((r) => [r.id, r]),
);
