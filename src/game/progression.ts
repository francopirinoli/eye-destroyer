import {
  CompletionMarks,
  getUnlockForReward,
  UNLOCK_BY_ID,
  UNLOCK_DEFINITIONS,
  UnlockDefinition,
  UnlockRewardType,
} from '../content/unlocks';
import { MAX_TREASURY_DONATION, TREASURY_MILESTONES, TreasuryMilestone } from '../content/treasury';
import { getStorageItem, setStorageItem } from './storageAdapter';
import { BeholderVariantId, CentralLensId, EnemyKind, EyeId, ScrollId } from './types';

const STORAGE_KEY = 'eye_destroyer_profile_v4';

export interface LifetimeStats {
  runsStarted: number;
  runsWon: number;
  hardModeWins: number;
  totalKills: number;
  bossesSlain: number;
  heroPartiesSlain: number;
  mimicsSlain: number;
  secretRoomsOpened: number;
  pactRoomsEntered: number;
  pactDealsTaken: number;
  chestsOpened: number;
  shopPurchases: number;
  altarsUsed: number;
  arenasCleared: number;
  flawlessBosses: number;
  flawlessFloors: number;
  scrollsCast: number;
  centralEyeCasts: number;
  deepestFloor: number;
  bestTeethHeld: number;
  maxSynergiesAtOnce: number;
  tier3Fusions: number;
  maxEyesEquipped: number;
  totalDashes: number;
  minionsSummoned: number;
  // v6.0 Phase 3 Weird Secret Eye milestone trackers
  explosionKills?: number;
  casinoArcadeWins?: number;
  bestFlawlessStreak?: number;
  secretFloorRoomsCleared?: number;
  maxRunPactDeals?: number;
}

export interface ProgressionProfile {
  version: number;
  unlockedIds: string[];
  completionMarks: Record<string, CompletionMarks>;
  bossKindsDefeated: string[];
  bossKillsByKind: Record<string, number>;
  flawlessBossKinds: string[];
  stats: LifetimeStats;
  sandboxUnlockAll: boolean;
  /** Persistent cross-run Gold Teeth banked in The Spire Treasury (0..999) */
  treasuryDonated: number;
}

export function createEmptyMarks(): CompletionMarks {
  return {
    depth2: false,
    depth4: false,
    depth6: false,
    victory: false,
    hardVictory: false,
    heroParty: false,
    flawlessBoss: false,
    pactMaster: false,
    blackLoch: false,
  };
}

function createEmptyStats(): LifetimeStats {
  return {
    runsStarted: 0,
    runsWon: 0,
    hardModeWins: 0,
    totalKills: 0,
    bossesSlain: 0,
    heroPartiesSlain: 0,
    mimicsSlain: 0,
    secretRoomsOpened: 0,
    pactRoomsEntered: 0,
    pactDealsTaken: 0,
    chestsOpened: 0,
    shopPurchases: 0,
    altarsUsed: 0,
    arenasCleared: 0,
    flawlessBosses: 0,
    flawlessFloors: 0,
    scrollsCast: 0,
    centralEyeCasts: 0,
    deepestFloor: 1,
    bestTeethHeld: 0,
    maxSynergiesAtOnce: 0,
    tier3Fusions: 0,
    maxEyesEquipped: 1,
    totalDashes: 0,
    minionsSummoned: 0,
    explosionKills: 0,
    casinoArcadeWins: 0,
    bestFlawlessStreak: 0,
    secretFloorRoomsCleared: 0,
    maxRunPactDeals: 0,
  };
}

function createFreshProfile(): ProgressionProfile {
  return {
    version: 4,
    unlockedIds: [],
    completionMarks: {},
    bossKindsDefeated: [],
    bossKillsByKind: {},
    flawlessBossKinds: [],
    stats: createEmptyStats(),
    sandboxUnlockAll: false,
    treasuryDonated: 0,
  };
}

