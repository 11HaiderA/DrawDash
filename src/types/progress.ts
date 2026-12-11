import { StarCount } from './game';

export const SAVE_SCHEMA_VERSION = 1;

export interface UserPreferences {
  musicEnabled: boolean;
  soundEnabled: boolean;
  musicalInkEnabled: boolean;
  hapticsEnabled: boolean;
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
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  musicEnabled: true,
  soundEnabled: true,
  musicalInkEnabled: true,
  hapticsEnabled: true,
};

export const DEFAULT_SAVE_DATA: SaveData = {
  schemaVersion: SAVE_SCHEMA_VERSION,
  highestUnlockedLevel: 1,
  levels: {},
  preferences: DEFAULT_PREFERENCES,
  hasSeenBrandIntro: false,
  tutorialCompleted: false,
};
