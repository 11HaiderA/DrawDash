import { ViewStyle } from 'react-native';
import { Colors } from './colors';

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const Radii = {
  sm: 10,
  md: 16,
  lg: 22,
  xl: 28,
  pill: 999,
} as const;

/** Minimum comfortable touch target size per GDD Section 6.4 & 26 */
export const TouchTarget = {
  minSize: 48,
} as const;

export const Shadows: Record<'card' | 'button' | 'subtle', ViewStyle> = {
  card: {
    shadowColor: Colors.deepCeruleanTeal,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 14,
    elevation: 5,
  },
  button: {
    shadowColor: Colors.pureBlack,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.14,
    shadowRadius: 8,
    elevation: 4,
  },
  subtle: {
    shadowColor: Colors.deepCeruleanTeal,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
};
