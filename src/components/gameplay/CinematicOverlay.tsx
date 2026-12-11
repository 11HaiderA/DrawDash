import React, { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useFrameTicker } from '@/hooks/useFrameTicker';
import { Colors } from '@/theme';

interface CinematicOverlayProps {
  /** Shared vignette strength (0 .. 0.25) driven by the cinematic engine. */
  vignetteOpacity: { value: number };
  /** 0..1 bubble-time label opacity. */
  slowMoLabelOpacity: { value: number };
  /** 0..1 flash used for the instant of landing. */
  impactFlash: { value: number };
}

/**
 * Full-screen bullet-time dressing: radial edge vignette (outer 15%, ≤25%
 * opacity), a "TIME DILATION" pill and the white landing flash.
 * Rendered above the playfield but below every HUD control.
 */
export function CinematicOverlay({
  vignetteOpacity,
  slowMoLabelOpacity,
  impactFlash,
}: CinematicOverlayProps) {
  const vignetteStyle = useAnimatedStyle(() => ({ opacity: vignetteOpacity.value }));
  const labelStyle = useAnimatedStyle(() => ({
    opacity: slowMoLabelOpacity.value,
    transform: [{ scale: 0.94 + slowMoLabelOpacity.value * 0.06 }],
  }));
  const flashStyle = useAnimatedStyle(() => ({ opacity: impactFlash.value }));

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.wrap]}>
      <Animated.View style={[StyleSheet.absoluteFill, vignetteStyle]}>
        <Svg width="100%" height="100%">
          <Defs>
            <RadialGradient id="cineVignette" cx="50%" cy="50%" r="72%">
              <Stop offset="0.78" stopColor={Colors.deepCeruleanTeal} stopOpacity="0" />
              <Stop offset="1" stopColor={Colors.deepCeruleanTeal} stopOpacity="1" />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#cineVignette)" />
        </Svg>
      </Animated.View>

      <Animated.View style={[styles.slowMoWrap, labelStyle]}>
        <View style={styles.slowMoPill}>
          <View style={styles.dot} />
          <Animated.Text style={styles.slowMoText}>TIME DILATION</Animated.Text>
        </View>
      </Animated.View>

      <Animated.View style={[styles.flash, flashStyle]} />
    </View>
  );
}

/** Small hook that flashes a shared value once; returns the trigger. */
export function useImpactFlash(flash: { value: number }) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    []
  );
  return () => {
    flash.value = 0.32;
    flash.value = withTiming(0, { duration: 220, easing: Easing.out(Easing.quad) });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      flash.value = 0;
    }, 240);
  };
}

/** Creates the three shared values used by the overlay, already zeroed. */
export function useCinematicSharedValues() {
  const vignette = useSharedValue(0);
  const label = useSharedValue(0);
  const flash = useSharedValue(0);
  const pressLabel = (visible: boolean) => {
    label.value = withTiming(visible ? 1 : 0, { duration: visible ? 140 : 180 });
  };
  return { vignette, label, flash, pressLabel };
}

const styles = StyleSheet.create({
  wrap: {
    overflow: 'hidden',
  },
  slowMoWrap: {
    position: 'absolute',
    top: '38%',
    alignSelf: 'center',
  },
  slowMoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(6, 52, 63, 0.55)',
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: Colors.brightSkyCyan,
  },
  slowMoText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 2.2,
  },
  flash: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#FFFFFF',
  },
});
