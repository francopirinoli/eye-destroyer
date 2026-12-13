import { applyRadialDeadzone, getActiveStandardGamepad, VirtualGamepadSnapshot } from './input';
import { floatingTooltip } from '../game/floatingTooltip';

export interface GamepadArcadeSample {
  connected: boolean;
  moveX: number;
  moveY: number;
  actionHeld: boolean;
  actionJustPressed: boolean;
  /** Mapped face buttons / D-pad for 4-button memory games (0..3) or null */
  runeJustPressed: number | null;
  /** Confirm / collect button edge press (A / Cross) */
  confirmJustPressed: boolean;
}

/** Shared virtual touch deck state merged seamlessly into GamepadArcadeReader for all 6 Sunken Arcade games. */
const arcadeTouchBridge = {
  moveX: 0,
  moveY: 0,
  actionHeld: false,
  queuedRune: null as number | null,
  queuedConfirm: false,
};

export function setArcadeTouchMove(mx: number, my: number): void {
  arcadeTouchBridge.moveX = mx;
  arcadeTouchBridge.moveY = my;
}

export function setArcadeTouchAction(held: boolean): void {
  arcadeTouchBridge.actionHeld = held;
  if (held) arcadeTouchBridge.queuedConfirm = true;
}

export function triggerArcadeTouchRune(runeIdx: number): void {
  arcadeTouchBridge.queuedRune = runeIdx;
  arcadeTouchBridge.queuedConfirm = true;
}

export function clearArcadeTouchBridge(): void {
  arcadeTouchBridge.moveX = 0;
  arcadeTouchBridge.moveY = 0;
  arcadeTouchBridge.actionHeld = false;
  arcadeTouchBridge.queuedRune = null;
  arcadeTouchBridge.queuedConfirm = false;
}

/**
 * Lightweight stateful poller for Sunken Arcade 240x160 CRT minigames so all 6 retro games
 * play seamlessly with a connected gamepad OR mobile touch arcade deck alongside keyboard & mouse.
 */
export class GamepadArcadeReader {
  private prevAction = false;
  private prevBtns = [false, false, false, false];
  private prevDpad = [false, false, false, false];

  sample(): GamepadArcadeSample {
    const pad = getActiveStandardGamepad();
    const touchHasInput =
      arcadeTouchBridge.moveX !== 0 ||
      arcadeTouchBridge.moveY !== 0 ||
      arcadeTouchBridge.actionHeld ||
      arcadeTouchBridge.queuedRune !== null ||
      arcadeTouchBridge.queuedConfirm;

    if (!pad && !touchHasInput) {
      this.prevAction = false;
      this.prevBtns = [false, false, false, false];
      this.prevDpad = [false, false, false, false];
      return {
        connected: false,
        moveX: 0,
        moveY: 0,
        actionHeld: false,
        actionJustPressed: false,
        runeJustPressed: null,
        confirmJustPressed: false,
      };
    }

    let moveX = 0;
    let moveY = 0;
    let b0 = false;
    let b1 = false;
    let b2 = false;
    let b3 = false;
    let rt = false;
    let dUp = false;
    let dDn = false;
    let dLt = false;
    let dRt = false;

    if (pad) {
      const ls = applyRadialDeadzone(pad.axes[0] ?? 0, pad.axes[1] ?? 0, 0.22);
      moveX = ls.x;
      moveY = ls.y;
      dUp = Boolean(pad.buttons[12]?.pressed);
      dDn = Boolean(pad.buttons[13]?.pressed);
      dLt = Boolean(pad.buttons[14]?.pressed);
      dRt = Boolean(pad.buttons[15]?.pressed);
      if (dLt) moveX = -1;
      if (dRt) moveX = 1;
      if (dUp) moveY = -1;
      if (dDn) moveY = 1;

      b0 = Boolean(pad.buttons[0]?.pressed);
      b1 = Boolean(pad.buttons[1]?.pressed);
      b2 = Boolean(pad.buttons[2]?.pressed);
      b3 = Boolean(pad.buttons[3]?.pressed);
      rt = Boolean(pad.buttons[7]?.pressed || (pad.buttons[7]?.value ?? 0) > 0.35);
    }

    if (arcadeTouchBridge.moveX !== 0 || arcadeTouchBridge.moveY !== 0) {
      moveX = arcadeTouchBridge.moveX;
      moveY = arcadeTouchBridge.moveY;
    }

    const actionHeld = b0 || rt || arcadeTouchBridge.actionHeld;
    const actionJustPressed = actionHeld && !this.prevAction;
    const confirmJustPressed = (b0 && !this.prevBtns[0]) || arcadeTouchBridge.queuedConfirm;
    arcadeTouchBridge.queuedConfirm = false;

    let runeJustPressed: number | null = arcadeTouchBridge.queuedRune;
    arcadeTouchBridge.queuedRune = null;
    if (runeJustPressed === null && pad) {
      if ((b2 && !this.prevBtns[2]) || (dLt && !this.prevDpad[2])) runeJustPressed = 0;
      else if ((b3 && !this.prevBtns[3]) || (dUp && !this.prevDpad[0])) runeJustPressed = 1;
      else if ((b1 && !this.prevBtns[1]) || (dRt && !this.prevDpad[3])) runeJustPressed = 2;
      else if ((b0 && !this.prevBtns[0]) || (dDn && !this.prevDpad[1])) runeJustPressed = 3;
    }

    this.prevAction = actionHeld;
    this.prevBtns = [b0, b1, b2, b3];
    this.prevDpad = [dUp, dDn, dLt, dRt];

    return {
      connected: true,
      moveX,
      moveY,
      actionHeld,
      actionJustPressed,
      runeJustPressed,
      confirmJustPressed,
    };
  }
}

