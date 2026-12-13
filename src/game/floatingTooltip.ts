/**
 * Unified Viewport-Clamped Floating Pixel-Art Tooltip Engine (v5.0 Phase 3)
 *
 * Works seamlessly across all 3 input modes:
 * - Desktop Mouse: Instant hover with 4-quadrant flip & viewport clamping.
 * - Gamepad / Keyboard: Automatically floats beside the `.gp-focused` / `:focus` element
 *   (toggleable on demand with Gamepad Y / Triangle).
 * - Mobile / Touch: Tap-to-Inspect pins the tooltip with a crisp dismiss button and optional
 *   inline action button (e.g., FUSE / AUTO-LINK) so zero-scroll icon grids stay effortless.
 *
 * Uses Top-Layer `popover="manual"` so tooltips ALWAYS stack cleanly above open `<dialog>` modals.
 */

export interface FloatingTooltipStat {
  label: string;
  value: string;
}

export interface FloatingTooltipTier {
  label: string;
  text: string;
  active?: boolean;
}

export interface FloatingTooltipTag {
  text: string;
  color?: string;
  iconUrl?: string;
  state?: string;
}

export interface FloatingTooltipAction {
  label: string;
  onClick: () => void;
}

export interface FloatingTooltipContent {
  accentColor?: string;
  iconUrl?: string;
  iconUrl2?: string;
  title: string;
  badge?: string;
  subtitle?: string;
  body?: string;
  lore?: string;
  stats?: FloatingTooltipStat[];
  tiers?: FloatingTooltipTier[];
  tags?: FloatingTooltipTag[];
  hint?: string;
  action?: FloatingTooltipAction;
}

export interface AnchorBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export interface FloatingTooltipRect {
  left: number;
  top: number;
  placement: 'right' | 'left' | 'top' | 'bottom' | 'clamped';
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Pure 4-quadrant smart placement + strict viewport clamp so floating tooltips
 * never clip off desktop, handheld (640x360), or mobile-landscape (844x390) viewports.
 */
export function computeFloatingTooltipRect(
  anchor: AnchorBox,
  tipW: number,
  tipH: number,
  viewportW: number,
  viewportH: number,
  gap = 10,
  margin = 8,
): FloatingTooltipRect {
  const safeW = Math.max(120, Math.min(tipW, viewportW - margin * 2));
  const safeH = Math.max(48, Math.min(tipH, viewportH - margin * 2));
  const maxLeft = Math.max(margin, viewportW - safeW - margin);
  const maxTop = Math.max(margin, viewportH - safeH - margin);

  const clampX = (x: number) => Math.round(Math.max(margin, Math.min(maxLeft, x)));
  const clampY = (y: number) => Math.round(Math.max(margin, Math.min(maxTop, y)));

  const centeredY = anchor.top + anchor.height / 2 - safeH / 2;
  const centeredX = anchor.left + anchor.width / 2 - safeW / 2;

  // 1. Prefer RIGHT of anchor (ideal for Wheel slots, left-pane grids, Options rows)
  if (anchor.right + gap + safeW <= viewportW - margin) {
    return {
      left: Math.round(anchor.right + gap),
      top: clampY(centeredY),
      placement: 'right',
    };
  }

  // 2. Flip LEFT of anchor
  if (anchor.left - gap - safeW >= margin) {
    return {
      left: Math.round(anchor.left - gap - safeW),
      top: clampY(centeredY),
      placement: 'left',
    };
  }

  // 3. Flip ABOVE anchor
  if (anchor.top - gap - safeH >= margin) {
    return {
      left: clampX(centeredX),
      top: Math.round(anchor.top - gap - safeH),
      placement: 'top',
    };
  }

  // 4. Flip BELOW anchor
  if (anchor.bottom + gap + safeH <= viewportH - margin) {
    return {
      left: clampX(centeredX),
      top: Math.round(anchor.bottom + gap),
      placement: 'bottom',
    };
  }

  // 5. Tight tiny-screen fallback: place on side with most room and strictly clamp inside viewport
  const spaceRight = viewportW - anchor.right;
  const spaceLeft = anchor.left;
  const spaceTop = anchor.top;
  const spaceBottom = viewportH - anchor.bottom;
  const best = Math.max(spaceRight, spaceLeft, spaceTop, spaceBottom);

  if (best === spaceRight) {
    return { left: clampX(anchor.right + gap), top: clampY(centeredY), placement: 'clamped' };
  }
  if (best === spaceLeft) {
    return { left: clampX(anchor.left - gap - safeW), top: clampY(centeredY), placement: 'clamped' };
  }
  if (best === spaceTop) {
    return { left: clampX(centeredX), top: clampY(anchor.top - gap - safeH), placement: 'clamped' };
  }
  return { left: clampX(centeredX), top: clampY(anchor.bottom + gap), placement: 'clamped' };
}

export class FloatingPixelTooltip {
  private el: HTMLElement | null = null;
  private registry = new Map<string, () => FloatingTooltipContent | null>();
  private activeAnchor: HTMLElement | null = null;
  private activeAction: (() => void) | null = null;
  private hideTimer: number | null = null;
  private pinned = false;
  private visible = false;
  private gamepadSuppressed = false;
  private installed = false;

