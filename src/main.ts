import { getSecretPortalPos } from './art/doors';
import { getBiome } from './art/palette';
import { FLOOR_BOSSES, spawnEnemy } from './content/enemies';
import { getHeroPartyIntroQuip, HERO_CLASS_META, rollHeroPartyPlan } from './content/heroParties';
import { getNpcDialogueLine, UNDERDARK_NPCS } from './content/npcs';
import { CURSE_LABELS, SCROLL_DEFINITIONS } from './content/scrolls';
import { ALL_ARCADE_GAMES } from './content/treasury';
import { UnlockDefinition } from './content/unlocks';
import { MusicTrackId, RoomAudioMood, SoundEngine } from './engine/audio';
import { GamepadUINavigator } from './engine/gamepadNav';
import { InputManager } from './engine/input';
import { TouchControlsOverlay } from './engine/touchControls';
import { dist } from './engine/math';
import { ParticleSystem } from './engine/particles';
import { SeededRNG } from './engine/rng';
import {
  acquireEye,
  acquireRelic,
  createEquippedEye,
  createInitialPlayer,
  getEffectiveDashMaxCharges,
  updatePlayerMovement,
} from './game/beholder';
import { evaluateSynergies } from './content/eyes';
import { progression } from './game/progression';
import {
  activateCentralEye,
  CombatBanner,
  CombatContext,
  completeAltarReroll,
  completeEyeSocketSwap,
  hitPlayer,
  interactRoomFeature,
  showBanner,
  spawnBomb,
  spawnPlayerProjectile,
  triggerPlayerDash,
  updateCombat,
  useHeldScroll,
} from './game/combat';
import {
  awardArcadeCabinetResult,
  depositToDonationCoffer,
  redeemArcadePrize,
  resolveFortuneWheel,
  resolveShellGameResult,
} from './game/casino';
import {
  ALL_SECRET_COMBAT_VARIANTS,
  ALL_SECRET_VAULT_VARIANTS,
  createPactRoom,
  generateFloor,
  generateSecretFloor,
  LootPoolState,
  makeChest,
  makePedestal,
  makePickup,
  populateSecretCombatRoom,
  populateSecretVault,
  promoteBarrelsInRoom,
  roomKey,
  syncRoomDoorStates,
} from './game/dungeon';
import { IntroCutscene } from './game/cutscene';
import { EndingCutscene } from './game/endingCutscene';
import { OverlayUI } from './game/overlayUI';
import { ActiveNpcSpeech, GameRenderer } from './game/renderer';
import { clearActiveRunSave, loadActiveRun, saveActiveRun } from './game/runSave';
import {
  buildControlPrompts,
  cloneSettings,
  GameSettings,
  loadSettings,
  resolveGraphicsQuality,
  saveSettings,
} from './game/settings';
import { createTentacleRigs, snapTentaclesToPlayer, updateTentacles } from './game/tentacles';
import {
  BeamEffect,
  BeholderVariantId,
  Direction,
  FloorData,
  FriendlyMinion,
  GameScreen,
  GroundPool,
  LiveBomb,
  MAX_FLOOR_LEVEL,
  PlayerState,
  Projectile,
  ROOM_COLS,
  ROOM_ENTRY_SPAWN_DELAY,
  ROOM_INNER_H,
  ROOM_INNER_W,
  ROOM_OFFSET_X,
  ROOM_OFFSET_Y,
  ROOM_ROWS,
  RoomData,
  SecretCombatVariant,
  SecretFloorId,
  SecretVaultVariant,
  TentacleRig,
  VIRTUAL_H,
  VIRTUAL_W,
} from './game/types';

class EyeDestroyerGame {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private input: InputManager;
  private gamepadNav: GamepadUINavigator;
  private touchControls: TouchControlsOverlay;
  private sound: SoundEngine;
  private renderer: GameRenderer;
  private overlay: OverlayUI;
  private particles: ParticleSystem;

  private screen: GameScreen = 'title';
  private introCutscene: IntroCutscene | null = null;
  private endingCutscene: EndingCutscene | null = null;
  private introSkipPauseGuard = 0;
  private selectedVariant: BeholderVariantId = 'oculus';
  private settings: GameSettings = loadSettings();
  private stageShell: HTMLElement;
  private rng!: SeededRNG;
  private lootPool!: LootPoolState;
  private player!: PlayerState;
  private tentacles!: TentacleRig[];
  private floor!: FloorData;
  private currentRoom!: RoomData;
  private pactRoom: RoomData | null = null;
  private inPactRoom = false;
  private pactExitGraceTimer = 0;
  private pactReturnGx = 5;
  private pactReturnGy = 5;
  private hardMode = false;
  private isDebugShowcase = false;

  private projectiles: Projectile[] = [];
  private beams: BeamEffect[] = [];
  private pools: GroundPool[] = [];
  private bombs: LiveBomb[] = [];
  private minions: FriendlyMinion[] = [];

  private banner: CombatBanner | null = null;
  private activeSpeech: ActiveNpcSpeech | null = null;
  private unlockToast: { def: UnlockDefinition; timer: number; maxTimer: number } | null = null;
  private bossIntroTimer = 0;
  private bossIntroName = '';
  private bossIntroSub = '';
  private musicToastTimer = 0;
  private musicToastTitle = '';

  private hitStop = 0;
  private shake = 0;
  private roomSlideX = 0;
  private roomSlideY = 0;
  private floorTransition: {
    phase: 'closing' | 'hold' | 'opening';
    timer: number;
    duration: number;
    focusX: number;
    focusY: number;
    tintColor: string;
    ringColor: string;
    label: string;
    kind: 'descend' | 'pact' | 'secret';
    secretId?: SecretFloorId;
    executed: boolean;
  } | null = null;
  private kills = 0;
  private elapsedTime = 0;
  private lastFrameTime = 0;
  private lastAimX = VIRTUAL_W / 2 + 80;
  private lastAimY = VIRTUAL_H / 2;
  private lastFiring = false;

  constructor() {
    this.canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
    this.ctx = this.canvas.getContext('2d')!;
    this.stageShell = document.getElementById('stage-shell') as HTMLElement;
    const overlayRoot = document.getElementById('overlay-root') as HTMLElement;

    this.input = new InputManager(this.canvas, VIRTUAL_W, VIRTUAL_H);
    this.gamepadNav = new GamepadUINavigator();
    const touchRoot = document.getElementById('touch-controls-root') ?? document.body;
    this.touchControls = new TouchControlsOverlay(touchRoot);
    this.input.setOnPhysicalInput((dev) => this.touchControls.notifyPhysicalInput(dev));
    this.sound = new SoundEngine();
    this.renderer = new GameRenderer();
    this.particles = new ParticleSystem();

    // Portrait orientation helper banner dismiss button (non-blocking)
    const rotateBanner = document.getElementById('portrait-rotate-banner');
    const rotateDismiss = document.getElementById('portrait-banner-dismiss');
    rotateDismiss?.addEventListener('click', () => {
      if (rotateBanner) rotateBanner.dataset.dismissed = 'true';
    });

    this.applySettings(this.settings, false);

    this.overlay = new OverlayUI(overlayRoot, this.settings, {
      onStartRun: (seed, variantId, playIntro = false, hardMode = false) =>
        this.startNewRun(seed, variantId, playIntro, hardMode),
      onContinueRun: () => this.continueSavedRun(),
      onWatchIntro: (variantId) => {
        this.selectedVariant = variantId;
        this.playIntroCutscene(variantId, () => {
          this.screen = 'title';
          this.sound.setMusicMuffled(false);
          this.syncDynamicMusic(false);
          this.overlay.showTitleScreen(undefined, this.selectedVariant, 'main');
        });
      },
      onWatchEnding: (variantId, hardMode = false) => {
        const returnToVictory = this.screen === 'victory';
        this.selectedVariant = variantId;
        this.playEndingCutscene(variantId, hardMode, () => {
          if (returnToVictory && this.player && this.floor) {
            this.screen = 'victory';
            this.overlay.showEndScreen(true, this.player, this.floor, this.kills, this.rng.seedString);
          } else {
            this.screen = 'title';
            this.sound.setMusicMuffled(false);
            this.syncDynamicMusic(false);
            this.overlay.showTitleScreen(undefined, this.selectedVariant, 'select');
          }
        });
      },
      onPreviewVariant: (variantId) => {
        this.sound.unlock();
        this.sound.playUiClick();
        this.selectedVariant = variantId;
        this.setupRunState(undefined, variantId);
      },
      onResumeFromModal: () => {
        this.sound.setMusicMuffled(false);
        this.input.clearTransient();
        this.canvas.focus();
        this.autosaveRun();
      },
      onWheelChanged: () => {
        this.sound.playWheelSwap();
        this.autosaveRun();
      },
      onSettingsChanged: (next) => {
        this.applySettings(next, true);
      },
      onTestSfx: () => {
        this.sound.unlock();
        this.sound.playPickup(true);
      },
      onUiClick: () => {
        this.sound.unlock();
        this.sound.playUiClick();
      },
      onToggleMusic: () => this.sound.toggleMusic(),
      onToggleMute: () => this.sound.toggleMute(),
      onRestartRun: () => {
        this.startNewRun(this.rng.seedString, this.player.variantId, false, this.hardMode);
      },
      onReturnToTitle: () => {
        this.introCutscene = null;
        this.endingCutscene = null;
        if (this.screen === 'playing') {
          this.autosaveRun();
        }
        if (this.screen === 'music_studio' && window.location.search.includes('showcase=music')) {
          window.history.replaceState({}, '', window.location.pathname);
        }
        this.screen = 'title';
        this.sound.setMusicMuffled(false);
        this.syncDynamicMusic(false);
        this.overlay.showTitleScreen(undefined, this.selectedVariant, 'main');
      },
      onOpenMusicStudio: () => {
        this.screen = 'music_studio';
        this.sound.setMusicMuffled(false);
        this.overlay.showMusicStudio(this.sound.getTrackId());
      },
      onStudioSelectTrack: (trackId, inCombat) => {
        this.sound.unlock();
        this.sound.applyVolumes(this.settings.masterVolume, this.settings.musicVolume, this.settings.sfxVolume);
        this.sound.setMusicPreview(trackId, inCombat);
      },
      onStudioJumpSection: (sectionIndex) => {
        this.sound.jumpToMusicSection(sectionIndex);
      },
      onStudioRestart: () => {
        this.sound.restartMusic();
      },
      onStudioTogglePlay: () => this.sound.toggleMusic(),
      getMusicPlaybackInfo: () => this.sound.getMusicPlaybackInfo(),
      getComposedSections: (trackId) => this.sound.getComposedSections(trackId),
      isComposedTrack: (trackId) => this.sound.isComposedTrack(trackId),
      getAudioStatus: () => ({
        muted: this.sound.isMuted(),
        musicEnabled: this.sound.isMusicEnabled(),
        trackTitle: this.sound.getTrackTitle(),
      }),
      getGamepadInfo: () => this.input.getConnectedGamepadInfo(),
      onTestRumble: () => this.input.triggerRumble(220, 0.55, 0.8, true),
      onRebindStateChanged: (listening) => this.input.setRebindListening(listening),
    });

    // Unlock Web Audio cleanly on the very first user gesture so Title Dungeon-Synth breathes immediately!
    const unlockOnce = () => {
      this.sound.unlock();
      this.sound.applyVolumes(this.settings.masterVolume, this.settings.musicVolume, this.settings.sfxVolume);
      if (this.screen !== 'music_studio') {
        this.syncDynamicMusic(false);
      }
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
    window.addEventListener('pointerdown', unlockOnce);
    window.addEventListener('keydown', unlockOnce);

    // Autosave active expedition immediately if the player closes or refreshes the browser tab!
    const flushAutosave = () => {
      this.autosaveRun();
    };
    window.addEventListener('pagehide', flushAutosave);
    window.addEventListener('beforeunload', flushAutosave);

    // Clicking directly on [ESC] SKIP during Intro Cutscene OR HUD Ocular Wheel / Menu pill during play!
    this.canvas.addEventListener('mousedown', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const vx = ((e.clientX - rect.left) / rect.width) * VIRTUAL_W;
      const vy = ((e.clientY - rect.top) / rect.height) * VIRTUAL_H;
      if (this.screen === 'intro' && this.introCutscene) {
        if (vx >= VIRTUAL_W - 105 && vy <= 36) {
          this.introCutscene.skip();
        }
        return;
      }
      if (this.screen === 'ending' && this.endingCutscene) {
        if (vx >= VIRTUAL_W - 105 && vy <= 36) {
          this.endingCutscene.skip();
        }
        return;
      }
      if (this.screen !== 'playing' || this.overlay.isAnyModalOpen()) return;
      this.sound.unlock();
      if (dist(vx, vy, 42, VIRTUAL_H - 44) <= 36) {
        this.input.clearTransient();
        this.sound.playUiClick();
        this.sound.setMusicMuffled(true);
        this.overlay.openWheel(this.player, this.floor);
      } else if (vx >= 5 && vx <= 63 && vy >= 39 && vy <= 53) {
        this.input.clearTransient();
        this.sound.playUiClick();
        this.sound.setMusicMuffled(true);
        this.overlay.openPauseMenu(this.player, this.floor, this.kills, this.rng.seedString);
      }
    });

    // Capture-phase ESC handler skips Intro Cutscene cleanly before InputManager can queue Pause!
    window.addEventListener(
      'keydown',
      (e) => {
        if (this.screen === 'intro' && this.introCutscene && e.code === 'Escape') {
          e.preventDefault();
          e.stopImmediatePropagation();
          this.introSkipPauseGuard = 0.25;
          this.introCutscene.skip();
          return;
        }
        if (this.screen === 'ending' && this.endingCutscene && e.code === 'Escape') {
          e.preventDefault();
          e.stopImmediatePropagation();
          this.endingCutscene.skip();
          return;
        }
        const [wPrim, wSec] = this.settings.keybinds.wheel;
        if ((e.code === wPrim || (wSec !== null && e.code === wSec)) && this.overlay.isWheelOpen()) {
          e.preventDefault();
          this.overlay.closeWheel();
        }
      },
      true,
    );

    // Initialize a live background scene for the Title Screen (or launch ?test=audit / ?showcase=... directly!)
    this.setupRunState();
    const urlParams = new URLSearchParams(window.location.search);
    const initialTest = urlParams.get('test');
    const initialShowcase = urlParams.get('showcase');
    if (initialTest === 'audit') {
      this.screen = 'title';
      void import('./test/auditHarness').then(({ renderAuditDashboard }) => {
        renderAuditDashboard(overlayRoot, () => {
          this.screen = 'title';
          this.sound.setMusicMuffled(false);
          this.syncDynamicMusic(false);
          this.overlay.showTitleScreen(undefined, this.selectedVariant, 'main');
        });
      });
    } else if (initialShowcase === 'intro') {
      this.playIntroCutscene(this.selectedVariant, () => this.launchGameplayRun(undefined, this.selectedVariant));
    } else if (initialShowcase === 'ending') {
      const hardEnd = urlParams.get('hard') === '1' || urlParams.get('hard') === 'true';
      this.playEndingCutscene(this.selectedVariant, hardEnd, () => {
        this.screen = 'victory';
        this.floor.hardMode = hardEnd;
        this.overlay.showEndScreen(true, this.player, this.floor, this.kills, this.rng.seedString);
      });
    } else if (initialShowcase === 'select') {
      this.screen = 'title';
      this.overlay.showTitleScreen(undefined, this.selectedVariant, 'select');
    } else if (initialShowcase === 'press_cover' || initialShowcase === 'press_banner') {
      this.screen = 'title';
      this.overlay.showPressAsset(initialShowcase === 'press_cover' ? 'cover' : 'banner');
    } else if (
      initialShowcase === 'v2_beholder' ||
      initialShowcase === 'v3_dash' ||
      initialShowcase === 'v3_bestiary1' ||
      initialShowcase === 'v3_bestiary2' ||
      initialShowcase === 'v3_eyeswap' ||
      initialShowcase === 'npcs' ||
      initialShowcase === 'casino' ||
      initialShowcase === 'arcade' ||
      initialShowcase === 'treasury' ||
      initialShowcase === 'guildhall' ||
      initialShowcase === 'aldric' ||
      initialShowcase === 'mindflayer' ||
      initialShowcase === 'xyrath' ||
      initialShowcase === 'pact' ||
      initialShowcase === 'v41_phase2' ||
      initialShowcase === 'v41_phase3_vault' ||
      initialShowcase === 'v41_phase3_combat' ||
      initialShowcase === 'touch'
    ) {
      if (initialShowcase === 'touch') {
        this.settings = { ...this.settings, touch: { ...this.settings.touch, mode: 'on' } };
        this.applySettings(this.settings, false);
      }
      this.launchGameplayRun(undefined, this.selectedVariant);
    } else if (
      initialShowcase === 'options_audio' ||
      initialShowcase === 'options_keys' ||
      initialShowcase === 'options_gamepad'
    ) {
      this.screen = 'title';
      this.overlay.showTitleScreen(undefined, this.selectedVariant, 'main');
      this.overlay.openOptionsMenu(
        false,
        initialShowcase === 'options_keys'
          ? 'keyboard'
          : initialShowcase === 'options_gamepad'
            ? 'gamepad'
            : 'audio_video',
      );
    } else if (initialShowcase === 'codex') {
      this.screen = 'title';
      this.overlay.showTitleScreen(undefined, this.selectedVariant, 'main');
      this.overlay.openCodex('eyes', false);
    } else if (initialShowcase === 'wheel') {
      this.launchGameplayRun(undefined, this.selectedVariant);
      // Populate rich sample build so Ocular Wheel & Floating Tooltips showcase Synergies, Relics & Scroll!
      acquireEye(this.player, 'cinder');
      acquireEye(this.player, 'rime');
      acquireEye(this.player, 'tempest');
      acquireRelic(this.player, 'third_eye_crown');
      acquireRelic(this.player, 'twin_linked_nerve');
      acquireRelic(this.player, 'vampiric_fangs');
      this.player.heldScroll = 'scroll_all_seeing';
      this.overlay.openWheel(this.player, this.floor);
    } else if (initialShowcase === 'pause') {
      this.launchGameplayRun(undefined, this.selectedVariant);
      acquireEye(this.player, 'cinder');
      acquireEye(this.player, 'rime');
      acquireRelic(this.player, 'third_eye_crown');
      acquireRelic(this.player, 'vampiric_fangs');
      this.player.heldScroll = 'scroll_all_seeing';
      this.overlay.openPauseMenu(this.player, this.floor, 14, this.rng.seedString);
    } else if (initialShowcase === 'music') {
      const trackParam = new URLSearchParams(window.location.search).get('track') as MusicTrackId | null;
      const startTrack = trackParam ?? 'title';
      this.screen = 'music_studio';
      this.sound.setMusicState(startTrack, false, 'normal', false);
      this.overlay.showMusicStudio(startTrack);
    } else {
      this.screen = 'title';
      this.overlay.showTitleScreen(undefined, this.selectedVariant, 'main');
    }

    this.lastFrameTime = performance.now();
    requestAnimationFrame(this.loop);
  }

  private applySettings(next: GameSettings, persist: boolean): void {
    this.settings = cloneSettings(next);
    if (persist) saveSettings(this.settings);
    this.input.applyControlSettings(this.settings.keybinds, this.settings.gamepad);
    this.touchControls.setSettings(this.settings.touch);
    this.sound.setAudioQuality(this.settings.audioQuality);
    this.sound.applyVolumes(this.settings.masterVolume, this.settings.musicVolume, this.settings.sfxVolume);
    const gfxMode = resolveGraphicsQuality(this.settings.graphicsQuality);
    this.particles.setPerformanceMode(gfxMode);
    this.renderer.setPerformanceMode(gfxMode);
    this.stageShell.classList.toggle('crt-enabled', this.settings.crtScanlines);
  }

