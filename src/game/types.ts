export const VIRTUAL_W = 640;
export const VIRTUAL_H = 360;

export const TILE_SIZE = 32;
export const ROOM_COLS = 13;
export const ROOM_ROWS = 7;

export const ROOM_INNER_W = ROOM_COLS * TILE_SIZE; // 416
export const ROOM_INNER_H = ROOM_ROWS * TILE_SIZE; // 224
export const ROOM_OFFSET_X = Math.floor((VIRTUAL_W - ROOM_INNER_W) / 2); // 112
export const ROOM_OFFSET_Y = Math.floor((VIRTUAL_H - ROOM_INNER_H) / 2); // 68
export const WALL_THICK_X = 48;
export const WALL_THICK_Y = 42;
export const MAX_FLOOR_LEVEL = 8;

/** Tactical room-entry preparation window (seconds) before enemies materialize & act. */
export const ROOM_ENTRY_SPAWN_DELAY = 1.6; // Full 8-depth Beholder descent!

export type Direction = 'N' | 'S' | 'E' | 'W';

export type EyeId =
  | 'amber'
  | 'cinder'
  | 'rime'
  | 'bile'
  | 'tempest'
  | 'void'
  | 'ossuary'
  | 'sovereign'
  | 'enthrall'
  | 'leech'
  | 'hive'
  | 'mirror'
  | 'nova'
  | 'gravity'
  | 'thorn'
  | 'mortar'
  | 'chronos'
  | 'wraith'
  | 'hex'
  | 'halo'
  | 'midas'
  | 'spore'
  | 'parasite'
  | 'prism_lance'
  | 'echo_orb'
  | 'quasar'
  | 'cinder_mine'
  | 'vortex_chain'
  | 'seraph'
  | 'abyss_maw'
  // v6.0 Phase 3: 10 Weird Secret Unlockable Eye Powers (Total: 40!)
  | 'mimic_pupil'
  | 'blink_iris'
  | 'dice_eye'
  | 'symbiote_lash'
  | 'mirror_twin'
  | 'blood_tax'
  | 'fractal_prism'
  | 'psionic_inversion'
  | 'clockwork_pendulum'
  | 'abyssal_ink';

export type BeholderVariantId =
  | 'oculus'
  | 'cindermaw'
  | 'oracle'
  | 'prism_weaver'
  | 'specter'
  | 'chronarch'
  | 'mimic_maw'
  | 'mycelia'
  | 'unblinking';

export type ChampionKind = 'none' | 'crimson' | 'swift' | 'arcane' | 'gilded';

export type CentralLensId =
  | 'antimagic'
  | 'gorgon'
  | 'prism'
  | 'cataclysm'
  | 'necrotic_legion'
  | 'chronostasis'
  | 'avarice_maw'
  | 'bloom_rift'
  | 'paradox_collapse'
  | 'mirror_clone'
  | 'blood_eclipse'
  | 'tectonic_gaze';

export type FriendlyMinionKind = 'skeleton_warrior' | 'bone_archer' | 'revenant_knight' | 'mirage_decoy';

export interface FriendlyMinion {
  id: number;
  kind: FriendlyMinionKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  life: number;
  maxLife: number;
  attackCooldown: number;
  contactCooldown: number;
  hitFlash: number;
  animTimer: number;
  facing: number;
  swingTimer: number;
  swingAngle: number;
}

export type TileKind =
  | 'floor'
  | 'rock'
  | 'cracked_rock'
  | 'pit'
  | 'urn'
  | 'spikes'
  | 'toggle_spikes'
  | 'pillar'
  | 'barrel'
  | 'turret'
  | 'sarcophagus'
  | 'brazier'
  | 'water_n'
  | 'water_s'
  | 'water_e'
  | 'water_w'
  | 'slime_vent'
  | 'conduit_plate'
  | 'lava_vent'
  | 'ice_floor'
  | 'prism_pillar'
  | 'spore_bulb'
  | 'mycelium'
  | 'warp_sigil'
  | 'astral_beacon'
  | 'vigilance_pillar'
  | 'bubble_vent';

export type RoomType =
  | 'start'
  | 'combat'
  | 'reliquary'
  | 'shop'
  | 'secret'
  | 'secret_combat'
  | 'boss'
  | 'pact'
  | 'altar'
  | 'arena'
  | 'hero_party'
  | 'casino'
  | 'arcade'
  | 'treasury';

export type SecretVaultVariant =
  | 'gilded_cache'
  | 'arcade_alcove'
  | 'slot_parlor'
  | 'smuggler_pantry'
  | 'alchemist_stash'
  | 'forgotten_forge';

