import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  Line,
  Path,
  Pattern,
  Rect,
} from 'react-native-svg';
import { Button } from '@/components/ui/Button';
import { BackIcon, PlayIcon } from '@/components/ui/Icons';
import { NotebookBackground } from '@/components/ui/NotebookBackground';
import { useApp } from '@/context/AppContext';
import { AudioService } from '@/services/audio';
import { HapticService } from '@/services/haptics';
import { Colors, FontFamilies, Radii, Shadows, Spacing, TouchTarget, Typography } from '@/theme';

const AnimatedPath = Animated.createAnimatedComponent(Path);

const LOOP_MS = 6400;
const VB_W = 320;
const VB_H = 248;
const BALL_R = 17;
const STROKE_W = 7;

interface Keyframe {
  t: number;
  v: number;
}

function buildInterp(frames: Keyframe[]) {
  return {
    inputRange: frames.map((f) => f.t),
    outputRange: frames.map((f) => f.v),
  };
}

function quadPoint(
  p0: { x: number; y: number },
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  u: number
) {
  const m = 1 - u;
  const x = m * m * p0.x + 2 * m * u * p1.x + u * u * p2.x;
  const y = m * m * p0.y + 2 * m * u * p1.y + u * u * p2.y;
  const dx = 2 * m * (p1.x - p0.x) + 2 * u * (p2.x - p1.x);
  const dy = 2 * m * (p1.y - p0.y) + 2 * u * (p2.y - p1.y);
  const len = Math.hypot(dx, dy) || 1;
  // Upward-left normal to curve direction (moving left -> right)
  return { x, y, nx: dy / len, ny: -dx / len };
}

/**
 * Visual, animated How to Play screen — demonstrates Draw -> Release -> Score
 * through a live looping notebook physics animation rather than text paragraphs.
 */
