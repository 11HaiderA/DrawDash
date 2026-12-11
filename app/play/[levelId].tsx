import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FinaleCompletedModal } from '@/components/gameplay/FinaleCompletedModal';
import { InkMeter, evaluatePreviewStars } from '@/components/gameplay/InkMeter';
import { LevelCompletedModal } from '@/components/gameplay/LevelCompletedModal';
import { LevelFailedModal } from '@/components/gameplay/LevelFailedModal';
import { PauseModal } from '@/components/gameplay/PauseModal';
import {
  PlaygroundPhysicsCanvas,
  PlaygroundPhysicsHandle,
} from '@/components/gameplay/PlaygroundPhysicsCanvas';
import { PlayfieldViewport } from '@/components/gameplay/PlayfieldViewport';
import { Button } from '@/components/ui/Button';
import { PauseIcon, RestartIcon, UndoIcon } from '@/components/ui/Icons';
import { NotebookBackground } from '@/components/ui/NotebookBackground';
import { TOTAL_LEVELS } from '@/constants/worlds';
import { getLevelById } from '@/levels';
import { useApp } from '@/context/AppContext';
import { AudioService } from '@/services/audio';
import { HapticService } from '@/services/haptics';
import { Colors, FontFamilies, Radii, Shadows, Spacing, TouchTarget, Typography } from '@/theme';
import { GameSessionState, InkMeterSnapshot, StarCount } from '@/types/game';

const INITIAL_INK: InkMeterSnapshot = {
  activeInk: 0,
  attemptInk: 0,
  activeStrokeCount: 0,
  attemptStrokeCount: 0,
};

/**
 * Gameplay screen integrating live Matter.js physics, Skia rendering,
 * dual Active/Attempt Ink Meter, Undo/Restart, and completion/failure flows.
 */