export type SecretCombatVariant =
  | 'apex_miniboss'
  | 'rogue_champion'
  | 'mimic_nest'
  | 'cursed_reliquary';

export type ScrollId =
  | 'scroll_all_seeing'
  | 'scroll_metamorphosis'
  | 'scroll_stone'
  | 'scroll_blink'
  | 'scroll_pack'
  | 'scroll_transmute'
  | 'scroll_forge'
  | 'scroll_mirror'
  | 'scroll_blood_pact'
  | 'scroll_cleanse'
  | 'scroll_chaos'
  | 'scroll_feast'
  | 'scroll_overcharge'
  | 'scroll_judgment'
  | 'scroll_gamble'
  | 'scroll_shadow'
  | 'scroll_haste'
  | 'scroll_necromancy';

export type FloorCurse = 'none' | 'blindfolded' | 'black_tide' | 'powder_kegs';

export type SecretFloorId = 'guildhall' | 'mindflayer_deep' | 'black_loch';

/** Tracks which Secret Branch Floors have already been visited this run so each is strictly once-per-run. */
export interface SecretFloorEligibility {
  visitedGuildhall?: boolean;
  visitedMindflayer?: boolean;
  visitedBlackLoch?: boolean;
}

export type ArcadeGameId =
  | 'beholder_dodge'
  | 'mimic_smash'
  | 'abyssal_claw'
  | 'loch_breaker'
  | 'drow_runes'
  | 'spire_flap';

export type SlotSymbol = 'tooth' | 'heart' | 'key' | 'skull' | 'eye' | 'crown';

export type SlotSpinTier =
  | 'jackpot'
  | 'feast_win'
  | 'eye_win'
  | 'teeth_win'
  | 'heart_win'
  | 'key_win'
  | 'pair'
  | 'skull_trap'
  | 'miss';

export interface PendingSlotSpin {
  reels: [SlotSymbol, SlotSymbol, SlotSymbol];
  tier: SlotSpinTier;
  headline: string;
  color: string;
  /** Number of reels that have already played their lock-in clack (0..3) */
  locksPlayed: number;
}

export interface AltarMachine {
  id: number;
  kind:
    | 'reroll'
    | 'fusion'
    | 'blood_bowl'
    | 'slot_machine'
    | 'shell_game'
    | 'fortune_wheel'
    | 'arcade_cabinet'
    | 'prize_counter'
    | 'donation_coffer'
    | 'restock_lever'
    | 'psionic_shrine'
    | 'tidal_sluice';
  x: number;
  y: number;
  usesLeft: number;
  maxUses?: number;
  playsUsed?: number;
  cooldown: number;
  costTeeth?: number;
  /** Sunken Arcade cabinet game type */
  cabinetGame?: ArcadeGameId;
  /** Casino Ocular Slot Machine reels & visual spin animation */
  lastReels?: [SlotSymbol, SlotSymbol, SlotSymbol];
  spinTimer?: number;
  spinDuration?: number;
  pendingSlotSpin?: PendingSlotSpin | null;
  /** Donation Coffer Isaac-style per-floor jam state */
  jammed?: boolean;
  depositsThisFloor?: number;
  /** v6.1 Sunken Arcade Ticket Vendor remaining stock per prize ID for this Arcade visit */
  prizeStock?: Record<string, number>;
}

export interface ArenaChallengeState {
  active: boolean;
  completed: boolean;
  wave: number; // 0 = idle, 1..3 = waves
  maxWaves: number;
  waveDelayTimer: number;
}

export interface EquippedEye {
  id: EyeId;
  tier: 1 | 2 | 3;
  cooldown: number;
  maxCooldown: number;
  chargeTimer: number;
  recoil: number;
  graftFlash: number;
  autoTargetId: number | null;
}

export interface TentacleNode {
  x: number;
  y: number;
  px: number;
  py: number;
}

export interface TentacleRig {
  slotIndex: number;
  nodes: TentacleNode[];
  baseAngle: number;
  aimAngle: number;
  phase: number;
  recoilOffset: number;
  unfurlProgress: number; // 0..1
}

export interface ActiveSynergy {
  id: string;
  name: string;
  slotA: number;
  slotB: number;
  color: string;
  description: string;
}

export type DashStyle =
  | 'standard'
  | 'blaze_ram'
  | 'swarm_step'
  | 'refraction_slide'
  | 'blink'
  | 'chrono_snap'
  | 'vault_lunge'
  | 'spore_hop'
  | 'aperture_shift';

