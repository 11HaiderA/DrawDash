import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { BackIcon, RestartIcon } from '@/components/ui/Icons';
import { NotebookBackground } from '@/components/ui/NotebookBackground';
import { PopupShell } from '@/components/ui/PopupShell';
import { AppInfo } from '@/constants/appInfo';
import { useApp } from '@/context/AppContext';
import { AudioService } from '@/services/audio';
import { HapticService } from '@/services/haptics';
import { Colors, Radii, Shadows, Spacing, TouchTarget, Typography } from '@/theme';

/**
 * Settings screen (GDD Section 16).
 * Persists Music, Sound Effects, and Haptics locally; displays version,
 * temporary credits, and non-invented placeholders for Privacy Policy & Support.
 */
export default function SettingsScreen() {
  const router = useRouter();
  const { saveData, updatePreferences, resetAllProgress } = useApp();
  const [showResetModal, setShowResetModal] = useState(false);

  const handleToggle = (
    key: 'musicEnabled' | 'soundEnabled' | 'hapticsEnabled' | 'musicalInkEnabled' | 'cinematicEnabled',
    value: boolean
  ) => {
    if (key !== 'soundEnabled' || value) {
      AudioService.playClick();
    }
    void HapticService.light(key === 'hapticsEnabled' ? value : saveData.preferences.hapticsEnabled);
    void updatePreferences({ [key]: value });
  };

  const confirmResetProgress = () => {
    setShowResetModal(true);
  };

  const handleConfirmReset = () => {
    setShowResetModal(false);
    void resetAllProgress();
  };

  return (
    <NotebookBackground>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <Pressable
            onPress={() => {
              AudioService.playClick();
              void HapticService.light(saveData.preferences.hapticsEnabled);
              router.back();
            }}
            style={({ pressed }) => [styles.backBtn, pressed && { transform: [{ translateY: 2 }] }]}
            accessibilityRole="button"
            accessibilityLabel="Back"
          >
            <BackIcon size={20} color={Colors.pureBlack} />
          </Pressable>
          <Text style={styles.headerTitle}>Settings</Text>
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          {/* Audio & Haptics */}
          <Card style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Audio & Feedback</Text>

            <View style={styles.row}>
              <View style={styles.rowText}>
                <Text style={styles.rowLabel}>Music</Text>
                <Text style={styles.rowSub}>Playful looping background music</Text>
              </View>
              <Switch
                value={saveData.preferences.musicEnabled}
                onValueChange={(v) => handleToggle('musicEnabled', v)}
                trackColor={{ false: Colors.paleIceBlue, true: Colors.brightSkyCyan }}
                thumbColor={Colors.pureWhite}
              />
            </View>

            <View style={styles.divider} />

            <View style={styles.divider} />

            <View style={styles.row}>
              <View style={styles.rowText}>
                <Text style={styles.rowLabel}>Musical Drawing Chimes</Text>
                <Text style={styles.rowSub}>
                  Pentatonic ink notes while sketching · fully independent bus
                </Text>
              </View>
              <Switch
                value={saveData.preferences.musicalInkEnabled}
                onValueChange={(v) => handleToggle('musicalInkEnabled', v)}
                trackColor={{ false: Colors.paleIceBlue, true: Colors.brightSkyCyan }}
                thumbColor={Colors.pureWhite}
              />
            </View>

            <View style={styles.divider} />

            <View style={styles.row}>
              <View style={styles.rowText}>
                <Text style={styles.rowLabel}>Sound Effects</Text>
                <Text style={styles.rowSub}>
                  Bounces, impacts, UI clicks, victory stingers
                </Text>
              </View>
              <Switch
                value={saveData.preferences.soundEnabled}
                onValueChange={(v) => handleToggle('soundEnabled', v)}
                trackColor={{ false: Colors.paleIceBlue, true: Colors.brightSkyCyan }}
                thumbColor={Colors.pureWhite}
              />
            </View>

            <View style={styles.divider} />

            <View style={styles.row}>
              <View style={styles.rowText}>
                <Text style={styles.rowLabel}>Haptic Feedback</Text>
                <Text style={styles.rowSub}>Subtle vibrations on draws, hits, and wins</Text>
              </View>
              <Switch
                value={saveData.preferences.hapticsEnabled}
                onValueChange={(v) => handleToggle('hapticsEnabled', v)}
                trackColor={{ false: Colors.paleIceBlue, true: Colors.brightSkyCyan }}
                thumbColor={Colors.pureWhite}
              />
            </View>
          </Card>

          {/* Cinematic presentation */}
          <Card style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Cinematics & Motion</Text>

            <View style={styles.row}>
              <View style={styles.rowText}>
                <Text style={styles.rowLabel}>Golden Finish Slow-Mo</Text>
                <Text style={styles.rowSub}>
                  Bullet-time, camera punch-in, and vignette near the basket
                </Text>
              </View>
              <Switch
                value={saveData.preferences.cinematicEnabled}
                onValueChange={(v) => handleToggle('cinematicEnabled', v)}
                trackColor={{ false: Colors.paleIceBlue, true: Colors.brightSkyCyan }}
                thumbColor={Colors.pureWhite}
              />
            </View>
          </Card>

          {/* Information & Legal Placeholders */}
          <Card style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>About DrawDash</Text>

            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>App Version</Text>
              <Text style={styles.infoValue}>{AppInfo.version}</Text>
            </View>

            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>Credits</Text>
              <Text style={styles.infoValue}>{AppInfo.credits}</Text>
            </View>

            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>Privacy Policy</Text>
              <Text style={styles.placeholderValue}>
                {AppInfo.privacyPolicyPlaceholder}
              </Text>
            </View>

            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>Support</Text>
              <Text style={styles.placeholderValue}>
                {AppInfo.supportEmailPlaceholder}
              </Text>
            </View>
          </Card>

          {/* Actions */}
          <View style={styles.actions}>
            <Button
              label="Reset Local Progress"
              onPress={confirmResetProgress}
              variant="ghost"
              textStyle={{ color: Colors.bubblegumPink }}
            />
          </View>
        </ScrollView>

        <PopupShell
          visible={showResetModal}
          onRequestClose={() => setShowResetModal(false)}
          accentColor={Colors.bubblegumPink}
          badge={
            <Svg width={68} height={68} viewBox="0 0 68 68">
              <Circle cx={34} cy={36} r={30} fill="#CC2F72" />
              <Circle cx={34} cy={32} r={30} fill={Colors.bubblegumPink} stroke="#FFFFFF" strokeWidth={4} />
              <Path d="M34 19v16" stroke="#FFFFFF" strokeWidth={4.5} strokeLinecap="round" />
              <Circle cx={34} cy={43} r={2.8} fill="#FFFFFF" />
            </Svg>
          }
        >
          <View style={styles.resetPill}>
            <Text style={styles.resetKicker}>CONFIRM RESET</Text>
          </View>
          <Text style={styles.resetTitle}>Reset Progress?</Text>
          <Text style={styles.resetBody}>
            This clears all unlocked levels and earned stars saved on this device.
          </Text>
          <View style={styles.resetActions}>
            <Button
              label="Cancel"
              onPress={() => setShowResetModal(false)}
              variant="outline"
              style={styles.resetBtn}
            />
            <Button
              label="Reset"
              onPress={handleConfirmReset}
              variant="accent"
              style={styles.resetBtn}
              leftIcon={<RestartIcon size={17} color={Colors.pureWhite} />}
            />
          </View>
        </PopupShell>
      </SafeAreaView>
    </NotebookBackground>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  backBtn: {
    width: TouchTarget.minSize,
    height: TouchTarget.minSize,
    borderRadius: Radii.pill,
    backgroundColor: Colors.pureWhite,
    borderWidth: 1.5,
    borderColor: '#CFE4EC',
    borderBottomWidth: 4,
    borderBottomColor: '#C1DCE5',
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.subtle,
  },
  headerTitle: {
    ...Typography.h2,
    color: Colors.deepCeruleanTeal,
  },
  headerSpacer: {
    width: TouchTarget.minSize,
  },
  content: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xxl,
    gap: Spacing.lg,
  },
  sectionCard: {
    gap: Spacing.md,
  },
  sectionTitle: {
    ...Typography.h3,
    color: Colors.deepCeruleanTeal,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  rowText: {
    flex: 1,
  },
  rowLabel: {
    ...Typography.bodyStrong,
    color: Colors.pureBlack,
  },
  rowSub: {
    ...Typography.caption,
    color: Colors.blackMuted,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.paleIceBlue,
  },
  infoItem: {
    gap: 2,
  },
  infoLabel: {
    ...Typography.caption,
    color: Colors.deepCeruleanTeal,
  },
  infoValue: {
    ...Typography.bodyStrong,
    color: Colors.pureBlack,
  },
  placeholderValue: {
    ...Typography.body,
    color: Colors.blackMuted,
  },
  actions: {
    gap: Spacing.md,
  },
  resetPill: {
    backgroundColor: '#FFE8F2',
    borderWidth: 1,
    borderColor: '#FFC4DC',
    borderRadius: Radii.pill,
    paddingHorizontal: Spacing.md,
    paddingVertical: 4,
  },
  resetKicker: {
    ...Typography.badge,
    color: '#B82362',
    letterSpacing: 1,
  },
  resetTitle: {
    ...Typography.h1,
    color: '#06343F',
    marginTop: Spacing.sm,
    textAlign: 'center',
  },
  resetBody: {
    ...Typography.body,
    color: Colors.blackMuted,
    textAlign: 'center',
    marginTop: Spacing.sm,
    marginBottom: Spacing.xl,
  },
  resetActions: {
    width: '100%',
    flexDirection: 'row',
    gap: Spacing.md,
  },
  resetBtn: {
    flex: 1,
  },
});
