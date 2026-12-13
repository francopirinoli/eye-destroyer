/**
 * Floating Twin-Stick Virtual Touch Controls & Thumb-Arc Action Buttons (v5.0 Phase 4)
 *
 * - Floating Left Stick (left half): spawns under left thumb for zero-drift 360° float movement.
 * - Floating Right Stick (right half): aims 360° & auto-fires past deadzone (matching gamepad feel).
 * - Ergonomic Thumb-Arc Action Buttons: DASH (largest), EYE (pulses gold when charged), BOMB, SCROLL,
 *   contextual INTERACT pill (appears automatically near chests/NPCs/altars/pedestals/trapdoors),
 *   plus top-left PAUSE and bottom-left WHEEL buttons.
 * - Smart Auto-Hide: appears automatically on touch input and vanishes instantly if the player
 *   touches a physical Gamepad or Keyboard (ideal for Android handhelds with built-in controls).
 */

import { DEFAULT_TOUCH_SETTINGS, TouchSettings } from '../game/settings';
import { clamp } from './math';

export interface VirtualStickResult {
  x: number;
  y: number;
  mag: number;
  angle: number;
  clampedDx: number;
  clampedDy: number;
}

export interface TouchControlSnapshot {
  visible: boolean;
  anyTouchActive: boolean;
  moveX: number;
  moveY: number;
  aimActive: boolean;
  aimAngle: number;
  firing: boolean;
  dashPressed: boolean;
  centralEyePressed: boolean;
  bombPressed: boolean;
  useScrollPressed: boolean;
  interactPressed: boolean;
  wheelTogglePressed: boolean;
  pauseTogglePressed: boolean;
}

export interface TouchHudContext {
  dashCharges: number;
  dashMaxCharges: number;
  centralCharge: number;
  centralMaxCharge: number;
  bombs: number;
  hasScroll: boolean;
  scrollColor: string;
  scrollShortName: string;
  interactPrompt: string | null;
}

type TouchActionKey = 'dash' | 'centralEye' | 'bomb' | 'scroll' | 'interact' | 'wheel' | 'pause';

/** Pure radial stick math shared by live touch sticks and automated audits. */
export function computeVirtualStickVector(
  dx: number,
  dy: number,
  maxRadius: number,
  deadzone = 0.14,
): VirtualStickResult {
  const safeR = Math.max(12, maxRadius);
  const dist = Math.hypot(dx, dy);
  if (dist < 0.001) {
    return { x: 0, y: 0, mag: 0, angle: 0, clampedDx: 0, clampedDy: 0 };
  }
  const angle = Math.atan2(dy, dx);
  const clampedDist = Math.min(safeR, dist);
  const clampedDx = (dx / dist) * clampedDist;
  const clampedDy = (dy / dist) * clampedDist;
  const norm = clampedDist / safeR;
  if (norm <= deadzone) {
    return { x: 0, y: 0, mag: 0, angle, clampedDx, clampedDy };
  }
  const scaled = clamp((norm - deadzone) / Math.max(0.05, 1 - deadzone), 0, 1);
  return {
    x: (dx / dist) * scaled,
    y: (dy / dist) * scaled,
    mag: scaled,
    angle,
    clampedDx,
    clampedDy,
  };
}

interface StickTrack {
  pointerId: number | null;
  originX: number;
  originY: number;
  x: number;
  y: number;
  mag: number;
  angle: number;
}

export class TouchControlsOverlay {
  private root: HTMLElement;
  private settings: TouchSettings = { ...DEFAULT_TOUCH_SETTINGS };
  private gameplayActive = false;
  private autoTouchDetected = false;
  private lastTouchTimestamp = 0;

  private leftStick: StickTrack = { pointerId: null, originX: 0, originY: 0, x: 0, y: 0, mag: 0, angle: 0 };
  private rightStick: StickTrack = { pointerId: null, originX: 0, originY: 0, x: 0, y: 0, mag: 0, angle: 0 };
  private pendingPresses = new Set<TouchActionKey>();

