import { PlayerState } from '../game/types';

export interface RelicDefinition {
  id: string;
  name: string;
  subtitle: string;
  color: string;
  pactOnly?: boolean;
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
];

export const RELIC_BY_ID: Record<string, RelicDefinition> = Object.fromEntries(
  RELICS.map((r) => [r.id, r]),
);
