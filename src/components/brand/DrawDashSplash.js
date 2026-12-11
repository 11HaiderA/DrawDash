// DrawDashSplash.js — animated splash intro for DrawDash (Expo / React Native)
// Needs: react-native-svg  ->  npx expo install react-native-svg
// Usage: <DrawDashSplash onFinish={() => navigation.replace('Home')} />
// Tap anywhere to skip.

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import * as SplashScreen from 'expo-splash-screen';
import { NotebookBackground } from '@/components/ui/NotebookBackground';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedRect = Animated.createAnimatedComponent(Rect);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

// Set these to the fonts you already load in the game (e.g. via expo-font). undefined = system font.
const TITLE_FONT = 'Fredoka_700Bold';
const BODY_FONT = 'Nunito_600SemiBold';

const C = {
  paper: '#FFFFFF',
  grid: '#EEF6F8',
  margin: '#FFCFE0',
  ball: '#00C2E0',
  teal: '#0E8C9E',
  ink: '#111111',
  pink: '#FF4F9A',
  cupFill: '#FFE6F0',
  text: '#5A5F66',
  iris: '#0B2B33',
};
const SPARK_COLORS = [C.pink, C.ball, C.teal, '#FFC233'];

// ---------- scene geometry (viewBox units) ----------
// Ramp shape + cup position were tuned with the physics sim below so the ball
// rolls, launches off the lip, clears the rim and lands on the cup floor.
const VB_W = 320;
const VB_H = 170;
const BALL_R = 15;
const LINE_W = 6;
const WALL_W = 7;
const RAMP = [
  { x: 34, y: 46 },
  { x: 80, y: 68 },
  { x: 140, y: 116 },
  { x: 219.5, y: 65.5 },
];
const PLATFORM = { x: 12, y: 45, w: 84, h: 11 };
const CUP = { l: 238, r: 306, top: 96, bottom: 158 };
const LINE_D = `M${RAMP[0].x} ${RAMP[0].y} C${RAMP[1].x} ${RAMP[1].y} ${RAMP[2].x} ${RAMP[2].y} ${RAMP[3].x} ${RAMP[3].y}`;
const CUP_D = `M${CUP.l} ${CUP.top} L${CUP.l} ${CUP.bottom} L${CUP.r} ${CUP.bottom} L${CUP.r} ${CUP.top}`;
const CUP_LEN = (CUP.bottom - CUP.top) * 2 + (CUP.r - CUP.l);
const PLAYBACK = 0.8; // 0.8 = play the physics 25% faster than simulated (same as stronger gravity)

const bz = (t) => {
  const u = 1 - t, P = RAMP;
  return {
    x: u * u * u * P[0].x + 3 * u * u * t * P[1].x + 3 * u * t * t * P[2].x + t * t * t * P[3].x,
    y: u * u * u * P[0].y + 3 * u * u * t * P[1].y + 3 * u * t * t * P[2].y + t * t * t * P[3].y,
  };
};
const bzTan = (t) => {
  const u = 1 - t, P = RAMP;
  const dx = 3 * u * u * (P[1].x - P[0].x) + 6 * u * t * (P[2].x - P[1].x) + 3 * t * t * (P[3].x - P[2].x);
  const dy = 3 * u * u * (P[1].y - P[0].y) + 6 * u * t * (P[2].y - P[1].y) + 3 * t * t * (P[3].y - P[2].y);
  const l = Math.hypot(dx, dy);
  return { x: dx / l, y: dy / l };
};