export interface DashAfterimage {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface PlayerStats {
  damageMult: number;
  fireRateMult: number;
  rangeMult: number;
  speed: number;
  projSpeedMult: number;
  knockbackMult: number;
  luck: number;
  splitShot: boolean;
  homing: boolean;
  extraBounces: number;
  trueLevitation: boolean;
  vampiricFangs: boolean;
  paranoidReflex: boolean;
  inkwellGland: boolean;
  cataractVeil: boolean;
  thirdEyeCrown: boolean;
  twinLinkedNerve: boolean;
  glassLens: boolean;
  bloodshotFury: boolean;
  cursedMonocle: boolean;
  polypStalk: boolean;
  // Phase 6 v2.0 Relics
  chromaticLens: boolean;
  opticCapacitor: boolean;
  cryingDucts: boolean;
  spectralCornea: boolean;
  adrenalineOptic: boolean;
  goldenToothCrown: boolean;
  skeletonKeyEye: boolean;
  blackPowderSac: boolean;
  scrollSatchel: boolean;
  abyssalMagnet: boolean;
  mirrorShardCloak: boolean;
  astralBattery: boolean;
  chitinCarapace: boolean;
  sanguineChalice: boolean;
  parasiticTwins: boolean;
  glassCannonPact: boolean;
  demonIrisPact: boolean;
  soulLedgerPact: boolean;
  crownOfXanathos: boolean;
  // v3.0 Dash Modifiers & Phase 3 Dash Relics
  bonusDashCharges: number;
  dashCooldownMult: number;
  dashFlatCooldownAdd: number;
  dashDistanceMult: number;
  chronosSpur: boolean;
  striderTendon: boolean;
  phantomMembrane: boolean;
  cinderThrusters: boolean;
  frostWake: boolean;
  staticCapacitor: boolean;
  afterimageLens: boolean;
  kineticIris: boolean;
  vanguardAegis: boolean;
  // v4.0 Phase 4 Arcade & Treasury Relics
  quarterCornea: boolean;
  highscoreMonocle: boolean;
  pinballIris: boolean;
  pixelAfterglow: boolean;
  vaultLordSignet: boolean;
  // v4.0 Phase 6 Secret Floor Boss Relics
  bountyHuntersMonocle: boolean;
  illithidCrown: boolean;
}

export interface PlayerState {
  variantId: BeholderVariantId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  aimAngle: number;
  aimX: number;
  aimY: number;
  bobPhase: number;
  jawOpen: number;
  invulnTimer: number;
  hitFlash: number;
  biteCooldown: number;
  frenzyTimer?: number;
  tetherSlowTimer?: number;
  warpCooldown?: number;
  // Variant innate mechanics
  explosionImmune: boolean;
  astralMantle: boolean;
  synergyMastery: boolean;
  blastSiphon: boolean;
  broodMastery: boolean;
  universalRicochet: boolean;
  clockworkOverclock: boolean;
  greedScale: boolean;
  fungalColony: boolean;
  revolvingAperture: boolean;
  crossWheelSynergies: boolean;
  overclockCounter: number;
  rootedTimer?: number;
  rootedStance?: boolean;
  rootedSporeCooldown?: number;
  ophanimSpinAngle?: number;
  ophanimSpinSpeed?: number;
  apertureFocusedSlot?: number | null;
  phaseHitIds: Set<number>;
  chronoEchoDamage: Map<number, number>;
  mantleLostInRoom: boolean;
  leechProgress: number; // 0..10 drained kills -> heals half blood heart!
  // Vitality (in half-hearts: 2 = 1 full heart)
  redHp: number;
  maxRedHp: number;
  astralHp: number;
  boneArmor: number;
  // Resources
  teeth: number;
  keys: number;
  bombs: number;
  /** v4.0 Sunken Arcade Tickets, Adventurers' Guild Bounty Seals & Rival Party History */
  arcadeTickets: number;
  guildSeals: number;
  runPartiesSlain?: number;
  lastSlainCompanyName?: string;
  visitedGuildhall?: boolean;
  visitedMindflayer?: boolean;
  visitedBlackLoch?: boolean;
  illithidShotCounter?: number;
  quarterFrenzyTimer?: number;
  highscoreStacks?: number;
  stickyTeethRooms?: number;
  heldScroll: ScrollId | null;
  // 8-slot Ocular Wheel
  slots: (EquippedEye | null)[];
  synergies: ActiveSynergy[];
  // Central Eye Active
  centralLens: CentralLensId;
  centralCharge: number; // pips
  centralMaxCharge: number;
  centralMotes: number; // boss-damage partial charge (0..100 -> +1 pip)
  centralActiveTimer: number;
  centralMaxActiveTimer: number;
  centralAimAngle: number;
  // Relics & stats
  relicIds: string[];
  stats: PlayerStats;
  // Track damage on current floor for Pact Shrine chance & per-room flawless boss tracking
  tookRedDamageOnFloor: boolean;
  tookDamageInRoom: boolean;
  runPactDeals: number;
  // Polyp 9th phantom eye for current room
  polypEyeId: EyeId | null;
  polypCooldown: number;
  // Phase 5 Central Eye Lenses & Consumable runtime states
  bloodEclipseBuffTimer?: number;
  bloodEclipseWaveTimer?: number;
  bloodEclipseWavesLeft?: number;
  bloodEclipseHitIds?: Set<number>;
  bloodEclipseHealed?: boolean;
  bloomKillProgress?: number;
  mirrorClone?: {
    x: number;
    y: number;
    aimAngle: number;
    fireTimer: number;
    life: number;
    maxLife: number;
    overcharged?: boolean;
  } | null;
  ophanimTurrets?: Array<{
    x: number;
    y: number;
    eyeId: EyeId;
    fireTimer: number;
    life: number;
    maxLife: number;
  }>;
  tectonicFissure?: {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    timer: number;
    maxTimer: number;
  } | null;
  chaosPhantomEyes?: Array<{
    eyeId: EyeId;
    cooldown: number;
    angleOffset: number;
  }>;
  centralOvercharge?: boolean;
  shadowVeilTimer?: number;
  shadowAmbushReady?: boolean;
  shadowAmbushWindow?: number;
  // Phase 6 Relic runtime trackers
  chromaticShotCounter?: number;
  chromaticElementIndex?: number;
  chromaticActiveBeamElem?: 'burn' | 'chill' | 'bleed' | 'hex' | null;
  capacitorIdleTimer?: number;
  capacitorCharged?: boolean;
  capacitorDischargeWindow?: number;
  adrenalineStacks?: number;
  sanguineKillCounter?: number;
  twinOrbiterCooldown?: number;
  // v3.0 Skill-Based Rechargeable Dash System
  dashStyle: DashStyle;
  dashBaseCharges: number;
  dashBaseCooldown: number;
  dashBaseDistance: number;
  dashCharges: number;
  dashRechargeProgress: number; // 0..effectiveCooldown while missing a charge
  dashTimer: number; // active physical burst duration remaining
  dashMaxTimer: number;
  dashDirX: number;
  dashDirY: number;
  dashSpeed: number;
  dashGraceTimer: number; // anti-double-tap buffer between dashes
  dashInvulnTimer: number; // ONLY populated by invulnerable Blink/Phase dashes (never standard dash!)
  dashTrailTick: number;
  dashGazerCooldown: number;
  dashAfterimages: DashAfterimage[];
  // v3.0 Phase 3 Dash Relic & Scroll runtime buffers
  dashStartX: number;
  dashStartY: number;
  dashEndTrigger: boolean;
  dashHasteBuffTimer: number;
  kineticReloadWindow: number;
  quicksilverTimer: number;
  // v6.0 Phase 3 Weird Eye runtime states
  mirrorTurrets?: Array<{
    x: number;
    y: number;
    life: number;
    maxLife: number;
    fireTimer: number;
    tier: 1 | 2 | 3;
    stasisTimer: number;
  }>;
  flawlessRoomStreak?: number;
}

export interface Projectile {
  id: number;
  fromPlayer: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  color: string;
  coreColor: string;
  life: number;
  maxLife: number;
  eyeId?: EyeId;
  tier?: number;
  bouncesLeft: number;
  piercing: boolean;
  homing: boolean;
  lobArc?: {
    startX: number;
    startY: number;
    targetX: number;
    targetY: number;
    elapsed: number;
    duration: number;
    peakHeight: number;
    poolKind?: 'slime' | 'napalm' | 'spore' | 'ink';
  };
  splinterOnHit?: boolean;
  bounceDmgScale?: number;
  isGazerSummon?: boolean;
  knockback: number;
  hitEnemyIds: Set<number>;
  magicBullet?: boolean;
  ignoreTile?: { col: number; row: number };
  ignoreObstacles?: boolean;
  ignoreShield?: boolean;
  prismBounces?: number;
  warpedOnce?: boolean;
  vampiricOwnerId?: number;
  timeFreeze?: {
    phase: 'out' | 'paused' | 'snap';
    timer: number;
    speed: number;
  };
  dropsStasis?: boolean;
  boomerang?: {
    returning: boolean;
    stallTimer: number;
    outDist: number;
    maxDist: number;
    speed: number;
    spinAngle: number;
    apexBurstDone?: boolean;
  };
  gravityWell?: {
    pullRadius: number;
    pulseTimer: number;
    supercharged?: boolean;
    sourceSlotIdx?: number;
  };
  explosive?: {
    blastRadius: number;
    breaksRocks: boolean;
    clusters?: number;
  };
  orbital?: {
    angle: number;
    radius: number;
    angularSpeed: number;
    blocksLeft: number;
    zapTimer: number;
    hitResetTimer: number;
  };
  sporeMine?: {
    armed: boolean;
    armTimer: number;
    blastRadius: number;
    tier: number;
  };
  pyreMine?: {
    armed: boolean;
    armTimer: number;
    blastRadius: number;
    shrapnelCount: number;
    tier: number;
  };
  echoGhost?: {
    waitTimer: number;
    launchVx: number;
    launchVy: number;
    dropStasis?: boolean;
  };
  isParasiteLarva?: boolean;
  isMidasCoin?: boolean;
  isQuasarWave?: boolean;
  isTetherHook?: boolean;
  isAbyssFang?: boolean;
  // v6.0 Phase 3 Weird Eye projectile traits
  isBlinkTear?: boolean;
  diceRoll?: 1 | 2 | 3 | 4 | 5 | 6;
  isSymbioteLash?: boolean;
  isBloodRing?: boolean;
  fractalDepth?: number;
  isPsionicBaffle?: boolean;
  pendulum?: {
    originAngle: number;
    phase: number;
    swingSpeed: number;
    radius: number;
    arcSpan: number;
    lastSign: number;
    hitResetTimer: number;
  };
  isInkLob?: boolean;
  starMine?: boolean; // Depth VII Starlight Moth delayed 4-way star-dust mine
  chromaticEffect?: 'burn' | 'chill' | 'bleed' | 'hex';
  hitBombIds?: Set<number>; // Prevents a single piercing bolt from nudging the same live bomb every frame
  /** v6.1 Multi-hit / splinter / rapid-beam status proc coefficient (default 1.0) */
  procCoeff?: number;
}

export interface BeamEffect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  coreColor: string;
  width: number;
  life: number;
  maxLife: number;
  jagged?: boolean;
  hostile?: boolean;
}

