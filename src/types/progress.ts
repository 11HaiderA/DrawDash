import { StarCount } from './game';

export const SAVE_SCHEMA_VERSION = 2;

export interface UserPreferences {
  /** Master SFX bus: bounces, impacts, UI clicks, victory stingers (Spec 5) */
  soundEnabled: boolean;
  /** Musical Ink bus: pentatonic drawing chimes only (Spec 4 / 5.1) */
  musicalInkEnabled: boolean;
  /** Ambiance / BGM bus */
  musicEnabled: boolean;
  /** Haptic channel: independent vibration control */
  hapticsEnabled: boolean;
  /** Cinematic Golden Finish slow-motion camera (reduced-motion friendly toggle) */
  cinematicEnabled: boolean;
}

export interface LevelProgressRecord {
  completed: boolean;
  bestStars: StarCount;
}

export interface SaveData {
  schemaVersion: number;
  highestUnlockedLevel: number;
  levels: Record<number, LevelProgressRecord>;
  preferences: UserPreferences;
  hasSeenBrandIntro: boolean;
  tutorialCompleted: boolean;
  /** Spec 3.4: ghost trajectory persists across restarts but dies when leaving the level. */
  ghostTrails: Record<number, number[]>;
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  musicEnabled: true,
  soundEnabled: true,
  musicalInkEnabled: true,
  hapticsEnabled: true,
  cinematicEnabled: true,
};

export const DEFAULT_SAVE_DATA: SaveData = {
  schemaVersion: SAVE_SCHEMA_VERSION,
  highestUnlockedLevel: 1,
  levels: {},
  preferences: DEFAULT_PREFERENCES,
  hasSeenBrandIntro: false,
  tutorialCompleted: false,
  ghostTrails: {},
};
