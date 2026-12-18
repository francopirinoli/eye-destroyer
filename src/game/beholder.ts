import { CENTRAL_LENSES, EYE_DEFINITIONS, evaluateSynergies } from '../content/eyes';
import { RELIC_BY_ID } from '../content/relics';
import { ALL_SCROLL_IDS } from '../content/scrolls';
import { VARIANT_BY_ID } from '../content/variants';
import { InputState } from '../engine/input';
import { clamp, resolveCircleRect } from '../engine/math';
import { getWaterCurrentVector } from './combat/pathfinding';
import { progression } from './progression';
import {
  ActiveSynergy,
  BeholderVariantId,
  CentralLensId,
  EquippedEye,
  EyeId,
  PlayerState,
  PlayerStats,
  ROOM_COLS,
  ROOM_INNER_H,
  ROOM_INNER_W,
  ROOM_OFFSET_X,
  ROOM_OFFSET_Y,
  ROOM_ROWS,
  RoomData,
  TILE_SIZE,
} from './types';

export function createBaseStats(): PlayerStats {
  return {
    damageMult: 1,
    fireRateMult: 1,
    rangeMult: 1,
    speed: 112,
    projSpeedMult: 1,
    knockbackMult: 1,
    luck: 0,
    splitShot: false,
    homing: false,
    extraBounces: 0,
    trueLevitation: false,
    vampiricFangs: false,
    paranoidReflex: false,
    inkwellGland: false,
    cataractVeil: false,
    thirdEyeCrown: false,
    twinLinkedNerve: false,
    glassLens: false,
    bloodshotFury: false,
    cursedMonocle: false,
    polypStalk: false,
    chromaticLens: false,
    opticCapacitor: false,
    cryingDucts: false,
    spectralCornea: false,
    adrenalineOptic: false,
    goldenToothCrown: false,
    skeletonKeyEye: false,
    blackPowderSac: false,
    scrollSatchel: false,
    abyssalMagnet: false,
    mirrorShardCloak: false,
    astralBattery: false,
    chitinCarapace: false,
    sanguineChalice: false,
    parasiticTwins: false,
    glassCannonPact: false,
    demonIrisPact: false,
    soulLedgerPact: false,
    crownOfXanathos: false,
    bonusDashCharges: 0,
    dashCooldownMult: 1,
    dashFlatCooldownAdd: 0,
    dashDistanceMult: 1,
    chronosSpur: false,
    striderTendon: false,
    phantomMembrane: false,
    cinderThrusters: false,
    frostWake: false,
    staticCapacitor: false,
    afterimageLens: false,
    kineticIris: false,
    vanguardAegis: false,
    quarterCornea: false,
    highscoreMonocle: false,
    pinballIris: false,
    pixelAfterglow: false,
    vaultLordSignet: false,
    bountyHuntersMonocle: false,
    illithidCrown: false,
  };
}

export function createEquippedEye(id: EyeId, tier: 1 | 2 | 3 = 1): EquippedEye {
  const def = EYE_DEFINITIONS[id];
  return {
    id,
    tier,
    cooldown: 0.15,
    maxCooldown: def.baseCooldown,
    chargeTimer: 0,
    recoil: 0,
    graftFlash: 1,
    autoTargetId: null,
  };
}