export type ProgressEvent =
  | { type: 'run_start'; variantId: BeholderVariantId }
  | { type: 'floor_reached'; floor: number; variantId: BeholderVariantId }
  | { type: 'floor_cleared_flawless'; floor: number; variantId: BeholderVariantId }
  | { type: 'enemy_kill'; kind: EnemyKind; floor: number }
  | { type: 'boss_slain'; kind: EnemyKind; floor: number; variantId: BeholderVariantId; flawless: boolean }
  | { type: 'victory'; variantId: BeholderVariantId; hardMode?: boolean }
  | { type: 'hero_party_slain'; variantId: BeholderVariantId }
  | { type: 'secret_room_opened' }
  | { type: 'pact_room_entered' }
  | { type: 'pact_deal_taken'; runPactDeals: number; variantId: BeholderVariantId }
  | { type: 'chest_opened' }
  | { type: 'shop_purchase' }
  | { type: 'altar_used' }
  | { type: 'arena_cleared' }
  | { type: 'scroll_cast' }
  | { type: 'central_eye_cast' }
  | { type: 'teeth_updated'; teeth: number }
  | { type: 'wheel_updated'; equippedCount: number; synergyCount: number; hasTier3: boolean }
  | { type: 'dash_used' }
  | { type: 'minion_summoned' }
  | { type: 'explosion_kill' }
  | { type: 'casino_arcade_win' }
  | { type: 'flawless_room_streak'; streak: number }
  | { type: 'secret_floor_room_cleared' };

class ProgressionManager {
  private profile: ProgressionProfile = createFreshProfile();
  private pendingToasts: UnlockDefinition[] = [];
  private persistEnabled = true;
  private trackingEnabled = true;

  constructor() {
    this.load();
  }

  setPersistEnabled(enabled: boolean): void {
    this.persistEnabled = enabled;
  }

  setTrackingEnabled(enabled: boolean): void {
    this.trackingEnabled = enabled;
  }

  load(): void {
    try {
      const raw = getStorageItem(STORAGE_KEY);
      if (!raw) {
        this.profile = createFreshProfile();
        return;
      }
      const parsed = JSON.parse(raw) as Partial<ProgressionProfile>;
      const rawMarks =
        parsed.completionMarks && typeof parsed.completionMarks === 'object' ? parsed.completionMarks : {};
      const normalizedMarks: Record<string, CompletionMarks> = {};
      for (const [k, v] of Object.entries(rawMarks)) {
        normalizedMarks[k] = { ...createEmptyMarks(), ...(v ?? {}) };
      }
      this.profile = {
        version: 4,
        unlockedIds: Array.isArray(parsed.unlockedIds) ? parsed.unlockedIds.filter((x) => typeof x === 'string') : [],
        completionMarks: normalizedMarks,
        bossKindsDefeated: Array.isArray(parsed.bossKindsDefeated) ? parsed.bossKindsDefeated : [],
        bossKillsByKind:
          parsed.bossKillsByKind && typeof parsed.bossKillsByKind === 'object' ? { ...parsed.bossKillsByKind } : {},
        flawlessBossKinds: Array.isArray(parsed.flawlessBossKinds) ? parsed.flawlessBossKinds : [],
        stats: { ...createEmptyStats(), ...(parsed.stats ?? {}) },
        sandboxUnlockAll: Boolean(parsed.sandboxUnlockAll),
        treasuryDonated:
          typeof parsed.treasuryDonated === 'number' && Number.isFinite(parsed.treasuryDonated)
            ? Math.max(0, Math.min(MAX_TREASURY_DONATION, Math.floor(parsed.treasuryDonated)))
            : 0,
      };
    } catch {
      this.profile = createFreshProfile();
    }
  }

  save(): void {
    if (!this.persistEnabled) return;
    setStorageItem(STORAGE_KEY, JSON.stringify(this.profile));
  }

  getProfile(): ProgressionProfile {
    return this.profile;
  }

  getMarksForVariant(variantId: string): CompletionMarks {
    const existing = this.profile.completionMarks[variantId];
    return existing ? { ...createEmptyMarks(), ...existing } : createEmptyMarks();
  }

  isHardModeUnlocked(variantId: BeholderVariantId | string): boolean {
    if (this.profile.sandboxUnlockAll) return true;
    return Boolean(this.getMarksForVariant(variantId).victory);
  }

