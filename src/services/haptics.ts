import * as Haptics from 'expo-haptics';

/**
 * Centralized tactile feedback helper respecting the user's haptic preference.
 */
export const HapticService = {
  async light(enabled: boolean): Promise<void> {
    if (!enabled) return;
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {
      // Ignore on unsupported devices/platforms
    }
  },

  async warning(enabled: boolean): Promise<void> {
    if (!enabled) return;
    try {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    } catch {
      // Ignore on unsupported devices/platforms
    }
  },

  async success(enabled: boolean): Promise<void> {
    if (!enabled) return;
    try {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      // Ignore on unsupported devices/platforms
    }
  },
};