export default function HowToPlayScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { saveData, markTutorialCompleted } = useApp();
  const [activePhase, setActivePhase] = useState<0 | 1 | 2>(0);

  const stageW = Math.min(width - 36, 368);
  const stageH = Math.round((stageW * VB_H) / VB_W);
  const s = stageW / VB_W;

  const t = useRef(new Animated.Value(0)).current;
  const tSvg = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    t.setValue(0);
    tSvg.setValue(0);

    const listenerId = t.addListener(({ value }) => {
      const nextPhase: 0 | 1 | 2 = value < 0.35 ? 0 : value < 0.49 ? 1 : 2;
      setActivePhase((prev) => (prev === nextPhase ? prev : nextPhase));
    });

    const nativeLoop = Animated.loop(
      Animated.timing(t, {
        toValue: 1,
        duration: LOOP_MS,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    const svgLoop = Animated.loop(
      Animated.timing(tSvg, {
        toValue: 1,
        duration: LOOP_MS,
        easing: Easing.linear,
        useNativeDriver: false,
      })
    );

    nativeLoop.start();
    svgLoop.start();

    return () => {
      t.removeListener(listenerId);
      nativeLoop.stop();
      svgLoop.stop();
    };
  }, [t, tSvg]);

  const anim = useMemo(() => {
    const p0 = { x: 76, y: 80 };
    const p1 = { x: 138, y: 158 };
    const p2 = { x: 204, y: 132 };

    const samples = 24;
    const pts: { x: number; y: number; nx: number; ny: number }[] = [];
    for (let i = 0; i <= samples; i += 1) {
      pts.push(quadPoint(p0, p1, p2, i / samples));
    }

    let totalLen = 0;
    const dParts = [`M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`];
    for (let i = 1; i < pts.length; i += 1) {
      totalLen += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
      dParts.push(`L ${pts[i].x.toFixed(1)} ${pts[i].y.toFixed(1)}`);
    }
    const rampPath = dParts.join(' ');

    // Pointer draws ramp from t = 0.08 -> 0.34
    const penXFrames: Keyframe[] = [{ t: 0, v: pts[0].x * s }];
    const penYFrames: Keyframe[] = [{ t: 0, v: pts[0].y * s }];
    for (let i = 0; i <= samples; i += 1) {
      const frac = 0.08 + (i / samples) * 0.26;
      penXFrames.push({ t: frac, v: pts[i].x * s });
      penYFrames.push({ t: frac, v: pts[i].y * s });
    }
    penXFrames.push({ t: 1, v: pts[samples].x * s });
    penYFrames.push({ t: 1, v: pts[samples].y * s });

    const penOpacity = buildInterp([
      { t: 0, v: 0 },
      { t: 0.05, v: 1 },
      { t: 0.34, v: 1 },
      { t: 0.39, v: 0 },
      { t: 1, v: 0 },
    ]);

    const releaseRingScale = buildInterp([
      { t: 0, v: 0.4 },
      { t: 0.34, v: 0.4 },
      { t: 0.45, v: 1.9 },
      { t: 1, v: 1.9 },
    ]);
    const releaseRingOpacity = buildInterp([
      { t: 0, v: 0 },
      { t: 0.34, v: 0 },
      { t: 0.37, v: 0.9 },
      { t: 0.46, v: 0 },
      { t: 1, v: 0 },
    ]);

    const strokeDashoffset = buildInterp([
      { t: 0, v: totalLen },
      { t: 0.08, v: totalLen },
      { t: 0.34, v: 0 },
      { t: 0.94, v: 0 },
      { t: 0.98, v: totalLen },
      { t: 1, v: totalLen },
    ]);

    const strokeOpacity = buildInterp([
      { t: 0, v: 0 },
      { t: 0.075, v: 0 },
      { t: 0.085, v: 1 },
      { t: 0.92, v: 1 },
      { t: 0.97, v: 0 },
      { t: 1, v: 0 },
    ]);

    // Ball motion: rests at (46, 59), rolls across shelf -> ramp -> jumps into cup (258, 198)
    const offset = BALL_R + STROKE_W / 2;
    const ballXFrames: Keyframe[] = [
      { t: 0, v: 46 },
      { t: 0.45, v: 46 },
      { t: 0.49, v: 64 },
    ];
    const ballYFrames: Keyframe[] = [
      { t: 0, v: 59 },
      { t: 0.45, v: 59 },
      { t: 0.49, v: 60 },
    ];
    const ballRotFrames: Keyframe[] = [
      { t: 0, v: 0 },
      { t: 0.45, v: 0 },
      { t: 0.49, v: 55 },
    ];

    for (let i = 0; i <= samples; i += 2) {
      const frac = 0.50 + (i / samples) * 0.21;
      const pt = pts[i];
      ballXFrames.push({ t: frac, v: pt.x + pt.nx * offset });
      ballYFrames.push({ t: frac, v: pt.y + pt.ny * offset });
      ballRotFrames.push({ t: frac, v: 65 + (i / samples) * 280 });
    }

    // Arc off ramp lip into cup center (258, 197)
    ballXFrames.push(
      { t: 0.74, v: 222 },
      { t: 0.77, v: 243 },
      { t: 0.80, v: 258 },
      { t: 0.94, v: 258 },
      { t: 0.98, v: 46 },
      { t: 1, v: 46 }
    );
    ballYFrames.push(
      { t: 0.74, v: 102 },
      { t: 0.77, v: 138 },
      { t: 0.80, v: 197 },
      { t: 0.83, v: 192 },
      { t: 0.85, v: 197 },
      { t: 0.94, v: 197 },
      { t: 0.98, v: 59 },
      { t: 1, v: 59 }
    );
    ballRotFrames.push(
      { t: 0.74, v: 410 },
      { t: 0.77, v: 470 },
      { t: 0.80, v: 520 },
      { t: 0.94, v: 520 },
      { t: 0.98, v: 0 },
      { t: 1, v: 0 }
    );

    const ballOpacity = buildInterp([
      { t: 0, v: 1 },
      { t: 0.93, v: 1 },
      { t: 0.96, v: 0 },
      { t: 0.99, v: 1 },
      { t: 1, v: 1 },
    ]);

    const inkWidth = buildInterp([
      { t: 0, v: 84 },
      { t: 0.08, v: 84 },
      { t: 0.34, v: 58 },
      { t: 0.94, v: 58 },
      { t: 0.98, v: 84 },
      { t: 1, v: 84 },
    ]);

    const dwellWidth = buildInterp([
      { t: 0, v: 0 },
      { t: 0.80, v: 0 },
      { t: 0.87, v: 64 },
      { t: 0.94, v: 64 },
      { t: 0.97, v: 0 },
      { t: 1, v: 0 },
    ]);

    const starPop = buildInterp([
      { t: 0, v: 0 },
      { t: 0.84, v: 0 },
      { t: 0.88, v: 1.2 },
      { t: 0.91, v: 1 },
      { t: 0.94, v: 1 },
      { t: 0.97, v: 0 },
      { t: 1, v: 0 },
    ]);

    const cupGlowOpacity = buildInterp([
      { t: 0, v: 0 },
      { t: 0.80, v: 0 },
      { t: 0.85, v: 1 },
      { t: 0.94, v: 1 },
      { t: 0.97, v: 0 },
      { t: 1, v: 0 },
    ]);

    return {
      rampPath,
      totalLen,
      penX: buildInterp(penXFrames),
      penY: buildInterp(penYFrames),
      penOpacity,
      releaseRingScale,
      releaseRingOpacity,
      strokeDashoffset,
      strokeOpacity,
      ballX: {
        inputRange: ballXFrames.map((f) => f.t),
        outputRange: ballXFrames.map((f) => (f.v - BALL_R) * s),
      },
      ballY: {
        inputRange: ballYFrames.map((f) => f.t),
        outputRange: ballYFrames.map((f) => (f.v - BALL_R) * s),
      },
      ballRot: {
        inputRange: ballRotFrames.map((f) => f.t),
        outputRange: ballRotFrames.map((f) => `${f.v}deg`),
      },
      ballOpacity,
      inkWidth,
      dwellWidth,
      starPop,
      cupGlowOpacity,
    };
  }, [s]);

  const handlePlay = () => {
    void markTutorialCompleted();
    router.replace(`/play/${saveData.highestUnlockedLevel}`);
  };

  const ballSize = BALL_R * 2 * s;
  const endPtX = 204 * s;
  const endPtY = 132 * s;

  return (
    <NotebookBackground>
      <SafeAreaView style={styles.safeArea}>
        {/* Header */}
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
            <BackIcon size={20} color="#06343F" />
          </Pressable>
          <Text style={styles.headerTitle}>How to Play</Text>
          <View style={styles.headerSpacer} />
        </View>

        <View style={styles.body}>
          {/* Animated Visual Physics Stage */}
          <View style={[styles.stageCard, { width: stageW }]}>
            {/* Top HUD Mini Preview inside Stage */}
            <View style={styles.stageTopRow}>
              <View style={styles.phaseBadge}>
                <View
                  style={[
                    styles.phaseDot,
                    {
                      backgroundColor:
                        activePhase === 0
                          ? Colors.pureBlack
                          : activePhase === 1
                          ? Colors.deepCeruleanTeal
                          : Colors.bubblegumPink,
                    },
                  ]}
                />
                <Text style={styles.phaseBadgeText}>
                  {activePhase === 0
                    ? '1 · DRAW'
                    : activePhase === 1
                    ? '2 · RELEASE'
                    : '3 · SCORE'}
                </Text>
              </View>

              {/* Live Animated Ink Bar */}
              <View style={styles.inkPill}>
                <Svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="#06343F" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
                  <Path d="M4 20c3-1 4.5-2.5 6-5" />
                  <Path d="M14.5 4.5l5 5L10 19l-6 1 1-6z" />
                </Svg>
                <View style={styles.inkTrack}>
                  <Animated.View
                    style={[
                      styles.inkFill,
                      { width: tSvg.interpolate(anim.inkWidth) },
                    ]}
                  />
                </View>
              </View>
            </View>

            {/* Interactive Notebook Canvas Demo */}
            <View style={{ width: stageW, height: stageH }}>
              <Svg style={StyleSheet.absoluteFill} width={stageW} height={stageH} viewBox={`0 0 ${VB_W} ${VB_H}`}>
                <Defs>
                  <Pattern id="tutGrid" width={24} height={24} patternUnits="userSpaceOnUse">
                    <Line x1={0} y1={0} x2={24} y2={0} stroke="#EDF6F9" strokeWidth={1} />
                    <Line x1={0} y1={0} x2={0} y2={24} stroke="#EDF6F9" strokeWidth={1} />
                  </Pattern>
                </Defs>
                <Rect width={VB_W} height={VB_H} fill="url(#tutGrid)" />

                {/* Faint dashed guide arc */}
                <Path
                  d={anim.rampPath}
                  fill="none"
                  stroke="#D3E8EE"
                  strokeWidth={3}
                  strokeDasharray={[4, 6]}
                  strokeLinecap="round"
                />

                {/* Static Teal Shelf */}
                <Rect x={22} y={76} width={68} height={10} rx={5} fill={Colors.deepCeruleanTeal} />

                {/* Pink Target Cup Interior Fill */}
                <Rect x={220} y={176} width={76} height={46} fill="#FFEBF3" />

                {/* Cup Dwell Fill */}
                <Rect x={226} y={208} width={64} height={6} rx={3} fill="#FFD1E4" />
              </Svg>

              {/* Drawn Black Ink Ramp (animated dash reveal + native opacity fade) */}
              <Animated.View
                pointerEvents="none"
                style={[StyleSheet.absoluteFill, { opacity: t.interpolate(anim.strokeOpacity) }]}
              >
                <Svg width={stageW} height={stageH} viewBox={`0 0 ${VB_W} ${VB_H}`}>
                  <AnimatedPath
                    d={anim.rampPath}
                    fill="none"
                    stroke={Colors.pureBlack}
                    strokeWidth={STROKE_W}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray={[anim.totalLen, anim.totalLen]}
                    strokeDashoffset={tSvg.interpolate(anim.strokeDashoffset)}
                  />
                </Svg>
              </Animated.View>

              {/* Cup Dwell Active Bar (JS driver width) */}
              <Animated.View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  left: 226 * s,
                  top: 208 * s,
                  height: 6 * s,
                  borderRadius: 3 * s,
                  backgroundColor: Colors.bubblegumPink,
                  width: tSvg.interpolate({
                    inputRange: anim.dwellWidth.inputRange,
                    outputRange: anim.dwellWidth.outputRange.map((w) => w * s),
                  }),
                }}
              />

              {/* Rolling Cyan Ball */}
              <Animated.View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  width: ballSize,
                  height: ballSize,
                  opacity: t.interpolate(anim.ballOpacity),
                  transform: [
                    { translateX: t.interpolate(anim.ballX) },
                    { translateY: t.interpolate(anim.ballY) },
                    { rotate: t.interpolate(anim.ballRot) },
                  ],
                }}
              >
                <Svg width={ballSize} height={ballSize} viewBox="0 0 34 34">
                  <Circle cx={17} cy={17} r={17} fill={Colors.brightSkyCyan} />
                  <Ellipse cx={11} cy={9} rx={4.5} ry={2.4} transform="rotate(-28 11 9)" fill="#FFFFFF" fillOpacity={0.5} />
                  <Circle cx={12.5} cy={16} r={2.2} fill={Colors.pureBlack} />
                  <Circle cx={21.5} cy={16} r={2.2} fill={Colors.pureBlack} />
                </Svg>
              </Animated.View>

              {/* Cup Front Walls (over ball) */}
              <Svg style={StyleSheet.absoluteFill} width={stageW} height={stageH} viewBox={`0 0 ${VB_W} ${VB_H}`} pointerEvents="none">
                <Path
                  d="M 218 164 V 222 H 298 V 164"
                  fill="none"
                  stroke={Colors.bubblegumPink}
                  strokeWidth={7}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Svg>

              {/* Release Ripple Ring at end of stroke */}
              <Animated.View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  left: endPtX - 18 * s,
                  top: endPtY - 18 * s,
                  width: 36 * s,
                  height: 36 * s,
                  borderRadius: 18 * s,
                  borderWidth: 2.5,
                  borderColor: Colors.brightSkyCyan,
                  opacity: t.interpolate(anim.releaseRingOpacity),
                  transform: [{ scale: t.interpolate(anim.releaseRingScale) }],
                }}
              />

              {/* Animated Pencil / Hand Pointer */}
              <Animated.View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  left: -14 * s,
                  top: -14 * s,
                  opacity: t.interpolate(anim.penOpacity),
                  transform: [
                    { translateX: t.interpolate(anim.penX) },
                    { translateY: t.interpolate(anim.penY) },
                  ],
                }}
              >
                <Svg width={44 * s} height={44 * s} viewBox="0 0 44 44">
                  <Circle cx={14} cy={14} r={12} fill="rgba(0, 196, 230, 0.22)" />
                  <Circle cx={14} cy={14} r={6} fill={Colors.brightSkyCyan} stroke="#FFFFFF" strokeWidth={2} />
                  <Path
                    d="M17 17l13 13-3.5 3.5L13.5 20.5z"
                    fill="#06343F"
                    stroke="#FFFFFF"
                    strokeWidth={1.6}
                    strokeLinejoin="round"
                  />
                </Svg>
              </Animated.View>

              {/* Victory Stars & Cup Glow Pop */}
              <Animated.View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  left: 214 * s,
                  top: 112 * s,
                  width: 88 * s,
                  height: 44 * s,
                  opacity: t.interpolate(anim.cupGlowOpacity),
                  transform: [{ scale: t.interpolate(anim.starPop) }],
                }}
              >
                <Svg width={88 * s} height={44 * s} viewBox="0 0 88 44">
                  <Path
                    d="M20 14l2.4 5 5.5.8-4 3.8.9 5.4-4.8-2.6-4.8 2.6.9-5.4-4-3.8 5.5-.8z"
                    fill={Colors.brightSkyCyan}
                  />
                  <Path
                    d="M44 4l3.1 6.4 7 1-5 4.9 1.2 7-6.3-3.3-6.3 3.3 1.2-7-5-4.9 7-1z"
                    fill="#FFB020"
                    stroke="#E08A00"
                    strokeWidth={1}
                    strokeLinejoin="round"
                  />
                  <Path
                    d="M68 14l2.4 5 5.5.8-4 3.8.9 5.4-4.8-2.6-4.8 2.6.9-5.4-4-3.8 5.5-.8z"
                    fill={Colors.bubblegumPink}
                  />
                  <Circle cx={12} cy={32} r={2.5} fill={Colors.bubblegumPink} />
                  <Circle cx={76} cy={30} r={2.5} fill={Colors.brightSkyCyan} />
                </Svg>
              </Animated.View>
            </View>
          </View>

          {/* Visual 3-Cue Icon Strip (No Wordy Paragraphs) */}
          <View style={[styles.cueRow, { width: stageW }]}>
            {[
              {
                idx: 0 as const,
                label: 'Draw',
                color: Colors.pureBlack,
                bg: '#F2F6F8',
                icon: (
                  <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={Colors.pureBlack} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
                    <Path d="M4 20c3-1 4.5-2.5 6-5" />
                    <Path d="M14.5 4.5l5 5L10 19l-6 1 1-6z" />
                  </Svg>
                ),
              },
              {
                idx: 1 as const,
                label: 'Release',
                color: Colors.deepCeruleanTeal,
                bg: '#E8F7FA',
                icon: (
                  <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={Colors.deepCeruleanTeal} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
                    <Circle cx={12} cy={12} r={4} />
                    <Path d="M12 3v3M12 18v3M3 12h3M18 12h3" />
                  </Svg>
                ),
              },
              {
                idx: 2 as const,
                label: 'Score',
                color: Colors.bubblegumPink,
                bg: '#FFEBF3',
                icon: (
                  <Svg width={22} height={22} viewBox="0 0 24 24">
                    <Path
                      d="M12 3l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z"
                      fill={Colors.bubblegumPink}
                    />
                  </Svg>
                ),
              },
            ].map((item) => {
              const isActive = activePhase === item.idx;
              return (
                <View
                  key={item.label}
                  style={[
                    styles.cueTile,
                    isActive && {
                      borderColor: item.color,
                      backgroundColor: item.bg,
                      transform: [{ translateY: -2 }],
                    },
                  ]}
                >
                  <View style={[styles.cueIconCircle, { backgroundColor: item.bg }]}>
                    {item.icon}
                  </View>
                  <Text style={[styles.cueLabel, isActive && { color: item.color }]}>
                    {item.label}
                  </Text>
                </View>
              );
            })}
          </View>

          <View style={[styles.ctaWrap, { width: stageW }]}>
            <Button
              label="Got It — Let's Play!"
              onPress={handlePlay}
              variant="primary"
              size="lg"
              leftIcon={<PlayIcon size={18} color={Colors.pureWhite} />}
            />
          </View>
        </View>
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
    color: '#06343F',
  },
  headerSpacer: {
    width: TouchTarget.minSize,
  },
  body: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-evenly',
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xl,
  },
  stageCard: {
    backgroundColor: Colors.pureWhite,
    borderRadius: 26,
    borderWidth: 2,
    borderColor: '#D2E7EE',
    borderBottomWidth: 6,
    borderBottomColor: '#BFD9E2',
    overflow: 'hidden',
    ...Shadows.card,
  },
  stageTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    borderBottomWidth: 1.5,
    borderBottomColor: '#EAF4F7',
    backgroundColor: '#FAFDFF',
  },
  phaseBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#EDF8FB',
    borderRadius: Radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: '#CBE7F0',
  },
  phaseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  phaseBadgeText: {
    fontFamily: FontFamilies.bodyExtraBold,
    fontSize: 12,
    color: '#06343F',
    letterSpacing: 0.5,
  },
  inkPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: Colors.pureWhite,
    borderRadius: Radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: '#DCEBF0',
  },
  inkTrack: {
    width: 84,
    height: 7,
    borderRadius: 999,
    backgroundColor: '#E8F3F7',
    overflow: 'hidden',
  },
  inkFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: Colors.pureBlack,
  },
  cueRow: {
    flexDirection: 'row',
    gap: 10,
  },
  cueTile: {
    flex: 1,
    backgroundColor: Colors.pureWhite,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#D6E9EF',
    borderBottomWidth: 4,
    borderBottomColor: '#C5DDE5',
    paddingVertical: Spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    ...Shadows.subtle,
  },
  cueIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cueLabel: {
    fontFamily: FontFamilies.bodyExtraBold,
    fontSize: 13,
    color: '#06343F',
  },
  ctaWrap: {
    marginTop: Spacing.xs,
  },
});