  getTotalCompletionMarksCount(): number {
    let count = 0;
    for (const marks of Object.values(this.profile.completionMarks)) {
      if (marks.depth2) count++;
      if (marks.depth4) count++;
      if (marks.depth6) count++;
      if (marks.victory) count++;
      if (marks.hardVictory) count++;
      if (marks.heroParty) count++;
      if (marks.flawlessBoss) count++;
      if (marks.pactMaster) count++;
    }
    return count;
  }

  getDistinctVictoryVariantsCount(): number {
    let count = 0;
    for (const marks of Object.values(this.profile.completionMarks)) {
      if (marks.victory) count++;
    }
    return count;
  }

  isAchievementUnlocked(unlockId: string): boolean {
    return this.profile.unlockedIds.includes(unlockId);
  }

  isSandboxUnlockAll(): boolean {
    return this.profile.sandboxUnlockAll;
  }

  getTreasuryDonated(): number {
    return Math.max(0, Math.min(MAX_TREASURY_DONATION, this.profile.treasuryDonated ?? 0));
  }

  hasTreasuryMilestone(threshold: number): boolean {
    if (this.profile.sandboxUnlockAll) return true;
    return this.getTreasuryDonated() >= threshold;
  }

  donateToTreasury(amount: number): { total: number; added: number; newlyReached: TreasuryMilestone[] } {
    const prev = this.getTreasuryDonated();
    const clampedAdd = Math.max(0, Math.min(MAX_TREASURY_DONATION - prev, Math.floor(amount)));
    const next = prev + clampedAdd;
    this.profile.treasuryDonated = next;
    const newlyReached = TREASURY_MILESTONES.filter((m) => prev < m.threshold && next >= m.threshold);
    if (clampedAdd > 0) {
      this.save();
    }
    return { total: next, added: clampedAdd, newlyReached };
  }

  setSandboxUnlockAll(enabled: boolean): void {
    this.profile.sandboxUnlockAll = enabled;
    this.save();
  }

  resetAll(): void {
    this.profile = createFreshProfile();
    this.pendingToasts = [];
    this.save();
  }

  /** Snapshot & restore helper for isolated automated unit testing without dirtying the player's save! */
  snapshotState(): string {
    return JSON.stringify(this.profile);
  }

  restoreState(snapshotJson: string): void {
    try {
      this.profile = JSON.parse(snapshotJson) as ProgressionProfile;
    } catch {
      this.profile = createFreshProfile();
    }
    this.pendingToasts = [];
  }

  isRewardUnlocked(rewardType: UnlockRewardType, rewardId: string): boolean {
    if (this.profile.sandboxUnlockAll) return true;
    const req = getUnlockForReward(rewardType, rewardId);
    if (!req) return true; // All v1.0 starter characters, eyes, lenses, scrolls, and relics are always unlocked!
    return this.profile.unlockedIds.includes(req.id);
  }

  isVariantUnlocked(variantId: BeholderVariantId | string): boolean {
    return this.isRewardUnlocked('character', variantId);
  }

  isEyeUnlocked(eyeId: EyeId): boolean {
    return this.isRewardUnlocked('eye', eyeId);
  }

  isLensUnlocked(lensId: CentralLensId): boolean {
    return this.isRewardUnlocked('lens', lensId);
  }

  isScrollUnlocked(scrollId: ScrollId): boolean {
    return this.isRewardUnlocked('scroll', scrollId);
  }

  isRelicUnlocked(relicId: string): boolean {
    if (relicId === 'vault_lord_signet') {
      return this.hasTreasuryMilestone(500);
    }
    return this.isRewardUnlocked('relic', relicId);
  }

  popNextUnlockToast(): UnlockDefinition | null {
    return this.pendingToasts.shift() ?? null;
  }

  getUnlockedCount(): number {
    return this.profile.unlockedIds.length;
  }

  getTotalUnlockCount(): number {
    return UNLOCK_DEFINITIONS.length;
  }

  private ensureMarks(variantId: string): CompletionMarks {
    if (!this.profile.completionMarks[variantId]) {
      this.profile.completionMarks[variantId] = createEmptyMarks();
    }
    return this.profile.completionMarks[variantId];
  }

