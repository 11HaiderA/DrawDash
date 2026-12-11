import React, { useEffect } from 'react';
import { Modal, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, Line, Pattern, Rect } from 'react-native-svg';
import { Colors, Shadows, Spacing } from '@/theme';

interface PopupShellProps {
  visible: boolean;
  onRequestClose: () => void;
  accentColor?: string;
  badge?: React.ReactNode;
  decorations?: React.ReactNode;
  cardStyle?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

/**
 * Shared polished arcade-notebook popup modal frame with spring entrance,
 * top header tint, subtle notebook grid backdrop, 3D card ledge, and overlapping emblem badge.
 */
export function PopupShell({
  visible,
  onRequestClose,
  accentColor = Colors.brightSkyCyan,
  badge,
  decorations,
  cardStyle,
  children,
}: PopupShellProps) {
  const scale = useSharedValue(0.88);
  const translateY = useSharedValue(22);
  const opacity = useSharedValue(0);

  useEffect(() => {
    if (!visible) return;
    scale.value = 0.88;
    translateY.value = 22;
    opacity.value = 0;

    opacity.value = withTiming(1, { duration: 180, easing: Easing.out(Easing.quad) });
    scale.value = withSpring(1, { damping: 14, stiffness: 210 });
    translateY.value = withSpring(0, { damping: 15, stiffness: 200 });
  }, [opacity, scale, translateY, visible]);

  const cardAnimStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }, { scale: scale.value }],
  }));

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onRequestClose}
    >
      <View style={styles.backdrop}>
        <Animated.View style={[styles.outerWrap, cardAnimStyle]}>
          {/* 3D Card Ledge */}
          <View style={styles.cardLedge} pointerEvents="none" />

          {/* Main Card Body */}
          <View style={[styles.card, cardStyle]}>
            {/* Subtle top notebook grid header accent */}
            <View style={styles.headerBgWrap} pointerEvents="none">
              <View style={[styles.topStrip, { backgroundColor: accentColor }]} />
              <Svg width="100%" height={128} style={styles.headerGridSvg}>
                <Defs>
                  <Pattern id="popupGrid" width={20} height={20} patternUnits="userSpaceOnUse">
                    <Line x1={0} y1={0} x2={20} y2={0} stroke="#E9F5F8" strokeWidth={1} />
                    <Line x1={0} y1={0} x2={0} y2={20} stroke="#E9F5F8" strokeWidth={1} />
                  </Pattern>
                </Defs>
                <Rect width="100%" height="100%" fill="url(#popupGrid)" />
              </Svg>
            </View>

            {decorations ? (
              <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                {decorations}
              </View>
            ) : null}

            <View style={styles.contentWrap}>{children}</View>
          </View>

          {/* Overlapping Top Emblem */}
          {badge ? (
            <View pointerEvents="none" style={styles.badgeContainer}>
              {badge}
            </View>
          ) : null}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(5, 49, 59, 0.50)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  outerWrap: {
    width: '100%',
    maxWidth: 360,
    position: 'relative',
    paddingTop: 34,
    paddingBottom: 6,
  },
  cardLedge: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 40,
    bottom: 0,
    borderRadius: 28,
    backgroundColor: '#C5DDE5',
  },
  card: {
    backgroundColor: Colors.pureWhite,
    borderRadius: 28,
    borderWidth: 2,
    borderColor: '#D6EAF0',
    overflow: 'hidden',
    ...Shadows.card,
  },
  headerBgWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 128,
  },
  topStrip: {
    height: 7,
    width: '100%',
  },
  headerGridSvg: {
    flex: 1,
    opacity: 0.75,
  },
  contentWrap: {
    paddingTop: 46,
    paddingBottom: Spacing.xl,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
  },
  badgeContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
});
