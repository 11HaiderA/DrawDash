import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Colors, Spacing } from '@/theme';
import { StarCount } from '@/types/game';
import { StarGlyph } from './Icons';

interface StarRowProps {
  stars: StarCount;
  size?: number;
  activeColor?: string;
}

export function StarRow({
  stars,
  size = 24,
  activeColor = Colors.bubblegumPink,
}: StarRowProps) {
  return (
    <View style={styles.row} accessibilityLabel={`${stars} of 3 stars`}>
      {[1, 2, 3].map((threshold) => (
        <StarGlyph
          key={threshold}
          size={size}
          filled={stars >= threshold}
          color={activeColor}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
});