  private grantUnlock(unlockId: string, newlyGranted: UnlockDefinition[]): void {
    if (this.profile.unlockedIds.includes(unlockId)) return;
    const def = UNLOCK_BY_ID[unlockId];
    if (!def) return;
    this.profile.unlockedIds.push(unlockId);
    this.pendingToasts.push(def);
    newlyGranted.push(def);
  }

  private evaluateAllThresholds(newlyGranted: UnlockDefinition[]): void {
    const s = this.profile.stats;
    const bossKills = (kind: string): number => this.profile.bossKillsByKind?.[kind] ?? 0;
    const flawlessBoss = (kind: string): boolean => (this.profile.flawlessBossKinds ?? []).includes(kind);

    // Flawless Floor mastery (replaces trivial step-onto-floor unlocks!)
    if ((s.flawlessFloors ?? 0) >= 1) this.grantUnlock('unlock_relic_chromatic_lens', newlyGranted);
    if ((s.flawlessFloors ?? 0) >= 2) this.grantUnlock('unlock_eye_spore', newlyGranted);
    if ((s.flawlessFloors ?? 0) >= 3) this.grantUnlock('unlock_scroll_cleanse', newlyGranted);

    // Boss Mastery unlocks (defeat each Floor Boss TWICE across runs OR FLAWLESSLY!)
    if (bossKills('boss_ossuary') >= 2 || flawlessBoss('boss_ossuary')) {
      this.grantUnlock('unlock_relic_heavy_lid', newlyGranted);
    }
    if (bossKills('boss_matriarch') >= 2 || flawlessBoss('boss_matriarch')) {
      this.grantUnlock('unlock_eye_parasite', newlyGranted);
    }
    if (bossKills('boss_malakor') >= 2 || flawlessBoss('boss_malakor')) {
      this.grantUnlock('unlock_relic_black_powder_sac', newlyGranted);
    }
    if (bossKills('boss_ignis') >= 2 || flawlessBoss('boss_ignis')) {
      this.grantUnlock('unlock_lens_tectonic_gaze', newlyGranted);
    }
    if (bossKills('boss_velora') >= 2 || flawlessBoss('boss_velora')) {
      this.grantUnlock('unlock_relic_mirror_shard_cloak', newlyGranted);
    }
    if (bossKills('boss_xylos') >= 2 || flawlessBoss('boss_xylos')) {
      this.grantUnlock('unlock_char_mycelia', newlyGranted);
    }
    if (bossKills('boss_astraeos') >= 2 || flawlessBoss('boss_astraeos')) {
      this.grantUnlock('unlock_relic_astral_battery', newlyGranted);
    }
    // v4.0 Phase 6 Secret Floor Bosses
    if (bossKills('boss_aldric') >= 1) {
      this.grantUnlock('unlock_relic_bounty_hunters_monocle', newlyGranted);
    }
    if (bossKills('boss_xyrath') >= 1) {
      this.grantUnlock('unlock_relic_illithid_crown', newlyGranted);
    }

    // Combat & Exploration milestones (curated multi-run feats — no Run 1 spam!)
    if (s.totalKills >= 350) this.grantUnlock('unlock_scroll_feast', newlyGranted);
    if (s.totalKills >= 650) this.grantUnlock('unlock_relic_crying_ducts', newlyGranted);
    if (s.totalKills >= 1200) this.grantUnlock('unlock_relic_sanguine_chalice', newlyGranted);
    if (s.bossesSlain >= 12) this.grantUnlock('unlock_eye_vortex_chain', newlyGranted);
    if (s.bossesSlain >= 20) this.grantUnlock('unlock_scroll_judgment', newlyGranted);
    if (s.heroPartiesSlain >= 3) this.grantUnlock('unlock_eye_seraph', newlyGranted);
    if (s.heroPartiesSlain >= 6) this.grantUnlock('unlock_relic_chitin_carapace', newlyGranted);
    if (s.mimicsSlain >= 2) this.grantUnlock('unlock_lens_avarice_maw', newlyGranted);
    if (s.secretRoomsOpened >= 4) this.grantUnlock('unlock_relic_spectral_cornea', newlyGranted);
    if (s.pactRoomsEntered >= 3) this.grantUnlock('unlock_scroll_blood_pact', newlyGranted);
    if (s.pactDealsTaken >= 6) this.grantUnlock('unlock_lens_blood_eclipse', newlyGranted);
    if (s.chestsOpened >= 8) this.grantUnlock('unlock_scroll_mirror', newlyGranted);
    if (s.chestsOpened >= 18) this.grantUnlock('unlock_relic_skeleton_key_eye', newlyGranted);
    if (s.shopPurchases >= 15) this.grantUnlock('unlock_relic_golden_tooth_crown', newlyGranted);
    if (s.altarsUsed >= 8) this.grantUnlock('unlock_scroll_gamble', newlyGranted);
    if (s.arenasCleared >= 3) this.grantUnlock('unlock_eye_quasar', newlyGranted);
    if (s.arenasCleared >= 5) this.grantUnlock('unlock_relic_static_capacitor', newlyGranted);
    if (s.flawlessBosses >= 1) this.grantUnlock('unlock_eye_abyss_maw', newlyGranted);
    if (s.flawlessBosses >= 3) this.grantUnlock('unlock_relic_vanguard_aegis', newlyGranted);
    if (s.flawlessBosses >= 5) this.grantUnlock('unlock_relic_adrenaline_optic', newlyGranted);
    if (s.scrollsCast >= 20) this.grantUnlock('unlock_relic_scroll_satchel', newlyGranted);
    if (s.centralEyeCasts >= 45) this.grantUnlock('unlock_scroll_overcharge', newlyGranted);
    if (s.centralEyeCasts >= 80) this.grantUnlock('unlock_relic_optic_capacitor', newlyGranted);

    // Build / Resource mastery milestones
    if (s.bestTeethHeld >= 40) this.grantUnlock('unlock_eye_midas', newlyGranted);
    if (s.bestTeethHeld >= 55 || s.mimicsSlain >= 3) this.grantUnlock('unlock_char_mimic_maw', newlyGranted);
    if (s.bestTeethHeld >= 75) this.grantUnlock('unlock_relic_abyssal_magnet', newlyGranted);
    if (s.maxSynergiesAtOnce >= 4) this.grantUnlock('unlock_lens_mirror_clone', newlyGranted);
    if (s.tier3Fusions >= 1) this.grantUnlock('unlock_scroll_forge', newlyGranted);
    if (s.maxEyesEquipped >= 8 && s.maxSynergiesAtOnce >= 3) this.grantUnlock('unlock_scroll_chaos', newlyGranted);

    // Dash, Necromancy & Multi-Run Mastery milestones
    if ((s.totalDashes ?? 0) >= 120) this.grantUnlock('unlock_relic_strider_tendon', newlyGranted);
    if ((s.totalDashes ?? 0) >= 220) this.grantUnlock('unlock_relic_frost_wake', newlyGranted);
    if ((s.totalDashes ?? 0) >= 350 || flawlessBoss('boss_ignis')) {
      this.grantUnlock('unlock_relic_cinder_thrusters', newlyGranted);
    }
    if ((s.totalDashes ?? 0) >= 500) this.grantUnlock('unlock_relic_afterimage_lens', newlyGranted);
    if (s.runsWon >= 2) this.grantUnlock('unlock_relic_kinetic_iris', newlyGranted);
    if (s.pactDealsTaken >= 10 || this.getMarksForVariant('specter').depth6) {
      this.grantUnlock('unlock_relic_phantom_membrane', newlyGranted);
    }
    if ((s.minionsSummoned ?? 0) >= 30) this.grantUnlock('unlock_scroll_necromancy', newlyGranted);
    if ((s.hardModeWins ?? 0) >= 1) this.grantUnlock('unlock_relic_glass_cannon_pact', newlyGranted);

    // Character Victory milestones
    if (this.getMarksForVariant('oculus').victory) this.grantUnlock('unlock_lens_paradox_collapse', newlyGranted);
    if (this.getMarksForVariant('cindermaw').victory) this.grantUnlock('unlock_eye_cinder_mine', newlyGranted);
    if (this.getMarksForVariant('oracle').victory) this.grantUnlock('unlock_lens_bloom_rift', newlyGranted);
    if (this.getMarksForVariant('prism_weaver').victory) this.grantUnlock('unlock_eye_prism_lance', newlyGranted);
    if (this.getMarksForVariant('specter').victory) this.grantUnlock('unlock_scroll_shadow', newlyGranted);
    if (this.getMarksForVariant('chronarch').victory) this.grantUnlock('unlock_eye_echo_orb', newlyGranted);
    if (this.getMarksForVariant('mimic_maw').victory) this.grantUnlock('unlock_relic_soul_ledger_pact', newlyGranted);
    if (this.getMarksForVariant('mycelia').victory) this.grantUnlock('unlock_relic_parasitic_twins', newlyGranted);

    if (this.getDistinctVictoryVariantsCount() >= 3) {
      this.grantUnlock('unlock_char_unblinking', newlyGranted);
    }
    if (this.getMarksForVariant('unblinking').victory || this.getTotalCompletionMarksCount() >= 24) {
      this.grantUnlock('unlock_relic_crown_of_xanathos', newlyGranted);
    }

    // v6.0 Phase 3: 10 Weird Secret Eye unlock thresholds
    if (s.mimicsSlain >= 3) this.grantUnlock('unlock_eye_mimic_pupil', newlyGranted);
    if ((s.explosionKills ?? 0) >= 10) this.grantUnlock('unlock_eye_blink_iris', newlyGranted);
    if ((s.casinoArcadeWins ?? 0) >= 3) this.grantUnlock('unlock_eye_dice_eye', newlyGranted);
    const secretBossKills =
      (this.profile.bossKillsByKind?.boss_aldric ?? 0) +
      (this.profile.bossKillsByKind?.boss_xyrath ?? 0) +
      (this.profile.bossKillsByKind?.boss_aboleth ?? 0);
    if ((this.profile.bossKillsByKind?.boss_aboleth ?? 0) >= 1 || secretBossKills >= 2) {
      this.grantUnlock('unlock_eye_symbiote_lash', newlyGranted);
    }
    if ((s.bestFlawlessStreak ?? 0) >= 8) this.grantUnlock('unlock_eye_mirror_twin', newlyGranted);
    if ((s.maxRunPactDeals ?? 0) >= 3) this.grantUnlock('unlock_eye_blood_tax', newlyGranted);
    if (s.maxSynergiesAtOnce >= 4) this.grantUnlock('unlock_eye_fractal_prism', newlyGranted);
    if ((this.profile.bossKillsByKind?.boss_xyrath ?? 0) >= 1) {
      this.grantUnlock('unlock_eye_psionic_inversion', newlyGranted);
    }
    if ((this.profile.bossKillsByKind?.boss_aldric ?? 0) >= 1) {
      this.grantUnlock('unlock_eye_clockwork_pendulum', newlyGranted);
    }
    if ((s.secretFloorRoomsCleared ?? 0) >= 4) this.grantUnlock('unlock_eye_abyssal_ink', newlyGranted);
  }

