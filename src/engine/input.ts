import {
  ActiveInputDevice,
  BindableAction,
  cloneGamepadSettings,
  cloneKeybinds,
  DEFAULT_GAMEPAD_SETTINGS,
  DEFAULT_KEYBINDS,
  detectGamepadGlyphFamily,
  GamepadAction,
  GamepadGlyphFamily,
  GamepadSettings,
  KeyBindings,
} from '../game/settings';
import { clamp } from './math';
import { TouchControlSnapshot } from './touchControls';

export interface VirtualGamepadSnapshot {
  id: string;
  connected: boolean;
  axes: number[];
  buttons: { pressed: boolean; value: number }[];
}

export interface InputState {
  moveX: number;
  moveY: number;
  aimX: number; // Virtual canvas coordinate (0..640)
  aimY: number; // Virtual canvas coordinate (0..360)
  aimAngle: number;
  firing: boolean;
  useArrowAim: boolean;
  dashPressed: boolean;
  centralEyePressed: boolean;
  bombPressed: boolean;
  useScrollPressed: boolean;
  wheelTogglePressed: boolean;
  interactPressed: boolean;
  restartHeldSeconds: number;
  mutedTogglePressed: boolean;
  musicTogglePressed: boolean;
  pauseTogglePressed: boolean;
  activeDevice?: ActiveInputDevice;
  glyphFamily?: GamepadGlyphFamily;
}

export function applyRadialDeadzone(
  x: number,
  y: number,
  deadzone: number,
): { x: number; y: number; mag: number } {
  const mag = Math.hypot(x, y);
  if (mag <= deadzone) return { x: 0, y: 0, mag: 0 };
  const clampedMag = Math.min(1, mag);
  const scaled = (clampedMag - deadzone) / Math.max(0.05, 1 - deadzone);
  const nx = x / mag;
  const ny = y / mag;
  return { x: nx * scaled, y: ny * scaled, mag: scaled };
}

let lastActiveGamepadIndex = -1;

function hasGamepadActivity(pad: Gamepad): boolean {
  for (let i = 0; i < pad.buttons.length; i++) {
    const b = pad.buttons[i];
    if (b && (b.pressed || b.value > 0.35)) return true;
  }
  for (let i = 0; i < Math.min(4, pad.axes.length); i++) {
    if (Math.abs(pad.axes[i] ?? 0) > 0.28) return true;
  }
  return false;
}

export function pickBestConnectedGamepad(
  pads: ArrayLike<Gamepad | null>,
  preferredIndex = lastActiveGamepadIndex,
): { pad: Gamepad | null; index: number } {
  // 1. Any connected gamepad showing live button/stick activity wins immediately
  //    (solves Windows ghost/virtual HID devices sitting at slot 0!).
  for (let i = 0; i < pads.length; i++) {
    const p = pads[i];
    if (p && p.connected && hasGamepadActivity(p)) {
      return { pad: p, index: i };
    }
  }
  // 2. Keep the last active connected gamepad if still present.
  if (preferredIndex >= 0 && preferredIndex < pads.length) {
    const prev = pads[preferredIndex];
    if (prev && prev.connected) return { pad: prev, index: preferredIndex };
  }
  // 3. Prefer a 'standard' mapping gamepad.
  for (let i = 0; i < pads.length; i++) {
    const p = pads[i];
    if (p && p.connected && p.mapping === 'standard') {
      return { pad: p, index: i };
    }
  }
  // 4. Fallback to any connected gamepad with axes & buttons.
  for (let i = 0; i < pads.length; i++) {
    const p = pads[i];
    if (p && p.connected && p.axes.length >= 2 && p.buttons.length >= 4) {
      return { pad: p, index: i };
    }
  }
  return { pad: null, index: -1 };
}

export function getActiveStandardGamepad(
  testPad: VirtualGamepadSnapshot | null = null,
): VirtualGamepadSnapshot | Gamepad | null {
  if (testPad && testPad.connected) return testPad;
  if (typeof navigator === 'undefined' || !navigator.getGamepads) return null;
  const pads = navigator.getGamepads();
  const picked = pickBestConnectedGamepad(pads, lastActiveGamepadIndex);
  if (picked.index >= 0) lastActiveGamepadIndex = picked.index;
  return picked.pad;
}