  private setupRunState(seed?: string, variantOverride?: BeholderVariantId, hardModeOverride?: boolean): void {
    progression.setTrackingEnabled(false);
    try {
      this.setupRunStateInner(seed, variantOverride, hardModeOverride);
    } finally {
      progression.setTrackingEnabled(true);
    }
  }

  private setupRunStateInner(seed?: string, variantOverride?: BeholderVariantId, hardModeOverride?: boolean): void {
    const params = new URLSearchParams(window.location.search);
    const showcase = params.get('showcase');
    const hardParam = params.get('hard') === '1' || params.get('hard') === 'true';
    this.hardMode = hardModeOverride !== undefined ? hardModeOverride : hardParam;
    const variantParam = params.get('variant') as BeholderVariantId | null;
    if (variantOverride) {
      this.selectedVariant = variantOverride;
    } else if (
      variantParam &&
      [
        'oculus',
        'cindermaw',
        'oracle',
        'prism_weaver',
        'specter',
        'chronarch',
        'mimic_maw',
        'mycelia',
        'unblinking',
      ].includes(variantParam)
    ) {
      this.selectedVariant = variantParam;
    }

    this.rng = new SeededRNG(seed);
    this.player = createInitialPlayer(this.selectedVariant);
    this.lootPool = {
      seenEyes: new Set(
        this.player.slots.filter((s): s is NonNullable<typeof s> => s !== null).map((s) => s.id),
      ),
      seenRelics: new Set(this.player.relicIds),
      seenLenses: new Set([this.player.centralLens]),
    };

    const bossMatch = showcase?.match(/^boss([1-8])$/);
    const floorMatch = showcase?.match(/^floor([1-8])$/);
    const explicitFloor = params.get('floor') ? Number(params.get('floor')) : NaN;
    const startFloorParam = bossMatch
      ? Number(bossMatch[1])
      : floorMatch
        ? Number(floorMatch[1])
        : !Number.isNaN(explicitFloor)
          ? explicitFloor
          : showcase === 'party'
            ? 7
            : 1;
    const startFloor =
      Number.isInteger(startFloorParam) && startFloorParam >= 1 && startFloorParam <= MAX_FLOOR_LEVEL
        ? startFloorParam
        : 1;

    this.tentacles = createTentacleRigs(this.player.x, this.player.y);
    this.floor = generateFloor(startFloor, this.rng, this.lootPool, this.hardMode);
    this.currentRoom = this.floor.rooms.get(roomKey(this.floor.currentGx, this.floor.currentGy))!;
    this.pactRoom = null;
    this.inPactRoom = false;
    this.floorTransition = null;

    // Optional live showcase modes (?showcase=items | enemies | boss1..boss4) for visual QA
    if (showcase === 'items') {
      acquireEye(this.player, 'cinder');
      acquireEye(this.player, 'rime');
      acquireRelic(this.player, 'third_eye_crown');
      acquireRelic(this.player, 'vampiric_fangs');
      acquireRelic(this.player, 'cursed_monocle');
      this.player.teeth = 24;
      this.player.boneArmor = 1;
      // Clear corner urns in showcase gallery for clean presentation
      this.currentRoom.tiles[1][1] = 'floor';
      this.currentRoom.tiles[1][11] = 'floor';
      this.currentRoom.tiles[5][1] = 'floor';
      this.currentRoom.tiles[5][11] = 'floor';
      this.currentRoom.type = 'combat';
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      this.currentRoom.pedestals.push(
        makePedestal(cx - 144, cy - 40, 'eye', 'void'),
        makePedestal(cx - 48, cy - 40, 'relic', 'split_cornea'),
        makePedestal(cx + 48, cy - 40, 'relic', 'homing_iris', 10),
        makePedestal(cx + 144, cy - 40, 'lens', 'prism', undefined, 2),
      );
      this.currentRoom.pickups.push(
        makePickup('red_heart', cx - 125, cy + 54),
        makePickup('astral_heart', cx - 75, cy + 54),
        makePickup('bone_armor', cx - 25, cy + 54),
        makePickup('tooth_pile', cx + 25, cy + 54),
        makePickup('key', cx + 75, cy + 54),
        makePickup('bomb', cx + 125, cy + 54),
      );
    } else if (showcase === 'enemies') {
      // Live Bestiary Skirmish Arena with all 8 redesigned 1:1 enemy archetypes & 5 Eye Rays!
      acquireEye(this.player, 'cinder');
      acquireEye(this.player, 'rime');
      acquireEye(this.player, 'tempest');
      acquireEye(this.player, 'sovereign');
      this.player.astralHp = 6;
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      this.player.x = cx - 120;
      this.player.y = cy;
      snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
      this.currentRoom.cleared = false;
      this.currentRoom.enemies = [
        spawnEnemy('crawler', cx + 30, cy - 60, 1, undefined, this.rng),
        spawnEnemy('cultist', cx + 95, cy - 60, 1, undefined, this.rng),
        spawnEnemy('slime', cx + 150, cy - 55, 1, undefined, this.rng),
        spawnEnemy('bat', cx + 40, cy + 5, 1, undefined, this.rng),
        spawnEnemy('myconid', cx + 100, cy + 10, 2, undefined, this.rng),
        spawnEnemy('knight', cx + 155, cy + 10, 2, undefined, this.rng),
        spawnEnemy('gazer', cx + 55, cy + 65, 3, undefined, this.rng),
        spawnEnemy('warlock', cx + 135, cy + 65, 3, undefined, this.rng),
      ];
      syncRoomDoorStates(this.currentRoom, this.floor.rooms);
    } else if (bossMatch) {
      // Direct Boss Encounter Arena (?showcase=boss1..boss4) with stacked Beholder build!
      const bNum = Number(bossMatch[1]);
      acquireEye(this.player, 'cinder');
      acquireEye(this.player, 'rime');
      acquireEye(this.player, 'tempest');
      acquireEye(this.player, 'void');
      acquireEye(this.player, 'sovereign');
      this.player.astralHp = 6;
      this.player.boneArmor = 2;
      const bossRoom = this.floor.rooms.get(roomKey(this.floor.bossGx, this.floor.bossGy))!;
      this.floor.currentGx = bossRoom.gx;
      this.floor.currentGy = bossRoom.gy;
      this.currentRoom = bossRoom;
      bossRoom.visited = true;
      this.player.x = ROOM_OFFSET_X + 64;
      this.player.y = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
      if (bossRoom.enemies.length === 0) {
        const info = FLOOR_BOSSES[bNum];
        bossRoom.enemies.push(
          spawnEnemy(info.kind, ROOM_OFFSET_X + ROOM_INNER_W / 2 + 40, ROOM_OFFSET_Y + ROOM_INNER_H / 2, bNum, undefined, this.rng),
        );
      }
      syncRoomDoorStates(bossRoom, this.floor.rooms);
    } else if (showcase === 'beholder') {
      // Full 8-Stalk & Relic-Mutated Beholder Showcase (?showcase=beholder)
      acquireEye(this.player, 'cinder');
      acquireEye(this.player, 'rime');
      acquireEye(this.player, 'bile');
      acquireEye(this.player, 'tempest');
      acquireEye(this.player, 'void');
      acquireEye(this.player, 'ossuary');
      acquireEye(this.player, 'sovereign');
      acquireRelic(this.player, 'third_eye_crown');
      acquireRelic(this.player, 'vampiric_fangs');
      acquireRelic(this.player, 'cursed_monocle');
      acquireRelic(this.player, 'aether_float');
      acquireRelic(this.player, 'bone_carapace_plate');
      acquireRelic(this.player, 'polyp_stalk');
      // Add two target slimes across the room to test firing & aiming
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      this.player.x = cx - 60;
      this.player.y = cy;
      snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
      this.currentRoom.cleared = false;
      this.currentRoom.enemies = [
        spawnEnemy('slime', cx + 110, cy - 35, 1, undefined, this.rng),
        spawnEnemy('knight', cx + 110, cy + 35, 2, undefined, this.rng),
      ];
      syncRoomDoorStates(this.currentRoom, this.floor.rooms);
    } else if (showcase === 'altar') {
      // Showcase Altar of Grafting room with Teeth & Scroll!
      acquireEye(this.player, 'cinder');
      acquireEye(this.player, 'rime');
      this.player.teeth = 24;
      this.player.heldScroll = 'scroll_all_seeing';
      const altarRoom = Array.from(this.floor.rooms.values()).find((r) => r.type === 'altar');
      if (altarRoom) {
        this.floor.currentGx = altarRoom.gx;
        this.floor.currentGy = altarRoom.gy;
        this.currentRoom = altarRoom;
        altarRoom.visited = true;
        this.player.x = ROOM_OFFSET_X + ROOM_INNER_W / 2;
        this.player.y = ROOM_OFFSET_Y + ROOM_INNER_H - 36;
        snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
        syncRoomDoorStates(altarRoom, this.floor.rooms);
      }
    } else if (showcase === 'arena') {
      // Showcase Gaze Challenge Arena room!
      acquireEye(this.player, 'cinder');
      acquireEye(this.player, 'rime');
      acquireEye(this.player, 'tempest');
      this.player.heldScroll = 'scroll_stone';
      this.player.astralHp = 4;
      const arenaRoom = Array.from(this.floor.rooms.values()).find((r) => r.type === 'arena');
      if (arenaRoom) {
        this.floor.currentGx = arenaRoom.gx;
        this.floor.currentGy = arenaRoom.gy;
        this.currentRoom = arenaRoom;
        arenaRoom.visited = true;
        this.player.x = ROOM_OFFSET_X + ROOM_INNER_W / 2;
        this.player.y = ROOM_OFFSET_Y + ROOM_INNER_H - 36;
        snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
        syncRoomDoorStates(arenaRoom, this.floor.rooms);
      }
    } else if (showcase === 'hazards') {
      // Interactive Hazards & Scrolls Sandbox: Powder Kegs, Toggle Spikes, Eye Turrets & Scrolls!
      acquireEye(this.player, 'sovereign');
      acquireEye(this.player, 'rime');
      this.player.heldScroll = 'scroll_transmute';
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      this.currentRoom.tiles[2][5] = 'barrel';
      this.currentRoom.tiles[2][6] = 'barrel';
      this.currentRoom.tiles[4][6] = 'barrel';
      this.currentRoom.tiles[3][8] = 'toggle_spikes';
      this.currentRoom.tiles[3][9] = 'toggle_spikes';
      this.currentRoom.tiles[2][10] = 'turret';
      this.currentRoom.tiles[4][10] = 'turret';
      this.currentRoom.pickups.push(
        makePickup('scroll', cx - 130, cy + 54, 0, 0, undefined, 'scroll_all_seeing'),
        makePickup('scroll', cx - 32, cy + 54, 0, 0, undefined, 'scroll_pack'),
      );
      this.currentRoom.cleared = false;
      this.currentRoom.enemies = [
        spawnEnemy('crawler', cx + 48, cy - 30, 1, undefined, this.rng),
        spawnEnemy('slime', cx + 80, cy + 40, 1, undefined, this.rng),
      ];
      this.player.x = cx - 120;
      this.player.y = cy;
      snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
      syncRoomDoorStates(this.currentRoom, this.floor.rooms);
    } else if (showcase === 'new_eyes') {
      // Showcase all 4 NEW Eye Rays (Enthrallment, Leech, Hive, Mirror) + all 4 Elite Champions!
      acquireEye(this.player, 'enthrall');
      acquireEye(this.player, 'hive');
      acquireEye(this.player, 'leech');
      acquireEye(this.player, 'mirror');
      this.player.astralHp = 6;
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      this.player.x = cx - 120;
      this.player.y = cy;
      snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
      this.currentRoom.cleared = false;
      this.currentRoom.enemies = [
        spawnEnemy('crawler', cx + 40, cy - 55, 2, 'crimson', this.rng),
        spawnEnemy('cultist', cx + 115, cy - 45, 2, 'swift', this.rng),
        spawnEnemy('slime', cx + 55, cy + 45, 2, 'arcane', this.rng),
        spawnEnemy('knight', cx + 130, cy + 45, 2, 'gilded', this.rng),
      ];
      syncRoomDoorStates(this.currentRoom, this.floor.rooms);
    } else if (showcase === 'v2_eyes') {
      // Showcase 8 of the 10 NEW v2.0 Eye Stalks + linked synergies in live combat (?showcase=v2_eyes)
      const v2Ids = ['midas', 'parasite', 'spore', 'cinder_mine', 'prism_lance', 'echo_orb', 'vortex_chain', 'abyss_maw'] as const;
      for (let i = 0; i < 8; i++) {
        this.player.slots[i] = createEquippedEye(v2Ids[i], 2);
      }
      this.player.synergies = evaluateSynergies(this.player.slots, this.player.crossWheelSynergies);
      this.player.astralHp = 6;
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      this.currentRoom.pedestals.push(
        makePedestal(cx - 110, cy - 58, 'eye', 'quasar'),
        makePedestal(cx - 50, cy - 58, 'eye', 'seraph'),
      );
      this.player.x = cx - 125;
      this.player.y = cy + 12;
      snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
      this.currentRoom.cleared = false;
      this.currentRoom.enemies = [
        spawnEnemy('knight', cx + 45, cy - 40, 2, 'none', this.rng),
        spawnEnemy('cultist', cx + 115, cy - 45, 2, 'none', this.rng),
        spawnEnemy('myconid', cx + 70, cy + 18, 2, 'none', this.rng),
        spawnEnemy('crawler', cx + 45, cy + 56, 2, 'none', this.rng),
        spawnEnemy('warlock', cx + 130, cy + 45, 3, 'none', this.rng),
      ];
      syncRoomDoorStates(this.currentRoom, this.floor.rooms);
    } else if (showcase === 'arsenal') {
      // Showcase all 8 BRAND-NEW Eye Rays + 4 linked Synergies in live combat (?showcase=arsenal)
      const arsenalIds = ['nova', 'halo', 'mortar', 'gravity', 'chronos', 'wraith', 'hex', 'thorn'] as const;
      for (let i = 0; i < 8; i++) {
        this.player.slots[i] = createEquippedEye(arsenalIds[i], 2);
      }
      this.player.synergies = evaluateSynergies(this.player.slots, this.player.crossWheelSynergies);
      this.player.astralHp = 6;
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      this.currentRoom.tiles[2][6] = 'rock';
      this.currentRoom.tiles[4][6] = 'rock';
      this.currentRoom.tiles[3][8] = 'urn';
      this.player.x = cx - 125;
      this.player.y = cy;
      snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
      this.currentRoom.cleared = false;
      this.currentRoom.enemies = [
        spawnEnemy('knight', cx + 45, cy - 45, 2, 'none', this.rng),
        spawnEnemy('cultist', cx + 120, cy - 55, 2, 'none', this.rng),
        spawnEnemy('myconid', cx + 70, cy + 15, 2, 'none', this.rng),
        spawnEnemy('crawler', cx + 40, cy + 60, 2, 'swift', this.rng),
        spawnEnemy('warlock', cx + 135, cy + 50, 3, 'none', this.rng),
      ];
      syncRoomDoorStates(this.currentRoom, this.floor.rooms);
    } else if (showcase === 'floor1') {
      // Showcase Upgraded Depth I: The Inked Catacombs (Sarcophagi, Braziers, Bone Archers & Grave Wisps!)
      acquireEye(this.player, 'nova');
      acquireEye(this.player, 'wraith');
      this.player.astralHp = 4;
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      this.currentRoom.tiles[1][3] = 'sarcophagus';
      this.currentRoom.tiles[1][9] = 'sarcophagus';
      this.currentRoom.tiles[5][3] = 'sarcophagus';
      this.currentRoom.tiles[5][9] = 'sarcophagus';
      this.currentRoom.tiles[2][5] = 'brazier';
      this.currentRoom.tiles[4][7] = 'brazier';
      this.currentRoom.sarcophagusTimer = 2.6;
      this.player.x = cx - 125;
      this.player.y = cy;
      snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
      this.currentRoom.cleared = false;
      this.currentRoom.enemies = [
        spawnEnemy('bone_archer', cx + 115, cy - 45, 1, 'none', this.rng),
        spawnEnemy('bone_archer', cx + 115, cy + 45, 1, 'none', this.rng),
        spawnEnemy('grave_wisp', cx + 55, cy - 15, 1, 'none', this.rng),
        spawnEnemy('crawler', cx + 45, cy + 25, 1, 'none', this.rng),
      ];
      syncRoomDoorStates(this.currentRoom, this.floor.rooms);
    } else if (showcase === 'floor2') {
      // Showcase Upgraded Depth II: The Sunken Cisterns (Current Channels, Ooze Grates, Waterfalls, Mire Lurkers & Shellbacks!)
      acquireEye(this.player, 'bile');
      acquireEye(this.player, 'sovereign');
      acquireEye(this.player, 'nova');
      this.player.astralHp = 6;
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      for (let c = 2; c <= 10; c++) {
        this.currentRoom.tiles[1][c] = 'water_e';
        this.currentRoom.tiles[5][c] = 'water_w';
      }
      this.currentRoom.tiles[0][1] = 'pit';
      this.currentRoom.tiles[0][11] = 'pit';
      this.currentRoom.tiles[2][6] = 'slime_vent';
      this.currentRoom.tiles[4][6] = 'slime_vent';
      this.currentRoom.tiles[3][3] = 'pillar';
      this.currentRoom.tiles[3][9] = 'pillar';
      this.currentRoom.tiles[2][4] = 'urn';
      this.currentRoom.tiles[4][8] = 'urn';
      this.currentRoom.slimeVentTimer = 1.6;
      this.player.x = cx - 135;
      this.player.y = cy;
      snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
      this.currentRoom.cleared = false;
      this.currentRoom.enemies = [
        spawnEnemy('mire_lurker', cx + 80, cy - 55, 2, 'none', this.rng),
        spawnEnemy('mire_lurker', cx + 125, cy + 50, 2, 'none', this.rng),
        spawnEnemy('shellback', cx + 55, cy + 12, 2, 'none', this.rng),
        spawnEnemy('shellback', cx + 120, cy - 18, 2, 'none', this.rng),
        spawnEnemy('slime', cx + 30, cy - 52, 2, 'none', this.rng),
      ];
      syncRoomDoorStates(this.currentRoom, this.floor.rooms);
    } else if (showcase === 'floor3') {
      // Showcase Upgraded Depth III: Alchemist's Crucible (Paired Conduit Plates, Volatile Flasks, Flask Alchemists & Brass Automatons!)
      acquireEye(this.player, 'mortar');
      acquireEye(this.player, 'tempest');
      acquireEye(this.player, 'cinder');
      this.player.astralHp = 6;
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      this.currentRoom.tiles[1][2] = 'conduit_plate';
      this.currentRoom.tiles[1][10] = 'conduit_plate';
      this.currentRoom.tiles[5][2] = 'conduit_plate';
      this.currentRoom.tiles[5][10] = 'conduit_plate';
      this.currentRoom.tiles[2][5] = 'urn';
      this.currentRoom.tiles[4][5] = 'urn';
      this.currentRoom.tiles[2][8] = 'barrel';
      this.currentRoom.tiles[4][8] = 'barrel';
      this.currentRoom.tiles[3][4] = 'pillar';
      this.currentRoom.tiles[3][9] = 'pillar';
      this.currentRoom.hazardClock = 1.5; // Right at charging -> active electric tether transition!
      this.player.x = cx - 135;
      this.player.y = cy;
      snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
      this.currentRoom.cleared = false;
      this.currentRoom.enemies = [
        spawnEnemy('alchemist', cx + 95, cy - 55, 3, 'none', this.rng),
        spawnEnemy('alchemist', cx + 115, cy + 52, 3, 'none', this.rng),
        spawnEnemy('automaton', cx + 55, cy - 12, 3, 'none', this.rng),
        spawnEnemy('automaton', cx + 120, cy + 12, 3, 'none', this.rng),
        spawnEnemy('gazer', cx + 38, cy + 55, 3, 'none', this.rng),
      ];
      syncRoomDoorStates(this.currentRoom, this.floor.rooms);
    } else if (showcase === 'floor4') {
      // Showcase Brand-New Depth IV: The Ashen Forge (Molten Slag Rivers, Magma Vents, Cinder Gargoyles, Slag Juggernaut & Censer-Priests!)
      acquireEye(this.player, 'rime');
      acquireEye(this.player, 'sovereign');
      acquireEye(this.player, 'chronos');
      this.player.astralHp = 6;
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      this.currentRoom.tiles[0][3] = 'pit';
      this.currentRoom.tiles[1][3] = 'pit';
      this.currentRoom.tiles[5][3] = 'pit';
      this.currentRoom.tiles[6][3] = 'pit';
      this.currentRoom.tiles[0][9] = 'pit';
      this.currentRoom.tiles[1][9] = 'pit';
      this.currentRoom.tiles[5][9] = 'pit';
      this.currentRoom.tiles[6][9] = 'pit';
      this.currentRoom.tiles[1][5] = 'lava_vent';
      this.currentRoom.tiles[1][7] = 'lava_vent';
      this.currentRoom.tiles[5][5] = 'lava_vent';
      this.currentRoom.tiles[5][7] = 'lava_vent';
      this.currentRoom.tiles[2][6] = 'urn';
      this.currentRoom.tiles[4][6] = 'urn';
      this.currentRoom.tiles[3][4] = 'barrel';
      this.currentRoom.tiles[3][8] = 'pillar';
      this.currentRoom.lavaVentTimer = 1.4;
      this.player.x = cx - 140;
      this.player.y = cy;
      snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
      this.currentRoom.cleared = false;
      this.currentRoom.enemies = [
        spawnEnemy('cinder_gargoyle', cx + 65, cy - 55, 4, 'none', this.rng),
        spawnEnemy('cinder_gargoyle', cx + 115, cy + 50, 4, 'none', this.rng),
        spawnEnemy('slag_juggernaut', cx + 52, cy + 4, 4, 'none', this.rng),
        spawnEnemy('censer_priest', cx + 125, cy - 28, 4, 'none', this.rng),
        spawnEnemy('censer_priest', cx + 110, cy + 28, 4, 'none', this.rng),
      ];
      syncRoomDoorStates(this.currentRoom, this.floor.rooms);
    } else if (showcase === 'floor5') {
      // Showcase Brand-New Depth V: The Hoarfrost Sanctum (Glacial Ice Rink, Prism Pillars, Frozen Reliquaries, Rime Specters, Glacier Sentinel & Frost Weavers!)
      acquireEye(this.player, 'mirror');
      acquireEye(this.player, 'cinder');
      acquireEye(this.player, 'sovereign');
      this.player.astralHp = 6;
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      for (let r = 1; r <= 5; r++) {
        for (let c = 3; c <= 9; c++) {
          this.currentRoom.tiles[r][c] = 'ice_floor';
        }
      }
      this.currentRoom.tiles[2][4] = 'prism_pillar';
      this.currentRoom.tiles[4][4] = 'prism_pillar';
      this.currentRoom.tiles[2][8] = 'prism_pillar';
      this.currentRoom.tiles[4][8] = 'prism_pillar';
      this.currentRoom.tiles[1][2] = 'urn';
      this.currentRoom.tiles[5][2] = 'urn';
      this.currentRoom.tiles[1][10] = 'urn';
      this.currentRoom.tiles[5][10] = 'urn';
      this.currentRoom.tiles[0][1] = 'pit';
      this.currentRoom.tiles[0][11] = 'pit';
      this.player.x = cx - 140;
      this.player.y = cy;
      snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
      this.currentRoom.cleared = false;
      this.currentRoom.enemies = [
        spawnEnemy('rime_specter', cx + 75, cy - 58, 5, 'none', this.rng),
        spawnEnemy('rime_specter', cx + 125, cy + 54, 5, 'none', this.rng),
        spawnEnemy('glacier_sentinel', cx + 48, cy, 5, 'none', this.rng),
        spawnEnemy('frost_weaver', cx + 128, cy - 26, 5, 'none', this.rng),
        spawnEnemy('frost_weaver', cx + 115, cy + 28, 5, 'none', this.rng),
      ];
      syncRoomDoorStates(this.currentRoom, this.floor.rooms);
    } else if (showcase === 'floor6') {
      // Showcase Brand-New Depth VI: The Mycelial Abyss (Creeping Mycelium, Volatile Spore Bulbs, Spore Husks, Mind-Leech Maws & Mycelial Shaman!)
      acquireEye(this.player, 'cinder');
      acquireEye(this.player, 'bile');
      acquireEye(this.player, 'gravity');
      acquireEye(this.player, 'sovereign');
      this.player.astralHp = 6;
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      for (const [mr, mc] of [
        [2, 5], [2, 6], [2, 7], [2, 8],
        [3, 5], [3, 6], [3, 7], [3, 8],
        [4, 5], [4, 6], [4, 7], [4, 8],
      ]) {
        this.currentRoom.tiles[mr][mc] = 'mycelium';
      }
      this.currentRoom.tiles[1][4] = 'spore_bulb';
      this.currentRoom.tiles[5][4] = 'spore_bulb';
      this.currentRoom.tiles[1][8] = 'spore_bulb';
      this.currentRoom.tiles[5][8] = 'spore_bulb';
      this.currentRoom.tiles[2][10] = 'urn';
      this.currentRoom.tiles[4][10] = 'urn';
      this.currentRoom.tiles[0][2] = 'pit';
      this.currentRoom.tiles[0][10] = 'pit';
      this.player.x = cx - 140;
      this.player.y = cy;
      snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
      this.currentRoom.cleared = false;
      this.currentRoom.enemies = [
        spawnEnemy('spore_husk', cx + 38, cy - 32, 6, 'none', this.rng),
        spawnEnemy('spore_husk', cx + 48, cy + 36, 6, 'none', this.rng),
        spawnEnemy('mind_leech', cx + 78, cy - 52, 6, 'none', this.rng),
        spawnEnemy('mind_leech', cx + 92, cy + 54, 6, 'none', this.rng),
        spawnEnemy('fungal_shaman', cx + 132, cy, 6, 'none', this.rng),
        spawnEnemy('myconid', cx + 96, cy - 8, 6, 'none', this.rng),
      ];
      syncRoomDoorStates(this.currentRoom, this.floor.rooms);
    } else if (showcase === 'floor7') {
      // Showcase Brand-New Depth VII: The Astral Observatory (Starfield Chasms, Paired Warp Sigils, Astral Relay Beacons, Chronomancers, Prismatic Phantoms & Elder Gazers!)
      acquireEye(this.player, 'void');
      acquireEye(this.player, 'mirror');
      acquireEye(this.player, 'chronos');
      acquireEye(this.player, 'halo');
      this.player.astralHp = 6;
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      this.currentRoom.tiles[0][0] = 'pit';
      this.currentRoom.tiles[0][1] = 'pit';
      this.currentRoom.tiles[0][11] = 'pit';
      this.currentRoom.tiles[0][12] = 'pit';
      this.currentRoom.tiles[6][0] = 'pit';
      this.currentRoom.tiles[6][12] = 'pit';
      this.currentRoom.tiles[1][2] = 'warp_sigil';
      this.currentRoom.tiles[1][10] = 'warp_sigil';
      this.currentRoom.tiles[5][2] = 'warp_sigil';
      this.currentRoom.tiles[5][10] = 'warp_sigil';
      this.currentRoom.tiles[2][6] = 'astral_beacon';
      this.currentRoom.tiles[4][6] = 'astral_beacon';
      this.currentRoom.tiles[2][9] = 'urn';
      this.currentRoom.tiles[4][9] = 'urn';
      this.currentRoom.hazardClock = 2.0; // Ready to pulse golden relay shock-ring!
      this.player.x = cx - 142;
      this.player.y = cy;
      snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
      this.currentRoom.cleared = false;
      this.currentRoom.enemies = [
        spawnEnemy('chronomancer', cx + 115, cy - 46, 7, 'none', this.rng),
        spawnEnemy('chronomancer', cx + 115, cy + 46, 7, 'none', this.rng),
        spawnEnemy('prismatic_phantom', cx + 56, cy - 44, 7, 'none', this.rng),
        spawnEnemy('prismatic_phantom', cx + 56, cy + 44, 7, 'none', this.rng),
        spawnEnemy('elder_gazer', cx + 92, cy, 7, 'none', this.rng),
      ];
      syncRoomDoorStates(this.currentRoom, this.floor.rooms);
    } else if (showcase === 'floor8') {
      // Showcase Grand Finale Depth VIII: Throne of the First Eye (Vigilance Obelisks, Tracking Relief Eyes, Tyrant Dread-Knights, Death Kisses & Void Heralds!)
      acquireEye(this.player, 'void');
      acquireEye(this.player, 'nova');
      acquireEye(this.player, 'chronos');
      acquireEye(this.player, 'halo');
      acquireEye(this.player, 'cinder');
      this.player.astralHp = 6;
      this.player.boneArmor = 2;
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      this.currentRoom.tiles[1][4] = 'vigilance_pillar';
      this.currentRoom.tiles[5][4] = 'vigilance_pillar';
      this.currentRoom.tiles[1][9] = 'pillar';
      this.currentRoom.tiles[5][9] = 'pillar';
      this.currentRoom.tiles[2][2] = 'urn';
      this.currentRoom.tiles[4][2] = 'urn';
      this.currentRoom.tiles[2][10] = 'urn';
      this.currentRoom.tiles[4][10] = 'urn';
      this.player.x = cx - 142;
      this.player.y = cy;
      snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
      this.currentRoom.cleared = false;
      this.currentRoom.enemies = [
        spawnEnemy('tyrant_knight', cx + 48, cy - 38, 8, 'none', this.rng),
        spawnEnemy('tyrant_knight', cx + 48, cy + 38, 8, 'none', this.rng),
        spawnEnemy('death_kiss', cx + 92, cy - 52, 8, 'none', this.rng),
        spawnEnemy('death_kiss', cx + 92, cy + 52, 8, 'none', this.rng),
        spawnEnemy('void_herald', cx + 132, cy - 16, 8, 'none', this.rng),
        spawnEnemy('void_herald', cx + 132, cy + 16, 8, 'none', this.rng),
      ];
      syncRoomDoorStates(this.currentRoom, this.floor.rooms);
    } else if (showcase === 'chests') {
      // Locked Chests, Mimic Ambush & Scroll of Metamorphosis QA Chamber (?showcase=chests)
      acquireEye(this.player, 'cinder');
      acquireEye(this.player, 'rime');
      this.player.keys = 3;
      this.player.heldScroll = 'scroll_metamorphosis';
      this.currentRoom.tiles[1][1] = 'floor';
      this.currentRoom.tiles[1][11] = 'floor';
      this.currentRoom.tiles[5][1] = 'floor';
      this.currentRoom.tiles[5][11] = 'floor';
      this.currentRoom.type = 'combat';
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      this.currentRoom.chests = [
        makeChest(cx - 76, cy, 'iron', false, this.rng),
        makeChest(cx, cy, 'gilded', false, this.rng),
        makeChest(cx + 76, cy, 'iron', true, this.rng),
      ];
      this.currentRoom.cleared = true;
      this.currentRoom.clearRewardGiven = true;
      this.player.x = cx;
      this.player.y = cy + 54;
      snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
      syncRoomDoorStates(this.currentRoom, this.floor.rooms);
    } else if (showcase === 'party' || showcase === 'party_entry') {
      // Showcase 4-Hero Adventuring Party Chamber (?showcase=party OR ?showcase=party_entry + optional &floor=1..8!)
      acquireEye(this.player, 'cinder');
      acquireEye(this.player, 'rime');
      acquireEye(this.player, 'tempest');
      acquireEye(this.player, 'sovereign');
      this.player.astralHp = 6;
      this.player.centralCharge = this.player.centralMaxCharge; // Ready to silence Cleric & Wizard with Antimagic Cone!
      let partyRoom = Array.from(this.floor.rooms.values()).find((r) => r.type === 'hero_party');
      if (!partyRoom) {
        // Fallback: turn current chamber into a live Tier-scaled Guild Encounter so ?showcase=party works on any floor/seed!
        partyRoom = this.currentRoom;
        partyRoom.type = 'hero_party';
        partyRoom.cleared = false;
        partyRoom.enemies = [];
        const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
        const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
        const plan = rollHeroPartyPlan(this.floor.level, this.rng);
        const formation: [number, number][] = [
          [cx - 32, cy - 34],
          [cx - 32, cy + 34],
          [cx + 46, cy - 36],
          [cx + 46, cy + 36],
        ];
        partyRoom.heroPartyName = plan.companyName;
        partyRoom.heroPartyLevel = plan.level;
        partyRoom.heroPartyRankTitle = plan.rank.title;
        partyRoom.heroPartyRankColor = plan.rank.color;
        partyRoom.bossName = `LV.${plan.level} ${plan.companyName}`;
        partyRoom.bossSubtitle = `${plan.rank.title} · ${plan.rank.tacticNote}`;
        partyRoom.heroPartyRoster = [];
        for (let i = 0; i < plan.members.length; i++) {
          const kind = plan.members[i];
          const [hx, hy] = formation[i];
          const hero = spawnEnemy(kind, hx, hy, plan.level, undefined, this.rng, this.hardMode);
          partyRoom.enemies.push(hero);
          const meta = HERO_CLASS_META[kind];
          partyRoom.heroPartyRoster.push({
            id: hero.id,
            kind,
            shortTag: meta.shortTag,
            accentColor: meta.accentColor,
            maxHp: hero.maxHp,
          });
        }
        if (plan.rank.rank >= 4) {
          partyRoom.enemies.push(spawnEnemy('guild_banner', cx, cy, plan.level, 'none', this.rng, this.hardMode));
        }
      }
      partyRoom.heroPartyQuip = getHeroPartyIntroQuip(
        this.floor.level,
        this.player.variantId,
        this.player.runPartiesSlain ?? 0,
        this.player.lastSlainCompanyName,
      );
      if (showcase === 'party_entry') {
        // Place player in the cleared neighbor room right outside the Guild Banner Archway!
        const neighborEntry = Array.from(this.floor.rooms.values()).find((r) =>
          Object.values(r.doors).some((d) => d && d.targetGx === partyRoom!.gx && d.targetGy === partyRoom!.gy),
        );
        if (neighborEntry) {
          neighborEntry.cleared = true;
          neighborEntry.enemies = [];
          neighborEntry.visited = true;
          this.floor.currentGx = neighborEntry.gx;
          this.floor.currentGy = neighborEntry.gy;
          this.currentRoom = neighborEntry;
          this.player.x = ROOM_OFFSET_X + ROOM_INNER_W / 2;
          this.player.y = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
          snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
          syncRoomDoorStates(neighborEntry, this.floor.rooms);
        }
      } else {
        this.floor.currentGx = partyRoom.gx;
        this.floor.currentGy = partyRoom.gy;
        this.currentRoom = partyRoom;
        partyRoom.visited = true;
        partyRoom.bossIntroShown = true;
        this.bossIntroTimer = 2.6;
        this.bossIntroName = partyRoom.bossName ?? 'ADVENTURING PARTY';
        this.bossIntroSub = partyRoom.bossSubtitle ?? '';
        this.player.x = ROOM_OFFSET_X + 54;
        this.player.y = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
        snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
        syncRoomDoorStates(partyRoom, this.floor.rooms);
      }
    }

    this.clearRoomTransients();
    if (showcase === 'v2_lenses') {
      // Phase 5 QA Gallery: All 6 NEW Central Eye Lenses on [E] swap pedestals + all 10 NEW Scrolls & Runes!
      acquireEye(this.player, 'midas');
      acquireEye(this.player, 'prism_lance');
      acquireEye(this.player, 'seraph');
      this.player.astralHp = 4;
      this.player.heldScroll = 'scroll_overcharge';
      this.currentRoom.tiles[1][1] = 'floor';
      this.currentRoom.tiles[1][11] = 'floor';
      this.currentRoom.tiles[5][1] = 'floor';
      this.currentRoom.tiles[5][11] = 'floor';
      this.currentRoom.type = 'combat';
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      this.player.x = cx - 150;
      this.player.y = cy;
      snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
      this.currentRoom.pedestals.push(
        makePedestal(cx - 125, cy - 58, 'lens', 'avarice_maw'),
        makePedestal(cx - 75, cy - 58, 'lens', 'bloom_rift'),
        makePedestal(cx - 25, cy - 58, 'lens', 'paradox_collapse'),
        makePedestal(cx + 25, cy - 58, 'lens', 'mirror_clone'),
        makePedestal(cx + 75, cy - 58, 'lens', 'blood_eclipse'),
        makePedestal(cx + 125, cy - 58, 'lens', 'tectonic_gaze'),
      );
      const newScrolls = [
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
      ] as const;
      newScrolls.forEach((sId, idx) => {
        const sx = cx - 135 + (idx % 5) * 68;
        const sy = cy + (idx < 5 ? 36 : 74);
        this.currentRoom.pickups.push(makePickup('scroll', sx, sy, 0, 0, undefined, sId));
      });
      this.currentRoom.tiles[3][8] = 'rock';
      this.currentRoom.cleared = false;
      this.currentRoom.enemies = [
        spawnEnemy('slime', cx + 110, cy - 10, 1, 'none', this.rng),
        spawnEnemy('crawler', cx + 150, cy + 12, 1, 'none', this.rng),
      ];
      syncRoomDoorStates(this.currentRoom, this.floor.rooms);
    } else if (showcase === 'v2_relics') {
      // Phase 6 QA Gallery: Live Twin Orbiters + Shattered Crown + Spectral Cornea + 12 new v2.0 Relic Pedestals!
      acquireEye(this.player, 'prism_lance');
      acquireEye(this.player, 'midas');
      acquireRelic(this.player, 'parasitic_twins');
      acquireRelic(this.player, 'crown_of_xanathos');
      acquireRelic(this.player, 'optic_capacitor');
      acquireRelic(this.player, 'chromatic_lens');
      acquireRelic(this.player, 'spectral_cornea');
      acquireRelic(this.player, 'golden_tooth_crown');
      acquireRelic(this.player, 'crying_ducts');
      this.player.teeth = 30;
      this.currentRoom.tiles[1][1] = 'floor';
      this.currentRoom.tiles[1][11] = 'floor';
      this.currentRoom.tiles[5][1] = 'floor';
      this.currentRoom.tiles[5][11] = 'floor';
      this.currentRoom.type = 'combat';
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      this.player.x = cx - 148;
      this.player.y = cy;
      snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
      const displayRelics = [
        'heavy_lid',
        'adrenaline_optic',
        'skeleton_key_eye',
        'black_powder_sac',
        'scroll_satchel',
        'abyssal_magnet',
        'mirror_shard_cloak',
        'astral_battery',
        'chitin_carapace',
        'sanguine_chalice',
        'glass_cannon_pact',
        'demon_iris_pact',
        'soul_ledger_pact',
      ];
      displayRelics.forEach((rId, idx) => {
        const px = cx - 125 + (idx % 7) * 44;
        const py = cy + (idx < 7 ? -58 : 56);
        const shopPrice = idx === 0 ? 12 : undefined;
        const pactPrice = rId.endsWith('_pact') ? 2 : undefined;
        this.currentRoom.pedestals.push(makePedestal(px, py, 'relic', rId, shopPrice, pactPrice));
      });
      // Solid rock pillar between player and target slime to verify Spectral Cornea phasing!
      this.currentRoom.tiles[3][6] = 'rock';
      this.currentRoom.cleared = false;
      this.currentRoom.enemies = [
        spawnEnemy('slime', cx + 110, cy - 4, 1, 'none', this.rng),
        spawnEnemy('crawler', cx + 146, cy + 10, 1, 'none', this.rng),
      ];
      syncRoomDoorStates(this.currentRoom, this.floor.rooms);
    } else if (showcase === 'v2_beholder') {
      // Phase 7 QA Showcase: Test Mimic-Maw, Mycelia, or The Unblinking in a live dungeon chamber!
      this.currentRoom.tiles[1][1] = 'floor';
      this.currentRoom.tiles[1][11] = 'floor';
      this.currentRoom.tiles[5][1] = 'floor';
      this.currentRoom.tiles[5][11] = 'floor';
      this.currentRoom.type = 'combat';
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      this.player.x = cx - 44;
      this.player.y = cy;
      snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
      if (this.player.variantId === 'unblinking') {
        // Pre-graft Mirror Eye opposite Prism Lance (Slot 4 -> Slot 0) or on Slot 2 so Cross-Wheel Synergy shines!
        this.player.slots[4] = createEquippedEye('mirror', 1);
        this.player.slots[2] = createEquippedEye('echo_orb', 1);
        this.player.synergies = evaluateSynergies(this.player.slots, true);
      } else if (this.player.variantId === 'mycelia') {
        this.player.rootedTimer = 0.8;
        this.player.rootedStance = true;
      }
      this.currentRoom.pedestals.push(
        makePedestal(cx - 125, cy - 48, 'relic', 'demon_iris_pact', undefined, 2),
        makePedestal(cx - 125, cy + 48, 'eye', 'seraph'),
      );
      this.currentRoom.pickups.push(
        makePickup('red_heart', cx - 68, cy + 52),
        makePickup('tooth_pile', cx - 18, cy + 52),
      );
      this.currentRoom.cleared = false;
      this.currentRoom.enemies = [
        spawnEnemy('slime', cx + 98, cy - 38, 1, 'none', this.rng),
        spawnEnemy('cultist', cx + 118, cy + 36, 1, 'none', this.rng),
      ];
      syncRoomDoorStates(this.currentRoom, this.floor.rooms);
    } else if (showcase === 'v3_dash') {
      // Phase 3 QA Gallery: All 10 New Dash Relics on pedestals + 2 New Scrolls (Quicksilver & Ossuary) + live targets!
      acquireEye(this.player, 'prism_lance');
      acquireRelic(this.player, 'quicksilver_gland');
      acquireRelic(this.player, 'chronos_spur');
      acquireRelic(this.player, 'cinder_thrusters');
      acquireRelic(this.player, 'frost_wake');
      acquireRelic(this.player, 'static_capacitor');
      acquireRelic(this.player, 'afterimage_lens');
      acquireRelic(this.player, 'kinetic_iris');
      this.player.heldScroll = 'scroll_haste';
      this.currentRoom.tiles[1][1] = 'floor';
      this.currentRoom.tiles[1][11] = 'floor';
      this.currentRoom.tiles[5][1] = 'floor';
      this.currentRoom.tiles[5][11] = 'floor';
      this.currentRoom.type = 'combat';
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      this.player.x = cx - 140;
      this.player.y = cy;
      snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
      const dashRelicIds = [
        'quicksilver_gland',
        'chronos_spur',
        'strider_tendon',
        'phantom_membrane',
        'cinder_thrusters',
        'frost_wake',
        'static_capacitor',
        'afterimage_lens',
        'kinetic_iris',
        'vanguard_aegis',
      ];
      dashRelicIds.forEach((rId, idx) => {
        const px = cx - 110 + (idx % 5) * 52;
        const py = cy + (idx < 5 ? -58 : 56);
        const pactPrice = rId === 'phantom_membrane' || rId === 'vanguard_aegis' ? 2 : undefined;
        this.currentRoom.pedestals.push(makePedestal(px, py, 'relic', rId, undefined, pactPrice));
      });
      this.currentRoom.pickups.push(
        makePickup('scroll', cx - 148, cy - 52, 0, 0, undefined, 'scroll_haste'),
        makePickup('scroll', cx - 148, cy + 52, 0, 0, undefined, 'scroll_necromancy'),
      );
      this.currentRoom.cleared = false;
      this.currentRoom.enemies = [
        spawnEnemy('slime', cx + 128, cy - 22, 1, 'none', this.rng),
        spawnEnemy('cultist', cx + 148, cy + 20, 1, 'none', this.rng),
      ];
      syncRoomDoorStates(this.currentRoom, this.floor.rooms);
    } else if (showcase === 'v3_bestiary1') {
      // Phase 4 QA Gallery: All 8 Depths I-IV Wave 1 Bestiary enemies (4 Small + 4 Giant/Weird Anchors) in one arena!
      acquireEye(this.player, 'prism_lance');
      acquireEye(this.player, 'cinder');
      this.player.astralHp = 10;
      this.player.invulnTimer = 2.5;
      this.currentRoom.tiles[1][1] = 'floor';
      this.currentRoom.tiles[1][11] = 'floor';
      this.currentRoom.tiles[5][1] = 'floor';
      this.currentRoom.tiles[5][11] = 'floor';
      this.currentRoom.type = 'combat';
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      this.player.x = cx - 150;
      this.player.y = cy;
      snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
      this.currentRoom.cleared = false;
      // Top row: 4 Small/Utility monsters; Bottom row: 4 Towering Heavy/Weird Anchors
      const scarab = spawnEnemy('crypt_scarab', cx - 65, cy - 58, 1, 'none', this.rng);
      const leech = spawnEnemy('leech_tadpole', cx + 5, cy - 58, 2, 'none', this.rng);
      const homunc = spawnEnemy('homunculus', cx + 75, cy - 58, 3, 'none', this.rng);
      const imp = spawnEnemy('ember_imp', cx + 145, cy - 58, 4, 'none', this.rng);
      const hulk = spawnEnemy('ossuary_hulk', cx - 65, cy + 44, 1, 'none', this.rng);
      const toad = spawnEnemy('bloated_toad', cx + 10, cy + 44, 2, 'none', this.rng);
      const pylon = spawnEnemy('tesla_coil_golem', cx + 85, cy + 44, 3, 'none', this.rng);
      const forge = spawnEnemy('forge_behemoth', cx + 155, cy + 44, 4, 'none', this.rng);
      // Pre-trigger iconic telegraphs/states so the showcase immediately highlights every visual cue!
      for (const e of [scarab, leech, homunc, imp, hulk, toad, pylon, forge]) {
        e.spawnTimer = 0;
      }
      scarab.shellTimer = 1.6;
      hulk.telegraphTimer = 0.7;
      toad.inhaleTimer = 1.5;
      pylon.coilTargetId = homunc.id;
      pylon.coilChargeTimer = 1.1; // LIVE electric tether between Pylon and Homunculus!
      forge.coolingTimer = 2.2; // Exposed glowing white-gold Cooling Vent!
      this.currentRoom.enemies = [scarab, leech, homunc, imp, hulk, toad, pylon, forge];
      syncRoomDoorStates(this.currentRoom, this.floor.rooms);
    } else if (showcase === 'v3_bestiary2') {
      // Phase 5 QA Gallery: All 8 Depths V-VIII Wave 2 Bestiary enemies (4 Small/Utility + 4 Giant/Weird Anchors)!
      acquireEye(this.player, 'prism_lance');
      acquireEye(this.player, 'void');
      this.player.astralHp = 10;
      this.player.invulnTimer = 2.5;
      this.currentRoom.tiles[1][1] = 'floor';
      this.currentRoom.tiles[1][11] = 'floor';
      this.currentRoom.tiles[5][1] = 'floor';
      this.currentRoom.tiles[5][11] = 'floor';
      this.currentRoom.type = 'combat';
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      this.player.x = cx - 150;
      this.player.y = cy;
      snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
      this.currentRoom.cleared = false;
      // Top row: 4 Small/Utility monsters (Depths V-VIII); Bottom row: 4 Towering Anchors (Depths V-VIII)
      const mote = spawnEnemy('frost_mote', cx - 65, cy - 58, 5, 'none', this.rng);
      const mite = spawnEnemy('spore_mite', cx + 5, cy - 58, 6, 'none', this.rng);
      const moth = spawnEnemy('void_moth', cx + 75, cy - 58, 7, 'none', this.rng);
      const cherub = spawnEnemy('blood_cherub', cx + 145, cy - 58, 8, 'none', this.rng);
      const mammoth = spawnEnemy('glacier_mammoth', cx - 65, cy + 44, 5, 'none', this.rng);
      const brood = spawnEnemy('mycelial_behemoth', cx + 10, cy + 44, 6, 'none', this.rng);
      const obelisk = spawnEnemy('gravity_monolith', cx + 85, cy + 44, 7, 'none', this.rng);
      const dread = spawnEnemy('abyssal_beholder_hulk', cx + 155, cy + 44, 8, 'none', this.rng);
      for (const e of [mote, mite, moth, cherub, mammoth, brood, obelisk, dread]) {
        e.spawnTimer = 0;
      }
      // Pre-trigger iconic telegraphs so every visual signature shines immediately!
      mote.telegraphTimer = 0.42;
      mote.telegraphAngle = Math.PI;
      cherub.telegraphTimer = 0.42;
      cherub.telegraphAngle = Math.PI;
      mammoth.telegraphTimer = 0.75;
      mammoth.telegraphAngle = Math.PI;
      brood.healPulseTimer = 0.65;
      obelisk.inhaleTimer = 1.45;
      dread.wardTimer = 1.8;
      this.currentRoom.enemies = [mote, mite, moth, cherub, mammoth, brood, obelisk, dread];
      syncRoomDoorStates(this.currentRoom, this.floor.rooms);
    } else if (showcase === 'v3_eyeswap') {
      // Batch 1 QA Gallery: Full 8-socket wheel + Non-fusing Eye Pedestal ([E] SWAP) + Matching Duplicate Pedestal (auto-fuses!)
      const fullEyes = ['amber', 'cinder', 'rime', 'bile', 'tempest', 'void', 'mirror', 'ossuary'] as const;
      this.player.slots = fullEyes.map((id, idx) => createEquippedEye(id, idx === 1 ? 2 : 1));
      this.player.synergies = evaluateSynergies(this.player.slots, this.player.crossWheelSynergies);
      this.currentRoom.tiles[1][1] = 'floor';
      this.currentRoom.tiles[1][11] = 'floor';
      this.currentRoom.tiles[5][1] = 'floor';
      this.currentRoom.tiles[5][11] = 'floor';
      this.currentRoom.type = 'combat';
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      this.player.x = cx - 42;
      this.player.y = cy;
      snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
      this.currentRoom.cleared = true;
      this.currentRoom.enemies = [];
      // Close pedestal: Prism Lance (not in wheel -> triggers [E] SWAP EYE!)
      // Right pedestal: Amber Optic (already in wheel at T1 -> auto-fuses to T2 on touch!)
      this.currentRoom.pedestals = [
        makePedestal(cx - 10, cy, 'eye', 'prism_lance'),
        makePedestal(cx + 88, cy, 'eye', 'amber'),
      ];
      syncRoomDoorStates(this.currentRoom, this.floor.rooms);
    } else if (showcase === 'npcs') {
      // v4.0 Phase 3 QA Gallery: All 5 Underdark NPCs + Spire Ascension Rift in one Black Loch chamber!
      this.currentRoom.tiles[1][1] = 'floor';
      this.currentRoom.tiles[1][11] = 'floor';
      this.currentRoom.tiles[5][1] = 'floor';
      this.currentRoom.tiles[5][11] = 'floor';
      this.currentRoom.type = 'start';
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      this.currentRoom.cleared = true;
      this.currentRoom.enemies = [];
      this.currentRoom.trapdoorOpen = true;
      this.currentRoom.npc = { id: 'barnaby', x: cx - 140, y: cy + 8, spokeCount: 0 };
      this.currentRoom.extraNpcs = [
        { id: 'morgath', x: cx - 70, y: cy + 8, spokeCount: 0 },
        { id: 'tink', x: cx, y: cy + 8, spokeCount: 0 },
        { id: 'grisk', x: cx + 70, y: cy + 8, spokeCount: 0 },
        { id: 'vaelora', x: cx + 140, y: cy + 8, spokeCount: 0 },
      ];
      this.player.x = cx - 140;
      this.player.y = cy + 44;
      snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
      syncRoomDoorStates(this.currentRoom, this.floor.rooms);
    } else if (showcase === 'casino') {
      // v4.0 Phase 4 QA Gallery: The Gilded Gullet Casino (Grisk + Slots + Shell Game + Wheel of Black Loch + 120T!)
      this.player.teeth = 120;
      this.currentRoom.tiles = this.currentRoom.tiles.map((row) => row.map(() => 'floor' as const));
      this.currentRoom.type = 'casino';
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      this.currentRoom.cleared = true;
      this.currentRoom.enemies = [];
      this.currentRoom.npc = { id: 'grisk', x: cx, y: cy - 66, spokeCount: 0 };
      this.currentRoom.machines = [
        { id: 901, kind: 'slot_machine', x: cx - 92, y: cy + 4, usesLeft: 8, maxUses: 8, playsUsed: 0, cooldown: 0, costTeeth: 5, lastReels: ['tooth', 'eye', 'crown'], spinTimer: 0, spinDuration: 1.45, pendingSlotSpin: null },
        { id: 902, kind: 'shell_game', x: cx, y: cy + 6, usesLeft: 3, maxUses: 3, playsUsed: 0, cooldown: 0, costTeeth: 10 },
        { id: 903, kind: 'fortune_wheel', x: cx + 92, y: cy + 4, usesLeft: 2, maxUses: 2, playsUsed: 0, cooldown: 0, costTeeth: 18 },
      ];
      this.player.x = cx - 92;
      this.player.y = cy + 36;
      snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
      syncRoomDoorStates(this.currentRoom, this.floor.rooms);
    } else if (showcase === 'arcade') {
      // v4.0 Phase 4 QA Gallery: The Sunken Arcade (Old Tink + 3 random cabinets + Prize Counter + 120T & 35 Tickets!)
      this.player.teeth = 120;
      this.player.arcadeTickets = 35;
      this.currentRoom.tiles = this.currentRoom.tiles.map((row) => row.map(() => 'floor' as const));
      this.currentRoom.type = 'arcade';
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      this.currentRoom.cleared = true;
      this.currentRoom.enemies = [];
      this.currentRoom.npc = { id: 'tink', x: cx - 118, y: cy - 58, spokeCount: 0 };
      const picked = this.rng.shuffle([...ALL_ARCADE_GAMES]).slice(0, 3);
      this.currentRoom.machines = [
        { id: 911, kind: 'arcade_cabinet', cabinetGame: picked[0], x: cx - 88, y: cy + 12, usesLeft: 3, maxUses: 3, playsUsed: 0, cooldown: 0, costTeeth: 8 },
        { id: 912, kind: 'arcade_cabinet', cabinetGame: picked[1], x: cx, y: cy + 12, usesLeft: 3, maxUses: 3, playsUsed: 0, cooldown: 0, costTeeth: 8 },
        { id: 913, kind: 'arcade_cabinet', cabinetGame: picked[2], x: cx + 88, y: cy + 12, usesLeft: 3, maxUses: 3, playsUsed: 0, cooldown: 0, costTeeth: 8 },
        { id: 914, kind: 'prize_counter', x: cx + 114, y: cy - 56, usesLeft: 99, cooldown: 0 },
      ];
      this.player.x = cx;
      this.player.y = cy + 44;
      snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
      syncRoomDoorStates(this.currentRoom, this.floor.rooms);
    } else if (showcase === 'treasury') {
      // v4.0 Phase 4 QA Gallery: The Spire Treasury Vault (Donation Coffer + 150T + Barnaby!)
      this.player.teeth = 150;
      this.currentRoom.tiles = this.currentRoom.tiles.map((row) => row.map(() => 'floor' as const));
      this.currentRoom.type = 'treasury';
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      this.currentRoom.cleared = true;
      this.currentRoom.enemies = [];
      this.currentRoom.npc = { id: 'barnaby', x: cx - 116, y: cy - 54, spokeCount: 0 };
      this.currentRoom.machines = [
        { id: 921, kind: 'donation_coffer', x: cx, y: cy - 10, usesLeft: 999, cooldown: 0, costTeeth: 5, jammed: false, depositsThisFloor: 0 },
      ];
      this.currentRoom.pickups = [
        makePickup('tooth_pile', cx - 64, cy + 30),
        makePickup('tooth_pile', cx + 64, cy + 30),
      ];
      this.player.x = cx;
      this.player.y = cy + 24;
      snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
      syncRoomDoorStates(this.currentRoom, this.floor.rooms);
    } else if (showcase === 'guildhall' || showcase === 'aldric') {
      // v4.0 Phase 6 QA Gallery: The Adventurers' Guildhall Secret Floor (Start Room w/ Wanted Posters OR Grand Hall Boss Aldric!)
      acquireEye(this.player, 'prism_lance');
      acquireEye(this.player, 'tempest');
      acquireEye(this.player, 'cinder');
      this.player.astralHp = 8;
      this.player.teeth = 65;
      this.player.guildSeals = 2;
      this.floor = generateSecretFloor('guildhall', 5, this.rng, this.lootPool, this.hardMode);
      const targetKey = showcase === 'aldric' ? roomKey(this.floor.bossGx, this.floor.bossGy) : roomKey(5, 5);
      this.currentRoom = this.floor.rooms.get(targetKey)!;
      this.floor.currentGx = this.currentRoom.gx;
      this.floor.currentGy = this.currentRoom.gy;
      this.currentRoom.visited = true;
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      this.player.x = showcase === 'aldric' ? cx : cx;
      this.player.y = showcase === 'aldric' ? cy + 72 : cy + 36;
      if (showcase === 'aldric') {
        this.currentRoom.bossIntroShown = true;
        for (const e of this.currentRoom.enemies) e.spawnTimer = 0;
      }
      snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
      syncRoomDoorStates(this.currentRoom, this.floor.rooms);
    } else if (showcase === 'mindflayer' || showcase === 'xyrath') {
      // v4.0 Phase 6 QA Gallery: The Mind-Flayer Deep Secret Floor (Brine Grotto OR Elder Brain Xyrath Boss Sanctum!)
      acquireEye(this.player, 'prism_lance');
      acquireEye(this.player, 'void');
      acquireEye(this.player, 'rime');
      this.player.astralHp = 8;
      this.player.teeth = 65;
      this.floor = generateSecretFloor('mindflayer_deep', 6, this.rng, this.lootPool, this.hardMode);
      const targetKey = showcase === 'xyrath' ? roomKey(this.floor.bossGx, this.floor.bossGy) : roomKey(5, 5);
      this.currentRoom = this.floor.rooms.get(targetKey)!;
      this.floor.currentGx = this.currentRoom.gx;
      this.floor.currentGy = this.currentRoom.gy;
      this.currentRoom.visited = true;
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      this.player.x = cx;
      this.player.y = showcase === 'xyrath' ? cy + 82 : cy + 36;
      if (showcase === 'xyrath') {
        this.currentRoom.bossIntroShown = true;
        for (const e of this.currentRoom.enemies) e.spawnTimer = 0;
      }
      snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
      syncRoomDoorStates(this.currentRoom, this.floor.rooms);
    } else if (showcase === 'black_loch' || showcase === 'aboleth') {
      // v6.0 Phase 4 QA Gallery: The Black Loch Circular Lake Floor OR S'gothra the Aboleth Boss Island!
      acquireEye(this.player, 'abyssal_ink');
      acquireEye(this.player, 'tempest');
      acquireEye(this.player, 'rime');
      acquireEye(this.player, 'symbiote_lash');
      this.player.astralHp = 8;
      this.player.teeth = 60;
      this.floor = generateSecretFloor('black_loch', 4, this.rng, this.lootPool, this.hardMode);
      const targetKey = showcase === 'aboleth' ? roomKey(this.floor.bossGx, this.floor.bossGy) : roomKey(5, 7);
      this.currentRoom = this.floor.rooms.get(targetKey)!;
      this.floor.currentGx = this.currentRoom.gx;
      this.floor.currentGy = this.currentRoom.gy;
      this.currentRoom.visited = true;
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      this.player.x = cx;
      this.player.y = showcase === 'aboleth' ? cy + 82 : cy + 36;
      if (showcase === 'aboleth') {
        this.currentRoom.bossIntroShown = true;
        for (const e of this.currentRoom.enemies) e.spawnTimer = 0;
      }
      snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
      syncRoomDoorStates(this.currentRoom, this.floor.rooms);
    } else if (showcase === 'clarity') {
      // Visual Clarity QA Arena: Wall/Door/Pillar Pool Clipping + Player vs. Enemy Bullets, Pools, Beams & Bomb Danger Zone!
      acquireEye(this.player, 'cinder');
      acquireEye(this.player, 'bile');
      acquireEye(this.player, 'rime');
      acquireEye(this.player, 'void');
      acquireEye(this.player, 'tempest');
      acquireEye(this.player, 'mirror');
      this.player.astralHp = 8;
      this.player.bombs = 3;
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      this.currentRoom.tiles[2][5] = 'pillar';
      this.currentRoom.tiles[4][5] = 'rock';
      this.player.x = cx - 96;
      this.player.y = cy + 36;
      snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
      this.currentRoom.cleared = false;
      this.currentRoom.enemies = [
        spawnEnemy('censer_priest', cx + 115, cy - 46, 4, 'none', this.rng),
        spawnEnemy('rime_specter', cx + 118, cy + 44, 5, 'none', this.rng),
        spawnEnemy('automaton', cx + 76, cy, 3, 'none', this.rng),
      ];
      syncRoomDoorStates(this.currentRoom, this.floor.rooms);
      // Spawn overlapping friendly & hostile pools right beside walls, doors & pillars to verify clipping + borders!
      this.pools.push(
        { x: cx, y: ROOM_OFFSET_Y + 6, radius: 30, kind: 'napalm', life: 25, maxLife: 25, damagePerSec: 1, fromPlayer: false, tickTimer: 0.25 },
        { x: cx - 70, y: cy - 42, radius: 26, kind: 'napalm', life: 25, maxLife: 25, damagePerSec: 12, fromPlayer: true, tickTimer: 0.25 },
        { x: ROOM_OFFSET_X + 8, y: cy, radius: 30, kind: 'slime', life: 25, maxLife: 25, damagePerSec: 1, fromPlayer: false, tickTimer: 0.25 },
        { x: ROOM_OFFSET_X + 5 * 32 + 16, y: ROOM_OFFSET_Y + 2 * 32 + 16, radius: 28, kind: 'acid', life: 25, maxLife: 25, damagePerSec: 12, fromPlayer: true, tickTimer: 0.25 },
        { x: cx + 48, y: ROOM_OFFSET_Y + ROOM_INNER_H - 8, radius: 28, kind: 'spore', life: 25, maxLife: 25, damagePerSec: 14, fromPlayer: false, tickTimer: 0.25 },
      );
      this.bombs.push({
        id: 999,
        x: cx - 22,
        y: cy + 36,
        vx: 0,
        vy: 0,
        fuse: 0.72,
        maxFuse: 1.5,
        radius: 8,
        fromPlayer: true,
      });
    } else if (showcase === 'pact') {
      this.enterPactRoom();
    } else if (showcase === 'v6_phase1_portals') {
      // v6.0 Phase 1 QA Showcase: Boss Room with Ascension Rift + Pact Portal + Guildhall Portal all open!
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      this.player.guildSeals = 2;
      this.currentRoom.trapdoorOpen = true;
      this.currentRoom.pactPortalOpen = true;
      this.currentRoom.secretPortal = 'guildhall';
      this.currentRoom.cleared = true;
      this.player.x = cx;
      this.player.y = ROOM_OFFSET_Y + 48; // Standing right on the Ascension Rift — must NOT auto-trigger!
      snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
      syncRoomDoorStates(this.currentRoom, this.floor.rooms);
    } else if (showcase === 'v6_phase3_eyes') {
      // v6.0 Phase 3 QA Showcase: 8 Weird Secret Eyes equipped with live Synergies in combat arena!
      const weirdLoadout = [
        'mimic_pupil',
        'dice_eye',
        'clockwork_pendulum',
        'fractal_prism',
        'psionic_inversion',
        'abyssal_ink',
        'symbiote_lash',
        'mirror_twin',
      ] as const;
      this.player.slots = weirdLoadout.map((id) => createEquippedEye(id, 2));
      this.player.synergies = evaluateSynergies(this.player.slots, this.player.crossWheelSynergies);
      this.player.astralHp = 8;
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      this.player.x = cx - 90;
      this.player.y = cy;
      snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
      this.currentRoom.cleared = false;
      this.currentRoom.enemies = [
        spawnEnemy('crawler', cx + 80, cy - 42, 2, 'none', this.rng),
        spawnEnemy('cultist', cx + 100, cy + 38, 2, 'none', this.rng),
        spawnEnemy('ossuary_hulk', cx + 115, cy, 2, 'none', this.rng),
      ];
      for (const e of this.currentRoom.enemies) e.spawnTimer = 0;
      syncRoomDoorStates(this.currentRoom, this.floor.rooms);
    } else if (showcase === 'v6_phase5_art') {
      // v6.0 Phase 5 (Art Batch A) Showcase: All 5 NPCs + 40x40 Portrait + 6 Heroes + 4 Minions + Mimic & Guild Banner!
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      this.currentRoom.tiles = Array.from({ length: ROOM_ROWS }, () => Array(ROOM_COLS).fill('floor'));
      this.currentRoom.npc = { id: 'morgath', x: cx - 140, y: cy - 72, spokeCount: 0 };
      this.currentRoom.extraNpcs = [
        { id: 'vaelora', x: cx - 72, y: cy - 72, spokeCount: 0 },
        { id: 'tink', x: cx, y: cy - 72, spokeCount: 0 },
        { id: 'grisk', x: cx + 72, y: cy - 72, spokeCount: 0 },
        { id: 'barnaby', x: cx + 140, y: cy - 72, spokeCount: 0 },
      ];
      this.currentRoom.cleared = false;
      this.currentRoom.enemies = [
        spawnEnemy('hero_fighter', cx - 155, cy + 42, 3, 'none', this.rng),
        spawnEnemy('hero_barbarian', cx - 102, cy + 42, 3, 'none', this.rng),
        spawnEnemy('hero_wizard', cx - 50, cy + 42, 3, 'none', this.rng),
        spawnEnemy('hero_cleric', cx + 4, cy + 42, 3, 'none', this.rng),
        spawnEnemy('hero_rogue', cx + 56, cy + 42, 3, 'none', this.rng),
        spawnEnemy('hero_ranger', cx + 108, cy + 42, 3, 'none', this.rng),
        spawnEnemy('chest_mimic', cx + 158, cy + 42, 3, 'none', this.rng),
        spawnEnemy('guild_banner', cx, cy - 12, 3, 'none', this.rng),
      ];
      for (const e of this.currentRoom.enemies) {
        e.spawnTimer = 0;
        e.attackCooldown = 99;
      }
      this.minions = [
        { id: 901, kind: 'skeleton_warrior', x: cx - 120, y: cy - 12, vx: 0, vy: 0, radius: 7, hp: 50, maxHp: 50, speed: 0, damage: 10, life: 99, maxLife: 99, attackCooldown: 99, contactCooldown: 0, hitFlash: 0, animTimer: 0, facing: 1, swingTimer: 0, swingAngle: 0 },
        { id: 902, kind: 'bone_archer', x: cx - 76, y: cy - 12, vx: 0, vy: 0, radius: 7, hp: 50, maxHp: 50, speed: 0, damage: 10, life: 99, maxLife: 99, attackCooldown: 99, contactCooldown: 0, hitFlash: 0, animTimer: 0.3, facing: 1, swingTimer: 0, swingAngle: 0 },
        { id: 903, kind: 'revenant_knight', x: cx + 76, y: cy - 12, vx: 0, vy: 0, radius: 9, hp: 90, maxHp: 90, speed: 0, damage: 18, life: 99, maxLife: 99, attackCooldown: 99, contactCooldown: 0, hitFlash: 0, animTimer: 0.6, facing: -1, swingTimer: 0, swingAngle: 0 },
        { id: 904, kind: 'mirage_decoy', x: cx + 122, y: cy - 12, vx: 0, vy: 0, radius: 8, hp: 40, maxHp: 40, speed: 0, damage: 0, life: 99, maxLife: 99, attackCooldown: 99, contactCooldown: 0, hitFlash: 0, animTimer: 0.9, facing: -1, swingTimer: 0, swingAngle: 0 },
      ];
      this.player.x = cx;
      this.player.y = cy + 88;
      snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
      syncRoomDoorStates(this.currentRoom, this.floor.rooms);
    } else if (showcase === 'v6_phase6_art') {
      // v6.0 Phase 6 (Art Batch B) Showcase: All 24 Overhauled Tiers I-III + Mind-Flayer Deep Enemies in Museum Formation!
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      this.currentRoom.tiles = Array.from({ length: ROOM_ROWS }, () => Array(ROOM_COLS).fill('floor'));
      this.currentRoom.cleared = false;
      this.player.invulnTimer = 999;
      const row1Kinds = [
        'crawler',
        'cultist',
        'slime',
        'bat',
        'bone_archer',
        'grave_wisp',
        'crypt_scarab',
        'ossuary_hulk',
      ] as const;
      const row2Kinds = [
        'mire_lurker',
        'shellback',
        'myconid',
        'leech_tadpole',
        'bloated_toad',
        'knight',
        'alchemist',
        'automaton',
      ] as const;
      const row3Kinds = [
        'oculus_drone',
        'gazer',
        'homunculus',
        'tesla_coil_golem',
        'intellect_devourer',
        'mind_thrall',
        'illithid_arcanist',
        'synapse_node',
      ] as const;
      const all: typeof this.currentRoom.enemies = [];
      const placeRow = (kinds: readonly string[], yOff: number) => {
        const spacing = 46;
        const startX = cx - ((kinds.length - 1) * spacing) / 2;
        kinds.forEach((k, i) => {
          const e = spawnEnemy(k as Parameters<typeof spawnEnemy>[0], startX + i * spacing, cy + yOff, 3, 'none', this.rng);
          e.spawnTimer = 0;
          e.speed = 0;
          e.attackCooldown = 99;
          e.facing = i % 2 === 0 ? 1 : -1;
          all.push(e);
        });
      };
      placeRow(row1Kinds, -66);
      placeRow(row2Kinds, -6);
      placeRow(row3Kinds, 52);
      this.currentRoom.enemies = all;
      this.player.x = cx;
      this.player.y = cy + 94;
      snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
      syncRoomDoorStates(this.currentRoom, this.floor.rooms);
    } else if (showcase === 'v6_phase7_art') {
      // v6.0 Phase 7 (Art Batch C) Showcase: All 30 Overhauled Tiers IV-VIII & Construct Enemies in Clean 3-Row Museum Gallery!
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      this.currentRoom.tiles = Array.from({ length: ROOM_ROWS }, () => Array(ROOM_COLS).fill('floor'));
      this.currentRoom.npc = undefined;
      this.currentRoom.cleared = false;
      this.player.invulnTimer = 999;
      const row1Kinds = [
        'cinder_gargoyle',
        'slag_juggernaut',
        'censer_priest',
        'ember_imp',
        'forge_behemoth',
        'rime_specter',
        'glacier_sentinel',
        'frost_weaver',
        'frost_mote',
        'glacier_mammoth',
      ] as const;
      const row2Kinds = [
        'ice_mirror',
        'spore_husk',
        'mind_leech',
        'fungal_shaman',
        'spore_mite',
        'mycelial_behemoth',
        'spore_stalk',
        'warlock',
        'chronomancer',
        'prismatic_phantom',
      ] as const;
      const row3Kinds = [
        'elder_gazer',
        'void_moth',
        'gravity_monolith',
        'star_node',
        'tyrant_knight',
        'death_kiss',
        'void_herald',
        'blood_cherub',
        'abyssal_beholder_hulk',
        'imperial_node',
      ] as const;
      const all: typeof this.currentRoom.enemies = [];
      const placeRow = (kinds: readonly string[], yOff: number) => {
        const spacing = 38;
        const startX = cx - ((kinds.length - 1) * spacing) / 2;
        kinds.forEach((k, i) => {
          const e = spawnEnemy(k as Parameters<typeof spawnEnemy>[0], startX + i * spacing, cy + yOff, 6, 'none', this.rng);
          e.spawnTimer = 0;
          e.speed = 0;
          e.attackCooldown = 99;
          e.facing = i % 2 === 0 ? 1 : -1;
          all.push(e);
        });
      };
      placeRow(row1Kinds, -68);
      placeRow(row2Kinds, -8);
      placeRow(row3Kinds, 50);
      this.currentRoom.enemies = all;
      this.player.x = cx;
      this.player.y = cy + 94;
      snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
      syncRoomDoorStates(this.currentRoom, this.floor.rooms);
    } else if (showcase === 'v6_phase8_bosses') {
      // v6.0 Phase 8 (Art Batch D) Showcase: All 5 Overhauled Tiers I-V Centerpiece Floor Bosses (76x80 - 82x82)!
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      this.currentRoom.tiles = Array.from({ length: ROOM_ROWS }, () => Array(ROOM_COLS).fill('floor'));
      this.currentRoom.npc = undefined;
      this.currentRoom.cleared = false;
      this.player.invulnTimer = 999;
      const specs: [Parameters<typeof spawnEnemy>[0], number, number, number][] = [
        ['boss_ossuary', cx - 135, cy - 52, 1],
        ['boss_matriarch', cx, cy - 52, 2],
        ['boss_malakor', cx + 135, cy - 52, 3],
        ['boss_ignis', cx - 92, cy + 44, 4],
        ['boss_velora', cx + 92, cy + 44, 5],
      ];
      this.currentRoom.enemies = specs.map(([k, bx, by, lv]) => {
        const b = spawnEnemy(k, bx, by, lv, 'none', this.rng);
        b.spawnTimer = 0;
        b.speed = 0;
        b.attackCooldown = 99;
        if (b.bossState) {
          b.bossState.guardKind = 'none';
        }
        return b;
      });
      this.player.x = cx;
      this.player.y = cy + 94;
      snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
      syncRoomDoorStates(this.currentRoom, this.floor.rooms);
    } else if (showcase === 'v6_phase9_bosses') {
      // v6.0 Phase 9 (Art Batch E) Showcase: All 6 Overhauled Endgame & Secret Boss Centerpiece Rigs (84x84 - 92x92)!
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      this.currentRoom.tiles = Array.from({ length: ROOM_ROWS }, () => Array(ROOM_COLS).fill('floor'));
      this.currentRoom.npc = undefined;
      this.currentRoom.cleared = false;
      this.player.invulnTimer = 999;
      const specs: [Parameters<typeof spawnEnemy>[0], number, number, number, number?][] = [
        ['boss_xylos', cx - 138, cy - 52, 6],
        ['boss_astraeos', cx, cy - 52, 7],
        ['boss_xanathos', cx + 138, cy - 52, 8, 1],
        ['boss_xanathos', cx - 138, cy + 44, 8, 3],
        ['boss_aldric', cx, cy + 44, 7],
        ['boss_xyrath', cx + 138, cy + 44, 8],
      ];
      this.currentRoom.enemies = specs.map(([k, bx, by, lv, phaseOverride]) => {
        const b = spawnEnemy(k, bx, by, lv, 'none', this.rng);
        b.spawnTimer = 0;
        b.speed = 0;
        b.attackCooldown = 99;
        if (phaseOverride !== undefined) {
          b.phase = phaseOverride;
          if (phaseOverride === 3) {
            b.hp = Math.round(b.maxHp * 0.2);
          }
        }
        if (b.bossState) {
          b.bossState.guardKind = 'none';
          b.bossState.prevPhase = b.phase;
          b.bossState.phaseGatesTriggered = phaseOverride === 3 ? 2 : 0;
        }
        return b;
      });
      this.player.x = cx;
      this.player.y = cy + 96;
      snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
      syncRoomDoorStates(this.currentRoom, this.floor.rooms);
    } else if (showcase === 'v6_xanathos') {
      // Dedicated Xanathos Proportions Showcase: Flesh Sovereign (10 Full-Scale Tentacles) & Death Tyrant Skull (10 Spectral Eyes)!
      this.floor = generateFloor(8, this.rng, this.lootPool, this.hardMode);
      const bossRoom = Array.from(this.floor.rooms.values()).find((r) => r.type === 'boss') ?? this.currentRoom;
      this.currentRoom = bossRoom;
      this.floor.currentGx = bossRoom.gx;
      this.floor.currentGy = bossRoom.gy;
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      this.currentRoom.tiles = Array.from({ length: ROOM_ROWS }, () => Array(ROOM_COLS).fill('floor'));
      this.currentRoom.npc = undefined;
      this.currentRoom.cleared = false;
      this.player.invulnTimer = 999;
      const flesh = spawnEnemy('boss_xanathos', cx - 104, cy - 8, 8, 'none', this.rng);
      flesh.spawnTimer = 0;
      flesh.speed = 0;
      flesh.attackCooldown = 99;
      flesh.phase = 1;
      if (flesh.bossState) {
        flesh.bossState.guardKind = 'none';
        flesh.bossState.prevPhase = 1;
      }
      const skull = spawnEnemy('boss_xanathos', cx + 104, cy - 8, 8, 'none', this.rng);
      skull.spawnTimer = 0;
      skull.speed = 0;
      skull.attackCooldown = 99;
      skull.phase = 3;
      skull.hp = Math.round(skull.maxHp * 0.2);
      if (skull.bossState) {
        skull.bossState.guardKind = 'none';
        skull.bossState.prevPhase = 3;
        skull.bossState.phaseGatesTriggered = 2;
      }
      this.currentRoom.enemies = [flesh, skull];
      this.player.x = cx;
      this.player.y = cy + 88;
      snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
      syncRoomDoorStates(this.currentRoom, this.floor.rooms);
    } else if (showcase === 'v41_phase2') {
      // Phase 2 QA Arena: Pushable Live Bombs, Heavy Dynamic Powder Barrels & Selectable Reroll Crucible Altar!
      acquireEye(this.player, 'cinder');
      acquireEye(this.player, 'rime');
      this.player.teeth = 25;
      this.player.bombs = 5;
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      this.currentRoom.tiles[3][7] = 'barrel';
      this.currentRoom.tiles[3][9] = 'barrel';
      this.currentRoom.tiles[4][8] = 'cracked_rock';
      promoteBarrelsInRoom(this.currentRoom);
      this.currentRoom.machines.push({
        id: 9901,
        kind: 'reroll',
        x: cx - 78,
        y: cy - 18,
        usesLeft: 2,
        cooldown: 0,
        costTeeth: 7,
      });
      this.player.x = cx - 44;
      this.player.y = cy - 12;
      snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
      syncRoomDoorStates(this.currentRoom, this.floor.rooms);
    } else if (showcase === 'v41_phase3_vault' || showcase === 'v41_phase3_combat') {
      // Phase 3 Dual Secret Room Showcase (?showcase=v41_phase3_vault&vault=smuggler_pantry OR ?showcase=v41_phase3_combat&combat=apex_miniboss)
      acquireEye(this.player, 'cinder');
      acquireEye(this.player, 'rime');
      acquireEye(this.player, 'tempest');
      this.player.teeth = 32;
      this.player.keys = 3;
      this.player.bombs = 4;
      this.player.astralHp = 4;
      this.floor.mapRevealed = true;
      for (const rm of this.floor.rooms.values()) {
        for (const d of Object.values(rm.doors)) {
          if (d && d.secretHidden) {
            d.secretHidden = false;
            d.locked = false;
          }
        }
        syncRoomDoorStates(rm, this.floor.rooms);
      }
      const targetType = showcase === 'v41_phase3_vault' ? 'secret' : 'secret_combat';
      const targetRoom = Array.from(this.floor.rooms.values()).find((r) => r.type === targetType);
      if (targetRoom) {
        if (targetType === 'secret') {
          const vParam = params.get('vault') as SecretVaultVariant | null;
          const chosenVault =
            vParam && ALL_SECRET_VAULT_VARIANTS.includes(vParam) ? vParam : 'smuggler_pantry';
          populateSecretVault(targetRoom, this.rng, this.floor.level, this.lootPool, chosenVault);
        } else {
          const cParam = params.get('combat') as SecretCombatVariant | null;
          const chosenCombat =
            cParam && ALL_SECRET_COMBAT_VARIANTS.includes(cParam) ? cParam : 'apex_miniboss';
          populateSecretCombatRoom(targetRoom, this.rng, this.floor.level, this.hardMode, chosenCombat);
        }
        this.floor.currentGx = targetRoom.gx;
        this.floor.currentGy = targetRoom.gy;
        this.currentRoom = targetRoom;
        targetRoom.visited = true;
        this.player.x = ROOM_OFFSET_X + ROOM_INNER_W / 2;
        this.player.y = ROOM_OFFSET_Y + ROOM_INNER_H - 36;
        snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
        syncRoomDoorStates(targetRoom, this.floor.rooms);
      }
    } else if (showcase === 'touch') {
      // Phase 4 Mobile/Tablet Touch Controls Showcase (?showcase=touch): live room with nearby Chest, Pedestal & charged Lens!
      acquireEye(this.player, 'cinder');
      acquireEye(this.player, 'rime');
      this.player.centralCharge = this.player.centralMaxCharge;
      this.player.heldScroll = 'scroll_all_seeing';
      this.player.bombs = 3;
      this.player.keys = 2;
      const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
      const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
      this.currentRoom.chests.push(makeChest(cx + 34, cy - 8, 'gilded'));
      this.currentRoom.pedestals.push(makePedestal(cx - 64, cy - 16, 'eye', 'tempest'));
      this.player.x = cx + 8;
      this.player.y = cy + 6;
      snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
      syncRoomDoorStates(this.currentRoom, this.floor.rooms);
    }
    this.kills = 0;
    this.hitStop = 0;
    this.shake = 0;
    if (showcase !== 'party') {
      this.bossIntroTimer = 0;
    }
    this.banner = null;
    this.activeSpeech = null;
  }