export interface GroundPool {
  x: number;
  y: number;
  radius: number;
  kind: 'acid' | 'napalm' | 'ink' | 'slime' | 'stasis' | 'spore' | 'mycelium_bloom' | 'caltrop';
  life: number;
  maxLife: number;
  damagePerSec: number;
  fromPlayer: boolean;
  /** When true, pool hazards BOTH grounded enemies and the player (e.g., volatile alchemy flasks & lava vents) */
  neutral?: boolean;
  tickTimer: number;
  tier?: number;
}

export interface LiveBomb {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  fuse: number;
  maxFuse: number;
  radius: number;
  fromPlayer: boolean;
  /** Brief grace right after planting so standing still doesn't immediately shove the bomb away */
  pushGrace?: number;
  /** True while the player is still overlapping a freshly planted bomb — must step clear before running into it to push */
  awaitingOwnerExit?: boolean;
  /** Cooldown for scuff dust bursts while continuously nudging a bomb */
  pushVfxCd?: number;
}

export interface BarrelEntity {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  pushSoundCd?: number;
}

export type BossActionKind =
  | 'idle'
  | 'dash_telegraph'
  | 'dashing'
  | 'crypt_slam'
  | 'jump_rise'
  | 'jump_fall'
  | 'cistern_surge'
  | 'conduit_telegraph'
  | 'conduit_surge'
  | 'anvil_leap_rise'
  | 'anvil_leap_fall'
  | 'censer_orbit'
  | 'forge_breath'
  | 'mirror_beam_telegraph'
  | 'mirror_beam_fire'
  | 'blizzard_spiral'
  | 'burrow_dive'
  | 'burrow_emerge'
  | 'mycelial_wave'
  | 'biolum_barrage'
  | 'astral_ring_telegraph'
  | 'astral_ring_fire'
  | 'constellation_telegraph'
  | 'constellation_fire'
  | 'gravity_pulse'
  | 'eye_curtain'
  | 'laser_telegraph'
  | 'laser_sweep'
  | 'blink_charge'
  | 'phase_transform'
  | 'mimic_cast'
  | 'aldric_volley'
  | 'aldric_lance_windup'
  | 'aldric_lance_charge'
  | 'aldric_shield_bash'
  | 'xyrath_spiral'
  | 'xyrath_shockwave'
  | 'xyrath_psi_sweep'
  | 'aboleth_gaze_telegraph'
  | 'aboleth_gaze_fire'
  | 'aboleth_submerge'
  | 'aboleth_maelstrom'
  | 'aboleth_whip_slam';

