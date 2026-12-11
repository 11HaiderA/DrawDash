// HomeScreen.js — DrawDash home screen (Expo / React Native)
// Needs: react-native-svg  ->  npx expo install react-native-svg
// Wire the callbacks + progress props to your game state (see the props list below).

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StatusBar, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Defs, Ellipse, Line, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';

const AnimatedPath = Animated.createAnimatedComponent(Path);

// Set these to the fonts already loaded in the game (expo-font). undefined = system font.
const TITLE_FONT = 'Fredoka_700Bold';
const BODY_FONT = 'Nunito_600SemiBold';

const C = {
  paper: '#FFFFFF',
  grid: '#EEF6F8',
  margin: '#FFCFE0',
  ball: '#00C2E0',
  ballEdge: '#0A9AB5',
  teal: '#0E8C9E',
  tealDark: '#0B7A8A',
  tealEdge: '#075E6A',
  ink: '#111111',
  navy: '#05313B',
  text: '#06343F',
  muted: '#5A6470',
  pink: '#FF4F9A',
  cupFill: '#FFE6F0',
  amber: '#FFB020',
  amberEdge: '#E08A00',
  line: '#DCEBF0',
  lineEdge: '#E6F1F4',
  tileEdge: '#D5E8EE',
  trail: '#9DB6BD',
  dTeal: '#BFDDE5',
  dTeal2: '#9FCBD6',
  dPink: '#FFC6DA',
  dAmber: '#FFD27A',
};

const LOOP_MS = 3600; // ball hop + title wave share one loop

// ---------- animation helpers ----------
// Smooth (sine in-out) keyframes -> interpolate config. keys: [[t, value], ...] with t in 0..1
const kf = (keys, sub = 6) => {
  const inputRange = [];
  const outputRange = [];
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, v0] = keys[i];
    const [t1, v1] = keys[i + 1];
    for (let j = 0; j < sub; j++) {
      const f = j / sub;
      const e = 0.5 - 0.5 * Math.cos(Math.PI * f);
      inputRange.push(t0 + (t1 - t0) * f);
      outputRange.push(v0 + (v1 - v0) * e);
    }
  }
  const last = keys[keys.length - 1];
  inputRange.push(last[0]);
  outputRange.push(last[1]);
  return { inputRange, outputRange };
};
// Sample any periodic function over 0..1 (used for phase-shifted loops)
const sampleFn = (fn, n = 36) => {
  const inputRange = [];
  const outputRange = [];
  for (let i = 0; i <= n; i++) {
    inputRange.push(i / n);
    outputRange.push(fn(i / n));
  }
  return { inputRange, outputRange };
};
const useLoop = (duration, native = true) => {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const anim = Animated.loop(Animated.timing(v, { toValue: 1, duration, easing: Easing.linear, useNativeDriver: native }));
    anim.start();
    return () => anim.stop();
  }, []);
  return v;
};
const wave = (p) => (t) => 0.5 - 0.5 * Math.cos(2 * Math.PI * (t + p)); // 0..1..0, phase p

// ---------- pieces ----------
function PushButton({
  onPress,
  label,
  height,
  radius,
  edge = 6,
  edgeColor,
  faceStyle,
  gloss = false,
  style,
  children,
}) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={[{ height: height + edge }, style]}>
      {({ pressed }) => (
        <>
          <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height, borderRadius: radius, backgroundColor: edgeColor }} />
          <View
            style={[
              {
                height,
                borderRadius: radius,
                overflow: 'hidden',
                transform: [{ translateY: pressed ? edge - 1 : 0 }, { scale: pressed ? 0.99 : 1 }],
              },
              faceStyle,
            ]}
          >
            {gloss ? (
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  top: 4,
                  left: 20,
                  right: 20,
                  height: 6,
                  borderRadius: 999,
                  backgroundColor: 'rgba(255, 255, 255, 0.34)',
                }}
              />
            ) : null}
            {children}
          </View>
        </>
      )}
    </Pressable>
  );
}

