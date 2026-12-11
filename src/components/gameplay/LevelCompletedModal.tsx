import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { AudioService } from '@/services/audio';
import { Colors, FontFamilies, Radii, Spacing, Typography } from '@/theme';
import { StarCount } from '@/types/game';
import { Button } from '../ui/Button';
import { HomeIcon, PlayIcon, RestartIcon, StarGlyph } from '../ui/Icons';
import { PopupShell } from '../ui/PopupShell';

interface LevelCompletedModalProps {
  visible: boolean;
  levelNumber: number;
  levelTitle?: string;
  /** One-line preview of the NEXT puzzle, so finishing feels like unlocking progress. */
  nextLevelTitle?: string;
  stars: StarCount;
  attemptInk: number;
  hasNextLevel: boolean;
  onReplay: () => void;
  onNextLevel: () => void;
  onHome: () => void;
}

const CELEBRATION_CONFETTI = [
  { top: 18, left: 20, size: 11, color: Colors.brightSkyCyan, rotate: '18deg' },
  { top: 28, right: 24, size: 12, color: Colors.bubblegumPink, rotate: '-22deg' },
  { top: 72, left: 16, size: 8, color: '#FFB020', rotate: '35deg' },
  { top: 78, right: 20, size: 9, color: Colors.brightSkyCyan, rotate: '-15deg' },
  { top: 50, left: 46, size: 6, color: Colors.bubblegumPink, rotate: '10deg' },
  { top: 52, right: 48, size: 6, color: '#FFB020', rotate: '28deg' },
];

export function LevelCompletedModal({
  visible,
  levelNumber,
  levelTitle,
  nextLevelTitle,
  stars,
  attemptInk,
  hasNextLevel,
  onReplay,
  onNextLevel,
  onHome,
}: LevelCompletedModalProps) {
  const star1 = useSharedValue(0.35);
  const star2 = useSharedValue(0.35);
  const star3 = useSharedValue(0.35);
  const particleOpacity = useSharedValue(0);

  useEffect(() => {
    if (!visible) return;
    star1.value = 0.35;
    star2.value = 0.35;
    star3.value = 0.35;
    particleOpacity.value = 0;

    star1.value = withDelay(110, withSpring(1, { damping: 10, stiffness: 200 }));
    star2.value = withDelay(240, withSpring(1, { damping: 10, stiffness: 200 }));
    star3.value = withDelay(370, withSpring(1, { damping: 10, stiffness: 200 }));
    particleOpacity.value = withDelay(
      240,
      withTiming(1, { duration: 360, easing: Easing.out(Easing.quad) })
    );

    const timers: ReturnType<typeof setTimeout>[] = [];
    for (let i = 1; i <= stars; i += 1) {
      timers.push(
        setTimeout(() => {
          AudioService.playStarReward();
        }, 120 + (i - 1) * 140)
      );
    }
    return () => {
      timers.forEach(clearTimeout);
    };
  }, [particleOpacity, star1, star2, star3, stars, visible]);

  const star1Style = useAnimatedStyle(() => ({ transform: [{ scale: star1.value }] }));
  const star2Style = useAnimatedStyle(() => ({ transform: [{ scale: star2.value }] }));
  const star3Style = useAnimatedStyle(() => ({ transform: [{ scale: star3.value }] }));
  const particleStyle = useAnimatedStyle(() => ({ opacity: particleOpacity.value }));

  const badge = (
    <View style={styles.emblemOuter}>
      <Svg width={68} height={68} viewBox="0 0 68 68">
        <Circle cx={34} cy={36} r={30} fill="#0A9AB5" />
        <Circle cx={34} cy={32} r={30} fill={Colors.brightSkyCyan} stroke="#FFFFFF" strokeWidth={4} />
        <Path
          d="M34 15l4.4 9 9.9 1.4-7.2 7 1.7 9.9-8.8-4.7-8.8 4.7 1.7-9.9-7.2-7 9.9-1.4z"
          fill="#FFB020"
          stroke="#FFFFFF"
          strokeWidth={2}
          strokeLinejoin="round"
        />
      </Svg>
    </View>
  );

  const decorations = (
    <Animated.View style={[StyleSheet.absoluteFill, particleStyle]}>
      {CELEBRATION_CONFETTI.map((dot, idx) => (
        <View
          key={idx}
          style={{
            position: 'absolute',
            top: dot.top,
            left: dot.left,
            right: dot.right,
            width: dot.size,
            height: dot.size,
            borderRadius: idx % 2 === 0 ? dot.size / 2 : 3,
            backgroundColor: dot.color,
            transform: [{ rotate: dot.rotate }],
          }}
        />
      ))}
    </Animated.View>
  );

  return (
    <PopupShell
      visible={visible}
      onRequestClose={onReplay}
      accentColor={Colors.brightSkyCyan}
      badge={badge}
      decorations={decorations}
    >
      <View style={styles.levelPill}>
        <Text style={styles.kicker}>LEVEL {levelNumber}</Text>
      </View>
      <Text style={styles.title}>LEVEL CLEARED!</Text>
      {levelTitle ? <Text style={styles.levelName}>{levelTitle}</Text> : null}

      <View style={styles.starsTray}>
        <Animated.View style={star1Style}>
          <StarGlyph size={34} filled={stars >= 1} color={Colors.bubblegumPink} />
        </Animated.View>
        <Animated.View style={[star2Style, styles.centerStar]}>
          <StarGlyph size={44} filled={stars >= 2} color={Colors.bubblegumPink} />
        </Animated.View>
        <Animated.View style={star3Style}>
          <StarGlyph size={34} filled={stars >= 3} color={Colors.bubblegumPink} />
        </Animated.View>
      </View>

      <Text style={styles.message}>
        {stars === 3
          ? 'Clean and clever solution!'
          : stars === 2
          ? 'Great roll into the target!'
          : 'Solved! Try less ink for 3 stars.'}
      </Text>

      <View style={styles.statRow}>
        <View style={styles.statBox}>
          <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={Colors.deepCeruleanTeal} strokeWidth={2.3} strokeLinecap="round" strokeLinejoin="round">
            <Path d="M4 20c3-1 4.5-2.5 6-5" />
            <Path d="M14.5 4.5l5 5L10 19l-6 1 1-6z" />
          </Svg>
          <Text style={styles.statValue}>{Math.round(attemptInk)} ink</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statBox}>
          <Svg width={16} height={16} viewBox="0 0 24 24">
            <Rect x={3} y={6} width={18} height={12} rx={6} fill={Colors.pinkSoft} />
            <Path d="M12 3.5l2.1 4.3 4.7.7-3.4 3.3.8 4.7-4.2-2.2-4.2 2.2.8-4.7-3.4-3.3 4.7-.7z" fill={Colors.bubblegumPink} />
          </Svg>
          <Text style={styles.statValue}>{stars} / 3 Stars</Text>
        </View>
      </View>

      {hasNextLevel && nextLevelTitle ? (
        <View style={styles.nextUpCard}>
          <Text style={styles.nextUpKicker}>NEXT UP</Text>
          <Text style={styles.nextUpTitle}>
            {levelNumber + 1}. {nextLevelTitle}
          </Text>
        </View>
      ) : null}

      <View style={styles.actions}>
        {hasNextLevel ? (
          <Button
            label="Next Challenge"
            onPress={onNextLevel}
            variant="primary"
            size="lg"
            leftIcon={<PlayIcon size={18} color={Colors.pureWhite} />}
          />
        ) : null}
        <View style={styles.secondaryRow}>
          <Button
            label="Replay"
            onPress={onReplay}
            variant="outline"
            style={styles.halfBtn}
            leftIcon={<RestartIcon size={17} color={Colors.deepCeruleanTeal} />}
          />
          <Button
            label="Home"
            onPress={onHome}
            variant="ghost"
            style={styles.halfBtn}
            leftIcon={<HomeIcon size={17} color="#06343F" />}
          />
        </View>
      </View>
    </PopupShell>
  );
}