  install(): void {
    if (this.installed || typeof document === 'undefined') return;
    this.installed = true;
    this.ensureElement();

    document.addEventListener(
      'pointerover',
      (e) => {
        if (e.pointerType === 'touch' || this.pinned) return;
        const target = e.target instanceof Element ? e.target : null;
        const trigger = target?.closest<HTMLElement>('[data-ftip-key], [data-ftip-title]') ?? null;
        if (!trigger) return;
        if (trigger === this.activeAnchor && this.visible) {
          this.clearHideTimer();
          return;
        }
        this.showForElement(trigger, false);
      },
      true,
    );

    document.addEventListener(
      'pointerout',
      (e) => {
        if (e.pointerType === 'touch' || this.pinned || !this.activeAnchor) return;
        const related = e.relatedTarget instanceof Node ? e.relatedTarget : null;
        if (related && (this.activeAnchor.contains(related) || this.el?.contains(related))) {
          return;
        }
        const target = e.target instanceof Element ? e.target : null;
        const trigger = target?.closest<HTMLElement>('[data-ftip-key], [data-ftip-title]') ?? null;
        if (trigger === this.activeAnchor) {
          this.scheduleHide(90);
        }
      },
      true,
    );

    document.addEventListener(
      'focusin',
      (e) => {
        if (this.pinned) return;
        const target = e.target instanceof HTMLElement ? e.target : null;
        const trigger = target?.closest<HTMLElement>('[data-ftip-key], [data-ftip-title]') ?? null;
        if (!trigger) {
          if (this.visible) this.hide();
          return;
        }
        if (this.gamepadSuppressed && document.body?.dataset.gpNav === 'true') {
          this.hide();
          return;
        }
        this.showForElement(trigger, false);
      },
      true,
    );

    document.addEventListener(
      'focusout',
      (e) => {
        if (this.pinned || !this.activeAnchor) return;
        const next = e.relatedTarget instanceof Node ? e.relatedTarget : null;
        if (next && (this.activeAnchor.contains(next) || this.el?.contains(next))) return;
        this.scheduleHide(60);
      },
      true,
    );

    // Touch tap-to-inspect & outside click dismiss for pinned tooltips
    document.addEventListener(
      'pointerdown',
      (e) => {
        const target = e.target instanceof Element ? e.target : null;
        if (!target) return;

        // Allow clicking buttons inside a pinned tooltip (close X or action CTA)
        if (this.el && this.el.contains(target)) {
          return;
        }

        if (e.pointerType === 'touch') {
          const trigger = target.closest<HTMLElement>('[data-ftip-touch-inspect], [data-ftip-key], [data-ftip-title]');
          const wantsTouchPin =
            trigger &&
            (trigger.hasAttribute('data-ftip-touch-inspect') ||
              trigger.classList.contains('grimoire-tile') ||
              trigger.classList.contains('opt-help-badge') ||
              trigger.classList.contains('pause-item-chip') ||
              trigger.classList.contains('mini-power-chip') ||
              trigger.classList.contains('comp-mark-stamp') ||
              trigger.classList.contains('relic-icon-tile'));
          if (wantsTouchPin && trigger) {
            if (this.pinned && this.activeAnchor === trigger) {
              this.hide();
            } else {
              this.showForElement(trigger, true);
            }
            return;
          }
          if (this.pinned) {
            this.hide();
          }
          return;
        }

        if (this.pinned) {
          this.hide();
        }
      },
      true,
    );

    window.addEventListener(
      'resize',
      () => {
        if (this.visible && this.activeAnchor) {
          this.reposition();
        }
      },
      { passive: true },
    );

    document.addEventListener(
      'scroll',
      () => {
        if (!this.visible || !this.activeAnchor) return;
        if (!this.activeAnchor.isConnected) {
          this.hide();
          return;
        }
        const r = this.activeAnchor.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) {
          this.hide();
          return;
        }
        this.reposition();
      },
      { capture: true, passive: true },
    );

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && this.pinned) {
        this.hide();
      }
    });
  }

  private ensureElement(): HTMLElement {
    if (this.el && this.el.isConnected) return this.el;
    const el = document.createElement('div');
    el.id = 'floating-pixel-tooltip';
    el.className = 'ftip-card';
    el.setAttribute('role', 'tooltip');
    el.setAttribute('aria-hidden', 'true');
    if ('popover' in el) {
      el.setAttribute('popover', 'manual');
    }
    el.addEventListener('click', (e) => {
      const target = e.target instanceof Element ? e.target : null;
      if (!target) return;
      if (target.closest('.ftip-close-btn')) {
        e.stopPropagation();
        this.hide();
        return;
      }
      if (target.closest('.ftip-action-btn') && this.activeAction) {
        e.stopPropagation();
        const fn = this.activeAction;
        this.hide();
        fn();
      }
    });
    document.body.appendChild(el);
    this.el = el;
    return el;
  }

  register(key: string, provider: () => FloatingTooltipContent | null): void {
    this.registry.set(key, provider);
  }

  clearPrefix(prefix: string): void {
    for (const k of this.registry.keys()) {
      if (k.startsWith(prefix)) {
        this.registry.delete(k);
      }
    }
    if (this.activeAnchor?.dataset.ftipKey?.startsWith(prefix)) {
      this.hide();
    }
  }

  isVisible(): boolean {
    return this.visible;
  }

  isGamepadSuppressed(): boolean {
    return this.gamepadSuppressed;
  }

  toggleGamepadSuppress(): boolean {
    this.gamepadSuppressed = !this.gamepadSuppressed;
    if (this.gamepadSuppressed) {
      this.hide();
    } else if (typeof document !== 'undefined') {
      const focused =
        document.querySelector<HTMLElement>('.gp-focused[data-ftip-key], .gp-focused[data-ftip-title]') ??
        (document.activeElement instanceof HTMLElement
          ? document.activeElement.closest<HTMLElement>('[data-ftip-key], [data-ftip-title]')
          : null);
      if (focused) {
        this.showForElement(focused, false);
      }
    }
    return this.gamepadSuppressed;
  }

  resolveContent(trigger: HTMLElement): FloatingTooltipContent | null {
    const key = trigger.dataset.ftipKey;
    if (key) {
      const provider = this.registry.get(key);
      if (provider) return provider();
    }
    const title = trigger.dataset.ftipTitle;
    if (!title) return null;
    return {
      title,
      badge: trigger.dataset.ftipBadge || undefined,
      subtitle: trigger.dataset.ftipSub || undefined,
      body: trigger.dataset.ftipBody || undefined,
      lore: trigger.dataset.ftipLore || undefined,
      accentColor: trigger.dataset.ftipAccent || undefined,
      hint: trigger.dataset.ftipHint || undefined,
    };
  }

  showForElement(trigger: HTMLElement, pinned = false): void {
    this.install();
    this.clearHideTimer();
    const content = this.resolveContent(trigger);
    if (!content) {
      this.hide();
      return;
    }

    const el = this.ensureElement();
    this.activeAnchor = trigger;
    this.activeAction = content.action?.onClick ?? null;
    this.pinned = pinned;
    this.visible = true;

    const accent = content.accentColor ?? '#d4a64a';
    el.style.setProperty('--ftip-col', accent);
    el.classList.toggle('is-pinned', pinned);

    const iconsHtml =
      content.iconUrl || content.iconUrl2
        ? `<div class="ftip-icons">
             ${content.iconUrl ? `<img class="pixel-icon-img" src="${content.iconUrl}" alt="" width="30" height="30" />` : ''}
             ${content.iconUrl2 ? `<span class="ftip-plus">+</span><img class="pixel-icon-img" src="${content.iconUrl2}" alt="" width="28" height="28" />` : ''}
           </div>`
        : '';

    const statsHtml =
      content.stats && content.stats.length > 0
        ? `<div class="ftip-stats">
             ${content.stats
               .map((s) => `<span><small>${escapeHtml(s.label)}</small> <strong>${escapeHtml(s.value)}</strong></span>`)
               .join('')}
           </div>`
        : '';

    const tiersHtml =
      content.tiers && content.tiers.length > 0
        ? `<div class="ftip-tiers">
             ${content.tiers
               .map(
                 (t) =>
                   `<div class="ftip-tier-line ${t.active ? 'active' : ''}"><strong>${escapeHtml(t.label)}:</strong> ${escapeHtml(t.text)}</div>`,
               )
               .join('')}
           </div>`
        : '';

    const tagsHtml =
      content.tags && content.tags.length > 0
        ? `<div class="ftip-tags">
             ${content.tags
               .map(
                 (t) =>
                   `<span class="ftip-tag" style="${t.color ? `border-color:${t.color};color:${t.color}` : ''}">
                      ${t.iconUrl ? `<img class="pixel-icon-img" src="${t.iconUrl}" alt="" width="14" height="14" />` : ''}
                      <span>${escapeHtml(t.text)}</span>
                      ${t.state ? `<em>${escapeHtml(t.state)}</em>` : ''}
                    </span>`,
               )
               .join('')}
           </div>`
        : '';

    const actionHtml =
      pinned && content.action
        ? `<div class="ftip-action-row">
             <button type="button" class="rpg-btn tiny primary ftip-action-btn">${escapeHtml(content.action.label)}</button>
           </div>`
        : '';

    const hintHtml = content.hint ? `<div class="ftip-hint">${escapeHtml(content.hint)}</div>` : '';

    el.innerHTML = `
      <div class="ftip-head">
        ${iconsHtml}
        <div class="ftip-head-meta">
          <div class="ftip-title-row">
            <strong style="color:${accent}">${escapeHtml(content.title)}</strong>
            ${content.badge ? `<span class="ftip-badge">${escapeHtml(content.badge)}</span>` : ''}
          </div>
          ${content.subtitle ? `<small class="ftip-sub">${escapeHtml(content.subtitle)}</small>` : ''}
        </div>
        ${pinned ? `<button type="button" class="ftip-close-btn" aria-label="Close Tooltip">&times;</button>` : ''}
      </div>
      ${content.body ? `<p class="ftip-body">${escapeHtml(content.body)}</p>` : ''}
      ${statsHtml}
      ${tiersHtml}
      ${tagsHtml}
      ${content.lore ? `<p class="ftip-lore">&ldquo;${escapeHtml(content.lore)}&rdquo;</p>` : ''}
      ${actionHtml}
      ${hintHtml}
    `;

    el.setAttribute('aria-hidden', 'false');
    el.classList.add('is-open');

    // Mount into Top Layer above any active <dialog> via Popover API (graceful fallback if unavailable)
    const popoverEl = el as HTMLElement & { showPopover?: () => void; hidePopover?: () => void };
    if (typeof popoverEl.showPopover === 'function') {
      try {
        if (el.matches(':popover-open')) {
          popoverEl.hidePopover?.();
        }
        popoverEl.showPopover();
      } catch {
        // Fallback: keep element visible in normal fixed layer
      }
    } else {
      const openDialogs = Array.from(document.querySelectorAll<HTMLDialogElement>('dialog[open]'));
      const host = openDialogs.length > 0 ? openDialogs[openDialogs.length - 1] : document.body;
      if (el.parentElement !== host) {
        host.appendChild(el);
      }
    }

    this.reposition();
  }

  reposition(): void {
    if (!this.el || !this.activeAnchor || !this.visible) return;
    const rect = this.activeAnchor.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      this.hide();
      return;
    }

    // Measure actual rendered tooltip dimensions after content injection
    const tipRect = this.el.getBoundingClientRect();
    const tipW = tipRect.width || 300;
    const tipH = tipRect.height || 140;

    const pos = computeFloatingTooltipRect(
      rect,
      tipW,
      tipH,
      window.innerWidth,
      window.innerHeight,
      10,
      8,
    );

    this.el.style.left = `${pos.left}px`;
    this.el.style.top = `${pos.top}px`;
    this.el.dataset.placement = pos.placement;
  }

  private clearHideTimer(): void {
    if (this.hideTimer !== null) {
      window.clearTimeout(this.hideTimer);
      this.hideTimer = null;
    }
  }

  private scheduleHide(delayMs: number): void {
    this.clearHideTimer();
    this.hideTimer = window.setTimeout(() => {
      this.hide();
    }, delayMs);
  }

  hide(): void {
    this.clearHideTimer();
    this.visible = false;
    this.pinned = false;
    this.activeAnchor = null;
    this.activeAction = null;
    if (!this.el) return;
    this.el.classList.remove('is-open', 'is-pinned');
    this.el.setAttribute('aria-hidden', 'true');
    if ('hidePopover' in this.el) {
      try {
        if (this.el.matches(':popover-open')) {
          this.el.hidePopover();
        }
      } catch {
        // ignore
      }
    }
  }
}

export const floatingTooltip = new FloatingPixelTooltip();