  private leftPadEl: HTMLElement | null = null;
  private rightPadEl: HTMLElement | null = null;
  private leftRingEl: HTMLElement | null = null;
  private leftKnobEl: HTMLElement | null = null;
  private rightRingEl: HTMLElement | null = null;
  private rightKnobEl: HTMLElement | null = null;

  private dashBtnEl: HTMLButtonElement | null = null;
  private dashSubEl: HTMLElement | null = null;
  private eyeBtnEl: HTMLButtonElement | null = null;
  private eyeSubEl: HTMLElement | null = null;
  private bombBtnEl: HTMLButtonElement | null = null;
  private bombSubEl: HTMLElement | null = null;
  private scrollBtnEl: HTMLButtonElement | null = null;
  private scrollSubEl: HTMLElement | null = null;
  private interactBtnEl: HTMLButtonElement | null = null;
  private interactLabelEl: HTMLElement | null = null;

  private lastHudCache = '';
  private mounted = false;

  constructor(root: HTMLElement) {
    this.root = root;
    this.autoTouchDetected = this.detectInitialTouchDevice();
    this.mountDom();
    this.installGlobalDetection();
    this.applyVisualState();
  }

  private detectInitialTouchDevice(): boolean {
    if (typeof window === 'undefined') return false;
    const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
    const touchPoints = typeof navigator !== 'undefined' && (navigator.maxTouchPoints ?? 0) > 0;
    return coarse && touchPoints;
  }

  private mountDom(): void {
    if (this.mounted) return;
    this.mounted = true;

    this.root.innerHTML = `
      <div class="tc-layer" id="tc-layer">
        <div class="tc-zone tc-zone-left" id="tc-pad-left">
          <div class="tc-stick-ring" id="tc-stick-left">
            <div class="tc-stick-knob" id="tc-knob-left"></div>
          </div>
          <span class="tc-zone-hint">MOVE</span>
        </div>

        <div class="tc-zone tc-zone-right" id="tc-pad-right">
          <div class="tc-stick-ring aim" id="tc-stick-right">
            <div class="tc-stick-knob" id="tc-knob-right"></div>
          </div>
          <span class="tc-zone-hint">AIM &amp; FIRE</span>
        </div>

        <button type="button" class="tc-corner-btn tc-btn-pause" id="tc-btn-pause" data-tc-action="pause" aria-label="Pause Game">
          <span class="tc-btn-icon">&#10074;&#10074;</span>
          <span class="tc-btn-tiny">PAUSE</span>
        </button>

        <button type="button" class="tc-corner-btn tc-btn-wheel" id="tc-btn-wheel" data-tc-action="wheel" aria-label="Open Ocular Wheel">
          <span class="tc-btn-icon">&#9678;</span>
          <span class="tc-btn-tiny">WHEEL</span>
        </button>

        <div class="tc-action-cluster">
          <button type="button" class="tc-interact-pill" id="tc-btn-interact" data-tc-action="interact" aria-label="Interact" hidden>
            <span class="tc-interact-badge">TAP</span>
            <span id="tc-interact-label">INTERACT</span>
          </button>

          <div class="tc-thumb-arc">
            <button type="button" class="tc-act-btn tc-btn-scroll is-empty" id="tc-btn-scroll" data-tc-action="scroll" aria-label="Cast Scroll">
              <span class="tc-act-main">SCRL</span>
              <span class="tc-act-sub" id="tc-scroll-sub">--</span>
            </button>
            <button type="button" class="tc-act-btn tc-btn-bomb" id="tc-btn-bomb" data-tc-action="bomb" aria-label="Plant Bomb">
              <span class="tc-act-main">BOMB</span>
              <span class="tc-act-sub" id="tc-bomb-sub">x1</span>
            </button>
            <button type="button" class="tc-act-btn tc-btn-eye" id="tc-btn-eye" data-tc-action="centralEye" aria-label="Central Eye Active">
              <span class="tc-act-main">EYE</span>
              <span class="tc-act-sub" id="tc-eye-sub">0/3</span>
            </button>
            <button type="button" class="tc-act-btn tc-btn-dash" id="tc-btn-dash" data-tc-action="dash" aria-label="Dash">
              <span class="tc-act-main">DASH</span>
              <span class="tc-act-sub" id="tc-dash-sub">2/2</span>
            </button>
          </div>
        </div>
      </div>
    `;

    this.leftPadEl = this.root.querySelector('#tc-pad-left');
    this.rightPadEl = this.root.querySelector('#tc-pad-right');
    this.leftRingEl = this.root.querySelector('#tc-stick-left');
    this.leftKnobEl = this.root.querySelector('#tc-knob-left');
    this.rightRingEl = this.root.querySelector('#tc-stick-right');
    this.rightKnobEl = this.root.querySelector('#tc-knob-right');

    this.dashBtnEl = this.root.querySelector('#tc-btn-dash');
    this.dashSubEl = this.root.querySelector('#tc-dash-sub');
    this.eyeBtnEl = this.root.querySelector('#tc-btn-eye');
    this.eyeSubEl = this.root.querySelector('#tc-eye-sub');
    this.bombBtnEl = this.root.querySelector('#tc-btn-bomb');
    this.bombSubEl = this.root.querySelector('#tc-bomb-sub');
    this.scrollBtnEl = this.root.querySelector('#tc-btn-scroll');
    this.scrollSubEl = this.root.querySelector('#tc-scroll-sub');
    this.interactBtnEl = this.root.querySelector('#tc-btn-interact');
    this.interactLabelEl = this.root.querySelector('#tc-interact-label');

    this.wireStickPad(this.leftPadEl, this.leftRingEl, this.leftKnobEl, this.leftStick, 0.14);
    this.wireStickPad(this.rightPadEl, this.rightRingEl, this.rightKnobEl, this.rightStick, 0.16);

    this.root.querySelectorAll<HTMLButtonElement>('[data-tc-action]').forEach((btn) => {
      const action = btn.dataset.tcAction as TouchActionKey | undefined;
      if (!action) return;
      btn.addEventListener('pointerdown', (e) => {
        if (!this.shouldShow()) return;
        e.preventDefault();
        e.stopPropagation();
        this.recordTouchInteraction(e.pointerType);
        this.pendingPresses.add(action);
        btn.classList.add('is-pressed');
      });
      const release = () => btn.classList.remove('is-pressed');
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('pointerleave', release);
    });
  }

