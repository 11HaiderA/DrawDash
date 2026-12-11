import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Colors, FontFamilies, Radii, Spacing } from '@/theme';
import { InkMeterSnapshot, InkThresholds, StarCount } from '@/types/game';
import { StarGlyph } from '../ui/Icons';

interface InkMeterProps {
  ink: InkMeterSnapshot;
  thresholds: InkThresholds;
}

export function evaluatePreviewStars(
  ink: InkMeterSnapshot,
  thresholds: InkThresholds
): StarCount {
  if (
    ink.attemptInk <= thresholds.threeStarMaxLength &&
    ink.attemptStrokeCount <= thresholds.threeStarMaxStrokes
  ) {
    return 3;
  }
  if (
    ink.attemptInk <= thresholds.twoStarMaxLength &&
    ink.attemptStrokeCount <= thresholds.twoStarMaxStrokes
  ) {
    return 2;
  }
  return 1;
}

/**
 * Top-header Ink Meter (GDD Section 8.2, 8.5 & 13).
 * Displays both Active ink (world) and Attempt ink (cumulative star budget).
 */
export function InkMeter({ ink, thresholds }: InkMeterProps) {
  const projectedStars = evaluatePreviewStars(ink, thresholds);
  const maxBudget = Math.max(thresholds.twoStarMaxLength, 1);
  const ratio = Math.min(1, ink.attemptInk / maxBudget);
  const overRecommended = ink.attemptInk > thresholds.twoStarMaxLength;

  return (
    <View style={styles.container}>
      <View style={styles.topRow}>
        <Text style={styles.label}>
          Ink {Math.round(ink.attemptInk)} / {thresholds.threeStarMaxLength}
        </Text>
        <View style={styles.metaRow}>
          <Text style={styles.activeLabel}>
            Active {Math.round(ink.activeInk)} · {ink.attemptStrokeCount} stroke
            {ink.attemptStrokeCount === 1 ? '' : 's'}
          </Text>
          <View style={styles.starsMini}>
            {[1, 2, 3].map((idx) => (
              <StarGlyph
                key={idx}
                size={12}
                filled={projectedStars >= idx}
                color={Colors.bubblegumPink}
              />
            ))}
          </View>
        </View>
      </View>

      <View style={styles.track}>
        <View
          style={[
            styles.fill,
            {
              width: `${Math.max(4, ratio * 100)}%`,
              backgroundColor: overRecommended
                ? Colors.bubblegumPink
                : Colors.brightSkyCyan,
            },
          ]}
        />
        {/* 3-star threshold tick */}
        <View
          style={[
            styles.thresholdTick,
            {
              left: `${Math.min(95, (thresholds.threeStarMaxLength / maxBudget) * 100)}%`,
            },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.pureWhite,
    borderRadius: Radii.md,
    borderWidth: 1.5,
    borderColor: Colors.paleIceBlue,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    gap: 5,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.xs,
  },
  label: {
    fontFamily: FontFamilies.bodyBold,
    fontSize: 12,
    color: Colors.pureBlack,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  activeLabel: {
    fontFamily: FontFamilies.bodySemiBold,
    fontSize: 11,
    color: Colors.blackMuted,
  },
  starsMini: {
    flexDirection: 'row',
    gap: 2,
  },
  track: {
    height: 8,
    borderRadius: Radii.pill,
    backgroundColor: Colors.paleIceBlue,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  fill: {
    height: '100%',
    borderRadius: Radii.pill,
  },
  thresholdTick: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 2,
    backgroundColor: Colors.deepCeruleanTeal,
  },
});