export function createInitialPlayer(variantId: BeholderVariantId = 'oculus'): PlayerState {
  const variant = VARIANT_BY_ID[variantId] ?? VARIANT_BY_ID.oculus;
  const slots: (EquippedEye | null)[] = Array(8).fill(null);
  for (const starter of variant.startingEyes) {
    const eq = createEquippedEye(starter.id, 1);
    eq.graftFlash = 0;
    slots[starter.slot] = eq;
  }

  const lens = CENTRAL_LENSES[variant.startingLens];
  const stats = createBaseStats();
  stats.damageMult = variant.damageMult;
  stats.fireRateMult = variant.fireRateMult;
  stats.rangeMult = variant.rangeMult;
  stats.speed = variant.speed;

  const player: PlayerState = {
    variantId: variant.id,
    x: ROOM_OFFSET_X + ROOM_INNER_W / 2,
    y: ROOM_OFFSET_Y + ROOM_INNER_H / 2,
    vx: 0,
    vy: 0,
    radius: 7.5,
    aimAngle: 0,
    aimX: ROOM_OFFSET_X + ROOM_INNER_W / 2 + 100,
    aimY: ROOM_OFFSET_Y + ROOM_INNER_H / 2,
    bobPhase: 0,
    jawOpen: 0,
    invulnTimer: 0,
    hitFlash: 0,
    biteCooldown: 0,
    explosionImmune: variant.explosionImmune,
    astralMantle: variant.astralMantle,
    synergyMastery: variant.synergyMastery,
    blastSiphon: variant.blastSiphon,
    broodMastery: variant.broodMastery,
    universalRicochet: variant.universalRicochet,
    clockworkOverclock: variant.clockworkOverclock,
    greedScale: variant.greedScale,
    fungalColony: variant.fungalColony,
    revolvingAperture: variant.revolvingAperture,
    crossWheelSynergies: variant.crossWheelSynergies,
    overclockCounter: 0,
    rootedTimer: 0,
    rootedStance: false,
    rootedSporeCooldown: 1.0,
    ophanimSpinAngle: 0,
    ophanimSpinSpeed: 0,
    apertureFocusedSlot: null,
    phaseHitIds: new Set<number>(),
    chronoEchoDamage: new Map<number, number>(),
    mantleLostInRoom: false,
    leechProgress: 0,
    redHp: variant.redHp,
    maxRedHp: variant.redHp,
    astralHp: variant.astralHp,
    boneArmor: variant.boneArmor,
    teeth: variant.teeth + (progression.hasTreasuryMilestone(750) ? 5 : 0),
    keys: variant.keys + (progression.hasTreasuryMilestone(750) ? 1 : 0),
    bombs: variant.bombs + (progression.hasTreasuryMilestone(750) ? 1 : 0),
    arcadeTickets: 0,
    guildSeals: 0,
    runPartiesSlain: 0,
    visitedGuildhall: false,
    visitedMindflayer: false,
    visitedBlackLoch: false,
    illithidShotCounter: 0,
    quarterFrenzyTimer: 0,
    highscoreStacks: 0,
    stickyTeethRooms: 0,
    heldScroll: null,
    slots,
    synergies: [],
    centralLens: variant.startingLens,
    centralCharge: lens.maxCharge,
    centralMaxCharge: lens.maxCharge,
    centralMotes: 0,
    centralActiveTimer: 0,
    centralMaxActiveTimer: lens.duration,
    centralAimAngle: 0,
    relicIds: [],
    stats,
    tookRedDamageOnFloor: false,
    tookDamageInRoom: false,
    runPactDeals: 0,
    polypEyeId: null,
    polypCooldown: 0.5,
    bloodEclipseBuffTimer: 0,
    bloodEclipseWaveTimer: 0,
    bloodEclipseWavesLeft: 0,
    bloodEclipseHitIds: new Set<number>(),
    bloodEclipseHealed: false,
    bloomKillProgress: 0,
    mirrorClone: null,
    ophanimTurrets: [],
    tectonicFissure: null,
    chaosPhantomEyes: [],
    centralOvercharge: false,
    shadowVeilTimer: 0,
    shadowAmbushReady: false,
    shadowAmbushWindow: 0,
    chromaticShotCounter: 0,
    chromaticElementIndex: 0,
    chromaticActiveBeamElem: null,
    capacitorIdleTimer: 0,
    capacitorCharged: false,
    capacitorDischargeWindow: 0,
    adrenalineStacks: 0,
    sanguineKillCounter: 0,
    twinOrbiterCooldown: 0.25,
    dashStyle: variant.dashStyle,
    dashBaseCharges: variant.dashCharges,
    dashBaseCooldown: variant.dashCooldown,
    dashBaseDistance: variant.dashDistance,
    dashCharges: variant.dashCharges,
    dashRechargeProgress: 0,
    dashTimer: 0,
    dashMaxTimer: 0.16,
    dashDirX: 1,
    dashDirY: 0,
    dashSpeed: 0,
    dashGraceTimer: 0,
    dashInvulnTimer: 0,
    dashTrailTick: 0,
    dashGazerCooldown: 0,
    dashAfterimages: [],
    dashStartX: ROOM_OFFSET_X + ROOM_INNER_W / 2,
    dashStartY: ROOM_OFFSET_Y + ROOM_INNER_H / 2,
    dashEndTrigger: false,
    dashHasteBuffTimer: 0,
    kineticReloadWindow: 0,
    quicksilverTimer: 0,
  };

  for (const relicId of variant.startingRelics) {
    acquireRelic(player, relicId);
  }
  // Spire Treasury 999T Prestige: Gilded Spire Crown permanent +2 Starting Luck!
  if (progression.hasTreasuryMilestone(999)) {
    player.stats.luck += 2;
  }
  // Ensure Third-Eye Crown / Lens max charge sync cleanly
  player.centralMaxCharge = player.stats.thirdEyeCrown ? Math.max(2, lens.maxCharge - 1) : lens.maxCharge;
  player.centralCharge = player.centralMaxCharge;
  player.synergies = evaluateSynergies(player.slots, player.crossWheelSynergies);
  return player;
}

/**
 * Natural "Ocular Bandwidth" cadence scaling:
 * 1-2 equipped eyes fire at 100% rate; each additional active stalk beyond 2 gently spaces fire cadence
 * so filling all 8 stalks feels hugely rewarding & synergistic without turning bosses into 1-second pinatas!
 */
export function getEffectiveFireRateMult(player: PlayerState): number {
  let mult = player.stats.fireRateMult;
  const activeCount = player.slots.filter(Boolean).length;
  if (activeCount > 2) {
    // v4.0 Ocular Bandwidth pacing: keeps 1-2 eyes snappy while preventing 6-8 eye builds from melting Tiers III-VIII in 1 second!
    // Oculus Crown of Eight suffers less cadence slowdown as all 8 eye-stalks fill.
    const perStalkPenalty = player.synergyMastery ? 0.11 : 0.15;
    mult /= 1 + (activeCount - 2) * perStalkPenalty;
  }
  if (player.stats.bloodshotFury) {
    const missingHearts = Math.max(0, (player.maxRedHp - player.redHp) / 2);
    mult *= 1 + missingHearts * 0.2;
  }
  if (player.centralActiveTimer > 0 && player.centralLens === 'chronostasis') {
    mult *= 1.45;
  }
  if ((player.frenzyTimer ?? 0) > 0) {
    mult *= 1.25;
  }
  if (player.stats.adrenalineOptic && (player.adrenalineStacks ?? 0) > 0) {
    mult *= 1 + Math.min(5, player.adrenalineStacks ?? 0) * 0.08;
  }
  if (player.fungalColony && player.rootedStance) {
    mult *= 1.35;
  }
  if ((player.dashHasteBuffTimer ?? 0) > 0) {
    mult *= 1.25;
  }
  if ((player.quarterFrenzyTimer ?? 0) > 0) {
    mult *= 1.22;
  }
  return mult;
}

export function getEffectiveDamageMult(player: PlayerState): number {
  let mult = player.stats.damageMult;
  if (player.greedScale && player.teeth > 0) {
    mult *= 1 + Math.min(30, player.teeth) * 0.02;
  }
  if (player.stats.bloodshotFury) {
    const missingHearts = Math.max(0, (player.maxRedHp - player.redHp) / 2);
    mult *= 1 + missingHearts * 0.14;
  }
  if ((player.bloodEclipseBuffTimer ?? 0) > 0) {
    mult *= 1.45;
  }
  if ((player.shadowAmbushWindow ?? 0) > 0) {
    mult *= 2.5;
  }
  if ((player.capacitorDischargeWindow ?? 0) > 0) {
    mult *= 1.85;
  }
  if (player.stats.soulLedgerPact && player.astralHp > 0) {
    mult *= 1.25;
  }
  if ((player.kineticReloadWindow ?? 0) > 0) {
    mult *= 1.35;
  }
  if (player.stats.highscoreMonocle && (player.highscoreStacks ?? 0) > 0) {
    mult *= 1 + Math.min(8, player.highscoreStacks ?? 0) * 0.04;
  }
  if (player.stats.vaultLordSignet && player.teeth > 0) {
    mult *= 1 + Math.min(0.36, Math.floor(player.teeth / 10) * 0.02);
  }
  // v6.1 Late-game multiplicative compression: 1:1 scaling up to 2.40x, smooth diminishing returns above 2.40x
  // so stacking 5-6 damage relics still feels rewarding without turning late-game bosses into 2-second pinatas.
  if (mult > 2.4) {
    mult = 2.4 + Math.pow(mult - 2.4, 0.78);
  }
  return mult;
}

