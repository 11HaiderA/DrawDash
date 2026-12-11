import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import {
  BackIcon,
  CheckIcon,
  LockIcon,
  PlayIcon,
  StarGlyph,
} from '@/components/ui/Icons';
import { NotebookBackground } from '@/components/ui/NotebookBackground';
import { TOTAL_LEVELS, getLevelState } from '@/constants/worlds';
import { useApp } from '@/context/AppContext';
import { AudioService } from '@/services/audio';
import { HapticService } from '@/services/haptics';
import { Colors, FontFamilies, Radii, Shadows, Spacing, TouchTarget, Typography } from '@/theme';
import { LevelState, StarCount } from '@/types/game';

const ALL_LEVELS = Array.from({ length: TOTAL_LEVELS }, (_, idx) => idx + 1);
const COLUMNS = 4;
const GRID_GAP = 12;
const HORIZONTAL_PAD = 20;

/**
 * Unified Level Selection screen.
 * Displays all 60 levels seamlessly in one continuous grid without world divisions.
 */
export default function LevelSelectScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { saveData } = useApp();

  const tileSize = Math.floor(
    (Math.min(width, 480) - HORIZONTAL_PAD * 2 - GRID_GAP * (COLUMNS - 1)) / COLUMNS
  );

  const totalStars = Object.values(saveData.levels).reduce(
    (sum, item) => sum + item.bestStars,
    0
  );
  const maxStars = TOTAL_LEVELS * 3;
  const solvedCount = Object.values(saveData.levels).filter(
    (item) => item.completed
  ).length;
  const progressPct = Math.round((solvedCount / TOTAL_LEVELS) * 100);

  const handleOpenLevel = (levelId: number, state: LevelState) => {
    if (state === 'locked') {
      void HapticService.warning(saveData.preferences.hapticsEnabled);
      return;
    }
    AudioService.playClick();
    void HapticService.light(saveData.preferences.hapticsEnabled);
    router.push(`/play/${levelId}`);
  };

  return (
    <NotebookBackground>
      <SafeAreaView style={styles.safeArea}>
        {/* Header */}
        <View style={styles.header}>
          <Pressable
            onPress={() => {
              AudioService.playClick();
              void HapticService.light(saveData.preferences.hapticsEnabled);
              router.back();
            }}
            style={({ pressed }) => [styles.backBtn, pressed && { transform: [{ translateY: 2 }] }]}
            accessibilityRole="button"
            accessibilityLabel="Back to Main Menu"
          >
            <BackIcon size={20} color="#06343F" />
          </Pressable>

          <Text style={styles.headerTitle}>All Levels</Text>

          <Pressable
            onPress={() => handleOpenLevel(saveData.highestUnlockedLevel, 'unlocked')}
            style={({ pressed }) => [styles.quickPlayBtn, pressed && { transform: [{ translateY: 2 }] }]}
            accessibilityRole="button"
            accessibilityLabel={`Play level ${saveData.highestUnlockedLevel}`}
          >
            <PlayIcon size={12} color={Colors.pureWhite} />
            <Text style={styles.quickPlayText}>Lv {saveData.highestUnlockedLevel}</Text>
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Unified Progress Banner */}
          <View style={styles.summaryCard}>
            <View style={styles.summaryTopRow}>
              <View style={styles.summaryStat}>
                <Svg width={20} height={20} viewBox="0 0 24 24">
                  <Path
                    d="M12 2.8l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.6l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z"
                    fill="#FFB020"
                    stroke="#E08A00"
                    strokeWidth={1.6}
                    strokeLinejoin="round"
                  />
                </Svg>
                <View>
                  <Text style={styles.statNumber}>
                    {totalStars} <Text style={styles.statDenom}>/ {maxStars}</Text>
                  </Text>
                  <Text style={styles.statLabel}>Stars Earned</Text>
                </View>
              </View>

              <View style={styles.summaryDivider} />

              <View style={styles.summaryStat}>
                <View style={styles.solvedIconCircle}>
                  <CheckIcon size={12} color={Colors.pureWhite} />
                </View>
                <View>
                  <Text style={styles.statNumber}>
                    {solvedCount} <Text style={styles.statDenom}>/ {TOTAL_LEVELS}</Text>
                  </Text>
                  <Text style={styles.statLabel}>Levels Solved</Text>
                </View>
              </View>
            </View>

            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${Math.max(4, progressPct)}%` },
                ]}
              />
            </View>
          </View>

          {/* Single Unified Grid of All 60 Levels */}
          <View style={styles.grid}>
            {ALL_LEVELS.map((levelId) => {
              const state = getLevelState(levelId, saveData);
              const isCurrent =
                state === 'unlocked' && levelId === saveData.highestUnlockedLevel;
              const bestStars: StarCount = saveData.levels[levelId]?.bestStars ?? 0;

              return (
                <Pressable
                  key={levelId}
                  onPress={() => handleOpenLevel(levelId, state)}
                  disabled={state === 'locked'}
                  accessibilityRole="button"
                  accessibilityLabel={`Level ${levelId}, ${state}`}
                  style={({ pressed }) => [
                    styles.levelTile,
                    { width: tileSize, height: tileSize + 4 },
                    state === 'locked' && styles.tileLocked,
                    state === 'unlocked' && styles.tileUnlocked,
                    isCurrent && styles.tileCurrent,
                    state === 'completed' && styles.tileCompleted,
                    state === 'perfect' && styles.tilePerfect,
                    pressed && state !== 'locked' && styles.tilePressed,
                  ]}
                >
                  {isCurrent ? (
                    <View style={styles.nextPill}>
                      <Text style={styles.nextPillText}>NEXT</Text>
                    </View>
                  ) : state === 'completed' || state === 'perfect' ? (
                    <View
                      style={[
                        styles.stateBadge,
                        {
                          backgroundColor:
                            state === 'perfect'
                              ? Colors.bubblegumPink
                              : Colors.brightSkyCyan,
                        },
                      ]}
                    >
                      <CheckIcon size={10} color={Colors.pureWhite} />
                    </View>
                  ) : null}

                  <Text
                    style={[
                      styles.levelNumber,
                      state === 'locked' && styles.numberLocked,
                      isCurrent && styles.numberCurrent,
                      state === 'perfect' && styles.numberPerfect,
                    ]}
                  >
                    {levelId}
                  </Text>

                  {state === 'locked' ? (
                    <LockIcon size={14} color="#7DA3AE" />
                  ) : (
                    <View style={styles.miniStars}>
                      {[1, 2, 3].map((idx) => (
                        <StarGlyph
                          key={idx}
                          size={11}
                          filled={bestStars >= idx}
                          color={
                            state === 'perfect'
                              ? Colors.bubblegumPink
                              : Colors.brightSkyCyan
                          }
                        />
                      ))}
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
      </SafeAreaView>
    </NotebookBackground>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: HORIZONTAL_PAD,
    paddingVertical: Spacing.md,
  },
  backBtn: {
    width: TouchTarget.minSize,
    height: TouchTarget.minSize,
    borderRadius: Radii.pill,
    backgroundColor: Colors.pureWhite,
    borderWidth: 1.5,
    borderColor: '#CFE4EC',
    borderBottomWidth: 4,
    borderBottomColor: '#C1DCE5',
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.subtle,
  },
  headerTitle: {
    ...Typography.h2,
    color: '#06343F',
  },
  quickPlayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 40,
    paddingHorizontal: 14,
    borderRadius: Radii.pill,
    backgroundColor: Colors.brightSkyCyan,
    borderWidth: 1.5,
    borderColor: '#0A9AB5',
    borderBottomWidth: 4,
    borderBottomColor: '#0A9AB5',
  },
  quickPlayText: {
    fontFamily: FontFamilies.displayBold,
    fontSize: 13,
    color: Colors.pureWhite,
  },
  scrollContent: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    paddingHorizontal: HORIZONTAL_PAD,
    paddingBottom: Spacing.xxl,
    gap: Spacing.lg,
  },
  summaryCard: {
    backgroundColor: Colors.pureWhite,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: '#D5E8EE',
    borderBottomWidth: 5,
    borderBottomColor: '#C4DCE4',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    gap: Spacing.md,
    ...Shadows.subtle,
  },
  summaryTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  summaryStat: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  summaryDivider: {
    width: 1.5,
    height: 30,
    backgroundColor: '#DCEBF0',
  },
  solvedIconCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Colors.deepCeruleanTeal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statNumber: {
    fontFamily: FontFamilies.bodyExtraBold,
    fontSize: 16,
    color: '#06343F',
  },
  statDenom: {
    fontFamily: FontFamilies.bodySemiBold,
    fontSize: 13,
    color: '#6A838C',
  },
  statLabel: {
    fontFamily: FontFamilies.bodySemiBold,
    fontSize: 11,
    color: '#5A737C',
  },
  progressTrack: {
    height: 8,
    borderRadius: 999,
    backgroundColor: '#EAF4F7',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: Colors.brightSkyCyan,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GRID_GAP,
  },
  levelTile: {
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    gap: 5,
    position: 'relative',
  },
  tileLocked: {
    backgroundColor: '#F3F8FA',
    borderWidth: 1.5,
    borderColor: '#DCEAEF',
    borderBottomWidth: 4,
    borderBottomColor: '#CEDEE4',
    opacity: 0.85,
  },
  tileUnlocked: {
    backgroundColor: Colors.pureWhite,
    borderWidth: 2,
    borderColor: Colors.deepCeruleanTeal,
    borderBottomWidth: 5,
    borderBottomColor: '#075E6A',
    ...Shadows.subtle,
  },
  tileCurrent: {
    backgroundColor: '#EBFBFF',
    borderWidth: 2.2,
    borderColor: Colors.brightSkyCyan,
    borderBottomWidth: 5,
    borderBottomColor: '#0A9AB5',
    ...Shadows.button,
  },
  tileCompleted: {
    backgroundColor: Colors.pureWhite,
    borderWidth: 2,
    borderColor: '#4FD3EC',
    borderBottomWidth: 5,
    borderBottomColor: '#12A8C4',
    ...Shadows.subtle,
  },
  tilePerfect: {
    backgroundColor: '#FFF7FB',
    borderWidth: 2,
    borderColor: Colors.bubblegumPink,
    borderBottomWidth: 5,
    borderBottomColor: '#CC2F72',
    ...Shadows.subtle,
  },
  tilePressed: {
    transform: [{ translateY: 2 }, { scale: 0.96 }],
  },
  nextPill: {
    position: 'absolute',
    top: -8,
    backgroundColor: Colors.brightSkyCyan,
    borderRadius: Radii.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderWidth: 1.5,
    borderColor: Colors.pureWhite,
  },
  nextPillText: {
    fontFamily: FontFamilies.bodyExtraBold,
    fontSize: 9,
    color: Colors.pureWhite,
    letterSpacing: 0.6,
  },
  stateBadge: {
    position: 'absolute',
    top: 5,
    right: 5,
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  levelNumber: {
    fontFamily: FontFamilies.displayBold,
    fontSize: 20,
    color: '#06343F',
  },
  numberLocked: {
    color: '#7A9AA5',
  },
  numberCurrent: {
    color: '#008CA6',
  },
  numberPerfect: {
    color: '#C72C6E',
  },
  miniStars: {
    flexDirection: 'row',
    gap: 3,
  },
});
