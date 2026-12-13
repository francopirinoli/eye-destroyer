import { getStorageItem, setStorageItem } from './storageAdapter';

export type BindableAction =
  | 'moveUp'
  | 'moveDown'
  | 'moveLeft'
  | 'moveRight'
  | 'aimUp'
  | 'aimDown'
  | 'aimLeft'
  | 'aimRight'
  | 'dash'
  | 'centralEye'
  | 'bomb'
  | 'scroll'
  | 'interact'
  | 'wheel'
  | 'pause'
  | 'mute'
  | 'music'
  | 'restart';

export type KeyBindings = Record<BindableAction, [string, string | null]>;

export type GamepadAction =
  | 'fire'
  | 'dash'
  | 'centralEye'
  | 'bomb'
  | 'scroll'
  | 'interact'
  | 'wheel'
  | 'pause';

export type GamepadBindings = Record<GamepadAction, number>;

export type GamepadAimMode = 'auto_fire' | 'trigger_fire';
export type GamepadGlyphPreference = 'auto' | 'xbox' | 'playstation' | 'nintendo';
export type GamepadGlyphFamily = 'xbox' | 'playstation' | 'nintendo';
export type ActiveInputDevice = 'kbm' | 'gamepad' | 'touch';
export type TouchControlsMode = 'auto' | 'on' | 'off';
export type AudioQualityPreference = 'auto' | 'high' | 'balanced' | 'low';
export type ResolvedAudioQuality = 'high' | 'balanced' | 'low';
export type GraphicsQualityPreference = 'auto' | 'high' | 'performance';
export type ResolvedGraphicsQuality = 'high' | 'performance';

export function detectLowPowerDevice(): { cores: number; isTouchPrimary: boolean } {
  const cores = typeof navigator !== 'undefined' && navigator.hardwareConcurrency ? navigator.hardwareConcurrency : 4;
  const isTouchPrimary =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;
  return { cores, isTouchPrimary };
}

export function resolveAudioQuality(pref: AudioQualityPreference): ResolvedAudioQuality {
  if (pref !== 'auto') return pref;
  const { cores, isTouchPrimary } = detectLowPowerDevice();
  if (cores <= 2) return 'low';
  if (isTouchPrimary || cores <= 6) return 'balanced';
  return 'balanced';
}

export function resolveGraphicsQuality(pref: GraphicsQualityPreference): ResolvedGraphicsQuality {
  if (pref !== 'auto') return pref;
  const { cores, isTouchPrimary } = detectLowPowerDevice();
  if (isTouchPrimary || cores <= 4) return 'performance';
  return 'high';
}

export interface GamepadSettings {
  enabled: boolean;
  deadzone: number; // 10..35 (percentage)
  aimMode: GamepadAimMode;
  glyphStyle: GamepadGlyphPreference;
  vibration: boolean;
  bindings: GamepadBindings;
}

export interface TouchSettings {
  mode: TouchControlsMode;
  opacity: number; // 35..100 (percentage)
  scale: number; // 80..130 (percentage)
}

export interface GameSettings {
  masterVolume: number; // 0..100
  musicVolume: number; // 0..100
  sfxVolume: number; // 0..100
  screenShake: boolean;
  showDamageNumbers: boolean;
  showItemTooltips: boolean;
  crtScanlines: boolean;
  hostileOutlines: boolean;
  playerShotOpacity: number; // 45..100
  audioQuality: AudioQualityPreference;
  graphicsQuality: GraphicsQualityPreference;
  keybinds: KeyBindings;
  gamepad: GamepadSettings;
  touch: TouchSettings;
}

