import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Colors } from '@/theme';

interface IconProps {
  size?: number;
  color?: string;
}

/** Play triangle icon */
export function PlayIcon({ size = 20, color = Colors.pureWhite }: IconProps) {
  const half = size * 0.44;
  return (
    <View
      style={{
        width: 0,
        height: 0,
        marginLeft: size * 0.14,
        borderTopWidth: half,
        borderBottomWidth: half,
        borderLeftWidth: size * 0.72,
        borderTopColor: 'transparent',
        borderBottomColor: 'transparent',
        borderLeftColor: color,
      }}
    />
  );
}

/** Pause double-bar icon */
export function PauseIcon({ size = 20, color = Colors.deepCeruleanTeal }: IconProps) {
  const barWidth = Math.max(3, size * 0.24);
  const barHeight = size * 0.72;
  return (
    <View style={[styles.rowCenter, { width: size, height: size, gap: size * 0.2 }]}>
      <View style={{ width: barWidth, height: barHeight, borderRadius: 2, backgroundColor: color }} />
      <View style={{ width: barWidth, height: barHeight, borderRadius: 2, backgroundColor: color }} />
    </View>
  );
}

/** Back / left chevron icon */
export function BackIcon({ size = 20, color = Colors.pureBlack }: IconProps) {
  const stroke = Math.max(2.5, size * 0.14);
  const box = size * 0.52;
  return (
    <View style={[styles.center, { width: size, height: size }]}>
      <View
        style={{
          width: box,
          height: box,
          marginLeft: size * 0.14,
          borderLeftWidth: stroke,
          borderBottomWidth: stroke,
          borderColor: color,
          transform: [{ rotate: '45deg' }],
          borderRadius: 1.5,
        }}
      />
    </View>
  );
}

/** Geometric gear/settings icon */
export function SettingsIcon({ size = 22, color = Colors.deepCeruleanTeal }: IconProps) {
  const stroke = Math.max(2.4, size * 0.13);
  return (
    <View style={[styles.center, { width: size, height: size }]}>
      <View
        style={{
          width: size * 0.68,
          height: size * 0.68,
          borderRadius: size * 0.34,
          borderWidth: stroke,
          borderColor: color,
          borderStyle: 'dashed',
        }}
      />
      <View
        style={{
          position: 'absolute',
          width: size * 0.28,
          height: size * 0.28,
          borderRadius: size * 0.14,
          backgroundColor: color,
        }}
      />
    </View>
  );
}

/** Lock padlock icon for locked level cards */
export function LockIcon({ size = 18, color = Colors.deepCeruleanTeal }: IconProps) {
  return (
    <View style={[styles.center, { width: size, height: size }]}>
      <View
        style={{
          width: size * 0.56,
          height: size * 0.4,
          borderWidth: 2.2,
          borderBottomWidth: 0,
          borderColor: color,
          borderTopLeftRadius: size * 0.28,
          borderTopRightRadius: size * 0.28,
          marginBottom: -2,
        }}
      />
      <View
        style={{
          width: size * 0.72,
          height: size * 0.48,
          borderRadius: 3,
          backgroundColor: color,
        }}
      />
    </View>
  );
}

/** Restart circular arrow icon */
export function RestartIcon({ size = 20, color = Colors.deepCeruleanTeal }: IconProps) {
  const stroke = Math.max(2.4, size * 0.14);
  return (
    <View style={[styles.center, { width: size, height: size }]}>
      <View
        style={{
          width: size * 0.72,
          height: size * 0.72,
          borderRadius: size * 0.36,
          borderWidth: stroke,
          borderColor: color,
          borderTopColor: 'transparent',
          transform: [{ rotate: '25deg' }],
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: size * 0.12,
          right: size * 0.14,
          width: 0,
          height: 0,
          borderTopWidth: size * 0.18,
          borderBottomWidth: size * 0.18,
          borderLeftWidth: size * 0.24,
          borderTopColor: 'transparent',
          borderBottomColor: 'transparent',
          borderLeftColor: color,
        }}
      />
    </View>
  );
}

/** Undo curved back arrow icon */
export function UndoIcon({ size = 20, color = Colors.pureBlack }: IconProps) {
  const stroke = Math.max(2.4, size * 0.14);
  return (
    <View style={[styles.center, { width: size, height: size }]}>
      <View
        style={{
          width: size * 0.66,
          height: size * 0.5,
          borderTopWidth: stroke,
          borderRightWidth: stroke,
          borderBottomWidth: stroke,
          borderColor: color,
          borderTopRightRadius: size * 0.25,
          borderBottomRightRadius: size * 0.25,
          marginLeft: size * 0.1,
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: size * 0.12,
          left: size * 0.08,
          width: 0,
          height: 0,
          borderTopWidth: size * 0.18,
          borderBottomWidth: size * 0.18,
          borderRightWidth: size * 0.24,
          borderTopColor: 'transparent',
          borderBottomColor: 'transparent',
          borderRightColor: color,
        }}
      />
    </View>
  );
}

/** Home icon */
export function HomeIcon({ size = 20, color = Colors.deepCeruleanTeal }: IconProps) {
  return (
    <View style={[styles.center, { width: size, height: size }]}>
      <View
        style={{
          width: 0,
          height: 0,
          borderLeftWidth: size * 0.44,
          borderRightWidth: size * 0.44,
          borderBottomWidth: size * 0.36,
          borderLeftColor: 'transparent',
          borderRightColor: 'transparent',
          borderBottomColor: color,
          marginBottom: -1,
        }}
      />
      <View
        style={{
          width: size * 0.6,
          height: size * 0.4,
          backgroundColor: color,
          borderBottomLeftRadius: 3,
          borderBottomRightRadius: 3,
          alignItems: 'center',
          justifyContent: 'flex-end',
        }}
      >
        <View
          style={{
            width: size * 0.2,
            height: size * 0.22,
            backgroundColor: Colors.pureWhite,
            borderTopLeftRadius: 2,
            borderTopRightRadius: 2,
          }}
        />
      </View>
    </View>
  );
}

/** Clean star badge (diamond/star hybrid crisp in pure RN) */
export function StarGlyph({
  size = 18,
  filled = true,
  color = Colors.brightSkyCyan,
}: {
  size?: number;
  filled?: boolean;
  color?: string;
}) {
  const fill = filled ? color : Colors.paleIceBlue;
  const border = filled ? color : Colors.deepCeruleanTeal;
  return (
    <View style={[styles.center, { width: size, height: size }]}>
      <View
        style={{
          width: size * 0.62,
          height: size * 0.62,
          backgroundColor: fill,
          borderWidth: filled ? 0 : 1.5,
          borderColor: border,
          borderRadius: 2,
          transform: [{ rotate: '45deg' }],
        }}
      />
      <View
        style={{
          position: 'absolute',
          width: size * 0.62,
          height: size * 0.62,
          backgroundColor: fill,
          borderWidth: filled ? 0 : 1.5,
          borderColor: border,
          borderRadius: 2,
        }}
      />
    </View>
  );
}

/** Checkmark badge for completed levels */
export function CheckIcon({ size = 16, color = Colors.pureWhite }: IconProps) {
  return (
    <View style={[styles.center, { width: size, height: size }]}>
      <View
        style={{
          width: size * 0.58,
          height: size * 0.32,
          borderLeftWidth: 2.5,
          borderBottomWidth: 2.5,
          borderColor: color,
          transform: [{ rotate: '-45deg' }],
          marginTop: -size * 0.1,
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
