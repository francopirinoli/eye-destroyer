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
}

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
};

const STORAGE_KEY = 'eye_destroyer_settings_v1';

export function loadSettings(): GameSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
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
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota / private browsing errors
  }
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, Math.round(val)));
}