export const BINDABLE_ACTION_META: { id: BindableAction; label: string; group: 'movement' | 'combat' | 'menus' }[] = [
  { id: 'moveUp', label: 'Move Up', group: 'movement' },
  { id: 'moveDown', label: 'Move Down', group: 'movement' },
  { id: 'moveLeft', label: 'Move Left', group: 'movement' },
  { id: 'moveRight', label: 'Move Right', group: 'movement' },
  { id: 'aimUp', label: 'Aim / Fire Up', group: 'movement' },
  { id: 'aimDown', label: 'Aim / Fire Down', group: 'movement' },
  { id: 'aimLeft', label: 'Aim / Fire Left', group: 'movement' },
  { id: 'aimRight', label: 'Aim / Fire Right', group: 'movement' },
  { id: 'dash', label: 'Dash / Blink', group: 'combat' },
  { id: 'centralEye', label: 'Central Eye Active', group: 'combat' },
  { id: 'bomb', label: 'Plant Bomb', group: 'combat' },
  { id: 'scroll', label: 'Cast Scroll / Rune', group: 'combat' },
  { id: 'interact', label: 'Interact / Talk / Swap', group: 'combat' },
  { id: 'wheel', label: '8-Stalk Ocular Wheel', group: 'menus' },
  { id: 'pause', label: 'Pause Menu', group: 'menus' },
  { id: 'mute', label: 'Mute All Audio', group: 'menus' },
  { id: 'music', label: 'Toggle Music', group: 'menus' },
  { id: 'restart', label: 'Hold to Quick-Restart', group: 'menus' },
];

export const GAMEPAD_ACTION_META: { id: GamepadAction; label: string; hint: string }[] = [
  { id: 'fire', label: 'Fire Eye Rays', hint: 'Manual override (Right Stick also auto-fires by default)' },
  { id: 'dash', label: 'Dash / Spectral Blink', hint: 'Quick evade with i-frames' },
  { id: 'centralEye', label: 'Central Eye Active', hint: 'Unleash charged Central Lens beam/power' },
  { id: 'bomb', label: 'Plant Alchemical Bomb', hint: 'Drop & push bombs to breach secret walls' },
  { id: 'scroll', label: 'Cast Scroll / Rune', hint: 'Trigger held consumable scroll' },
  { id: 'interact', label: 'Interact / Talk / Swap', hint: 'Open chests, talk to NPCs, use altars & cabinets' },
  { id: 'wheel', label: '8-Stalk Ocular Wheel', hint: 'Rearrange stalks & fuse duplicate eyes' },
  { id: 'pause', label: 'Pause Menu', hint: 'Open Expedition Pause & Options' },
];

export const DEFAULT_KEYBINDS: KeyBindings = {
  moveUp: ['KeyW', null],
  moveDown: ['KeyS', null],
  moveLeft: ['KeyA', null],
  moveRight: ['KeyD', null],
  aimUp: ['ArrowUp', null],
  aimDown: ['ArrowDown', null],
  aimLeft: ['ArrowLeft', null],
  aimRight: ['ArrowRight', null],
  dash: ['ShiftLeft', 'KeyC'],
  centralEye: ['Space', null],
  bomb: ['KeyQ', 'KeyB'],
  scroll: ['KeyF', null],
  interact: ['KeyE', null],
  wheel: ['Tab', 'KeyI'],
  pause: ['Escape', 'KeyP'],
  mute: ['KeyM', null],
  music: ['KeyN', null],
  restart: ['KeyR', null],
};

/** Standard Gamepad API button indices (Xbox / PlayStation / Switch Pro mapping). */
export const DEFAULT_GAMEPAD_BINDINGS: GamepadBindings = {
  fire: 7, // RT / R2 / ZR
  dash: 6, // LT / L2 / ZL
  centralEye: 4, // LB / L1 / L
  bomb: 5, // RB / R1 / R
  interact: 0, // A / Cross / B
  scroll: 2, // X / Square / Y
  wheel: 8, // View / Share / Minus
  pause: 9, // Menu / Options / Plus
};

export const DEFAULT_GAMEPAD_SETTINGS: GamepadSettings = {
  enabled: true,
  deadzone: 18,
  aimMode: 'auto_fire',
  glyphStyle: 'auto',
  vibration: true,
  bindings: { ...DEFAULT_GAMEPAD_BINDINGS },
};