// Floating pencil doodle (phase-shifted drift, 6 s loop)
function Doodle({ left, top, vb, phase, children }) {
  const v = useLoop(6000);
  const cfg = useMemo(() => {
    const w = wave(phase);
    return {
      tx: sampleFn((t) => 3 * w(t)),
      ty: sampleFn((t) => -6 * w(t)),
      rot: sampleFn((t) => 2 * w(t)),
    };
  }, [phase]);
  const [x, y, w, h] = vb;
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left,
        top,
        width: w,
        height: h,
        transform: [
          { translateX: v.interpolate(cfg.tx) },
          { translateY: v.interpolate(cfg.ty) },
          { rotate: v.interpolate({ inputRange: cfg.rot.inputRange, outputRange: cfg.rot.outputRange.map((d) => `${d}deg`) }) },
        ],
      }}
    >
      <Svg width={w} height={h} viewBox={`${x} ${y} ${w} ${h}`} fill="none">
        {children}
      </Svg>
    </Animated.View>
  );
}

// Twinkling sparkle (1.8 s loop, phase-shifted)
function Twinkle({ cx, cy, r, color, phase, shape = 'star' }) {
  const v = useLoop(1800);
  const cfg = useMemo(() => {
    const w = wave(phase);
    return {
      scale: sampleFn((t) => 0.55 + 0.6 * w(t)),
      opacity: sampleFn((t) => 0.35 + 0.65 * w(t)),
      rot: sampleFn((t) => 45 * w(t)),
    };
  }, [phase]);
  const d = r * 2;
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: cx - r,
        top: cy - r,
        width: d,
        height: d,
        opacity: v.interpolate(cfg.opacity),
        transform: [
          { scale: v.interpolate(cfg.scale) },
          { rotate: v.interpolate({ inputRange: cfg.rot.inputRange, outputRange: cfg.rot.outputRange.map((a) => `${a}deg`) }) },
        ],
      }}
    >
      <Svg width={d} height={d} viewBox={`${-r} ${-r} ${d} ${d}`}>
        {shape === 'star' ? (
          <Path
            d={`M0 ${-r} L${r * 0.3} ${-r * 0.3} L${r} 0 L${r * 0.3} ${r * 0.3} L0 ${r} L${-r * 0.3} ${r * 0.3} L${-r} 0 L${-r * 0.3} ${-r * 0.3} Z`}
            fill={color}
          />
        ) : (
          <Circle cx={0} cy={0} r={r} fill={color} />
        )}
      </Svg>
    </Animated.View>
  );
}

const GEAR_D =
  'M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z';

/**
 * Props
 *  stars, maxStars        e.g. 16, 180
 *  level                  next level to play, e.g. 12
 *  solved, totalLevels    e.g. 11, 60
 *  onPlay, onLevels, onHowToPlay, onSettings
 *  topInset               optional; defaults to the Android status bar height
 */
