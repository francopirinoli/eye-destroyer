import { getVariantPortraitDataUrl } from '../art/beholderArt';
import { getEnemyAtlas } from '../art/enemiesArt';
import { getHeroSpriteBank } from '../art/heroesArt';
import { getEyeOrbDataUrl, getLensDataUrl, getRelicDataUrl, getScrollDataUrl } from '../art/items';
import { getNpcAtlas } from '../art/npcsArt';
import { TitleBeholderStage } from '../art/titleBeholder';
import { FullscreenTitleScene } from '../art/titleScene';
import { ENEMY_ARCHETYPES, FLOOR_BOSSES } from '../content/enemies';
import {
  ALL_EYE_IDS,
  CENTRAL_LENSES,
  evaluateSynergies,
  EYE_DEFINITIONS,
  formatEyeStatusProcSummary,
  SYNERGY_RULES,
} from '../content/eyes';
import { isHeroKind } from '../content/heroParties';
import { getNpcDialogueLine, UNDERDARK_NPCS } from '../content/npcs';
import { RELIC_BY_ID, RELICS } from '../content/relics';
import { ALL_SCROLL_IDS, CURSE_LABELS, SCROLL_DEFINITIONS } from '../content/scrolls';
import { COMPLETION_MARK_DEFS, getUnlockForReward, UNLOCK_DEFINITIONS, UnlockCategory } from '../content/unlocks';
import { BEHOLDER_VARIANTS, VARIANT_BY_ID } from '../content/variants';
import { ALL_MUSIC_TRACK_IDS, MusicPlaybackInfo, MusicTrackId, SoundEngine, TRACK_ROLES, TRACK_TITLES } from '../engine/audio';
import { getActiveStandardGamepad } from '../engine/input';
import { SeededRNG } from '../engine/rng';
import { ArcadeGameResult } from './arcadeMinigames';
import { ArcadePrizeId } from './casino';
import {
  canFuseWheelSlots,
  findFusableWheelPairs,
  fuseWheelSlots,
  getEffectiveDamageMult,
  getEffectiveFireRateMult,
  getEffectiveShopPrice,
  previewEyeSwapSynergies,
  swapSlots,
} from './beholder';
import { progression } from './progression';
import { floatingTooltip, FloatingTooltipContent } from './floatingTooltip';
import { getSavedRunSummary } from './runSave';
import {
  isDesktopShell,
  isNativeFullscreenActive,
  quitDesktopApp,
  toggleNativeFullscreen,
} from './storageAdapter';
import {
  BINDABLE_ACTION_META,
  BindableAction,
  cloneGamepadSettings,
  cloneKeybinds,
  cloneSettings,
  DEFAULT_GAMEPAD_SETTINGS,
  DEFAULT_KEYBINDS,
  DEFAULT_SETTINGS,
  formatGamepadButton,
  formatKeyCode,
  GAMEPAD_ACTION_META,
  AudioQualityPreference,
  GamepadAction,
  GamepadAimMode,
  GamepadGlyphFamily,
  GamepadGlyphPreference,
  GameSettings,
  GraphicsQualityPreference,
  rebindGamepadAction,
  rebindKeyAction,
  resolveAudioQuality,
  resolveGlyphFamily,
  resolveGraphicsQuality,
  TouchControlsMode,
} from './settings';
import {
  mountArcadeCabinetModal,
  mountDonationCofferModal,
  mountFortuneWheelModal,
  mountPrizeCounterModal,
  mountShellGameModal,
} from './specialModals';
import { SLOT_NAMES } from './tentacles';
import { AltarMachine, ArcadeGameId, BeholderVariantId, CentralLensId, EnemyKind, EyeId, FloorData, NpcId, Pedestal, PlayerState, RoomNpc, ScrollId } from './types';

export interface OverlayCallbacks {
  onStartRun: (seed?: string, variantId?: BeholderVariantId, playIntro?: boolean, hardMode?: boolean) => void;
  onContinueRun: () => void;
  onWatchIntro: (variantId: BeholderVariantId) => void;
  onWatchEnding: (variantId: BeholderVariantId, hardMode?: boolean) => void;
  onPreviewVariant: (variantId: BeholderVariantId) => void;
  onResumeFromModal: () => void;
  onWheelChanged: () => void;
  onSettingsChanged: (settings: GameSettings) => void;
  onTestSfx: () => void;
  onUiClick: () => void;
  onToggleMusic: () => boolean;
  onToggleMute: () => boolean;
  onRestartRun: () => void;
  onReturnToTitle: () => void;
  onOpenMusicStudio: () => void;
  onStudioSelectTrack: (trackId: MusicTrackId, inCombat: boolean) => void;
  onStudioJumpSection: (sectionIndex: number) => void;
  onStudioRestart: () => void;
  onStudioTogglePlay: () => boolean;
  getMusicPlaybackInfo: () => MusicPlaybackInfo;
  getComposedSections: (trackId: MusicTrackId) => { id: string; label: string; bars: number; startBar: number }[];
  isComposedTrack: (trackId: MusicTrackId) => boolean;
  getAudioStatus: () => { muted: boolean; musicEnabled: boolean; trackTitle: string };
  getGamepadInfo?: () => { connected: boolean; name: string | null; family: GamepadGlyphFamily };
  onTestRumble?: () => void;
  onRebindStateChanged?: (listening: boolean) => void;
}

type CodexTab = 'eyes' | 'relics' | 'synergies' | 'lenses' | 'bestiary' | 'secrets';
type OptionsTab = 'audio_video' | 'keyboard' | 'gamepad' | 'save';
type BestiaryFilter = 'all' | 'bosses' | 'anchors' | 'depths14' | 'depths58' | 'heroes';

const bestiarySpriteUrlCache = new Map<EnemyKind, string>();
const npcPortraitUrlCache = new Map<NpcId, string>();

function getNpcPortraitDataUrl(npcId: NpcId): string {
  const cached = npcPortraitUrlCache.get(npcId);
  if (cached) return cached;
  const atlas = getNpcAtlas();
  const url = atlas[npcId]?.portrait?.toDataURL() ?? '';
  npcPortraitUrlCache.set(npcId, url);
  return url;
}

function getBestiarySpriteDataUrl(kind: EnemyKind): string {
  const cached = bestiarySpriteUrlCache.get(kind);
  if (cached) return cached;
  let frame: HTMLCanvasElement | undefined;
  if (isHeroKind(kind)) {
    frame = getHeroSpriteBank().heroes[kind]?.[0];
  } else {
    const atlas = getEnemyAtlas();
    if (kind === 'boss_xanathos') {
      frame = atlas.bosses.boss_xanathos_flesh?.[0];
    } else if (kind in atlas.bosses) {
      frame = (atlas.bosses as Record<string, HTMLCanvasElement[]>)[kind]?.[0];
    } else {
      frame = atlas.regular[kind]?.[0];
    }
  }
  const url = frame ? frame.toDataURL() : '';
  bestiarySpriteUrlCache.set(kind, url);
  return url;
}

const BESTIARY_ROLE_META: Record<string, { label: string; color: string; tip: string }> = {
  swarm: { label: 'SWARM', color: '#8cff9e', tip: 'Agile pack threat — sweep with AoE or Dash through gaps.' },
  skirmisher: { label: 'SKIRMISHER', color: '#7ce8ff', tip: 'Fast flanker & striker — punish recovery windows.' },
  ranged: { label: 'RANGED', color: '#ffd166', tip: 'Long-range shooter — sidestep telegraphs or Dash cross-angle.' },
  heavy: { label: 'HEAVY ANCHOR', color: '#ff8552', tip: 'High-vitality bruiser — break armor or kite around pillars.' },
  weird: { label: 'WEIRD ANCHOR', color: '#d28aff', tip: 'Disruptive specialist — prioritize before it warps the room.' },
};

// Probe true discrete `display` transition support per animate-to-from-top-layer guide
let cachedCanTransitionDisplay: boolean | undefined;
function canTransitionDisplay(): boolean {
  if (cachedCanTransitionDisplay !== undefined) return cachedCanTransitionDisplay;
  if (!window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) {
    return false;
  }
  const probe = document.createElement('div');
  probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = 'none';
  cachedCanTransitionDisplay = getComputedStyle(probe).display === 'block';
  probe.remove();
  return cachedCanTransitionDisplay;
}

function supportsTopLayerExit(): boolean {
  return Boolean(window.CSS?.supports?.('overlay', 'auto') && canTransitionDisplay());
}