  private getStickRadius(): number {
    return 46 * (this.settings.scale / 100);
  }

  private wireStickPad(
    padEl: HTMLElement | null,
    ringEl: HTMLElement | null,
    knobEl: HTMLElement | null,
    track: StickTrack,
    deadzone: number,
  ): void {
    if (!padEl || !ringEl || !knobEl) return;

    const resetStick = () => {
      track.pointerId = null;
      track.x = 0;
      track.y = 0;
      track.mag = 0;
      ringEl.classList.remove('is-dragging');
      ringEl.style.left = '';
      ringEl.style.top = '';
      knobEl.style.transform = 'translate(-50%, -50%)';
    };

    padEl.addEventListener('pointerdown', (e) => {
      if (!this.shouldShow()) return;
      if (track.pointerId !== null) return;
      if (e.pointerType === 'mouse' && this.settings.mode !== 'on') return;
      e.preventDefault();
      this.recordTouchInteraction(e.pointerType);
      track.pointerId = e.pointerId;
      track.originX = e.clientX;
      track.originY = e.clientY;
      track.x = 0;
      track.y = 0;
      track.mag = 0;

      const padRect = padEl.getBoundingClientRect();
      ringEl.style.left = `${Math.round(e.clientX - padRect.left)}px`;
      ringEl.style.top = `${Math.round(e.clientY - padRect.top)}px`;
      ringEl.classList.add('is-dragging');
      knobEl.style.transform = 'translate(-50%, -50%)';
      try {
        padEl.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if synthetic pointer cannot be captured
      }
    });

    padEl.addEventListener('pointermove', (e) => {
      if (track.pointerId !== e.pointerId) return;
      e.preventDefault();
      const dx = e.clientX - track.originX;
      const dy = e.clientY - track.originY;
      const res = computeVirtualStickVector(dx, dy, this.getStickRadius(), deadzone);
      track.x = res.x;
      track.y = res.y;
      track.mag = res.mag;
      if (res.mag > 0) {
        track.angle = res.angle;
      }
      knobEl.style.transform = `translate(calc(-50% + ${res.clampedDx.toFixed(1)}px), calc(-50% + ${res.clampedDy.toFixed(1)}px))`;
    });

    const endHandler = (e: PointerEvent) => {
      if (track.pointerId !== e.pointerId) return;
      e.preventDefault();
      resetStick();
    };
    padEl.addEventListener('pointerup', endHandler);
    padEl.addEventListener('pointercancel', endHandler);
  }