export interface BossState {
  action: BossActionKind;
  actionTimer: number;
  maxActionTimer: number;
  targetX: number;
  targetY: number;
  jumpHeight: number;
  laserAngle: number;
  laserSweepDir: number;
  laserArms: number;
  prevPhase: number;
  mimicEyeId?: EyeId;
  subTick: number;
  patternIndex: number;
  shieldTimer?: number;
  // v4.0 Phase 2 Tactical Boss Stances & Vulnerability Windows
  guardKind?: 'none' | 'all' | 'frontal';
  guardMitigation?: number;
  guardAngle?: number;
  guardHalfAngle?: number;
  guardLabel?: string;
  guardColor?: string;
  flankBonusMult?: number;
  vulnerableTimer?: number;
  maxVulnerableTimer?: number;
  vulnerableMult?: number;
  vulnerableLabel?: string;
  staggered?: boolean;
  guardCooldown?: number;
  activeStarNodeId?: number;
  starCycleTimer?: number;
  oozelingPopped?: number;
  oozelingMerged?: number;
  barkScorchAccum?: number;
  thermalShockUsed?: boolean;
  // v4.0 Phase 6 Secret Boss trackers
  volleyZones?: Array<{ x: number; y: number; timer: number; maxTimer: number; radius: number }>;
  flankCritsTaken?: number;
  // v5.0 Phase 2 Universal Phase-Gate Invulnerability & Punish Window Cap
  phaseShiftTimer?: number;
  phaseGatesTriggered?: number;
  /** v6.1 Separate phase-transition counter for S'gothra so universal phase-gates never swallow Mirage/Maelstrom phases */
  abolethPhaseTriggered?: number;
  invulnTimer?: number;
  vulnDamageTaken?: number;
}