function escapeAttr(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function formatHalfHearts(halfHearts: number): string {
  const whole = halfHearts / 2;
  return Number.isInteger(whole) ? `${whole}` : whole.toFixed(1);
}

export class OverlayUI {
  private root: HTMLElement;
  private callbacks: OverlayCallbacks;
  private settings: GameSettings;

  private wheelDialog: HTMLDialogElement;
  private optionsDialog: HTMLDialogElement;
  private pauseDialog: HTMLDialogElement;
  private codexDialog: HTMLDialogElement;
  private eyeSwapDialog: HTMLDialogElement;
  private npcDialog: HTMLDialogElement;
  private specialDialog: HTMLDialogElement;
  private eyeSwapKeyHandler: ((e: KeyboardEvent) => void) | null = null;
  private npcKeyHandler: ((e: KeyboardEvent) => void) | null = null;
  private specialCleanup: (() => void) | null = null;

  private titleBeholder: TitleBeholderStage | null = null;
  private titleScene: FullscreenTitleScene | null = null;
  private titleKeyHandler: ((e: KeyboardEvent) => void) | null = null;
  private studioTimer: number | null = null;
  private selectedSlot: number | null = null;
  private selectedVariant: BeholderVariantId = 'oculus';
  private selectedHardMode = false;
  private activePlayer: PlayerState | null = null;
  private activeFloor: FloorData | null = null;
  private activeKills = 0;
  private activeSeed = '';
  private codexTab: CodexTab = 'eyes';
  private codexSearchQuery = '';
  private bestiaryFilter: BestiaryFilter = 'all';
  private secretsFilter: 'all' | UnlockCategory = 'all';
  private resetConfirmArmed = false;
  private onRefreshTitleView: (() => void) | null = null;
  private wheelTab: 'build' | 'recipes' = 'build';
  private optionsTab: OptionsTab = 'audio_video';
  private listeningKeyBind: { action: BindableAction; slot: 0 | 1 } | null = null;
  private listeningGpBind: GamepadAction | null = null;
  private rebindKeyHandler: ((e: KeyboardEvent) => void) | null = null;
  private rebindGpRafId = 0;
  private returnToPauseAfterSubdialog = false;

  // Track ARIA-owned toggletip triggers for capturing `toggle` sync
  private ownedExpandedTriggers = new WeakSet<HTMLElement>();
  private fallbackHideTimers = new WeakMap<HTMLElement, number>();

  constructor(root: HTMLElement, initialSettings: GameSettings, callbacks: OverlayCallbacks) {
    this.root = root;
    this.settings = cloneSettings(initialSettings);
    this.callbacks = callbacks;

    this.wheelDialog = this.createRpgDialog('ocular-wheel-dialog', 'wheel-dialog-title', 'rpg-dialog ocular-dialog rpg-scroll');
    this.optionsDialog = this.createRpgDialog('options-dialog', 'options-dialog-title', 'rpg-dialog options-dialog');
    this.pauseDialog = this.createRpgDialog('pause-dialog', 'pause-dialog-title', 'rpg-dialog pause-dialog rpg-scroll');
    this.codexDialog = this.createRpgDialog('codex-dialog', 'codex-dialog-title', 'rpg-dialog codex-dialog');
    this.eyeSwapDialog = this.createRpgDialog('eye-swap-dialog', 'eye-swap-dialog-title', 'rpg-dialog eye-swap-dialog rpg-scroll');
    this.npcDialog = this.createRpgDialog('npc-dialog', 'npc-dialog-title', 'rpg-dialog npc-dialog');
    this.specialDialog = this.createRpgDialog('special-room-dialog', 'special-dialog-title', 'rpg-dialog special-dialog');
    // Prevent accidental outside-canvas mouse clicks during frantic Arcade/Casino play from closing & eating Teeth!
    this.specialDialog.setAttribute('closedby', 'closerequest');

    this.installGlobalTooltipSupport();
    floatingTooltip.install();
  }

  private createRpgDialog(id: string, labelledBy: string, className: string): HTMLDialogElement {
    const dlg = document.createElement('dialog');
    dlg.id = id;
    dlg.setAttribute('closedby', 'any');
    dlg.setAttribute('aria-labelledby', labelledBy);
    dlg.className = className;
    document.body.appendChild(dlg);

    // Fallback light-dismiss when native <dialog closedby="any"> is unavailable (Safari)
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      let pressedOutside = false;
      const isOutside = (e: PointerEvent) => {
        const r = dlg.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      dlg.addEventListener('pointerdown', (e) => {
        pressedOutside = dlg.getAttribute('closedby') !== 'closerequest' && isOutside(e);
      });
      dlg.addEventListener('pointerup', (e) => {
        if (pressedOutside && isOutside(e)) {
          void this.closeTopLayer(dlg);
        }
      });
    }

    // Route Esc / cancel requests through exit-animation helper when native top-layer exit isn't supported
    dlg.addEventListener('cancel', (event) => {
      if (!supportsTopLayerExit()) {
        event.preventDefault();
        void this.closeTopLayer(dlg);
      }
    });

    dlg.addEventListener('close', () => {
      dlg.returnValue = '';
      floatingTooltip.hide();
      if (dlg === this.wheelDialog) {
        this.selectedSlot = null;
      }
      if (dlg === this.optionsDialog) {
        this.resetConfirmArmed = false;
      }
      if (dlg === this.eyeSwapDialog && this.eyeSwapKeyHandler) {
        window.removeEventListener('keydown', this.eyeSwapKeyHandler);
        this.eyeSwapKeyHandler = null;
      }
      if ((dlg === this.optionsDialog || dlg === this.codexDialog) && this.returnToPauseAfterSubdialog) {
        this.returnToPauseAfterSubdialog = false;
        this.openPauseMenu(this.activePlayer!, this.activeFloor!, this.activeKills, this.activeSeed);
        return;
      }
      if (!this.isAnyModalOpen()) {
        this.callbacks.onResumeFromModal();
      }
    });

    return dlg;
  }

  private async closeTopLayer(dlg: HTMLDialogElement): Promise<void> {
    if (!dlg.open) return;
    floatingTooltip.hide();
    if (!supportsTopLayerExit()) {
      dlg.setAttribute('data-closing', '');
      const animations = dlg.getAnimations({ subtree: true });
      if (animations.length > 0) {
        await Promise.race([
          Promise.allSettled(animations.map((a) => a.finished)),
          new Promise((r) => setTimeout(r, 400)),
        ]);
      }
      if (!dlg.hasAttribute('data-closing')) return;
      dlg.removeAttribute('data-closing');
    }
    dlg.close();
  }

  private installGlobalTooltipSupport(): void {
    // 1. Keep aria-expanded synchronized from popover `toggle` (capture phase because toggle doesn't bubble)
    document.addEventListener(
      'toggle',
      (evt) => {
        const target = evt.target;
        if (!(target instanceof HTMLElement) || !target.id || !target.hasAttribute('popover')) return;
        const isOpen = target.matches(':popover-open');
        const triggers = document.querySelectorAll<HTMLElement>(`[interestfor="${CSS.escape(target.id)}"]`);
        triggers.forEach((tr) => {
          if (this.ownedExpandedTriggers.has(tr)) {
            tr.setAttribute('aria-expanded', String(isOpen));
          }
        });
      },
      true,
    );

    // 2. Where popover="hint" falls back to "manual" (e.g. Safari), upgrade clickable toggletips to "auto" in beforetoggle
    const probe = document.createElement('div');
    if ('popover' in probe) {
      probe.setAttribute('popover', 'hint');
      if (probe.popover !== 'hint') {
        document.addEventListener(
          'beforetoggle',
          (e) => {
            const evt = e as ToggleEvent;
            const target = evt.target;
            if (!(target instanceof HTMLElement) || !target.id) return;
            const isToggletip =
              target.getAttribute('popover') === 'hint' &&
              Boolean(document.querySelector(`[popovertarget="${CSS.escape(target.id)}"]`));
            if (evt.newState === 'open' && isToggletip) {
              target.setAttribute('popover', 'auto');
            }
          },
          true,
        );
      }
    }
  }

  /**
   * Wires explicit ARIA semantics & hover/focus fallback for `[interestfor]` + `popover="hint"`
   * tooltips inside newly rendered containers (satisfies WCAG 1.4.13 hoverable, persistent, dismissible).
   */
  private wireTooltips(scope: ParentNode): void {
    const nativeInterest = 'interestForElement' in HTMLButtonElement.prototype;
    const triggers = scope.querySelectorAll<HTMLElement>('[interestfor]');

    triggers.forEach((trigger) => {
      const targetId = trigger.getAttribute('interestfor');
      if (!targetId) return;
      const hint = document.getElementById(targetId);
      if (!hint || hint.getAttribute('popover') !== 'hint') return;

      const hintText = (hint.textContent ?? '').replace(/\s+/g, ' ').trim();
      const triggerName = (
        trigger.getAttribute('aria-label') ||
        trigger.textContent ||
        trigger.getAttribute('title') ||
        ''
      )
        .replace(/\s+/g, ' ')
        .trim();

      if (hintText && hintText !== triggerName) {
        if (!hint.hasAttribute('role')) hint.setAttribute('role', 'tooltip');
        if (!triggerName) {
          if (!trigger.hasAttribute('aria-labelledby')) trigger.setAttribute('aria-labelledby', targetId);
        } else if (trigger.getAttribute('popovertarget') === targetId) {
          if (!trigger.hasAttribute('aria-expanded')) {
            trigger.setAttribute('aria-expanded', String(hint.matches(':popover-open')));
            this.ownedExpandedTriggers.add(trigger);
          }
        } else if (!trigger.hasAttribute('aria-describedby')) {
          trigger.setAttribute('aria-describedby', targetId);
        }
      }

      // Progressive hover/focus fallback when native `interestfor` is unavailable
      if (!nativeInterest && !trigger.dataset.tooltipWired && 'showPopover' in hint) {
        trigger.dataset.tooltipWired = '1';

        const clearHide = () => {
          const prev = this.fallbackHideTimers.get(hint);
          if (prev) {
            window.clearTimeout(prev);
            this.fallbackHideTimers.delete(hint);
          }
        };

        const show = () => {
          clearHide();
          // Close any other open hint tooltips without closing dialogs/auto popovers
          document.querySelectorAll<HTMLElement>('[popover="hint"]').forEach((other) => {
            if (other !== hint && other.matches(':popover-open')) {
              try {
                other.hidePopover();
              } catch {
                // ignore
              }
            }
          });
          // Position cleanly near trigger when CSS anchor positioning isn't supported
          if (!CSS.supports('position-area: block-end')) {
            const rect = trigger.getBoundingClientRect();
            const approxW = 300;
            const left = Math.max(12, Math.min(window.innerWidth - approxW - 12, rect.left + rect.width / 2 - approxW / 2));
            const placeAbove = rect.top > 180;
            hint.style.position = 'fixed';
            hint.style.left = `${Math.round(left)}px`;
            hint.style.top = placeAbove ? `${Math.max(8, Math.round(rect.top - 10))}px` : `${Math.round(rect.bottom + 8)}px`;
            hint.style.transform = placeAbove ? 'translateY(-100%)' : 'none';
            hint.style.margin = '0';
          }
          try {
            if (!hint.matches(':popover-open')) hint.showPopover();
          } catch {
            // ignore
          }
        };

        const scheduleHide = () => {
          clearHide();
          const timer = window.setTimeout(() => {
            try {
              if (hint.matches(':popover-open')) hint.hidePopover();
            } catch {
              // ignore
            }
          }, 130);
          this.fallbackHideTimers.set(hint, timer);
        };

        trigger.addEventListener('pointerenter', show);
        trigger.addEventListener('focus', show);
        trigger.addEventListener('pointerleave', scheduleHide);
        trigger.addEventListener('blur', scheduleHide);
        hint.addEventListener('pointerenter', clearHide);
        hint.addEventListener('pointerleave', scheduleHide);
      }
    });
  }

  private canToggleFullscreen(): boolean {
    if (isDesktopShell()) return true;
    return typeof document !== 'undefined' && Boolean(document.fullscreenEnabled || document.documentElement?.requestFullscreen);
  }

  private toggleFullscreen(): void {
    toggleNativeFullscreen();
  }

  private isFullscreenActive(): boolean {
    return isNativeFullscreenActive();
  }

  private syncRangeSlider(slider: HTMLInputElement, labelEl: HTMLElement | null): void {
    slider.style.setProperty('--attr-min', slider.min || '0');
    slider.style.setProperty('--attr-max', slider.max || '100');
    slider.style.setProperty('--control-value', slider.value);
    slider.setAttribute('aria-valuetext', `${slider.value}%`);
    if (labelEl) labelEl.textContent = `${slider.value}%`;
  }

  updateSettings(next: GameSettings): void {
    this.settings = { ...next };
  }

  isWheelOpen(): boolean {
    return this.wheelDialog.open;
  }

  isAnyModalOpen(): boolean {
    return (
      this.wheelDialog.open ||
      this.optionsDialog.open ||
      this.pauseDialog.open ||
      this.codexDialog.open ||
      this.eyeSwapDialog.open ||
      this.npcDialog.open ||
      this.specialDialog.open
    );
  }

  closeAllModals(): void {
    floatingTooltip.hide();
    this.returnToPauseAfterSubdialog = false;
    if (this.specialCleanup) {
      this.specialCleanup();
      this.specialCleanup = null;
    }
    if (this.wheelDialog.open) this.wheelDialog.close();
    if (this.optionsDialog.open) this.optionsDialog.close();
    if (this.pauseDialog.open) this.pauseDialog.close();
    if (this.codexDialog.open) this.codexDialog.close();
    if (this.eyeSwapDialog.open) this.eyeSwapDialog.close();
    if (this.npcDialog.open) this.npcDialog.close();
    if (this.specialDialog.open) this.specialDialog.close();
  }

  closeWheel(): void {
    if (this.wheelDialog.open) {
      void this.closeTopLayer(this.wheelDialog);
    }
  }

  clearScreenOverlay(): void {
    floatingTooltip.hide();
    this.destroyTitleBeholder();
    this.destroyTitleScene();
    this.detachTitleKeys();
    this.clearStudioTimer();
    this.onRefreshTitleView = null;
    this.root.innerHTML = '';
  }

  private clearStudioTimer(): void {
    if (this.studioTimer !== null) {
      window.clearInterval(this.studioTimer);
      this.studioTimer = null;
    }
  }

  private destroyTitleBeholder(): void {
    if (this.titleBeholder) {
      this.titleBeholder.destroy();
      this.titleBeholder = null;
    }
  }

  private destroyTitleScene(): void {
    if (this.titleScene) {
      this.titleScene.destroy();
      this.titleScene = null;
    }
  }

  private detachTitleKeys(): void {
    if (this.titleKeyHandler) {
      window.removeEventListener('keydown', this.titleKeyHandler);
      this.titleKeyHandler = null;
    }
  }

  // =========================================================================
  // 1. FULLSCREEN MAIN MENU -> FULLSCREEN CHARACTER SELECT (2-STEP FLOW)
  // =========================================================================
  showTitleScreen(
    lastSeed?: string,
    initialVariant?: BeholderVariantId,
    initialView: 'main' | 'select' = 'main',
  ): void {
    this.closeAllModals();
    this.destroyTitleBeholder();
    this.destroyTitleScene();
    this.detachTitleKeys();
    this.clearStudioTimer();
    if (initialVariant) this.selectedVariant = initialVariant;

    let currentSeed = lastSeed ?? '';
    let activeView: 'main' | 'select' = initialView;
    let menuIndex = 0;

    // Persistent full-bleed pixel-art throne canvas shell so Main <-> Select transitions have ZERO flash!
    this.root.innerHTML = `
      <div class="title-screen-overlay rpg-scroll">
        <canvas id="title-scene-canvas" width="320" height="180" aria-hidden="true"></canvas>
        <div id="title-scrim" class="mm-scrim"></div>
        <div id="title-view-host" style="width:100%; display:flex;"></div>
      </div>
    `;

    const sceneCanvas = this.root.querySelector<HTMLCanvasElement>('#title-scene-canvas');
    if (sceneCanvas) {
      this.titleScene = new FullscreenTitleScene(sceneCanvas, this.selectedVariant, activeView === 'main');
    }

    const host = this.root.querySelector<HTMLElement>('#title-view-host')!;
    const scrim = this.root.querySelector<HTMLElement>('#title-scrim')!;

    const renderView = () => {
      this.destroyTitleBeholder();
      this.detachTitleKeys();

      if (activeView === 'main') {
        scrim.className = 'mm-scrim';
        this.titleScene?.setShowHeroBeholder(true);
        const audio = this.callbacks.getAudioStatus();
        const savedRun = getSavedRunSummary();
        const savedMeta = savedRun
          ? `${savedRun.variantName} · TIER ${savedRun.floorLevel}${savedRun.hardMode ? ' · HARD' : ''} · ${savedRun.equippedEyes}/8 EYES`
          : '';
        const commands: { id: string; label: string; sub?: string; primary: boolean; isContinue?: boolean }[] = [
          ...(savedRun
            ? [{ id: 'mm-btn-continue', label: 'CONTINUE RUN', sub: savedMeta, primary: true, isContinue: true }]
            : []),
          { id: 'mm-btn-play', label: savedRun ? 'NEW RUN' : 'PLAY', primary: !savedRun },
          { id: 'mm-btn-intro', label: 'WATCH INTRO', primary: false },
          { id: 'mm-btn-codex', label: 'GRIMOIRE', primary: false },
          { id: 'mm-btn-options', label: 'OPTIONS', primary: false },
          ...(isDesktopShell() ? [{ id: 'mm-btn-quit', label: 'QUIT TO DESKTOP', primary: false }] : []),
        ];
        if (menuIndex >= commands.length) menuIndex = 0;

        host.innerHTML = `
          <div class="main-menu-stage">
            <div class="mm-hero-block">
              <header class="mm-brand">
                <h1 class="mm-logo">
                  <span class="mm-logo-line">EYE</span>
                  <span class="mm-logo-line">DESTROYER</span>
                </h1>
                <p class="mm-byline">A game by <strong>Beholdr</strong> <span class="mm-version-pill">v6.1</span></p>
              </header>

              <nav class="main-menu-nav" aria-label="Main Menu">
                ${commands
                  .map(
                    (cmd, idx) => `
                  <button
                    id="${cmd.id}"
                    type="button"
                    class="menu-cmd-btn ${cmd.primary ? 'primary-cmd' : ''} ${cmd.isContinue ? 'continue-cmd' : ''} ${idx === menuIndex ? 'is-focused' : ''}"
                    data-menu-idx="${idx}"
                  >
                    <span class="cmd-cursor" aria-hidden="true">&#9656;</span>
                    <span class="cmd-label-wrap">
                      <span>${cmd.label}</span>
                      ${cmd.sub ? `<span class="continue-run-meta">${cmd.sub}</span>` : ''}
                    </span>
                  </button>`,
                  )
                  .join('')}
              </nav>
            </div>

            <footer class="mm-footer-bar">
              <div class="mm-foot-hint">
                <span><kbd>&uarr;&darr;</kbd> NAVIGATE</span>
                <span><kbd>ENTER</kbd> SELECT</span>
                <button id="mm-btn-secrets" type="button" class="mm-secrets-pill" title="View Secrets &amp; Unlocks">
                  &#9733; SECRETS ${progression.getUnlockedCount()}/${progression.getTotalUnlockCount()}
                </button>
              </div>
              <div class="mm-audio-strip">
                <button id="mm-btn-studio" type="button" class="mm-track-tag" title="Open Soundtrack Studio">&#9834; ${audio.trackTitle}</button>
                <button id="mm-btn-bgm" type="button" class="rpg-btn tiny">BGM: ${audio.musicEnabled ? 'ON' : 'OFF'}</button>
                <button id="mm-btn-mute" type="button" class="rpg-btn tiny">${audio.muted ? 'MUTED' : 'AUDIO: ON'}</button>
                ${
                  this.canToggleFullscreen()
                    ? `<button id="mm-btn-fs" type="button" class="rpg-btn tiny">${this.isFullscreenActive() ? 'EXIT FS' : 'FULLSCREEN'}</button>`
                    : ''
                }
              </div>
            </footer>
          </div>
        `;

        const btns = Array.from(host.querySelectorAll<HTMLButtonElement>('.menu-cmd-btn'));
        const syncFocus = (nextIdx: number, focusDom = false) => {
          menuIndex = ((nextIdx % btns.length) + btns.length) % btns.length;
          btns.forEach((b, i) => b.classList.toggle('is-focused', i === menuIndex));
          if (focusDom) btns[menuIndex]?.focus();
        };

        btns.forEach((b, idx) => {
          b.addEventListener('pointerenter', () => syncFocus(idx, false));
          b.addEventListener('focus', () => syncFocus(idx, false));
        });

        host.querySelector<HTMLButtonElement>('#mm-btn-continue')?.addEventListener('click', () => {
          this.callbacks.onUiClick();
          this.callbacks.onContinueRun();
        });
        host.querySelector<HTMLButtonElement>('#mm-btn-play')?.addEventListener('click', () => {
          this.callbacks.onUiClick();
          activeView = 'select';
          renderView();
        });
        host.querySelector<HTMLButtonElement>('#mm-btn-intro')?.addEventListener('click', () => {
          this.callbacks.onUiClick();
          this.callbacks.onWatchIntro(this.selectedVariant);
        });
        host.querySelector<HTMLButtonElement>('#mm-btn-codex')?.addEventListener('click', () => {
          this.callbacks.onUiClick();
          this.openCodex('eyes', false);
        });
        host.querySelector<HTMLButtonElement>('#mm-btn-secrets')?.addEventListener('click', () => {
          this.callbacks.onUiClick();
          this.openCodex('secrets', false);
        });
        host.querySelector<HTMLButtonElement>('#mm-btn-options')?.addEventListener('click', () => {
          this.callbacks.onUiClick();
          this.openOptionsMenu(false);
        });
        host.querySelector<HTMLButtonElement>('#mm-btn-quit')?.addEventListener('click', () => {
          this.callbacks.onUiClick();
          quitDesktopApp();
        });
        host.querySelector<HTMLButtonElement>('#mm-btn-studio')?.addEventListener('click', () => {
          this.callbacks.onUiClick();
          this.callbacks.onOpenMusicStudio();
        });
        host.querySelector<HTMLButtonElement>('#mm-btn-bgm')?.addEventListener('click', () => {
          this.callbacks.onToggleMusic();
          renderView();
        });
        host.querySelector<HTMLButtonElement>('#mm-btn-mute')?.addEventListener('click', () => {
          this.callbacks.onToggleMute();
          renderView();
        });
        host.querySelector<HTMLButtonElement>('#mm-btn-fs')?.addEventListener('click', () => {
          this.callbacks.onUiClick();
          this.toggleFullscreen();
          window.setTimeout(() => renderView(), 120);
        });

        this.titleKeyHandler = (e: KeyboardEvent) => {
          if (this.isAnyModalOpen()) return;
          if (e.code === 'ArrowDown' || e.code === 'KeyS') {
            e.preventDefault();
            this.callbacks.onUiClick();
            syncFocus(menuIndex + 1, true);
          } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
            e.preventDefault();
            this.callbacks.onUiClick();
            syncFocus(menuIndex - 1, true);
          } else if (e.code === 'Enter' || e.code === 'Space') {
            if (document.activeElement?.tagName === 'BUTTON') return;
            e.preventDefault();
            btns[menuIndex]?.click();
          }
        };
        window.addEventListener('keydown', this.titleKeyHandler);
        return;
      }

      // View 2: Fullscreen "Choose Your Beholder" Character Select Screen!
      scrim.className = 'mm-scrim char-select-scrim';
      this.titleScene?.setShowHeroBeholder(false);
      this.titleScene?.setVariant(this.selectedVariant);

      const current = VARIANT_BY_ID[this.selectedVariant];
      const currentUnlocked = progression.isVariantUnlocked(current.id);
      const currentHardUnlocked = progression.isHardModeUnlocked(current.id);
      if (!currentHardUnlocked) {
        this.selectedHardMode = false;
      }
      const currentUnlockReq = getUnlockForReward('character', current.id);
      const currentMarks = progression.getMarksForVariant(current.id);
      const currentMarkCount = COMPLETION_MARK_DEFS.filter((m) => currentMarks[m.key]).length;
      const lens = CENTRAL_LENSES[current.startingLens];

      const variantButtons = BEHOLDER_VARIANTS.map((v) => {
        const unlocked = progression.isVariantUnlocked(v.id);
        const marks = progression.getMarksForVariant(v.id);
        const markCount = COMPLETION_MARK_DEFS.filter((m) => marks[m.key]).length;
        return `
          <button
            type="button"
            class="variant-crest ${v.id === this.selectedVariant ? 'active' : ''} ${unlocked ? '' : 'is-locked'} ${marks.hardVictory ? 'hard-cleared' : ''}"
            data-variant="${v.id}"
            aria-pressed="${v.id === this.selectedVariant ? 'true' : 'false'}"
            style="--crest-col:${v.accentColor}"
          >
            ${
              unlocked
                ? `<span class="crest-marks-pill ${markCount > 0 ? 'has-marks' : ''} ${marks.hardVictory ? 'hard-crown' : ''}" title="${markCount}/${COMPLETION_MARK_DEFS.length} Completion Marks${marks.hardVictory ? ' · Hard Mode Cleared!' : ''}">${marks.hardVictory ? '&#9819; ' : ''}${markCount}/${COMPLETION_MARK_DEFS.length}</span>`
                : `<span class="crest-marks-pill locked-pill" title="Locked Beholder">&#128274;</span>`
            }
            <img
              class="pixel-icon-img crest-portrait"
              src="${getVariantPortraitDataUrl(v.id, v.startingLens)}"
              alt=""
              width="38"
              height="38"
            />
            <span class="crest-meta">
              <span class="crest-name">${unlocked ? v.name : '???'}</span>
              <span class="crest-title">${unlocked ? v.title : 'LOCKED'}</span>
            </span>
          </button>`;
      }).join('');

      floatingTooltip.clearPrefix('title:');

      const completionMarksHtml = COMPLETION_MARK_DEFS.map((m) => {
        const earned = currentMarks[m.key];
        return `
          <button
            type="button"
            class="comp-mark-stamp ${earned ? 'earned' : 'unearned'}"
            style="--mark-col:${m.color}"
            data-ftip-title="${escapeAttr(m.label)}"
            data-ftip-badge="${earned ? 'EARNED' : 'UNEARNED'}"
            data-ftip-body="${escapeAttr(m.desc)}"
            data-ftip-accent="${m.color}"
            data-ftip-touch-inspect="true"
            aria-label="${escapeAttr(`${m.label}: ${m.desc}`)}"
          >
            <span class="stamp-glyph">${m.glyph}</span>
            <span class="stamp-tag">${m.shortTag}</span>
          </button>`;
      }).join('');

      const startEyeChips = current.startingEyes
        .map(({ id: eyeId }, idx) => {
          const def = EYE_DEFINITIONS[eyeId];
          const tipKey = `title:eye:${idx}:${eyeId}`;
          floatingTooltip.register(tipKey, () => this.makeEyeTooltip(eyeId, 1));
          return `
            <button type="button" class="mini-power-chip" data-ftip-key="${tipKey}" data-ftip-touch-inspect="true" style="border-color:${def.color}">
              <img class="pixel-icon-img" src="${getEyeOrbDataUrl(eyeId)}" alt="${def.name}" width="22" height="22" />
              <span style="color:${def.color}">${def.name}</span>
            </button>`;
        })
        .join('');

      const lensTipKey = `title:lens:${lens.id}`;
      floatingTooltip.register(lensTipKey, () => this.makeLensTooltip(lens.id));
      const lensChip = `
        <button type="button" class="mini-power-chip" data-ftip-key="${lensTipKey}" data-ftip-touch-inspect="true" style="border-color:${lens.color}">
          <img class="pixel-icon-img" src="${getLensDataUrl(lens.id)}" alt="${lens.name}" width="22" height="22" />
          <span style="color:${lens.color}">${lens.name}</span>
        </button>`;

      const startRelicChips = current.startingRelics
        .map((relicId, idx) => {
          const relic = RELIC_BY_ID[relicId];
          if (!relic) return '';
          const tipKey = `title:relic:${idx}:${relicId}`;
          floatingTooltip.register(tipKey, () => this.makeRelicTooltip(relicId));
          return `
            <button type="button" class="mini-power-chip" data-ftip-key="${tipKey}" data-ftip-touch-inspect="true" style="border-color:${relic.color}">
              <img class="pixel-icon-img" src="${getRelicDataUrl(relicId)}" alt="${relic.name}" width="22" height="22" />
              <span style="color:${relic.color}">${relic.name}</span>
            </button>`;
        })
        .join('');

      const fullHearts = Math.floor(current.redHp / 2);
      const astralHearts = Math.floor(current.astralHp / 2);
      const vitalityLabel = [
        fullHearts > 0 ? `${fullHearts} Blood` : '',
        astralHearts > 0 ? `${astralHearts} Astral` : '',
        current.boneArmor > 0 ? `${current.boneArmor} Bone` : '',
      ]
        .filter(Boolean)
        .join(' + ');

      const traitLabel = current.passiveName;

      host.innerHTML = `
        <div class="char-select-stage">
          <header class="cs-topbar">
            <button id="btn-back-main" type="button" class="rpg-btn">&larr; MAIN MENU <kbd>ESC</kbd></button>
            <div class="cs-title-group">
              <h1 class="cs-heading">CHOOSE YOUR BEHOLDER</h1>
              <span class="cs-sub" style="color:${current.accentColor}">${current.name} &mdash; ${current.title}</span>
            </div>
            <div class="header-btn-group">
              <button id="btn-open-codex" type="button" class="rpg-btn">GRIMOIRE</button>
              <button id="btn-open-options" type="button" class="rpg-btn">OPTIONS</button>
            </div>
          </header>

          <div class="cs-body">
            <div class="title-stage-grid">
              <div class="title-portrait-col">
                <div class="beholder-medallion ${currentUnlocked ? '' : 'is-locked'}" style="--crest-col:${current.accentColor}">
                  <canvas id="title-beholder-canvas" width="128" height="78" aria-label="Animated Beholder Portrait"></canvas>
                  ${currentUnlocked ? '' : '<div class="medallion-lock-tag">&#128274; LOCKED LINEAGE</div>'}
                </div>

                <div class="completion-marks-box">
                  <div class="comp-marks-head">
                    <span>COMPLETION MARKS</span>
                    <strong>${currentMarkCount} / ${COMPLETION_MARK_DEFS.length}</strong>
                  </div>
                  <div class="comp-marks-row" style="--mark-count:${COMPLETION_MARK_DEFS.length}" aria-label="Beholder Completion Marks">
                    ${completionMarksHtml}
                  </div>
                </div>

                <div class="variant-stats-grid" style="--crest-col:${current.accentColor}">
                  <div class="vstat-card">
                    <span>VITALITY</span>
                    <strong>${vitalityLabel}</strong>
                  </div>
                  <div class="vstat-card">
                    <span>TRAIT</span>
                    <strong style="color:${current.accentColor}">${traitLabel}</strong>
                  </div>
                  <div class="vstat-card">
                    <span>POWER</span>
                    <strong>${Math.round(current.damageMult * 100)}%</strong>
                  </div>
                  <div class="vstat-card">
                    <span>SPEED</span>
                    <strong>${current.speed}</strong>
                  </div>
                  <div class="vstat-card">
                    <span>BLINK RATE</span>
                    <strong>${Math.round(current.fireRateMult * 100)}%</strong>
                  </div>
                  <div class="vstat-card">
                    <span>SUPPLIES</span>
                    <strong>${current.teeth}T &middot; ${current.keys}K &middot; ${current.bombs}B</strong>
                  </div>
                </div>
              </div>

              <div class="title-lineage-col">
                <div class="section-kicker">SELECT BEHOLDER LINEAGE (&larr; / &rarr;)</div>
                <div class="variant-picker" role="group" aria-label="Choose Beholder Variant">
                  ${variantButtons}
                </div>

                <div class="variant-dossier" style="border-left-color:${current.accentColor}">
                  <div class="dossier-top">
                    <strong class="dossier-name" style="color:${current.accentColor}">${currentUnlocked ? `${current.name} &mdash; ${current.title}` : `LOCKED BEHOLDER &mdash; ${current.name}`}</strong>
                    <span class="dossier-vit">${vitalityLabel}</span>
                  </div>
                  <div class="dossier-status-strip ${currentUnlocked ? 'is-unlocked' : 'is-locked'}">
                    <div class="dossier-status-text">
                      ${
                        currentUnlocked
                          ? `<strong>LINEAGE READY:</strong> <span>${currentMarkCount}/${COMPLETION_MARK_DEFS.length} Marks &middot; ${currentHardUnlocked ? 'Hard Mode (NG+) Unlocked' : 'Clear Tier VIII to unlock Hard Mode'}</span>`
                          : `<strong>HOW TO UNLOCK:</strong> <span>${currentUnlockReq ? currentUnlockReq.conditionText : 'Unlock via Grimoire Secrets'}</span>`
                      }
                    </div>
                    ${
                      currentHardUnlocked
                        ? `<button id="btn-watch-ending" type="button" class="dossier-ending-pill" style="border-color:${current.accentColor};color:${current.accentColor}">&#9733; ENDING</button>`
                        : ''
                    }
                  </div>
                  <p class="dossier-desc">${current.summary}</p>
                  <div class="dossier-traits-row">
                    <div class="dossier-passive" style="border-color:${current.accentColor}">
                      <span class="passive-badge" style="color:${current.accentColor}">PASSIVE &middot; ${current.passiveName.toUpperCase()}</span>
                      <span class="passive-text">${current.passiveDesc}</span>
                    </div>
                    <div class="dossier-passive dossier-dash" style="border-color:${current.accentColor}">
                      <span class="passive-badge" style="color:${current.accentColor}">${current.dashStyle === 'blink' ? 'BLINK [SHIFT]' : 'DASH [SHIFT]'} &middot; ${current.dashName.toUpperCase()}</span>
                      <span class="passive-text">${current.dashDesc}</span>
                    </div>
                  </div>
                  <div class="dossier-loadout">
                    <span class="loadout-label">EXCLUSIVE CENTRAL EYE &amp; STARTING ARSENAL (HOVER FOR DETAILS):</span>
                    <div class="loadout-chip-row">
                      ${lensChip}
                      ${startEyeChips}
                      ${startRelicChips}
                    </div>
                  </div>
                </div>

                <div class="title-controls-strip">
                  <span><kbd>WASD</kbd> Float</span>
                  <span><kbd>Mouse / Arrows</kbd> Aim &amp; Fire</span>
                  <span><kbd>Shift</kbd> Dash</span>
                  <span><kbd>Space / RMB</kbd> Central Eye</span>
                  <span><kbd>Q</kbd> Bomb</span>
                  <span><kbd>F</kbd> Scroll</span>
                  <span><kbd>E</kbd> Interact / Portals</span>
                  <span><kbd>Tab</kbd> Wheel</span>
                  <span><kbd>Esc</kbd> Pause</span>
                </div>
              </div>
            </div>
          </div>

          <footer class="cs-footer">
            <div class="seed-field">
              <label for="seed-input">DUNGEON SEED</label>
              <input id="seed-input" type="text" maxlength="12" placeholder="RANDOM" value="${escapeAttr(currentSeed)}" />
            </div>
            <div class="difficulty-toggle-wrap">
              <div class="difficulty-toggle" role="group" aria-label="Run Difficulty">
                <button
                  id="btn-diff-normal"
                  type="button"
                  class="diff-pill ${!this.selectedHardMode ? 'active' : ''}"
                  aria-pressed="${!this.selectedHardMode}"
                >NORMAL</button>
                <button
                  id="btn-diff-hard"
                  type="button"
                  class="diff-pill hard ${this.selectedHardMode ? 'active' : ''} ${currentHardUnlocked ? '' : 'locked'}"
                  aria-pressed="${this.selectedHardMode}"
                  ${currentHardUnlocked ? '' : 'disabled'}
                  title="${escapeAttr(currentHardUnlocked ? 'Hard Mode (NG+): +30% Enemy HP, +35% Boss HP, +32% Threat Budget & Faster Foes' : `Defeat Xanathos as ${current.name} to unlock Hard Mode (NG+)`)}"
                >${currentHardUnlocked ? '&#9819; HARD (NG+)' : '&#128274; HARD (NG+)'}</button>
              </div>
              <span class="diff-hint ${this.selectedHardMode ? 'is-hard' : ''}">
                ${
                  this.selectedHardMode
                    ? 'NG+: Tougher foes, larger packs &amp; deadlier bosses'
                    : currentHardUnlocked
                      ? 'Hard Mode unlocked for this Beholder'
                      : `Clear Tier VIII as ${current.name} to unlock Hard Mode`
                }
              </span>
            </div>
            <div class="btn-row">
              <button
                id="btn-start-run"
                type="button"
                class="rpg-btn ${this.selectedHardMode ? 'danger' : 'primary'} lg"
                ${currentUnlocked ? '' : 'disabled'}
              >
                ${
                  !currentUnlocked
                    ? '&#128274; LOCKED LINEAGE'
                    : this.selectedHardMode
                      ? '&#9819; BEGIN HARD ASCENT &#9656;'
                      : 'BEGIN ASCENT &#9656;'
                }
              </button>
            </div>
          </footer>
        </div>
      `;

      const beholderCanvas = host.querySelector<HTMLCanvasElement>('#title-beholder-canvas');
      if (beholderCanvas) {
        this.titleBeholder = new TitleBeholderStage(beholderCanvas, this.selectedVariant);
      }

      const seedInput = host.querySelector<HTMLInputElement>('#seed-input');
      seedInput?.addEventListener('input', () => {
        currentSeed = seedInput.value.trim();
      });

      const selectVariantById = (nextId: BeholderVariantId, keepCrestFocus = false) => {
        this.selectedVariant = nextId;
        this.callbacks.onPreviewVariant(nextId);
        renderView();
        this.titleBeholder?.setVariant(nextId, true);
        if (keepCrestFocus) {
          const crest = host.querySelector<HTMLButtonElement>(`.variant-crest[data-variant="${nextId}"]`);
          if (crest) {
            crest.focus({ preventScroll: true });
            if (document.body?.dataset.gpNav === 'true') {
              crest.classList.add('gp-focused');
            }
          }
        }
      };

      host.querySelectorAll<HTMLButtonElement>('.variant-crest').forEach((btn) => {
        btn.addEventListener('click', () => {
          const nextId = btn.dataset.variant as BeholderVariantId;
          if (!nextId) return;
          selectVariantById(nextId, true);
        });
      });

      host.querySelector<HTMLButtonElement>('#btn-diff-normal')?.addEventListener('click', () => {
        if (!this.selectedHardMode) return;
        this.callbacks.onUiClick();
        this.selectedHardMode = false;
        renderView();
      });

      host.querySelector<HTMLButtonElement>('#btn-diff-hard')?.addEventListener('click', () => {
        if (!progression.isHardModeUnlocked(this.selectedVariant) || this.selectedHardMode) return;
        this.callbacks.onUiClick();
        this.selectedHardMode = true;
        renderView();
      });

      const startBtn = host.querySelector<HTMLButtonElement>('#btn-start-run');
      if (currentUnlocked) startBtn?.focus();
      startBtn?.addEventListener('click', () => {
        if (!progression.isVariantUnlocked(this.selectedVariant)) return;
        this.callbacks.onStartRun(
          seedInput?.value.trim() || undefined,
          this.selectedVariant,
          true,
          this.selectedHardMode,
        );
      });

      host.querySelector<HTMLButtonElement>('#btn-back-main')?.addEventListener('click', () => {
        this.callbacks.onUiClick();
        activeView = 'main';
        renderView();
      });

      host.querySelector<HTMLButtonElement>('#btn-watch-ending')?.addEventListener('click', () => {
        this.callbacks.onUiClick();
        this.callbacks.onWatchEnding(this.selectedVariant, Boolean(currentMarks.hardVictory));
      });

      host.querySelector<HTMLButtonElement>('#btn-open-options')?.addEventListener('click', () => {
        this.callbacks.onUiClick();
        this.openOptionsMenu(false);
      });

      host.querySelector<HTMLButtonElement>('#btn-open-codex')?.addEventListener('click', () => {
        this.callbacks.onUiClick();
        this.openCodex('eyes', false);
      });

      seedInput?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && progression.isVariantUnlocked(this.selectedVariant)) {
          this.callbacks.onStartRun(
            seedInput.value.trim() || undefined,
            this.selectedVariant,
            true,
            this.selectedHardMode,
          );
        }
      });

      this.titleKeyHandler = (e: KeyboardEvent) => {
        if (this.isAnyModalOpen()) return;
        if (document.activeElement === seedInput) return;
        if (e.code === 'Escape') {
          e.preventDefault();
          this.callbacks.onUiClick();
          activeView = 'main';
          renderView();
        } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          e.preventDefault();
          const idx = BEHOLDER_VARIANTS.findIndex((v) => v.id === this.selectedVariant);
          const next = BEHOLDER_VARIANTS[(idx + 1) % BEHOLDER_VARIANTS.length];
          selectVariantById(next.id);
        } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          e.preventDefault();
          const idx = BEHOLDER_VARIANTS.findIndex((v) => v.id === this.selectedVariant);
          const prev = BEHOLDER_VARIANTS[(idx - 1 + BEHOLDER_VARIANTS.length) % BEHOLDER_VARIANTS.length];
          selectVariantById(prev.id);
        } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
          e.preventDefault();
          const idx = BEHOLDER_VARIANTS.findIndex((v) => v.id === this.selectedVariant);
          const next = BEHOLDER_VARIANTS[(idx + 3) % BEHOLDER_VARIANTS.length];
          selectVariantById(next.id);
        } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
          e.preventDefault();
          const idx = BEHOLDER_VARIANTS.findIndex((v) => v.id === this.selectedVariant);
          const prev = BEHOLDER_VARIANTS[(idx - 3 + BEHOLDER_VARIANTS.length) % BEHOLDER_VARIANTS.length];
          selectVariantById(prev.id);
        }
      };
      window.addEventListener('keydown', this.titleKeyHandler);

      this.wireTooltips(host);
    };

    this.onRefreshTitleView = renderView;
    renderView();
  }

  /**
   * Renders 100% authentic in-game pixel-art Storefront Cover (630x500) or Banner (1200x300)
   * using real in-game sprites, throne scene, eye orbs, boss sprites, and the exact in-game title font!
   */
  showPressAsset(mode: 'cover' | 'banner'): void {
    this.closeAllModals();
    this.destroyTitleBeholder();
    this.destroyTitleScene();
    this.detachTitleKeys();
    this.clearStudioTimer();

    const orbIds: EyeId[] = ['cinder', 'rime', 'tempest', 'void', 'midas', 'prism_lance'];
    const orbsRowHtml = orbIds
      .map(
        (id) =>
          `<img class="pixel-icon-img press-orb" src="${getEyeOrbDataUrl(id)}" alt="" width="28" height="28" />`,
      )
      .join('');

    if (mode === 'cover') {
      const leftOrbs = (['cinder', 'rime', 'tempest', 'midas'] as EyeId[])
        .map((id) => `<img class="pixel-icon-img press-side-orb" src="${getEyeOrbDataUrl(id)}" alt="" width="34" height="34" />`)
        .join('');
      const rightOrbs = (['void', 'prism_lance', 'nova', 'hex'] as EyeId[])
        .map((id) => `<img class="pixel-icon-img press-side-orb" src="${getEyeOrbDataUrl(id)}" alt="" width="34" height="34" />`)
        .join('');

      this.root.innerHTML = `
        <div class="press-capture-root press-cover-mode">
          <canvas id="press-scene-canvas" width="320" height="180" aria-hidden="true"></canvas>
          <div class="press-scrim"></div>
          <div class="press-frame">
            <div class="tome-rivet tl"></div>
            <div class="tome-rivet tr"></div>
            <div class="tome-rivet bl"></div>
            <div class="tome-rivet br"></div>

            <header class="press-cover-head">
              <div class="press-kicker">BLACK LOCH · HANGING SPIRE</div>
              <h1 class="mm-logo press-cover-logo">
                <span class="mm-logo-line">EYE</span>
                <span class="mm-logo-line">DESTROYER</span>
              </h1>
            </header>

            <div class="press-cover-center">
              <div class="press-orb-col">${leftOrbs}</div>
              <div class="press-hero-stage">
                <canvas id="press-beholder-canvas" width="128" height="78" aria-label="Beholder Sovereign"></canvas>
              </div>
              <div class="press-orb-col">${rightOrbs}</div>
            </div>

            <footer class="press-cover-foot">
              <span class="press-pill">8-STALK OCULAR WHEEL</span>
              <span class="press-pill gold">40 EYES · 77 SYNERGIES</span>
              <span class="press-pill">11 BOSSES</span>
            </footer>
          </div>
        </div>
      `;
    } else {
      const xanUrl = getBestiarySpriteDataUrl('boss_xanathos');
      const malUrl = getBestiarySpriteDataUrl('boss_malakor');
      const velUrl = getBestiarySpriteDataUrl('boss_velora');
      const lineageCrestsHtml = BEHOLDER_VARIANTS.slice(1, 4)
        .map(
          (v) =>
            `<img class="pixel-icon-img press-mini-crest" src="${getVariantPortraitDataUrl(v.id, v.startingLens)}" alt="${escapeAttr(v.name)}" width="40" height="40" />`,
        )
        .join('');

      this.root.innerHTML = `
        <div class="press-capture-root press-banner-mode">
          <canvas id="press-scene-canvas" width="320" height="180" aria-hidden="true"></canvas>
          <div class="press-scrim banner"></div>
          <div class="press-frame banner">
            <div class="tome-rivet tl"></div>
            <div class="tome-rivet tr"></div>
            <div class="tome-rivet bl"></div>
            <div class="tome-rivet br"></div>

            <div class="press-banner-left">
              <div class="press-banner-beholder">
                <canvas id="press-beholder-canvas" width="128" height="78" aria-label="Beholder Sovereign"></canvas>
              </div>
              <div class="press-lineage-row">
                ${lineageCrestsHtml}
              </div>
            </div>

            <div class="press-banner-center">
              <h1 class="mm-logo press-banner-logo">EYE DESTROYER</h1>
              <p class="press-banner-sub">16-BIT BEHOLDER TWIN-STICK ROGUELIKE &middot; A GAME BY <strong>BEHOLDR</strong></p>
              <div class="press-orb-strip">${orbsRowHtml}</div>
            </div>

            <div class="press-banner-right">
              <div class="press-boss-cluster">
                ${malUrl ? `<img class="pixel-icon-img press-boss-side" src="${malUrl}" alt="" />` : ''}
                ${xanUrl ? `<img class="pixel-icon-img press-boss-main" src="${xanUrl}" alt="" />` : ''}
                ${velUrl ? `<img class="pixel-icon-img press-boss-side" src="${velUrl}" alt="" />` : ''}
              </div>
              <span class="press-pill gold">8 TIERS &middot; 3 SECRET FLOORS</span>
            </div>
          </div>
        </div>
      `;
    }

    const sceneCanvas = this.root.querySelector<HTMLCanvasElement>('#press-scene-canvas');
    if (sceneCanvas) {
      this.titleScene = new FullscreenTitleScene(sceneCanvas, 'oculus', false);
    }
    const beholderCanvas = this.root.querySelector<HTMLCanvasElement>('#press-beholder-canvas');
    if (beholderCanvas) {
      this.titleBeholder = new TitleBeholderStage(beholderCanvas, 'oculus');
    }
  }

  // =========================================================================
  // 2. OPTIONS MENU DIALOG (4 Tabs: Audio & Video | Keyboard | Gamepad | Save)
  // =========================================================================
  isRebinding(): boolean {
    return this.listeningKeyBind !== null || this.listeningGpBind !== null;
  }

  private cancelRebindListening(): void {
    const wasListening = this.isRebinding();
    this.listeningKeyBind = null;
    this.listeningGpBind = null;
    if (this.rebindKeyHandler) {
      window.removeEventListener('keydown', this.rebindKeyHandler, true);
      this.rebindKeyHandler = null;
    }
    if (this.rebindGpRafId) {
      cancelAnimationFrame(this.rebindGpRafId);
      this.rebindGpRafId = 0;
    }
    if (wasListening) {
      this.callbacks.onRebindStateChanged?.(false);
    }
  }

  closeTopModalForGamepad(): boolean {
    if (this.isRebinding()) {
      this.cancelRebindListening();
      this.renderOptionsContents();
      return true;
    }
    const order = [
      this.specialDialog,
      this.npcDialog,
      this.eyeSwapDialog,
      this.optionsDialog,
      this.codexDialog,
      this.wheelDialog,
      this.pauseDialog,
    ];
    for (const dlg of order) {
      if (dlg.open) {
        this.callbacks.onUiClick();
        void this.closeTopLayer(dlg);
        return true;
      }
    }
    return false;
  }

  openOptionsMenu(fromPause = false, initialTab?: OptionsTab): void {
    this.returnToPauseAfterSubdialog = fromPause;
    if (initialTab) this.optionsTab = initialTab;
    this.cancelRebindListening();
    if (this.pauseDialog.open) this.pauseDialog.close();
    this.renderOptionsContents();
    if (!this.optionsDialog.open) {
      this.optionsDialog.addEventListener('close', () => this.cancelRebindListening(), { once: true });
      this.optionsDialog.showModal();
    }
  }

  private startKeyRebind(action: BindableAction, slot: 0 | 1): void {
    this.cancelRebindListening();
    this.listeningKeyBind = { action, slot };
    this.callbacks.onRebindStateChanged?.(true);
    this.renderOptionsContents();

    this.rebindKeyHandler = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.code === 'Escape') {
        this.cancelRebindListening();
        this.renderOptionsContents();
        return;
      }
      const nextCode = e.code === 'Backspace' && slot === 1 ? null : e.code;
      this.settings = {
        ...this.settings,
        keybinds: rebindKeyAction(this.settings.keybinds, action, slot, nextCode),
      };
      this.callbacks.onSettingsChanged(cloneSettings(this.settings));
      this.callbacks.onUiClick();
      this.cancelRebindListening();
      this.renderOptionsContents();
    };
    window.addEventListener('keydown', this.rebindKeyHandler, true);
  }

  private startGamepadRebind(action: GamepadAction): void {
    this.cancelRebindListening();
    this.listeningGpBind = action;
    this.callbacks.onRebindStateChanged?.(true);
    this.renderOptionsContents();

    // Allow Escape on keyboard to cancel controller capture cleanly
    this.rebindKeyHandler = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        this.cancelRebindListening();
        this.renderOptionsContents();
      }
    };
    window.addEventListener('keydown', this.rebindKeyHandler, true);

    const startPad = getActiveStandardGamepad();
    const initialPressed = new Set<number>();
    if (startPad) {
      startPad.buttons.forEach((b, idx) => {
        if (b && (b.pressed || b.value > 0.45)) initialPressed.add(idx);
      });
    }

    const poll = () => {
      if (this.listeningGpBind !== action || !this.optionsDialog.open) return;
      const pad = getActiveStandardGamepad();
      if (pad) {
        for (let i = 0; i < Math.min(16, pad.buttons.length); i++) {
          const b = pad.buttons[i];
          const down = Boolean(b && (b.pressed || b.value > 0.45));
          if (!down) {
            initialPressed.delete(i);
          } else if (!initialPressed.has(i)) {
            this.settings = {
              ...this.settings,
              gamepad: {
                ...this.settings.gamepad,
                bindings: rebindGamepadAction(this.settings.gamepad.bindings, action, i),
              },
            };
            this.callbacks.onSettingsChanged(cloneSettings(this.settings));
            this.callbacks.onUiClick();
            this.cancelRebindListening();
            this.renderOptionsContents();
            return;
          }
        }
      }
      this.rebindGpRafId = requestAnimationFrame(poll);
    };
    this.rebindGpRafId = requestAnimationFrame(poll);
  }

  private renderOptionsContents(): void {
    floatingTooltip.hide();
    const s = this.settings;
    const audio = this.callbacks.getAudioStatus();
    const gpInfo = this.callbacks.getGamepadInfo?.() ?? { connected: false, name: null, family: 'xbox' as GamepadGlyphFamily };
    const effectiveFamily = resolveGlyphFamily(s.gamepad.glyphStyle, gpInfo.family);

    const optToggle = (id: string, checked: boolean, title: string, help: string, accent = '#ffe066') => `
      <label
        class="rpg-check-row compact"
        data-ftip-title="${escapeAttr(title)}"
        data-ftip-body="${escapeAttr(help)}"
        data-ftip-accent="${accent}"
      >
        <input id="${id}" type="checkbox" ${checked ? 'checked' : ''} />
        <strong>${title}</strong>
        <span
          class="opt-help-badge"
          role="button"
          tabindex="-1"
          data-ftip-title="${escapeAttr(title)}"
          data-ftip-body="${escapeAttr(help)}"
          data-ftip-accent="${accent}"
          data-ftip-touch-inspect="true"
          aria-label="${escapeAttr(`Info: ${title}`)}"
        >?</span>
      </label>`;

    const tabsHtml = `
      <nav class="options-tabs-bar" role="tablist" aria-label="Options Categories">
        <button type="button" role="tab" aria-selected="${this.optionsTab === 'audio_video'}" class="options-tab-btn ${this.optionsTab === 'audio_video' ? 'active' : ''}" data-opt-tab="audio_video">AUDIO &amp; VIDEO</button>
        <button type="button" role="tab" aria-selected="${this.optionsTab === 'keyboard'}" class="options-tab-btn ${this.optionsTab === 'keyboard' ? 'active' : ''}" data-opt-tab="keyboard">KEYBOARD</button>
        <button type="button" role="tab" aria-selected="${this.optionsTab === 'gamepad'}" class="options-tab-btn ${this.optionsTab === 'gamepad' ? 'active' : ''}" data-opt-tab="gamepad">GAMEPAD &amp; TOUCH ${gpInfo.connected ? '●' : ''}</button>
        <button type="button" role="tab" aria-selected="${this.optionsTab === 'save'}" class="options-tab-btn ${this.optionsTab === 'save' ? 'active' : ''}" data-opt-tab="save">SAVE &amp; SANDBOX</button>
      </nav>
    `;

    let tabBodyHtml = '';
    if (this.optionsTab === 'audio_video') {
      tabBodyHtml = `
        <div class="options-grid">
          <section class="options-panel">
            <h2>AUDIO &amp; DUNGEON-SYNTH</h2>
            <div class="now-playing-strip">
              <span class="np-note">&#9834;</span>
              <span>NOW PLAYING: <strong>${audio.trackTitle}</strong></span>
              <button id="opt-toggle-bgm" type="button" class="rpg-btn tiny">${audio.musicEnabled ? 'BGM: ON' : 'BGM: OFF'}</button>
            </div>

            <div class="slider-row">
              <div class="slider-meta">
                <label for="opt-master-vol">MASTER VOLUME</label>
                <output id="opt-master-out">${s.masterVolume}%</output>
              </div>
              <input id="opt-master-vol" type="range" min="0" max="100" step="1" value="${s.masterVolume}" />
            </div>

            <div class="slider-row">
              <div class="slider-meta">
                <label for="opt-music-vol">DUNGEON-SYNTH MUSIC</label>
                <output id="opt-music-out">${s.musicVolume}%</output>
              </div>
              <input id="opt-music-vol" type="range" min="0" max="100" step="1" value="${s.musicVolume}" />
            </div>

            <div class="slider-row">
              <div class="slider-meta">
                <label for="opt-sfx-vol">COMBAT &amp; UI SFX</label>
                <output id="opt-sfx-out">${s.sfxVolume}%</output>
              </div>
              <input id="opt-sfx-vol" type="range" min="0" max="100" step="1" value="${s.sfxVolume}" />
            </div>

            <div class="gp-option-block">
              <div class="opt-title-with-help">
                <span class="gp-option-title">AUDIO ENGINE QUALITY (${resolveAudioQuality(s.audioQuality).toUpperCase()})</span>
                <span
                  class="opt-help-badge"
                  data-ftip-title="Audio Engine Quality"
                  data-ftip-body="AUTO chooses High on desktops and Balanced on phones or <=4-core laptops. Balanced & Low-Power replace heavy FFT hall reverb with a featherweight Stone Chamber delay bus and voice pooling so dungeon-synth never cuts or skips."
                  data-ftip-accent="#7ce8ff"
                  data-ftip-touch-inspect="true"
                >?</span>
              </div>
              <div class="gp-mode-group four-inline">
                ${(
                  [
                    ['auto', 'AUTO'],
                    ['high', 'HIGH'],
                    ['balanced', 'BALANCED'],
                    ['low', 'LOW-POWER'],
                  ] as [AudioQualityPreference, string][]
                )
                  .map(
                    ([id, lbl]) =>
                      `<button type="button" class="gp-mode-btn ${s.audioQuality === id ? 'active' : ''}" data-audio-quality="${id}">${lbl}</button>`,
                  )
                  .join('')}
              </div>
            </div>

            <div class="audio-quick-btns">
              <button id="opt-test-sfx" type="button" class="rpg-btn tiny">TEST SFX CHIME</button>
              <button id="opt-toggle-mute" type="button" class="rpg-btn tiny">${audio.muted ? 'UNMUTE ALL' : 'MUTE ALL'}</button>
            </div>
          </section>

          <section class="options-panel">
            <h2>DISPLAY &amp; TOOLTIPS</h2>
            <div class="opt-toggle-list">
              ${optToggle('opt-tooltips', s.showItemTooltips, 'In-Dungeon Item Tooltips', 'Show D&D stat cards when floating near Eyes, Relics, Scrolls, Machines & Altars.', '#ffe066')}
              ${optToggle('opt-shake', s.screenShake, 'Camera Impact Shake', 'Visceral screen shake on explosions, boss slams, phase shifts & crits.', '#ff9c6e')}
              ${optToggle('opt-dmg-nums', s.showDamageNumbers, 'Floating Combat Numbers', 'Display hit damage, critical strikes & status popups during battle.', '#8cff9e')}
              ${optToggle('opt-hostile-outlines', s.hostileOutlines, 'Hostile Danger Outlines', 'Highlight lethal enemy shots, beams, acid pools & bomb blast zones in crimson.', '#ff6b78')}
              ${optToggle('opt-crt', s.crtScanlines, 'Retro CRT Scanline Overlay', 'Subtle nostalgic dungeon-monitor scanline & vignette texture.', '#c792ff')}
            </div>

            <div class="slider-row">
              <div class="slider-meta">
                <label for="opt-player-opacity">PLAYER ATTACK OPACITY</label>
                <output id="opt-player-opacity-out">${s.playerShotOpacity}%</output>
              </div>
              <input id="opt-player-opacity" type="range" min="45" max="100" step="1" value="${s.playerShotOpacity}" />
            </div>

            <div class="gp-option-block">
              <div class="opt-title-with-help">
                <span class="gp-option-title">GRAPHICS &amp; PARTICLES (${resolveGraphicsQuality(s.graphicsQuality).toUpperCase()})</span>
                <span
                  class="opt-help-badge"
                  data-ftip-title="Graphics & Particle Budget"
                  data-ftip-body="PERFORMANCE halves particle/shockwave caps and disables extra ambient dust & shadow passes for rock-solid 60 FPS on phones, tablets, Chromebooks, and older laptops."
                  data-ftip-accent="#8cff9e"
                  data-ftip-touch-inspect="true"
                >?</span>
              </div>
              <div class="gp-mode-group three">
                ${(
                  [
                    ['auto', 'AUTO'],
                    ['high', 'HIGH'],
                    ['performance', 'PERFORMANCE'],
                  ] as [GraphicsQualityPreference, string][]
                )
                  .map(
                    ([id, lbl]) =>
                      `<button type="button" class="gp-mode-btn ${s.graphicsQuality === id ? 'active' : ''}" data-gfx-quality="${id}">${lbl}</button>`,
                  )
                  .join('')}
              </div>
            </div>
          </section>
        </div>
      `;
    } else if (this.optionsTab === 'keyboard') {
      const renderGroup = (group: 'movement' | 'combat' | 'menus', heading: string) => {
        const rows = BINDABLE_ACTION_META.filter((m) => m.group === group)
          .map((m) => {
            const [prim, sec] = s.keybinds[m.id];
            const listenP = this.listeningKeyBind?.action === m.id && this.listeningKeyBind.slot === 0;
            const listenS = this.listeningKeyBind?.action === m.id && this.listeningKeyBind.slot === 1;
            return `
              <div class="keybind-row">
                <span class="keybind-label">${m.label}</span>
                <div class="keybind-slots">
                  <button type="button" class="keybind-btn ${listenP ? 'listening' : ''}" data-rebind-action="${m.id}" data-rebind-slot="0">
                    ${listenP ? 'PRESS KEY...' : formatKeyCode(prim)}
                  </button>
                  <button type="button" class="keybind-btn secondary ${listenS ? 'listening' : ''}" data-rebind-action="${m.id}" data-rebind-slot="1">
                    ${listenS ? 'PRESS KEY...' : formatKeyCode(sec)}
                  </button>
                </div>
              </div>`;
          })
          .join('');
        return `<section class="options-panel"><h2>${heading}</h2><div class="keybind-list">${rows}</div></section>`;
      };

      tabBodyHtml = `
        <div class="rebind-hint-bar">
          <span>Click any key slot to rebind (conflicts swap). <kbd>ESC</kbd> cancels · <kbd>BACKSPACE</kbd> clears secondary.</span>
          <button id="opt-reset-keys" type="button" class="rpg-btn tiny">RESET KEYBINDS</button>
        </div>
        <div class="options-grid three-col">
          ${renderGroup('movement', 'MOVEMENT & 8-WAY AIM')}
          ${renderGroup('combat', 'COMBAT & ACTIONS')}
          ${renderGroup('menus', 'MENUS & SHORTCUTS')}
        </div>
      `;
    } else if (this.optionsTab === 'gamepad') {
      const gp = s.gamepad;
      const gpRows = GAMEPAD_ACTION_META.map((m) => {
        const listening = this.listeningGpBind === m.id;
        return `
          <div
            class="keybind-row"
            data-ftip-title="${escapeAttr(m.label)}"
            data-ftip-body="${escapeAttr(m.hint)}"
            data-ftip-accent="#7ce8ff"
          >
            <span class="keybind-label">${m.label}</span>
            <button type="button" class="keybind-btn gp-btn ${listening ? 'listening' : ''}" data-rebind-gp="${m.id}">
              ${listening ? 'PRESS BTN...' : formatGamepadButton(gp.bindings[m.id], effectiveFamily)}
            </button>
          </div>`;
      }).join('');

      tabBodyHtml = `
        <div class="gp-status-banner ${gpInfo.connected ? 'connected' : ''}">
          <span class="gp-dot"></span>
          <div>
            <strong>${gpInfo.connected ? `CONTROLLER CONNECTED (${gpInfo.family.toUpperCase()})` : 'NO CONTROLLER DETECTED'}</strong>
            <span>${gpInfo.connected ? (gpInfo.name ?? 'Standard Gamepad') : 'Plug in any Xbox, PlayStation, Switch Pro, or handheld controller and press a button.'}</span>
          </div>
          <button id="opt-reset-gp" type="button" class="rpg-btn tiny">RESET GAMEPAD</button>
        </div>

        <div class="options-grid">
          <section class="options-panel">
            <h2>CONTROLLER FEEL &amp; GLYPHS</h2>
            <div class="opt-toggle-list">
              ${optToggle('opt-gp-enabled', gp.enabled, 'Enable Gamepad Support', 'Twin-stick combat, spatial menu navigation, Casino & all 6 Sunken Arcade cabinets.', '#8cff9e')}
              ${optToggle('opt-gp-vibration', gp.vibration, 'Dual-Rumble Haptic Feedback', 'Tactile vibration on Dash, Central Eye release, explosions & incoming damage.', '#ff9c6e')}
            </div>

            <div class="gp-option-block">
              <div class="opt-title-with-help">
                <span class="gp-option-title">RIGHT-STICK AIM &amp; FIRE MODE</span>
                <span
                  class="opt-help-badge"
                  data-ftip-title="Right-Stick Firing Mode"
                  data-ftip-body="AUTO-FIRE fires automatically whenever you tilt the Right Stick (twin-stick default). MANUAL TRIGGER lets you aim freely with the Right Stick and fire only while holding the Fire trigger."
                  data-ftip-accent="#ffe066"
                  data-ftip-touch-inspect="true"
                >?</span>
              </div>
              <div class="gp-mode-group">
                <button type="button" class="gp-mode-btn ${gp.aimMode === 'auto_fire' ? 'active' : ''}" data-gp-aim="auto_fire">
                  AUTO-FIRE (DEFAULT)
                </button>
                <button type="button" class="gp-mode-btn ${gp.aimMode === 'trigger_fire' ? 'active' : ''}" data-gp-aim="trigger_fire">
                  TRIGGER (${formatGamepadButton(gp.bindings.fire, effectiveFamily)})
                </button>
              </div>
            </div>

            <div class="slider-row">
              <div class="slider-meta">
                <label for="opt-gp-deadzone">ANALOG STICK DEADZONE</label>
                <output id="opt-gp-deadzone-out">${gp.deadzone}%</output>
              </div>
              <input id="opt-gp-deadzone" type="range" min="10" max="35" step="1" value="${gp.deadzone}" />
            </div>

            <div class="gp-option-block">
              <span class="gp-option-title">HUD BUTTON GLYPH STYLE</span>
              <div class="gp-mode-group four-inline">
                ${(['auto', 'xbox', 'playstation', 'nintendo'] as GamepadGlyphPreference[])
                  .map(
                    (g) => `<button type="button" class="gp-mode-btn ${gp.glyphStyle === g ? 'active' : ''}" data-gp-glyph="${g}">${g === 'playstation' ? 'PS' : g.toUpperCase()}</button>`,
                  )
                  .join('')}
              </div>
            </div>

            <div class="audio-quick-btns">
              <button id="opt-test-rumble" type="button" class="rpg-btn tiny">TEST RUMBLE</button>
            </div>
          </section>

          <section class="options-panel">
            <h2>GAMEPAD BUTTON MAPPING</h2>
            <div class="keybind-list two-col-compact">${gpRows}</div>

            <div class="gp-option-block" style="margin-top:10px;border-top:1px dashed #3a3052;padding-top:8px;">
              <div class="opt-title-with-help">
                <span class="gp-option-title">MOBILE VIRTUAL TOUCH CONTROLS (${s.touch.mode.toUpperCase()})</span>
                <span
                  class="opt-help-badge"
                  data-ftip-title="Virtual Twin-Stick Touch Controls"
                  data-ftip-body="AUTO shows floating Left/Right sticks & thumb-arc action buttons on phones/tablets and hides them immediately whenever a physical Gamepad or Keyboard is used (ideal for Android handhelds)."
                  data-ftip-accent="#8cff9e"
                  data-ftip-touch-inspect="true"
                >?</span>
              </div>
              <div class="gp-mode-group three">
                ${(
                  [
                    ['auto', 'AUTO'],
                    ['on', 'ALWAYS ON'],
                    ['off', 'OFF'],
                  ] as [TouchControlsMode, string][]
                )
                  .map(
                    ([modeId, lbl]) =>
                      `<button type="button" class="gp-mode-btn ${s.touch.mode === modeId ? 'active' : ''}" data-touch-mode="${modeId}">${lbl}</button>`,
                  )
                  .join('')}
              </div>
              <div class="options-grid" style="margin-top:6px;margin-bottom:0;gap:10px;">
                <div class="slider-row" style="margin-bottom:0;">
                  <div class="slider-meta">
                    <label for="opt-touch-opacity">TOUCH OPACITY</label>
                    <output id="opt-touch-opacity-out">${s.touch.opacity}%</output>
                  </div>
                  <input id="opt-touch-opacity" type="range" min="35" max="100" step="1" value="${s.touch.opacity}" />
                </div>
                <div class="slider-row" style="margin-bottom:0;">
                  <div class="slider-meta">
                    <label for="opt-touch-scale">TOUCH SCALE</label>
                    <output id="opt-touch-scale-out">${s.touch.scale}%</output>
                  </div>
                  <input id="opt-touch-scale" type="range" min="80" max="130" step="5" value="${s.touch.scale}" />
                </div>
              </div>
            </div>
          </section>
        </div>
      `;
    } else {
      tabBodyHtml = `
        <section class="options-panel progression-panel">
          <div class="progression-panel-head">
            <h2>PROGRESSION &amp; SAVE PROFILE</h2>
            <span class="prog-summary-pill">
              ${progression.getUnlockedCount()} / ${progression.getTotalUnlockCount()} SECRETS &middot; ${progression.getTotalCompletionMarksCount()} MARKS
            </span>
          </div>
          ${optToggle('opt-sandbox-unlock', progression.isSandboxUnlockAll(), 'Sandbox Mode: Unlock All Content', 'Temporarily unlocks all 9 Beholders, 30 Eyes, 9 Lenses, 12 Scrolls, all Relics & Hard Mode for runs without erasing or modifying your earned Secrets.', '#c792ff')}
          <div class="progression-actions-row">
            <button id="opt-open-secrets" type="button" class="rpg-btn tiny">VIEW SECRETS (${progression.getUnlockedCount()}/${progression.getTotalUnlockCount()})</button>
            <button id="opt-reset-progress" type="button" class="rpg-btn tiny ${this.resetConfirmArmed ? 'danger' : ''}">
              ${this.resetConfirmArmed ? 'CONFIRM WIPE SAVE? (CLICK AGAIN)' : 'RESET SAVE DATA'}
            </button>
          </div>
        </section>
      `;
    }

    this.optionsDialog.innerHTML = `
      <div class="dialog-shell rpg-scroll">
        <header class="dialog-header">
          <div>
            <h1 id="options-dialog-title">GRIMOIRE OF OPTIONS</h1>
            <p class="dialog-sub">Tune Acoustics, Visuals, Keyboard Remaps &amp; Twin-Stick Controller</p>
          </div>
          <form method="dialog">
            <button type="submit" class="rpg-btn" autofocus>CLOSE [ESC]</button>
          </form>
        </header>

        ${tabsHtml}
        <div class="options-tab-panel rpg-scroll">${tabBodyHtml}</div>

        <footer class="dialog-footer">
          <button id="opt-reset-defaults" type="button" class="rpg-btn">RESET ALL DEFAULTS</button>
          <form method="dialog">
            <button type="submit" class="rpg-btn primary">SAVE &amp; CLOSE</button>
          </form>
        </footer>
        <div class="modal-control-legend">
          <span><strong>D-PAD / ARROWS</strong> NAVIGATE</span>
          <span><strong>LB / RB</strong> SWITCH TAB</span>
          <span><strong>LEFT / RIGHT</strong> ADJUST SLIDERS</span>
          <span><strong>ENTER / A</strong> SELECT</span>
          <span><strong>ESC / B</strong> CLOSE</span>
        </div>
      </div>
    `;

    this.optionsDialog.querySelectorAll<HTMLButtonElement>('[data-opt-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.callbacks.onUiClick();
        this.cancelRebindListening();
        this.optionsTab = (btn.dataset.optTab as OptionsTab) ?? 'audio_video';
        this.renderOptionsContents();
      });
    });

    const bindSlider = (
      id: string,
      outId: string,
      key: 'masterVolume' | 'musicVolume' | 'sfxVolume' | 'playerShotOpacity',
      testOnChange = false,
    ) => {
      const input = this.optionsDialog.querySelector<HTMLInputElement>(`#${id}`);
      const out = this.optionsDialog.querySelector<HTMLElement>(`#${outId}`);
      if (!input) return;
      this.syncRangeSlider(input, out);
      input.addEventListener('input', () => {
        this.syncRangeSlider(input, out);
        this.settings = { ...this.settings, [key]: Number(input.value) };
        this.callbacks.onSettingsChanged(cloneSettings(this.settings));
      });
      if (testOnChange) {
        input.addEventListener('change', () => this.callbacks.onTestSfx());
      }
    };

    bindSlider('opt-master-vol', 'opt-master-out', 'masterVolume');
    bindSlider('opt-music-vol', 'opt-music-out', 'musicVolume');
    bindSlider('opt-sfx-vol', 'opt-sfx-out', 'sfxVolume', true);
    bindSlider('opt-player-opacity', 'opt-player-opacity-out', 'playerShotOpacity');

    const bindCheck = (
      id: string,
      key: 'showItemTooltips' | 'screenShake' | 'showDamageNumbers' | 'crtScanlines' | 'hostileOutlines',
    ) => {
      const box = this.optionsDialog.querySelector<HTMLInputElement>(`#${id}`);
      box?.addEventListener('change', () => {
        this.callbacks.onUiClick();
        this.settings = { ...this.settings, [key]: box.checked };
        this.callbacks.onSettingsChanged(cloneSettings(this.settings));
      });
    };

    bindCheck('opt-tooltips', 'showItemTooltips');
    bindCheck('opt-shake', 'screenShake');
    bindCheck('opt-dmg-nums', 'showDamageNumbers');
    bindCheck('opt-hostile-outlines', 'hostileOutlines');
    bindCheck('opt-crt', 'crtScanlines');

    this.optionsDialog.querySelector<HTMLButtonElement>('#opt-test-sfx')?.addEventListener('click', () => {
      this.callbacks.onTestSfx();
    });
    this.optionsDialog.querySelector<HTMLButtonElement>('#opt-toggle-bgm')?.addEventListener('click', () => {
      this.callbacks.onToggleMusic();
      this.renderOptionsContents();
    });
    this.optionsDialog.querySelector<HTMLButtonElement>('#opt-toggle-mute')?.addEventListener('click', () => {
      this.callbacks.onToggleMute();
      this.renderOptionsContents();
    });

    this.optionsDialog.querySelectorAll<HTMLButtonElement>('[data-audio-quality]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextQ = btn.dataset.audioQuality as AudioQualityPreference;
        if (!nextQ) return;
        this.callbacks.onUiClick();
        this.settings = { ...this.settings, audioQuality: nextQ };
        this.callbacks.onSettingsChanged(cloneSettings(this.settings));
        this.renderOptionsContents();
      });
    });

    this.optionsDialog.querySelectorAll<HTMLButtonElement>('[data-gfx-quality]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextG = btn.dataset.gfxQuality as GraphicsQualityPreference;
        if (!nextG) return;
        this.callbacks.onUiClick();
        this.settings = { ...this.settings, graphicsQuality: nextG };
        this.callbacks.onSettingsChanged(cloneSettings(this.settings));
        this.renderOptionsContents();
      });
    });

    // Keyboard Remapper bindings
    this.optionsDialog.querySelectorAll<HTMLButtonElement>('[data-rebind-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const action = btn.dataset.rebindAction as BindableAction;
        const slot = (Number(btn.dataset.rebindSlot) === 1 ? 1 : 0) as 0 | 1;
        this.callbacks.onUiClick();
        this.startKeyRebind(action, slot);
      });
    });
    this.optionsDialog.querySelector<HTMLButtonElement>('#opt-reset-keys')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.cancelRebindListening();
      this.settings = { ...this.settings, keybinds: cloneKeybinds(DEFAULT_KEYBINDS) };
      this.callbacks.onSettingsChanged(cloneSettings(this.settings));
      this.renderOptionsContents();
    });

    // Gamepad tab bindings
    const gpEnabledBox = this.optionsDialog.querySelector<HTMLInputElement>('#opt-gp-enabled');
    gpEnabledBox?.addEventListener('change', () => {
      this.callbacks.onUiClick();
      this.settings = { ...this.settings, gamepad: { ...this.settings.gamepad, enabled: gpEnabledBox.checked } };
      this.callbacks.onSettingsChanged(cloneSettings(this.settings));
    });
    const gpVibBox = this.optionsDialog.querySelector<HTMLInputElement>('#opt-gp-vibration');
    gpVibBox?.addEventListener('change', () => {
      this.callbacks.onUiClick();
      this.settings = { ...this.settings, gamepad: { ...this.settings.gamepad, vibration: gpVibBox.checked } };
      this.callbacks.onSettingsChanged(cloneSettings(this.settings));
    });
    const dzInput = this.optionsDialog.querySelector<HTMLInputElement>('#opt-gp-deadzone');
    const dzOut = this.optionsDialog.querySelector<HTMLElement>('#opt-gp-deadzone-out');
    if (dzInput) {
      this.syncRangeSlider(dzInput, dzOut);
      dzInput.addEventListener('input', () => {
        this.syncRangeSlider(dzInput, dzOut);
        this.settings = { ...this.settings, gamepad: { ...this.settings.gamepad, deadzone: Number(dzInput.value) } };
        this.callbacks.onSettingsChanged(cloneSettings(this.settings));
      });
    }
    this.optionsDialog.querySelectorAll<HTMLButtonElement>('[data-gp-aim]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.callbacks.onUiClick();
        const aimMode = (btn.dataset.gpAim as GamepadAimMode) ?? 'auto_fire';
        this.settings = { ...this.settings, gamepad: { ...this.settings.gamepad, aimMode } };
        this.callbacks.onSettingsChanged(cloneSettings(this.settings));
        this.renderOptionsContents();
      });
    });
    this.optionsDialog.querySelectorAll<HTMLButtonElement>('[data-gp-glyph]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.callbacks.onUiClick();
        const glyphStyle = (btn.dataset.gpGlyph as GamepadGlyphPreference) ?? 'auto';
        this.settings = { ...this.settings, gamepad: { ...this.settings.gamepad, glyphStyle } };
        this.callbacks.onSettingsChanged(cloneSettings(this.settings));
        this.renderOptionsContents();
      });
    });
    this.optionsDialog.querySelector<HTMLButtonElement>('#opt-test-rumble')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.callbacks.onTestRumble?.();
    });
    this.optionsDialog.querySelectorAll<HTMLButtonElement>('[data-rebind-gp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.dataset.rebindGp as GamepadAction;
        this.callbacks.onUiClick();
        this.startGamepadRebind(act);
      });
    });
    this.optionsDialog.querySelector<HTMLButtonElement>('#opt-reset-gp')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.cancelRebindListening();
      this.settings = { ...this.settings, gamepad: cloneGamepadSettings(DEFAULT_GAMEPAD_SETTINGS) };
      this.callbacks.onSettingsChanged(cloneSettings(this.settings));
      this.renderOptionsContents();
    });

    // Touch controls settings bindings
    this.optionsDialog.querySelectorAll<HTMLButtonElement>('[data-touch-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = (btn.dataset.touchMode as TouchControlsMode) ?? 'auto';
        this.callbacks.onUiClick();
        this.settings = { ...this.settings, touch: { ...this.settings.touch, mode } };
        this.callbacks.onSettingsChanged(cloneSettings(this.settings));
        this.renderOptionsContents();
      });
    });
    const tOpInput = this.optionsDialog.querySelector<HTMLInputElement>('#opt-touch-opacity');
    const tOpOut = this.optionsDialog.querySelector<HTMLElement>('#opt-touch-opacity-out');
    if (tOpInput) {
      this.syncRangeSlider(tOpInput, tOpOut);
      tOpInput.addEventListener('input', () => {
        this.syncRangeSlider(tOpInput, tOpOut);
        this.settings = { ...this.settings, touch: { ...this.settings.touch, opacity: Number(tOpInput.value) } };
        this.callbacks.onSettingsChanged(cloneSettings(this.settings));
      });
    }
    const tScInput = this.optionsDialog.querySelector<HTMLInputElement>('#opt-touch-scale');
    const tScOut = this.optionsDialog.querySelector<HTMLElement>('#opt-touch-scale-out');
    if (tScInput) {
      this.syncRangeSlider(tScInput, tScOut);
      tScInput.addEventListener('input', () => {
        this.syncRangeSlider(tScInput, tScOut);
        this.settings = { ...this.settings, touch: { ...this.settings.touch, scale: Number(tScInput.value) } };
        this.callbacks.onSettingsChanged(cloneSettings(this.settings));
      });
    }

    this.optionsDialog.querySelector<HTMLButtonElement>('#opt-reset-defaults')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.cancelRebindListening();
      this.settings = cloneSettings(DEFAULT_SETTINGS);
      this.callbacks.onSettingsChanged(cloneSettings(this.settings));
      this.renderOptionsContents();
    });

    const sandboxBox = this.optionsDialog.querySelector<HTMLInputElement>('#opt-sandbox-unlock');
    sandboxBox?.addEventListener('change', () => {
      this.callbacks.onUiClick();
      progression.setSandboxUnlockAll(sandboxBox.checked);
      this.renderOptionsContents();
      this.onRefreshTitleView?.();
    });

    this.optionsDialog.querySelector<HTMLButtonElement>('#opt-open-secrets')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      const fromPause = this.returnToPauseAfterSubdialog;
      this.returnToPauseAfterSubdialog = false;
      this.optionsDialog.close();
      this.openCodex('secrets', fromPause);
    });

    this.optionsDialog.querySelector<HTMLButtonElement>('#opt-reset-progress')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      if (!this.resetConfirmArmed) {
        this.resetConfirmArmed = true;
        this.renderOptionsContents();
        return;
      }
      progression.resetAll();
      this.resetConfirmArmed = false;
      this.renderOptionsContents();
      this.onRefreshTitleView?.();
    });
  }

  // =========================================================================
  // 3. FULL-SCREEN IN-GAME PAUSE MENU DIALOG (Esc / P)
  // =========================================================================
  openPauseMenu(player: PlayerState, floor: FloorData, kills: number, seedCode: string): void {
    this.activePlayer = player;
    this.activeFloor = floor;
    this.activeKills = kills;
    this.activeSeed = seedCode;

    this.renderPauseContents();

    if (!this.pauseDialog.open) {
      this.pauseDialog.showModal();
    }
  }

  private renderPauseContents(focusSelector?: string): void {
    const player = this.activePlayer;
    const floor = this.activeFloor;
    if (!player || !floor) return;

    const kills = this.activeKills;
    const seedCode = this.activeSeed;
    const variant = VARIANT_BY_ID[player.variantId];
    const audio = this.callbacks.getAudioStatus();
    const lens = CENTRAL_LENSES[player.centralLens];
    const curseInfo = floor.curse !== 'none' ? CURSE_LABELS[floor.curse] : null;
    const eyeCount = player.slots.filter(Boolean).length;

    const dmgPct = Math.round(getEffectiveDamageMult(player) * 100);
    const ratePct = Math.round(getEffectiveFireRateMult(player) * 100);
    const rangePct = Math.round(player.stats.rangeMult * 100);

    const vitalityParts = [
      player.maxRedHp > 0 ? `${formatHalfHearts(player.redHp)}/${formatHalfHearts(player.maxRedHp)} Blood` : '',
      player.astralHp > 0 ? `${formatHalfHearts(player.astralHp)} Astral` : '',
      player.boneArmor > 0 ? `${player.boneArmor} Bone` : '',
      player.astralMantle ? 'Mantle Ready' : '',
    ].filter(Boolean);

    floatingTooltip.clearPrefix('pause:');

    const equippedEyesHtml = player.slots
      .map((eq, idx) => {
        if (!eq) return '';
        const def = EYE_DEFINITIONS[eq.id];
        const tipKey = `pause:eye:${idx}:${eq.id}`;
        floatingTooltip.register(tipKey, () => this.makeEyeTooltip(eq.id, eq.tier, idx, player));
        const tierRoman = eq.tier === 1 ? 'I' : eq.tier === 2 ? 'II' : 'III';
        return `
          <button type="button" class="pause-item-chip" data-ftip-key="${tipKey}" data-ftip-touch-inspect="true" style="border-color:${def.color}">
            <img class="pixel-icon-img" src="${getEyeOrbDataUrl(eq.id)}" alt="${def.name}" width="22" height="22" />
            <span class="pause-chip-label" style="color:${def.color}">${def.tierNames[eq.tier - 1]}</span>
            <span class="pause-chip-meta">S${idx + 1} &middot; T${tierRoman}</span>
          </button>`;
      })
      .filter(Boolean)
      .join('');

    const lensReady = player.centralCharge >= player.centralMaxCharge;
    const lensTipKey = `pause:lens:${lens.id}`;
    floatingTooltip.register(lensTipKey, () => this.makeLensTooltip(lens.id, player.centralCharge));
    const lensChipHtml = `
      <button type="button" class="pause-item-chip" data-ftip-key="${lensTipKey}" data-ftip-touch-inspect="true" style="border-color:${lens.color}">
        <img class="pixel-icon-img" src="${getLensDataUrl(lens.id)}" alt="${lens.name}" width="22" height="22" />
        <span class="pause-chip-label" style="color:${lens.color}">${lens.name}</span>
        <span class="pause-chip-meta">${lensReady ? 'READY' : `${player.centralCharge}/${player.centralMaxCharge}`}</span>
      </button>`;

    const heldScrollHtml = player.heldScroll
      ? (() => {
          const sDef = SCROLL_DEFINITIONS[player.heldScroll];
          const scrollTipKey = `pause:scroll:${player.heldScroll}`;
          floatingTooltip.register(scrollTipKey, () => this.makeScrollTooltip(player.heldScroll!));
          return `
            <button type="button" class="pause-scroll-row" data-ftip-key="${scrollTipKey}" data-ftip-touch-inspect="true" style="border-left-color:${sDef.color}">
              <img class="pixel-icon-img" src="${getScrollDataUrl(player.heldScroll)}" alt="" width="22" height="22" />
              <div>
                <strong style="color:${sDef.color}">${sDef.name}</strong>
                <span>${sDef.description} &middot; Cast <kbd>F</kbd></span>
              </div>
            </button>`;
        })()
      : `<p class="pause-empty-note">No Scroll or Rune carried &mdash; cast with <kbd>F</kbd>.</p>`;

    const synergiesHtml =
      player.synergies.length > 0
        ? player.synergies
            .map((s) => {
              const synKey = `pause:syn:${s.id}:${s.slotA}`;
              floatingTooltip.register(synKey, () => this.makeSynergyTooltip(s.id, player));
              return `<button type="button" class="pause-syn-badge" data-ftip-key="${synKey}" data-ftip-touch-inspect="true" style="border-color:${s.color};color:${s.color}">${s.name}</button>`;
            })
            .join('')
        : `<span class="pause-empty-note">Place paired eyes adjacent on the Ocular Wheel to unlock synergies.</span>`;

    const relicsHtml =
      player.relicIds.length > 0
        ? player.relicIds
            .map((rid, idx) => {
              const relic = RELIC_BY_ID[rid];
              if (!relic) return '';
              const tipKey = `pause:relic:${idx}:${rid}`;
              floatingTooltip.register(tipKey, () => this.makeRelicTooltip(rid));
              return `
                <button type="button" class="pause-item-chip compact" data-ftip-key="${tipKey}" data-ftip-touch-inspect="true" style="border-color:${relic.color}">
                  <img class="pixel-icon-img" src="${getRelicDataUrl(rid)}" alt="${relic.name}" width="20" height="20" />
                  <span style="color:${relic.color}">${relic.name}</span>
                </button>`;
            })
            .join('')
        : `<span class="pause-empty-note">No relics grafted yet.</span>`;

    this.pauseDialog.innerHTML = `
      <div class="pause-fullscreen-wrap">
        <section class="tome-frame pause-fullscreen-frame">
          <div class="tome-rivet tl"></div>
          <div class="tome-rivet tr"></div>
          <div class="tome-rivet bl"></div>
          <div class="tome-rivet br"></div>

          <header class="pause-header">
            <div class="pause-header-left">
              <div class="pause-eyebrow">
                TIER ${floor.level} &middot; ${floor.biomeName.toUpperCase()}
                ${floor.hardMode ? '<span class="hard-mode-badge">&#9819; HARD MODE (NG+)</span>' : ''}
              </div>
              <h1 id="pause-dialog-title">EXPEDITION PAUSED</h1>
              ${
                curseInfo
                  ? `<div class="pause-curse-badge" style="border-color:${curseInfo.color};color:${curseInfo.color}">${curseInfo.name} &mdash; ${curseInfo.subtitle}</div>`
                  : ''
              }
            </div>

            <div class="pause-header-right">
              <div class="pause-seed-pill"><span>SEED</span><strong>${seedCode}</strong></div>
              <div class="pause-audio-bar">
                <span class="pause-track-label">&#9834; ${audio.trackTitle}</span>
                <div class="pause-audio-btns">
                  <button id="pause-btn-bgm" type="button" class="rpg-btn tiny">BGM: ${audio.musicEnabled ? 'ON' : 'OFF'}</button>
                  <button id="pause-btn-mute" type="button" class="rpg-btn tiny">${audio.muted ? 'MUTED' : 'AUDIO: ON'}</button>
                  ${
                    this.canToggleFullscreen()
                      ? `<button id="pause-btn-fs" type="button" class="rpg-btn tiny">${this.isFullscreenActive() ? 'EXIT FS' : 'FULLSCREEN'}</button>`
                      : ''
                  }
                </div>
              </div>
            </div>
          </header>

          <div class="pause-grid">
            <nav class="pause-nav-col" aria-label="Pause Menu Commands">
              <div class="section-kicker">COMMAND</div>
              <div class="pause-actions">
                <form method="dialog">
                  <button type="submit" class="rpg-btn primary full pause-nav-btn" autofocus>
                    <span>RESUME DESCENT</span>
                    <kbd>ESC</kbd>
                  </button>
                </form>
                <button id="pause-btn-wheel" type="button" class="rpg-btn full pause-nav-btn">
                  <span>8-STALK OCULAR WHEEL</span>
                  <kbd>TAB</kbd>
                </button>
                <button id="pause-btn-codex" type="button" class="rpg-btn full pause-nav-btn">
                  <span>ARCANE GRIMOIRE</span>
                  <span class="btn-sub-tag">CODEX</span>
                </button>
                <button id="pause-btn-options" type="button" class="rpg-btn full pause-nav-btn">
                  <span>OPTIONS &amp; AUDIO</span>
                  <span class="btn-sub-tag">SETTINGS</span>
                </button>
                <div class="pause-nav-divider"></div>
                <button id="pause-btn-restart" type="button" class="rpg-btn full pause-nav-btn">
                  <span>RESTART RUN</span>
                  <span class="btn-sub-tag">SAME SEED</span>
                </button>
                <button id="pause-btn-title" type="button" class="rpg-btn full pause-nav-btn">
                  <span>SAVE &amp; MAIN MENU</span>
                  <span class="btn-sub-tag" style="color:#8cff9e;border-color:#57d96c">AUTOSAVED</span>
                </button>
              </div>
            </nav>

            <div class="pause-status-col">
              <div class="section-kicker">EXPEDITION CHRONICLE</div>

              <div class="pause-vitals-grid">
                <div class="pause-vital-card">
                  <span>BEHOLDER</span>
                  <strong style="color:${variant.accentColor}">${variant.name}</strong>
                  <small>${variant.title}</small>
                </div>
                <div class="pause-vital-card">
                  <span>VITALITY</span>
                  <strong>${vitalityParts.join(' &middot; ') || '0'}</strong>
                  <small>${player.explosionImmune ? 'Blast Immune' : player.stats.trueLevitation ? 'True Flight' : 'Abyssal Hover'}</small>
                </div>
                <div class="pause-vital-card">
                  <span>RESOURCES</span>
                  <strong>${player.teeth}T &middot; ${player.keys}K &middot; ${player.bombs}B</strong>
                  <small>${kills} Foes Vanquished</small>
                </div>
              </div>

              <div class="pause-stat-strip">
                <div><span>POWER</span><strong>${dmgPct}%</strong></div>
                <div><span>BLINK</span><strong>${ratePct}%</strong></div>
                <div><span>REACH</span><strong>${rangePct}%</strong></div>
                <div><span>SPEED</span><strong>${Math.round(player.stats.speed)}</strong></div>
                <div><span>FLIGHT</span><strong>${player.stats.trueLevitation ? 'TRUE' : 'HOVER'}</strong></div>
              </div>

              <div class="pause-stat-strip" style="margin-top:6px;border-color:rgba(242,194,73,0.45)">
                <div>
                  <span>GUILD SEALS</span>
                  <strong style="color:${(player.guildSeals ?? 0) >= 2 ? '#ffe066' : '#8ac6ff'}">${player.guildSeals ?? 0}/2${(player.guildSeals ?? 0) >= 2 ? ' ★' : ''}</strong>
                </div>
                <div><span>PARTIES SLAIN</span><strong style="color:#ff9c73">${player.runPartiesSlain ?? 0}</strong></div>
                <div><span>ARCADE TIX</span><strong style="color:#6ef0d4">${player.arcadeTickets ?? 0}</strong></div>
                <div><span>TREASURY</span><strong style="color:#ffd54f">${progression.getTreasuryDonated()}/999T</strong></div>
              </div>

              <div class="pause-arsenal-box">
                <div class="pause-sub-kicker">EQUIPPED EYES (${eyeCount}/8) &amp; CENTRAL LENS</div>
                <div class="pause-chip-row">
                  ${equippedEyesHtml}
                  ${lensChipHtml}
                </div>

                <div class="pause-sub-kicker">HELD SCROLL / RUNE</div>
                ${heldScrollHtml}

                <div class="pause-split-panels">
                  <div>
                    <div class="pause-sub-kicker">SYNERGIES (${player.synergies.length})</div>
                    <div class="pause-chip-row">${synergiesHtml}</div>
                  </div>
                  <div>
                    <div class="pause-sub-kicker">GRAFTED RELICS (${player.relicIds.length})</div>
                    <div class="pause-chip-row">${relicsHtml}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <footer class="pause-controls-bar">
            <span><kbd>${formatKeyCode(this.settings.keybinds.moveUp[0])}${formatKeyCode(this.settings.keybinds.moveLeft[0])}${formatKeyCode(this.settings.keybinds.moveDown[0])}${formatKeyCode(this.settings.keybinds.moveRight[0])}</kbd> Float</span>
            <span><kbd>Mouse / Stick</kbd> Aim &amp; Fire</span>
            <span><kbd>${formatKeyCode(this.settings.keybinds.dash[0])}</kbd> Dash</span>
            <span><kbd>${formatKeyCode(this.settings.keybinds.centralEye[0])}</kbd> Central Eye</span>
            <span><kbd>${formatKeyCode(this.settings.keybinds.bomb[0])}</kbd> Bomb</span>
            <span><kbd>${formatKeyCode(this.settings.keybinds.scroll[0])}</kbd> Scroll</span>
            <span><kbd>${formatKeyCode(this.settings.keybinds.interact[0])}</kbd> Interact</span>
            <span><kbd>${formatKeyCode(this.settings.keybinds.wheel[0])}</kbd> Ocular Wheel</span>
          </footer>
        </section>
      </div>
    `;

    this.pauseDialog.querySelector<HTMLButtonElement>('#pause-btn-bgm')?.addEventListener('click', () => {
      this.callbacks.onToggleMusic();
      this.renderPauseContents('#pause-btn-bgm');
    });
    this.pauseDialog.querySelector<HTMLButtonElement>('#pause-btn-mute')?.addEventListener('click', () => {
      this.callbacks.onToggleMute();
      this.renderPauseContents('#pause-btn-mute');
    });
    this.pauseDialog.querySelector<HTMLButtonElement>('#pause-btn-fs')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.toggleFullscreen();
      window.setTimeout(() => this.renderPauseContents('#pause-btn-fs'), 120);
    });
    this.pauseDialog.querySelector<HTMLButtonElement>('#pause-btn-wheel')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.pauseDialog.close();
      this.openWheel(player, floor);
    });
    this.pauseDialog.querySelector<HTMLButtonElement>('#pause-btn-codex')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.openCodex('eyes', true);
    });
    this.pauseDialog.querySelector<HTMLButtonElement>('#pause-btn-options')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.openOptionsMenu(true);
    });
    this.pauseDialog.querySelector<HTMLButtonElement>('#pause-btn-restart')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.pauseDialog.close();
      this.callbacks.onRestartRun();
    });
    this.pauseDialog.querySelector<HTMLButtonElement>('#pause-btn-title')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.pauseDialog.close();
      this.callbacks.onReturnToTitle();
    });

    this.wireTooltips(this.pauseDialog);

    if (focusSelector) {
      this.pauseDialog.querySelector<HTMLElement>(focusSelector)?.focus();
    }
  }

  // =========================================================================
  // 4. FULL-SCREEN 8-STALK OCULAR WHEEL & SYNAPTIC SYNERGY WORKSTATION
  // =========================================================================
  openWheel(player: PlayerState, floor: FloorData): void {
    this.activePlayer = player;
    this.activeFloor = floor;
    this.selectedSlot = null;
    this.wheelTab = 'build';
    this.renderWheelContents();
    if (!this.wheelDialog.open) {
      this.wheelDialog.showModal();
    }
  }

  // =========================================================================
  // UNIFIED FLOATING PIXEL TOOLTIP BUILDERS (v5.0 Phase 3)
  // =========================================================================
  private makeEyeTooltip(
    eyeId: EyeId,
    tier: 1 | 2 | 3,
    slotIndex?: number,
    player: PlayerState | null = null,
    lockedReq?: string,
  ): FloatingTooltipContent {
    const def = EYE_DEFINITIONS[eyeId];
    const p = player;
    const tierRoman = tier === 1 ? 'I' : tier === 2 ? 'II' : 'III';
    const tierDmgScale = tier === 1 ? 1 : tier === 2 ? 1.38 : 1.78;
    const tierCdScale = tier === 1 ? 1 : tier === 2 ? 0.88 : 0.78;
    const effDmg = p ? Math.round(def.baseDamage * tierDmgScale * getEffectiveDamageMult(p) * 10) / 10 : def.baseDamage;
    const effCd = p
      ? Math.max(0.11, (def.baseCooldown * tierCdScale) / getEffectiveFireRateMult(p))
      : def.baseCooldown;
    const effRange = p ? Math.round(def.range * p.stats.rangeMult) : def.range;

    const ownedEyes = p
      ? new Set(p.slots.filter((s): s is NonNullable<typeof s> => s !== null).map((s) => s.id))
      : new Set<EyeId>();

    const relatedSyns = SYNERGY_RULES.filter((r) => r.eyeA === eyeId || r.eyeB === eyeId).slice(0, 4);
    const tags = relatedSyns.map((r) => {
      const partnerId = r.eyeA === eyeId ? r.eyeB : r.eyeA;
      const partnerDef = EYE_DEFINITIONS[partnerId];
      const isActive = Boolean(p?.synergies.some((s) => s.id === r.id));
      const hasPartner = ownedEyes.has(partnerId);
      const state = p ? (isActive ? 'ACTIVE' : hasPartner ? 'LINKABLE' : 'SEEK') : undefined;
      return {
        text: `+ ${partnerDef.name.split(' ')[0]} → ${r.name}`,
        color: r.color,
        iconUrl: getEyeOrbDataUrl(partnerId),
        state,
      };
    });

    let action: FloatingTooltipContent['action'];
    if (p && slotIndex !== undefined && tier < 3) {
      const partnerSlot = p.slots.findIndex((s, idx) => idx !== slotIndex && canFuseWheelSlots(p, slotIndex, idx));
      if (partnerSlot !== -1) {
        const partnerTier = p.slots[partnerSlot]!.tier;
        const nextTier = Math.min(3, Math.max(tier, partnerTier) + 1) as 2 | 3;
        action = {
          label: `⚡ FUSE WITH S${partnerSlot + 1} → T${nextTier}`,
          onClick: () => {
            const res = fuseWheelSlots(p, slotIndex, partnerSlot);
            if (res.ok) {
              this.selectedSlot = null;
              this.callbacks.onWheelChanged();
              this.renderWheelContents(`[data-slot="${slotIndex}"]`);
            }
          },
        };
      }
    }

    const procSummary = !lockedReq ? formatEyeStatusProcSummary(eyeId, slotIndex !== undefined ? tier : undefined) : null;
    const eyeStats = [
      { label: 'DMG', value: String(effDmg) },
      { label: 'CD', value: `${effCd.toFixed(2)}s` },
      { label: 'RNG', value: String(effRange) },
      { label: 'AIM', value: def.autoTrackRear ? 'AUTO' : 'AIMED' },
    ];
    if (procSummary && def.statusProc) {
      const pctStr = def.statusProc
        .map((p, i) => {
          const pct = `${Math.round(p * 100)}%`;
          return slotIndex !== undefined && tier === i + 1 ? `[${pct}]` : pct;
        })
        .join('/');
      eyeStats.push({ label: `${def.statusProcLabel ?? 'PROC'} %`, value: pctStr });
    }

    return {
      accentColor: lockedReq ? '#8a7ea6' : def.color,
      iconUrl: getEyeOrbDataUrl(eyeId),
      title: lockedReq ? `LOCKED: ${def.name}` : slotIndex !== undefined ? def.tierNames[tier - 1] : def.name,
      badge: lockedReq ? 'LOCKED' : `TIER ${tierRoman}`,
      subtitle: `${def.archetype.toUpperCase()}${slotIndex !== undefined ? ` · STALK ${slotIndex + 1} (${SLOT_NAMES[slotIndex]})` : ' · EYE RAY'}`,
      body: lockedReq ? `Unlock Condition: ${lockedReq}` : def.description,
      lore: !lockedReq && def.lore ? def.lore : undefined,
      stats: eyeStats,
      tiers: [
        { label: 'T2', text: def.tierBonuses[0], active: tier >= 2 },
        { label: 'T3', text: def.tierBonuses[1], active: tier >= 3 },
      ],
      tags,
      action,
    };
  }

  private makeLensTooltip(lensId: CentralLensId, charge?: number, lockedReq?: string): FloatingTooltipContent {
    const lens = CENTRAL_LENSES[lensId];
    return {
      accentColor: lockedReq ? '#8a7ea6' : lens.color,
      iconUrl: getLensDataUrl(lensId),
      title: lockedReq ? `LOCKED: ${lens.name}` : lens.name,
      badge: lockedReq ? 'LOCKED' : 'CENTRAL EYE',
      subtitle: `ACTIVATE [SPACE / RMB]${charge !== undefined ? ` · ${charge}/${lens.maxCharge} PIPS` : ''}`,
      body: lockedReq ? `Unlock Condition: ${lockedReq}` : lens.description,
      lore: !lockedReq && lens.lore ? lens.lore : undefined,
      stats: [
        { label: 'CHARGE', value: `${lens.maxCharge} PIPS` },
        { label: 'DURATION', value: `${lens.duration.toFixed(1)}s` },
      ],
    };
  }

  private makeRelicTooltip(relicId: string, lockedReq?: string): FloatingTooltipContent {
    const relic = RELIC_BY_ID[relicId];
    if (!relic) {
      return { title: relicId };
    }
    const category = relic.secretOnly
      ? 'SECRET BOSS RELIC'
      : relic.arcadeOnly
        ? 'ARCADE PRIZE RELIC'
        : relic.isFood
          ? 'UNDERDARK FEAST (+1 HEART)'
          : relic.id === 'vault_lord_signet'
            ? 'TREASURY VAULT RELIC'
            : relic.pactOnly
              ? 'ELDRITCH PACT RELIC'
              : 'PASSIVE OCULAR GRAFT';
    return {
      accentColor: lockedReq ? '#8a7ea6' : relic.color,
      iconUrl: getRelicDataUrl(relicId),
      title: lockedReq ? `LOCKED: ${relic.name}` : relic.name,
      badge: lockedReq ? 'LOCKED' : relic.isFood ? 'FEAST' : relic.pactOnly ? 'PACT' : 'RELIC',
      subtitle: category,
      body: lockedReq ? `Unlock Condition: ${lockedReq}` : relic.subtitle,
      lore: !lockedReq && relic.lore ? relic.lore : undefined,
    };
  }

  private makeScrollTooltip(scrollId: ScrollId, lockedReq?: string): FloatingTooltipContent {
    const def = SCROLL_DEFINITIONS[scrollId];
    return {
      accentColor: lockedReq ? '#8a7ea6' : def.color,
      iconUrl: getScrollDataUrl(scrollId),
      title: lockedReq ? `LOCKED: ${def.name}` : def.name,
      badge: lockedReq ? 'LOCKED' : def.isRune ? 'RUNE' : 'SCROLL',
      subtitle: `${def.isRune ? 'SINGLE-USE RUNE' : 'SINGLE-USE SCROLL'} · CAST [F]`,
      body: lockedReq ? `Unlock Condition: ${lockedReq}` : def.description,
    };
  }

  private makeSynergyTooltip(ruleId: string, player: PlayerState | null = null): FloatingTooltipContent {
    const rule = SYNERGY_RULES.find((r) => r.id === ruleId);
    if (!rule) return { title: ruleId };
    const eA = EYE_DEFINITIONS[rule.eyeA];
    const eB = EYE_DEFINITIONS[rule.eyeB];
    const owned = player
      ? new Set(player.slots.filter((s): s is NonNullable<typeof s> => s !== null).map((s) => s.id))
      : null;
    const isLinked = Boolean(player?.synergies.some((s) => s.id === rule.id));
    const hasBoth = Boolean(owned && owned.has(rule.eyeA) && owned.has(rule.eyeB));
    const badge = player ? (isLinked ? 'ACTIVE' : hasBoth ? 'READY!' : 'RECIPE') : 'SYNERGY';
    const sub = `${eA.name} + ${eB.name}`;
    return {
      accentColor: rule.color,
      iconUrl: getEyeOrbDataUrl(rule.eyeA),
      iconUrl2: getEyeOrbDataUrl(rule.eyeB),
      title: rule.name,
      badge,
      subtitle: sub,
      body: rule.description,
      hint: isLinked
        ? 'Currently active on your Ocular Wheel.'
        : hasBoth
          ? 'You own both eyes — place them adjacent to ignite!'
          : 'Place both eyes side-by-side on the Ocular Wheel to ignite.',
    };
  }

  private makeBestiaryTooltip(e: (typeof ENEMY_ARCHETYPES)[EnemyKind], bossSlain: boolean): FloatingTooltipContent {
    const roman = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
    const roleMeta = BESTIARY_ROLE_META[e.role] ?? BESTIARY_ROLE_META.skirmisher;
    const accent = e.isBoss ? '#ff596c' : e.isHero ? '#78b8ff' : roleMeta.color;
    const isSecretBoss = e.kind === 'boss_aldric' || e.kind === 'boss_xyrath' || e.kind === 'boss_aboleth';
    const depthTag =
      e.kind === 'boss_aldric'
        ? "SECRET BOSS · ADVENTURERS' GUILDHALL"
        : e.kind === 'boss_xyrath'
          ? 'SECRET BOSS · MIND-FLAYER DEEP'
          : e.kind === 'boss_aboleth'
            ? 'SECRET BOSS · THE BLACK LOCH'
            : e.isBoss
              ? `BOSS · TIER ${roman[e.minFloor] ?? e.minFloor}`
              : e.isHero
                ? 'ADVENTURING PARTY HERO'
                : e.kind === 'intellect_devourer' || e.kind === 'mind_thrall' || e.kind === 'illithid_arcanist'
                  ? 'SECRET · MIND-FLAYER DEEP'
                  : e.kind === 'kuo_toa_whip' ||
                      e.kind === 'chuul_stalker' ||
                      e.kind === 'skum_servitor' ||
                      e.kind === 'abyssal_jelly' ||
                      e.kind === 'sunken_angler'
                    ? 'SECRET · THE BLACK LOCH'
                    : e.kind === 'loch_sluice_pylon'
                      ? 'BLACK LOCH RUNE SEAL'
                      : e.kind === 'aboleth_spire' || e.kind === 'aboleth_mirage'
                        ? "S'GOTHRA ABYSSAL CONSTRUCT"
                        : e.kind === 'synapse_node'
                          ? 'XYRATH SYNAPSE ANCHOR'
                          : e.kind === 'guild_banner'
                            ? 'GUILD OATH TOTEM'
                            : e.kind === 'chest_mimic'
                              ? 'SPECIAL · AMBUSH MIMIC'
                              : e.minFloor >= 99
                                ? 'BOSS CONSTRUCT'
                                : `TIER ${roman[e.minFloor] ?? e.minFloor}+`;
    const bossMeta = e.isBoss && !isSecretBoss ? FLOOR_BOSSES[e.minFloor] : null;
    const secretBossSub =
      e.kind === 'boss_aldric'
        ? 'THE EYE-SLAYER · GRAND MASTER OF THE GUILD'
        : e.kind === 'boss_xyrath'
          ? 'ELDER BRAIN OF BLACK LOCH'
          : e.kind === 'boss_aboleth'
            ? 'SOVEREIGN OF THE BLACK LOCH · ABYSSAL ABOLETH'
            : null;
    const traits = [e.flying ? 'FLYING' : 'GROUNDED', e.armored ? 'ARMORED' : ''].filter(Boolean).join(' · ');
    const stats = [
      { label: 'BASE HP', value: String(e.hp) },
      { label: 'SPD', value: String(e.speed) },
      { label: 'MOVE', value: traits || 'GROUNDED' },
    ];
    if (!e.isBoss && !e.isHero) {
      stats.push({ label: 'THREAT', value: String(e.threatCost) });
    }

    return {
      accentColor: accent,
      iconUrl: getBestiarySpriteDataUrl(e.kind) || undefined,
      title: e.name,
      badge: bossSlain ? '✓ SLAIN' : isSecretBoss ? 'SECRET BOSS' : e.isBoss ? 'BOSS' : e.isHero ? 'HERO' : roleMeta.label,
      subtitle: `${depthTag}${bossMeta ? ` — ${bossMeta.subtitle}` : secretBossSub ? ` — ${secretBossSub}` : ''}`,
      body: e.isBoss
        ? 'Multi-phase Spire Guardian with Phase-Gate invulnerability barriers, tactical counterplay stances & Hard Mode overdrive.'
        : e.isHero
          ? 'Coordinates inside a 4-Hero Adventuring Party miniboss encounter.'
          : roleMeta.tip,
      stats,
    };
  }

  private makeSecretTooltip(u: (typeof UNLOCK_DEFINITIONS)[number], isUnlocked: boolean): FloatingTooltipContent {
    const rewardTypeLabels: Record<string, string> = {
      character: 'BEHOLDER',
      eye: 'EYE RAY',
      lens: 'CENTRAL EYE',
      scroll: 'SCROLL',
      relic: 'RELIC',
    };
    return {
      accentColor: isUnlocked ? u.color : '#8d80a8',
      title: u.name,
      badge: isUnlocked ? '★ UNLOCKED' : 'LOCKED',
      subtitle: `REWARD: ${u.rewardName} (${rewardTypeLabels[u.rewardType] ?? u.rewardType.toUpperCase()})`,
      body: u.conditionText,
      hint: isUnlocked ? 'Permanently unlocked in your Spire profile!' : 'Complete this feat in any run to permanently unlock.',
    };
  }

  private autoLinkSynergy(player: PlayerState, eyeA: EyeId, eyeB: EyeId): boolean {
    const idxA = player.slots.findIndex((s) => s?.id === eyeA);
    const idxB = player.slots.findIndex((s) => s?.id === eyeB);
    if (idxA === -1 || idxB === -1 || idxA === idxB) return false;
    const distSlots = Math.min(Math.abs(idxA - idxB), 8 - Math.abs(idxA - idxB));
    if (distSlots === 1 || (player.crossWheelSynergies && distSlots === 4)) return false;

    const moves: [number, number][] = [
      [idxB, (idxA + 1) % 8],
      [idxB, (idxA + 7) % 8],
      [idxA, (idxB + 1) % 8],
      [idxA, (idxB + 7) % 8],
    ];
    if (player.crossWheelSynergies) {
      moves.push([idxB, (idxA + 4) % 8], [idxA, (idxB + 4) % 8]);
    }
    let bestMove: [number, number] = moves[0];
    let bestScore = -999;

    for (const [from, to] of moves) {
      if (from === to) continue;
      const sim = [...player.slots];
      const tmp = sim[from];
      sim[from] = sim[to];
      sim[to] = tmp;
      const synScore = evaluateSynergies(sim, player.crossWheelSynergies).length * 10 + (player.slots[to] === null ? 3 : 0);
      if (synScore > bestScore) {
        bestScore = synScore;
        bestMove = [from, to];
      }
    }

    swapSlots(player, bestMove[0], bestMove[1]);
    return true;
  }

  private renderWheelContents(focusSelector?: string): void {
    const p = this.activePlayer;
    const f = this.activeFloor;
    if (!p || !f) return;

    floatingTooltip.clearPrefix('wheel:');
    floatingTooltip.hide();

    const variant = VARIANT_BY_ID[p.variantId];
    const lens = CENTRAL_LENSES[p.centralLens];
    const dmgPct = Math.round(getEffectiveDamageMult(p) * 100);
    const ratePct = Math.round(getEffectiveFireRateMult(p) * 100);
    const rangePct = Math.round(p.stats.rangeMult * 100);
    const eyeCount = p.slots.filter(Boolean).length;

    const ownedEyeSlots = new Map<EyeId, number[]>();
    p.slots.forEach((s, idx) => {
      if (!s) return;
      const arr = ownedEyeSlots.get(s.id) ?? [];
      arr.push(idx);
      ownedEyeSlots.set(s.id, arr);
    });

    const activeSynSlotIndices = new Set<number>();
    const activeSynIds = new Set<string>();
    for (const syn of p.synergies) {
      activeSynSlotIndices.add(syn.slotA);
      activeSynSlotIndices.add(syn.slotB);
      activeSynIds.add(syn.id);
    }

    // Compute swap outcome hints when a socket is selected!
    const swapDelta = new Map<number, 'gain' | 'break' | 'neutral'>();
    if (this.selectedSlot !== null) {
      const curCount = p.synergies.length;
      for (let i = 0; i < 8; i++) {
        if (i === this.selectedSlot) continue;
        const sim = [...p.slots];
        const tmp = sim[this.selectedSlot];
        sim[this.selectedSlot] = sim[i];
        sim[i] = tmp;
        const nextSyns = evaluateSynergies(sim, p.crossWheelSynergies);
        if (nextSyns.length > curCount) {
          swapDelta.set(i, 'gain');
        } else if (nextSyns.length < curCount) {
          swapDelta.set(i, 'break');
        } else {
          swapDelta.set(i, 'neutral');
        }
      }
    }

    // Find owned pairs that aren't linked yet, plus fusable duplicate stalks on the wheel!
    const readyToLink = SYNERGY_RULES.filter(
      (r) => ownedEyeSlots.has(r.eyeA) && ownedEyeSlots.has(r.eyeB) && !activeSynIds.has(r.id),
    );
    const fusablePairs = findFusableWheelPairs(p);

    // Compact 356x356 Astrolabe Wheel Geometry — fits entire screen at 720p+ with ZERO page scroll!
    const size = 356;
    const cx = 178;
    const cy = 178;
    const rad = 128;
    const angles = [
      -Math.PI / 2,
      -Math.PI / 4,
      0,
      Math.PI / 4,
      Math.PI / 2,
      (3 * Math.PI) / 4,
      Math.PI,
      (-3 * Math.PI) / 4,
    ];

    const spokeLines = angles
      .map((a) => {
        const x1 = cx + Math.cos(a) * 54;
        const y1 = cy + Math.sin(a) * 54;
        const x2 = cx + Math.cos(a) * rad;
        const y2 = cy + Math.sin(a) * rad;
        return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#312945" stroke-width="1.5" stroke-dasharray="3 4" />`;
      })
      .join('');

    const svgSynArcs = p.synergies
      .map((syn) => {
        const a1 = angles[syn.slotA];
        const a2 = angles[syn.slotB];
        const x1 = cx + Math.cos(a1) * rad;
        const y1 = cy + Math.sin(a1) * rad;
        const x2 = cx + Math.cos(a2) * rad;
        const y2 = cy + Math.sin(a2) * rad;
        const isCross = Math.abs(syn.slotA - syn.slotB) === 4;
        const mx = isCross ? x1 * 0.72 + x2 * 0.28 : (x1 + x2) / 2;
        const my = isCross ? y1 * 0.72 + y2 * 0.28 : (y1 + y2) / 2;
        const dashAttr = isCross ? 'stroke-dasharray="7 5"' : '';
        return `
          <line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${syn.color}" stroke-width="10" stroke-opacity="0.28" stroke-linecap="round" />
          <line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${syn.color}" stroke-width="3.5" ${dashAttr} stroke-linecap="round" />
          <circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="5" fill="#0d0a17" stroke="${syn.color}" stroke-width="2" />
          <circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="2" fill="#ffffff" />
        `;
      })
      .join('');

    const slotShortLabels = ['TOP', 'UP-R', 'RIGHT', 'DN-R', 'REAR', 'DN-L', 'LEFT', 'UP-L'];
    const shortArchMap: Record<EyeId, string> = {
      amber: 'BOLT',
      cinder: 'FLAME',
      rime: 'FROST',
      bile: 'ACID',
      tempest: 'CHAIN',
      void: 'BEAM',
      ossuary: 'STONE',
      sovereign: 'SLAM',
      enthrall: 'CHARM',
      leech: 'DRAIN',
      hive: 'SWARM',
      mirror: 'BOUNCE',
      nova: 'DISC',
      gravity: 'WELL',
      thorn: 'BARBS',
      mortar: 'BLAST',
      chronos: 'STASIS',
      wraith: 'PHASE',
      hex: 'CURSE',
      halo: 'ORBIT',
      midas: 'GILD',
      spore: 'SPORE',
      parasite: 'LARVA',
      prism_lance: 'RAIL',
      echo_orb: 'ECHO',
      quasar: 'CLEAVE',
      cinder_mine: 'MINE',
      vortex_chain: 'TETHER',
      seraph: 'PILLAR',
      abyss_maw: 'BITE',
      mimic_pupil: 'MIMIC',
      blink_iris: 'WARP',
      dice_eye: 'DICE',
      symbiote_lash: 'GRAPPLE',
      mirror_twin: 'TURRET',
      blood_tax: 'PACT',
      fractal_prism: 'FRACTAL',
      psionic_inversion: 'FLIP',
      clockwork_pendulum: 'SWING',
      abyssal_ink: 'INK',
    };

    const slotButtons = p.slots
      .map((eq, i) => {
        const a = angles[i];
        const left = Math.round(cx + Math.cos(a) * rad - 41);
        const top = Math.round(cy + Math.sin(a) * rad - 34);
        const selected = this.selectedSlot === i;
        const isLinkedSlot = activeSynSlotIndices.has(i);
        const canFuseWithSelected =
          this.selectedSlot !== null && canFuseWheelSlots(p, this.selectedSlot, i);
        const fuseNextTier =
          canFuseWithSelected && eq && p.slots[this.selectedSlot!]
            ? (Math.min(3, Math.max(eq.tier, p.slots[this.selectedSlot!]!.tier) + 1) as 2 | 3)
            : null;
        const delta = canFuseWithSelected ? undefined : swapDelta.get(i);
        const def = eq ? EYE_DEFINITIONS[eq.id] : null;
        const shortName = def
          ? def.id === 'enthrall'
            ? 'Enthrall'
            : def.id === 'mirror_twin'
              ? 'Twin'
              : def.id === 'fractal_prism'
                ? 'Fractal'
                : def.name.split(' ')[0]
          : '';
        const borderCol = selected
          ? '#ffffff'
          : canFuseWithSelected
            ? '#ffd54f'
            : delta === 'gain'
              ? '#6bffa3'
              : def
                ? def.color
                : '#4b435e';

        const classes = [
          'wheel-slot-btn',
          selected ? 'selected' : '',
          eq ? 'filled' : 'empty',
          isLinkedSlot ? 'linked' : '',
          canFuseWithSelected ? 'can-fuse' : '',
          delta === 'gain' ? 'synergy-gain' : '',
          delta === 'break' ? 'synergy-break' : '',
        ]
          .filter(Boolean)
          .join(' ');

        const actionBadge = canFuseWithSelected
          ? `<span class="slot-delta fuse">&#9889; FUSE T${fuseNextTier}!</span>`
          : delta === 'gain'
            ? `<span class="slot-delta gain">&#9733; LINK!</span>`
            : delta === 'break'
              ? `<span class="slot-delta break">BREAKS</span>`
              : '';

        const slotTipKey = `wheel:slot:${i}`;
        floatingTooltip.register(slotTipKey, () => {
          const cur = p.slots[i];
          if (cur) {
            return this.makeEyeTooltip(cur.id, cur.tier, i, p);
          }
          return {
            accentColor: '#9c8fc0',
            title: `EMPTY STALK SOCKET · S${i + 1}`,
            badge: SLOT_NAMES[i],
            subtitle: `ADJACENT TO STALK ${((i + 7) % 8) + 1} & STALK ${((i + 1) % 8) + 1}`,
            body: 'Select an occupied socket, then click here to reposition an Eye Ray and link adjacent Synaptic Synergies.',
          };
        });

        return `
          <button
            type="button"
            class="${classes}"
            data-slot="${i}"
            data-ftip-key="${slotTipKey}"
            style="left:${left}px; top:${top}px; border-color:${borderCol}; --slot-glow:${def ? def.color : '#5c5270'};"
            aria-label="${def && eq ? `Stalk ${i + 1}: ${def.tierNames[eq.tier - 1]} Tier ${eq.tier}` : `Stalk ${i + 1}: Empty`}"
          >
            <span class="slot-idx">${i + 1}</span>
            ${eq ? `<span class="slot-tier t${eq.tier}">T${eq.tier}</span>` : `<span class="slot-dir">${slotShortLabels[i]}</span>`}
            ${actionBadge}
            ${
              def && eq
                ? `<img class="pixel-icon-img" src="${getEyeOrbDataUrl(eq.id)}" alt="" width="24" height="24" />
                   <span class="slot-name" style="color:${def.color}">${shortName}</span>
                   <span class="slot-arch">${def.autoTrackRear ? 'AUTO' : shortArchMap[eq.id]}</span>`
                : `<span class="slot-empty">EMPTY</span>
                   <span class="slot-arch">SOCKET</span>`
            }
          </button>
        `;
      })
      .join('');

    const chargePips = Array.from({ length: p.centralMaxCharge }, (_, idx) => {
      const filled = idx < p.centralCharge;
      return `<span class="core-pip ${filled ? 'filled' : ''}" style="${filled ? `background:${lens.color};box-shadow:0 0 6px ${lens.color};` : ''}"></span>`;
    }).join('');

    floatingTooltip.register('wheel:lens', () => this.makeLensTooltip(p.centralLens, p.centralCharge));

    const selectedEq = this.selectedSlot !== null ? p.slots[this.selectedSlot] : null;
    const selectedCanFuse =
      this.selectedSlot !== null &&
      p.slots.some((_, idx) => canFuseWheelSlots(p, this.selectedSlot!, idx));
    const headerPrompt =
      this.selectedSlot !== null
        ? `<span class="wheel-move-prompt">STALK ${this.selectedSlot + 1}${selectedEq ? ` (${EYE_DEFINITIONS[selectedEq.id].name})` : ' (Empty)'} &mdash; ${
            selectedCanFuse
              ? `Click its matching duplicate to <strong style="color:#ffd54f">&#9889; FUSE</strong> into a higher Tier, or click any other socket to swap.`
              : `Click any destination socket to swap${Array.from(swapDelta.values()).includes('gain') ? ' (<strong style="color:#6bffa3">&#9733; LINK!</strong> activates a synergy!)' : ''}.`
          }</span>`
        : fusablePairs.length > 0
          ? `Click any two sockets to rearrange, or click matching duplicate eyes together to <strong style="color:#ffd54f">&#9889; FUSE</strong> them into Tier II/III!`
          : `Click any two sockets to rearrange your 8 stalks &middot; Place paired eyes <strong>side-by-side</strong> on the ring to ignite Synaptic Synergies.`;

    const fuseBannerHtml =
      fusablePairs.length > 0
        ? `
          <div class="wheel-fuse-banner">
            <div class="ready-banner-head">
              <strong>&#9889; ${fusablePairs.length} DUPLICATE EYE ${fusablePairs.length === 1 ? 'PAIR' : 'PAIRS'} READY TO FUSE!</strong>
              <span>Merge matching stalks into a higher Tier and free a socket (or click one onto the other).</span>
            </div>
            <div class="ready-pair-list">
              ${fusablePairs
                .map((pair) => {
                  const def = EYE_DEFINITIONS[pair.eyeId];
                  return `
                    <div class="ready-pair-row fuse-pair-row" style="border-left-color:${def.color}">
                      <div class="ready-pair-info">
                        <img class="pixel-icon-img" src="${getEyeOrbDataUrl(pair.eyeId)}" alt="" width="20" height="20" />
                        <span style="color:${def.color}">${def.name} (S${pair.slotA + 1} · T${pair.tierA})</span>
                        <em>+</em>
                        <span style="color:${def.color}">(S${pair.slotB + 1} · T${pair.tierB})</span>
                        <em>&rarr;</em>
                        <strong style="color:#ffe880">${def.tierNames[pair.nextTier - 1]} (T${pair.nextTier})</strong>
                      </div>
                      <button type="button" class="rpg-btn tiny primary wheel-fuse-btn" data-fuse-keep="${pair.slotA}" data-fuse-consume="${pair.slotB}">&#9889; FUSE &rarr; T${pair.nextTier}</button>
                    </div>`;
                })
                .join('')}
            </div>
          </div>`
        : '';

    const readyBannerHtml =
      readyToLink.length > 0
        ? `
          <div class="wheel-ready-banner">
            <div class="ready-banner-head">
              <strong>&#9889; ${readyToLink.length} SYNERGY ${readyToLink.length === 1 ? 'PAIR' : 'PAIRS'} READY TO LINK!</strong>
              <span>You own both eyes, but they are not adjacent on the wheel yet.</span>
            </div>
            <div class="ready-pair-list">
              ${readyToLink
                .map((r) => {
                  const sA = (ownedEyeSlots.get(r.eyeA)?.[0] ?? 0) + 1;
                  const sB = (ownedEyeSlots.get(r.eyeB)?.[0] ?? 0) + 1;
                  const eA = EYE_DEFINITIONS[r.eyeA];
                  const eB = EYE_DEFINITIONS[r.eyeB];
                  return `
                    <div class="ready-pair-row" style="border-left-color:${r.color}">
                      <div class="ready-pair-info">
                        <img class="pixel-icon-img" src="${getEyeOrbDataUrl(r.eyeA)}" alt="" width="20" height="20" />
                        <span style="color:${eA.color}">${eA.name} (S${sA})</span>
                        <em>+</em>
                        <img class="pixel-icon-img" src="${getEyeOrbDataUrl(r.eyeB)}" alt="" width="20" height="20" />
                        <span style="color:${eB.color}">${eB.name} (S${sB})</span>
                        <em>&rarr;</em>
                        <strong style="color:${r.color}">${r.name}</strong>
                      </div>
                      <button type="button" class="rpg-btn tiny primary auto-link-btn" data-link-a="${r.eyeA}" data-link-b="${r.eyeB}">AUTO-LINK</button>
                    </div>`;
                })
                .join('')}
            </div>
          </div>`
        : '';

    const activeSynHtml =
      p.synergies.length > 0
        ? p.synergies
            .map((s) => {
              const rule = SYNERGY_RULES.find((r) => r.id === s.id);
              const synTipKey = `wheel:syn:${s.id}:${s.slotA}`;
              floatingTooltip.register(synTipKey, () => this.makeSynergyTooltip(s.id, p));
              const iconsHtml = rule
                ? `<div class="syn-card-icons">
                     <img class="pixel-icon-img" src="${getEyeOrbDataUrl(rule.eyeA)}" alt="" width="22" height="22" />
                     <span class="syn-plus">+</span>
                     <img class="pixel-icon-img" src="${getEyeOrbDataUrl(rule.eyeB)}" alt="" width="22" height="22" />
                   </div>`
                : '';
              return `
                <button type="button" class="syn-card compact inspectable" data-ftip-key="${synTipKey}" data-ftip-touch-inspect="true" style="border-left-color:${s.color}">
                  ${iconsHtml}
                  <div class="syn-card-body">
                    <div class="syn-card-head">
                      <strong style="color:${s.color}">${s.name}</strong>
                      <span class="syn-stalk-pill">S${s.slotA + 1} &harr; S${s.slotB + 1}</span>
                    </div>
                  </div>
                </button>`;
            })
            .join('')
        : `<p class="wheel-empty-note">No active synergies yet. Place paired eyes side-by-side on the wheel to spark a glowing link.</p>`;

    // Sort all recipes cleanly: Active -> Ready -> 1/2 Owned -> Unowned
    const sortedRecipes = [...SYNERGY_RULES].sort((a, b) => {
      const score = (r: (typeof SYNERGY_RULES)[number]): number => {
        if (activeSynIds.has(r.id)) return 3;
        const hA = ownedEyeSlots.has(r.eyeA);
        const hB = ownedEyeSlots.has(r.eyeB);
        if (hA && hB) return 2;
        if (hA || hB) return 1;
        return 0;
      };
      return score(b) - score(a);
    });

    const recipesHtml = sortedRecipes
      .map((r) => {
        const hasA = ownedEyeSlots.has(r.eyeA);
        const hasB = ownedEyeSlots.has(r.eyeB);
        const isLinked = activeSynIds.has(r.id);
        const isReady = hasA && hasB && !isLinked;
        const isPartial = hasA !== hasB;
        const eA = EYE_DEFINITIONS[r.eyeA];
        const eB = EYE_DEFINITIONS[r.eyeB];
        const recTipKey = `wheel:recipe:${r.id}`;
        floatingTooltip.register(recTipKey, () => this.makeSynergyTooltip(r.id, p));

        const statusClass = isLinked ? 'linked' : isReady ? 'ready' : isPartial ? 'partial' : 'locked';
        const statusLabel = isLinked ? 'ACTIVE' : isReady ? 'READY!' : isPartial ? '1/2' : 'LOCK';

        return `
          <div class="recipe-card compact ${statusClass}" data-ftip-key="${recTipKey}" data-ftip-touch-inspect="true" tabindex="0" role="button" style="--syn-col:${r.color}">
            <div class="recipe-card-top">
              <strong style="color:${r.color}">${r.name}</strong>
              <div class="recipe-top-right">
                ${
                  isReady
                    ? `<button type="button" class="rpg-btn tiny primary auto-link-btn" data-link-a="${r.eyeA}" data-link-b="${r.eyeB}">LINK</button>`
                    : `<span class="recipe-badge ${statusClass}">${statusLabel}</span>`
                }
              </div>
            </div>
            <div class="recipe-pair">
              <span class="recipe-eye ${hasA ? 'owned' : ''}" style="--eye-col:${eA.color}">
                <img class="pixel-icon-img" src="${getEyeOrbDataUrl(r.eyeA)}" alt="" width="16" height="16" />
                ${eA.name.split(' ')[0]}
              </span>
              <span class="recipe-plus">+</span>
              <span class="recipe-eye ${hasB ? 'owned' : ''}" style="--eye-col:${eB.color}">
                <img class="pixel-icon-img" src="${getEyeOrbDataUrl(r.eyeB)}" alt="" width="16" height="16" />
                ${eB.name.split(' ')[0]}
              </span>
            </div>
          </div>`;
      })
      .join('');

    const relicsHtml =
      p.relicIds.length > 0
        ? p.relicIds
            .map((id, idx) => {
              const r = RELIC_BY_ID[id];
              if (!r) return '';
              const relTipKey = `wheel:relic:${idx}:${id}`;
              floatingTooltip.register(relTipKey, () => this.makeRelicTooltip(id));
              return `
                <button type="button" class="relic-icon-tile inspectable" data-ftip-key="${relTipKey}" data-ftip-touch-inspect="true" style="border-color:${r.color}">
                  <img class="pixel-icon-img" src="${getRelicDataUrl(id)}" alt="${escapeAttr(r.name)}" width="28" height="28" />
                  <span style="color:${r.color}">${r.name}</span>
                </button>`;
            })
            .join('')
        : `<p class="wheel-empty-note">No Ocular Relics grafted yet. Explore Reliquaries, Shops, Secret Chambers, Hero Parties &amp; Bosses.</p>`;

    const heldScrollHtml = p.heldScroll
      ? (() => {
          const sd = SCROLL_DEFINITIONS[p.heldScroll!];
          const scTipKey = `wheel:scroll:${p.heldScroll}`;
          floatingTooltip.register(scTipKey, () => this.makeScrollTooltip(p.heldScroll!));
          return `
            <button type="button" class="held-scroll-pill inspectable" data-ftip-key="${scTipKey}" data-ftip-touch-inspect="true" style="border-left-color:${sd.color}">
              <img class="pixel-icon-img" src="${getScrollDataUrl(p.heldScroll)}" alt="" width="22" height="22" />
              <div>
                <strong style="color:${sd.color}">${sd.name} <kbd>F</kbd></strong>
                <span>${sd.description}</span>
              </div>
            </button>`;
        })()
      : '';

    const recipeTabBadge =
      readyToLink.length > 0
        ? `<span class="tab-pill ready">&#9889; ${readyToLink.length} READY</span>`
        : p.synergies.length > 0
          ? `<span class="tab-pill active">${p.synergies.length} ACTIVE</span>`
          : `<span class="tab-pill">${SYNERGY_RULES.length}</span>`;

    const tabPanelContent =
      this.wheelTab === 'recipes'
        ? `
          <div class="wheel-tab-pane rpg-scroll">
            <div class="wheel-section-head">
              <h2>ALL ${SYNERGY_RULES.length} SYNAPTIC SYNERGY RECIPES</h2>
              <span class="wheel-section-hint">Place paired eyes side-by-side on the wheel to ignite</span>
            </div>
            <div class="recipe-grid">${recipesHtml}</div>
          </div>`
        : `
          <div class="wheel-tab-pane rpg-scroll">
            ${heldScrollHtml ? `<section class="wheel-section"><h2>HELD SCROLL / RUNE</h2>${heldScrollHtml}</section>` : ''}

            <section class="wheel-section">
              <div class="wheel-section-head">
                <h2>ACTIVE SYNERGIES (${p.synergies.length})</h2>
                <div class="wheel-section-actions">
                  ${p.stats.twinLinkedNerve ? `<span class="syn-power-boost">TWIN-LINKED: 1.5&times;</span>` : ''}
                  <button type="button" class="rpg-btn tiny wheel-jump-recipes">VIEW ALL ${SYNERGY_RULES.length} RECIPES &rarr;</button>
                </div>
              </div>
              <div class="syn-list">${activeSynHtml}</div>
            </section>

            <section class="wheel-section">
              <h2>GRAFTED OCULAR RELICS (${p.relicIds.length})</h2>
              <div class="${p.relicIds.length > 0 ? 'relic-icon-grid' : 'relic-grid'}">${relicsHtml}</div>
            </section>
          </div>`;

    this.wheelDialog.innerHTML = `
      <div class="wheel-fullscreen-wrap">
        <section class="tome-frame wheel-fullscreen-frame">
          <div class="tome-rivet tl"></div>
          <div class="tome-rivet tr"></div>
          <div class="tome-rivet bl"></div>
          <div class="tome-rivet br"></div>

          <header class="wheel-header">
            <div class="wheel-header-left">
              <div class="wheel-eyebrow">
                TIER ${f.level} &middot; ${f.biomeName.toUpperCase()} &middot;
                <span style="color:${variant.accentColor}">${variant.name}</span>
              </div>
              <h1 id="wheel-dialog-title">8-STALK OCULAR WHEEL</h1>
              <p class="wheel-sub">${headerPrompt}</p>
            </div>
            <div class="header-btn-group">
              <button id="wheel-open-codex" type="button" class="rpg-btn">GRIMOIRE</button>
              <form method="dialog">
                <button type="submit" class="rpg-btn primary" autofocus>RESUME <kbd>TAB</kbd></button>
              </form>
            </div>
          </header>

          <div class="wheel-stage-layout">
            <div class="wheel-left-col">
              <div class="wheel-stage-box">
                <div class="wheel-stage-scaler">
                  <div class="wheel-stage" style="width:${size}px; height:${size}px;">
                    <svg class="wheel-svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true">
                      <circle cx="${cx}" cy="${cy}" r="166" fill="none" stroke="#302845" stroke-width="1.5" />
                      <circle cx="${cx}" cy="${cy}" r="${rad}" fill="none" stroke="#574a73" stroke-width="2" stroke-dasharray="6 6" />
                      <circle cx="${cx}" cy="${cy}" r="62" fill="none" stroke="#3a3052" stroke-width="1.5" />
                      ${spokeLines}
                      ${svgSynArcs}
                    </svg>
                    <button type="button" class="wheel-center-core" id="wheel-central-btn" data-ftip-key="wheel:lens" data-ftip-touch-inspect="true" style="border-color:${lens.color}">
                      <img class="pixel-icon-img" src="${getLensDataUrl(p.centralLens)}" alt="" width="26" height="26" />
                      <strong style="color:${lens.color}">${lens.name}</strong>
                      <div class="core-pip-row">${chargePips}</div>
                      <span class="core-charge">${p.centralCharge}/${p.centralMaxCharge} PIPS &middot; [SPC]</span>
                    </button>
                    ${slotButtons}
                  </div>
                </div>
                <div class="wheel-legend">
                  <span><i class="leg-dot active"></i> Active Link</span>
                  <span><i class="leg-dot gain"></i> Swap Links</span>
                  ${fusablePairs.length > 0 ? '<span><i class="leg-dot fuse"></i> Fuse Dup</span>' : ''}
                  <span><i class="leg-dot selected"></i> Selected</span>
                </div>
                <div class="wheel-hover-hint">HOVER, FOCUS OR TAP ANY SOCKET, LENS, SYNERGY OR RELIC FOR FLOATING STATS</div>
              </div>
            </div>

            <div class="wheel-ledger-col">
              <div class="wheel-stat-strip">
                <div><span>EYES</span><strong>${eyeCount}/8</strong></div>
                <div><span>POWER</span><strong>${dmgPct}%</strong></div>
                <div><span>BLINK</span><strong>${ratePct}%</strong></div>
                <div><span>REACH</span><strong>${rangePct}%</strong></div>
                <div><span>SPEED</span><strong>${Math.round(p.stats.speed)}</strong></div>
                <div><span>FLIGHT</span><strong>${p.stats.trueLevitation ? 'TRUE' : 'HOVER'}</strong></div>
              </div>

              ${fuseBannerHtml}
              ${readyBannerHtml}

              <div class="wheel-tabs" role="tablist" aria-label="Ocular Wheel Views">
                <button
                  type="button"
                  role="tab"
                  class="wheel-tab-btn ${this.wheelTab === 'build' ? 'active' : ''}"
                  aria-selected="${this.wheelTab === 'build' ? 'true' : 'false'}"
                  data-wheel-tab="build"
                >
                  <span>BUILD &amp; ACTIVE</span>
                  <span class="tab-pill">${p.synergies.length} SYN &middot; ${p.relicIds.length} REL</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  class="wheel-tab-btn ${this.wheelTab === 'recipes' ? 'active' : ''}"
                  aria-selected="${this.wheelTab === 'recipes' ? 'true' : 'false'}"
                  data-wheel-tab="recipes"
                >
                  <span>SYNERGY RECIPES</span>
                  ${recipeTabBadge}
                </button>
              </div>

              ${tabPanelContent}
            </div>
          </div>

          <div class="modal-control-legend">
            <span><strong>CLICK / A</strong> SWAP OR FUSE</span>
            <span><strong>HOVER / FOCUS</strong> STATS TOOLTIP</span>
            <span><strong>Y / &triangle;</strong> TOGGLE TOOLTIP</span>
            <span><strong>LB / RB</strong> SWITCH TAB</span>
            <span><strong>TAB / ESC / B</strong> RESUME</span>
          </div>
        </section>
      </div>
    `;

    // Tab switching (stays cleanly inside full-viewport workstation!)
    this.wheelDialog.querySelectorAll<HTMLButtonElement>('[data-wheel-tab]').forEach((tabBtn) => {
      tabBtn.addEventListener('click', () => {
        const nextTab = tabBtn.dataset.wheelTab as 'build' | 'recipes' | undefined;
        if (!nextTab || nextTab === this.wheelTab) return;
        this.callbacks.onUiClick();
        this.wheelTab = nextTab;
        this.renderWheelContents(`[data-wheel-tab="${nextTab}"]`);
      });
    });

    this.wheelDialog.querySelector<HTMLButtonElement>('.wheel-jump-recipes')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.wheelTab = 'recipes';
      this.renderWheelContents('[data-wheel-tab="recipes"]');
    });

    // One-click FUSE DUPLICATE buttons
    const handleFuseClick = (btn: HTMLButtonElement) => {
      const keep = Number(btn.dataset.fuseKeep);
      const consume = Number(btn.dataset.fuseConsume);
      if (!Number.isInteger(keep) || !Number.isInteger(consume)) return;
      const res = fuseWheelSlots(p, keep, consume);
      if (res.ok) {
        this.selectedSlot = null;
        this.callbacks.onWheelChanged();
        this.renderWheelContents(`[data-slot="${keep}"]`);
      }
    };
    this.wheelDialog.querySelectorAll<HTMLButtonElement>('.wheel-fuse-banner .wheel-fuse-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        handleFuseClick(btn);
      });
    });

    // One-click AUTO-LINK buttons for unlinked owned pairs
    this.wheelDialog.querySelectorAll<HTMLButtonElement>('.auto-link-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const a = btn.dataset.linkA as EyeId | undefined;
        const b = btn.dataset.linkB as EyeId | undefined;
        if (!a || !b) return;
        if (this.autoLinkSynergy(p, a, b)) {
          this.selectedSlot = null;
          this.callbacks.onWheelChanged();
          this.renderWheelContents();
        }
      });
    });

    // Swap / Fuse 8 Eye Sockets (floating tooltip updates automatically on hover/focus/tap!)
    this.wheelDialog.querySelectorAll<HTMLButtonElement>('.wheel-slot-btn').forEach((btn) => {
      const idx = Number(btn.dataset.slot);
      btn.addEventListener('click', () => {
        if (this.selectedSlot === null) {
          this.selectedSlot = idx;
          this.callbacks.onUiClick();
          this.renderWheelContents(`[data-slot="${idx}"]`);
        } else if (this.selectedSlot === idx) {
          this.selectedSlot = null;
          this.callbacks.onUiClick();
          this.renderWheelContents(`[data-slot="${idx}"]`);
        } else if (canFuseWheelSlots(p, this.selectedSlot, idx)) {
          fuseWheelSlots(p, idx, this.selectedSlot);
          this.selectedSlot = null;
          this.callbacks.onWheelChanged();
          this.renderWheelContents(`[data-slot="${idx}"]`);
        } else {
          swapSlots(p, this.selectedSlot, idx);
          this.selectedSlot = null;
          this.callbacks.onWheelChanged();
          this.renderWheelContents(`[data-slot="${idx}"]`);
        }
      });
    });

    this.wheelDialog.querySelector<HTMLButtonElement>('#wheel-open-codex')?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.wheelDialog.close();
      this.openCodex('eyes', false);
    });

    if (focusSelector) {
      this.wheelDialog.querySelector<HTMLElement>(focusSelector)?.focus();
    }
  }

  // =========================================================================
  // 5. ARCANE GRIMOIRE / CODEX DIALOG (Complete Illustrated Reference)
  // =========================================================================
  openCodex(tab: CodexTab = 'eyes', fromPause = false): void {
    this.codexTab = tab;
    this.codexSearchQuery = '';
    this.returnToPauseAfterSubdialog = fromPause;
    if (this.pauseDialog.open) this.pauseDialog.close();
    this.renderCodexContents();
    if (!this.codexDialog.open) {
      this.codexDialog.showModal();
    }
  }

  private renderCodexContents(): void {
    floatingTooltip.clearPrefix('codex:');
    floatingTooltip.hide();
    let bodyHtml = '';
    const unlockedCount = progression.getUnlockedCount();
    const totalCount = progression.getTotalUnlockCount();
    const allBestiaryEntries = Object.values(ENEMY_ARCHETYPES);

    if (this.codexTab === 'eyes') {
      bodyHtml = `<div class="grimoire-tile-grid">${ALL_EYE_IDS.map((id) => {
        const d = EYE_DEFINITIONS[id];
        const unlocked = progression.isEyeUnlocked(id);
        const req = !unlocked ? getUnlockForReward('eye', id) : undefined;
        const tipKey = `codex:eye:${id}`;
        floatingTooltip.register(tipKey, () =>
          this.makeEyeTooltip(id, 1, undefined, null, !unlocked ? req?.conditionText ?? 'Secret Achievement' : undefined),
        );
        const searchText = `${d.name} ${d.archetype} ${d.description} ${d.lore ?? ''} ${d.tierBonuses.join(' ')} ${req?.conditionText ?? ''}`;
        return `
          <button
            type="button"
            class="grimoire-tile ${unlocked ? '' : 'is-locked'}"
            data-ftip-key="${tipKey}"
            data-ftip-touch-inspect="true"
            data-search-text="${escapeAttr(searchText)}"
            style="--tile-col:${unlocked ? d.color : '#5a4e73'}"
          >
            <span class="gtile-badge">${unlocked ? d.archetype.slice(0, 6).toUpperCase() : 'LOCK'}</span>
            <img class="pixel-icon-img gtile-icon" src="${getEyeOrbDataUrl(id)}" alt="${escapeAttr(d.name)}" width="36" height="36" />
            <span class="gtile-name" style="color:${unlocked ? d.color : '#9b91b0'}">${unlocked ? d.name : '???'}</span>
            <span class="gtile-meta">${unlocked ? `DMG ${d.baseDamage} · ${d.baseCooldown.toFixed(2)}s` : 'LOCKED'}</span>
          </button>`;
      }).join('')}</div>`;
    } else if (this.codexTab === 'relics') {
      bodyHtml = `<div class="grimoire-tile-grid">${RELICS.map((r) => {
        const unlocked = progression.isRelicUnlocked(r.id);
        const req = !unlocked ? getUnlockForReward('relic', r.id) : undefined;
        const tipKey = `codex:relic:${r.id}`;
        floatingTooltip.register(tipKey, () =>
          this.makeRelicTooltip(r.id, !unlocked ? req?.conditionText ?? 'Secret Achievement' : undefined),
        );
        const tag = !unlocked
          ? 'LOCK'
          : r.secretOnly
            ? 'SECRET'
            : r.arcadeOnly
              ? 'ARCADE'
              : r.isFood
                ? 'FEAST'
                : r.pactOnly
                  ? 'PACT'
                  : 'GRAFT';
        const searchText = `${r.name} ${r.subtitle} ${r.lore ?? ''} ${tag} ${req?.conditionText ?? ''}`;
        return `
          <button
            type="button"
            class="grimoire-tile ${unlocked ? '' : 'is-locked'}"
            data-ftip-key="${tipKey}"
            data-ftip-touch-inspect="true"
            data-search-text="${escapeAttr(searchText)}"
            style="--tile-col:${unlocked ? r.color : '#5a4e73'}"
          >
            <span class="gtile-badge">${tag}</span>
            <img class="pixel-icon-img gtile-icon" src="${getRelicDataUrl(r.id)}" alt="${escapeAttr(r.name)}" width="36" height="36" />
            <span class="gtile-name" style="color:${unlocked ? r.color : '#9b91b0'}">${unlocked ? r.name : '???'}</span>
          </button>`;
      }).join('')}</div>`;
    } else if (this.codexTab === 'synergies') {
      bodyHtml = `<div class="grimoire-tile-grid synergy-tiles">${SYNERGY_RULES.map((r) => {
        const eA = EYE_DEFINITIONS[r.eyeA];
        const eB = EYE_DEFINITIONS[r.eyeB];
        const tipKey = `codex:syn:${r.id}`;
        floatingTooltip.register(tipKey, () => this.makeSynergyTooltip(r.id, null));
        const searchText = `${r.name} ${eA.name} ${eB.name} ${r.description}`;
        return `
          <button
            type="button"
            class="grimoire-tile synergy-tile"
            data-ftip-key="${tipKey}"
            data-ftip-touch-inspect="true"
            data-search-text="${escapeAttr(searchText)}"
            style="--tile-col:${r.color}"
          >
            <div class="gtile-pair-icons">
              <img class="pixel-icon-img" src="${getEyeOrbDataUrl(r.eyeA)}" alt="" width="26" height="26" />
              <span class="gtile-plus">+</span>
              <img class="pixel-icon-img" src="${getEyeOrbDataUrl(r.eyeB)}" alt="" width="26" height="26" />
            </div>
            <span class="gtile-name" style="color:${r.color}">${r.name}</span>
            <span class="gtile-meta">${eA.name.split(' ')[0]} + ${eB.name.split(' ')[0]}</span>
          </button>`;
      }).join('')}</div>`;
    } else if (this.codexTab === 'lenses') {
      const lensesHtml = (Object.keys(CENTRAL_LENSES) as CentralLensId[])
        .map((id) => {
          const l = CENTRAL_LENSES[id];
          const unlocked = progression.isLensUnlocked(id);
          const req = !unlocked ? getUnlockForReward('lens', id) : undefined;
          const tipKey = `codex:lens:${id}`;
          floatingTooltip.register(tipKey, () =>
            this.makeLensTooltip(id, undefined, !unlocked ? req?.conditionText ?? 'Secret Achievement' : undefined),
          );
          const searchText = `${l.name} ${l.description} ${l.lore ?? ''} lens central eye ${req?.conditionText ?? ''}`;
          return `
            <button
              type="button"
              class="grimoire-tile ${unlocked ? '' : 'is-locked'}"
              data-ftip-key="${tipKey}"
              data-ftip-touch-inspect="true"
              data-search-text="${escapeAttr(searchText)}"
              style="--tile-col:${unlocked ? l.color : '#5a4e73'}"
            >
              <span class="gtile-badge">${unlocked ? `${l.maxCharge} PIPS` : 'LOCK'}</span>
              <img class="pixel-icon-img gtile-icon" src="${getLensDataUrl(id)}" alt="${escapeAttr(l.name)}" width="36" height="36" />
              <span class="gtile-name" style="color:${unlocked ? l.color : '#9b91b0'}">${unlocked ? l.name : '???'}</span>
              <span class="gtile-meta">${unlocked ? `${l.duration.toFixed(1)}s` : 'LOCKED'}</span>
            </button>`;
        })
        .join('');
      const scrollsHtml = ALL_SCROLL_IDS.map((id) => {
        const sc = SCROLL_DEFINITIONS[id];
        const unlocked = progression.isScrollUnlocked(id);
        const req = !unlocked ? getUnlockForReward('scroll', id) : undefined;
        const tipKey = `codex:scroll:${id}`;
        floatingTooltip.register(tipKey, () =>
          this.makeScrollTooltip(id, !unlocked ? req?.conditionText ?? 'Secret Achievement' : undefined),
        );
        const searchText = `${sc.name} ${sc.description} ${sc.isRune ? 'rune' : 'scroll'} ${req?.conditionText ?? ''}`;
        return `
          <button
            type="button"
            class="grimoire-tile ${unlocked ? '' : 'is-locked'}"
            data-ftip-key="${tipKey}"
            data-ftip-touch-inspect="true"
            data-search-text="${escapeAttr(searchText)}"
            style="--tile-col:${unlocked ? sc.color : '#5a4e73'}"
          >
            <span class="gtile-badge">${unlocked ? (sc.isRune ? 'RUNE' : 'SCROLL') : 'LOCK'}</span>
            <img class="pixel-icon-img gtile-icon" src="${getScrollDataUrl(id)}" alt="${escapeAttr(sc.name)}" width="34" height="34" />
            <span class="gtile-name" style="color:${unlocked ? sc.color : '#9b91b0'}">${unlocked ? sc.name : '???'}</span>
          </button>`;
      }).join('');
      bodyHtml = `
        <h2 class="codex-subhead">CENTRAL EYE LENSES [SPACE / RMB]</h2>
        <div class="grimoire-tile-grid">${lensesHtml}</div>
        <h2 class="codex-subhead">SCROLLS &amp; RUNES [F]</h2>
        <div class="grimoire-tile-grid">${scrollsHtml}</div>
      `;
    } else if (this.codexTab === 'bestiary') {
      const defeatedBosses = new Set(progression.getProfile().bossKindsDefeated);
      const sortedAll = [...allBestiaryEntries].sort((a, b) => {
        const groupOf = (e: typeof a) => (e.isBoss ? 0 : e.isHero ? 2 : e.minFloor >= 99 ? 3 : 1);
        const ga = groupOf(a);
        const gb = groupOf(b);
        if (ga !== gb) return ga - gb;
        if (a.minFloor !== b.minFloor) return a.minFloor - b.minFloor;
        return b.threatCost - a.threatCost;
      });
      const bossesList = sortedAll.filter((e) => e.isBoss);
      const anchorsList = sortedAll.filter((e) => !e.isBoss && !e.isHero && (e.role === 'heavy' || e.role === 'weird') && e.minFloor <= 8);
      const d14List = sortedAll.filter((e) => !e.isBoss && !e.isHero && e.minFloor >= 1 && e.minFloor <= 4);
      const d58List = sortedAll.filter((e) => !e.isBoss && !e.isHero && e.minFloor >= 5 && e.minFloor <= 8);
      const heroesList = sortedAll.filter((e) => e.isHero);

      const shown =
        this.bestiaryFilter === 'bosses'
          ? bossesList
          : this.bestiaryFilter === 'anchors'
            ? anchorsList
            : this.bestiaryFilter === 'depths14'
              ? d14List
              : this.bestiaryFilter === 'depths58'
                ? d58List
                : this.bestiaryFilter === 'heroes'
                  ? heroesList
                  : sortedAll;

      const filterBtns: { id: BestiaryFilter; label: string }[] = [
        { id: 'all', label: `ALL (${sortedAll.length})` },
        { id: 'bosses', label: `BOSSES (${bossesList.length})` },
        { id: 'anchors', label: `ANCHORS (${anchorsList.length})` },
        { id: 'depths14', label: `TIERS I–IV (${d14List.length})` },
        { id: 'depths58', label: `TIERS V–VIII (${d58List.length})` },
        { id: 'heroes', label: `HEROES (${heroesList.length})` },
      ];

      const bestiaryCardsHtml = shown
        .map((e) => {
          const roleMeta = BESTIARY_ROLE_META[e.role] ?? BESTIARY_ROLE_META.skirmisher;
          const borderCol = e.isBoss ? '#ff596c' : e.isHero ? '#78b8ff' : roleMeta.color;
          const bossSlain = e.isBoss && defeatedBosses.has(e.kind);
          const sprUrl = getBestiarySpriteDataUrl(e.kind);
          const tipKey = `codex:bestiary:${e.kind}`;
          floatingTooltip.register(tipKey, () => this.makeBestiaryTooltip(e, bossSlain));
          const badge = bossSlain
            ? '✓ SLAIN'
            : e.isBoss
              ? 'BOSS'
              : e.isHero
                ? 'HERO'
                : roleMeta.label.split(' ')[0];
          const searchText = `${e.name} ${e.kind} ${e.role} ${e.isBoss ? 'boss' : ''} ${e.isHero ? 'hero' : ''} ${roleMeta.tip} tier ${e.minFloor}`;
          return `
            <button
              type="button"
              class="grimoire-tile bestiary-tile ${e.isBoss ? 'is-boss' : ''}"
              data-ftip-key="${tipKey}"
              data-ftip-touch-inspect="true"
              data-search-text="${escapeAttr(searchText)}"
              style="--tile-col:${borderCol}"
            >
              <span class="gtile-badge ${bossSlain ? 'slain' : ''}">${badge}</span>
              <div class="gtile-sprite-box">
                ${sprUrl ? `<img class="pixel-icon-img gtile-sprite" src="${sprUrl}" alt="${escapeAttr(e.name)}" />` : ''}
              </div>
              <span class="gtile-name" style="color:${borderCol}">${e.name}</span>
              <span class="gtile-meta">HP ${e.hp} · SPD ${e.speed}</span>
            </button>`;
        })
        .join('');

      bodyHtml = `
        <div class="secrets-filter-row" role="group" aria-label="Filter Bestiary">
          ${filterBtns
            .map(
              (f) => `
            <button
              type="button"
              class="secrets-filter-btn ${this.bestiaryFilter === f.id ? 'active' : ''}"
              data-bestiary-filter="${f.id}"
            >${f.label}</button>`,
            )
            .join('')}
        </div>
        <div class="grimoire-tile-grid bestiary-tiles">${bestiaryCardsHtml}</div>
      `;
    } else {
      const stats = progression.getProfile().stats;
      const pct = totalCount > 0 ? Math.round((unlockedCount / totalCount) * 100) : 0;
      const sandboxOn = progression.isSandboxUnlockAll();
      const filteredDefs =
        this.secretsFilter === 'all'
          ? UNLOCK_DEFINITIONS
          : UNLOCK_DEFINITIONS.filter((u) => u.category === this.secretsFilter);

      const categoryButtons: { id: 'all' | UnlockCategory; label: string }[] = [
        { id: 'all', label: `ALL (${UNLOCK_DEFINITIONS.length})` },
        { id: 'depths', label: `TIERS (${UNLOCK_DEFINITIONS.filter((u) => u.category === 'depths').length})` },
        { id: 'victories', label: `WINS (${UNLOCK_DEFINITIONS.filter((u) => u.category === 'victories').length})` },
        { id: 'combat', label: `COMBAT (${UNLOCK_DEFINITIONS.filter((u) => u.category === 'combat').length})` },
        { id: 'mastery', label: `MASTERY (${UNLOCK_DEFINITIONS.filter((u) => u.category === 'mastery').length})` },
        { id: 'secrets', label: `SECRETS (${UNLOCK_DEFINITIONS.filter((u) => u.category === 'secrets').length})` },
      ];

      const rewardTypeLabels: Record<string, string> = {
        character: 'BEHOLDER',
        eye: 'EYE',
        lens: 'LENS',
        scroll: 'SCROLL',
        relic: 'RELIC',
      };

      const cardsHtml = filteredDefs
        .map((u) => {
          const isUnlocked = progression.isAchievementUnlocked(u.id);
          const tipKey = `codex:secret:${u.id}`;
          floatingTooltip.register(tipKey, () => this.makeSecretTooltip(u, isUnlocked));
          const searchText = `${u.name} ${u.rewardName} ${u.rewardType} ${u.conditionText} ${u.category}`;
          return `
            <button
              type="button"
              class="grimoire-tile secret-tile ${isUnlocked ? 'unlocked' : 'is-locked'}"
              data-ftip-key="${tipKey}"
              data-ftip-touch-inspect="true"
              data-search-text="${escapeAttr(searchText)}"
              style="--tile-col:${isUnlocked ? u.color : '#5a4e73'}"
            >
              <span class="gtile-badge ${isUnlocked ? 'slain' : ''}">${isUnlocked ? '★' : '🔒'} ${rewardTypeLabels[u.rewardType] ?? u.rewardType.toUpperCase()}</span>
              <span class="gtile-name" style="color:${isUnlocked ? u.color : '#b7acc9'}">${u.name}</span>
              <span class="gtile-meta">${u.rewardName}</span>
            </button>`;
        })
        .join('');

      bodyHtml = `
        <div class="secrets-summary-box compact">
          <div class="secrets-progress-head">
            <strong>SECRETS ${unlockedCount}/${totalCount} (${pct}%)</strong>
            ${sandboxOn ? '<span class="sandbox-active-badge">SANDBOX ON</span>' : ''}
            <div class="secrets-progress-track inline">
              <div class="secrets-progress-fill" style="width:${pct}%"></div>
            </div>
            <div class="secrets-mini-stats">
              <span>RUNS <b>${stats.runsStarted}</b></span>
              <span>WINS <b>${stats.runsWon}</b></span>
              <span>MAX <b>T${stats.deepestFloor}</b></span>
              <span>KILLS <b>${stats.totalKills}</b></span>
              <span>BOSS <b>${stats.bossesSlain}</b></span>
              <span>MARKS <b>${progression.getTotalCompletionMarksCount()}</b></span>
            </div>
          </div>
        </div>

        <div class="secrets-filter-row" role="group" aria-label="Filter Secrets by Category">
          ${categoryButtons
            .map(
              (c) => `
            <button
              type="button"
              class="secrets-filter-btn ${this.secretsFilter === c.id ? 'active' : ''}"
              data-secret-filter="${c.id}"
            >${c.label}</button>`,
            )
            .join('')}
        </div>

        <div class="grimoire-tile-grid secret-tiles">${cardsHtml}</div>
      `;
    }

    this.codexDialog.innerHTML = `
      <div class="dialog-shell codex-dialog-shell">
        <header class="dialog-header">
          <div>
            <h1 id="codex-dialog-title">ARCANE GRIMOIRE &amp; COMPENDIUM</h1>
            <p class="dialog-sub">Hover, Focus or Tap any tile to inspect full stats, synergies &amp; lore</p>
          </div>
          <form method="dialog">
            <button type="submit" class="rpg-btn" autofocus>CLOSE [ESC]</button>
          </form>
        </header>

        <nav class="codex-tabs" role="tablist" aria-label="Grimoire Categories">
          <button type="button" role="tab" aria-selected="${this.codexTab === 'eyes'}" class="codex-tab ${this.codexTab === 'eyes' ? 'active' : ''}" data-tab="eyes">EYES (${ALL_EYE_IDS.length})</button>
          <button type="button" role="tab" aria-selected="${this.codexTab === 'relics'}" class="codex-tab ${this.codexTab === 'relics' ? 'active' : ''}" data-tab="relics">RELICS (${RELICS.length})</button>
          <button type="button" role="tab" aria-selected="${this.codexTab === 'synergies'}" class="codex-tab ${this.codexTab === 'synergies' ? 'active' : ''}" data-tab="synergies">SYNERGIES (${SYNERGY_RULES.length})</button>
          <button type="button" role="tab" aria-selected="${this.codexTab === 'lenses'}" class="codex-tab ${this.codexTab === 'lenses' ? 'active' : ''}" data-tab="lenses">LENSES (${Object.keys(CENTRAL_LENSES).length}/${ALL_SCROLL_IDS.length})</button>
          <button type="button" role="tab" aria-selected="${this.codexTab === 'bestiary'}" class="codex-tab bestiary-tab-btn ${this.codexTab === 'bestiary' ? 'active' : ''}" data-tab="bestiary">BESTIARY (${allBestiaryEntries.length})</button>
          <button type="button" role="tab" aria-selected="${this.codexTab === 'secrets'}" class="codex-tab secrets-tab-btn ${this.codexTab === 'secrets' ? 'active' : ''}" data-tab="secrets">&#9733; SECRETS (${unlockedCount}/${totalCount})</button>
        </nav>

        <div class="codex-search-bar">
          <span class="codex-search-icon">FILTER</span>
          <input
            id="codex-search"
            class="codex-search-input"
            type="search"
            autocomplete="off"
            placeholder="Search Eyes, Relics, Synergies, Bestiary, Secrets..."
            value="${escapeAttr(this.codexSearchQuery)}"
            aria-label="Filter Grimoire Entries"
          />
          <span id="codex-search-count" class="codex-search-count"></span>
          <button type="button" id="codex-search-clear" class="rpg-btn tiny">CLEAR</button>
        </div>

        <div class="codex-body rpg-scroll">${bodyHtml}</div>

        <div class="modal-control-legend">
          <span><strong>HOVER / FOCUS / TAP</strong> INSPECT DETAILS</span>
          <span><strong>Y / &triangle;</strong> TOGGLE TOOLTIP</span>
          <span><strong>LB / RB</strong> SWITCH TAB</span>
          <span><strong>ESC / B</strong> CLOSE</span>
        </div>
      </div>
    `;

    const searchInput = this.codexDialog.querySelector<HTMLInputElement>('#codex-search');
    const searchCount = this.codexDialog.querySelector<HTMLElement>('#codex-search-count');
    const searchClear = this.codexDialog.querySelector<HTMLButtonElement>('#codex-search-clear');
    const applyCodexSearch = () => {
      const q = this.codexSearchQuery.trim().toLowerCase();
      const cards = Array.from(this.codexDialog.querySelectorAll<HTMLElement>('.codex-body .grimoire-tile'));
      let visible = 0;
      for (const card of cards) {
        const hay = `${card.dataset.searchText ?? ''} ${card.textContent ?? ''}`.toLowerCase();
        const matched = q.length === 0 || hay.includes(q);
        card.style.display = matched ? '' : 'none';
        if (matched) visible += 1;
      }
      if (searchCount) {
        searchCount.textContent = q.length > 0 ? `SHOWING ${visible} / ${cards.length}` : `${cards.length} ENTRIES`;
      }
      if (searchClear) {
        searchClear.disabled = q.length === 0;
      }
    };
    applyCodexSearch();

    searchInput?.addEventListener('input', () => {
      this.codexSearchQuery = searchInput.value;
      applyCodexSearch();
    });
    searchClear?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.codexSearchQuery = '';
      if (searchInput) {
        searchInput.value = '';
        searchInput.focus();
      }
      applyCodexSearch();
    });

    this.codexDialog.querySelectorAll<HTMLButtonElement>('.codex-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = btn.dataset.tab as CodexTab;
        if (next && next !== this.codexTab) {
          this.callbacks.onUiClick();
          this.codexTab = next;
          this.renderCodexContents();
        }
      });
    });

    this.codexDialog.querySelectorAll<HTMLButtonElement>('[data-bestiary-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = btn.dataset.bestiaryFilter as BestiaryFilter;
        if (next && next !== this.bestiaryFilter) {
          this.callbacks.onUiClick();
          this.bestiaryFilter = next;
          this.renderCodexContents();
        }
      });
    });

    this.codexDialog.querySelectorAll<HTMLButtonElement>('[data-secret-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = btn.dataset.secretFilter as 'all' | UnlockCategory;
        if (next && next !== this.secretsFilter) {
          this.callbacks.onUiClick();
          this.secretsFilter = next;
          this.renderCodexContents();
        }
      });
    });
  }

  // =========================================================================
  // 6. ILLUMINATED VICTORY / DEFEAT CHRONICLE SCREEN
  // =========================================================================
  showEndScreen(victory: boolean, player: PlayerState, floor: FloorData, kills: number, seedCode: string): void {
    this.closeAllModals();
    this.destroyTitleBeholder();
    this.destroyTitleScene();
    this.detachTitleKeys();
    this.clearStudioTimer();
    const variant = VARIANT_BY_ID[player.variantId];
    const eyesHtml = player.slots
      .filter((s): s is NonNullable<typeof s> => s !== null)
      .map((s) => {
        const d = EYE_DEFINITIONS[s.id];
        return `<span class="end-token" style="border-color:${d.color}"><img class="pixel-icon-img" src="${getEyeOrbDataUrl(s.id)}" alt="" width="20" height="20" />${d.tierNames[s.tier - 1]} (T${s.tier})</span>`;
      })
      .join('');

    this.root.innerHTML = `
      <div class="title-screen-overlay end-screen-overlay rpg-scroll">
        <section class="tome-frame end-tome">
          <div class="tome-rivet tl"></div>
          <div class="tome-rivet tr"></div>
          <div class="tome-rivet bl"></div>
          <div class="tome-rivet br"></div>

          <div class="title-eyebrow" style="color:${victory ? '#ffe066' : '#ff6b6b'}">
            ${victory ? 'THE THRONE OF THE FIRST EYE IS YOURS' : 'YOUR GAZE HAS FADED INTO DARKNESS'}
            ${floor.hardMode ? '<span class="hard-mode-badge">&#9819; HARD MODE (NG+)</span>' : ''}
          </div>
          <h1 class="game-title" style="color:${victory ? (floor.hardMode ? '#ff8c99' : '#fff0a6') : '#ff6b6b'}">
            ${victory ? (floor.hardMode ? 'ASCENDED TYRANT' : 'TYRANT ASCENDED') : 'BEHOLDER SLAIN'}
          </h1>
          ${
            victory && !floor.hardMode
              ? `<div class="end-hard-unlock-callout">&#9819; HARD MODE (NG+) IS NOW UNLOCKED FOR <strong>${variant.name}</strong>!</div>`
              : victory && floor.hardMode
                ? `<div class="end-hard-unlock-callout hard">&#9819; ASCENDED CROWN EARNED ON HARD MODE FOR <strong>${variant.name}</strong>!</div>`
                : ''
          }

          <div class="summary-stats">
            <div><span>BEHOLDER</span><strong style="color:${variant.accentColor}">${variant.name} (${variant.title})</strong></div>
            <div><span>DIFFICULTY</span><strong style="color:${floor.hardMode ? '#ff6b78' : '#e6dcc5'}">${floor.hardMode ? 'HARD MODE (NG+)' : 'NORMAL'}</strong></div>
            <div><span>SPIRE TIER REACHED</span><strong>Tier ${floor.level} &mdash; ${floor.biomeName}</strong></div>
            <div><span>FOES VANQUISHED</span><strong>${kills}</strong></div>
            <div><span>RUN SEED</span><strong>${seedCode}</strong></div>
            <div><span>SYNERGIES / RELICS</span><strong>${player.synergies.length} Synergies &middot; ${player.relicIds.length} Relics</strong></div>
          </div>

          ${eyesHtml ? `<div class="end-eyes-row">${eyesHtml}</div>` : ''}

          <div class="btn-row">
            ${victory ? `<button id="btn-replay-ending" type="button" class="rpg-btn lg" style="border-color:${variant.accentColor};color:${variant.accentColor}">&#9733; REPLAY ENDING</button>` : ''}
            <button id="btn-new-run" type="button" class="rpg-btn primary lg">NEW ${floor.hardMode ? 'HARD ' : 'RANDOM '}RUN</button>
            <button id="btn-retry-seed" type="button" class="rpg-btn lg">RETRY ${seedCode}</button>
            <button id="btn-change-variant" type="button" class="rpg-btn lg">MAIN MENU</button>
          </div>
        </section>
      </div>
    `;
    const replayEndingBtn = this.root.querySelector<HTMLButtonElement>('#btn-replay-ending');
    const newBtn = this.root.querySelector<HTMLButtonElement>('#btn-new-run');
    const retryBtn = this.root.querySelector<HTMLButtonElement>('#btn-retry-seed');
    const changeBtn = this.root.querySelector<HTMLButtonElement>('#btn-change-variant');
    newBtn?.focus();
    replayEndingBtn?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.callbacks.onWatchEnding(player.variantId, Boolean(floor.hardMode));
    });
    newBtn?.addEventListener('click', () => this.callbacks.onStartRun(undefined, player.variantId, false, Boolean(floor.hardMode)));
    retryBtn?.addEventListener('click', () => this.callbacks.onStartRun(seedCode, player.variantId, false, Boolean(floor.hardMode)));
    changeBtn?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.showTitleScreen(undefined, player.variantId, 'main');
    });
  }

  // =========================================================================
  // 7. SOUNDTRACK STUDIO / AUDITION PLAYER (?showcase=music or Main Menu tag)
  // =========================================================================
  showMusicStudio(initialTrack: MusicTrackId = 'title'): void {
    this.closeAllModals();
    this.destroyTitleBeholder();
    this.destroyTitleScene();
    this.detachTitleKeys();
    this.clearStudioTimer();

    let selectedTrack: MusicTrackId = initialTrack;
    let combatMode = false;

    const formatClock = (sec: number): string => {
      const s = Math.max(0, Math.floor(sec));
      const m = Math.floor(s / 60);
      const r = s % 60;
      return `${m}:${r < 10 ? '0' : ''}${r}`;
    };

    this.root.innerHTML = `
      <div class="title-screen-overlay rpg-scroll">
        <canvas id="title-scene-canvas" width="320" height="180" aria-hidden="true"></canvas>
        <div class="mm-scrim char-select-scrim"></div>
        <div id="studio-host" class="studio-wrap"></div>
      </div>
    `;

    const sceneCanvas = this.root.querySelector<HTMLCanvasElement>('#title-scene-canvas');
    if (sceneCanvas) {
      this.titleScene = new FullscreenTitleScene(sceneCanvas, this.selectedVariant, false);
    }

    const host = this.root.querySelector<HTMLElement>('#studio-host')!;

    const renderStudio = () => {
      const info = this.callbacks.getMusicPlaybackInfo();
      const sections = this.callbacks.getComposedSections(selectedTrack);
      const isComposed = this.callbacks.isComposedTrack(selectedTrack);
      const composedCount = ALL_MUSIC_TRACK_IDS.filter((id) => this.callbacks.isComposedTrack(id)).length;

      const trackRows = ALL_MUSIC_TRACK_IDS.map((id, idx) => {
        const composed = this.callbacks.isComposedTrack(id);
        const active = id === selectedTrack;
        return `
          <button
            type="button"
            class="studio-track-item ${active ? 'active' : ''} ${composed ? 'is-composed' : ''}"
            data-track="${id}"
          >
            <span class="studio-track-num">${String(idx + 1).padStart(2, '0')}</span>
            <span class="studio-track-meta">
              <strong>${TRACK_TITLES[id]}</strong>
              <small>${TRACK_ROLES[id]}</small>
            </span>
            <span class="studio-badge ${composed ? 'new' : 'wip'}">${composed ? 'COMPOSED' : 'PLACEHOLDER'}</span>
          </button>
        `;
      }).join('');

      const sectionButtons =
        sections.length > 0
          ? sections
              .map(
                (sec, idx) => `
              <button
                type="button"
                class="studio-sec-btn ${info.trackId === selectedTrack && info.sectionIndex === idx ? 'active' : ''}"
                data-sec-idx="${idx}"
              >
                <span class="studio-sec-name">${sec.label}</span>
                <span class="studio-sec-bars">BARS ${sec.startBar}&ndash;${sec.startBar + sec.bars - 1}</span>
              </button>
            `,
              )
              .join('')
          : `<p class="studio-wip-note">This track is still using its legacy placeholder loop. Select <strong>01. GAZE OF THE ABYSS</strong> to audition the new multi-section studio composition!</p>`;

      host.innerHTML = `
        <section class="tome-frame studio-frame">
          <div class="tome-rivet tl"></div>
          <div class="tome-rivet tr"></div>
          <div class="tome-rivet bl"></div>
          <div class="tome-rivet br"></div>

          <header class="studio-header">
            <div>
              <div class="section-kicker">EYE DESTROYER &middot; PROCEDURAL SOUNDTRACK (${composedCount}/${ALL_MUSIC_TRACK_IDS.length} OVERHAULED)</div>
              <h1>SOUNDTRACK STUDIO</h1>
            </div>
            <div class="header-btn-group">
              <button id="studio-btn-back" type="button" class="rpg-btn sm">&larr; MAIN MENU</button>
            </div>
          </header>

          <div class="studio-grid">
            <aside class="studio-list-col rpg-scroll" aria-label="Track List">
              ${trackRows}
            </aside>

            <div class="studio-deck-col">
              <div class="studio-now-card">
                <div class="studio-now-top">
                  <div>
                    <div class="studio-now-role">${TRACK_ROLES[selectedTrack]}</div>
                    <h2 id="studio-track-title">${TRACK_TITLES[selectedTrack]}</h2>
                    <p id="studio-track-sub" class="studio-now-sub">${info.trackId === selectedTrack ? info.subtitle : isComposed ? 'Studio Multi-Section Composition' : 'Legacy Placeholder Loop (Pending Overhaul)'}</p>
                  </div>
                  <div class="studio-pills">
                    <span id="studio-bpm-pill" class="studio-pill">${info.bpm} BPM</span>
                    <span class="studio-badge ${isComposed ? 'new' : 'wip'}">${isComposed ? 'SEAMLESS LOOP' : 'PLACEHOLDER'}</span>
                  </div>
                </div>

                <div class="studio-meter-box">
                  <div class="studio-meter-row">
                    <span id="studio-section-label" class="studio-live-sec">${info.sectionLabel}</span>
                    <span id="studio-bar-label" class="studio-live-bar">BAR ${info.currentBar} / ${info.totalBars} &middot; ${formatClock(info.elapsedSec)} / ${formatClock(info.totalSec)}</span>
                  </div>
                  <div class="studio-progress-track">
                    <div id="studio-progress-fill" class="studio-progress-fill" style="width:${Math.min(100, (info.elapsedSec / Math.max(0.1, info.totalSec)) * 100).toFixed(1)}%"></div>
                  </div>
                  <div class="studio-status-line">
                    <span id="studio-state-dot" class="studio-dot ${info.isPlaying ? 'live' : ''}"></span>
                    <span id="studio-state-text">${info.isPlaying ? 'PLAYING LIVE VIA WEB AUDIO SYNTH' : 'CLICK PLAY OR ANY MOVEMENT TO START AUDIO'}</span>
                  </div>
                </div>

                <div class="studio-transport">
                  <button id="studio-btn-play" type="button" class="rpg-btn primary">
                    ${info.isPlaying ? '&#10074;&#10074; PAUSE' : '&#9654; PLAY TRACK'}
                  </button>
                  <button id="studio-btn-restart" type="button" class="rpg-btn">&#8634; RESTART</button>
                  <button id="studio-btn-intensity" type="button" class="rpg-btn ${combatMode ? 'active-toggle' : ''}">
                    INTENSITY: ${combatMode ? 'COMBAT' : 'CALM'}
                  </button>
                </div>
              </div>

              <div class="studio-sections-card">
                <div class="section-kicker">JUMP TO MOVEMENT (TEST ARRANGEMENT &amp; SEAMLESS LOOP)</div>
                <div class="studio-sections-grid">
                  ${sectionButtons}
                </div>
              </div>
            </div>
          </div>
        </section>
      `;

      host.querySelector<HTMLButtonElement>('#studio-btn-back')?.addEventListener('click', () => {
        this.callbacks.onUiClick();
        this.callbacks.onReturnToTitle();
      });

      host.querySelectorAll<HTMLButtonElement>('.studio-track-item').forEach((btn) => {
        btn.addEventListener('click', () => {
          const next = btn.dataset.track as MusicTrackId;
          if (!next) return;
          selectedTrack = next;
          this.callbacks.onStudioSelectTrack(selectedTrack, combatMode);
          renderStudio();
        });
      });

      host.querySelector<HTMLButtonElement>('#studio-btn-play')?.addEventListener('click', () => {
        const cur = this.callbacks.getMusicPlaybackInfo();
        if (!cur.isPlaying) {
          this.callbacks.onStudioSelectTrack(selectedTrack, combatMode);
        } else {
          this.callbacks.onStudioTogglePlay();
        }
        renderStudio();
      });

      host.querySelector<HTMLButtonElement>('#studio-btn-restart')?.addEventListener('click', () => {
        this.callbacks.onStudioSelectTrack(selectedTrack, combatMode);
        this.callbacks.onStudioRestart();
        renderStudio();
      });

      host.querySelector<HTMLButtonElement>('#studio-btn-intensity')?.addEventListener('click', () => {
        combatMode = !combatMode;
        this.callbacks.onStudioSelectTrack(selectedTrack, combatMode);
        renderStudio();
      });

      host.querySelectorAll<HTMLButtonElement>('.studio-sec-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const secIdx = Number(btn.dataset.secIdx);
          if (!Number.isFinite(secIdx)) return;
          this.callbacks.onStudioSelectTrack(selectedTrack, combatMode);
          this.callbacks.onStudioJumpSection(secIdx);
          syncLiveReadout();
        });
      });
    };

    const syncLiveReadout = () => {
      const info = this.callbacks.getMusicPlaybackInfo();
      const secEl = host.querySelector<HTMLElement>('#studio-section-label');
      const barEl = host.querySelector<HTMLElement>('#studio-bar-label');
      const fillEl = host.querySelector<HTMLElement>('#studio-progress-fill');
      const dotEl = host.querySelector<HTMLElement>('#studio-state-dot');
      const stateEl = host.querySelector<HTMLElement>('#studio-state-text');
      const playBtn = host.querySelector<HTMLButtonElement>('#studio-btn-play');
      const bpmEl = host.querySelector<HTMLElement>('#studio-bpm-pill');

      if (secEl) secEl.textContent = info.sectionLabel;
      if (barEl) {
        barEl.textContent = `BAR ${info.currentBar} / ${info.totalBars} · ${formatClock(info.elapsedSec)} / ${formatClock(info.totalSec)}`;
      }
      if (fillEl) {
        const pct = Math.min(100, (info.elapsedSec / Math.max(0.1, info.totalSec)) * 100);
        fillEl.style.width = `${pct.toFixed(1)}%`;
      }
      if (bpmEl) bpmEl.textContent = `${info.bpm} BPM`;
      if (dotEl) dotEl.classList.toggle('live', info.isPlaying);
      if (stateEl) {
        stateEl.textContent = info.isPlaying
          ? 'PLAYING LIVE VIA WEB AUDIO SYNTH'
          : 'CLICK PLAY OR ANY MOVEMENT TO START AUDIO';
      }
      if (playBtn) {
        playBtn.innerHTML = info.isPlaying ? '&#10074;&#10074; PAUSE' : '&#9654; PLAY TRACK';
      }

      host.querySelectorAll<HTMLButtonElement>('.studio-sec-btn').forEach((btn) => {
        const idx = Number(btn.dataset.secIdx);
        btn.classList.toggle('active', info.trackId === selectedTrack && info.sectionIndex === idx);
      });
    };

    renderStudio();
    this.studioTimer = window.setInterval(syncLiveReadout, 110);
  }

  /**
   * Opens the interactive 8-Socket Eye Swap Selector when all 8 eye sockets are filled
   * and the player presses [E] on a non-fusing Eye Pedestal.
   */
  openEyeSwapModal(
    player: PlayerState,
    pedestal: Pedestal,
    onConfirmSlot: (slotIndex: number) => void,
  ): void {
    this.closeAllModals();
    const incomingEyeId = pedestal.itemId as EyeId;
    const incomingTier = pedestal.storedTier ?? 1;
    const incomingDef = EYE_DEFINITIONS[incomingEyeId];

    // Pre-select the lowest-tier socket (and among ties, one that loses the fewest synergies)
    let selectedSlot = 0;
    let bestScore = Infinity;
    for (let i = 0; i < 8; i++) {
      const eq = player.slots[i];
      const tier = eq?.tier ?? 1;
      const preview = previewEyeSwapSynergies(player, i, incomingEyeId);
      const score = tier * 10 + preview.lost.length * 4 - preview.gained.length * 3;
      if (score < bestScore) {
        bestScore = score;
        selectedSlot = i;
      }
    }

    const effPrice = pedestal.priceTeeth ? getEffectiveShopPrice(player, pedestal.priceTeeth) : undefined;
    const pactToothCost = pedestal.priceHearts ? pedestal.priceHearts * 5 : 0;
    const costBadge = effPrice
      ? `<span class="swap-cost-pill gold">SHOP COST: ${effPrice} TEETH</span>`
      : pedestal.priceHearts
        ? player.greedScale && player.teeth >= pactToothCost
          ? `<span class="swap-cost-pill gold">PACT COST: ${pactToothCost} TEETH</span>`
          : `<span class="swap-cost-pill pact">PACT COST: -${formatHalfHearts(pedestal.priceHearts)} MAX HEART</span>`
        : `<span class="swap-cost-pill free">PEDESTAL SWAP · REPLACED EYE DROPS HERE</span>`;

    const renderSwapBody = () => {
      const targetEye = player.slots[selectedSlot];
      const targetDef = targetEye ? EYE_DEFINITIONS[targetEye.id] : null;
      const preview = previewEyeSwapSynergies(player, selectedSlot, incomingEyeId);

      const slotsHtml = player.slots
        .map((eq, idx) => {
          const def = eq ? EYE_DEFINITIONS[eq.id] : null;
          const slotPreview = previewEyeSwapSynergies(player, idx, incomingEyeId);
          const netSyn = slotPreview.gained.length - slotPreview.lost.length;
          const synBadge =
            netSyn > 0
              ? `<span class="swap-syn-delta gain">+${netSyn} SYN</span>`
              : netSyn < 0
                ? `<span class="swap-syn-delta loss">${netSyn} SYN</span>`
                : `<span class="swap-syn-delta flat">0 SYN</span>`;
          const isSel = idx === selectedSlot;
          return `
            <button
              type="button"
              class="swap-slot-card ${isSel ? 'selected' : ''}"
              data-swap-slot="${idx}"
              style="--slot-col:${def?.color ?? '#8b7fa8'}"
            >
              <div class="swap-slot-top">
                <span class="swap-slot-num">[${idx + 1}] ${SLOT_NAMES[idx]}</span>
                ${synBadge}
              </div>
              <div class="swap-slot-main">
                ${def ? `<img class="swap-slot-icon" src="${getEyeOrbDataUrl(def.id)}" alt="" />` : ''}
                <div class="swap-slot-meta">
                  <div class="swap-slot-name">${def ? (eq!.tier >= 2 ? def.tierNames[eq!.tier - 1] : def.name) : 'Empty'}</div>
                  <div class="swap-slot-sub">
                    ${def ? `<strong class="tier-tag t${eq!.tier}">T${eq!.tier}</strong> <span class="swap-slot-arch">${def.archetype}</span>` : 'OPEN'}
                  </div>
                </div>
              </div>
            </button>
          `;
        })
        .join('');

      const gainedHtml =
        preview.gained.length > 0
          ? preview.gained
              .map(
                (s) => `
              <div class="swap-syn-item gain">
                <strong>+ ${s.name}</strong>
                <span>${s.description}</span>
              </div>`,
              )
              .join('')
          : '';
      const lostHtml =
        preview.lost.length > 0
          ? preview.lost
              .map(
                (s) => `
              <div class="swap-syn-item loss">
                <strong>- ${s.name}</strong>
                <span>Breaks current adjacency synergy</span>
              </div>`,
              )
              .join('')
          : '';
      const noDiffHtml =
        preview.gained.length === 0 && preview.lost.length === 0
          ? `<div class="swap-syn-empty">No synergy changes on this socket (${preview.kept.length} active ${preview.kept.length === 1 ? 'synergy' : 'synergies'} preserved).</div>`
          : '';

      this.eyeSwapDialog.innerHTML = `
        <div class="rpg-modal-head">
          <div>
            <h2 id="eye-swap-dialog-title" class="rpg-modal-title">ALL 8 SOCKETS FULL — CHOOSE AN EYE TO REPLACE</h2>
            <div class="rpg-modal-sub">CLICK A SOCKET OR PRESS [1–8] · PRESS [ENTER] TO CONFIRM · [ESC] TO CANCEL</div>
          </div>
          <button type="button" class="rpg-close-btn" id="eye-swap-close-btn" aria-label="Cancel Swap">&times;</button>
        </div>

        <div class="swap-incoming-banner" style="--inc-col:${incomingDef.color}">
          <img class="swap-incoming-icon" src="${getEyeOrbDataUrl(incomingEyeId)}" alt="" />
          <div class="swap-incoming-info">
            <div class="swap-incoming-row">
              <span class="swap-incoming-label">INCOMING EYE</span>
              <span class="swap-arch-pill">${incomingDef.archetype}</span>
              <span class="tier-tag t${incomingTier}">TIER ${incomingTier}</span>
              ${costBadge}
            </div>
            <div class="swap-incoming-name">${incomingTier >= 2 ? incomingDef.tierNames[incomingTier - 1] : incomingDef.name}</div>
            <p class="swap-incoming-desc">${incomingDef.description}</p>
          </div>
        </div>

        <div class="swap-workspace">
          <div class="swap-slots-grid">
            ${slotsHtml}
          </div>

          <aside class="swap-preview-panel">
            <div class="swap-compare-box">
              <div class="swap-compare-title">REPLACEMENT PREVIEW · SLOT ${selectedSlot + 1} (${SLOT_NAMES[selectedSlot]})</div>
              <div class="swap-compare-versus">
                <div class="swap-vs-item old">
                  ${targetDef ? `<img src="${getEyeOrbDataUrl(targetDef.id)}" alt="" />` : ''}
                  <div>
                    <div class="swap-vs-kicker">DROPPED TO PEDESTAL</div>
                    <div class="swap-vs-name">${targetDef ? (targetEye!.tier >= 2 ? targetDef.tierNames[targetEye!.tier - 1] : targetDef.name) : 'None'}</div>
                    <div class="swap-vs-tier">${targetEye ? `TIER ${targetEye.tier} PRESERVED` : ''}</div>
                  </div>
                </div>
                <div class="swap-vs-arrow">→</div>
                <div class="swap-vs-item new" style="--inc-col:${incomingDef.color}">
                  <img src="${getEyeOrbDataUrl(incomingEyeId)}" alt="" />
                  <div>
                    <div class="swap-vs-kicker">GRAFTED INTO SOCKET ${selectedSlot + 1}</div>
                    <div class="swap-vs-name">${incomingTier >= 2 ? incomingDef.tierNames[incomingTier - 1] : incomingDef.name}</div>
                    <div class="swap-vs-tier">TIER ${incomingTier} · ${incomingDef.archetype}</div>
                  </div>
                </div>
              </div>
            </div>

            <div class="swap-synergy-box">
              <div class="swap-compare-title">SYNERGY IMPACT (${preview.kept.length + preview.gained.length} TOTAL AFTER SWAP)</div>
              ${gainedHtml}
              ${lostHtml}
              ${noDiffHtml}
            </div>

            <div class="swap-actions-row">
              <button type="button" class="rpg-btn primary swap-confirm-btn" id="eye-swap-confirm-btn">
                SWAP INTO SLOT ${selectedSlot + 1} [ENTER]
              </button>
              <button type="button" class="rpg-btn secondary" id="eye-swap-cancel-btn">
                CANCEL [ESC]
              </button>
            </div>
          </aside>
        </div>
      `;

      this.eyeSwapDialog.querySelectorAll<HTMLButtonElement>('[data-swap-slot]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.swapSlot);
          if (!Number.isFinite(idx) || idx < 0 || idx > 7) return;
          this.callbacks.onUiClick();
          selectedSlot = idx;
          renderSwapBody();
        });
      });

      this.eyeSwapDialog.querySelector<HTMLButtonElement>('#eye-swap-confirm-btn')?.addEventListener('click', () => {
        const chosen = selectedSlot;
        void this.closeTopLayer(this.eyeSwapDialog).then(() => {
          onConfirmSlot(chosen);
        });
      });

      this.eyeSwapDialog.querySelector<HTMLButtonElement>('#eye-swap-cancel-btn')?.addEventListener('click', () => {
        this.callbacks.onUiClick();
        void this.closeTopLayer(this.eyeSwapDialog);
      });

      this.eyeSwapDialog.querySelector<HTMLButtonElement>('#eye-swap-close-btn')?.addEventListener('click', () => {
        this.callbacks.onUiClick();
        void this.closeTopLayer(this.eyeSwapDialog);
      });
    };

    if (this.eyeSwapKeyHandler) {
      window.removeEventListener('keydown', this.eyeSwapKeyHandler);
    }
    this.eyeSwapKeyHandler = (e: KeyboardEvent) => {
      if (!this.eyeSwapDialog.open) return;
      if (e.key >= '1' && e.key <= '8') {
        e.preventDefault();
        selectedSlot = Number(e.key) - 1;
        this.callbacks.onUiClick();
        renderSwapBody();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const chosen = selectedSlot;
        void this.closeTopLayer(this.eyeSwapDialog).then(() => {
          onConfirmSlot(chosen);
        });
      }
    };
    window.addEventListener('keydown', this.eyeSwapKeyHandler);

    renderSwapBody();
    this.eyeSwapDialog.showModal();
  }

  /**
   * Opens the interactive 8-Socket Reroll Crucible Selector when the player uses [E] on the Reroll Altar.
   * Lets the player choose the exact Eye Stalk to transmute (showing synergy risks & preserving Tier!).
   */
  openAltarRerollModal(
    player: PlayerState,
    machine: AltarMachine,
    onConfirmSlot: (slotIndex: number) => void,
  ): void {
    this.closeAllModals();
    const cost = machine.costTeeth ?? 7;
    const filledSlots = player.slots
      .map((eq, idx) => (eq ? idx : -1))
      .filter((idx) => idx !== -1);
    if (filledSlots.length === 0) return;

    // Pre-select a non-synergized lowest-tier eye if one exists so players don't default onto their core synergy!
    let selectedSlot = filledSlots[0];
    let bestScore = Infinity;
    for (const idx of filledSlots) {
      const eq = player.slots[idx]!;
      const brokenCount = player.synergies.filter((s) => s.slotA === idx || s.slotB === idx).length;
      const score = brokenCount * 20 + eq.tier * 5;
      if (score < bestScore) {
        bestScore = score;
        selectedSlot = idx;
      }
    }

    const renderRerollBody = () => {
      const targetEye = player.slots[selectedSlot];
      const targetDef = targetEye ? EYE_DEFINITIONS[targetEye.id] : null;
      const affectedSyns = player.synergies.filter((s) => s.slotA === selectedSlot || s.slotB === selectedSlot);

      const slotsHtml = player.slots
        .map((eq, idx) => {
          const def = eq ? EYE_DEFINITIONS[eq.id] : null;
          const synCount = eq ? player.synergies.filter((s) => s.slotA === idx || s.slotB === idx).length : 0;
          const badge = !eq
            ? `<span class="swap-syn-delta flat">EMPTY</span>`
            : synCount > 0
              ? `<span class="swap-syn-delta loss">-${synCount} SYN</span>`
              : `<span class="swap-syn-delta gain">SAFE</span>`;
          const isSel = idx === selectedSlot;
          return `
            <button
              type="button"
              class="swap-slot-card ${isSel ? 'selected' : ''} ${!eq ? 'is-empty-disabled' : ''}"
              data-reroll-slot="${idx}"
              style="--slot-col:${def?.color ?? '#5a506e'};${!eq ? 'opacity:0.42;cursor:not-allowed;' : ''}"
              ${!eq ? 'disabled' : ''}
            >
              <div class="swap-slot-top">
                <span class="swap-slot-num">[${idx + 1}] ${SLOT_NAMES[idx]}</span>
                ${badge}
              </div>
              <div class="swap-slot-main">
                ${def ? `<img class="swap-slot-icon" src="${getEyeOrbDataUrl(def.id)}" alt="" />` : ''}
                <div class="swap-slot-meta">
                  <div class="swap-slot-name">${def ? (eq!.tier >= 2 ? def.tierNames[eq!.tier - 1] : def.name) : 'Empty Socket'}</div>
                  <div class="swap-slot-sub">
                    ${def ? `<strong class="tier-tag t${eq!.tier}">T${eq!.tier}</strong> <span class="swap-slot-arch">${def.archetype}</span>` : 'NO EYE'}
                  </div>
                </div>
              </div>
            </button>
          `;
        })
        .join('');

      const synImpactHtml =
        affectedSyns.length > 0
          ? affectedSyns
              .map(
                (s) => `
              <div class="swap-syn-item loss">
                <strong>- ${s.name}</strong>
                <span>Stalk ${selectedSlot + 1} currently anchors this active synergy</span>
              </div>`,
              )
              .join('')
          : `<div class="swap-syn-empty">Safe choice &mdash; transmuting Stalk ${selectedSlot + 1} will not break any active synergy!</div>`;

      this.eyeSwapDialog.innerHTML = `
        <div class="rpg-modal-head">
          <div>
            <h2 id="eye-swap-dialog-title" class="rpg-modal-title">REROLL CRUCIBLE &mdash; CHOOSE AN EYE TO TRANSMUTE</h2>
            <div class="rpg-modal-sub">CLICK AN OCCUPIED SOCKET OR PRESS [1&ndash;8] &middot; PRESS [ENTER] TO REFORGE &middot; [ESC] TO CANCEL</div>
          </div>
          <button type="button" class="rpg-close-btn" id="reroll-close-btn" aria-label="Cancel Reroll">&times;</button>
        </div>

        <div class="swap-incoming-banner" style="--inc-col:#c77dff">
          <div class="swap-incoming-info">
            <div class="swap-incoming-row">
              <span class="swap-incoming-label">ALTAR OF GRAFTING</span>
              <span class="swap-cost-pill gold">COST: ${cost} TEETH (CARRIED: ${player.teeth}T)</span>
              <span class="swap-cost-pill free">${machine.usesLeft} ${machine.usesLeft === 1 ? 'USE' : 'USES'} LEFT &middot; TIER PRESERVED</span>
            </div>
            <div class="swap-incoming-name" style="color:#e6b8ff">Transmute Chosen Stalk into a New Eye</div>
            <p class="swap-incoming-desc">Reforges your chosen Eye Stalk into a guaranteed different unlocked Eye while keeping its current Tier (T1/T2/T3) intact.</p>
          </div>
        </div>

        <div class="swap-workspace">
          <div class="swap-slots-grid">
            ${slotsHtml}
          </div>

          <aside class="swap-preview-panel">
            <div class="swap-compare-box">
              <div class="swap-compare-title">TRANSMUTATION TARGET &middot; STALK ${selectedSlot + 1} (${SLOT_NAMES[selectedSlot]})</div>
              <div class="swap-compare-versus">
                <div class="swap-vs-item old">
                  ${targetDef ? `<img src="${getEyeOrbDataUrl(targetDef.id)}" alt="" />` : ''}
                  <div>
                    <div class="swap-vs-kicker">REFORGING EYE</div>
                    <div class="swap-vs-name">${targetDef ? (targetEye!.tier >= 2 ? targetDef.tierNames[targetEye!.tier - 1] : targetDef.name) : 'None'}</div>
                    <div class="swap-vs-tier">${targetEye ? `TIER ${targetEye.tier} &middot; ${targetDef?.archetype ?? ''}` : ''}</div>
                  </div>
                </div>
                <div class="swap-vs-arrow">&rarr;</div>
                <div class="swap-vs-item new" style="--inc-col:#c77dff">
                  <div>
                    <div class="swap-vs-kicker">RANDOM NEW EYE</div>
                    <div class="swap-vs-name" style="color:#e6b8ff">Unseen Eye Stalk</div>
                    <div class="swap-vs-tier">${targetEye ? `KEEPS TIER ${targetEye.tier}` : ''}</div>
                  </div>
                </div>
              </div>
            </div>

            <div class="swap-synergy-box">
              <div class="swap-compare-title">SYNERGY CHECK</div>
              ${synImpactHtml}
            </div>

            <div class="swap-actions-row">
              <button type="button" class="rpg-btn primary swap-confirm-btn" id="reroll-confirm-btn">
                TRANSMUTE STALK ${selectedSlot + 1} (${cost}T) [ENTER]
              </button>
              <button type="button" class="rpg-btn secondary" id="reroll-cancel-btn">
                CANCEL [ESC]
              </button>
            </div>
          </aside>
        </div>
      `;

      this.eyeSwapDialog.querySelectorAll<HTMLButtonElement>('[data-reroll-slot]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.rerollSlot);
          if (!Number.isFinite(idx) || idx < 0 || idx > 7 || !player.slots[idx]) return;
          this.callbacks.onUiClick();
          selectedSlot = idx;
          renderRerollBody();
        });
      });

      this.eyeSwapDialog.querySelector<HTMLButtonElement>('#reroll-confirm-btn')?.addEventListener('click', () => {
        const chosen = selectedSlot;
        void this.closeTopLayer(this.eyeSwapDialog).then(() => {
          onConfirmSlot(chosen);
        });
      });

      this.eyeSwapDialog.querySelector<HTMLButtonElement>('#reroll-cancel-btn')?.addEventListener('click', () => {
        this.callbacks.onUiClick();
        void this.closeTopLayer(this.eyeSwapDialog);
      });

      this.eyeSwapDialog.querySelector<HTMLButtonElement>('#reroll-close-btn')?.addEventListener('click', () => {
        this.callbacks.onUiClick();
        void this.closeTopLayer(this.eyeSwapDialog);
      });
    };

    if (this.eyeSwapKeyHandler) {
      window.removeEventListener('keydown', this.eyeSwapKeyHandler);
    }
    this.eyeSwapKeyHandler = (e: KeyboardEvent) => {
      if (!this.eyeSwapDialog.open) return;
      if (e.key >= '1' && e.key <= '8') {
        const idx = Number(e.key) - 1;
        if (player.slots[idx]) {
          e.preventDefault();
          selectedSlot = idx;
          this.callbacks.onUiClick();
          renderRerollBody();
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const chosen = selectedSlot;
        void this.closeTopLayer(this.eyeSwapDialog).then(() => {
          onConfirmSlot(chosen);
        });
      }
    };
    window.addEventListener('keydown', this.eyeSwapKeyHandler);

    renderRerollBody();
    this.eyeSwapDialog.showModal();
  }

  /**
   * Opens the illustrated Underdark NPC RPG Dialogue Modal when pressing [E] near an NPC.
   * Displays personalized Beholder greetings, Tier Boss tactical advice, and rotating Black Loch lore!
   */
  openNpcDialogue(
    npc: RoomNpc,
    player: PlayerState,
    floor: FloorData,
    onCloseSave?: () => void,
  ): void {
    this.closeAllModals();
    const def = UNDERDARK_NPCS[npc.id];
    if (!def) return;

    const portraitUrl = getNpcPortraitDataUrl(npc.id);
    const totalPages = 2 + def.banterLines.length;
    let currentLineIdx = npc.spokeCount;
    npc.spokeCount += 1;

    const renderDialogue = () => {
      const { text, tag } = getNpcDialogueLine(npc.id, player.variantId, floor.level, currentLineIdx);
      const displayPage = (currentLineIdx % totalPages) + 1;
      const nextHint =
        currentLineIdx === 0
          ? `NEXT: TIER ${floor.level} BOSS HINT [E]`
          : currentLineIdx === 1
            ? 'NEXT: BLACK LOCH LORE [E]'
            : 'NEXT LINE [E / SPACE]';

      this.npcDialog.innerHTML = `
        <div class="npc-dialog-shell" style="--npc-col:${def.accentColor}">
          <div class="tome-rivet tl"></div>
          <div class="tome-rivet tr"></div>
          <div class="tome-rivet bl"></div>
          <div class="tome-rivet br"></div>

          <header class="npc-dialog-head">
            <div class="npc-portrait-frame">
              <img class="pixel-icon-img npc-portrait-img" src="${portraitUrl}" alt="${escapeAttr(def.name)}" width="96" height="96" />
            </div>
            <div class="npc-header-meta">
              <div class="npc-badge-row">
                <span class="npc-species-pill">${def.species}</span>
                <span class="npc-topic-pill">${tag}</span>
                <span class="npc-page-pill">${displayPage} / ${totalPages}</span>
              </div>
              <h2 id="npc-dialog-title" class="npc-name">${def.name}</h2>
              <div class="npc-title">${def.title}</div>
            </div>
            <button type="button" class="rpg-close-btn" id="npc-close-x" aria-label="Close Dialogue">&times;</button>
          </header>

          <blockquote class="npc-speech-box">
            <p class="npc-speech-text">&ldquo;${text}&rdquo;</p>
          </blockquote>

          <footer class="npc-dialog-footer">
            <button type="button" class="rpg-btn primary" id="npc-next-btn" autofocus>
              ${nextHint}
            </button>
            <button type="button" class="rpg-btn" id="npc-leave-btn">
              LEAVE [ESC]
            </button>
          </footer>
        </div>
      `;

      this.npcDialog.querySelector<HTMLButtonElement>('#npc-next-btn')?.addEventListener('click', () => {
        this.callbacks.onUiClick();
        currentLineIdx = npc.spokeCount;
        npc.spokeCount += 1;
        renderDialogue();
      });

      const closeModal = () => {
        this.callbacks.onUiClick();
        void this.closeTopLayer(this.npcDialog);
      };

      this.npcDialog.querySelector<HTMLButtonElement>('#npc-leave-btn')?.addEventListener('click', closeModal);
      this.npcDialog.querySelector<HTMLButtonElement>('#npc-close-x')?.addEventListener('click', closeModal);
    };

    if (this.npcKeyHandler) {
      window.removeEventListener('keydown', this.npcKeyHandler);
    }
    this.npcKeyHandler = (e: KeyboardEvent) => {
      if (!this.npcDialog.open || e.repeat) return;
      if (e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter') {
        if (document.activeElement?.id === 'npc-leave-btn' || document.activeElement?.id === 'npc-close-x') {
          return;
        }
        e.preventDefault();
        this.callbacks.onUiClick();
        currentLineIdx = npc.spokeCount;
        npc.spokeCount += 1;
        renderDialogue();
      }
    };
    window.addEventListener('keydown', this.npcKeyHandler);

    const onDialogClose = () => {
      if (this.npcKeyHandler) {
        window.removeEventListener('keydown', this.npcKeyHandler);
        this.npcKeyHandler = null;
      }
      onCloseSave?.();
    };
    this.npcDialog.addEventListener('close', onDialogClose, { once: true });

    renderDialogue();
    this.npcDialog.showModal();
  }

  // =========================================================================
  // v4.0 PHASE 4: CASINO, SUNKEN ARCADE & SPIRE TREASURY INTERACTIVE MODALS
  // =========================================================================
  private openSpecialModal(
    mountFn: (dlg: HTMLDialogElement, close: () => void) => () => void,
    onCloseSave?: () => void,
  ): void {
    this.closeAllModals();
    if (this.specialCleanup) {
      this.specialCleanup();
      this.specialCleanup = null;
    }
    if (this.specialDialog.open) {
      this.specialDialog.close();
    }
    this.specialDialog.classList.remove('is-closing');
    const closeSelf = () => {
      if (this.specialDialog.open) {
        void this.closeTopLayer(this.specialDialog);
      }
    };
    this.specialCleanup = mountFn(this.specialDialog, closeSelf);
    this.specialDialog.addEventListener(
      'close',
      () => {
        if (this.specialCleanup) {
          this.specialCleanup();
          this.specialCleanup = null;
        }
        onCloseSave?.();
      },
      { once: true },
    );
    this.specialDialog.showModal();
  }

  openShellGameModal(
    costTeeth: number,
    onResolve: (won: boolean) => { headline: string; detail: string; color: string },
    onCloseSave?: () => void,
    roundNumber = 1,
  ): void {
    this.openSpecialModal(
      (dlg, close) => mountShellGameModal(dlg, costTeeth, () => this.callbacks.onUiClick(), onResolve, close, roundNumber),
      onCloseSave,
    );
  }

  openFortuneWheelModal(
    costTeeth: number,
    rng: SeededRNG,
    onResolve: (wedgeIndex: number) => { resultText: string; color: string; label: string },
    onCloseSave?: () => void,
  ): void {
    this.openSpecialModal(
      (dlg, close) => mountFortuneWheelModal(dlg, costTeeth, rng, () => this.callbacks.onUiClick(), onResolve, close),
      onCloseSave,
    );
  }

  openArcadeCabinetModal(
    gameId: ArcadeGameId,
    sound: SoundEngine,
    onComplete: (result: ArcadeGameResult) => { ticketsAwarded: number; rank: string; chuteBonusText: string | null } | void,
    onCloseSave?: () => void,
    replayOptions?: {
      costTeeth: number;
      playsLeft?: () => number;
      canAffordReplay: () => boolean;
      onPayReplay: () => boolean;
      showTouchControls?: boolean;
    },
  ): void {
    this.openSpecialModal(
      (dlg, close) => mountArcadeCabinetModal(dlg, gameId, sound, onComplete, close, replayOptions),
      onCloseSave,
    );
  }

  openPrizeCounterModal(
    player: PlayerState,
    onRedeem: (prizeId: ArcadePrizeId) => { ok: boolean; message: string; color: string },
    onCloseSave?: () => void,
    machine?: AltarMachine,
  ): void {
    this.openSpecialModal(
      (dlg, close) => mountPrizeCounterModal(dlg, player, () => this.callbacks.onUiClick(), onRedeem, close, machine),
      onCloseSave,
    );
  }

  openDonationCofferModal(
    player: PlayerState,
    machine: AltarMachine,
    onDeposit: (amount: number) => { ok: boolean; message: string; jammedNow: boolean },
    onCloseSave?: () => void,
  ): void {
    this.openSpecialModal(
      (dlg, close) => mountDonationCofferModal(dlg, player, machine, () => this.callbacks.onUiClick(), onDeposit, close),
      onCloseSave,
    );
  }
}
