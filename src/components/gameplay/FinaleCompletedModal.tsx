import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { Colors, Radii, Spacing, Typography } from '@/theme';
import { Button } from '../ui/Button';
import { HomeIcon, RestartIcon, StarGlyph } from '../ui/Icons';
import { PopupShell } from '../ui/PopupShell';

interface FinaleCompletedModalProps {
  visible: boolean;
  onReplay: () => void;
  onHome: () => void;
}

const FIREWORK_BURSTS = [
  { top: 18, left: 22, size: 13, color: Colors.brightSkyCyan },
  { top: 36, left: 52, size: 8, color: Colors.bubblegumPink },
  { top: 20, right: 24, size: 13, color: Colors.bubblegumPink },
  { top: 44, right: 52, size: 8, color: '#FFB020' },
  { top: 96, left: 16, size: 10, color: '#FFB020' },
  { top: 100, right: 18, size: 10, color: Colors.brightSkyCyan },
];

/**
 * Special World 3 / Level 60 Completion Finale (GDD Section 12.4).
 * Golden trophy animation, cyan & pink fireworks, three-star celebration,
 * "YOU DID IT!" heading, "You're a DrawDash Master!" message, Replay & Home.
 */
export function FinaleCompletedModal({
  visible,
  onReplay,
  onHome,
}: FinaleCompletedModalProps) {
  const trophyScale = useSharedValue(0.6);
  const trophyFloat = useSharedValue(0);
  const fireworkPulse = useSharedValue(0.7);

  useEffect(() => {
    if (visible) {
      trophyScale.value = 0.6;
      trophyScale.value = withSpring(1, { damping: 11, stiffness: 160 });
      trophyFloat.value = withRepeat(
        withSequence(
          withTiming(-5, { duration: 900, easing: Easing.inOut(Easing.quad) }),
          withTiming(0, { duration: 900, easing: Easing.inOut(Easing.quad) })
        ),
        -1,
        true
      );
      fireworkPulse.value = withRepeat(
        withSequence(
          withTiming(1.16, { duration: 750 }),
          withTiming(0.78, { duration: 750 })
        ),
        -1,
        true
      );
    }
  }, [fireworkPulse, trophyFloat, trophyScale, visible]);

  const trophyStyle = useAnimatedStyle(() => ({
    transform: [{ scale: trophyScale.value }, { translateY: trophyFloat.value }],
  }));

  const fireworkStyle = useAnimatedStyle(() => ({
    transform: [{ scale: fireworkPulse.value }],
  }));

  const badge = (
    <Animated.View style={trophyStyle}>
      <Svg width={72} height={72} viewBox="0 0 72 72">
        <Circle cx={36} cy={38} r={31} fill="#D48B00" />
        <Circle cx={36} cy={34} r={31} fill="#FFB020" stroke="#FFFFFF" strokeWidth={4} />
        {/* Trophy Cup Handles */}
        <Path
          d="M22 25h-4a4 4 0 0 0 0 8h4M50 25h4a4 4 0 0 1 0 8h-4"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth={2.8}
          strokeLinecap="round"
        />
        {/* Trophy Cup & Pedestal */}
        <Path
          d="M23 20h26v12c0 7.5-5.8 13-13 13s-13-5.5-13-13V20z"
          fill="#FFF4B8"
          stroke="#FFFFFF"
          strokeWidth={1.8}
          strokeLinejoin="round"
        />
        <Rect x={33} y={44} width={6} height={6} fill="#FFF4B8" />
        <Rect x={26} y={49} width={20} height={5} rx={2.5} fill={Colors.deepCeruleanTeal} />
        <Path
          d="M36 25l1.6 3.3 3.6.5-2.6 2.5.6 3.6-3.2-1.7-3.2 1.7.6-3.6-2.6-2.5 3.6-.5z"
          fill="#FFB020"
        />
      </Svg>
    </Animated.View>
  );

  const decorations = (
    <Animated.View style={[StyleSheet.absoluteFill, fireworkStyle]}>
      {FIREWORK_BURSTS.map((burst, idx) => (
        <View
          key={idx}
          style={{
            position: 'absolute',
            top: burst.top,
            left: burst.left,
            right: burst.right,
            width: burst.size,
            height: burst.size,
            borderRadius: burst.size / 2,
            backgroundColor: burst.color,
          }}
        />
      ))}
    </Animated.View>
  );

  return (
    <PopupShell
      visible={visible}
      onRequestClose={onHome}
      accentColor="#FFB020"
      badge={badge}
      decorations={decorations}
    >
      <View style={styles.masterPill}>
        <Text style={styles.masterKicker}>ALL 60 LEVELS SOLVED</Text>
      </View>

      <View style={styles.starsTray}>
        <StarGlyph size={30} filled color={Colors.brightSkyCyan} />
        <StarGlyph size={40} filled color={Colors.bubblegumPink} />
        <StarGlyph size={30} filled color={Colors.brightSkyCyan} />
      </View>

      <Text style={styles.heading}>YOU DID IT!</Text>
      <Text style={styles.message}>You're a DrawDash Master!</Text>

      <View style={styles.actions}>
        <Button
          label="Replay"
          onPress={onReplay}
          variant="primary"
          size="lg"
          leftIcon={<RestartIcon size={18} color={Colors.pureWhite} />}
        />
        <Button
          label="Home"
          onPress={onHome}
          variant="outline"
          leftIcon={<HomeIcon size={18} color={Colors.deepCeruleanTeal} />}
        />
      </View>
    </PopupShell>
  );
}

const styles = StyleSheet.create({
  masterPill: {
    backgroundColor: '#FFF4D6',
    borderWidth: 1,
    borderColor: '#FFD67A',
    borderRadius: Radii.pill,
    paddingHorizontal: Spacing.md,
    paddingVertical: 4,
    marginBottom: Spacing.md,
  },
  masterKicker: {
    ...Typography.badge,
    color: '#A36200',
    letterSpacing: 0.9,
  },
  starsTray: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.md,
    marginBottom: Spacing.md,
  },
  heading: {
    ...Typography.h1,
    color: Colors.bubblegumPink,
    textAlign: 'center',
  },
  message: {
    ...Typography.h3,
    color: '#06343F',
    textAlign: 'center',
    marginTop: Spacing.xs,
    marginBottom: Spacing.xl,
  },
  actions: {
    width: '100%',
    gap: Spacing.md,
  },
});