  private installGlobalDetection(): void {
    if (typeof window === 'undefined') return;
    window.addEventListener(
      'pointerdown',
      (e) => {
        if (e.pointerType === 'touch') {
          this.recordTouchInteraction('touch');
        }
      },
      { passive: true, capture: true },
    );
    window.addEventListener('blur', () => this.resetAll());
  }

  private recordTouchInteraction(pointerType: string): void {
    if (pointerType === 'touch') {
      this.lastTouchTimestamp = performance.now();
      if (!this.autoTouchDetected) {
        this.autoTouchDetected = true;
        this.applyVisualState();
      }
    }
  }

  /** Returns true if a real touch event fired within the last `windowMs` ms (guards against mouse emulation). */
  hadRecentTouch(windowMs = 500): boolean {
    return this.lastTouchTimestamp > 0 && performance.now() - this.lastTouchTimestamp <= windowMs;
  }

  /** Called when physical Keyboard or Gamepad input arrives — auto-hides virtual sticks on handhelds! */
  notifyPhysicalInput(device: 'kbm' | 'gamepad'): void {
    if (this.settings.mode !== 'auto') return;
    if (this.autoTouchDetected && (device === 'gamepad' || device === 'kbm')) {
      this.autoTouchDetected = false;
      this.resetAll();
      this.applyVisualState();
    }
  }

  setSettings(touch: TouchSettings): void {
    this.settings = { ...touch };
    this.root.style.setProperty('--tc-opacity', String(clamp(touch.opacity, 35, 100) / 100));
    this.root.style.setProperty('--tc-scale', String(clamp(touch.scale, 80, 130) / 100));
    if (touch.mode === 'off') {
      this.resetAll();
    }
    this.applyVisualState();
  }

  setGameplayVisible(active: boolean): void {
    if (this.gameplayActive === active) return;
    this.gameplayActive = active;
    if (!active) {
      this.resetAll();
    }
    this.applyVisualState();
  }

  shouldShow(): boolean {
    if (!this.gameplayActive) return false;
    if (this.settings.mode === 'off') return false;
    if (this.settings.mode === 'on') return true;
    return this.autoTouchDetected;
  }

  /** Used by Arcade CRT cabinets to know whether touch arcade controls should appear. */
  isTouchModePreferred(): boolean {
    if (this.settings.mode === 'off') return false;
    if (this.settings.mode === 'on') return true;
    return this.autoTouchDetected;
  }

  private applyVisualState(): void {
    const show = this.shouldShow();
    this.root.classList.toggle('tc-visible', show);
    this.root.setAttribute('aria-hidden', show ? 'false' : 'true');
  }

  resetAll(): void {
    this.leftStick.pointerId = null;
    this.leftStick.x = 0;
    this.leftStick.y = 0;
    this.leftStick.mag = 0;
    this.rightStick.pointerId = null;
    this.rightStick.x = 0;
    this.rightStick.y = 0;
    this.rightStick.mag = 0;
    this.pendingPresses.clear();
    if (this.leftRingEl) {
      this.leftRingEl.classList.remove('is-dragging');
      this.leftRingEl.style.left = '';
      this.leftRingEl.style.top = '';
    }
    if (this.leftKnobEl) this.leftKnobEl.style.transform = 'translate(-50%, -50%)';
    if (this.rightRingEl) {
      this.rightRingEl.classList.remove('is-dragging');
      this.rightRingEl.style.left = '';
      this.rightRingEl.style.top = '';
    }
    if (this.rightKnobEl) this.rightKnobEl.style.transform = 'translate(-50%, -50%)';
    this.root.querySelectorAll('.is-pressed').forEach((el) => el.classList.remove('is-pressed'));
  }