// Real physics: ball rolls on the ramp (rolling solid sphere, a = 5/7·g·sinθ),
// leaves the lip as a projectile, collides with the cup walls/floor (restitution 0.3),
// then rolling resistance brings it to rest. Recorded at 60 fps.
const SIM = (() => {
  const g = 900, e = 0.3, R = BALL_R, off = BALL_R + LINE_W / 2, dt = 1 / 480;
  const N = 600, ts = [0], ss = [0];
  let pr = bz(0);
  for (let i = 1; i <= N; i++) {
    const t = i / N, p = bz(t);
    ss.push(ss[i - 1] + Math.hypot(p.x - pr.x, p.y - pr.y));
    ts.push(t);
    pr = p;
  }
  const L = ss[N];
  const tAt = (s) => {
    let i = 1;
    while (i < N && ss[i] < s) i++;
    const f = (s - ss[i - 1]) / (ss[i] - ss[i - 1] || 1);
    return ts[i - 1] + (ts[i] - ts[i - 1]) * f;
  };
  const frames = [];
  const pen = [];
  for (let i = 0; i <= 40; i++) { const q = bz(tAt((L * i) / 40)); pen.push({ t: i / 40, x: q.x, y: q.y }); }
  let s = 0, v = 10, ang = 0, time = 0, step = 0, firstFloor = null, landAt = null;
  const rec = (x, y) => { if (step++ % 8 === 0) frames.push({ t: time, x, y, a: ang }); };
  while (s < L) {
    const t = tAt(s), tn = bzTan(t), p = bz(t);
    rec(p.x + tn.y * off, p.y - tn.x * off);
    v += g * tn.y * (5 / 7) * dt;
    s += v * dt; ang += (v * dt) / R; time += dt;
  }
  const tn = bzTan(1), p = bz(1);
  let x = p.x + tn.y * off, y = p.y - tn.x * off, vx = tn.x * v, vy = tn.y * v, w = v / R, rest = 0;
  const segs = [
    [CUP.l, CUP.top, CUP.l, CUP.bottom],
    [CUP.l, CUP.bottom, CUP.r, CUP.bottom],
    [CUP.r, CUP.bottom, CUP.r, CUP.top],
  ];
  const floorY = CUP.bottom - WALL_W / 2 - R;
  for (let k = 0; k < 480 * 4; k++) {
    vy += g * dt; x += vx * dt; y += vy * dt; ang += w * dt; time += dt;
    segs.forEach(([ax, ay, bx, by], si) => {
      const ex = bx - ax, ey = by - ay;
      let u = ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey);
      u = Math.max(0, Math.min(1, u));
      const cx = ax + ex * u, cy = ay + ey * u, dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy), min = R + WALL_W / 2;
      if (d < min) {
        const nx = dx / d, ny = dy / d;
        x = cx + nx * min; y = cy + ny * min;
        const vn = vx * nx + vy * ny;
        if (vn < 0) {
          vx -= (1 + e) * vn * nx; vy -= (1 + e) * vn * ny;
          if (si === 1 && firstFloor === null) { firstFloor = time; landAt = { x, y }; }
        }
      }
    });
    const onFloor = Math.abs(y - floorY) < 0.6 && Math.abs(vy) < 25;
    if (onFloor) { vx *= Math.pow(0.35, dt); w = vx / R; }
    rec(x, y);
    if (onFloor && Math.abs(vx) < 4) { if (++rest > 40) break; } else rest = 0;
  }
  frames.push({ t: time, x, y, a: ang });
  const T = time;
  const turns = Math.max(1, Math.round(ang / (2 * Math.PI)));
  const spin = (turns * 2 * Math.PI) / ang; // finish on whole turns so the face ends upright
  return {
    input: frames.map((f) => f.t / T),
    xs: frames.map((f) => f.x),
    ys: frames.map((f) => f.y),
    angles: frames.map((f) => `${((f.a * spin * 180) / Math.PI).toFixed(1)}deg`),
    rollMs: Math.round(T * 1000 * PLAYBACK),
    landMs: Math.round(firstFloor * 1000 * PLAYBACK),
    rest: { x, y },
    land: landAt,
    lineLen: L,
    pen: { input: pen.map((q) => q.t), xs: pen.map((q) => q.x), ys: pen.map((q) => q.y) },
  };
})();
const LINE_LEN = SIM.lineLen + 2;

// timeline anchors (ms)
const ROLL_AT = 2850;
const LAND_AT = ROLL_AT + SIM.landMs;
const IRIS_AT = LAND_AT + 850;
const REST = SIM.rest;

// ---------- helpers ----------
const tm = (v, toValue, duration, easing, native = true) =>
  Animated.timing(v, { toValue, duration, easing, useNativeDriver: native });
const at = (ms, anim) => Animated.sequence([Animated.delay(ms), anim]);
const blinkAnim = (v, ms) => at(ms, Animated.sequence([tm(v, 1, 80, Easing.linear), tm(v, 0, 80, Easing.linear)]));
const popOut = (s) => Easing.out(Easing.back(s));

function Face({ size, blink }) {
  const eye = size * 0.09;
  const eyeStyle = {
    width: eye,
    height: eye,
    borderRadius: eye / 2,
    marginHorizontal: size * 0.07,
    backgroundColor: C.ink,
    transform: [{ scaleY: blink.interpolate({ inputRange: [0, 1], outputRange: [1, 0.12] }) }],
  };
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.ball, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          position: 'absolute',
          left: size * 0.2,
          top: size * 0.16,
          width: size * 0.18,
          height: size * 0.12,
          borderRadius: size,
          backgroundColor: 'rgba(255,255,255,0.45)',
          transform: [{ rotate: '-30deg' }],
        }}
      />
      <View style={{ flexDirection: 'row', marginTop: size * 0.06 }}>
        <Animated.View style={eyeStyle} />
        <Animated.View style={eyeStyle} />
      </View>
    </View>
  );
}