  private playIntroCutscene(variantId: BeholderVariantId, onFinish: () => void): void {
    this.sound.unlock();
    this.overlay.clearScreenOverlay();
    this.input.clearTransient();
    this.endingCutscene = null;
    this.screen = 'intro';
    this.sound.setMusicMuffled(false);
    this.sound.setMusicState('final_boss', true, 'normal', false);
    this.sound.restartMusic();
    this.introCutscene = new IntroCutscene(variantId, this.sound, () => {
      this.introCutscene = null;
      this.input.clearTransient();
      onFinish();
    });
  }

  private playEndingCutscene(variantId: BeholderVariantId, hardMode: boolean, onFinish: () => void): void {
    this.sound.unlock();
    this.overlay.clearScreenOverlay();
    this.input.clearTransient();
    this.introCutscene = null;
    this.screen = 'ending';
    this.sound.setMusicMuffled(false);
    this.sound.setMusicState('title', false, 'sanctum', false);
    this.endingCutscene = new EndingCutscene(variantId, hardMode, this.sound, () => {
      this.endingCutscene = null;
      this.input.clearTransient();
      onFinish();
    });
  }

  private startNewRun(
    seed?: string,
    variantId?: BeholderVariantId,
    playIntro = false,
    hardMode = false,
  ): void {
    this.sound.unlock();
    const chosen = variantId ?? this.selectedVariant;
    this.selectedVariant = chosen;
    const allowHard = Boolean(hardMode && progression.isHardModeUnlocked(chosen));
    const showcase = new URLSearchParams(window.location.search).get('showcase');
    const skipForShowcase = Boolean(
      showcase && showcase !== 'intro' && showcase !== 'select' && showcase !== 'music',
    );
    if (playIntro && !skipForShowcase) {
      this.playIntroCutscene(chosen, () => this.launchGameplayRun(seed, chosen, allowHard));
      return;
    }
    this.launchGameplayRun(seed, chosen, allowHard);
  }