function isGpBtnDown(pad: VirtualGamepadSnapshot | Gamepad, index: number): boolean {
  const b = pad.buttons[index];
  if (!b) return false;
  return Boolean(b.pressed || b.value > 0.35);
}

export class InputManager {
  private keys = new Set<string>();
  private justPressed = new Set<string>();
  private mouseDown = false;
  private rightMouseJustPressed = false;
  private mouseVirtualX = 380;
  private mouseVirtualY = 180;
  private lastMouseClientX = -999;
  private lastMouseClientY = -999;
  private canvas: HTMLCanvasElement;
  private virtualW: number;
  private virtualH: number;
  private restartHold = 0;
  private lastAimAngle = 0;

  private keybinds: KeyBindings = cloneKeybinds(DEFAULT_KEYBINDS);
  private gamepadSettings: GamepadSettings = cloneGamepadSettings(DEFAULT_GAMEPAD_SETTINGS);
  private prevGpState: Record<GamepadAction, boolean> = {
    fire: false,
    dash: false,
    centralEye: false,
    bomb: false,
    scroll: false,
    interact: false,
    wheel: false,
    pause: false,
  };
  private activeDevice: ActiveInputDevice = 'kbm';
  private detectedFamily: GamepadGlyphFamily = 'xbox';
  private connectedPadName: string | null = null;
  private testGamepad: VirtualGamepadSnapshot | null = null;
  private rebindListening = false;
  private onPhysicalInputCb: ((device: 'kbm' | 'gamepad') => void) | null = null;
  private lastTouchAt = 0;