export function getEffectiveShopPrice(player: PlayerState, basePrice: number): number {
  let mult = 1;
  if (player.stats.goldenToothCrown) mult *= 0.75;
  if (progression.hasTreasuryMilestone(300)) mult *= 0.85;
  return Math.max(1, Math.round(basePrice * mult));
}

export function getEffectiveDashMaxCharges(player: PlayerState): number {
  return Math.max(1, player.dashBaseCharges + (player.stats.bonusDashCharges ?? 0));
}

export function getEffectiveDashCooldown(player: PlayerState): number {
  return Math.max(
    0.85,
    (player.dashBaseCooldown + (player.stats.dashFlatCooldownAdd ?? 0)) * (player.stats.dashCooldownMult ?? 1),
  );
}

export function getEffectiveDashDistance(player: PlayerState): number {
  return Math.max(36, player.dashBaseDistance * (player.stats.dashDistanceMult ?? 1));
}

export function hasSynergy(player: PlayerState, synergyId: string): boolean {
  return player.synergies.some((s) => s.id === synergyId);
}

export function getSynergyPower(player: PlayerState): number {
  return (
    (player.stats.twinLinkedNerve ? 1.5 : 1.0) *
    (player.synergyMastery ? 1.3 : 1.0) *
    (player.stats.crownOfXanathos ? 1.35 : 1.0)
  );
}

export function reportWheelProgression(player: PlayerState): void {
  const equipped = player.slots.filter((s): s is EquippedEye => s !== null);
  progression.recordEvent({
    type: 'wheel_updated',
    equippedCount: equipped.length,
    synergyCount: player.synergies.length,
    hasTier3: equipped.some((s) => s.tier >= 3),
  });
}

/**
 * Grafts a discovered Eye onto the Beholder's 8-slot wheel.
 * If an empty slot exists and the eye is new -> sockets into next balanced slot.
 * If duplicate -> auto-fuses into higher Tier (up to Tier III) if possible, else sockets into spare slot.
 */
export function acquireEye(
  player: PlayerState,
  eyeId: EyeId,
  incomingTier: 1 | 2 | 3 = 1,
): { action: 'socketed' | 'fused' | 'replaced'; slotIndex: number; tier: number; title: string } {
  // Check if player already has this eye below Tier 3 -> Fuse for awesome upgrade!
  const existingIdx = player.slots.findIndex((s) => s !== null && s.id === eyeId && s.tier < 3);
  const emptyOrder = [0, 2, 6, 4, 1, 7, 3, 5]; // Balanced visually pleasing spread!
  const emptyIdx = emptyOrder.find((idx) => player.slots[idx] === null);

  if (existingIdx !== -1 && (emptyIdx === undefined || player.slots.filter(Boolean).length >= 3)) {
    const existing = player.slots[existingIdx]!;
    existing.tier = Math.min(3, Math.max(existing.tier + 1, incomingTier)) as 1 | 2 | 3;
    existing.graftFlash = 1.2;
    player.synergies = evaluateSynergies(player.slots, player.crossWheelSynergies);
    reportWheelProgression(player);
    return {
      action: 'fused',
      slotIndex: existingIdx,
      tier: existing.tier,
      title: `FUSED: ${EYE_DEFINITIONS[eyeId].tierNames[existing.tier - 1]} (T${existing.tier})`,
    };
  }

  if (emptyIdx !== undefined) {
    player.slots[emptyIdx] = createEquippedEye(eyeId, incomingTier);
    player.synergies = evaluateSynergies(player.slots, player.crossWheelSynergies);
    reportWheelProgression(player);
    return {
      action: 'socketed',
      slotIndex: emptyIdx,
      tier: incomingTier,
      title:
        incomingTier >= 2
          ? `GRAFTED: ${EYE_DEFINITIONS[eyeId].tierNames[incomingTier - 1]} (T${incomingTier})`
          : `GRAFTED: ${EYE_DEFINITIONS[eyeId].name}`,
    };
  }

  // All 8 slots full and no lower-tier duplicate -> replace lowest-tier slot (preferring slot 0 on ties)
  let replaceIdx = 0;
  for (let i = 0; i < 8; i++) {
    if ((player.slots[i]?.tier ?? 1) < (player.slots[replaceIdx]?.tier ?? 1)) {
      replaceIdx = i;
    }
  }
  player.slots[replaceIdx] = createEquippedEye(eyeId, incomingTier);
  player.synergies = evaluateSynergies(player.slots, player.crossWheelSynergies);
  reportWheelProgression(player);
  return {
    action: 'replaced',
    slotIndex: replaceIdx,
    tier: incomingTier,
    title: `GRAFTED: ${EYE_DEFINITIONS[eyeId].name}`,
  };
}

/**
 * Returns true when all 8 eye sockets are filled AND the incoming eye cannot auto-fuse
 * into an existing lower-tier duplicate (requiring the explicit [E] Socket Swap Selector!).
 */
export function needsEyeSocketSwap(player: PlayerState, eyeId: EyeId): boolean {
  const hasEmpty = player.slots.some((s) => s === null);
  if (hasEmpty) return false;
  const canAutoFuse = player.slots.some((s) => s !== null && s.id === eyeId && s.tier < 3);
  return !canAutoFuse;
}

/**
 * Replaces a specific socket (0..7) with the incoming Eye (preserving incomingTier if swapped from pedestal)
 * and returns the displaced EquippedEye so it can be placed back onto the pedestal!
 */