export const DEFAULT_TOUCH_SETTINGS: TouchSettings = {
  mode: 'auto',
  opacity: 72,
  scale: 100,
};

export const DEFAULT_SETTINGS: GameSettings = {
  masterVolume: 80,
  musicVolume: 75,
  sfxVolume: 85,
  screenShake: true,
  showDamageNumbers: true,
  showItemTooltips: true,
  crtScanlines: false,
  hostileOutlines: true,
  playerShotOpacity: 78,
  audioQuality: 'auto',
  graphicsQuality: 'auto',
  keybinds: cloneKeybinds(DEFAULT_KEYBINDS),
  gamepad: cloneGamepadSettings(DEFAULT_GAMEPAD_SETTINGS),
  touch: { ...DEFAULT_TOUCH_SETTINGS },
};

export function cloneKeybinds(kb: KeyBindings): KeyBindings {
  const out = {} as KeyBindings;
  for (const meta of BINDABLE_ACTION_META) {
    const pair = kb[meta.id] ?? DEFAULT_KEYBINDS[meta.id];
    out[meta.id] = [pair[0], pair[1]];
  }
  return out;
}

export function cloneGamepadSettings(gp: GamepadSettings): GamepadSettings {
  return {
    enabled: gp.enabled,
    deadzone: gp.deadzone,
    aimMode: gp.aimMode,
    glyphStyle: gp.glyphStyle,
    vibration: gp.vibration,
    bindings: { ...gp.bindings },
  };
}

export function cloneTouchSettings(t?: TouchSettings): TouchSettings {
  if (!t) return { ...DEFAULT_TOUCH_SETTINGS };
  return {
    mode: t.mode,
    opacity: t.opacity,
    scale: t.scale,
  };
}

export function cloneSettings(s: GameSettings): GameSettings {
  return {
    ...s,
    keybinds: cloneKeybinds(s.keybinds),
    gamepad: cloneGamepadSettings(s.gamepad),
    touch: cloneTouchSettings(s.touch),
  };
}

/** Rebinds a keyboard slot with automatic conflict swapping so no action is ever silently wiped. */
export function rebindKeyAction(
  keybinds: KeyBindings,
  action: BindableAction,
  slot: 0 | 1,
  newCode: string | null,
): KeyBindings {
  const next = cloneKeybinds(keybinds);
  const prevCode = next[action][slot];
  if (newCode === prevCode) return next;

  if (newCode !== null) {
    // If same action already has newCode in the other slot, swap slots cleanly without leaving primary null
    if (slot === 0 && next[action][1] === newCode) {
      next[action][1] = next[action][0];
      next[action][0] = newCode;
      return next;
    }
    if (slot === 1 && next[action][0] === newCode) {
      if (prevCode !== null) {
        next[action][0] = prevCode;
        next[action][1] = newCode;
      }
      return next;
    }
    // Check all other actions for conflicts and swap!
    for (const meta of BINDABLE_ACTION_META) {
      if (meta.id === action) continue;
      if (next[meta.id][0] === newCode) {
        next[meta.id][0] = prevCode ?? next[meta.id][1] ?? DEFAULT_KEYBINDS[meta.id][0];
      } else if (next[meta.id][1] === newCode) {
        next[meta.id][1] = prevCode;
      }
    }
  } else if (slot === 0) {
    // Primary key cannot be empty; promote secondary if present, otherwise ignore
    if (next[action][1]) {
      next[action][0] = next[action][1]!;
      next[action][1] = null;
    }
    return next;
  }

  next[action][slot] = newCode as string;
  return next;
}

/** Rebinds a Standard Gamepad button index with automatic conflict swapping. */
export function rebindGamepadAction(
  bindings: GamepadBindings,
  action: GamepadAction,
  newButtonIndex: number,
): GamepadBindings {
  const next: GamepadBindings = { ...bindings };
  const clamped = Math.max(0, Math.min(16, Math.floor(newButtonIndex)));
  const prev = next[action];
  if (prev === clamped) return next;

  for (const meta of GAMEPAD_ACTION_META) {
    if (meta.id !== action && next[meta.id] === clamped) {
      next[meta.id] = prev;
    }
  }
  next[action] = clamped;
  return next;
}

