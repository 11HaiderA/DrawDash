import { Platform } from 'react-native';

/**
 * Locked DrawDash font families (GDD Section 2.3):
 * - Display: Fredoka
 * - Body: Nunito
 */
export const FontFamilies = {
  displayMedium: 'Fredoka_500Medium',
  displaySemiBold: 'Fredoka_600SemiBold',
  displayBold: 'Fredoka_700Bold',
  bodyRegular: 'Nunito_400Regular',
  bodySemiBold: 'Nunito_600SemiBold',
  bodyBold: 'Nunito_700Bold',
  bodyExtraBold: 'Nunito_800ExtraBold',
} as const;

export const Typography = {
  logo: {
    fontFamily: FontFamilies.displayBold,
    fontSize: 44,
    lineHeight: 50,
    letterSpacing: 0.5,
  },
  h1: {
    fontFamily: FontFamilies.displayBold,
    fontSize: 30,
    lineHeight: 36,
  },
  h2: {
    fontFamily: FontFamilies.displaySemiBold,
    fontSize: 22,
    lineHeight: 28,
  },
  h3: {
    fontFamily: FontFamilies.displayMedium,
    fontSize: 18,
    lineHeight: 24,
  },
  buttonLarge: {
    fontFamily: FontFamilies.displaySemiBold,
    fontSize: 20,
    lineHeight: 24,
    letterSpacing: 0.4,
  },
  button: {
    fontFamily: FontFamilies.bodyBold,
    fontSize: 16,
    lineHeight: 20,
  },
  body: {
    fontFamily: FontFamilies.bodyRegular,
    fontSize: 15,
    lineHeight: 22,
  },
  bodyStrong: {
    fontFamily: FontFamilies.bodySemiBold,
    fontSize: 15,
    lineHeight: 22,
  },
  caption: {
    fontFamily: FontFamilies.bodySemiBold,
    fontSize: 13,
    lineHeight: 18,
  },
  badge: {
    fontFamily: FontFamilies.bodyBold,
    fontSize: 12,
    lineHeight: 16,
  },
} as const;

export const FontFallback = Platform.select({
  android: 'sans-serif',
  default: 'System',
});