  private launchGameplayRun(seed?: string, variantId?: BeholderVariantId, hardMode = false): void {
    const params = new URLSearchParams(window.location.search);
    const hardParam = params.get('hard') === '1' || params.get('hard') === 'true';
    const effectiveHard = hardMode || hardParam;
    this.setupRunState(seed, variantId ?? this.selectedVariant, effectiveHard);
    const showcase = params.get('showcase');
    const isDebugShowcase = Boolean(
      showcase && showcase !== 'intro' && showcase !== 'select' && showcase !== 'music',
    );
    this.isDebugShowcase = isDebugShowcase;
    progression.setTrackingEnabled(!isDebugShowcase);
    if (!isDebugShowcase) {
      progression.recordEvent({ type: 'run_start', variantId: this.player.variantId });
      if (this.player.teeth > 0) {
        progression.recordEvent({ type: 'teeth_updated', teeth: this.player.teeth });
      }
    }
    this.screen = 'playing';
    this.overlay.clearScreenOverlay();
    this.sound.playPickup(true);
    this.syncDynamicMusic(true);
    this.autosaveRun();
    if (
      (this.currentRoom.type === 'boss' ||
        this.currentRoom.type === 'hero_party' ||
        this.currentRoom.type === 'secret_combat') &&
      !this.currentRoom.bossIntroShown
    ) {
      this.currentRoom.bossIntroShown = true;
      this.bossIntroTimer = this.currentRoom.type === 'hero_party' ? 2.1 : 1.65;
      this.bossIntroName = this.currentRoom.bossName ?? 'FLOOR GUARDIAN';
      this.bossIntroSub = this.currentRoom.bossSubtitle ?? '';
      this.sound.playBossIntro();
    } else {
      const isSecret = Boolean(this.floor.secretFloorId);
      this.banner = {
        title: isSecret ? `SECRET BRANCH: ${this.floor.biomeName}` : `TIER ${this.floor.level}: ${this.floor.biomeName}`,
        subtitle: isSecret
          ? this.floor.secretFloorId === 'guildhall'
            ? 'SMASH BOTH WAR-BANNERS TO UNSEAL HIGH COMMANDER ALDRIC'
            : this.floor.secretFloorId === 'black_loch'
              ? "SHATTER 2 SUNKEN RUNE SLUICES TO UNSEAL S'GOTHRA'S CENTRAL SPIRE ISLAND"
              : 'SHATTER THE 3 ORBITING SYNAPSE NODES TO RUPTURE XYRATH'
          : `${this.hardMode ? 'HARD MODE (NG+) · ' : ''}SEED ${this.rng.seedString} — ASCEND THE HANGING SPIRE`,
        color: isSecret
          ? this.floor.secretFloorId === 'guildhall'
            ? '#ffe066'
            : this.floor.secretFloorId === 'black_loch'
              ? '#4af5d8'
              : '#5cf2de'
          : this.hardMode
            ? '#ff6b78'
            : '#ffe599',
        timer: 3.0,
        maxTimer: 3.0,
      };
    }
  }