type NavDir = 'up' | 'down' | 'left' | 'right';

/**
 * Full-game Spatial Gamepad UI Navigator for Title Screen, Beholder Select, Pause Menu,
 * 8-Stalk Ocular Wheel, Arcane Grimoire, Options, Eye Swap, Altar Reroll, Casino & Arcade modals.
 *
 * Uses a single responsive 0.36 raw stick threshold (dominant axis) + D-pad + Right-Stick smooth
 * scrolling + explicit `.gp-focused` highlight class so focus is always unmistakable even in
 * browsers that suppress `:focus-visible` after mouse clicks.
 */
export class GamepadUINavigator {
  private prevA = false;
  private prevB = false;
  private prevY = false;
  private prevLB = false;
  private prevRB = false;
  private prevStart = false;
  private heldDir: NavDir | null = null;
  private repeatTimer = 0;
  private focusedEl: HTMLElement | null = null;
  private pointerCleanupInstalled = false;

  constructor() {
    this.installPointerClearListener();
  }

  private installPointerClearListener(): void {
    if (this.pointerCleanupInstalled || typeof window === 'undefined') return;
    this.pointerCleanupInstalled = true;
    window.addEventListener(
      'pointerdown',
      () => {
        this.clearGamepadHighlight();
      },
      { passive: true },
    );
  }

  private clearGamepadHighlight(): void {
    if (this.focusedEl) {
      this.focusedEl.classList.remove('gp-focused');
      this.focusedEl = null;
    }
    if (typeof document !== 'undefined' && document.body) {
      delete document.body.dataset.gpNav;
    }
  }

  private applyGamepadFocus(el: HTMLElement): void {
    if (this.focusedEl && this.focusedEl !== el) {
      this.focusedEl.classList.remove('gp-focused');
    }
    this.focusedEl = el;
    el.classList.add('gp-focused');
    if (document.body) {
      document.body.dataset.gpNav = 'true';
    }
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    if (
      !floatingTooltip.isGamepadSuppressed() &&
      (el.hasAttribute('data-ftip-key') || el.hasAttribute('data-ftip-title'))
    ) {
      floatingTooltip.showForElement(el, false);
    } else if (!el.closest('[data-ftip-key], [data-ftip-title]')) {
      floatingTooltip.hide();
    }
  }

  reset(): void {
    this.prevA = false;
    this.prevB = false;
    this.prevY = false;
    this.prevLB = false;
    this.prevRB = false;
    this.prevStart = false;
    this.heldDir = null;
    this.repeatTimer = 0;
    this.clearGamepadHighlight();
  }

  private getActiveContainer(): HTMLElement | null {
    const openDialogs = Array.from(document.querySelectorAll<HTMLDialogElement>('dialog[open]'));
    if (openDialogs.length > 0) {
      return openDialogs[openDialogs.length - 1];
    }
    return document.getElementById('overlay-root');
  }

