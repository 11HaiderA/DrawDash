import React from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import Svg, { Circle, Rect } from 'react-native-svg';
import { useApp } from '@/context/AppContext';
import { Colors, Radii, Spacing, Typography } from '@/theme';
import { Button } from '../ui/Button';
import { HomeIcon, PlayIcon, RestartIcon } from '../ui/Icons';
import { PopupShell } from '../ui/PopupShell';

interface PauseModalProps {
  visible: boolean;
  levelNumber: number;
  onResume: () => void;
  onRestart: () => void;
  onHome: () => void;
}

export function PauseModal({
  visible,
  levelNumber,
  onResume,
  onRestart,
  onHome,
}: PauseModalProps) {
  const { saveData, updatePreferences } = useApp();

  const badge = (
    <Svg width={68} height={68} viewBox="0 0 68 68">
      <Circle cx={34} cy={36} r={30} fill="#075E6A" />
      <Circle cx={34} cy={32} r={30} fill={Colors.deepCeruleanTeal} stroke="#FFFFFF" strokeWidth={4} />
      <Rect x={24} y={20} width={7} height={24} rx={3.5} fill="#FFFFFF" />
      <Rect x={37} y={20} width={7} height={24} rx={3.5} fill="#FFFFFF" />
    </Svg>
  );

  return (
    <PopupShell
      visible={visible}
      onRequestClose={onResume}
      accentColor={Colors.deepCeruleanTeal}
      badge={badge}
    >
      <View style={styles.levelPill}>
        <Text style={styles.kicker}>LEVEL {levelNumber}</Text>
      </View>
      <Text style={styles.title}>Game Paused</Text>

      <View style={styles.settingsTray}>
        <View style={styles.soundRow}>
          <Text style={styles.soundLabel}>Music</Text>
          <Switch
            value={saveData.preferences.musicEnabled}
            onValueChange={(value) => void updatePreferences({ musicEnabled: value })}
            trackColor={{ false: '#D5E8EE', true: Colors.brightSkyCyan }}
            thumbColor={Colors.pureWhite}
          />
        </View>
        <View style={styles.rowDivider} />
        <View style={styles.soundRow}>
          <Text style={styles.soundLabel}>Musical Ink</Text>
          <Switch
            value={saveData.preferences.musicalInkEnabled}
            onValueChange={(value) => void updatePreferences({ musicalInkEnabled: value })}
            trackColor={{ false: '#D5E8EE', true: Colors.brightSkyCyan }}
            thumbColor={Colors.pureWhite}
          />
        </View>
        <View style={styles.rowDivider} />
        <View style={styles.soundRow}>
          <Text style={styles.soundLabel}>Sound Effects</Text>
          <Switch
            value={saveData.preferences.soundEnabled}
            onValueChange={(value) => void updatePreferences({ soundEnabled: value })}
            trackColor={{ false: '#D5E8EE', true: Colors.brightSkyCyan }}
            thumbColor={Colors.pureWhite}
          />
        </View>
        <View style={styles.rowDivider} />
        <View style={styles.soundRow}>
          <Text style={styles.soundLabel}>Cinematic Slow-Mo</Text>
          <Switch
            value={saveData.preferences.cinematicEnabled}
            onValueChange={(value) => void updatePreferences({ cinematicEnabled: value })}
            trackColor={{ false: '#D5E8EE', true: Colors.brightSkyCyan }}
            thumbColor={Colors.pureWhite}
          />
        </View>
      </View>

      <View style={styles.actions}>
        <Button
          label="Resume"
          onPress={onResume}
          variant="primary"
          size="lg"
          leftIcon={<PlayIcon size={18} color={Colors.pureWhite} />}
        />
        <View style={styles.secondaryRow}>
          <Button
            label="Restart"
            onPress={onRestart}
            variant="outline"
            style={styles.halfBtn}
            leftIcon={<RestartIcon size={17} color={Colors.deepCeruleanTeal} />}
          />
          <Button
            label="Home"
            onPress={onHome}
            variant="ghost"
            style={styles.halfBtn}
            leftIcon={<HomeIcon size={17} color="#06343F" />}
          />
        </View>
      </View>
    </PopupShell>
  );
}

const styles = StyleSheet.create({
  levelPill: {
    backgroundColor: '#E5F5F7',
    borderWidth: 1,
    borderColor: '#B8DCE3',
    borderRadius: Radii.pill,
    paddingHorizontal: Spacing.md,
    paddingVertical: 4,
  },
  kicker: {
    ...Typography.badge,
    color: Colors.deepCeruleanTeal,
    letterSpacing: 1,
  },
  title: {
    ...Typography.h1,
    color: '#06343F',
    marginTop: Spacing.sm,
    marginBottom: Spacing.lg,
    textAlign: 'center',
  },
  settingsTray: {
    width: '100%',
    backgroundColor: '#F4FAFC',
    borderWidth: 1.5,
    borderColor: '#DCEBF0',
    borderRadius: 18,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    marginBottom: Spacing.xl,
  },
  soundRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.xs + 2,
  },
  rowDivider: {
    height: 1,
    backgroundColor: '#DCEBF0',
  },
  soundLabel: {
    ...Typography.bodyStrong,
    color: '#06343F',
  },
  actions: {
    width: '100%',
    gap: Spacing.md,
  },
  secondaryRow: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  halfBtn: {
    flex: 1,
  },
});