export function detectGamepadGlyphFamily(padId: string | null | undefined): GamepadGlyphFamily {
  const lower = (padId ?? '').toLowerCase();
  if (
    lower.includes('dualsense') ||
    lower.includes('dualshock') ||
    lower.includes('playstation') ||
    lower.includes('054c') ||
    lower.includes('sony')
  ) {
    return 'playstation';
  }
  if (
    lower.includes('nintendo') ||
    lower.includes('switch') ||
    lower.includes('joy-con') ||
    lower.includes('pro controller') ||
    lower.includes('057e')
  ) {
    return 'nintendo';
  }
  return 'xbox';
}

export function resolveGlyphFamily(
  pref: GamepadGlyphPreference,
  detected: GamepadGlyphFamily,
): GamepadGlyphFamily {
  return pref === 'auto' ? detected : pref;
}

/** Formats a DOM KeyboardEvent.code into a crisp HUD/pixel-font friendly key label. */
export function formatKeyCode(code: string | null): string {
  if (!code) return '---';
  if (code.startsWith('Key') && code.length === 4) return code.slice(3).toUpperCase();
  if (code.startsWith('Digit') && code.length === 6) return code.slice(5);
  switch (code) {
    case 'Space':
      return 'SPC';
    case 'ShiftLeft':
    case 'ShiftRight':
      return 'SHIFT';
    case 'ControlLeft':
    case 'ControlRight':
      return 'CTRL';
    case 'AltLeft':
    case 'AltRight':
      return 'ALT';
    case 'Escape':
      return 'ESC';
    case 'Tab':
      return 'TAB';
    case 'Enter':
      return 'ENT';
    case 'Backspace':
      return 'BKSP';
    case 'ArrowUp':
      return 'UP';
    case 'ArrowDown':
      return 'DN';
    case 'ArrowLeft':
      return 'LT';
    case 'ArrowRight':
      return 'RT';
    case 'BracketLeft':
      return '[';
    case 'BracketRight':
      return ']';
    case 'Semicolon':
      return ';';
    case 'Quote':
      return "'";
    case 'Comma':
      return ',';
    case 'Period':
      return '.';
    case 'Slash':
      return '/';
    case 'Backquote':
      return '`';
    default:
      return code.replace(/^Numpad/, 'NP').slice(0, 6).toUpperCase();
  }
}

/** Formats a Standard Gamepad button index into a crisp pixel-font-safe label for Xbox/PS/Nintendo. */
export function formatGamepadButton(btnIdx: number, family: GamepadGlyphFamily): string {
  if (family === 'playstation') {
    const ps: Record<number, string> = {
      0: 'X',
      1: 'O',
      2: 'SQ',
      3: 'TRI',
      4: 'L1',
      5: 'R1',
      6: 'L2',
      7: 'R2',
      8: 'SHR',
      9: 'OPT',
      10: 'L3',
      11: 'R3',
      12: 'D-U',
      13: 'D-D',
      14: 'D-L',
      15: 'D-R',
    };
    return ps[btnIdx] ?? `B${btnIdx}`;
  }
  if (family === 'nintendo') {
    const nin: Record<number, string> = {
      0: 'B',
      1: 'A',
      2: 'Y',
      3: 'X',
      4: 'L',
      5: 'R',
      6: 'ZL',
      7: 'ZR',
      8: '-',
      9: '+',
      10: 'L3',
      11: 'R3',
      12: 'D-U',
      13: 'D-D',
      14: 'D-L',
      15: 'D-R',
    };
    return nin[btnIdx] ?? `B${btnIdx}`;
  }
  const xbox: Record<number, string> = {
    0: 'A',
    1: 'B',
    2: 'X',
    3: 'Y',
    4: 'LB',
    5: 'RB',
    6: 'LT',
    7: 'RT',
    8: 'VIEW',
    9: 'MENU',
    10: 'LS',
    11: 'RS',
    12: 'D-U',
    13: 'D-D',
    14: 'D-L',
    15: 'D-R',
  };
  return xbox[btnIdx] ?? `B${btnIdx}`;
}

