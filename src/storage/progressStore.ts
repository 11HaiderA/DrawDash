import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  DEFAULT_PREFERENCES,
  DEFAULT_SAVE_DATA,
  LevelProgressRecord,
  SAVE_SCHEMA_VERSION,
  SaveData,
} from '../types/progress';
import { StarCount } from '../types/game';

const STORAGE_KEY = 'drawdash.save.v1';

function sanitizeStarCount(value: unknown): StarCount {
  if (value === 1 || value === 2 || value === 3) {
    return value;
  }
  return 0;
}

function sanitizeSaveData(raw: unknown): SaveData {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_SAVE_DATA };
  }

  const candidate = raw as Partial<SaveData>;
  const rawLevels = candidate.levels && typeof candidate.levels === 'object' ? candidate.levels : {};
  const cleanLevels: Record<number, LevelProgressRecord> = {};

  for (const [key, value] of Object.entries(rawLevels)) {
    const levelId = Number(key);
    if (!Number.isInteger(levelId) || levelId < 1 || levelId > 60) {
      continue;
    }
    if (value && typeof value === 'object') {
      const entry = value as Partial<LevelProgressRecord>;
      cleanLevels[levelId] = {
        completed: Boolean(entry.completed),
        bestStars: sanitizeStarCount(entry.bestStars),
      };
    }
  }

  const prefs = candidate.preferences;
  const highestUnlocked =
    typeof candidate.highestUnlockedLevel === 'number' &&
    Number.isFinite(candidate.highestUnlockedLevel)
      ? Math.max(1, Math.min(60, Math.floor(candidate.highestUnlockedLevel)))
      : 1;

  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    highestUnlockedLevel: highestUnlocked,
    levels: cleanLevels,
    preferences: {
      musicEnabled:
        typeof prefs?.musicEnabled === 'boolean'
          ? prefs.musicEnabled
          : DEFAULT_PREFERENCES.musicEnabled,
      soundEnabled:
        typeof prefs?.soundEnabled === 'boolean'
          ? prefs.soundEnabled
          : DEFAULT_PREFERENCES.soundEnabled,
      musicalInkEnabled:
        typeof prefs?.musicalInkEnabled === 'boolean'
          ? prefs.musicalInkEnabled
          : DEFAULT_PREFERENCES.musicalInkEnabled,
      hapticsEnabled:
        typeof prefs?.hapticsEnabled === 'boolean'
          ? prefs.hapticsEnabled
          : DEFAULT_PREFERENCES.hapticsEnabled,
    },
    hasSeenBrandIntro: Boolean(candidate.hasSeenBrandIntro),
    tutorialCompleted: Boolean(candidate.tutorialCompleted),
  };
}

export async function loadSaveData(): Promise<SaveData> {
  try {
    const json = await AsyncStorage.getItem(STORAGE_KEY);
    if (!json) {
      return { ...DEFAULT_SAVE_DATA };
    }
    const parsed: unknown = JSON.parse(json);
    return sanitizeSaveData(parsed);
  } catch {
    return { ...DEFAULT_SAVE_DATA };
  }
}

export async function persistSaveData(data: SaveData): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

export async function clearSaveData(): Promise<SaveData> {
  const fresh: SaveData = {
    ...DEFAULT_SAVE_DATA,
    preferences: { ...DEFAULT_PREFERENCES },
    levels: {},
  };
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
  return fresh;
}