export type HeroActionKind =
  | 'idle'
  | 'charge_windup'
  | 'charge'
  | 'meteor_cast'
  | 'heal_channel'
  | 'smoke_vanish'
  | 'snipe_aim'
  | 'rage_leap'
  | 'bulwark_taunt'
  | 'haste_tether'
  | 'revive_channel';

export interface HeroState {
  role: 'frontline' | 'backline';
  shortTag: string;
  accentColor: string;
  action: HeroActionKind;
  actionTimer: number;
  maxActionTimer: number;
  targetX: number;
  targetY: number;
  targetX2?: number;
  targetY2?: number;
  healTargetId?: number;
  reviveTargetId?: number;
  hasteTargetId?: number;
  bulwarkTimer?: number;
  bulwarkAngle?: number;
  revivedOnce?: boolean;
  oathBuffActive?: boolean;
  aimAngle: number;
  enraged: boolean;
  vanishTimer: number;
  radiantShieldTimer: number;
  subTick: number;
}

export type HeroEnemyKind =
  | 'hero_fighter'
  | 'hero_barbarian'
  | 'hero_wizard'
  | 'hero_cleric'
  | 'hero_rogue'
  | 'hero_ranger';

export type EnemyRole = 'swarm' | 'skirmisher' | 'ranged' | 'heavy' | 'weird';

export type EnemyKind =
  | 'crawler'
  | 'cultist'
  | 'slime'
  | 'bat'
  | 'bone_archer'
  | 'grave_wisp'
  | 'crypt_scarab'
  | 'ossuary_hulk'
  | 'mire_lurker'
  | 'shellback'
  | 'leech_tadpole'
  | 'bloated_toad'
  | 'alchemist'
  | 'automaton'
  | 'homunculus'
  | 'tesla_coil_golem'
  | 'oculus_drone'
  | 'cinder_gargoyle'
  | 'slag_juggernaut'
  | 'censer_priest'
  | 'ember_imp'
  | 'forge_behemoth'
  | 'rime_specter'
  | 'glacier_sentinel'
  | 'frost_weaver'
  | 'frost_mote'
  | 'glacier_mammoth'
  | 'ice_mirror'
  | 'spore_husk'
  | 'mind_leech'
  | 'fungal_shaman'
  | 'spore_mite'
  | 'mycelial_behemoth'
  | 'spore_stalk'
  | 'chronomancer'
  | 'prismatic_phantom'
  | 'elder_gazer'
  | 'void_moth'
  | 'gravity_monolith'
  | 'star_node'
  | 'tyrant_knight'
  | 'death_kiss'
  | 'void_herald'
  | 'blood_cherub'
  | 'abyssal_beholder_hulk'
  | 'imperial_node'
  | 'guild_banner'
  | 'intellect_devourer'
  | 'mind_thrall'
  | 'illithid_arcanist'
  | 'synapse_node'
  | 'kuo_toa_whip'
  | 'chuul_stalker'
  | 'skum_servitor'
  | 'abyssal_jelly'
  | 'sunken_angler'
  | 'loch_sluice_pylon'
  | 'aboleth_spire'
  | 'aboleth_mirage'
  | 'chest_mimic'
  | 'myconid'
  | 'knight'
  | 'gazer'
  | 'warlock'
  | 'boss_ossuary'
  | 'boss_matriarch'
  | 'boss_malakor'
  | 'boss_ignis'
  | 'boss_velora'
  | 'boss_xylos'
  | 'boss_astraeos'
  | 'boss_xanathos'
  | 'boss_aldric'
  | 'boss_xyrath'
  | 'boss_aboleth'
  | HeroEnemyKind;

