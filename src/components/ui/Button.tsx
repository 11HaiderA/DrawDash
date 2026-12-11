import React from 'react';
import {
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useApp } from '@/context/AppContext';
import { AudioService } from '@/services/audio';
import { HapticService } from '@/services/haptics';
import { Colors, Radii, Shadows, Spacing, TouchTarget, Typography } from '@/theme';

export type ButtonVariant = 'primary' | 'secondary' | 'accent' | 'outline' | 'ghost';

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: 'md' | 'lg';
  leftIcon?: React.ReactNode;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  accessibilityLabel?: string;
}

const AnimatedView = Animated.createAnimatedComponent(View);

interface VariantVisuals {
  faceBg: string;
  borderColor: string;
  borderWidth: number;
  ledgeColor: string;
  textColor: string;
  shine: boolean;
}

const VARIANT_VISUALS: Record<ButtonVariant, VariantVisuals> = {
  primary: {
    faceBg: Colors.brightSkyCyan,
    borderColor: '#0A9AB5',
    borderWidth: 1.5,
    ledgeColor: '#0A9AB5',
    textColor: Colors.pureWhite,
    shine: true,
  },
  secondary: {
    faceBg: Colors.deepCeruleanTeal,
    borderColor: '#075E6A',
    borderWidth: 1.5,
    ledgeColor: '#075E6A',
    textColor: Colors.pureWhite,
    shine: true,
  },
  accent: {
    faceBg: Colors.bubblegumPink,
    borderColor: '#CC2F72',
    borderWidth: 1.5,
    ledgeColor: '#CC2F72',
    textColor: Colors.pureWhite,
    shine: true,
  },
  outline: {
    faceBg: Colors.pureWhite,
    borderColor: Colors.deepCeruleanTeal,
    borderWidth: 2,
    ledgeColor: '#007384',
    textColor: Colors.deepCeruleanTeal,
    shine: false,
  },
  ghost: {
    faceBg: '#F3FAFC',
    borderColor: '#CFE4EC',
    borderWidth: 1.5,
    ledgeColor: '#C1DCE5',
    textColor: '#06343F',
    shine: false,
  },
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  leftIcon,
  disabled = false,
  style,
  textStyle,
  accessibilityLabel,
}: ButtonProps) {
  const { saveData } = useApp();
  const edge = size === 'lg' ? 5 : 4;
  const pressProgress = useSharedValue(0);

  const animatedFaceStyle = useAnimatedStyle(() => {
    const ty = pressProgress.value * (edge - 1);
    const scale = 1 - pressProgress.value * 0.012;
    return {
      transform: [{ translateY: ty }, { scale }],
    };
  });

  const handlePressIn = () => {
    if (disabled) return;
    pressProgress.value = withTiming(1, { duration: 75 });
  };

  const handlePressOut = () => {
    pressProgress.value = withTiming(0, { duration: 120 });
  };

  const handlePress = () => {
    if (disabled) return;
    AudioService.playClick();
    void HapticService.light(saveData.preferences.hapticsEnabled);
    onPress();
  };

  const visuals = VARIANT_VISUALS[variant];
  const radius = size === 'lg' ? Radii.xl : Radii.lg;
  const faceHeight = size === 'lg' ? 58 : TouchTarget.minSize;

  return (
    <Pressable
      onPress={handlePress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      style={[
        styles.wrapper,
        { height: faceHeight + edge },
        disabled && styles.disabled,
        style,
      ]}
    >
      {/* 3D Bottom Ledge */}
      <View
        pointerEvents="none"
        style={[
          styles.ledge,
          {
            height: faceHeight,
            borderRadius: radius,
            backgroundColor: visuals.ledgeColor,
          },
        ]}
      />

      {/* Interactive Button Face */}
      <AnimatedView
        style={[
          styles.face,
          size === 'lg' ? styles.faceLg : styles.faceMd,
          {
            height: faceHeight,
            borderRadius: radius,
            backgroundColor: visuals.faceBg,
            borderColor: visuals.borderColor,
            borderWidth: visuals.borderWidth,
          },
          variant !== 'ghost' && Shadows.button,
          animatedFaceStyle,
        ]}
      >
        {visuals.shine ? <View pointerEvents="none" style={styles.topGloss} /> : null}
        {leftIcon ? <View style={styles.iconWrap}>{leftIcon}</View> : null}
        <Text
          numberOfLines={1}
          style={[
            size === 'lg' ? Typography.buttonLarge : Typography.button,
            { color: visuals.textColor },
            textStyle,
          ]}
        >
          {label}
        </Text>
      </AnimatedView>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'relative',
    justifyContent: 'flex-start',
  },
  ledge: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  face: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  faceMd: {
    paddingHorizontal: Spacing.lg,
  },
  faceLg: {
    paddingHorizontal: Spacing.xxl,
  },
  topGloss: {
    position: 'absolute',
    top: 3,
    left: 14,
    right: 14,
    height: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.28)',
  },
  iconWrap: {
    marginRight: Spacing.sm,
  },
  disabled: {
    opacity: 0.45,
  },
});