export interface ControlPrompts {
  device: ActiveInputDevice;
  dash: string;
  centralEye: string;
  bomb: string;
  scroll: string;
  interact: string;
  wheel: string;
  pause: string;
  mute: string;
  music: string;
}

/** Builds live HUD/world prompt strings adapting automatically to custom keybinds OR connected controller glyphs! */
export function buildControlPrompts(
  settings: GameSettings,
  activeDevice: ActiveInputDevice,
  detectedFamily: GamepadGlyphFamily,
): ControlPrompts {
  if (activeDevice === 'touch') {
    return {
      device: 'touch',
      dash: 'DASH',
      centralEye: 'EYE',
      bomb: 'BOMB',
      scroll: 'SCROLL',
      interact: 'TAP',
      wheel: 'WHEEL',
      pause: 'PAUSE',
      mute: 'MUTE',
      music: 'BGM',
    };
  }
  const family = resolveGlyphFamily(settings.gamepad.glyphStyle, detectedFamily);
  if (activeDevice === 'gamepad' && settings.gamepad.enabled) {
    const gb = settings.gamepad.bindings;
    return {
      device: 'gamepad',
      dash: formatGamepadButton(gb.dash, family),
      centralEye: formatGamepadButton(gb.centralEye, family),
      bomb: formatGamepadButton(gb.bomb, family),
      scroll: formatGamepadButton(gb.scroll, family),
      interact: formatGamepadButton(gb.interact, family),
      wheel: formatGamepadButton(gb.wheel, family),
      pause: formatGamepadButton(gb.pause, family),
      mute: formatKeyCode(settings.keybinds.mute[0]),
      music: formatKeyCode(settings.keybinds.music[0]),
    };
  }
  const kb = settings.keybinds;
  return {
    device: 'kbm',
    dash: formatKeyCode(kb.dash[0]),
    centralEye: formatKeyCode(kb.centralEye[0]),
    bomb: formatKeyCode(kb.bomb[0]),
    scroll: formatKeyCode(kb.scroll[0]),
    interact: formatKeyCode(kb.interact[0]),
    wheel: formatKeyCode(kb.wheel[0]),
    pause: formatKeyCode(kb.pause[0]),
    mute: formatKeyCode(kb.mute[0]),
    music: formatKeyCode(kb.music[0]),
  };
}

const STORAGE_KEY = 'eye_destroyer_settings_v1';