export default function HomeScreen({
  stars = 0,
  maxStars = 180,
  level = 1,
  solved = 0,
  totalLevels = 60,
  onPlay,
  onLevels,
  onHowToPlay,
  onSettings,
  topInset,
}) {
  const { width: W, height: H } = useWindowDimensions();
  const k = W / 390; // design was drawn at 390 wide
  const heroW = Math.min(W * 0.87, 380);
  const s = heroW / 320; // hero viewBox is 320 x 188
  const heroH = 188 * s;
  const titleSize = Math.min(W * 0.138, 62);
  const padTop = (topInset ?? StatusBar.currentHeight ?? 24) + 12;

  // ---------- loops ----------
  const t = useLoop(LOOP_MS); // master: ball hop, blink, title wave, dot
  const flow = useLoop(900, false); // dotted jump trail (svg prop -> JS driver)
  const ring = useLoop(1800); // play button pulse

  const ballSize = 80 * s;
  const A = useMemo(() => {
    // key poses: [t, lift (viewBox units), scaleX, scaleY]
    const P = [
      [0, 0, 1, 1],
      [0.58, 0, 1, 1],
      [0.63, 2, 1.08, 0.92],
      [0.72, -26, 0.95, 1.06],
      [0.81, 0, 1.12, 0.88],
      [0.87, -4, 0.97, 1.03],
      [0.92, 0, 1, 1],
      [1, 0, 1, 1],
    ];
    // scale pivots on the ball's bottom: add (1 - sy) * size/2 to the lift
    const ty = kf(P.map(([tt, y, , sy]) => [tt, y * s + ((1 - sy) * ballSize) / 2]));
    const sx = kf(P.map(([tt, , x]) => [tt, x]));
    const sy = kf(P.map(([tt, , , y]) => [tt, y]));
    const blink = kf([[0, 1], [0.4, 1], [0.42, 0.12], [0.44, 1], [1, 1]], 3);
    const letters = 'DrawDash'.split('').map((_, i) => {
      const d = (i * 70) / LOOP_MS;
      const keysY = [[0, 0], [0.72 + d, 0], [0.79 + d, -10], [0.86 + d, 1], [Math.min(0.93 + d, 0.999), 0], [1, 0]];
      const keysR = [[0, 0], [0.72 + d, 0], [0.79 + d, -3], [0.86 + d, 0], [1, 0]];
      const r = kf(keysR);
      return { y: kf(keysY), r: { inputRange: r.inputRange, outputRange: r.outputRange.map((a) => `${a}deg`) } };
    });
    const dotY = kf([[0, 0], [0.82, 0], [0.89, -12], [0.95, 0], [1, 0]]);
    const dotSX = kf([[0, 1], [0.82, 1], [0.89, 1.2], [0.95, 0.9], [1, 1]]);
    const dotSY = kf([[0, 1], [0.82, 1], [0.89, 1.2], [0.95, 1.1], [1, 1]]);
    return { ty, sx, sy, blink, letters, dotY, dotSX, dotSY };
  }, [s, ballSize]);

  // track middle area height for responsive background doodles
  const [midH, setMidH] = useState(0);
  const progressText = `${solved} of ${totalLevels} solved`;

  return (
    <View style={styles.root}>
      {/* layered notebook paper + soft ambient glow */}
      <Svg style={StyleSheet.absoluteFill} width={W} height={H} pointerEvents="none">
        <Defs>
          <Pattern id="grid" width={28} height={28} patternUnits="userSpaceOnUse">
            <Line x1={0} y1={0} x2={28} y2={0} stroke={C.grid} strokeWidth={1} />
            <Line x1={0} y1={0} x2={0} y2={28} stroke={C.grid} strokeWidth={1} />
          </Pattern>
          <Pattern id="majorGrid" width={140} height={140} patternUnits="userSpaceOnUse">
            <Line x1={0} y1={0} x2={140} y2={0} stroke="#E1F0F4" strokeWidth={1.2} />
            <Line x1={0} y1={0} x2={0} y2={140} stroke="#E1F0F4" strokeWidth={1.2} />
          </Pattern>
          <RadialGradient id="glowCyan" cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor={C.ball} stopOpacity={0.17} />
            <Stop offset="65%" stopColor={C.ball} stopOpacity={0.05} />
            <Stop offset="100%" stopColor={C.ball} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="glowPink" cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor={C.pink} stopOpacity={0.14} />
            <Stop offset="65%" stopColor={C.pink} stopOpacity={0.04} />
            <Stop offset="100%" stopColor={C.pink} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="glowAmber" cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor={C.amber} stopOpacity={0.12} />
            <Stop offset="100%" stopColor={C.amber} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width={W} height={H} fill="#FCFEFF" />
        <Circle cx={W * 0.56} cy={H * 0.36} r={W * 0.58} fill="url(#glowCyan)" />
        <Circle cx={W * 0.16} cy={H * 0.18} r={W * 0.42} fill="url(#glowAmber)" />
        <Circle cx={W * 0.88} cy={H * 0.62} r={W * 0.46} fill="url(#glowPink)" />
        <Rect width={W} height={H} fill="url(#grid)" />
        <Rect width={W} height={H} fill="url(#majorGrid)" />
        {/* subtle graph ruler ticks along left margin */}
        {Array.from({ length: Math.ceil(H / 28) }).map((_, idx) => (
          <Line
            key={idx}
            x1={15.5}
            y1={idx * 28}
            x2={idx % 5 === 0 ? 23 : 19}
            y2={idx * 28}
            stroke={C.margin}
            strokeWidth={1}
          />
        ))}
        <Rect x={9} y={0} width={1.5} height={H} fill={C.margin} />
        <Rect x={14} y={0} width={1.5} height={H} fill={C.margin} />
        {/* subtle background corner drafting arcs */}
        <Circle cx={W + 18} cy={H * 0.14} r={54} stroke="#DCEEF3" strokeWidth={1.5} strokeDasharray={[4, 6]} fill="none" />
        <Circle cx={-12} cy={H * 0.84} r={46} stroke="#FBE0EC" strokeWidth={1.5} strokeDasharray={[4, 6]} fill="none" />
      </Svg>

      <View style={[styles.content, { paddingTop: padTop }]}>
        {/* top bar */}
        <View style={styles.topBar}>
          <View style={styles.pill} accessible accessibilityLabel={`${stars} of ${maxStars} stars earned`}>
            <Svg width={22} height={22} viewBox="0 0 24 24">
              <Path d="M12 2.8l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.6l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z" fill={C.amber} stroke={C.amberEdge} strokeWidth={1.6} strokeLinejoin="round" />
            </Svg>
            <Text style={styles.pillText}>
              {stars} / {maxStars}
            </Text>
          </View>
          <Pressable
            onPress={onSettings}
            accessibilityRole="button"
            accessibilityLabel="Settings"
            style={({ pressed }) => [styles.iconBtn, pressed && { transform: [{ translateY: 2 }, { scale: 0.96 }] }]}
          >
            <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={C.tealDark} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
              <Circle cx={12} cy={12} r={3.2} />
              <Path d={GEAR_D} />
            </Svg>
          </Pressable>
        </View>

        {/* middle: hero + title, centred in the free space */}
        <View style={styles.middle} onLayout={(e) => setMidH(e.nativeEvent.layout.height)}>
          {/* floating physics & notebook doodles (always visible, positioned safely around edges) */}
          <Doodle left={24 * k} top={10} vb={[44, 96, 110, 76]} phase={0}>
            <Path d="M48 150 C 70 128, 92 150, 78 160 C 64 170, 62 140, 96 124 L 126 112" stroke={C.dTeal} strokeWidth={2} strokeDasharray={[2, 7]} strokeLinecap="round" />
            <Path d="M126 104 L 150 100 L 136 122 Z M126 104 L 136 122 L 132 110 Z" stroke={C.dTeal2} strokeWidth={2} strokeLinejoin="round" fill="#FFFFFF" />
          </Doodle>
          <Doodle left={W - 92} top={12} vb={[302, 94, 40, 40]} phase={0.33}>
            <Path d="M318 120 c0 -4 6 -5 8 -1 c3 5 -3 11 -9 9 c-8 -3 -7 -15 2 -18 c11 -3 19 8 15 18" stroke={C.dPink} strokeWidth={2.2} strokeLinecap="round" />
          </Doodle>
          {midH > 0 && (
            <>
              <Doodle left={22 * k} top={Math.max(120, midH - 68)} vb={[44, 504, 28, 28]} phase={0.66}>
                <Path d="M58 508 l3.2 7 7.6 1 -5.6 5.2 1.4 7.5 -6.6 -3.7 -6.6 3.7 1.4 -7.5 -5.6 -5.2 7.6 -1 z" stroke={C.dAmber} strokeWidth={2} strokeLinejoin="round" />
              </Doodle>
              <Doodle left={W - 142} top={Math.max(120, midH - 64)} vb={[256, 520, 104, 44]} phase={0.16}>
                <Path d="M262 560 Q 300 488, 340 540" stroke={C.dTeal} strokeWidth={2} strokeDasharray={[2, 7]} strokeLinecap="round" />
                <Circle cx={344} cy={550} r={10} stroke={C.dTeal2} strokeWidth={2} />
                <Circle cx={341} cy={549} r={1.3} fill={C.dTeal2} />
                <Circle cx={347} cy={549} r={1.3} fill={C.dTeal2} />
              </Doodle>
              <Doodle left={96 * k} top={Math.max(130, midH - 34)} vb={[88, 554, 44, 16]} phase={0.5}>
                <Path d="M92 566 q6 -8 12 0 t12 0 t12 0" stroke={C.dPink} strokeWidth={2.2} strokeLinecap="round" />
              </Doodle>
              <Twinkle cx={36 * k} cy={midH * 0.44} r={5} color={C.dAmber} phase={0.22} />
              <Twinkle cx={W - 58} cy={midH * 0.48} r={4.5} color={C.dTeal2} phase={0.72} />
            </>
          )}

          <View style={{ alignItems: 'center' }}>
            {/* hero: the intro's last frame, ball happy in the cup */}
            <View style={{ width: heroW, height: heroH }}>
              <Svg style={StyleSheet.absoluteFill} width={heroW} height={heroH} viewBox="0 0 320 188">
                <Rect x={14} y={40} width={70} height={10} rx={5} fill={C.teal} />
                <Path d="M30 37 C 70 52, 98 122, 146 122 S 186 102, 192 90" fill="none" stroke={C.ink} strokeWidth={6} strokeLinecap="round" />
                <AnimatedPath
                  d="M198 80 Q 222 42, 244 86"
                  fill="none"
                  stroke={C.trail}
                  strokeWidth={3}
                  strokeLinecap="round"
                  strokeDasharray={[1, 9]}
                  strokeDashoffset={flow.interpolate({ inputRange: [0, 1], outputRange: [0, -20] })}
                />
                <Rect x={200} y={124} width={96} height={58} fill={C.cupFill} />
              </Svg>

              {/* ball */}
              <Animated.View
                style={{
                  position: 'absolute',
                  left: 208 * s,
                  top: 98 * s,
                  width: ballSize,
                  height: ballSize,
                  transform: [{ translateY: t.interpolate(A.ty) }, { scaleX: t.interpolate(A.sx) }, { scaleY: t.interpolate(A.sy) }],
                }}
              >
                <View style={{ width: ballSize, height: ballSize, borderRadius: ballSize / 2, backgroundColor: C.ball }} />
                <Svg style={StyleSheet.absoluteFill} width={ballSize} height={ballSize} viewBox="208 98 80 80">
                  <Ellipse cx={231} cy={117} rx={10} ry={5.5} transform="rotate(-30 231 117)" fill="#FFFFFF" fillOpacity={0.5} />
                  <Ellipse cx={225} cy={152} rx={6} ry={3.5} fill={C.pink} fillOpacity={0.35} />
                  <Ellipse cx={271} cy={152} rx={6} ry={3.5} fill={C.pink} fillOpacity={0.35} />
                </Svg>
                {/* happy eyes (blink) */}
                <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ scaleY: t.interpolate(A.blink) }] }]}>
                  <Svg width={ballSize} height={ballSize} viewBox="208 98 80 80">
                    <Path d="M229 140 q6 -8 12 0" fill="none" stroke={C.ink} strokeWidth={4} strokeLinecap="round" />
                    <Path d="M255 140 q6 -8 12 0" fill="none" stroke={C.ink} strokeWidth={4} strokeLinecap="round" />
                  </Svg>
                </Animated.View>
              </Animated.View>

              {/* cup front (drawn over the ball) */}
              <Svg style={StyleSheet.absoluteFill} width={heroW} height={heroH} viewBox="0 0 320 188" pointerEvents="none">
                <Path d="M196 110 V184 H300 V110" fill="none" stroke={C.pink} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
              </Svg>

              {/* sparkles */}
              <Twinkle cx={210 * s} cy={74.6 * s} r={8.6 * s} color={C.amber} phase={0} />
              <Twinkle cx={292 * s} cy={78.6 * s} r={6.6 * s} color={C.pink} phase={0.33} />
              <Twinkle cx={276 * s} cy={55.2 * s} r={5.2 * s} color={C.ball} phase={0.66} />
              <Twinkle cx={306 * s} cy={100 * s} r={3 * s} color={C.teal} phase={0.5} shape="dot" />
              <Twinkle cx={186 * s} cy={62 * s} r={2.5 * s} color={C.pink} phase={0.16} shape="dot" />
            </View>

            {/* title: letters ripple, pink dot pops */}
            <View style={styles.titleRow} accessible accessibilityRole="header" accessibilityLabel="DrawDash">
              {'DrawDash'.split('').map((ch, i) => (
                <Animated.Text
                  key={i}
                  style={[
                    styles.title,
                    {
                      fontSize: titleSize,
                      color: i < 4 ? C.teal : C.ball,
                      transform: [{ translateY: t.interpolate(A.letters[i].y) }, { rotate: t.interpolate(A.letters[i].r) }],
                    },
                  ]}
                >
                  {ch}
                </Animated.Text>
              ))}
              <Animated.View
                style={{
                  width: titleSize * 0.28,
                  height: titleSize * 0.28,
                  borderRadius: titleSize,
                  backgroundColor: C.pink,
                  marginLeft: titleSize * 0.11,
                  marginTop: -titleSize * 0.1,
                  transform: [{ translateY: t.interpolate(A.dotY) }, { scaleX: t.interpolate(A.dotSX) }, { scaleY: t.interpolate(A.dotSY) }],
                }}
              />
            </View>
            <Text style={styles.tagline}>Think. Draw. Solve.</Text>
          </View>
        </View>

        {/* actions */}
        <View>
          <View>
            {/* pulse ring behind PLAY */}
            <Animated.View
              pointerEvents="none"
              style={[
                styles.ring,
                {
                  opacity: ring.interpolate({ inputRange: [0, 0.7, 1], outputRange: [0.45, 0, 0] }),
                  transform: [
                    { scaleX: ring.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1.08, 1.08] }) },
                    { scaleY: ring.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1.37, 1.37] }) },
                  ],
                },
              ]}
            />
            <PushButton onPress={onPlay} label={`Play level ${level}`} height={76} radius={38} edgeColor={C.ballEdge} faceStyle={styles.playFace} gloss>
              <View style={styles.playIcon}>
                <Svg width={18} height={20} viewBox="0 0 20 22">
                  <Path d="M4 2.5v17a1.5 1.5 0 0 0 2.3 1.3l12-8.5a1.5 1.5 0 0 0 0-2.6l-12-8.5A1.5 1.5 0 0 0 4 2.5z" fill="#00A9C7" />
                </Svg>
              </View>
              <View>
                <Text style={styles.playText}>PLAY</Text>
                <Text style={styles.playSub}>Level {level}</Text>
              </View>
            </PushButton>
          </View>

          <View style={styles.tileRow}>
            <PushButton onPress={onLevels} label={`Levels, ${progressText}`} height={106} radius={24} edge={6} edgeColor="#B9D7E0" faceStyle={styles.tileFace} gloss style={{ flex: 1 }}>
              <View style={[styles.badge, { backgroundColor: C.tealDark, transform: [{ rotate: '-4deg' }] }]}>
                <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth={2.4} strokeLinejoin="round">
                  <Rect x={3.5} y={3.5} width={7} height={7} rx={1.8} />
                  <Rect x={13.5} y={3.5} width={7} height={7} rx={1.8} />
                  <Rect x={3.5} y={13.5} width={7} height={7} rx={1.8} />
                  <Rect x={13.5} y={13.5} width={7} height={7} rx={1.8} />
                </Svg>
              </View>
              <Text style={styles.tileText}>Levels</Text>
              <Text style={styles.tileSub}>{progressText}</Text>
            </PushButton>
            <View style={{ width: 14 }} />
            <PushButton onPress={onHowToPlay} label="How to Play" height={106} radius={24} edge={6} edgeColor="#B9D7E0" faceStyle={styles.tileFace} gloss style={{ flex: 1 }}>
              <View style={[styles.badge, { backgroundColor: C.pink, transform: [{ rotate: '4deg' }] }]}>
                <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
                  <Path d="M4 20c3-1 4.5-2.5 6-5" />
                  <Path d="M14.5 4.5l5 5L10 19l-6 1 1-6z" />
                </Svg>
              </View>
              <Text style={styles.tileText}>How to Play</Text>
              <Text style={styles.tileSub}>Draw · Release · Watch</Text>
            </PushButton>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.paper },
  content: { flex: 1, paddingHorizontal: 22, paddingBottom: 28 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 46,
    paddingLeft: 12,
    paddingRight: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#CFE4EC',
    borderRadius: 999,
    borderBottomWidth: 4.5,
    borderBottomColor: '#C2DCE5',
  },
  pillText: { fontFamily: 'Nunito_800ExtraBold', fontSize: 16, color: C.text, marginLeft: 8 },
  iconBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#CFE4EC',
    borderBottomWidth: 4.5,
    borderBottomColor: '#C2DCE5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 8 },
  title: { fontFamily: TITLE_FONT, includeFontPadding: false },
  tagline: { fontFamily: BODY_FONT, fontSize: 17, color: C.muted, marginTop: 12, letterSpacing: 0.3 },
  ring: { position: 'absolute', left: 0, right: 0, top: 0, height: 76, borderRadius: 38, backgroundColor: C.ball },
  playFace: {
    backgroundColor: C.ball,
    borderWidth: 1.5,
    borderColor: C.ballEdge,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  playIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 3,
    borderBottomColor: '#D6F3F8',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
    paddingLeft: 3,
  },
  playText: { fontFamily: TITLE_FONT, fontSize: 28, letterSpacing: 1, color: C.navy, lineHeight: 30 },
  playSub: { fontFamily: 'Nunito_800ExtraBold', fontSize: 14, color: C.navy, lineHeight: 17 },
  tileRow: { flexDirection: 'row', marginTop: 18 },
  tileFace: {
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#CFE4EC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  tileText: { fontFamily: 'Nunito_800ExtraBold', fontSize: 17, color: C.text },
  tileSub: { fontFamily: 'Nunito_700Bold', fontSize: 12, color: C.muted, marginTop: 1 },
});