  /** Lightly updates dynamic charge/bomb/scroll/interact badges without per-frame DOM thrash. */
  syncHudState(ctx: TouchHudContext): void {
    if (!this.shouldShow()) return;
    const key = `${ctx.dashCharges}/${ctx.dashMaxCharges}|${ctx.centralCharge}/${ctx.centralMaxCharge}|${ctx.bombs}|${ctx.hasScroll ? ctx.scrollShortName : ''}|${ctx.interactPrompt ?? ''}`;
    if (key === this.lastHudCache) return;
    this.lastHudCache = key;

    if (this.dashSubEl) this.dashSubEl.textContent = `${ctx.dashCharges}/${ctx.dashMaxCharges}`;
    if (this.dashBtnEl) this.dashBtnEl.classList.toggle('is-empty', ctx.dashCharges <= 0);

    const eyeReady = ctx.centralCharge >= ctx.centralMaxCharge;
    if (this.eyeSubEl) this.eyeSubEl.textContent = eyeReady ? 'READY' : `${ctx.centralCharge}/${ctx.centralMaxCharge}`;
    if (this.eyeBtnEl) this.eyeBtnEl.classList.toggle('is-ready', eyeReady);

    if (this.bombSubEl) this.bombSubEl.textContent = `x${ctx.bombs}`;
    if (this.bombBtnEl) this.bombBtnEl.classList.toggle('is-empty', ctx.bombs <= 0);

    if (this.scrollSubEl) this.scrollSubEl.textContent = ctx.hasScroll ? ctx.scrollShortName : '--';
    if (this.scrollBtnEl) {
      this.scrollBtnEl.classList.toggle('is-empty', !ctx.hasScroll);
      this.scrollBtnEl.style.setProperty('--tc-scroll-col', ctx.hasScroll ? ctx.scrollColor : '#6c5f8a');
    }

    if (this.interactBtnEl && this.interactLabelEl) {
      if (ctx.interactPrompt) {
        this.interactBtnEl.hidden = false;
        this.interactLabelEl.textContent = ctx.interactPrompt;
      } else {
        this.interactBtnEl.hidden = true;
      }
    }
  }

  /** Consumes and returns the current frame's virtual twin-stick + button snapshot. */
  sample(): TouchControlSnapshot {
    const visible = this.shouldShow();
    if (!visible) {
      this.pendingPresses.clear();
      return {
        visible: false,
        anyTouchActive: false,
        moveX: 0,
        moveY: 0,
        aimActive: false,
        aimAngle: 0,
        firing: false,
        dashPressed: false,
        centralEyePressed: false,
        bombPressed: false,
        useScrollPressed: false,
        interactPressed: false,
        wheelTogglePressed: false,
        pauseTogglePressed: false,
      };
    }

    const dashPressed = this.pendingPresses.has('dash');
    const centralEyePressed = this.pendingPresses.has('centralEye');
    const bombPressed = this.pendingPresses.has('bomb');
    const useScrollPressed = this.pendingPresses.has('scroll');
    const interactPressed = this.pendingPresses.has('interact');
    const wheelTogglePressed = this.pendingPresses.has('wheel');
    const pauseTogglePressed = this.pendingPresses.has('pause');
    const hadButton = this.pendingPresses.size > 0;
    this.pendingPresses.clear();

    const aimActive = this.rightStick.mag > 0;
    const anyTouchActive =
      this.leftStick.pointerId !== null || this.rightStick.pointerId !== null || hadButton;

    return {
      visible: true,
      anyTouchActive,
      moveX: this.leftStick.x,
      moveY: this.leftStick.y,
      aimActive,
      aimAngle: this.rightStick.angle,
      firing: aimActive,
      dashPressed,
      centralEyePressed,
      bombPressed,
      useScrollPressed,
      interactPressed,
      wheelTogglePressed,
      pauseTogglePressed,
    };
  }
}