export function loadSettings(): GameSettings {
  try {
    const raw = getStorageItem(STORAGE_KEY);
    if (!raw) return cloneSettings(DEFAULT_SETTINGS);
    const parsed = JSON.parse(raw) as Partial<GameSettings>;

    const keybinds = cloneKeybinds(DEFAULT_KEYBINDS);
    if (parsed.keybinds && typeof parsed.keybinds === 'object') {
      for (const meta of BINDABLE_ACTION_META) {
        const entry = (parsed.keybinds as Partial<KeyBindings>)[meta.id];
        if (Array.isArray(entry) && typeof entry[0] === 'string' && entry[0].length > 0) {
          keybinds[meta.id] = [entry[0], typeof entry[1] === 'string' && entry[1].length > 0 ? entry[1] : null];
        }
      }
    }

    const gpRaw = parsed.gamepad as Partial<GamepadSettings> | undefined;
    const gpBindings: GamepadBindings = { ...DEFAULT_GAMEPAD_BINDINGS };
    if (gpRaw?.bindings && typeof gpRaw.bindings === 'object') {
      for (const meta of GAMEPAD_ACTION_META) {
        const b = gpRaw.bindings[meta.id];
        if (typeof b === 'number' && Number.isInteger(b) && b >= 0 && b <= 16) {
          gpBindings[meta.id] = b;
        }
      }
    }

    return {
      masterVolume: clampInt(parsed.masterVolume, 0, 100, DEFAULT_SETTINGS.masterVolume),
      musicVolume: clampInt(parsed.musicVolume, 0, 100, DEFAULT_SETTINGS.musicVolume),
      sfxVolume: clampInt(parsed.sfxVolume, 0, 100, DEFAULT_SETTINGS.sfxVolume),
      screenShake: typeof parsed.screenShake === 'boolean' ? parsed.screenShake : DEFAULT_SETTINGS.screenShake,
      showDamageNumbers:
        typeof parsed.showDamageNumbers === 'boolean'
          ? parsed.showDamageNumbers
          : DEFAULT_SETTINGS.showDamageNumbers,
      showItemTooltips:
        typeof parsed.showItemTooltips === 'boolean'
          ? parsed.showItemTooltips
          : DEFAULT_SETTINGS.showItemTooltips,
      crtScanlines: typeof parsed.crtScanlines === 'boolean' ? parsed.crtScanlines : DEFAULT_SETTINGS.crtScanlines,
      hostileOutlines:
        typeof parsed.hostileOutlines === 'boolean' ? parsed.hostileOutlines : DEFAULT_SETTINGS.hostileOutlines,
      playerShotOpacity: clampInt(parsed.playerShotOpacity, 45, 100, DEFAULT_SETTINGS.playerShotOpacity),
      audioQuality:
        parsed.audioQuality === 'high' ||
        parsed.audioQuality === 'balanced' ||
        parsed.audioQuality === 'low' ||
        parsed.audioQuality === 'auto'
          ? parsed.audioQuality
          : DEFAULT_SETTINGS.audioQuality,
      graphicsQuality:
        parsed.graphicsQuality === 'high' ||
        parsed.graphicsQuality === 'performance' ||
        parsed.graphicsQuality === 'auto'
          ? parsed.graphicsQuality
          : DEFAULT_SETTINGS.graphicsQuality,
      keybinds,
      gamepad: {
        enabled: typeof gpRaw?.enabled === 'boolean' ? gpRaw.enabled : DEFAULT_GAMEPAD_SETTINGS.enabled,
        deadzone: clampInt(gpRaw?.deadzone, 10, 35, DEFAULT_GAMEPAD_SETTINGS.deadzone),
        aimMode:
          gpRaw?.aimMode === 'trigger_fire' || gpRaw?.aimMode === 'auto_fire'
            ? gpRaw.aimMode
            : DEFAULT_GAMEPAD_SETTINGS.aimMode,
        glyphStyle:
          gpRaw?.glyphStyle === 'xbox' ||
          gpRaw?.glyphStyle === 'playstation' ||
          gpRaw?.glyphStyle === 'nintendo' ||
          gpRaw?.glyphStyle === 'auto'
            ? gpRaw.glyphStyle
            : DEFAULT_GAMEPAD_SETTINGS.glyphStyle,
        vibration: typeof gpRaw?.vibration === 'boolean' ? gpRaw.vibration : DEFAULT_GAMEPAD_SETTINGS.vibration,
        bindings: gpBindings,
      },
      touch: {
        mode:
          parsed.touch?.mode === 'on' || parsed.touch?.mode === 'off' || parsed.touch?.mode === 'auto'
            ? parsed.touch.mode
            : DEFAULT_TOUCH_SETTINGS.mode,
        opacity: clampInt(parsed.touch?.opacity, 35, 100, DEFAULT_TOUCH_SETTINGS.opacity),
        scale: clampInt(parsed.touch?.scale, 80, 130, DEFAULT_TOUCH_SETTINGS.scale),
      },
    };
  } catch {
    return cloneSettings(DEFAULT_SETTINGS);
  }
}

export function saveSettings(settings: GameSettings): void {
  setStorageItem(STORAGE_KEY, JSON.stringify(settings));
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, Math.round(val)));
}