  private getFocusables(container: HTMLElement): HTMLElement[] {
    const raw = Array.from(
      container.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex="0"]',
      ),
    );
    return raw.filter((el) => {
      if (el.closest('[popover]:not(:popover-open)')) return false;
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || style.pointerEvents === 'none') {
        return false;
      }
      const rect = el.getBoundingClientRect();
      return rect.width > 1 && rect.height > 1;
    });
  }

  private pickDefaultFocusable(container: HTMLElement, focusables: HTMLElement[]): HTMLElement | null {
    if (focusables.length === 0) return null;
    // Prefer already-highlighted menu item, active tab, or primary command button over header close buttons
    const preferred =
      focusables.find((el) => el.classList.contains('is-focused')) ??
      focusables.find((el) => el.classList.contains('primary-cmd')) ??
      focusables.find((el) => el.classList.contains('variant-crest') && el.classList.contains('active')) ??
      focusables.find((el) => el.classList.contains('options-tab-btn') && el.classList.contains('active')) ??
      focusables.find((el) => el.classList.contains('codex-tab') && el.classList.contains('active')) ??
      focusables.find((el) => el.classList.contains('wheel-slot-btn')) ??
      focusables.find((el) => el.classList.contains('grimoire-tile')) ??
      focusables.find((el) => el.classList.contains('primary')) ??
      focusables[0];
    return preferred ?? focusables[0];
  }

  private getCurrentFocus(container: HTMLElement, focusables: HTMLElement[]): HTMLElement | null {
    if (
      document.activeElement instanceof HTMLElement &&
      container.contains(document.activeElement) &&
      focusables.includes(document.activeElement)
    ) {
      return document.activeElement;
    }
    if (this.focusedEl && container.contains(this.focusedEl) && focusables.includes(this.focusedEl)) {
      return this.focusedEl;
    }
    return null;
  }

  private readNavDirection(pad: VirtualGamepadSnapshot | Gamepad): NavDir | null {
    // Standard D-pad buttons (12=Up, 13=Down, 14=Left, 15=Right)
    const dUp = Boolean(pad.buttons[12]?.pressed);
    const dDn = Boolean(pad.buttons[13]?.pressed);
    const dLt = Boolean(pad.buttons[14]?.pressed);
    const dRt = Boolean(pad.buttons[15]?.pressed);
    if (dUp) return 'up';
    if (dDn) return 'down';
    if (dLt) return 'left';
    if (dRt) return 'right';

    // Left analog stick — single responsive threshold (0.36) using dominant axis!
    const ax = pad.axes[0] ?? 0;
    const ay = pad.axes[1] ?? 0;
    const absX = Math.abs(ax);
    const absY = Math.abs(ay);
    const STICK_THRESHOLD = 0.36;
    if (absX >= STICK_THRESHOLD || absY >= STICK_THRESHOLD) {
      if (absX > absY) {
        return ax < 0 ? 'left' : 'right';
      }
      return ay < 0 ? 'up' : 'down';
    }

    // Some non-standard Windows controllers expose D-pad on axes[6]/axes[7]
    const hatX = pad.axes[6] ?? 0;
    const hatY = pad.axes[7] ?? 0;
    if (Math.abs(hatX) > 0.5) return hatX < 0 ? 'left' : 'right';
    if (Math.abs(hatY) > 0.5) return hatY < 0 ? 'up' : 'down';

    return null;
  }

  private handleRightStickScroll(container: HTMLElement, pad: VirtualGamepadSnapshot | Gamepad, dt: number): void {
    const ry = pad.axes[3] ?? 0;
    if (Math.abs(ry) < 0.25) return;
    const scrollHost =
      container.querySelector<HTMLElement>('.codex-body, .wheel-tab-pane, .options-tab-panel.rpg-scroll, .dialog-shell.rpg-scroll') ??
      (container.scrollHeight > container.clientHeight + 8 ? container : container.querySelector<HTMLElement>('.rpg-scroll'));
    if (!scrollHost || scrollHost.scrollHeight <= scrollHost.clientHeight + 4) return;
    const speed = 640;
    scrollHost.scrollTop += ry * speed * dt;
  }

  private moveFocus(container: HTMLElement, dir: NavDir, onMoveSfx: () => void): void {
    const focusables = this.getFocusables(container);
    if (focusables.length === 0) return;

    const active = this.getCurrentFocus(container, focusables);

    // Range sliders respond smoothly to Left/Right!
    if (active instanceof HTMLInputElement && active.type === 'range' && (dir === 'left' || dir === 'right')) {
      const min = Number(active.min || 0);
      const max = Number(active.max || 100);
      const step = max - min > 30 ? 5 : 1;
      const cur = Number(active.value);
      const nextVal = Math.max(min, Math.min(max, cur + (dir === 'right' ? step : -step)));
      if (nextVal !== cur) {
        active.value = String(nextVal);
        active.dispatchEvent(new Event('input', { bubbles: true }));
        active.dispatchEvent(new Event('change', { bubbles: true }));
        this.applyGamepadFocus(active);
        onMoveSfx();
      }
      return;
    }

    if (!active) {
      const initial = this.pickDefaultFocusable(container, focusables);
      if (initial) {
        this.applyGamepadFocus(initial);
        onMoveSfx();
      }
      return;
    }

    // Special clean vertical list handling on Main Menu command stack so Up/Down never jumps unexpectedly to audio strip
    if (
      (dir === 'up' || dir === 'down') &&
      active.classList.contains('menu-cmd-btn')
    ) {
      const menuBtns = focusables.filter((el) => el.classList.contains('menu-cmd-btn'));
      if (menuBtns.length > 1) {
        const idx = menuBtns.indexOf(active);
        const nextIdx = (idx + (dir === 'down' ? 1 : -1) + menuBtns.length) % menuBtns.length;
        this.applyGamepadFocus(menuBtns[nextIdx]);
        onMoveSfx();
        return;
      }
    }

    const r0 = active.getBoundingClientRect();
    const cx0 = r0.left + r0.width / 2;
    const cy0 = r0.top + r0.height / 2;

    let best: HTMLElement | null = null;
    let bestScore = Infinity;

    for (const el of focusables) {
      if (el === active) continue;
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const dx = cx - cx0;
      const dy = cy - cy0;

      if (dir === 'up' && dy >= -4) continue;
      if (dir === 'down' && dy <= 4) continue;
      if (dir === 'left' && dx >= -4) continue;
      if (dir === 'right' && dx <= 4) continue;

      const primary = dir === 'up' || dir === 'down' ? Math.abs(dy) : Math.abs(dx);
      const ortho = dir === 'up' || dir === 'down' ? Math.abs(dx) : Math.abs(dy);

      // Overlap bonus when elements share a column (vertical move) or row (horizontal move)
      const overlapsAxis =
        dir === 'up' || dir === 'down'
          ? r.left < r0.right - 4 && r.right > r0.left + 4
          : r.top < r0.bottom - 4 && r.bottom > r0.top + 4;

      const score = primary + ortho * (overlapsAxis ? 0.8 : 2.2);
      if (score < bestScore) {
        bestScore = score;
        best = el;
      }
    }

    if (!best) {
      // Gentle linear wrap fallback
      const idx = focusables.indexOf(active);
      const delta = dir === 'down' || dir === 'right' ? 1 : -1;
      best = focusables[(idx + delta + focusables.length) % focusables.length];
    }

    if (best && best !== active) {
      this.applyGamepadFocus(best);
      onMoveSfx();
    }
  }

  private cycleTabs(container: HTMLElement, delta: 1 | -1, onMoveSfx: () => void): void {
    const tabSelector = '[role="tab"], .options-tab-btn, .codex-tab, .wheel-tab-btn';
    const tabs = Array.from(container.querySelectorAll<HTMLButtonElement>(tabSelector)).filter((b) => !b.disabled);
    if (tabs.length < 2) return;
    const curIdx = tabs.findIndex(
      (t) => t.classList.contains('active') || t.getAttribute('aria-selected') === 'true',
    );
    const nextIdx = ((curIdx >= 0 ? curIdx : 0) + delta + tabs.length) % tabs.length;
    tabs[nextIdx].click();

    // Clicking a tab often re-renders innerHTML — re-query the active tab and keep gamepad focus on it!
    const refreshedTabs = Array.from(container.querySelectorAll<HTMLButtonElement>(tabSelector)).filter(
      (b) => !b.disabled,
    );
    const target = refreshedTabs[nextIdx] ?? refreshedTabs.find((t) => t.classList.contains('active'));
    if (target) {
      this.applyGamepadFocus(target);
    }
    onMoveSfx();
  }

  update(
    dt: number,
    active: boolean,
    enabled: boolean,
    isRebinding: boolean,
    onMoveSfx: () => void,
    onBack: () => void,
    testPad: VirtualGamepadSnapshot | null = null,
  ): void {
    const pad = enabled ? getActiveStandardGamepad(testPad) : null;
    if (!active || !pad || isRebinding) {
      if (!pad) this.reset();
      else {
        if (!active) this.clearGamepadHighlight();
        // Track edges silently so reopening a menu doesn't fire stale clicks
        this.prevA = Boolean(pad.buttons[0]?.pressed);
        this.prevB = Boolean(pad.buttons[1]?.pressed);
        this.prevY = Boolean(pad.buttons[3]?.pressed);
        this.prevLB = Boolean(pad.buttons[4]?.pressed);
        this.prevRB = Boolean(pad.buttons[5]?.pressed);
        this.prevStart = Boolean(pad.buttons[9]?.pressed);
      }
      return;
    }

    const container = this.getActiveContainer();
    if (!container) return;

    // Don't hijack navigation while a live Arcade CRT minigame is running inside specialDialog
    if (container.querySelector('#arcade-crt-canvas')) {
      this.prevA = Boolean(pad.buttons[0]?.pressed);
      this.prevB = Boolean(pad.buttons[1]?.pressed);
      return;
    }

    // Smooth Right-Stick scrolling inside long Codex / Wheel / Options panels
    this.handleRightStickScroll(container, pad, dt);

    const dir = this.readNavDirection(pad);
    if (dir) {
      if (dir !== this.heldDir) {
        this.heldDir = dir;
        this.repeatTimer = 0.25;
        this.moveFocus(container, dir, onMoveSfx);
      } else {
        this.repeatTimer -= dt;
        if (this.repeatTimer <= 0) {
          this.repeatTimer = 0.12;
          this.moveFocus(container, dir, onMoveSfx);
        }
      }
    } else {
      this.heldDir = null;
      this.repeatTimer = 0;
    }

    const aDown = Boolean(pad.buttons[0]?.pressed);
    const bDown = Boolean(pad.buttons[1]?.pressed);
    const yDown = Boolean(pad.buttons[3]?.pressed);
    const lbDown = Boolean(pad.buttons[4]?.pressed);
    const rbDown = Boolean(pad.buttons[5]?.pressed);
    const startDown = Boolean(pad.buttons[9]?.pressed);

    if (yDown && !this.prevY) {
      floatingTooltip.toggleGamepadSuppress();
      onMoveSfx();
    }

    if (aDown && !this.prevA) {
      const focusables = this.getFocusables(container);
      const focusEl = this.getCurrentFocus(container, focusables) ?? this.pickDefaultFocusable(container, focusables);
      if (focusEl) {
        this.applyGamepadFocus(focusEl);
        focusEl.click();
      }
    }
    if (bDown && !this.prevB) {
      const backBtn =
        container.id === 'overlay-root'
          ? container.querySelector<HTMLButtonElement>('#btn-back-main, #studio-btn-back')
          : null;
      if (backBtn) {
        backBtn.click();
      } else {
        onBack();
      }
    }
    if (startDown && !this.prevStart) {
      const startRunBtn =
        container.id === 'overlay-root'
          ? container.querySelector<HTMLButtonElement>('#btn-start-run:not([disabled])')
          : null;
      if (startRunBtn) {
        startRunBtn.click();
      } else {
        onBack();
      }
    }
    if (lbDown && !this.prevLB) {
      this.cycleTabs(container, -1, onMoveSfx);
    }
    if (rbDown && !this.prevRB) {
      this.cycleTabs(container, 1, onMoveSfx);
    }

    this.prevA = aDown;
    this.prevB = bDown;
    this.prevY = yDown;
    this.prevLB = lbDown;
    this.prevRB = rbDown;
    this.prevStart = startDown;
  }
}
