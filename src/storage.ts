import type { PersistedData, TouchControlsMode } from './types';

const STORAGE_KEY = 'classic_modern_snake_v1';

const DEFAULT_DATA: PersistedData = {
  version: 1,
  highScore: 0,
  gamesPlayed: 0,
  settings: {
    muted: false,
    showTouchControls: 'auto',
  },
};

function isValidTouchMode(val: unknown): val is TouchControlsMode {
  return val === 'auto' || val === 'on' || val === 'off';
}

export function loadPersistedData(): PersistedData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_DATA);
    const parsed = JSON.parse(raw) as Partial<PersistedData>;
    if (parsed.version !== 1) return structuredClone(DEFAULT_DATA);

    return {
      version: 1,
      highScore: typeof parsed.highScore === 'number' && parsed.highScore >= 0 ? Math.floor(parsed.highScore) : 0,
      gamesPlayed: typeof parsed.gamesPlayed === 'number' && parsed.gamesPlayed >= 0 ? Math.floor(parsed.gamesPlayed) : 0,
      settings: {
        muted: typeof parsed.settings?.muted === 'boolean' ? parsed.settings.muted : false,
        showTouchControls: isValidTouchMode(parsed.settings?.showTouchControls)
          ? parsed.settings.showTouchControls
          : 'auto',
      },
    };
  } catch {
    return structuredClone(DEFAULT_DATA);
  }
}

export function savePersistedData(data: PersistedData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota or private browsing storage errors
  }
}