export function replaceEyeInSlot(
  player: PlayerState,
  slotIndex: number,
  eyeId: EyeId,
  incomingTier: 1 | 2 | 3 = 1,
): { replaced: EquippedEye | null; newEye: EquippedEye; title: string } {
  const idx = clamp(Math.floor(slotIndex), 0, 7);
  const replaced = player.slots[idx];
  const newEye = createEquippedEye(eyeId, incomingTier);
  player.slots[idx] = newEye;
  player.synergies = evaluateSynergies(player.slots, player.crossWheelSynergies);
  reportWheelProgression(player);
  const def = EYE_DEFINITIONS[eyeId];
  return {
    replaced,
    newEye,
    title:
      incomingTier >= 2
        ? `SWAPPED: ${def.tierNames[incomingTier - 1]} (T${incomingTier})`
        : `SWAPPED: ${def.name}`,
  };
}

/** Previews which synergies would be gained, lost, or kept if `incomingEyeId` were grafted into `slotIndex`. */
export function previewEyeSwapSynergies(
  player: PlayerState,
  slotIndex: number,
  incomingEyeId: EyeId,
): { gained: ActiveSynergy[]; lost: ActiveSynergy[]; kept: ActiveSynergy[] } {
  const before = evaluateSynergies(player.slots, player.crossWheelSynergies);
  const simSlots = player.slots.map((s, idx) =>
    idx === slotIndex ? createEquippedEye(incomingEyeId, 1) : s,
  );
  const after = evaluateSynergies(simSlots, player.crossWheelSynergies);
  const beforeIds = new Set(before.map((s) => s.id));
  const afterIds = new Set(after.map((s) => s.id));
  return {
    gained: after.filter((s) => !beforeIds.has(s.id)),
    lost: before.filter((s) => !afterIds.has(s.id)),
    kept: after.filter((s) => beforeIds.has(s.id)),
  };
}

export function swapSlots(player: PlayerState, slotA: number, slotB: number): void {
  if (slotA < 0 || slotA >= 8 || slotB < 0 || slotB >= 8 || slotA === slotB) return;
  const tmp = player.slots[slotA];
  player.slots[slotA] = player.slots[slotB];
  player.slots[slotB] = tmp;
  if (player.slots[slotA]) player.slots[slotA]!.graftFlash = 0.5;
  if (player.slots[slotB]) player.slots[slotB]!.graftFlash = 0.5;
  player.synergies = evaluateSynergies(player.slots, player.crossWheelSynergies);
  reportWheelProgression(player);
}

export interface FusableWheelPair {
  eyeId: EyeId;
  slotA: number;
  slotB: number;
  tierA: 1 | 2 | 3;
  tierB: 1 | 2 | 3;
  nextTier: 2 | 3;
}

/** Returns true when two distinct sockets on the wheel hold matching Eye Stalks that can fuse (max tier < 3). */
export function canFuseWheelSlots(player: PlayerState, slotA: number, slotB: number): boolean {
  if (slotA < 0 || slotA >= 8 || slotB < 0 || slotB >= 8 || slotA === slotB) return false;
  const a = player.slots[slotA];
  const b = player.slots[slotB];
  if (!a || !b || a.id !== b.id) return false;
  return Math.max(a.tier, b.tier) < 3;
}

/** Lists all fusable duplicate Eye Stalk pairs currently mounted on the 8-stalk wheel. */
export function findFusableWheelPairs(player: PlayerState): FusableWheelPair[] {
  const byEye = new Map<EyeId, Array<{ slot: number; tier: 1 | 2 | 3 }>>();
  for (let i = 0; i < 8; i++) {
    const s = player.slots[i];
    if (!s || s.tier >= 3) continue;
    const list = byEye.get(s.id) ?? [];
    list.push({ slot: i, tier: s.tier });
    byEye.set(s.id, list);
  }
  const pairs: FusableWheelPair[] = [];
  for (const [eyeId, list] of byEye.entries()) {
    if (list.length < 2) continue;
    // Prefer higher-tier socket first so fusing preserves the strongest socket slot
    list.sort((x, y) => y.tier - x.tier || x.slot - y.slot);
    for (let i = 0; i + 1 < list.length; i += 2) {
      const a = list[i];
      const b = list[i + 1];
      const nextTier = Math.min(3, Math.max(a.tier, b.tier) + 1) as 2 | 3;
      pairs.push({
        eyeId,
        slotA: a.slot,
        slotB: b.slot,
        tierA: a.tier,
        tierB: b.tier,
        nextTier,
      });
    }
  }
  return pairs;
}

/**
 * Fuses two matching duplicate Eye Stalks directly on the 8-stalk wheel:
 * promotes `keepSlot` by +1 Tier (up to Tier III), frees `consumeSlot`, and refreshes synergies & unlocks.
 */
export function fuseWheelSlots(
  player: PlayerState,
  keepSlot: number,
  consumeSlot: number,
): { ok: boolean; eyeId?: EyeId; newTier?: 2 | 3; title?: string } {
  if (!canFuseWheelSlots(player, keepSlot, consumeSlot)) return { ok: false };
  const keep = player.slots[keepSlot]!;
  const consume = player.slots[consumeSlot]!;
  const newTier = Math.min(3, Math.max(keep.tier, consume.tier) + 1) as 2 | 3;
  keep.tier = newTier;
  keep.graftFlash = 1.4;
  player.slots[consumeSlot] = null;
  player.synergies = evaluateSynergies(player.slots, player.crossWheelSynergies);
  reportWheelProgression(player);
  const def = EYE_DEFINITIONS[keep.id];
  return {
    ok: true,
    eyeId: keep.id,
    newTier,
    title: `FUSED: ${def.tierNames[newTier - 1]} (T${newTier})`,
  };
}

