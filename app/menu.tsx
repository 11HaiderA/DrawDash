import React, { useCallback } from 'react';
import { Href, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import HomeScreen from '@/screens/HomeScreen';
import { TOTAL_LEVELS } from '@/constants/worlds';
import { useApp } from '@/context/AppContext';
import { AudioService } from '@/services/audio';
import { HapticService } from '@/services/haptics';

/**
 * Main Menu / Home Screen (`/menu`).
 * Connects HomeScreen to saved player progress, safe-area insets, and Expo Router navigation.
 */
export default function MainMenuScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { saveData } = useApp();

  const totalStars = Object.values(saveData.levels).reduce(
    (sum, item) => sum + item.bestStars,
    0
  );
  const completedCount = Object.values(saveData.levels).filter(
    (item) => item.completed
  ).length;
  const maxStars = TOTAL_LEVELS * 3;

  const navigateWithFeedback = useCallback(
    (target: Href) => {
      AudioService.playClick();
      void HapticService.light(saveData.preferences.hapticsEnabled);
      router.push(target);
    },
    [router, saveData.preferences.hapticsEnabled]
  );

  return (
    <HomeScreen
      stars={totalStars}
      maxStars={maxStars}
      level={saveData.highestUnlockedLevel}
      solved={completedCount}
      totalLevels={TOTAL_LEVELS}
      onPlay={() => navigateWithFeedback(`/play/${saveData.highestUnlockedLevel}`)}
      onLevels={() => navigateWithFeedback('/levels')}
      onHowToPlay={() => navigateWithFeedback('/how-to-play')}
      onSettings={() => navigateWithFeedback('/settings')}
      topInset={insets.top}
    />
  );
}
