import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';
import { Colors, Radii, Spacing, Typography } from '@/theme';
import { Button } from '../ui/Button';
import { HomeIcon, RestartIcon } from '../ui/Icons';
import { PopupShell } from '../ui/PopupShell';

interface LevelFailedModalProps {
  visible: boolean;
  levelNumber: number;
  /** True when a ghost trajectory was recorded and will be shown on retry. */
  hasGhost?: boolean;
  onRetry: () => void;
  onHome: () => void;
}

/**
 * Friendly Level Failed overlay (GDD Section 11).
 * No lives or energy restrictions; instant Retry.
 */
export function LevelFailedModal({
  visible,
  levelNumber,
  hasGhost = false,
  onRetry,
  onHome,
}: LevelFailedModalProps) {
  const badge = (
    <Svg width={68} height={68} viewBox="0 0 68 68">
      <Circle cx={34} cy={36} r={30} fill="#CC2F72" />
      <Circle cx={34} cy={32} r={30} fill={Colors.bubblegumPink} stroke="#FFFFFF" strokeWidth={4} />
      {/* Cute dizzy/oops cyan ball inside */}
      <Circle cx={34} cy={32} r={19} fill={Colors.brightSkyCyan} />
      <Ellipse cx={26} cy={22} rx={4} ry={2.2} transform="rotate(-28 26 22)" fill="#FFFFFF" fillOpacity={0.5} />
      {/* Oops curved eyes */}
      <Path d="M25 30l4 3-4 3" fill="none" stroke="#111111" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M43 30l-4 3 4 3" fill="none" stroke="#111111" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
      {/* Small wavy mouth */}
      <Path d="M30 40q4-3 8 0" fill="none" stroke="#111111" strokeWidth={2.2} strokeLinecap="round" />
    </Svg>
  );

  return (
    <PopupShell
      visible={visible}
      onRequestClose={onRetry}
      accentColor={Colors.bubblegumPink}
      badge={badge}
    >
      <View style={styles.levelPill}>
        <Text style={styles.kicker}>LEVEL {levelNumber}</Text>
      </View>
      <Text style={styles.title}>Almost There!</Text>
      <Text style={styles.message}>
        The ball rolled off the notebook. Sketch a new path and try again!
      </Text>

      {hasGhost ? (
        <View style={styles.ghostHint}>
          <View style={styles.ghostDots}>
            {[0, 1, 2, 3, 4].map((i) => (
              <View key={i} style={styles.ghostDot} />
            ))}
          </View>
          <Text style={styles.ghostText}>
            Ghost line locked in — your last path is faintly drawn on the notebook.
            Trace over it with a smarter ramp.
          </Text>
        </View>
      ) : null}

      <View style={styles.actions}>
        <Button
          label="Retry"
          onPress={onRetry}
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
  levelPill: {
    backgroundColor: '#FFE8F2',
    borderWidth: 1,
    borderColor: '#FFC4DC',
    borderRadius: Radii.pill,
    paddingHorizontal: Spacing.md,
    paddingVertical: 4,
  },
  kicker: {
    ...Typography.badge,
    color: '#B82362',
    letterSpacing: 1,
  },
  title: {
    ...Typography.h1,
    color: Colors.bubblegumPink,
    marginTop: Spacing.sm,
    textAlign: 'center',
  },
  message: {
    ...Typography.body,
    color: Colors.blackMuted,
    textAlign: 'center',
    marginTop: Spacing.sm,
    marginBottom: Spacing.xl,
  },
  actions: {
    width: '100%',
    gap: Spacing.md,
  },
  ghostHint: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: '#EFF8F9',
    borderWidth: 1.5,
    borderColor: '#CDE7EB',
    borderRadius: 16,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  ghostDots: {
    flexDirection: 'row',
    gap: 3,
  },
  ghostDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.ghostTealSolid,
    opacity: 0.55,
  },
  ghostText: {
    flex: 1,
    ...Typography.caption,
    color: '#0B4F5C',
  },
});