export function acquireRelic(player: PlayerState, relicId: string): string | null {
  const def = RELIC_BY_ID[relicId];
  if (!def) return null;
  player.relicIds.push(relicId);
  def.apply(player);
  // Enforce Shattered Prism (glass_cannon_pact) 2-heart red cap even if later relics grant Max Red HP!
  if (player.stats.glassCannonPact && player.maxRedHp > 4) {
    const excess = player.maxRedHp - 4;
    player.maxRedHp = 4;
    player.redHp = Math.min(player.redHp, player.maxRedHp);
    player.astralHp = Math.min(12, player.astralHp + excess);
  }
  // Archivist's Satchel grants +1 immediate Scroll if the slot is empty!
  if (relicId === 'scroll_satchel' && player.heldScroll === null) {
    const unlocked = ALL_SCROLL_IDS.filter((id) => progression.isScrollUnlocked(id));
    const pool = unlocked.length > 0 ? unlocked : ALL_SCROLL_IDS;
    player.heldScroll = pool[Math.floor(Math.random() * pool.length)];
  }
  // Immediately sync Third-Eye Crown charge cap reduction when acquired mid-run!
  if (player.stats.thirdEyeCrown) {
    const lens = CENTRAL_LENSES[player.centralLens];
    player.centralMaxCharge = Math.max(2, lens.maxCharge - 1);
    player.centralCharge = Math.min(player.centralMaxCharge, Math.max(player.centralCharge, player.centralMaxCharge));
  }
  // Immediately awaken Polyp Stalk phantom eye in the current room instead of waiting for room transition!
  if (player.stats.polypStalk && !player.polypEyeId) {
    const equipped = player.slots.filter((s): s is NonNullable<typeof s> => s !== null);
    player.polypEyeId = equipped.length > 0 ? equipped[0].id : 'amber';
  }
  return def.name;
}

export function equipCentralLens(
  player: PlayerState,
  lensId: CentralLensId,
  initialCharge?: number,
): { name: string; prevLensId: CentralLensId; prevCharge: number } {
  const prevLensId = player.centralLens;
  const prevCharge = player.centralCharge;
  const def = CENTRAL_LENSES[lensId];
  player.centralLens = lensId;
  player.centralMaxCharge = player.stats.thirdEyeCrown ? Math.max(2, def.maxCharge - 1) : def.maxCharge;
  player.centralCharge =
    initialCharge !== undefined ? clamp(initialCharge, 0, player.centralMaxCharge) : player.centralMaxCharge;
  player.centralActiveTimer = 0;
  player.centralMaxActiveTimer = def.duration;
  return { name: def.name, prevLensId, prevCharge };
}

export function grantCentralCharge(player: PlayerState, pips: number): void {
  const maxC = player.stats.thirdEyeCrown
    ? Math.max(2, CENTRAL_LENSES[player.centralLens].maxCharge - 1)
    : CENTRAL_LENSES[player.centralLens].maxCharge;
  player.centralMaxCharge = maxC;
  player.centralCharge = clamp(player.centralCharge + pips, 0, maxC);
}

export function addCentralMotes(player: PlayerState, amount: number): boolean {
  if (player.centralCharge >= player.centralMaxCharge) {
    player.centralMotes = 0;
    return false;
  }
  const mult = player.stats.thirdEyeCrown ? 1.5 : 1;
  player.centralMotes += amount * mult;
  if (player.centralMotes >= 100) {
    player.centralMotes -= 100;
    if (player.centralCharge < player.centralMaxCharge) {
      grantCentralCharge(player, 1);
      if (player.centralCharge >= player.centralMaxCharge) {
        player.centralMotes = 0;
      }
      return true;
    }
  }
  return false;
}

export function damagePlayer(player: PlayerState, halfHearts = 1): { tookDamage: boolean; brokeBone: boolean; died: boolean } {
  // Pale Specter Blink-Dash (dashInvulnTimer) & Scroll of the Veil grant phasing invulnerability!
  // Standard Dashes NEVER set dashInvulnTimer, preserving normal bullet-dodge hitbox skill!
  if ((player.shadowVeilTimer ?? 0) > 0 || (player.dashInvulnTimer ?? 0) > 0) {
    return { tookDamage: false, brokeBone: false, died: false };
  }
  if (player.invulnTimer > 0) return { tookDamage: false, brokeBone: false, died: false };

  player.invulnTimer = 1.05;
  player.hitFlash = 0.3;
  player.jawOpen = 1;

  // Bone Armor absorbs entire hit and shatters!
  if (player.boneArmor > 0) {
    player.boneArmor -= 1;
    return { tookDamage: true, brokeBone: true, died: false };
  }

  let dmg = halfHearts;
  if (player.astralHp > 0) {
    const absorbed = Math.min(player.astralHp, dmg);
    player.astralHp -= absorbed;
    dmg -= absorbed;
    if (player.astralMantle && absorbed > 0) {
      player.mantleLostInRoom = true;
    }
  }

  if (dmg > 0) {
    if (player.stats.cursedMonocle) dmg *= 2;
    player.redHp = Math.max(0, player.redHp - dmg);
    player.tookRedDamageOnFloor = true;
  }

  return {
    tookDamage: true,
    brokeBone: false,
    died: player.redHp <= 0 && player.astralHp <= 0,
  };
}

export function getToggleSpikePhase(hazardClock: number): 'recessed' | 'telegraph' | 'extended' {
  const cycle = ((hazardClock % 4.1) + 4.1) % 4.1;
  if (cycle < 2.1) return 'recessed';
  if (cycle < 2.55) return 'telegraph';
  return 'extended';
}

export function getConduitPhase(hazardClock: number): 'idle' | 'charging' | 'active' {
  const cycle = ((hazardClock % 3.2) + 3.2) % 3.2;
  if (cycle < 1.55) return 'idle';
  if (cycle < 2.25) return 'charging';
  return 'active';
}

