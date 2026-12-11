import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  DEFAULT_PREFERENCES,
  DEFAULT_SAVE_DATA,
  LevelProgressRecord,
  SAVE_SCHEMA_VERSION,
  SaveData,
} from '../types/progress';
import { StarCount } from '../types/game';
import { TOTAL_LEVELS } from '../constants/worlds';

const STORAGE_KEY = 'drawdash.save.v1';

/** Ghost buffer hard cap mirrors PhysicsConfig.ghostMaxPoints (kept local to avoid a physics import). */
const GHOST_MAX_POINTS = 200;

function sanitizeStarCount(value: unknown): StarCount {
  if (value === 1 || value === 2 || value === 3) {
    return value;
  }
  return 0;
}

/**
 * Ghost trails are persisted as flat [x0, y0, x1, y1, ...] numeric arrays so
 * 200 points cost ~3.2 KB and never materialise object garbage on load (Spec 7).
 */
function sanitizeGhostTrails(raw: unknown): Record<number, number[]> {
  const result: Record<number, number[]> = {};
  if (!raw || typeof raw !== 'object') return result;

  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    const levelId = Number(key);
    if (!Number.isInteger(levelId) || levelId < 1 || levelId > TOTAL_LEVELS) continue;
    if (!Array.isArray(value)) continue;

    const flat: number[] = [];
    const limit = Math.min(value.length, GHOST_MAX_POINTS * 2);
    for (let i = 0; i < limit; i += 1) {
      const n = value[i];
      if (typeof n !== 'number' || !Number.isFinite(n)) {
        flat.length = 0;
        break;
      }
      flat.push(Math.round(n * 10) / 10);
    }
    if (flat.length >= 4) {
      result[levelId] = flat;
    }
  }
  return result;
}

function sanitizeSaveData(raw: unknown): SaveData {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_SAVE_DATA, levels: {}, ghostTrails: {} };
  }

  const candidate = raw as Partial<SaveData>;
  const rawLevels = candidate.levels && typeof candidate.levels === 'object' ? candidate.levels : {};
  const cleanLevels: Record<number, LevelProgressRecord> = {};

  for (const [key, value] of Object.entries(rawLevels)) {
    const levelId = Number(key);
    if (!Number.isInteger(levelId) || levelId < 1 || levelId > TOTAL_LEVELS) {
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
      ? Math.max(1, Math.min(TOTAL_LEVELS, Math.floor(candidate.highestUnlockedLevel)))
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
      cinematicEnabled:
        typeof prefs?.cinematicEnabled === 'boolean'
          ? prefs.cinematicEnabled
          : DEFAULT_PREFERENCES.cinematicEnabled,
    },
    hasSeenBrandIntro: Boolean(candidate.hasSeenBrandIntro),
    tutorialCompleted: Boolean(candidate.tutorialCompleted),
    ghostTrails: sanitizeGhostTrails(candidate.ghostTrails),
  };
}

export async function loadSaveData(): Promise<SaveData> {
  try {
    const json = await AsyncStorage.getItem(STORAGE_KEY);
    if (!json) {
      return { ...DEFAULT_SAVE_DATA, levels: {}, ghostTrails: {} };
    }
    const parsed: unknown = JSON.parse(json);
    return sanitizeSaveData(parsed);
  } catch {
    return { ...DEFAULT_SAVE_DATA, levels: {}, ghostTrails: {} };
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
    ghostTrails: {},
  };
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
  return fresh;
}