  private autosaveRun(): void {
    if (this.screen !== 'playing' || this.isDebugShowcase) return;
    if (!this.player || !this.floor || !this.rng || !this.lootPool) return;
    saveActiveRun({
      rng: this.rng,
      lootPool: this.lootPool,
      player: this.player,
      floor: this.floor,
      inPactRoom: this.inPactRoom,
      pactRoom: this.pactRoom,
      pactReturnGx: this.pactReturnGx,
      pactReturnGy: this.pactReturnGy,
      kills: this.kills,
      elapsedTime: this.elapsedTime,
      hardMode: this.hardMode,
    });
  }

  private continueSavedRun(): void {
    const restored = loadActiveRun();
    if (!restored) {
      this.overlay.showTitleScreen(undefined, this.selectedVariant, 'main');
      return;
    }
    this.sound.unlock();
    this.sound.applyVolumes(this.settings.masterVolume, this.settings.musicVolume, this.settings.sfxVolume);
    this.isDebugShowcase = false;
    this.rng = restored.rng;
    this.lootPool = restored.lootPool;
    this.player = restored.player;
    this.selectedVariant = restored.player.variantId;
    this.floor = restored.floor;
    this.hardMode = restored.hardMode;
    this.inPactRoom = restored.inPactRoom;
    this.pactExitGraceTimer = restored.inPactRoom ? 0.35 : 0;
    this.pactRoom = restored.pactRoom;
    this.pactReturnGx = restored.pactReturnGx;
    this.pactReturnGy = restored.pactReturnGy;
    this.kills = restored.kills;
    this.elapsedTime = restored.elapsedTime;
    this.currentRoom =
      this.inPactRoom && this.pactRoom
        ? this.pactRoom
        : this.floor.rooms.get(roomKey(this.floor.currentGx, this.floor.currentGy))!;
    syncRoomDoorStates(this.currentRoom, this.floor.rooms);
    this.tentacles = createTentacleRigs(this.player.x, this.player.y);
    snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
    this.clearRoomTransients();
    this.bossIntroTimer = 0;
    this.hitStop = 0;
    this.shake = 0;
    this.floorTransition = null;
    this.screen = 'playing';
    this.overlay.clearScreenOverlay();
    this.sound.playPickup(true);
    this.syncDynamicMusic(true);
    this.banner = {
      title: `RESUMED · TIER ${this.floor.level}: ${this.floor.biomeName}`,
      subtitle: `${this.hardMode ? 'HARD MODE · ' : ''}SEED ${this.rng.seedString}`,
      color: this.hardMode ? '#ff6b78' : '#7ef5a8',
      timer: 2.8,
      maxTimer: 2.8,
    };
  }