/** Deterministically pairs Depth III `conduit_plate` tiles (horizontal pairs first, then vertical, then nearest). */
export function getConduitPairs(room: RoomData): Array<{ x1: number; y1: number; x2: number; y2: number }> {
  const plates: { c: number; r: number; used: boolean }[] = [];
  for (let r = 0; r < ROOM_ROWS; r++) {
    for (let c = 0; c < ROOM_COLS; c++) {
      if (room.tiles[r][c] === 'conduit_plate') {
        plates.push({ c, r, used: false });
      }
    }
  }
  const pairs: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
  const toWorld = (p: { c: number; r: number }) => ({
    x: ROOM_OFFSET_X + p.c * TILE_SIZE + TILE_SIZE / 2,
    y: ROOM_OFFSET_Y + p.r * TILE_SIZE + TILE_SIZE / 2,
  });

  // 1. Horizontal pairs sharing the same row
  for (let i = 0; i < plates.length; i++) {
    if (plates[i].used) continue;
    for (let j = i + 1; j < plates.length; j++) {
      if (plates[j].used || plates[j].r !== plates[i].r) continue;
      plates[i].used = true;
      plates[j].used = true;
      const a = toWorld(plates[i]);
      const b = toWorld(plates[j]);
      pairs.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y });
      break;
    }
  }

  // 2. Vertical pairs sharing the same column
  for (let i = 0; i < plates.length; i++) {
    if (plates[i].used) continue;
    for (let j = i + 1; j < plates.length; j++) {
      if (plates[j].used || plates[j].c !== plates[i].c) continue;
      plates[i].used = true;
      plates[j].used = true;
      const a = toWorld(plates[i]);
      const b = toWorld(plates[j]);
      pairs.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y });
      break;
    }
  }

  // 3. Fallback nearest-neighbor pairing for any diagonal plates
  for (let i = 0; i < plates.length; i++) {
    if (plates[i].used) continue;
    let bestJ = -1;
    let bestDist = Infinity;
    for (let j = i + 1; j < plates.length; j++) {
      if (plates[j].used) continue;
      const d = Math.hypot(plates[j].c - plates[i].c, plates[j].r - plates[i].r);
      if (d < bestDist) {
        bestDist = d;
        bestJ = j;
      }
    }
    if (bestJ !== -1) {
      plates[i].used = true;
      plates[bestJ].used = true;
      const a = toWorld(plates[i]);
      const b = toWorld(plates[bestJ]);
      pairs.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y });
    }
  }

  return pairs;
}

/** Deterministically pairs Depth VII `warp_sigil` tiles so Sigil A <-> Sigil B form crisp bidirectional portals! */
export function getWarpSigilPairs(
  room: RoomData,
): Array<{ colA: number; rowA: number; xA: number; yA: number; colB: number; rowB: number; xB: number; yB: number; pairIdx: number }> {
  const sigils: { c: number; r: number }[] = [];
  for (let r = 0; r < ROOM_ROWS; r++) {
    for (let c = 0; c < ROOM_COLS; c++) {
      if (room.tiles[r][c] === 'warp_sigil') {
        sigils.push({ c, r });
      }
    }
  }
  const pairs: Array<{
    colA: number;
    rowA: number;
    xA: number;
    yA: number;
    colB: number;
    rowB: number;
    xB: number;
    yB: number;
    pairIdx: number;
  }> = [];
  // Pair diagonally farthest sigils (top-left <-> bottom-right, top-right <-> bottom-left) for awesome cross-room teleports!
  const used = new Array<boolean>(sigils.length).fill(false);
  let pairIdx = 0;
  for (let i = 0; i < sigils.length; i++) {
    if (used[i]) continue;
    let bestJ = -1;
    let bestDist = -1;
    for (let j = i + 1; j < sigils.length; j++) {
      if (used[j]) continue;
      const d = Math.hypot(sigils[j].c - sigils[i].c, sigils[j].r - sigils[i].r);
      if (d > bestDist) {
        bestDist = d;
        bestJ = j;
      }
    }
    if (bestJ !== -1) {
      used[i] = true;
      used[bestJ] = true;
      const a = sigils[i];
      const b = sigils[bestJ];
      pairs.push({
        colA: a.c,
        rowA: a.r,
        xA: ROOM_OFFSET_X + a.c * TILE_SIZE + TILE_SIZE / 2,
        yA: ROOM_OFFSET_Y + a.r * TILE_SIZE + TILE_SIZE / 2,
        colB: b.c,
        rowB: b.r,
        xB: ROOM_OFFSET_X + b.c * TILE_SIZE + TILE_SIZE / 2,
        yB: ROOM_OFFSET_Y + b.r * TILE_SIZE + TILE_SIZE / 2,
        pairIdx: pairIdx++,
      });
    }
  }
  return pairs;
}

/** Depth VII Astral Relay Beacon cyclic expanding shock-ring phase (cycle = 3.8s). */
export function getAstralBeaconPulse(hazardClock: number): {
  phase: 'idle' | 'charging' | 'expanding';
  radius: number;
  progress: number;
} {
  const cycle = ((hazardClock % 3.8) + 3.8) % 3.8;
  if (cycle < 1.55) return { phase: 'idle', radius: 0, progress: 0 };
  if (cycle < 2.2) return { phase: 'charging', radius: 14, progress: (cycle - 1.55) / 0.65 };
  const prog = (cycle - 2.2) / 1.6;
  return { phase: 'expanding', radius: 14 + prog * 102, progress: prog };
}

/** Depth VIII Vigilance Obelisk deterministic crimson scanning sightline angle! */
export function getVigilanceSweepAngle(hazardClock: number, col: number, row: number): number {
  const dir = (col + row) % 2 === 0 ? 1 : -1;
  const seedPhase = col * 1.17 + row * 2.03;
  return seedPhase + hazardClock * 0.62 * dir;
}