export interface Enemy {
  id: number;
  kind: EnemyKind;
  name: string;
  isBoss: boolean;
  isHero?: boolean;
  floorLevel: number;
  champion: ChampionKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  flying: boolean;
  armored: boolean;
  shieldActive: boolean;
  stateTimer: number;
  attackCooldown: number;
  telegraphTimer: number;
  telegraphAngle: number;
  phase: number;
  animTimer: number;
  hitFlash: number;
  /** Horizontal sprite facing direction (-1 = facing left, 1 = facing right) */
  facing?: -1 | 1;
  spawnTimer: number; // Tactical materialization grace on room entry (cannot move/shoot/take damage)
  spawnMaxTimer?: number; // Initial duration of spawnTimer for accurate summoning-circle progress
  // Status effects
  chillTimer: number;
  igniteTimer: number;
  igniteDps: number;
  calcify: number; // 0..100
  petrifiedTimer: number;
  brittleTimer?: number; // Boss/Hero Brittle Stone state (-30% move speed, +25% dmg taken, never locks AI!)
  ccImmunityTimer?: number; // Post-Petrify / Post-Brittle immunity window (prevents infinite CC lock!)
  petrifyStacks?: number; // Diminishing returns counter for repeated Calcification
  charmedTimer: number;
  charmImmunityTimer?: number; // Post-Charm immunity window
  blinkIcd?: number; // v6.1 Per-target Blinkfold Iris forced-teleport ICD
  bossChillIcd?: number; // v6.1 Brief boss chill refresh ICD
  nullifiedTimer: number;
  blindTimer: number;
  armorMeltTimer: number;
  wallSlamTimer: number;
  wallSlamTier: number;
  bleedTimer: number;
  bleedDps: number;
  hexTimer: number;
  hexTier: number;
  stasisTimer: number;
  stasisAmp: boolean;
  stasisTier?: number; // v6.1 Scales Stasis Field slow strength by Tier I/II/III
  hasteTimer: number;
  // v2.0 Eye Status Effects (Gilded, Brood Parasite, Soul Tether)
  gildedTimer?: number;
  parasiteTimer?: number;
  parasiteStacks?: number;
  parasiteDps?: number;
  parasiteTier?: number;
  soulTetherId?: number | null;
  soulTetherTimer?: number;
  soulTetherShare?: number;
  // Depth II specialist states (Mire Lurker dive, Shellback spiked-shell spin, Matriarch Oozeling merge)
  submergeTimer: number;
  shellTimer: number;
  shellHits: number;
  isOozeling?: boolean;
  // Depth V Frost Weaver floor snowflake rune telegraph
  runeTimer?: number;
  runeX?: number;
  runeY?: number;
  // Depth VI Mind-Leech elastic psychic tether & Fungal Shaman healing wave
  tetherActive?: boolean;
  healPulseTimer?: number;
  // Depth VII Prismatic Phantom burst-damage blink tracker
  blinkDamageAccum?: number;
  // v3.0 Wave 1 & Wave 2 Anchor / Specialist states
  coolingTimer?: number; // Forge Behemoth exposed glowing weak-spot vent (+55% dmg!)
  inhaleTimer?: number; // Bloated Toad active suction wind pull
  coilTargetId?: number | null; // Tesla Coil Golem linked ally id for crackling electric tether
  coilChargeTimer?: number; // Tesla Coil Golem tether charge/active countdown
  actionPhase?: number; // Multi-phase cycle counter for Heavy / Weird anchors
  wardTimer?: number; // Dread Eye-Colossus brief Antimagic Ward (-55% dmg!)
  repelPulseTimer?: number; // Singularity Obelisk expanding Golden Repulsion Ring visual
  // Gilded Mimic boosted spoils flag
  isGildedMimic?: boolean;
  // v4.1 Phase 3 Hidden Combat Den Apex Miniboss / Bounty Champion flag (scale, crown aura & miniboss HP bar)
  isApexMiniboss?: boolean;
  // v4.0 Phase 6 Synapse Node orbit angle around Xyrath
  orbitAngle?: number;
  // Boss & Hero Party extras
  beamAngle: number;
  beamActiveTimer: number;
  recentDamageTaken: number; // Smooths extreme burst DPS on bosses without capping fun
  bossState?: BossState;
  heroState?: HeroState;
  mimicEye?: EyeId;
}

