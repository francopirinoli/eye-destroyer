/**
 * Unified Persistent Storage & Native Shell Bridge (v5.0 Phase 5)
 *
 * - On Web / itch.io HTML5 / Capacitor Android: uses `window.localStorage` safely.
 * - On Electron PC Desktop (`window.eyeDesktop` injected by `desktop/preload.cjs`):
 *   reads and writes atomically to `<userData>/eye-destroyer-save.json` so saves survive
 *   reinstalls and folder moves, while mirroring to `localStorage` as a backup!
 */

export interface EyeDesktopBridge {
  readonly isDesktop: true;
  readonly platform: string;
  readStorageSync: (key: string) => string | null;
  writeStorageSync: (key: string, value: string) => void;
  removeStorageSync: (key: string) => void;
  toggleFullscreen: () => void;
  isFullscreenSync?: () => boolean;
  quitApp: () => void;
}

interface DesktopAwareWindow extends Window {
  eyeDesktop?: EyeDesktopBridge;
}

function getDesktopBridge(): EyeDesktopBridge | null {
  if (typeof window === 'undefined') return null;
  const bridge = (window as DesktopAwareWindow).eyeDesktop;
  return bridge && bridge.isDesktop ? bridge : null;
}

export function isDesktopShell(): boolean {
  return getDesktopBridge() !== null;
}

export function getStorageItem(key: string): string | null {
  const bridge = getDesktopBridge();
  if (bridge) {
    try {
      const nativeVal = bridge.readStorageSync(key);
      if (nativeVal !== null && nativeVal !== undefined) return nativeVal;
      // Seamless one-time migration from browser localStorage if desktop file is empty
      if (typeof localStorage !== 'undefined') {
        const legacy = localStorage.getItem(key);
        if (legacy !== null) {
          bridge.writeStorageSync(key, legacy);
          return legacy;
        }
      }
      return null;
    } catch {
      // Fallback to localStorage below
    }
  }
  if (typeof localStorage === 'undefined') return null;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function setStorageItem(key: string, value: string): boolean {
  let wrote = false;
  const bridge = getDesktopBridge();
  if (bridge) {
    try {
      bridge.writeStorageSync(key, value);
      wrote = true;
    } catch {
      // Fall through to localStorage
    }
  }
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(key, value);
      wrote = true;
    } catch {
      // Ignore quota / private browsing errors
    }
  }
  return wrote;
}

export function removeStorageItem(key: string): void {
  const bridge = getDesktopBridge();
  if (bridge) {
    try {
      bridge.removeStorageSync(key);
    } catch {
      // ignore
    }
  }
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.removeItem(key);
    } catch {
      // ignore
    }
  }
}

export function quitDesktopApp(): boolean {
  const bridge = getDesktopBridge();
  if (!bridge) return false;
  try {
    bridge.quitApp();
    return true;
  } catch {
    return false;
  }
}

export function toggleNativeFullscreen(): boolean {
  const bridge = getDesktopBridge();
  if (bridge) {
    try {
      bridge.toggleFullscreen();
      return true;
    } catch {
      // fallback below
    }
  }
  if (typeof document === 'undefined') return false;
  try {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void document.documentElement.requestFullscreen?.();
    }
    return true;
  } catch {
    return false;
  }
}

export function isNativeFullscreenActive(): boolean {
  const bridge = getDesktopBridge();
  if (bridge?.isFullscreenSync) {
    try {
      return Boolean(bridge.isFullscreenSync());
    } catch {
      // fallback below
    }
  }
  return typeof document !== 'undefined' && Boolean(document.fullscreenElement);
}