export function updatePlayerMovement(
  player: PlayerState,
  input: InputState,
  room: RoomData,
  dt: number,
): { steppedSpikes: boolean; touchedBrazier: boolean } {
  player.bobPhase += dt * 4.2;
  player.invulnTimer = Math.max(0, player.invulnTimer - dt);
  player.hitFlash = Math.max(0, player.hitFlash - dt);
  player.biteCooldown = Math.max(0, player.biteCooldown - dt);
  player.frenzyTimer = Math.max(0, (player.frenzyTimer ?? 0) - dt);
  player.tetherSlowTimer = Math.max(0, (player.tetherSlowTimer ?? 0) - dt);
  player.warpCooldown = Math.max(0, (player.warpCooldown ?? 0) - dt);
  player.bloodEclipseBuffTimer = Math.max(0, (player.bloodEclipseBuffTimer ?? 0) - dt);
  player.shadowVeilTimer = Math.max(0, (player.shadowVeilTimer ?? 0) - dt);
  if (player.shadowVeilTimer <= 0) {
    player.shadowAmbushReady = false;
  }
  player.shadowAmbushWindow = Math.max(0, (player.shadowAmbushWindow ?? 0) - dt);
  player.capacitorDischargeWindow = Math.max(0, (player.capacitorDischargeWindow ?? 0) - dt);

  // Dash cooldown regeneration, anti-spam timers & afterimage fade
  player.dashGraceTimer = Math.max(0, (player.dashGraceTimer ?? 0) - dt);
  player.dashInvulnTimer = Math.max(0, (player.dashInvulnTimer ?? 0) - dt);
  player.dashGazerCooldown = Math.max(0, (player.dashGazerCooldown ?? 0) - dt);
  player.dashHasteBuffTimer = Math.max(0, (player.dashHasteBuffTimer ?? 0) - dt);
  player.kineticReloadWindow = Math.max(0, (player.kineticReloadWindow ?? 0) - dt);
  player.quicksilverTimer = Math.max(0, (player.quicksilverTimer ?? 0) - dt);
  if (player.dashAfterimages && player.dashAfterimages.length > 0) {
    for (let i = player.dashAfterimages.length - 1; i >= 0; i--) {
      player.dashAfterimages[i].life -= dt;
      if (player.dashAfterimages[i].life <= 0) {
        player.dashAfterimages.splice(i, 1);
      }
    }
  }
  const maxDashCharges = getEffectiveDashMaxCharges(player);
  const dashCooldown = getEffectiveDashCooldown(player);
  if (player.quicksilverTimer > 0) {
    player.dashCharges = maxDashCharges;
    player.dashRechargeProgress = 0;
  } else if (player.dashCharges < maxDashCharges) {
    player.dashRechargeProgress += dt;
    while (player.dashRechargeProgress >= dashCooldown && player.dashCharges < maxDashCharges) {
      player.dashRechargeProgress -= dashCooldown;
      player.dashCharges += 1;
    }
    if (player.dashCharges >= maxDashCharges) {
      player.dashRechargeProgress = 0;
    }
  } else {
    player.dashRechargeProgress = 0;
  }
  if (player.stats.opticCapacitor) {
    if (!input.firing) {
      player.capacitorIdleTimer = Math.min(1.5, (player.capacitorIdleTimer ?? 0) + dt);
      if (player.capacitorIdleTimer >= 1.2) {
        player.capacitorCharged = true;
      }
    } else {
      player.capacitorIdleTimer = 0;
    }
  }
  // Mycelia Rooted Stance: standing still 0.6s anchors glowing mycelium roots (+35% Fire Rate + spore puffs)!
  // Spore Hop primes rootedTimer at 0.30s so stopping after a hop halves the Rooted windup!
  if (player.fungalColony) {
    if (input.moveX === 0 && input.moveY === 0 && player.dashTimer <= 0) {
      player.rootedTimer = Math.min(1.0, (player.rootedTimer ?? 0) + dt);
      if (player.rootedTimer >= 0.6) {
        player.rootedStance = true;
      }
    } else {
      player.rootedTimer = player.dashStyle === 'spore_hop' && (player.dashTimer > 0 || player.dashGraceTimer > 0) ? 0.3 : 0;
      player.rootedStance = false;
    }
  }
  // The Unblinking Revolving Aperture: holding fire ramps Ophanim wheel spin; tapping/pausing locks onto your chosen eye!
  if (player.revolvingAperture) {
    if (input.firing) {
      player.ophanimSpinSpeed = Math.min(2.6, Math.max(0.55, (player.ophanimSpinSpeed ?? 0) + dt * 1.45));
    } else {
      player.ophanimSpinSpeed = Math.max(0, (player.ophanimSpinSpeed ?? 0) - dt * 6.5);
    }
    player.ophanimSpinAngle = ((player.ophanimSpinAngle ?? 0) + (player.ophanimSpinSpeed ?? 0) * dt) % (Math.PI * 2);
  }
  if (player.tectonicFissure) {
    player.tectonicFissure.timer = Math.max(0, player.tectonicFissure.timer - dt);
    if (player.tectonicFissure.timer <= 0) {
      player.tectonicFissure = null;
    }
  }
  player.aimAngle = input.aimAngle;
  player.aimX = input.aimX;
  player.aimY = input.aimY;

  if (player.centralActiveTimer > 0) {
    player.centralActiveTimer = Math.max(0, player.centralActiveTimer - dt);
    player.centralAimAngle = input.aimAngle;
    player.jawOpen = Math.max(player.jawOpen, 0.7);
  } else {
    const targetJaw = input.firing ? 0.55 : 0;
    player.jawOpen += (targetJaw - player.jawOpen) * Math.min(1, dt * 10);
  }

  // Smooth Low-Hover acceleration & silky drag (Glacial Ice reduces friction for smooth momentum gliding!)
  const tileCol = Math.floor((player.x - ROOM_OFFSET_X) / TILE_SIZE);
  const tileRow = Math.floor((player.y - ROOM_OFFSET_Y) / TILE_SIZE);
  const underTile =
    tileCol >= 0 && tileCol < ROOM_COLS && tileRow >= 0 && tileRow < ROOM_ROWS
      ? room.tiles[tileRow][tileCol]
      : 'floor';
  const onIce = underTile === 'ice_floor';
  const tetherMult = (player.tetherSlowTimer ?? 0) > 0 ? 0.68 : 1.0;
  const phaseWalk = (player.shadowVeilTimer ?? 0) > 0 || (player.dashInvulnTimer ?? 0) > 0;
  const chronoBoost = player.centralLens === 'chronostasis' && player.centralActiveTimer > 0;
  const lensSpeedMult = chronoBoost || (player.shadowVeilTimer ?? 0) > 0 ? 1.25 : 1.0;

  const adrenalineSpeedMult =
    player.stats.adrenalineOptic && (player.adrenalineStacks ?? 0) > 0
      ? 1 + Math.min(5, player.adrenalineStacks ?? 0) * 0.04
      : 1.0;
  const quicksilverSpeedMult = (player.quicksilverTimer ?? 0) > 0 ? 1.25 : 1.0;

  if (player.dashTimer > 0) {
    const prevDash = player.dashTimer;
    player.dashTimer = Math.max(0, player.dashTimer - dt);
    if (player.dashTimer <= 0) {
      player.dashEndTrigger = true;
    }
    const frac = player.dashMaxTimer > 0 ? prevDash / player.dashMaxTimer : 0;
    const ease = 0.55 + 0.45 * frac;
    player.vx = player.dashDirX * player.dashSpeed * ease;
    player.vy = player.dashDirY * player.dashSpeed * ease;

    // Emit crisp translucent afterimages along the glide path
    player.dashTrailTick -= dt;
    if (player.dashTrailTick <= 0) {
      player.dashTrailTick = 0.032;
      const vAccent = VARIANT_BY_ID[player.variantId]?.accentColor ?? '#ffe382';
      player.dashAfterimages.push({
        x: player.x,
        y: player.y,
        life: 0.22,
        maxLife: 0.22,
        color: vAccent,
      });
      if (player.dashAfterimages.length > 10) {
        player.dashAfterimages.shift();
      }
    }
  } else {
    const targetVx =
      input.moveX *
      player.stats.speed *
      (onIce ? 1.12 : 1.0) *
      tetherMult *
      lensSpeedMult *
      adrenalineSpeedMult *
      quicksilverSpeedMult;
    const targetVy =
      input.moveY *
      player.stats.speed *
      (onIce ? 1.12 : 1.0) *
      tetherMult *
      lensSpeedMult *
      adrenalineSpeedMult *
      quicksilverSpeedMult;
    const moving = input.moveX !== 0 || input.moveY !== 0;
    const accel = onIce
      ? player.stats.trueLevitation
        ? moving
          ? 6.2
          : 3.4
        : moving
          ? 3.0
          : 1.35
      : moving
        ? 15
        : 10.5;
    player.vx += (targetVx - player.vx) * Math.min(1, dt * accel);
    player.vy += (targetVy - player.vy) * Math.min(1, dt * accel);

    // Depth II Flooded Current Channels: gentle directional drift for Low-Hover Beholders
    // (True Levitation glides cleanly above currents!)
    if (!player.stats.trueLevitation) {
      const cur = getWaterCurrentVector(underTile);
      if (cur) {
        player.vx += cur.dx * 390 * dt;
        player.vy += cur.dy * 390 * dt;
      }
    }
  }

  player.x += player.vx * dt;
  player.y += player.vy * dt;

  // Room outer walls clamp (leave slight margin to enter open doors cleanly!)
  const minX = ROOM_OFFSET_X + player.radius;
  const maxX = ROOM_OFFSET_X + ROOM_INNER_W - player.radius;
  const minY = ROOM_OFFSET_Y + player.radius;
  const maxY = ROOM_OFFSET_Y + ROOM_INNER_H - player.radius;

  // Check if aligned with an open unlocked door so player can cross the threshold smoothly
  const centerDoorX = ROOM_OFFSET_X + ROOM_INNER_W / 2;
  const centerDoorY = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
  const inHorizDoorBand = Math.abs(player.y - centerDoorY) < 16;
  const inVertDoorBand = Math.abs(player.x - centerDoorX) < 16;

  const canPassN = inVertDoorBand && Boolean(room.doors.N?.open && !room.doors.N.secretHidden);
  const canPassS =
    inVertDoorBand &&
    (room.type === 'pact' || Boolean(room.doors.S?.open && !room.doors.S.secretHidden));
  const canPassW = inHorizDoorBand && Boolean(room.doors.W?.open && !room.doors.W.secretHidden);
  const canPassE = inHorizDoorBand && Boolean(room.doors.E?.open && !room.doors.E.secretHidden);

  if (!canPassW && player.x < minX) {
    player.x = minX;
    player.vx = 0;
  }
  if (!canPassE && player.x > maxX) {
    player.x = maxX;
    player.vx = 0;
  }
  if (!canPassN && player.y < minY) {
    player.y = minY;
    player.vy = 0;
  }
  if (!canPassS && player.y > maxY) {
    player.y = maxY;
    player.vy = 0;
  }

  // Tile obstacle collisions (Low Hover: rocks, urns, pillars ALWAYS block; pits block unless True Levitation)
  let steppedSpikes = false;
  let touchedBrazier = false;
  for (let r = 0; r < ROOM_ROWS; r++) {
    for (let c = 0; c < ROOM_COLS; c++) {
      const tile = room.tiles[r][c];
      if (
        tile === 'floor' ||
        tile === 'water_n' ||
        tile === 'water_s' ||
        tile === 'water_e' ||
        tile === 'water_w' ||
        tile === 'slime_vent' ||
        tile === 'conduit_plate' ||
        tile === 'lava_vent' ||
        tile === 'ice_floor' ||
        tile === 'mycelium' ||
        tile === 'warp_sigil'
      ) {
        continue;
      }

      const rx = ROOM_OFFSET_X + c * TILE_SIZE;
      const ry = ROOM_OFFSET_Y + r * TILE_SIZE;

      const striderDashGlide = player.stats.striderTendon && (player.dashTimer > 0 || player.dashEndTrigger);
      if (tile === 'spikes' || tile === 'toggle_spikes') {
        const lethal = tile === 'spikes' || getToggleSpikePhase(room.hazardClock) === 'extended';
        if (lethal && !player.stats.trueLevitation && !phaseWalk && !striderDashGlide) {
          if (
            player.x > rx + 5 &&
            player.x < rx + TILE_SIZE - 5 &&
            player.y > ry + 5 &&
            player.y < ry + TILE_SIZE - 5
          ) {
            steppedSpikes = true;
          }
        }
        continue;
      }

      if (tile === 'pit' && (player.stats.trueLevitation || striderDashGlide)) {
        continue;
      }

      // Rocks, cracked rocks, urns, pillars, barrels, turrets, sarcophagi, braziers, spore bulbs, and (when Low Hover) pits collide
      const pad = tile === 'urn' || tile === 'barrel' || tile === 'brazier' || tile === 'spore_bulb' ? 4 : 2;
      const res = resolveCircleRect(
        player.x,
        player.y,
        player.radius,
        rx + pad,
        ry + pad,
        TILE_SIZE - pad * 2,
        TILE_SIZE - pad * 2,
      );
      if (res.collided) {
        player.x = res.x;
        player.y = res.y;
        if (res.nx !== 0) player.vx *= 0.4;
        if (res.ny !== 0) player.vy *= 0.4;
        if (tile === 'brazier' && !phaseWalk) {
          touchedBrazier = true;
        }
      }
    }
  }

  return { steppedSpikes, touchedBrazier };
}