  constructor(canvas: HTMLCanvasElement, virtualW: number, virtualH: number) {
    this.canvas = canvas;
    this.virtualW = virtualW;
    this.virtualH = virtualH;

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('gamepadconnected', this.onGamepadChange);
    window.addEventListener('gamepaddisconnected', this.onGamepadChange);
    window.addEventListener(
      'pointerdown',
      (e) => {
        if (e.pointerType === 'touch') {
          this.lastTouchAt = performance.now();
        }
      },
      { passive: true, capture: true },
    );
    canvas.addEventListener('mousemove', this.onMouseMove);
    canvas.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  setOnPhysicalInput(cb: ((device: 'kbm' | 'gamepad') => void) | null): void {
    this.onPhysicalInputCb = cb;
  }

  private hadRecentTouch(): boolean {
    return this.lastTouchAt > 0 && performance.now() - this.lastTouchAt < 500;
  }

  applyControlSettings(keybinds: KeyBindings, gamepad: GamepadSettings): void {
    this.keybinds = cloneKeybinds(keybinds);
    this.gamepadSettings = cloneGamepadSettings(gamepad);
  }

  setRebindListening(listening: boolean): void {
    this.rebindListening = listening;
    if (listening) this.clearTransient();
  }

  setTestGamepad(pad: VirtualGamepadSnapshot | null): void {
    this.testGamepad = pad;
    if (pad && pad.connected) {
      this.connectedPadName = pad.id;
      this.detectedFamily = detectGamepadGlyphFamily(pad.id);
    } else {
      this.connectedPadName = null;
    }
  }

  getActiveDevice(): ActiveInputDevice {
    return this.activeDevice;
  }

  getDetectedGlyphFamily(): GamepadGlyphFamily {
    return this.detectedFamily;
  }

  getConnectedGamepadInfo(): { connected: boolean; name: string | null; family: GamepadGlyphFamily } {
    const pad = getActiveStandardGamepad(this.testGamepad);
    if (pad) {
      this.connectedPadName = pad.id;
      this.detectedFamily = detectGamepadGlyphFamily(pad.id);
      return { connected: true, name: pad.id, family: this.detectedFamily };
    }
    this.connectedPadName = null;
    return { connected: false, name: null, family: this.detectedFamily };
  }

  /** Triggers safe Dual-Rumble controller haptics when enabled & playing on gamepad. */
  triggerRumble(durationMs: number, weakMagnitude = 0.35, strongMagnitude = 0.55, forceTest = false): void {
    if (!this.gamepadSettings.enabled || !this.gamepadSettings.vibration) return;
    if (!forceTest && this.activeDevice !== 'gamepad') return;
    const pad = getActiveStandardGamepad(this.testGamepad);
    if (!pad || !('vibrationActuator' in pad)) return;
    const actuator = (pad as Gamepad & {
      vibrationActuator?: {
        playEffect?: (
          type: string,
          params: { duration: number; strongMagnitude: number; weakMagnitude: number },
        ) => Promise<string>;
      };
    }).vibrationActuator;
    if (!actuator?.playEffect) return;
    try {
      void actuator.playEffect('dual-rumble', {
        duration: clamp(durationMs, 25, 450),
        strongMagnitude: clamp(strongMagnitude, 0, 1),
        weakMagnitude: clamp(weakMagnitude, 0, 1),
      });
    } catch {
      // Ignore browsers that block or omit vibrationActuator
    }
  }

  private onGamepadChange = (): void => {
    const info = this.getConnectedGamepadInfo();
    if (!info.connected) {
      this.activeDevice = 'kbm';
    }
  };

  private isKeyBoundTo(code: string, action: BindableAction): boolean {
    const [p, s] = this.keybinds[action];
    if (code === p || (s !== null && code === s)) return true;
    // Ergonomic twin-Shift support if ShiftLeft is bound
    if (p === 'ShiftLeft' && code === 'ShiftRight') return true;
    return false;
  }

  private isActionHeld(action: BindableAction): boolean {
    const [p, s] = this.keybinds[action];
    if (this.keys.has(p)) return true;
    if (s !== null && this.keys.has(s)) return true;
    if (p === 'ShiftLeft' && this.keys.has('ShiftRight')) return true;
    return false;
  }

  private isActionJustPressed(action: BindableAction): boolean {
    const [p, s] = this.keybinds[action];
    if (this.justPressed.has(p)) return true;
    if (s !== null && this.justPressed.has(s)) return true;
    if (p === 'ShiftLeft' && this.justPressed.has('ShiftRight')) return true;
    return false;
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (this.rebindListening) return;
    const code = e.code;
    this.activeDevice = 'kbm';
    this.onPhysicalInputCb?.('kbm');
    if (
      code === 'Space' ||
      code === 'Tab' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      this.isKeyBoundTo(code, 'wheel')
    ) {
      if (document.activeElement === document.body || document.activeElement === this.canvas) {
        e.preventDefault();
      }
    }
    if (!this.keys.has(code)) {
      this.justPressed.add(code);
    }
    this.keys.add(code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onBlur = (): void => {
    this.keys.clear();
    this.justPressed.clear();
    this.mouseDown = false;
    this.resetGamepadEdges();
  };

  private resetGamepadEdges(): void {
    (Object.keys(this.prevGpState) as GamepadAction[]).forEach((k) => {
      this.prevGpState[k] = false;
    });
  }

  private onMouseMove = (e: MouseEvent): void => {
    if (this.hadRecentTouch()) return;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    if (this.lastMouseClientX !== -999) {
      const moved = Math.hypot(e.clientX - this.lastMouseClientX, e.clientY - this.lastMouseClientY);
      if (moved > 6) this.activeDevice = 'kbm';
    }
    this.lastMouseClientX = e.clientX;
    this.lastMouseClientY = e.clientY;
    this.mouseVirtualX = clamp(((e.clientX - rect.left) / rect.width) * this.virtualW, 0, this.virtualW);
    this.mouseVirtualY = clamp(((e.clientY - rect.top) / rect.height) * this.virtualH, 0, this.virtualH);
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (this.hadRecentTouch()) return;
    this.activeDevice = 'kbm';
    this.onMouseMove(e);
    if (e.button === 0) {
      this.mouseDown = true;
    } else if (e.button === 2) {
      this.rightMouseJustPressed = true;
    }
  };

  private onMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) {
      this.mouseDown = false;
    }
  };

  /** Allows synthetic key injection during automated tests without polluting DOM focus. */
  setVirtualKeyForTest(code: string, down: boolean): void {
    if (down) {
      if (!this.keys.has(code)) this.justPressed.add(code);
      this.keys.add(code);
      this.activeDevice = 'kbm';
    } else {
      this.keys.delete(code);
    }
  }

  sample(playerX: number, playerY: number, dt: number, touch: TouchControlSnapshot | null = null): InputState {
    let moveX = 0;
    let moveY = 0;
    if (this.isActionHeld('moveLeft')) moveX -= 1;
    if (this.isActionHeld('moveRight')) moveX += 1;
    if (this.isActionHeld('moveUp')) moveY -= 1;
    if (this.isActionHeld('moveDown')) moveY += 1;

    // 8-way keyboard aim fallback
    let arrowX = 0;
    let arrowY = 0;
    if (this.isActionHeld('aimLeft')) arrowX -= 1;
    if (this.isActionHeld('aimRight')) arrowX += 1;
    if (this.isActionHeld('aimUp')) arrowY -= 1;
    if (this.isActionHeld('aimDown')) arrowY += 1;

    let gpFire = false;
    let gpAimActive = false;
    let gpAimAngle = this.lastAimAngle;
    const gpHeld: Record<GamepadAction, boolean> = {
      fire: false,
      dash: false,
      centralEye: false,
      bomb: false,
      scroll: false,
      interact: false,
      wheel: false,
      pause: false,
    };

    const pad = this.gamepadSettings.enabled ? getActiveStandardGamepad(this.testGamepad) : null;
    if (pad) {
      this.connectedPadName = pad.id;
      this.detectedFamily = detectGamepadGlyphFamily(pad.id);
      const dz = clamp(this.gamepadSettings.deadzone / 100, 0.08, 0.4);

      const left = applyRadialDeadzone(pad.axes[0] ?? 0, pad.axes[1] ?? 0, dz);
      // D-pad movement support (Standard buttons 12=Up, 13=Down, 14=Left, 15=Right)
      let dpadX = 0;
      let dpadY = 0;
      if (isGpBtnDown(pad, 14)) dpadX -= 1;
      if (isGpBtnDown(pad, 15)) dpadX += 1;
      if (isGpBtnDown(pad, 12)) dpadY -= 1;
      if (isGpBtnDown(pad, 13)) dpadY += 1;

      if (left.mag > 0) {
        moveX = left.x;
        moveY = left.y;
        this.activeDevice = 'gamepad';
        this.onPhysicalInputCb?.('gamepad');
      } else if (dpadX !== 0 || dpadY !== 0) {
        moveX = dpadX;
        moveY = dpadY;
        this.activeDevice = 'gamepad';
        this.onPhysicalInputCb?.('gamepad');
      }

      const right = applyRadialDeadzone(pad.axes[2] ?? 0, pad.axes[3] ?? 0, dz);
      if (right.mag > 0) {
        gpAimActive = true;
        gpAimAngle = Math.atan2(right.y, right.x);
        this.activeDevice = 'gamepad';
        this.onPhysicalInputCb?.('gamepad');
        if (this.gamepadSettings.aimMode === 'auto_fire') {
          gpFire = true;
        }
      }

      const bMap = this.gamepadSettings.bindings;
      for (const act of Object.keys(gpHeld) as GamepadAction[]) {
        if (isGpBtnDown(pad, bMap[act])) {
          gpHeld[act] = true;
          this.activeDevice = 'gamepad';
          this.onPhysicalInputCb?.('gamepad');
        }
      }
      // Intuitive ergonomic backup: B / Circle (button 1) also triggers Dash if unbound to any other action
      const btn1Used = (Object.values(bMap) as number[]).includes(1);
      if (!btn1Used && isGpBtnDown(pad, 1)) {
        gpHeld.dash = true;
        this.activeDevice = 'gamepad';
      }

      if (gpHeld.fire) gpFire = true;
    } else {
      this.connectedPadName = null;
    }

    const gpJust: Record<GamepadAction, boolean> = {
      fire: gpHeld.fire && !this.prevGpState.fire,
      dash: gpHeld.dash && !this.prevGpState.dash,
      centralEye: gpHeld.centralEye && !this.prevGpState.centralEye,
      bomb: gpHeld.bomb && !this.prevGpState.bomb,
      scroll: gpHeld.scroll && !this.prevGpState.scroll,
      interact: gpHeld.interact && !this.prevGpState.interact,
      wheel: gpHeld.wheel && !this.prevGpState.wheel,
      pause: gpHeld.pause && !this.prevGpState.pause,
    };
    this.prevGpState = { ...gpHeld };

    // Blend Floating Twin-Stick Virtual Touch Controls (when visible/active)
    let touchAimActive = false;
    let touchAimAngle = this.lastAimAngle;
    let touchFiring = false;
    if (touch && touch.visible) {
      if (Math.hypot(touch.moveX, touch.moveY) > 0.01) {
        moveX = touch.moveX;
        moveY = touch.moveY;
        this.activeDevice = 'touch';
      }
      if (touch.aimActive) {
        touchAimActive = true;
        touchAimAngle = touch.aimAngle;
        touchFiring = touch.firing;
        this.activeDevice = 'touch';
      }
      if (touch.anyTouchActive) {
        this.activeDevice = 'touch';
      }
    }

    const moveLen = Math.hypot(moveX, moveY);
    if (moveLen > 1) {
      moveX /= moveLen;
      moveY /= moveLen;
    }

    const useArrowAim = arrowX !== 0 || arrowY !== 0;
    let aimAngle = this.lastAimAngle;
    let aimX = this.mouseVirtualX;
    let aimY = this.mouseVirtualY;

    if (useArrowAim) {
      aimAngle = Math.atan2(arrowY, arrowX);
      aimX = playerX + Math.cos(aimAngle) * 120;
      aimY = playerY + Math.sin(aimAngle) * 120;
    } else if (touchAimActive) {
      aimAngle = touchAimAngle;
      aimX = playerX + Math.cos(aimAngle) * 120;
      aimY = playerY + Math.sin(aimAngle) * 120;
    } else if (gpAimActive) {
      aimAngle = gpAimAngle;
      aimX = playerX + Math.cos(aimAngle) * 120;
      aimY = playerY + Math.sin(aimAngle) * 120;
    } else if (this.activeDevice === 'gamepad' || this.activeDevice === 'touch') {
      // Hold last aimed angle cleanly on gamepad/touch (or gently face movement when firing without right-stick tilt)
      if ((gpFire || touchFiring) && moveLen > 0.2) {
        aimAngle = Math.atan2(moveY, moveX);
      }
      aimX = playerX + Math.cos(aimAngle) * 120;
      aimY = playerY + Math.sin(aimAngle) * 120;
    } else {
      aimAngle = Math.atan2(this.mouseVirtualY - playerY, this.mouseVirtualX - playerX);
    }
    this.lastAimAngle = aimAngle;

    if (this.isActionHeld('restart')) {
      this.restartHold += dt;
    } else {
      this.restartHold = 0;
    }

    const state: InputState = {
      moveX,
      moveY,
      aimX,
      aimY,
      aimAngle,
      firing: this.mouseDown || useArrowAim || gpFire || touchFiring,
      useArrowAim,
      dashPressed: this.isActionJustPressed('dash') || gpJust.dash || Boolean(touch?.dashPressed),
      centralEyePressed:
        this.isActionJustPressed('centralEye') ||
        this.rightMouseJustPressed ||
        gpJust.centralEye ||
        Boolean(touch?.centralEyePressed),
      bombPressed: this.isActionJustPressed('bomb') || gpJust.bomb || Boolean(touch?.bombPressed),
      useScrollPressed: this.isActionJustPressed('scroll') || gpJust.scroll || Boolean(touch?.useScrollPressed),
      wheelTogglePressed: this.isActionJustPressed('wheel') || gpJust.wheel || Boolean(touch?.wheelTogglePressed),
      interactPressed: this.isActionJustPressed('interact') || gpJust.interact || Boolean(touch?.interactPressed),
      restartHeldSeconds: this.restartHold,
      mutedTogglePressed: this.isActionJustPressed('mute'),
      musicTogglePressed: this.isActionJustPressed('music'),
      pauseTogglePressed: this.isActionJustPressed('pause') || gpJust.pause || Boolean(touch?.pauseTogglePressed),
      activeDevice: this.activeDevice,
      glyphFamily: this.detectedFamily,
    };

    this.justPressed.clear();
    this.rightMouseJustPressed = false;
    return state;
  }

  resetRestartHold(): void {
    this.restartHold = 0;
  }

  clearTransient(): void {
    this.justPressed.clear();
    this.rightMouseJustPressed = false;
    this.mouseDown = false;
  }
}
