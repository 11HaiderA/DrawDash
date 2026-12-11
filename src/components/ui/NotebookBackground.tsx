import React from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { Colors } from '@/theme';

interface NotebookBackgroundProps {
  children?: React.ReactNode;
  showMarginLine?: boolean;
  gridSize?: number;
}

/**
 * Pure White (#FFFFFF) canvas with Pale Ice Blue (#E6F3F5) notebook grid lines.
 * Matches the digital notebook + friendly physics playground identity (GDD Section 2.1).
 */
export function NotebookBackground({
  children,
  showMarginLine = true,
  gridSize = 28,
}: NotebookBackgroundProps) {
  const { width, height } = useWindowDimensions();
  const horizontalCount = Math.ceil(height / gridSize) + 1;
  const verticalCount = Math.ceil(width / gridSize) + 1;

  return (
    <View style={styles.root}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {Array.from({ length: horizontalCount }).map((_, idx) => (
          <View
            key={`h-${idx}`}
            style={[styles.horizontalLine, { top: idx * gridSize }]}
          />
        ))}
        {Array.from({ length: verticalCount }).map((_, idx) => (
          <View
            key={`v-${idx}`}
            style={[styles.verticalLine, { left: idx * gridSize }]}
          />
        ))}
        {showMarginLine ? <View style={styles.marginAccent} /> : null}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.pureWhite,
  },
  horizontalLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: Colors.paleIceBlue,
  },
  verticalLine: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: Colors.paleIceBlue,
    opacity: 0.72,
  },
  marginAccent: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 34,
    width: 2,
    backgroundColor: Colors.pinkSoft,
  },
});
