import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Colors, FontFamilies, Spacing } from '@/theme';

interface DrawDashLogoProps {
  size?: 'md' | 'lg';
  subtitle?: string;
}

export function DrawDashLogo({ size = 'lg', subtitle }: DrawDashLogoProps) {
  const fontSize = size === 'lg' ? 44 : 30;
  const lineHeight = size === 'lg' ? 50 : 36;
  const dotSize = size === 'lg' ? 14 : 10;

  return (
    <View style={styles.wrapper}>
      <View style={styles.wordmarkRow}>
        <Text style={[styles.drawText, { fontSize, lineHeight }]}>Draw</Text>
        <Text style={[styles.dashText, { fontSize, lineHeight }]}>Dash</Text>
        <View
          style={[
            styles.accentDot,
            {
              width: dotSize,
              height: dotSize,
              borderRadius: dotSize / 2,
              marginBottom: size === 'lg' ? 22 : 14,
            },
          ]}
        />
      </View>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
  },
  wordmarkRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  drawText: {
    fontFamily: FontFamilies.displayBold,
    color: Colors.deepCeruleanTeal,
    letterSpacing: 0.4,
  },
  dashText: {
    fontFamily: FontFamilies.displayBold,
    color: Colors.brightSkyCyan,
    letterSpacing: 0.4,
  },
  accentDot: {
    backgroundColor: Colors.bubblegumPink,
    marginLeft: Spacing.xs,
  },
  subtitle: {
    fontFamily: FontFamilies.bodySemiBold,
    fontSize: 15,
    color: Colors.blackMuted,
    marginTop: Spacing.xs,
  },
});