export type PickupKind =
  | 'red_heart'
  | 'half_heart'
  | 'astral_heart'
  | 'bone_armor'
  | 'tooth'
  | 'tooth_pile'
  | 'key'
  | 'bomb'
  | 'charge_mote'
  | 'scroll';

export interface Pickup {
  id: number;
  kind: PickupKind;
  scrollId?: ScrollId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  bobPhase: number;
  price?: number; // If inside shop
  despawnTimer?: number; // Flashing scattered coins (Mimic-Maw spill)
  pickupDelay?: number; // Brief scatter grace before magnetic recovery
  /** v6.1 Tagged true on items created by Rune of Duplication so loot can never be chain-cloned */
  alreadyCloned?: boolean;
}

export interface Pedestal {
  id: number;
  x: number;
  y: number;
  itemType: 'eye' | 'relic' | 'lens';
  itemId: string;
  priceTeeth?: number;
  priceHearts?: number; // Pact Shrine blood cost in half-hearts (e.g. 2 = 1 heart container)
  /** Preserves charge pips when swapping Central Eye lenses onto/off a pedestal */
  storedCharge?: number;
  /** Preserves Eye tier (T2/T3) when a player swaps an upgraded Eye back onto a pedestal */
  storedTier?: 1 | 2 | 3;
  taken: boolean;
  bobPhase: number;
}

export interface DoorState {
  dir: Direction;
  targetGx: number;
  targetGy: number;
  targetType: RoomType;
  locked: boolean;
  secretHidden: boolean;
  open: boolean;
}

export interface FloorDecal {
  x: number;
  y: number;
  kind: 'ink' | 'scorch' | 'crater' | 'bone' | 'acid_stain';
  color: string;
  radius: number;
  seed: number;
}

export type NpcId = 'morgath' | 'vaelora' | 'tink' | 'grisk' | 'barnaby';

export interface RoomNpc {
  id: NpcId;
  x: number;
  y: number;
  spokeCount: number;
}

export interface RoomChest {
  id: number;
  x: number;
  y: number;
  locked: boolean;
  opened: boolean;
  isMimic: boolean;
  tier: 'iron' | 'gilded';
  tellPhase: number;
  /** v6.1 Tagged true on chests created by Rune of Duplication so chests can never be chain-cloned */
  alreadyCloned?: boolean;
}

export interface RoomData {
  gx: number;
  gy: number;
  type: RoomType;
  visited: boolean;
  cleared: boolean;
  clearRewardGiven?: boolean;
  tiles: TileKind[][]; // [row][col], 7 x 13
  doors: Partial<Record<Direction, DoorState>>;
  enemies: Enemy[];
  pickups: Pickup[];
  pedestals: Pedestal[];
  machines: AltarMachine[];
  chests: RoomChest[];
  barrels?: BarrelEntity[];
  npc?: RoomNpc;
  extraNpcs?: RoomNpc[];
  arena?: ArenaChallengeState;
  hazardClock: number;
  turretTimer: number;
  sarcophagusTimer: number;
  slimeVentTimer: number;
  lavaVentTimer: number;
  bubbleVentTimer?: number;
  vigilanceCooldown?: number;
  decals: FloorDecal[];
  trapdoorOpen: boolean;
  pactPortalOpen: boolean;
  secretPortal?: SecretFloorId | null;
  secretVaultVariant?: SecretVaultVariant;
  secretCombatVariant?: SecretCombatVariant;
  isBannerRoom?: boolean;
  isSluiceRoom?: boolean;
  bossName?: string;
  bossSubtitle?: string;
  bossIntroShown?: boolean;
  heroPartyName?: string;
  heroPartyLevel?: number;
  heroPartyRankTitle?: string;
  heroPartyRankColor?: string;
  heroPartyQuip?: string;
  heroPartyRoster?: { id: number; kind: HeroEnemyKind; shortTag: string; accentColor: string; maxHp: number }[];
  roomSeed: number;
}

export interface FloorData {
  level: number; // 1..8
  biomeName: string;
  curse: FloorCurse;
  hardMode?: boolean;
  mapRevealed: boolean;
  rooms: Map<string, RoomData>;
  currentGx: number;
  currentGy: number;
  bossGx: number;
  bossGy: number;
  /** v4.0 Phase 6 Secret Branch Floor metadata */
  secretFloorId?: SecretFloorId;
  returnToTier?: number;
  guildBannersRemaining?: number;
  lochSluicesRemaining?: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  gravity: number;
  glow: boolean;
}

export interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export type GameScreen = 'title' | 'intro' | 'ending' | 'playing' | 'gameover' | 'victory' | 'music_studio';