  private clearRoomTransients(): void {
    this.projectiles.length = 0;
    this.beams.length = 0;
    this.pools.length = 0;
    this.bombs.length = 0;
    this.minions.length = 0;
    this.activeSpeech = null;
    this.particles.clearTransient();
    if (this.player) {
      this.player.mirrorClone = null;
      this.player.ophanimTurrets = [];
      this.player.mirrorTurrets = [];
      this.player.tectonicFissure = null;
      this.player.bloodEclipseWavesLeft = 0;
      this.player.dashTimer = 0;
      this.player.dashEndTrigger = false;
      this.player.quicksilverTimer = 0;
      this.player.dashAfterimages = [];
    }
  }

  private beginFloorTransition(kind: 'descend' | 'pact' | 'secret', secretId?: SecretFloorId): void {
    if (this.floorTransition) return;
    const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
    let focusX = cx;
    let focusY = ROOM_OFFSET_Y + 46;
    let tintColor = '#070b17';
    let ringColor = '#6ef0ff';
    let label = 'ASCENDING THE SPIRE...';

    if (kind === 'descend') {
      const nextTier = this.floor.secretFloorId
        ? Math.min(MAX_FLOOR_LEVEL, this.floor.returnToTier ?? this.floor.level + 1)
        : Math.min(MAX_FLOOR_LEVEL, this.floor.level + 1);
      label = this.floor.secretFloorId
        ? `RETURNING TO TIER ${nextTier}...`
        : `ASCENDING TO TIER ${nextTier}...`;
      tintColor = '#070b17';
      ringColor = '#6ef0ff';
    } else if (kind === 'pact') {
      focusX = cx + 78;
      focusY = ROOM_OFFSET_Y + 46;
      tintColor = '#12041c';
      ringColor = '#d87dff';
      label = 'ENTERING ELDRITCH PACT...';
    } else if (kind === 'secret' && secretId) {
      const sp = getSecretPortalPos(this.currentRoom);
      focusX = sp.x;
      focusY = sp.y;
      if (secretId === 'guildhall') {
        tintColor = '#0b1429';
        ringColor = '#ffe066';
        label = 'ENTERING THE GUILDHALL...';
      } else if (secretId === 'black_loch') {
        tintColor = '#03121c';
        ringColor = '#4af5d8';
        label = 'PLUNGING INTO THE BLACK LOCH...';
      } else {
        tintColor = '#07091a';
        ringColor = '#5cf2de';
        label = 'DESCENDING INTO THE DEEP...';
      }
    }

    this.input.clearTransient();
    this.sound.playDoorOpen();
    this.shake = Math.max(this.shake, 3.5);
    this.particles.spawnShockwave(focusX, focusY, 54, ringColor, 0.36);
    this.particles.spawnBurst(focusX, focusY, 22, ringColor, 26, 115, 0.22, 0.48, 2);

    this.floorTransition = {
      phase: 'closing',
      timer: 0,
      duration: 0.36,
      focusX,
      focusY,
      tintColor,
      ringColor,
      label,
      kind,
      secretId,
      executed: false,
    };
  }

  private updateFloorTransition(dt: number): boolean {
    const tr = this.floorTransition;
    if (!tr) return false;

    tr.timer += dt;
    this.particles.update(dt);

    if (tr.phase === 'closing') {
      // Gently pull Beholder into the portal vortex as the ocular iris closes
      const pull = Math.min(1, dt * 8.5);
      this.player.x += (tr.focusX - this.player.x) * pull;
      this.player.y += (tr.focusY - this.player.y) * pull;
      updateTentacles(this.tentacles, this.player, [], this.elapsedTime, dt, false);

      if (tr.timer >= tr.duration) {
        tr.phase = 'hold';
        tr.timer = 0;
        tr.duration = 0.12;
        if (!tr.executed) {
          tr.executed = true;
          if (tr.kind === 'descend') {
            this.descendNextFloor();
          } else if (tr.kind === 'pact') {
            this.enterPactRoom();
          } else if (tr.kind === 'secret' && tr.secretId) {
            this.enterSecretFloor(tr.secretId);
          }
          // Re-center the opening iris right on the Beholder in the new floor!
          tr.focusX = this.player.x;
          tr.focusY = this.player.y;
          this.syncDynamicMusic(true);
        }
      }
      return true;
    }

    if (tr.phase === 'hold') {
      if (tr.timer >= tr.duration) {
        tr.phase = 'opening';
        tr.timer = 0;
        tr.duration = 0.36;
        this.particles.spawnShockwave(this.player.x, this.player.y, 48, tr.ringColor, 0.34);
      }
      return true;
    }

    // Opening phase
    updateTentacles(this.tentacles, this.player, [], this.elapsedTime, dt, false);
    if (tr.timer >= tr.duration) {
      this.player.invulnTimer = Math.max(this.player.invulnTimer, 0.45);
      this.floorTransition = null;
      return false;
    }
    return true;
  }

  private enterSecretFloor(secretId: SecretFloorId): void {
    const returnToTier = Math.min(MAX_FLOOR_LEVEL, this.floor.level + 1);
    if (secretId === 'guildhall') this.player.visitedGuildhall = true;
    else if (secretId === 'black_loch') this.player.visitedBlackLoch = true;
    else this.player.visitedMindflayer = true;

    this.player.tookRedDamageOnFloor = false;
    this.player.tookDamageInRoom = false;
    this.player.chaosPhantomEyes = [];
    this.player.adrenalineStacks = 0;
    this.floor = generateSecretFloor(secretId, returnToTier, this.rng, this.lootPool, this.hardMode);
    this.currentRoom = this.floor.rooms.get(roomKey(this.floor.currentGx, this.floor.currentGy))!;
    this.pactRoom = null;
    this.inPactRoom = false;
    this.floorTransition = null;

    this.player.x = ROOM_OFFSET_X + ROOM_INNER_W / 2;
    this.player.y = ROOM_OFFSET_Y + ROOM_INNER_H / 2 + 24;
    this.player.vx = 0;
    this.player.vy = 0;
    snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
    this.clearRoomTransients();
    this.sound.playBossIntro();
    this.shake = 6.5;
    this.autosaveRun();

    this.banner = {
      title:
        secretId === 'guildhall'
          ? "THE ADVENTURERS' GUILDHALL"
          : secretId === 'black_loch'
            ? 'THE BLACK LOCH'
            : 'THE MIND-FLAYER DEEP',
      subtitle:
        secretId === 'guildhall'
          ? 'SMASH BOTH WING WAR-BANNERS TO UNSEAL HIGH COMMANDER ALDRIC!'
          : secretId === 'black_loch'
            ? "SHATTER 2 SUNKEN RUNE SLUICES TO UNSEAL S'GOTHRA'S SPIRE ISLAND!"
            : 'DESCEND THE SUBMERGED ILLITHID GROTTO TO FACE ELDER BRAIN XYRATH!',
      color: secretId === 'guildhall' ? '#ffe066' : secretId === 'black_loch' ? '#4af5d8' : '#5cf2de',
      timer: 3.8,
      maxTimer: 3.8,
    };
  }