  recordEvent(ev: ProgressEvent): UnlockDefinition[] {
    if (!this.trackingEnabled) return [];
    const newlyGranted: UnlockDefinition[] = [];
    const s = this.profile.stats;

    switch (ev.type) {
      case 'run_start':
        s.runsStarted += 1;
        break;
      case 'floor_reached':
        if (ev.floor > s.deepestFloor) s.deepestFloor = ev.floor;
        if (ev.variantId === 'specter' && ev.floor >= 6) {
          this.grantUnlock('unlock_relic_phantom_membrane', newlyGranted);
        }
        break;
      case 'floor_cleared_flawless':
        s.flawlessFloors = (s.flawlessFloors ?? 0) + 1;
        break;
      case 'enemy_kill':
        s.totalKills += 1;
        if (ev.kind === 'chest_mimic') {
          s.mimicsSlain += 1;
        }
        break;
      case 'boss_slain': {
        s.bossesSlain += 1;
        if (!this.profile.bossKindsDefeated.includes(ev.kind)) {
          this.profile.bossKindsDefeated.push(ev.kind);
        }
        if (!this.profile.bossKillsByKind) this.profile.bossKillsByKind = {};
        this.profile.bossKillsByKind[ev.kind] = (this.profile.bossKillsByKind[ev.kind] ?? 0) + 1;
        const marks = this.ensureMarks(ev.variantId);
        if (ev.floor === 2 || ev.kind === 'boss_matriarch') marks.depth2 = true;
        if (ev.floor === 4 || ev.kind === 'boss_ignis') marks.depth4 = true;
        if (ev.floor === 6 || ev.kind === 'boss_xylos') marks.depth6 = true;
        if (ev.kind === 'boss_aboleth') marks.blackLoch = true;
        if (ev.flawless) {
          s.flawlessBosses += 1;
          marks.flawlessBoss = true;
          if (!this.profile.flawlessBossKinds) this.profile.flawlessBossKinds = [];
          if (!this.profile.flawlessBossKinds.includes(ev.kind)) {
            this.profile.flawlessBossKinds.push(ev.kind);
          }
        }
        break;
      }
      case 'victory': {
        s.runsWon += 1;
        const marks = this.ensureMarks(ev.variantId);
        marks.victory = true;
        if (ev.hardMode) {
          s.hardModeWins = (s.hardModeWins ?? 0) + 1;
          marks.hardVictory = true;
        }
        break;
      }
      case 'hero_party_slain': {
        s.heroPartiesSlain += 1;
        const marks = this.ensureMarks(ev.variantId);
        marks.heroParty = true;
        break;
      }
      case 'secret_room_opened':
        s.secretRoomsOpened += 1;
        break;
      case 'pact_room_entered':
        s.pactRoomsEntered += 1;
        break;
      case 'pact_deal_taken': {
        s.pactDealsTaken += 1;
        s.maxRunPactDeals = Math.max(s.maxRunPactDeals ?? 0, ev.runPactDeals);
        if (ev.runPactDeals >= 3) {
          const marks = this.ensureMarks(ev.variantId);
          marks.pactMaster = true;
          this.grantUnlock('unlock_relic_demon_iris_pact', newlyGranted);
          this.grantUnlock('unlock_eye_blood_tax', newlyGranted);
        }
        break;
      }
      case 'chest_opened':
        s.chestsOpened += 1;
        break;
      case 'shop_purchase':
        s.shopPurchases += 1;
        break;
      case 'altar_used':
        s.altarsUsed += 1;
        break;
      case 'arena_cleared':
        s.arenasCleared += 1;
        break;
      case 'scroll_cast':
        s.scrollsCast += 1;
        break;
      case 'central_eye_cast':
        s.centralEyeCasts += 1;
        break;
      case 'teeth_updated':
        if (ev.teeth > s.bestTeethHeld) s.bestTeethHeld = ev.teeth;
        break;
      case 'wheel_updated':
        if (ev.equippedCount > s.maxEyesEquipped) s.maxEyesEquipped = ev.equippedCount;
        if (ev.synergyCount > s.maxSynergiesAtOnce) s.maxSynergiesAtOnce = ev.synergyCount;
        if (ev.hasTier3) s.tier3Fusions = Math.max(s.tier3Fusions, 1);
        break;
      case 'dash_used':
        s.totalDashes = (s.totalDashes ?? 0) + 1;
        break;
      case 'minion_summoned':
        s.minionsSummoned = (s.minionsSummoned ?? 0) + 1;
        break;
      case 'explosion_kill':
        s.explosionKills = (s.explosionKills ?? 0) + 1;
        break;
      case 'casino_arcade_win':
        s.casinoArcadeWins = (s.casinoArcadeWins ?? 0) + 1;
        break;
      case 'flawless_room_streak':
        s.bestFlawlessStreak = Math.max(s.bestFlawlessStreak ?? 0, ev.streak);
        break;
      case 'secret_floor_room_cleared':
        s.secretFloorRoomsCleared = (s.secretFloorRoomsCleared ?? 0) + 1;
        break;
    }

    this.evaluateAllThresholds(newlyGranted);
    this.save();
    return newlyGranted;
  }
}

export const progression = new ProgressionManager();