export default function GameplayScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ levelId?: string }>();
  const { saveData, recordLevelCompletion } = useApp();

  const levelId = useMemo(() => {
    const parsed = Number(params.levelId);
    if (!Number.isFinite(parsed)) return 1;
    return Math.max(1, Math.min(TOTAL_LEVELS, Math.floor(parsed)));
  }, [params.levelId]);

  const level = useMemo(() => getLevelById(levelId), [levelId]);

  const physicsRef = useRef<PlaygroundPhysicsHandle | null>(null);
  const sessionStateRef = useRef<GameSessionState>('READY');
  const prePauseStateRef = useRef<'READY' | 'SIMULATING'>('READY');
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [sessionState, setSessionState] = useState<GameSessionState>('READY');
  sessionStateRef.current = sessionState;
  const [inkSnapshot, setInkSnapshot] = useState<InkMeterSnapshot>(INITIAL_INK);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [showInactivityHint, setShowInactivityHint] = useState(false);

  const showTransientNotice = useCallback((message: string) => {
    setStatusNotice(message);
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => {
      setStatusNotice(null);
    }, 2200);
  }, []);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    };
  }, []);

  const handleRestart = useCallback(() => {
    physicsRef.current?.reset();
    setInkSnapshot(INITIAL_INK);
    setStatusNotice(null);
    setShowInactivityHint(false);
    prePauseStateRef.current = 'READY';
    sessionStateRef.current = 'READY';
    setSessionState('READY');
  }, []);

  useEffect(() => {
    setInkSnapshot(INITIAL_INK);
    setStatusNotice(null);
    setShowInactivityHint(false);
    prePauseStateRef.current = 'READY';
    sessionStateRef.current = 'READY';
    setSessionState('READY');
  }, [levelId]);

  const pauseGame = useCallback(() => {
    setSessionState((current) => {
      if (current === 'READY' || current === 'SIMULATING') {
        prePauseStateRef.current = current;
        return 'PAUSED';
      }
      return current;
    });
  }, []);

  const resumeGame = useCallback(() => {
    setSessionState((current) =>
      current === 'PAUSED' ? prePauseStateRef.current : current
    );
  }, []);

  // Auto-pause physics when app goes to background/inactive
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active') {
        pauseGame();
      }
    });
    return () => sub.remove();
  }, [pauseGame]);

  // Android hardware back toggles Pause during active gameplay
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (sessionState === 'READY' || sessionState === 'SIMULATING') {
        pauseGame();
        return true;
      }
      if (sessionState === 'PAUSED') {
        resumeGame();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [pauseGame, resumeGame, sessionState]);

  const handleFirstStrokeReleased = useCallback(() => {
    setStatusNotice(null);
    setSessionState((prev) => (prev === 'READY' ? 'SIMULATING' : prev));
  }, []);

  const handleStrokeRejected = useCallback(
    (reason: 'too_short' | 'penetration' | 'body_limit') => {
      if (reason === 'penetration') {
        showTransientNotice('Cannot draw inside the ball, cup, or obstacles');
      } else if (reason === 'body_limit') {
        showTransientNotice('Drawing limit reached — Undo or Restart to continue');
      } else {
        showTransientNotice('Draw a slightly longer stroke');
      }
    },
    [showTransientNotice]
  );

  const handleUndo = () => {
    if (sessionState === 'PAUSED' || sessionState === 'COMPLETED' || sessionState === 'FAILED') {
      return;
    }
    const didUndo = physicsRef.current?.undo() ?? false;
    if (didUndo) {
      showTransientNotice('Undid latest drawing · Attempt ink preserved');
    }
  };

  const handleCompleted = useCallback(() => {
    if (
      sessionStateRef.current === 'COMPLETED' ||
      sessionStateRef.current === 'FAILED'
    ) {
      return;
    }
    sessionStateRef.current = 'COMPLETED';
    setSessionState('COMPLETED');
    const earned: StarCount = evaluatePreviewStars(inkSnapshot, level.inkThresholds);
    AudioService.playLevelComplete();
    void HapticService.success(saveData.preferences.hapticsEnabled);
    void recordLevelCompletion(level.id, earned);
  }, [
    inkSnapshot,
    level.id,
    level.inkThresholds,
    recordLevelCompletion,
    saveData.preferences.hapticsEnabled,
  ]);

  const handleFailed = useCallback(() => {
    if (
      sessionStateRef.current === 'COMPLETED' ||
      sessionStateRef.current === 'FAILED'
    ) {
      return;
    }
    sessionStateRef.current = 'FAILED';
    setSessionState('FAILED');
    AudioService.playLevelFail();
    void HapticService.warning(saveData.preferences.hapticsEnabled);
  }, [saveData.preferences.hapticsEnabled]);

  const handleGoHome = () => {
    setSessionState('MENU');
    router.replace('/menu');
  };

  const handleNextLevel = () => {
    if (level.id < TOTAL_LEVELS) {
      router.replace(`/play/${level.id + 1}`);
    } else {
      handleGoHome();
    }
  };

  const isFinale = level.id === TOTAL_LEVELS;
  const earnedStars = evaluatePreviewStars(inkSnapshot, level.inkThresholds);

  return (
    <NotebookBackground showMarginLine={false}>
      <SafeAreaView style={styles.safeArea}>
        {/* Top Header */}
        <View style={styles.topBar}>
          <View style={styles.levelBadge}>
            <Text style={styles.levelBadgeText}>LVL {level.id}</Text>
          </View>

          <InkMeter ink={inkSnapshot} thresholds={level.inkThresholds} />

          <Pressable
            onPress={() => {
              AudioService.playClick();
              void HapticService.light(saveData.preferences.hapticsEnabled);
              pauseGame();
            }}
            style={styles.pauseBtn}
            accessibilityRole="button"
            accessibilityLabel="Pause Game"
          >
            <PauseIcon size={20} color={Colors.deepCeruleanTeal} />
          </Pressable>
        </View>

        {/* Main 400 x 700 Uniformly Scaled Playground */}
        <View style={styles.playgroundContainer}>
          <PlayfieldViewport>
            {(transform) => (
              <PlaygroundPhysicsCanvas
                ref={physicsRef}
                level={level}
                transform={transform}
                sessionState={sessionState}
                onFirstStrokeReleased={handleFirstStrokeReleased}
                onInkChange={setInkSnapshot}
                onStrokeRejected={handleStrokeRejected}
                onInactivityChange={setShowInactivityHint}
                onCompleted={handleCompleted}
                onFailed={handleFailed}
              />
            )}
          </PlayfieldViewport>

          {showInactivityHint ? (
            <View style={styles.noticePill}>
              <Text style={styles.noticeText}>
                Ball resting? Draw another stroke or tap Restart anytime.
              </Text>
            </View>
          ) : statusNotice ? (
            <View style={styles.noticePill}>
              <Text style={styles.noticeText}>{statusNotice}</Text>
            </View>
          ) : sessionState === 'READY' ? (
            <View style={styles.phaseHintPill}>
              <Text style={styles.phaseHintText}>
                Draw a path & release to start physics
              </Text>
            </View>
          ) : null}
        </View>

        {/* Bottom Controls (Restart & Undo — no Hints in v1.0) */}
        <View style={styles.bottomSection}>
          <View style={styles.bottomControls}>
            <Button
              label="Restart"
              onPress={handleRestart}
              variant={showInactivityHint ? 'primary' : 'outline'}
              leftIcon={
                <RestartIcon
                  size={18}
                  color={showInactivityHint ? Colors.pureWhite : Colors.deepCeruleanTeal}
                />
              }
              style={styles.controlBtn}
            />
            <Button
              label="Undo"
              onPress={handleUndo}
              variant="ghost"
              disabled={inkSnapshot.activeStrokeCount === 0}
              leftIcon={<UndoIcon size={18} color={Colors.pureBlack} />}
              style={styles.controlBtn}
            />
          </View>
        </View>

        {/* Modals & Overlays */}
        <PauseModal
          visible={sessionState === 'PAUSED'}
          levelNumber={level.id}
          onResume={resumeGame}
          onRestart={handleRestart}
          onHome={handleGoHome}
        />

        <LevelCompletedModal
          visible={sessionState === 'COMPLETED' && !isFinale}
          levelNumber={level.id}
          stars={earnedStars}
          attemptInk={inkSnapshot.attemptInk}
          hasNextLevel={level.id < TOTAL_LEVELS}
          onReplay={handleRestart}
          onNextLevel={handleNextLevel}
          onHome={handleGoHome}
        />

        <FinaleCompletedModal
          visible={sessionState === 'COMPLETED' && isFinale}
          onReplay={handleRestart}
          onHome={handleGoHome}
        />

        <LevelFailedModal
          visible={sessionState === 'FAILED'}
          levelNumber={level.id}
          onRetry={handleRestart}
          onHome={handleGoHome}
        />
      </SafeAreaView>
    </NotebookBackground>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xs,
  },
  levelBadge: {
    minHeight: TouchTarget.minSize,
    paddingHorizontal: Spacing.md,
    borderRadius: Radii.md,
    backgroundColor: Colors.deepCeruleanTeal,
    borderWidth: 1.5,
    borderColor: '#075E6A',
    borderBottomWidth: 4,
    borderBottomColor: '#075E6A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  levelBadgeText: {
    fontFamily: FontFamilies.displayBold,
    fontSize: 15,
    color: Colors.pureWhite,
  },
  pauseBtn: {
    width: TouchTarget.minSize,
    height: TouchTarget.minSize,
    borderRadius: Radii.md,
    backgroundColor: Colors.pureWhite,
    borderWidth: 1.5,
    borderColor: '#CFE4EC',
    borderBottomWidth: 4,
    borderBottomColor: '#C1DCE5',
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.subtle,
  },
  playgroundContainer: {
    flex: 1,
    position: 'relative',
    paddingHorizontal: Spacing.sm,
  },
  noticePill: {
    position: 'absolute',
    bottom: Spacing.sm,
    alignSelf: 'center',
    backgroundColor: Colors.pureWhite,
    borderWidth: 1.5,
    borderColor: Colors.bubblegumPink,
    borderRadius: Radii.pill,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    ...Shadows.subtle,
  },
  noticeText: {
    ...Typography.caption,
    color: Colors.pureBlack,
  },
  phaseHintPill: {
    position: 'absolute',
    top: Spacing.xs,
    alignSelf: 'center',
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: Radii.pill,
    paddingHorizontal: Spacing.md,
    paddingVertical: 4,
  },
  phaseHintText: {
    ...Typography.badge,
    color: Colors.deepCeruleanTeal,
  },
  bottomSection: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.md,
  },
  bottomControls: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  controlBtn: {
    flex: 1,
  },
});