  private descendNextFloor(): void {
    const nextLevel = this.floor.secretFloorId
      ? Math.min(MAX_FLOOR_LEVEL, this.floor.returnToTier ?? this.floor.level + 1)
      : this.floor.level + 1;
    this.player.tookRedDamageOnFloor = false;
    this.player.tookDamageInRoom = false;
    this.player.chaosPhantomEyes = [];
    this.player.adrenalineStacks = 0;
    if (this.player.stats.chitinCarapace && this.player.boneArmor < 6) {
      this.player.boneArmor = Math.min(6, this.player.boneArmor + 1);
    }
    progression.recordEvent({ type: 'floor_reached', floor: nextLevel, variantId: this.player.variantId });
    this.floor = generateFloor(nextLevel, this.rng, this.lootPool, this.hardMode, {
      visitedGuildhall: this.player.visitedGuildhall,
      visitedMindflayer: this.player.visitedMindflayer,
      visitedBlackLoch: this.player.visitedBlackLoch,
    });
    this.currentRoom = this.floor.rooms.get(roomKey(this.floor.currentGx, this.floor.currentGy))!;
    this.pactRoom = null;
    this.inPactRoom = false;
    this.floorTransition = null;

    this.player.x = ROOM_OFFSET_X + ROOM_INNER_W / 2;
    this.player.y = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
    this.player.vx = 0;
    this.player.vy = 0;
    snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
    this.clearRoomTransients();

    this.sound.playDoorOpen();
    this.shake = 5;
    this.autosaveRun();
    const curseInfo = CURSE_LABELS[this.floor.curse];
    this.banner = {
      title: `TIER ${nextLevel}: ${this.floor.biomeName}`,
      subtitle:
        this.floor.curse !== 'none'
          ? `${curseInfo.name}!`
          : nextLevel >= MAX_FLOOR_LEVEL
            ? 'THE CROWN OF THE HANGING SPIRE AWAITS'
            : nextLevel === 7
              ? 'THE ASTRAL OBSERVATORY SPINS ABOVE BLACK LOCH'
              : nextLevel === 6
                ? 'THE MYCELIAL ABYSS CLINGS TO THE ROCK SPIRE'
                : nextLevel === 5
                  ? 'GLACIAL HOARFROST ENCASES THE UPPER TIER'
                  : nextLevel === 4
                    ? 'THE DUERGAR ASHEN FORGE ROARS ABOVE'
                    : 'ASCENDING HIGHER UP THE HANGING SPIRE',
      color:
        this.floor.curse !== 'none'
          ? curseInfo.color
          : nextLevel >= MAX_FLOOR_LEVEL
            ? getBiome(nextLevel, this.player.variantId).accentBright
            : nextLevel === 7
              ? '#ffe382'
              : nextLevel === 6
                ? '#b5ff6b'
                : nextLevel === 5
                  ? '#a6f4ff'
                  : nextLevel === 4
                    ? '#ff9642'
                    : '#7ae8ff',
      timer: 3.4,
      maxTimer: 3.4,
    };
  }

  private enterPactRoom(): void {
    const firstVisit = !this.pactRoom;
    if (!this.inPactRoom) {
      this.pactReturnGx = this.currentRoom.gx;
      this.pactReturnGy = this.currentRoom.gy;
    }
    if (!this.pactRoom) {
      this.pactRoom = createPactRoom(this.floor.level, this.rng, this.lootPool);
    }
    if (firstVisit) {
      progression.recordEvent({ type: 'pact_room_entered' });
    }
    this.player.tookDamageInRoom = false;
    this.inPactRoom = true;
    this.pactExitGraceTimer = 0.38;
    this.currentRoom = this.pactRoom;
    this.player.x = ROOM_OFFSET_X + ROOM_INNER_W / 2;
    this.player.y = ROOM_OFFSET_Y + ROOM_INNER_H - 34;
    this.player.vx = 0;
    this.player.vy = 0;
    snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
    this.clearRoomTransients();
    this.sound.playCentralEye();
    this.banner = {
      title: 'SHRINE OF THE ELDRITCH PACT',
      subtitle: 'TRADE MAX BLOOD HEARTS FOR FORBIDDEN POWER',
      color: '#e08cff',
      timer: 2.8,
      maxTimer: 2.8,
    };
  }

  private checkDoorTransitions(): void {
    const p = this.player;
    const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
    const cy = ROOM_OFFSET_Y + ROOM_INNER_H / 2;

    // Return from Pact Shrine cleanly through the visible South Return Archway
    if (
      this.inPactRoom &&
      this.pactExitGraceTimer <= 0 &&
      Math.abs(p.x - cx) < 20 &&
      p.y > ROOM_OFFSET_Y + ROOM_INNER_H + 1
    ) {
      this.inPactRoom = false;
      this.currentRoom =
        this.floor.rooms.get(roomKey(this.pactReturnGx, this.pactReturnGy)) ??
        this.floor.rooms.get(roomKey(this.floor.bossGx, this.floor.bossGy))!;
      p.x = cx + 78;
      p.y = ROOM_OFFSET_Y + 72;
      snapTentaclesToPlayer(this.tentacles, p.x, p.y);
      this.clearRoomTransients();
      this.sound.playDoorOpen();
      return;
    }

    const checks: { dir: Direction; near: boolean; crossed: boolean; slideX: number; slideY: number; spawnX: number; spawnY: number }[] = [
      {
        dir: 'N',
        near: Math.abs(p.x - cx) < 20 && p.y <= ROOM_OFFSET_Y + p.radius + 4,
        crossed: Math.abs(p.x - cx) < 18 && p.y < ROOM_OFFSET_Y - 2,
        slideX: 0,
        slideY: -120,
        spawnX: cx,
        spawnY: ROOM_OFFSET_Y + ROOM_INNER_H - 20,
      },
      {
        dir: 'S',
        near: Math.abs(p.x - cx) < 20 && p.y >= ROOM_OFFSET_Y + ROOM_INNER_H - p.radius - 4,
        crossed: Math.abs(p.x - cx) < 18 && p.y > ROOM_OFFSET_Y + ROOM_INNER_H + 2,
        slideX: 0,
        slideY: 120,
        spawnX: cx,
        spawnY: ROOM_OFFSET_Y + 20,
      },
      {
        dir: 'W',
        near: Math.abs(p.y - cy) < 20 && p.x <= ROOM_OFFSET_X + p.radius + 4,
        crossed: Math.abs(p.y - cy) < 18 && p.x < ROOM_OFFSET_X - 2,
        slideX: -160,
        slideY: 0,
        spawnX: ROOM_OFFSET_X + ROOM_INNER_W - 20,
        spawnY: cy,
      },
      {
        dir: 'E',
        near: Math.abs(p.y - cy) < 20 && p.x >= ROOM_OFFSET_X + ROOM_INNER_W - p.radius - 4,
        crossed: Math.abs(p.y - cy) < 18 && p.x > ROOM_OFFSET_X + ROOM_INNER_W + 2,
        slideX: 160,
        slideY: 0,
        spawnX: ROOM_OFFSET_X + 20,
        spawnY: cy,
      },
    ];

    for (const c of checks) {
      const door = this.currentRoom.doors[c.dir];
      if (!door || door.secretHidden) continue;

      // Auto-unlock locked Shop / Reliquary door if player walks up with a Key!
      // (Guildhall's Grand Hall Boss Door is sealed by 2 War-Banners and CANNOT be opened with Keys!)
      if (door.locked && this.currentRoom.cleared && c.near) {
        if (this.floor.secretFloorId === 'guildhall' && door.targetType === 'boss') {
          if (Math.floor(this.elapsedTime * 2) % 2 === 0 && !this.banner) {
            const rem = this.floor.guildBannersRemaining ?? 2;
            this.particles.spawnText(p.x, p.y - 18, `SEALED! SMASH ${rem} WAR-BANNER${rem > 1 ? 'S' : ''}`, '#ffe066', 0.9);
          }
        } else if (this.player.keys > 0) {
          this.player.keys -= 1;
          door.locked = false;
          syncRoomDoorStates(this.currentRoom, this.floor.rooms);
          this.sound.playPickup(false);
          this.particles.spawnBurst(p.x, p.y, 12, '#ffe37a', 25, 90, 0.2, 0.45, 2);
          this.particles.spawnText(p.x, p.y - 16, 'UNLOCKED!', '#ffe894', 0.8);
        }
      }

      if (door.open && c.crossed) {
        const nextRoom = this.floor.rooms.get(roomKey(door.targetGx, door.targetGy));
        if (!nextRoom) continue;

        this.floor.currentGx = nextRoom.gx;
        this.floor.currentGy = nextRoom.gy;
        this.currentRoom = nextRoom;
        nextRoom.visited = true;
        syncRoomDoorStates(nextRoom, this.floor.rooms);

        p.x = c.spawnX;
        p.y = c.spawnY;
        p.vx *= 0.2;
        p.vy *= 0.2;
        snapTentaclesToPlayer(this.tentacles, p.x, p.y);
        this.clearRoomTransients();

        // Give player a generous 1.60s tactical preparation window when entering an uncleared room
        // and guarantee no enemy materializes right on top of the entry doorway!
        if (!nextRoom.cleared && nextRoom.enemies.length > 0) {
          const roomMidX = ROOM_OFFSET_X + ROOM_INNER_W / 2;
          const roomMidY = ROOM_OFFSET_Y + ROOM_INNER_H / 2;
          for (const e of nextRoom.enemies) {
            if (e.hp <= 0) continue;
            e.spawnTimer = ROOM_ENTRY_SPAWN_DELAY;
            e.spawnMaxTimer = ROOM_ENTRY_SPAWN_DELAY;
            e.telegraphTimer = 0;
            const dDoor = dist(e.x, e.y, c.spawnX, c.spawnY);
            if (dDoor < 78 && !e.isBoss) {
              const pushAng = Math.atan2(roomMidY - c.spawnY, roomMidX - c.spawnX);
              e.x = Math.max(ROOM_OFFSET_X + 36, Math.min(ROOM_OFFSET_X + ROOM_INNER_W - 36, e.x + Math.cos(pushAng) * 52));
              e.y = Math.max(ROOM_OFFSET_Y + 36, Math.min(ROOM_OFFSET_Y + ROOM_INNER_H - 36, e.y + Math.sin(pushAng) * 42));
            }
          }
        }

        this.roomSlideX = c.slideX;
        this.roomSlideY = c.slideY;

        // Pale Specter Variant: Astral Mantle regenerates once per room + resets flawless-room trackers!
        p.mantleLostInRoom = false;
        p.tookDamageInRoom = false;
        if (p.astralMantle && p.astralHp < 2) {
          p.astralHp = 2;
          this.particles.spawnShockwave(p.x, p.y - 8, 28, '#d28aff', 0.28);
          this.particles.spawnText(p.x, p.y - 22, 'MANTLE RESTORED', '#dfb0ff', 0.85);
        }

        // Blind Oracle Hive Mind passive: hatches 2 sentinel homing Brood Gazers entering any combat room!
        if (p.broodMastery && !nextRoom.cleared && nextRoom.enemies.length > 0) {
          const combatCtx = this.buildCombatContext();
          for (let g = 0; g < 2; g++) {
            const ga = p.aimAngle + (g === 0 ? -0.55 : 0.55);
            const gz = spawnPlayerProjectile(
              combatCtx,
              p.x + Math.cos(ga) * 14,
              p.y - 6 + Math.sin(ga) * 14,
              ga,
              155,
              12,
              '#66e0a3',
              '#ffffff',
              3.2,
              'hive',
              1,
              1,
              false,
              30,
            );
            gz.homing = true;
            gz.isGazerSummon = true;
          }
          this.particles.spawnText(p.x, p.y - 24, 'BROOD AWAKENS!', '#66e0a3', 0.8);
        }

        // Polyp 9th Stalk chooses a fresh random equipped eye each room!
        if (p.stats.polypStalk) {
          const equipped = p.slots.filter((s): s is NonNullable<typeof s> => s !== null);
          p.polypEyeId = equipped.length > 0 ? this.rng.pick(equipped).id : 'amber';
        }

        // Boss or 4-Hero Adventuring Party Intro Splash Banner!
        if (nextRoom.type === 'boss' && !nextRoom.cleared && p.stats.astralBattery) {
          p.centralCharge = p.centralMaxCharge;
          this.particles.spawnShockwave(p.x, p.y - 8, 44, '#ffe382', 0.3);
          this.particles.spawnText(p.x, p.y - 26, 'ASTRAL DYNAMO FULL!', '#ffe382', 1.0);
        }
        if (
          (nextRoom.type === 'boss' || nextRoom.type === 'hero_party' || nextRoom.type === 'secret_combat') &&
          !nextRoom.cleared &&
          !nextRoom.bossIntroShown
        ) {
          nextRoom.bossIntroShown = true;
          if (nextRoom.type === 'hero_party') {
            nextRoom.heroPartyQuip = getHeroPartyIntroQuip(
              this.floor.level,
              this.player.variantId,
              this.player.runPartiesSlain ?? 0,
              this.player.lastSlainCompanyName,
            );
          }
          this.bossIntroTimer = nextRoom.type === 'hero_party' ? 2.5 : 1.6;
          this.bossIntroName = nextRoom.bossName ?? 'FLOOR GUARDIAN';
          this.bossIntroSub = nextRoom.bossSubtitle ?? '';
          this.sound.playBossIntro();
        }
        this.autosaveRun();
        return;
      }
    }
  }

  private teleportBlinkToSafeRoom(): void {
    // Scroll of Astral Escape: warp to an unvisited Ocular Reliquary, else back to Start Room!
    const targetRoom =
      Array.from(this.floor.rooms.values()).find((r) => r.type === 'reliquary' && !r.visited) ??
      this.floor.rooms.get(roomKey(5, 5))!;
    this.inPactRoom = false;
    this.floor.currentGx = targetRoom.gx;
    this.floor.currentGy = targetRoom.gy;
    this.currentRoom = targetRoom;
    targetRoom.visited = true;
    syncRoomDoorStates(targetRoom, this.floor.rooms);

    this.player.x = ROOM_OFFSET_X + ROOM_INNER_W / 2;
    this.player.y = ROOM_OFFSET_Y + ROOM_INNER_H - 36;
    this.player.vx = 0;
    this.player.vy = 0;
    snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
    this.clearRoomTransients();
    this.particles.spawnShockwave(this.player.x, this.player.y - 8, 52, '#5ce1ff', 0.35);
  }

  private buildCombatContext(): CombatContext {
    return {
      player: this.player,
      tentacles: this.tentacles,
      floor: this.floor,
      room: this.currentRoom,
      projectiles: this.projectiles,
      beams: this.beams,
      pools: this.pools,
      bombs: this.bombs,
      minions: this.minions,
      particles: this.particles,
      sound: this.sound,
      rng: this.rng,
      lootPool: this.lootPool,
      hitStop: this.hitStop,
      shake: this.shake,
      banner: this.banner,
      kills: this.kills,
      onPlayerDied: () => {
        clearActiveRunSave();
        this.screen = 'gameover';
        this.sound.setMusicState('title', false, 'normal', false);
        this.sound.playDefeatToll();
        this.overlay.showEndScreen(false, this.player, this.floor, this.kills, this.rng.seedString);
      },
      onVictory: () => {
        clearActiveRunSave();
        this.playEndingCutscene(this.player.variantId, this.hardMode, () => {
          this.screen = 'victory';
          this.sound.setMusicState('title', false, 'sanctum', false);
          this.overlay.showEndScreen(true, this.player, this.floor, this.kills, this.rng.seedString);
        });
      },
      onDescendFloor: () => this.beginFloorTransition('descend'),
      onEnterPactRoom: () => this.beginFloorTransition('pact'),
      onEnterSecretFloor: (secretId) => this.beginFloorTransition('secret', secretId),
      onTeleportBlink: () => this.teleportBlinkToSafeRoom(),
      onRequestEyeSwap: (pedestal) => {
        this.input.clearTransient();
        this.sound.playUiClick();
        this.sound.setMusicMuffled(true);
        this.overlay.openEyeSwapModal(this.player, pedestal, (slotIndex) => {
          const swapCtx = this.buildCombatContext();
          if (completeEyeSocketSwap(swapCtx, pedestal, slotIndex)) {
            this.hitStop = swapCtx.hitStop;
            this.shake = Math.max(this.shake, swapCtx.shake);
            this.banner = swapCtx.banner;
            this.kills = swapCtx.kills;
          }
          snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
          this.autosaveRun();
        });
      },
      onRequestAltarReroll: (machine) => {
        this.input.clearTransient();
        this.sound.playUiClick();
        this.sound.setMusicMuffled(true);
        this.overlay.openAltarRerollModal(this.player, machine, (slotIndex) => {
          const rerollCtx = this.buildCombatContext();
          if (completeAltarReroll(rerollCtx, machine, slotIndex)) {
            this.hitStop = rerollCtx.hitStop;
            this.shake = Math.max(this.shake, rerollCtx.shake);
            this.banner = rerollCtx.banner;
            this.kills = rerollCtx.kills;
          }
          snapTentaclesToPlayer(this.tentacles, this.player.x, this.player.y);
          this.autosaveRun();
        });
      },
      onTalkNpc: (npc) => {
        const def = UNDERDARK_NPCS[npc.id];
        if (!def) return;
        this.sound.playUiClick();
        if (this.activeSpeech && this.activeSpeech.npcId === npc.id) {
          const cleanLen = this.activeSpeech.text.length;
          if (this.activeSpeech.elapsed * 72 < cleanLen - 4) {
            this.activeSpeech.elapsed = 99;
            this.activeSpeech.timer = Math.max(this.activeSpeech.timer, 7.5);
            return;
          }
        }
        const totalPages = 2 + def.banterLines.length;
        const lineIdx = npc.spokeCount;
        npc.spokeCount += 1;
        const { text, tag } = getNpcDialogueLine(npc.id, this.player.variantId, this.floor.level, lineIdx);
        this.activeSpeech = {
          npcId: npc.id,
          x: npc.x,
          y: npc.y,
          name: def.shortName,
          tag,
          text,
          accentColor: def.accentColor,
          page: (lineIdx % totalPages) + 1,
          totalPages,
          timer: 9.5,
          maxTimer: 9.5,
          elapsed: 0,
        };
      },
      onOpenShellGame: (machine) => {
        const cost = machine.costTeeth ?? 10;
        if (machine.usesLeft <= 0 || this.player.teeth < cost) return;
        this.player.teeth -= cost;
        const roundNum = (machine.playsUsed ?? 0) + 1;
        machine.playsUsed = roundNum;
        machine.usesLeft = Math.max(0, machine.usesLeft - 1);
        this.input.clearTransient();
        this.sound.playUiClick();
        this.sound.setMusicMuffled(true);
        this.overlay.openShellGameModal(
          cost,
          (won) => {
            const cCtx = this.buildCombatContext();
            const res = resolveShellGameResult(cCtx, machine, won, roundNum);
            this.banner = cCtx.banner;
            this.shake = Math.max(this.shake, cCtx.shake);
            return res;
          },
          () => this.autosaveRun(),
          roundNum,
        );
      },
      onOpenFortuneWheel: (machine) => {
        const cost = machine.costTeeth ?? 22;
        if (this.player.teeth < cost) return;
        this.player.teeth -= cost;
        machine.usesLeft = Math.max(0, machine.usesLeft - 1);
        this.input.clearTransient();
        this.sound.playUiClick();
        this.sound.setMusicMuffled(true);
        this.overlay.openFortuneWheelModal(
          cost,
          this.rng,
          (wedgeIdx) => {
            const cCtx = this.buildCombatContext();
            const res = resolveFortuneWheel(cCtx, machine, wedgeIdx);
            this.banner = cCtx.banner;
            this.shake = Math.max(this.shake, cCtx.shake);
            return { resultText: res.resultText, color: res.wedge.color, label: res.wedge.label };
          },
          () => this.autosaveRun(),
        );
      },
      onOpenArcadeCabinet: (machine) => {
        const cost = machine.costTeeth ?? 10;
        if (machine.usesLeft <= 0 || this.player.teeth < cost || !machine.cabinetGame) return;
        this.player.teeth -= cost;
        machine.usesLeft = Math.max(0, machine.usesLeft - 1);
        machine.playsUsed = (machine.playsUsed ?? 0) + 1;
        this.input.clearTransient();
        this.sound.playUiClick();
        this.sound.setMusicMuffled(true);
        this.overlay.openArcadeCabinetModal(
          machine.cabinetGame,
          this.sound,
          (result) => {
            const cCtx = this.buildCombatContext();
            const award = awardArcadeCabinetResult(cCtx, machine, result.ticketsEarned);
            this.banner = cCtx.banner;
            this.shake = Math.max(this.shake, cCtx.shake);
            return award;
          },
          () => this.autosaveRun(),
          {
            costTeeth: cost,
            playsLeft: () => machine.usesLeft,
            canAffordReplay: () => machine.usesLeft > 0 && this.player.teeth >= cost,
            onPayReplay: () => {
              if (machine.usesLeft <= 0 || this.player.teeth < cost) return false;
              this.player.teeth -= cost;
              machine.usesLeft = Math.max(0, machine.usesLeft - 1);
              machine.playsUsed = (machine.playsUsed ?? 0) + 1;
              return true;
            },
            showTouchControls: this.touchControls.isTouchModePreferred(),
          },
        );
      },
      onOpenPrizeCounter: (machine) => {
        this.input.clearTransient();
        this.sound.playUiClick();
        this.sound.setMusicMuffled(true);
        this.overlay.openPrizeCounterModal(
          this.player,
          (prizeId) => {
            const cCtx = this.buildCombatContext();
            const res = redeemArcadePrize(cCtx, machine, prizeId);
            this.banner = cCtx.banner;
            return res;
          },
          () => this.autosaveRun(),
          machine,
        );
      },
      onOpenDonationCoffer: (machine) => {
        this.input.clearTransient();
        this.sound.playUiClick();
        this.sound.setMusicMuffled(true);
        this.overlay.openDonationCofferModal(
          this.player,
          machine,
          (amount) => {
            const cCtx = this.buildCombatContext();
            const res = depositToDonationCoffer(cCtx, machine, amount);
            this.banner = cCtx.banner;
            return res;
          },
          () => this.autosaveRun(),
        );
      },
    };
  }