export default function DrawDashSplash({ onFinish }) {
  const { width: W, height: H } = useWindowDimensions();
  const D = Math.hypot(W, H);
  const sceneW = Math.min(W * 0.86, 420);
  const S = sceneW / VB_W;
  const sceneH = VB_H * S;
  const titleSize = Math.min(W * 0.14, 64);
  const bigSize = Math.min(W * 0.24, 110);

  const [sceneXY, setSceneXY] = useState(null);
  const finished = useRef(false);
  const master = useRef(null);

  const v = useRef({
    paper: new Animated.Value(0),
    margin: new Animated.Value(0),
    drop: new Animated.Value(0),
    bigBlink: new Animated.Value(0),
    smallBlink: new Animated.Value(0),
    letters: 'DrawDash'.split('').map(() => new Animated.Value(0)),
    dot: new Animated.Value(0),
    tag: [0, 1, 2].map(() => new Animated.Value(0)),
    cap: [0, 1, 2].map(() => new Animated.Value(0)),
    platform: new Animated.Value(0), // JS (svg)
    cup: new Animated.Value(0), // JS (svg)
    draw: new Animated.Value(0), // JS (svg)
    pen: new Animated.Value(0), // JS (svg)
    cupGlow: new Animated.Value(0), // JS (svg)
    iris: new Animated.Value(0), // JS (svg)
    pop: new Animated.Value(0),
    roll: new Animated.Value(0),
    squash: new Animated.Value(0),
    spark: new Animated.Value(0),
  }).current;

  const finish = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    onFinish && onFinish();
  }, [onFinish]);

  useEffect(() => {
    const letterAnims = v.letters.map((lv, i) => at(700 + i * 55, tm(lv, 1, 320, popOut(2))));
    const tagAnims = v.tag.map((tv, i) => at(1300 + i * 140, tm(tv, 1, 350, Easing.out(Easing.cubic))));

    master.current = Animated.parallel([
      tm(v.paper, 1, 350, Easing.linear),
      at(100, tm(v.margin, 1, 500, Easing.out(Easing.cubic))),
      at(150, tm(v.drop, 1, 700, Easing.bounce)),
      blinkAnim(v.bigBlink, 1000),
      ...letterAnims,
      at(1250, tm(v.dot, 1, 380, popOut(3))),
      ...tagAnims,
      // scene build
      at(1500, tm(v.platform, 1, 350, Easing.out(Easing.cubic), false)),
      at(1550, tm(v.cup, 1, 450, Easing.inOut(Easing.quad), false)),
      at(1800, tm(v.pop, 1, 380, popOut(2.5))),
      // "Draw a solution."
      at(1900, tm(v.pen, 1, 120, Easing.linear, false)),
      at(1950, tm(v.cap[0], 1, 300, Easing.out(Easing.cubic))),
      at(1950, tm(v.draw, 1, 750, Easing.inOut(Easing.quad), false)),
      // "Release your finger."
      at(2700, tm(v.pen, 2, 180, Easing.linear, false)),
      at(2700, tm(v.cap[1], 1, 300, Easing.out(Easing.cubic))),
      // "Let physics do the rest." — ball follows the simulated path in real time
      at(ROLL_AT, tm(v.cap[2], 1, 300, Easing.out(Easing.cubic))),
      at(ROLL_AT, tm(v.roll, 1, SIM.rollMs, Easing.linear)),
      // landing on the cup floor
      at(LAND_AT, Animated.sequence([
        tm(v.squash, 1, 70, Easing.out(Easing.quad)),
        Animated.spring(v.squash, { toValue: 0, friction: 3, tension: 160, useNativeDriver: true }),
      ])),
      at(LAND_AT, tm(v.cupGlow, 1, 300, Easing.out(Easing.cubic), false)),
      at(LAND_AT, tm(v.spark, 1, 500, Easing.out(Easing.cubic))),
      blinkAnim(v.bigBlink, LAND_AT + 450),
      blinkAnim(v.smallBlink, LAND_AT + 450),
      // classic cartoon iris-out on the ball
      at(IRIS_AT, tm(v.iris, 1, 450, Easing.inOut(Easing.cubic), false)),
      at(IRIS_AT + 650, tm(v.iris, 2, 250, Easing.in(Easing.quad), false)),
    ]);
    void SplashScreen.hideAsync();
    master.current.start(({ finished: done }) => {
      if (done) finish();
    });
    return () => master.current && master.current.stop();
  }, []);

  const skip = () => {
    master.current && master.current.stop();
    finish();
  };

  // ---------- interpolations ----------
  const fadeUp = (val, dy = 8) => ({
    opacity: val,
    transform: [{ translateY: val.interpolate({ inputRange: [0, 1], outputRange: [dy, 0] }) }],
  });
  const ballX = v.roll.interpolate({ inputRange: SIM.input, outputRange: SIM.xs.map((x) => (x - BALL_R) * S) });
  const ballY = v.roll.interpolate({ inputRange: SIM.input, outputRange: SIM.ys.map((y) => (y - BALL_R) * S) });
  const ballRot = v.roll.interpolate({ inputRange: SIM.input, outputRange: SIM.angles });
  const squashX = Animated.multiply(v.pop, v.squash.interpolate({ inputRange: [-1, 1], outputRange: [0.75, 1.25] }));
  const squashY = Animated.multiply(v.pop, v.squash.interpolate({ inputRange: [-1, 1], outputRange: [1.25, 0.75] }));
  const penX = v.draw.interpolate({ inputRange: SIM.pen.input, outputRange: SIM.pen.xs });
  const penY = v.draw.interpolate({ inputRange: SIM.pen.input, outputRange: SIM.pen.ys });
  const smallHole = BALL_R * S * 2.4;
  const irisR = v.iris.interpolate({ inputRange: [0, 1, 2], outputRange: [2 * D, D + smallHole, D] });

  const ballSize = BALL_R * 2 * S;
  const sparks = useMemo(
    () =>
      [...Array(8)].map((_, i) => {
        const a = ((-170 + i * (160 / 7)) * Math.PI) / 180;
        return { dx: Math.cos(a) * 50 * S, dy: Math.sin(a) * 50 * S, size: (i % 2 ? 6 : 9) * S, color: SPARK_COLORS[i % 4] };
      }),
    [S]
  );

  return (
    <Pressable style={styles.root} onPress={skip}>
      {/* notebook paper */}
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: v.paper }]} pointerEvents="none">
        <NotebookBackground showMarginLine={false} />
      </Animated.View>
      <View style={styles.marginClip} pointerEvents="none">
        <Animated.View
          style={[styles.marginLine, { transform: [{ translateY: v.margin.interpolate({ inputRange: [0, 1], outputRange: [-H, 0] }) }] }]}
        />
      </View>

      {/* big logo ball */}
      <Animated.View
        style={{
          opacity: v.drop.interpolate({ inputRange: [0, 0.05, 1], outputRange: [0, 1, 1] }),
          transform: [{ translateY: v.drop.interpolate({ inputRange: [0, 1], outputRange: [-H * 0.45, 0] }) }],
        }}
      >
        <Face size={bigSize} blink={v.bigBlink} />
      </Animated.View>

      {/* title */}
      <View style={styles.titleRow}>
        {'DrawDash'.split('').map((ch, i) => (
          <Animated.View
            key={i}
            style={{
              transform: [
                { translateY: v.letters[i].interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) },
                { scale: v.letters[i] },
              ],
            }}
          >
            <Text style={[styles.title, { fontSize: titleSize, color: i < 4 ? C.teal : C.ball }]}>{ch}</Text>
          </Animated.View>
        ))}
        <Animated.View
          style={{
            width: titleSize * 0.28,
            height: titleSize * 0.28,
            borderRadius: titleSize,
            backgroundColor: C.pink,
            marginLeft: titleSize * 0.12,
            marginTop: -titleSize * 0.06,
            transform: [{ scale: v.dot }],
          }}
        />
      </View>

      {/* tagline */}
      <View style={styles.tagRow}>
        {['Think.', 'Draw.', 'Solve.'].map((w, i) => (
          <Animated.Text key={w} style={[styles.tag, fadeUp(v.tag[i])]}>
            {w}
          </Animated.Text>
        ))}
      </View>

      {/* solution scene — no card, just the drawing */}
      <View
        style={{ width: sceneW, height: sceneH, marginTop: 44 }}
        onLayout={(e) => setSceneXY({ x: e.nativeEvent.layout.x, y: e.nativeEvent.layout.y })}
      >
        <Svg width={sceneW} height={sceneH} viewBox={`0 0 ${VB_W} ${VB_H}`}>
          <AnimatedRect
            x={CUP.l}
            y={CUP.top + 12}
            width={CUP.r - CUP.l}
            height={CUP.bottom - CUP.top - 12}
            fill={C.cupFill}
            opacity={v.cupGlow}
          />
          <AnimatedRect
            x={PLATFORM.x}
            y={PLATFORM.y}
            height={PLATFORM.h}
            rx={PLATFORM.h / 2}
            width={v.platform.interpolate({ inputRange: [0, 1], outputRange: [0, PLATFORM.w] })}
            fill={C.teal}
          />
          <AnimatedPath
            d={CUP_D}
            fill="none"
            stroke={C.pink}
            strokeWidth={7}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={[CUP_LEN, CUP_LEN]}
            strokeDashoffset={v.cup.interpolate({ inputRange: [0, 1], outputRange: [CUP_LEN, 0] })}
          />
          <AnimatedPath
            d={LINE_D}
            fill="none"
            stroke={C.ink}
            strokeWidth={LINE_W}
            strokeLinecap="round"
            strokeDasharray={[LINE_LEN, LINE_LEN]}
            strokeDashoffset={v.draw.interpolate({ inputRange: [0, 1], outputRange: [LINE_LEN, 0] })}
          />
          {/* pink pen tip: appears (0→1), lifts off (1→2) */}
          <AnimatedCircle
            cx={penX}
            cy={penY}
            r={v.pen.interpolate({ inputRange: [0, 1, 2], outputRange: [5.5, 5.5, 11] })}
            fill={C.pink}
            opacity={v.pen.interpolate({ inputRange: [0, 1, 2], outputRange: [0, 1, 0] })}
          />
        </Svg>

        {/* rolling ball */}
        <Animated.View
          style={{ position: 'absolute', left: 0, top: 0, width: ballSize, height: ballSize, transform: [{ translateX: ballX }, { translateY: ballY }] }}
        >
          <Animated.View style={{ transform: [{ scaleX: squashX }, { scaleY: squashY }] }}>
            <Animated.View style={{ transform: [{ rotate: ballRot }] }}>
              <Face size={ballSize} blink={v.smallBlink} />
            </Animated.View>
          </Animated.View>
        </Animated.View>

        {/* landing sparkles */}
        {sparks.map((sp, i) => (
          <Animated.View
            key={i}
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: SIM.land.x * S - sp.size / 2,
              top: SIM.land.y * S - sp.size / 2,
              width: sp.size,
              height: sp.size,
              borderRadius: sp.size,
              backgroundColor: sp.color,
              opacity: v.spark.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 1, 0] }),
              transform: [
                { translateX: v.spark.interpolate({ inputRange: [0, 1], outputRange: [0, sp.dx] }) },
                { translateY: v.spark.interpolate({ inputRange: [0, 1], outputRange: [0, sp.dy] }) },
                { scale: v.spark.interpolate({ inputRange: [0, 1], outputRange: [1, 0.4] }) },
              ],
            }}
          />
        ))}
      </View>

      {/* caption, synced to the action */}
      <View style={[styles.captionRow, { width: Math.min(W * 0.9, 380) }]}>
        {['Draw a solution.', 'Release your finger.', 'Let physics do the rest.'].map((t, i) => (
          <Animated.Text key={t} style={[styles.caption, fadeUp(v.cap[i])]}>
            {t}
          </Animated.Text>
        ))}
      </View>

      {/* iris-out overlay: a circle with a huge stroke; shrinking r closes the hole on the ball */}
      {sceneXY && (
        <Svg style={StyleSheet.absoluteFill} width={W} height={H} pointerEvents="none">
          <AnimatedCircle
            cx={sceneXY.x + REST.x * S}
            cy={sceneXY.y + REST.y * S}
            r={irisR}
            fill="none"
            stroke={C.iris}
            strokeWidth={2 * D}
          />
        </Svg>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.paper, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  marginClip: { position: 'absolute', left: 9, top: 0, bottom: 0, width: 6.5, overflow: 'hidden' },
  marginLine: { width: 6.5, height: '100%', borderLeftWidth: 1.5, borderRightWidth: 1.5, borderColor: C.margin },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 18 },
  title: { fontFamily: TITLE_FONT, includeFontPadding: false },
  tagRow: { flexDirection: 'row', marginTop: 12 },
  tag: { fontFamily: BODY_FONT, fontSize: 19, color: C.text, marginHorizontal: 3 },
  captionRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', marginTop: 30 },
  caption: { fontFamily: BODY_FONT, fontSize: 17, lineHeight: 26, color: '#222', marginHorizontal: 3 },
});
