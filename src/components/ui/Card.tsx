import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { Colors, Radii, Shadows, Spacing } from '@/theme';

interface CardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  elevated?: boolean;
}

/**
 * Shared clean white card surface (GDD Section 2.4).
 */
export function Card({ children, style, elevated = true }: CardProps) {
  return (
    <View style={[styles.card, elevated && Shadows.card, style]}>{children}</View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.pureWhite,
    borderRadius: Radii.lg,
    borderWidth: 1.5,
    borderColor: Colors.paleIceBlue,
    padding: Spacing.lg,
  },
});
