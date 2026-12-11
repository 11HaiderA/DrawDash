import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { TOTAL_LEVELS } from '../constants/worlds';
import { AudioService } from '../services/audio';
import { clearSaveData, loadSaveData, persistSaveData } from '../storage/progressStore';
import { StarCount } from '../types/game';
import { DEFAULT_SAVE_DATA, SaveData, UserPreferences } from '../types/progress';

interface AppContextValue {
  isReady: boolean;
  loadError: string | null;
  saveData: SaveData;
  retryInit: () => void;
  updatePreferences: (patch: Partial<UserPreferences>) => Promise<void>;
  markBrandIntroSeen: () => Promise<void>;
  markTutorialCompleted: () => Promise<void>;
  recordLevelCompletion: (levelId: number, stars: StarCount) => Promise<void>;
  /** Spec 3.4: retained per level until the player solves it, then destroyed. */
  saveGhostTrail: (levelId: number, points: readonly number[]) => Promise<void>;
  clearGhostTrail: (levelId: number) => Promise<void>;
  resetAllProgress: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [isReady, setIsReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveData, setSaveData] = useState<SaveData>(DEFAULT_SAVE_DATA);

  const initialize = useCallback(async () => {
    setLoadError(null);
    setIsReady(false);
    try {
      const loaded = await loadSaveData();
      setSaveData(loaded);
      void AudioService.init(loaded.preferences);
      setIsReady(true);
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : 'Unable to load saved DrawDash data.'
      );
      setIsReady(true);
    }
  }, []);

  useEffect(() => {
    void initialize();
  }, [initialize]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      AudioService.setAppActive(next === 'active');
    });
    return () => sub.remove();
  }, []);

  const commitSave = useCallback(async (updater: (prev: SaveData) => SaveData) => {
    setSaveData((prev) => {
      const next = updater(prev);
      AudioService.syncPreferences(next.preferences);
      void persistSaveData(next).catch(() => {
        // Storage failures should not crash active UI interactions
      });
      return next;
    });
  }, []);

  const updatePreferences = useCallback(
    async (patch: Partial<UserPreferences>) => {
      await commitSave((prev) => ({
        ...prev,
        preferences: { ...prev.preferences, ...patch },
      }));
    },
    [commitSave]
  );

  const markBrandIntroSeen = useCallback(async () => {
    await commitSave((prev) =>
      prev.hasSeenBrandIntro ? prev : { ...prev, hasSeenBrandIntro: true }
    );
  }, [commitSave]);

  const markTutorialCompleted = useCallback(async () => {
    await commitSave((prev) =>
      prev.tutorialCompleted ? prev : { ...prev, tutorialCompleted: true }
    );
  }, [commitSave]);

  const recordLevelCompletion = useCallback(
    async (levelId: number, stars: StarCount) => {
      await commitSave((prev) => {
        const existing = prev.levels[levelId];
        const bestStars = Math.max(existing?.bestStars ?? 0, stars) as StarCount;
        const nextUnlocked = Math.min(
          TOTAL_LEVELS,
          Math.max(prev.highestUnlockedLevel, levelId + 1)
        );
        return {
          ...prev,
          highestUnlockedLevel: nextUnlocked,
          levels: {
            ...prev.levels,
            [levelId]: {
              completed: true,
              bestStars,
            },
          },
        };
      });
    },
    [commitSave]
  );

  const saveGhostTrail = useCallback(
    async (levelId: number, points: readonly number[]) => {
      if (!Array.isArray(points) || points.length < 4) return;
      await commitSave((prev) => ({
        ...prev,
        ghostTrails: { ...prev.ghostTrails, [levelId]: Array.from(points) },
      }));
    },
    [commitSave]
  );

  const clearGhostTrail = useCallback(
    async (levelId: number) => {
      await commitSave((prev) => {
        if (!prev.ghostTrails[levelId]) return prev;
        const nextTrails = { ...prev.ghostTrails };
        delete nextTrails[levelId];
        return { ...prev, ghostTrails: nextTrails };
      });
    },
    [commitSave]
  );

  const resetAllProgress = useCallback(async () => {
    const fresh = await clearSaveData();
    setSaveData(fresh);
  }, []);

  return (
    <AppContext.Provider
      value={{
        isReady,
        loadError,
        saveData,
        retryInit: () => void initialize(),
        updatePreferences,
        markBrandIntroSeen,
        markTutorialCompleted,
        recordLevelCompletion,
        saveGhostTrail,
        clearGhostTrail,
        resetAllProgress,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