const styles = StyleSheet.create({
  emblemOuter: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  levelPill: {
    backgroundColor: '#E5F7FB',
    borderWidth: 1,
    borderColor: '#BCE9F3',
    borderRadius: Radii.pill,
    paddingHorizontal: Spacing.md,
    paddingVertical: 4,
  },
  kicker: {
    ...Typography.badge,
    color: Colors.deepCeruleanTeal,
    letterSpacing: 1,
  },
  title: {
    ...Typography.h1,
    color: '#06343F',
    marginTop: Spacing.sm,
    textAlign: 'center',
  },
  levelName: {
    ...Typography.caption,
    color: Colors.blackMuted,
    textAlign: 'center',
    marginTop: 2,
  },
  nextUpCard: {
    width: '100%',
    backgroundColor: Colors.tealSoft,
    borderWidth: 1.5,
    borderColor: '#CBE6EA',
    borderRadius: 14,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    marginBottom: Spacing.md,
    gap: 2,
  },
  nextUpKicker: {
    ...Typography.badge,
    color: Colors.deepCeruleanTeal,
    letterSpacing: 1.2,
    fontSize: 9,
  },
  nextUpTitle: {
    fontFamily: FontFamilies.displaySemiBold,
    fontSize: 15,
    color: '#06343F',
  },
  starsTray: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: Spacing.lg,
    backgroundColor: '#F6FBFD',
    borderWidth: 1.5,
    borderColor: '#E0F0F5',
    borderRadius: 20,
    paddingVertical: Spacing.md,
    marginTop: Spacing.md,
    marginBottom: Spacing.md,
  },
  centerStar: {
    marginBottom: 6,
  },
  message: {
    ...Typography.bodyStrong,
    color: '#06343F',
    textAlign: 'center',
    marginBottom: Spacing.md,
  },
  statRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F3FAFC',
    borderWidth: 1.5,
    borderColor: '#DCEBF0',
    borderRadius: Radii.pill,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.xs + 3,
    marginBottom: Spacing.xl,
    gap: Spacing.md,
  },
  statBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statDivider: {
    width: 1.5,
    height: 16,
    backgroundColor: '#CBE0E7',
  },
  statValue: {
    ...Typography.caption,
    color: '#06343F',
  },
  actions: {
    width: '100%',
    gap: Spacing.md,
  },
  secondaryRow: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  halfBtn: {
    flex: 1,
  },
});