  private syncDynamicMusic(showToastOnChange = true): void {
    let track: MusicTrackId = 'title';
    let inCombat = false;
    let mood: RoomAudioMood = 'normal';
    let bossEnraged = false;

    if (this.screen === 'playing' && this.currentRoom && this.floor) {
      const liveBoss = this.currentRoom.enemies.find((e) => e.isBoss && e.hp > 0);
      const liveHero = this.currentRoom.enemies.find((e) => e.isHero && e.hp > 0);
      inCombat = !this.currentRoom.cleared && this.currentRoom.enemies.some((e) => e.hp > 0);

      if (liveBoss) {
        track = liveBoss.kind === 'boss_xanathos' ? 'final_boss' : 'boss';
        bossEnraged = liveBoss.phase >= 2;
      } else if ((this.currentRoom.type === 'hero_party' || this.currentRoom.type === 'secret_combat') && liveHero) {
        track = 'hero_party';
      } else if (this.currentRoom.type === 'secret_combat' && inCombat) {
        track = 'boss';
      } else {
        track = getBiome(this.floor.level, this.player.variantId, this.floor.secretFloorId).musicTrack;
      }

      if (this.currentRoom.type === 'pact') {
        mood = 'pact';
      } else if (
        this.currentRoom.type === 'shop' ||
        this.currentRoom.type === 'altar' ||
        this.currentRoom.type === 'reliquary' ||
        this.currentRoom.type === 'casino' ||
        this.currentRoom.type === 'arcade' ||
        this.currentRoom.type === 'treasury' ||
        this.currentRoom.type === 'secret'
      ) {
        mood = 'sanctum';
      }
    }

    const changed = this.sound.setMusicState(track, inCombat, mood, bossEnraged);
    if (changed && showToastOnChange && this.screen === 'playing') {
      this.musicToastTitle = this.sound.getTrackTitle();
      this.musicToastTimer = 3.2;
    }
  }

  /** Computes the contextual Touch INTERACT label whenever standing near a chest, pedestal, NPC, machine, or portal. */
  private computeNearbyInteractPrompt(): string | null {
    const p = this.player;
    const room = this.currentRoom;
    if (!p || !room) return null;

    if (room.npc && dist(p.x, p.y, room.npc.x, room.npc.y) <= 44) {
      return `TALK ${UNDERDARK_NPCS[room.npc.id]?.name.split(' ')[0].toUpperCase() ?? 'NPC'}`;
    }
    if (room.extraNpcs) {
      for (const extra of room.extraNpcs) {
        if (dist(p.x, p.y, extra.x, extra.y) <= 44) {
          return `TALK ${UNDERDARK_NPCS[extra.id]?.name.split(' ')[0].toUpperCase() ?? 'NPC'}`;
        }
      }
    }
    for (const c of room.chests) {
      if (!c.opened && dist(p.x, p.y, c.x, c.y) <= 38) {
        return c.locked ? 'UNLOCK CHEST' : 'OPEN CHEST';
      }
    }
    for (const ped of room.pedestals) {
      if (!ped.taken && dist(p.x, p.y, ped.x, ped.y) <= 38) {
        return ped.priceTeeth ? `BUY (${ped.priceTeeth}T)` : ped.priceHearts ? 'SEAL PACT' : 'TAKE ITEM';
      }
    }
    for (const m of room.machines) {
      if (m.usesLeft > 0 && dist(p.x, p.y, m.x, m.y) <= 40) {
        if (m.kind === 'arcade_cabinet') return 'PLAY ARCADE';
        if (m.kind === 'prize_counter') return 'PRIZE COUNTER';
        if (m.kind === 'shell_game') return 'PLAY SKULLS';
        if (m.kind === 'fortune_wheel') return 'SPIN WHEEL';
        if (m.kind === 'slot_machine') return 'PULL SLOTS';
        if (m.kind === 'donation_coffer') return 'DONATE TEETH';
        if (m.kind === 'tidal_sluice') return 'OPEN BLACK LOCH';
        if (m.kind === 'psionic_shrine') return 'OPEN DEEP RIFT';
        return 'USE ALTAR';
      }
    }
    const cx = ROOM_OFFSET_X + ROOM_INNER_W / 2;
    if (room.trapdoorOpen && dist(p.x, p.y, cx, ROOM_OFFSET_Y + 46) <= 38) {
      const nextTier = this.floor.secretFloorId
        ? Math.min(MAX_FLOOR_LEVEL, this.floor.returnToTier ?? this.floor.level + 1)
        : Math.min(MAX_FLOOR_LEVEL, this.floor.level + 1);
      return this.floor.secretFloorId ? `RETURN TIER ${nextTier}` : `ASCEND TIER ${nextTier}`;
    }
    if (room.pactPortalOpen && dist(p.x, p.y, cx + 78, ROOM_OFFSET_Y + 46) <= 38) {
      return 'ENTER PACT';
    }
    if (room.secretPortal) {
      const sp = getSecretPortalPos(room);
      if (dist(p.x, p.y, sp.x, sp.y) <= 38) {
        if (room.secretPortal === 'guildhall') {
          return (p.guildSeals ?? 0) >= 2 ? 'ENTER GUILDHALL' : 'NEED 2 SEALS';
        }
        if (room.secretPortal === 'black_loch') {
          return 'ENTER BLACK LOCH';
        }
        return 'ENTER DEEP RIFT';
      }
    }
    return null;
  }

  private update(dt: number): void {
    this.elapsedTime += dt;
    if (this.musicToastTimer > 0) {
      this.musicToastTimer = Math.max(0, this.musicToastTimer - dt);
    }
    if (this.unlockToast) {
      this.unlockToast.timer -= dt;
      if (this.unlockToast.timer <= 0) this.unlockToast = null;
    }
    if (!this.unlockToast && (this.screen === 'playing' || this.screen === 'victory' || this.screen === 'gameover')) {
      const nextUnlock = progression.popNextUnlockToast();
      if (nextUnlock) {
        this.unlockToast = { def: nextUnlock, timer: 4.2, maxTimer: 4.2 };
        this.sound.playPickup(true);
      }
    }

    if (this.screen === 'intro' && this.introCutscene) {
      this.touchControls.setGameplayVisible(false);
      this.introCutscene.update(dt);
      return;
    }
    if (this.screen === 'ending' && this.endingCutscene) {
      this.touchControls.setGameplayVisible(false);
      this.endingCutscene.update(dt);
      return;
    }

    // Poll spatial Gamepad UI navigation on menus, title screens, and modals!
    const menuActive = this.screen !== 'playing' || this.overlay.isAnyModalOpen();
    this.touchControls.setGameplayVisible(!menuActive);
    this.gamepadNav.update(
      dt,
      menuActive,
      this.settings.gamepad.enabled,
      this.overlay.isRebinding(),
      () => this.sound.playUiClick(),
      () => {
        if (this.overlay.isAnyModalOpen()) {
          this.overlay.closeTopModalForGamepad();
        }
      },
    );

    // Gentle idle animation on title screen / soundtrack studio
    if (this.screen !== 'playing') {
      if (this.screen !== 'music_studio') {
        this.syncDynamicMusic(false);
      }
      const sample = this.input.sample(this.player.x, this.player.y, dt);
      this.lastAimX = sample.aimX;
      this.lastAimY = sample.aimY;
      this.player.bobPhase += dt * 3.6;
      this.player.aimAngle = sample.aimAngle;
      this.player.aimX = sample.aimX;
      this.player.aimY = sample.aimY;
      updateTentacles(this.tentacles, this.player, [], this.elapsedTime, dt, false);
      return;
    }

    // Pause simulation while any RPG modal (Ocular Wheel, Pause, Options, Codex) is open
    if (this.overlay.isAnyModalOpen()) {
      this.sound.setMusicMuffled(true);
      this.input.clearTransient();
      return;
    }
    this.sound.setMusicMuffled(false);
    this.syncDynamicMusic(true);

    const scrollDef = this.player.heldScroll ? SCROLL_DEFINITIONS[this.player.heldScroll] : null;
    this.touchControls.syncHudState({
      dashCharges: this.player.dashCharges,
      dashMaxCharges: getEffectiveDashMaxCharges(this.player),
      centralCharge: this.player.centralCharge,
      centralMaxCharge: this.player.centralMaxCharge,
      bombs: this.player.bombs,
      hasScroll: Boolean(scrollDef),
      scrollColor: scrollDef?.color ?? '#6c5f8a',
      scrollShortName: scrollDef ? scrollDef.name.replace(/^(Scroll|Rune) of /i, '').slice(0, 6).toUpperCase() : '--',
      interactPrompt: this.computeNearbyInteractPrompt(),
    });
    const touchSnap = this.touchControls.sample();
    const input = this.input.sample(this.player.x, this.player.y, dt, touchSnap);
    this.lastAimX = input.aimX;
    this.lastAimY = input.aimY;
    this.lastFiring = input.firing;

    if (this.introSkipPauseGuard > 0) {
      this.introSkipPauseGuard = Math.max(0, this.introSkipPauseGuard - dt);
    }
    if (this.pactExitGraceTimer > 0) {
      this.pactExitGraceTimer = Math.max(0, this.pactExitGraceTimer - dt);
    }

    if (input.pauseTogglePressed && this.introSkipPauseGuard <= 0) {
      if (this.activeSpeech) {
        this.activeSpeech = null;
        this.sound.playUiClick();
        return;
      }
      this.sound.playUiClick();
      this.sound.setMusicMuffled(true);
      this.overlay.openPauseMenu(this.player, this.floor, this.kills, this.rng.seedString);
      return;
    }

    if (input.mutedTogglePressed) {
      const muted = this.sound.toggleMute();
      this.banner = {
        title: muted ? 'AUDIO MUTED' : 'AUDIO ENABLED',
        subtitle: 'M: MUTE ALL  |  N: TOGGLE MUSIC',
        color: '#b8b0c9',
        timer: 1.4,
        maxTimer: 1.4,
      };
    }

    if (input.musicTogglePressed) {
      const bgmOn = this.sound.toggleMusic();
      if (bgmOn) {
        this.musicToastTitle = this.sound.getTrackTitle();
        this.musicToastTimer = 2.8;
      }
      this.banner = {
        title: bgmOn ? 'DUNGEON-SYNTH ON' : 'MUSIC PAUSED',
        subtitle: bgmOn ? `NOW PLAYING: ${this.sound.getTrackTitle()}` : 'SFX ACTIVE — PRESS N TO RESUME MUSIC',
        color: bgmOn ? '#d8a6ff' : '#9c92b0',
        timer: 1.8,
        maxTimer: 1.8,
      };
    }

    if (input.wheelTogglePressed) {
      this.sound.playUiClick();
      this.sound.setMusicMuffled(true);
      this.overlay.openWheel(this.player, this.floor);
      return;
    }

    if (input.restartHeldSeconds >= 0.75) {
      this.input.resetRestartHold();
      this.startNewRun();
      return;
    }

    // Smooth room slide & shake decay
    this.roomSlideX *= Math.pow(0.001, dt);
    this.roomSlideY *= Math.pow(0.001, dt);
    if (Math.abs(this.roomSlideX) < 0.6) this.roomSlideX = 0;
    if (Math.abs(this.roomSlideY) < 0.6) this.roomSlideY = 0;
    this.shake = Math.max(0, this.shake - dt * 22);

    if (this.banner) {
      this.banner.timer -= dt;
      if (this.banner.timer <= 0) this.banner = null;
    }
    if (this.activeSpeech) {
      this.activeSpeech.elapsed += dt;
      this.activeSpeech.timer -= dt;
      if (
        this.activeSpeech.timer <= 0 ||
        dist(this.player.x, this.player.y, this.activeSpeech.x, this.activeSpeech.y) > 108
      ) {
        this.activeSpeech = null;
      }
    }

    if (this.updateFloorTransition(dt)) {
      return;
    }

    if (this.bossIntroTimer > 0) {
      this.bossIntroTimer = Math.max(0, this.bossIntroTimer - dt);
      updateTentacles(this.tentacles, this.player, this.currentRoom.enemies, this.elapsedTime, dt, false);
      return;
    }

    if (this.hitStop > 0) {
      this.hitStop = Math.max(0, this.hitStop - dt);
      return;
    }

    const combatCtx = this.buildCombatContext();

    if (input.dashPressed) {
      const prevDashCharges = this.player.dashCharges;
      triggerPlayerDash(combatCtx, input.moveX, input.moveY);
      if (this.player.dashCharges < prevDashCharges || this.player.dashTimer > 0) {
        this.input.triggerRumble(70, 0.28, 0.18);
      }
    }

    const { steppedSpikes, touchedBrazier } = updatePlayerMovement(this.player, input, this.currentRoom, dt);
    updateTentacles(this.tentacles, this.player, this.currentRoom.enemies, this.elapsedTime, dt, input.firing);

    if (steppedSpikes) {
      hitPlayer(combatCtx, 1);
      this.input.triggerRumble(140, 0.4, 0.65);
    } else if (touchedBrazier) {
      hitPlayer(combatCtx, 1);
      this.input.triggerRumble(140, 0.4, 0.65);
      this.particles.spawnBurst(this.player.x, this.player.y, 10, '#ff8533', 28, 90, 0.14, 0.34, 2);
      this.particles.spawnText(this.player.x, this.player.y - 16, 'SCORCHED!', '#ffaa44', 0.65);
    }

    if (input.centralEyePressed) {
      const prevCentralActive = this.player.centralActiveTimer;
      activateCentralEye(combatCtx);
      if (this.player.centralActiveTimer > prevCentralActive) {
        this.input.triggerRumble(190, 0.5, 0.72);
      }
    }

    if (input.useScrollPressed) {
      useHeldScroll(combatCtx);
    }

    if (input.interactPressed) {
      interactRoomFeature(combatCtx);
    }

    if (input.bombPressed && this.player.bombs > 0) {
      this.player.bombs -= 1;
      spawnBomb(combatCtx, this.player.x, this.player.y + 4, true, this.player.vx * 0.3, this.player.vy * 0.3);
      this.sound.playHit(false);
    }

    const wasCleared = this.currentRoom.cleared;
    const prevRelics = this.player.relicIds.length;
    const prevEyesCount = this.player.slots.filter(Boolean).length;
    const prevLens = this.player.centralLens;
    const prevScroll = this.player.heldScroll;

    updateCombat(combatCtx, input.firing, dt);

    // Sync mutated combat context fields back to game instance
    this.hitStop = combatCtx.hitStop;
    this.shake = combatCtx.shake;
    this.banner = combatCtx.banner;
    this.kills = combatCtx.kills;

    if (
      this.screen === 'playing' &&
      ((!wasCleared && this.currentRoom.cleared) ||
        this.player.relicIds.length !== prevRelics ||
        this.player.slots.filter(Boolean).length !== prevEyesCount ||
        this.player.centralLens !== prevLens ||
        this.player.heldScroll !== prevScroll)
    ) {
      this.autosaveRun();
    }

    this.particles.update(dt);
    this.checkDoorTransitions();
  }

  private render(): void {
    if (this.screen === 'intro' && this.introCutscene) {
      this.introCutscene.render(this.ctx);
      return;
    }
    if (this.screen === 'ending' && this.endingCutscene) {
      this.endingCutscene.render(this.ctx);
      return;
    }

    this.renderer.render(this.ctx, {
      player: this.player,
      tentacles: this.tentacles,
      floor: this.floor,
      room: this.currentRoom,
      projectiles: this.projectiles,
      beams: this.beams,
      pools: this.pools,
      bombs: this.bombs,
      minions: this.minions,
      particles: this.particles,
      banner: this.banner,
      activeSpeech: this.activeSpeech,
      unlockToast: this.unlockToast,
      bossIntroTimer: this.bossIntroTimer,
      bossIntroName: this.bossIntroName,
      bossIntroSub: this.bossIntroSub,
      roomSlideOffsetX: this.roomSlideX,
      roomSlideOffsetY: this.roomSlideY,
      shake: this.settings.screenShake ? this.shake : 0,
      time: this.elapsedTime,
      seedCode: this.rng.seedString,
      aimX: this.lastAimX,
      aimY: this.lastAimY,
      isFiring: this.lastFiring,
      muted: this.sound.isMuted(),
      musicEnabled: this.sound.isMusicEnabled(),
      musicTrackTitle: this.musicToastTitle || this.sound.getTrackTitle(),
      musicToastTimer: this.musicToastTimer,
      showDamageNumbers: this.settings.showDamageNumbers,
      showItemTooltips: this.settings.showItemTooltips,
      hostileOutlines: this.settings.hostileOutlines,
      playerShotOpacity: this.settings.playerShotOpacity / 100,
      controlPrompts: buildControlPrompts(
        this.settings,
        this.input.getActiveDevice(),
        this.input.getDetectedGlyphFamily(),
      ),
      floorTransition: this.floorTransition
        ? {
            phase: this.floorTransition.phase,
            progress: Math.min(1, this.floorTransition.timer / Math.max(0.001, this.floorTransition.duration)),
            focusX: this.floorTransition.focusX,
            focusY: this.floorTransition.focusY,
            tintColor: this.floorTransition.tintColor,
            ringColor: this.floorTransition.ringColor,
            label: this.floorTransition.label,
          }
        : null,
    });
  }

  private loop = (now: number): void => {
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
    this.lastFrameTime = now;

    this.update(dt);
    this.render();
    requestAnimationFrame(this.loop);
  };
}

// Keep unused import lint-free if showBanner is used dynamically
void showBanner;

window.addEventListener('DOMContentLoaded', () => {
  new EyeDestroyerGame();
});
