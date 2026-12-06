import { clamp } from './math';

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
}

export class InputManager {
  private keys = new Set<string>();
  private justPressed = new Set<string>();
  private mouseDown = false;
  private rightMouseJustPressed = false;
  private mouseVirtualX = 380;
  private mouseVirtualY = 180;
  private canvas: HTMLCanvasElement;
  private virtualW: number;
  private virtualH: number;
  private restartHold = 0;
  private lastAimAngle = 0;
  private prevGpDash = false;
  private prevGpCentral = false;
  private prevGpBomb = false;

  constructor(canvas: HTMLCanvasElement, virtualW: number, virtualH: number) {
    this.canvas = canvas;
    this.virtualW = virtualW;
    this.virtualH = virtualH;

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    canvas.addEventListener('mousemove', this.onMouseMove);
    canvas.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (
      code === 'Space' ||
      code === 'Tab' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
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
    this.prevGpDash = false;
    this.prevGpCentral = false;
    this.prevGpBomb = false;
  };

  private onMouseMove = (e: MouseEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.mouseVirtualX = clamp(((e.clientX - rect.left) / rect.width) * this.virtualW, 0, this.virtualW);
    this.mouseVirtualY = clamp(((e.clientY - rect.top) / rect.height) * this.virtualH, 0, this.virtualH);
  };

  private onMouseDown = (e: MouseEvent): void => {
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

  sample(playerX: number, playerY: number, dt: number): InputState {
    let moveX = 0;
    let moveY = 0;
    if (this.keys.has('KeyA')) moveX -= 1;
    if (this.keys.has('KeyD')) moveX += 1;
    if (this.keys.has('KeyW')) moveY -= 1;
    if (this.keys.has('KeyS')) moveY += 1;

    // Arrow key 8-way aim fallback
    let arrowX = 0;
    let arrowY = 0;
    if (this.keys.has('ArrowLeft')) arrowX -= 1;
    if (this.keys.has('ArrowRight')) arrowX += 1;
    if (this.keys.has('ArrowUp')) arrowY -= 1;
    if (this.keys.has('ArrowDown')) arrowY += 1;

    let gpFire = false;
    let gpDashHeld = false;
    let gpCentralHeld = false;
    let gpBombHeld = false;
    let gpAimActive = false;
    let gpAimAngle = this.lastAimAngle;

    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads[0];
    if (pad) {
      const lx = Math.abs(pad.axes[0] ?? 0) > 0.2 ? pad.axes[0] : 0;
      const ly = Math.abs(pad.axes[1] ?? 0) > 0.2 ? pad.axes[1] : 0;
      if (lx !== 0 || ly !== 0) {
        moveX = lx;
        moveY = ly;
      }
      const rx = pad.axes[2] ?? 0;
      const ry = pad.axes[3] ?? 0;
      if (Math.hypot(rx, ry) > 0.28) {
        gpAimActive = true;
        gpAimAngle = Math.atan2(ry, rx);
        gpFire = true;
      }
      if (pad.buttons[7]?.pressed) gpFire = true;
      if (pad.buttons[1]?.pressed || pad.buttons[6]?.pressed) gpDashHeld = true;
      if (pad.buttons[4]?.pressed || pad.buttons[0]?.pressed) gpCentralHeld = true;
      if (pad.buttons[5]?.pressed || pad.buttons[2]?.pressed) gpBombHeld = true;
    }

    const gpDash = gpDashHeld && !this.prevGpDash;
    const gpCentral = gpCentralHeld && !this.prevGpCentral;
    const gpBomb = gpBombHeld && !this.prevGpBomb;
    this.prevGpDash = gpDashHeld;
    this.prevGpCentral = gpCentralHeld;
    this.prevGpBomb = gpBombHeld;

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
    } else if (gpAimActive) {
      aimAngle = gpAimAngle;
      aimX = playerX + Math.cos(aimAngle) * 120;
      aimY = playerY + Math.sin(aimAngle) * 120;
    } else {
      aimAngle = Math.atan2(this.mouseVirtualY - playerY, this.mouseVirtualX - playerX);
    }
    this.lastAimAngle = aimAngle;

    if (this.keys.has('KeyR')) {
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
      firing: this.mouseDown || useArrowAim || gpFire,
      useArrowAim,
      dashPressed:
        this.justPressed.has('ShiftLeft') ||
        this.justPressed.has('ShiftRight') ||
        this.justPressed.has('KeyC') ||
        gpDash,
      centralEyePressed:
        this.justPressed.has('Space') || this.rightMouseJustPressed || gpCentral,
      bombPressed:
        this.justPressed.has('KeyQ') || this.justPressed.has('KeyB') || gpBomb,
      useScrollPressed: this.justPressed.has('KeyF'),
      wheelTogglePressed:
        this.justPressed.has('Tab') || this.justPressed.has('KeyI'),
      interactPressed: this.justPressed.has('KeyE'),
      restartHeldSeconds: this.restartHold,
      mutedTogglePressed: this.justPressed.has('KeyM'),
      musicTogglePressed: this.justPressed.has('KeyN'),
      pauseTogglePressed: this.justPressed.has('Escape') || this.justPressed.has('KeyP'),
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
