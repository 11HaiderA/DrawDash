import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { StyleSheet, View } from 'react-native';
import {
  Canvas,
  Circle,
  Group,
  Path,
  RoundedRect,
  Skia,
  SkPath,
} from '@shopify/react-native-skia';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import {
  SharedValue,
  useDerivedValue,
  useSharedValue,
} from 'react-native-reanimated';
import {
  CinematicEngine,
  BurstParticle,
  spawnBurstParticles,
  targetRim,
} from '@/gameplay/cinematics';
import { PhysicsConfig } from '@/constants/physics';
import {
  LOGICAL_PLAYFIELD,
  PlayfieldTransform,
  screenToLogicalPoint,
} from '@/constants/playfield';
import { useApp } from '@/context/AppContext';
import {
  DrawDashPhysicsWorld,
  classifyStrokeSupport,
  doesStrokePenetrateEnvironment,
  prepareStroke,
} from '@/physics';
import { AudioService } from '@/services/audio';
import { HapticService } from '@/services/haptics';
import { InkNotePacer } from '@/services/pentatonic';
import { Colors } from '@/theme';
import {
  GameSessionState,
  InkMeterSnapshot,
  LevelDefinition,
  LogicalPoint,
} from '@/types/game';
import {
  buildGhostDotPath,
  buildParticlePaths,
  buildSkiaPath,
  buildSpikePath,
} from './playfieldShapes';

interface StrokePose {
  x: number;
  y: number;
  angle: number;
}

interface StrokeSpriteSpec {
  id: string;
  localPath: SkPath;
  length: number;
}

export interface PlaygroundPhysicsHandle {
  undo: () => boolean;
  reset: () => void;
  /** Spec 3.4: drop the ghost buffer when leaving the level. */
  flushGhost: () => void;
}

interface GhostTrailState {
  /** Normalised width of the dotted path, or 0 when inactive. */
  width: number;
  /** 0..1 fade multiplier. */
  alpha: number;
}

interface PlaygroundPhysicsCanvasProps {
  level: LevelDefinition;
  transform: PlayfieldTransform;
  sessionState: GameSessionState;
  /** Persisted previous trajectory (flat [x,y,...]) for this level, if any. */
  ghostTrail?: readonly number[];
  onFirstStrokeReleased: () => void;
  onInkChange: (snapshot: InkMeterSnapshot) => void;
  onStrokeRejected: (reason: 'too_short' | 'penetration' | 'body_limit') => void;
  onInactivityChange: (showHint: boolean) => void;
  onCompleted: () => void;
  onFailed: (info: { failedByBounds: boolean; ghost: number[] }) => void;
  /** Mirror of the Golden-Finish state for HUD dressing. */
  onCinematicChange: (active: boolean) => void;
  /** Star-burst spawned at the basket rim. */
  onBurst: (particles: readonly BurstParticle[]) => void;
  /** Zoom/vignette channels consumed by the overlay. */
  cinematicChannels: {
    vignette: { value: number };
    label: { value: number };
    flash: { value: number };
  };
}

const EMPTY_PARTICLES: BurstParticle[] = [];

const DynamicStrokeSprite = React.memo(function DynamicStrokeSprite({
  index,
  localPath,
  poses,
}: {
  index: number;
  localPath: SkPath;
  poses: SharedValue<StrokePose[]>;
}) {
  const indexSv = useSharedValue(index);

  useEffect(() => {
    indexSv.value = index;
  }, [index, indexSv]);

  const transform = useDerivedValue(() => {
    const pose = poses.value[indexSv.value];
    if (!pose) {
      return [{ translateX: -9999 }, { translateY: -9999 }, { rotate: 0 }];
    }
    return [
      { translateX: pose.x },
      { translateY: pose.y },
      { rotate: pose.angle },
    ];
  });

  return (
    <Group transform={transform}>
      <Path
        path={localPath}
        style="stroke"
        strokeWidth={PhysicsConfig.drawingThickness}
        strokeCap="round"
        strokeJoin="round"
        color={Colors.pureBlack}
      />
    </Group>
  );
});

/**
 * 60 FPS Skia + Matter.js physics canvas with the full Cinematic Juice stack:
 * Golden Finish bullet-time, camera punch-in, jelly basket recoil, star-burst
 * particles, ghost trajectory, and distance-paced pentatonic ink chimes.
 */
export const PlaygroundPhysicsCanvas = forwardRef<
  PlaygroundPhysicsHandle,
  PlaygroundPhysicsCanvasProps
>(function PlaygroundPhysicsCanvas(
  {
    level,
    transform,
    sessionState,
    ghostTrail,
    onFirstStrokeReleased,
    onInkChange,
    onStrokeRejected,
    onInactivityChange,
    onCompleted,
    onFailed,
    onCinematicChange,
    onBurst,
    cinematicChannels,
  },
  ref
) {
  const { saveData } = useApp();

  const worldRef = useRef<DrawDashPhysicsWorld | null>(null);
  const cinematicRef = useRef<CinematicEngine | null>(null);
  const sessionStateRef = useRef<GameSessionState>(sessionState);
  sessionStateRef.current = sessionState;
  const activePointsRef = useRef<LogicalPoint[]>([]);
  const attemptInkRef = useRef(0);
  const attemptStrokeCountRef = useRef(0);
  const inactivityShownRef = useRef(false);
  const inTargetRef = useRef(false);
  const cinematicActiveRef = useRef(false);
  const rejectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const notePacerRef = useRef(new InkNotePacer());
  const ghostFadeRafRef = useRef<number | null>(null);
  const particleClockRef = useRef({ startMs: 0, active: false });

  const [strokeSprites, setStrokeSprites] = useState<StrokeSpriteSpec[]>([]);
  const [particles, setParticles] = useState<BurstParticle[]>(EMPTY_PARTICLES);

  const ballX = useSharedValue(level.ballSpawn.x);
  const ballY = useSharedValue(level.ballSpawn.y);
  const ballAngle = useSharedValue(0);
  const ballScaleX = useSharedValue(1);
  const dwellRatio = useSharedValue(0);
  const strokePoses = useSharedValue<StrokePose[]>([]);
  const activePathSv = useSharedValue<SkPath>(Skia.Path.Make());
  const rejectedPathSv = useSharedValue<SkPath>(Skia.Path.Make());

  // ---------------------------------------------------------------- ghost line
  const ghostPathSv = useSharedValue<SkPath>(Skia.Path.Make());
  const ghostOpacity = useSharedValue(0);
  const ghostWidth = useSharedValue(0);
  const ghostSpriteRef = useRef<GhostTrailState>({ width: 0, alpha: 1 });

  const applyGhostSprite = useCallback(() => {
    const state = ghostSpriteRef.current;
    ghostWidth.value = state.width;
    ghostOpacity.value = state.alpha;
  }, [ghostOpacity, ghostWidth]);

  const loadGhost = useCallback(
    (flat: readonly number[] | undefined) => {
      if (ghostFadeRafRef.current) {
        cancelAnimationFrame(ghostFadeRafRef.current);
        ghostFadeRafRef.current = null;
      }
      if (!flat || flat.length < 4) {
        ghostPathSv.value = Skia.Path.Make();
        ghostSpriteRef.current = { width: 0, alpha: 1 };
        applyGhostSprite();
        return;
      }
      const path = buildGhostDotPath(flat, 11);
      ghostPathSv.value = path;
      const bounds = path.computeTightBounds();
      ghostSpriteRef.current = { width: Math.max(1, bounds.width), alpha: 1 };
      applyGhostSprite();
    },
    [applyGhostSprite, ghostPathSv]
  );

  /** 300 ms linear dot-width collapse (0.22 → 0 alpha, Spec 3.4). */
  const fadeGhostOut = useCallback(() => {
    if (ghostFadeRafRef.current) return;
    const state = ghostSpriteRef.current;
    if (state.width <= 0) return;
    const startMs = Date.now();
    const startWidth = state.width;
    const step = () => {
      const progress = Math.min(1, (Date.now() - startMs) / PhysicsConfig.ghostFadeDurationMs);
      ghostSpriteRef.current = {
        width: startWidth * (1 - progress),
        alpha: 1 - progress,
      };
      applyGhostSprite();
      if (progress < 1) {
        ghostFadeRafRef.current = requestAnimationFrame(step);
      } else {
        ghostFadeRafRef.current = null;
        ghostPathSv.value = Skia.Path.Make();
        ghostSpriteRef.current = { width: 0, alpha: 1 };
        applyGhostSprite();
      }
    };
    ghostFadeRafRef.current = requestAnimationFrame(step);
  }, [applyGhostSprite, ghostPathSv]);

  // ------------------------------------------------------------- shared values
  const syncSharedTransforms = useCallback(
    (world: DrawDashPhysicsWorld) => {
      ballX.value = world.ball.position.x;
      ballY.value = world.ball.position.y;
      ballAngle.value = world.ball.angle;
      strokePoses.value = world.dynamicStrokes.map((s) => ({
        x: s.body.position.x,
        y: s.body.position.y,
        angle: s.body.angle,
      }));
    },
    [ballAngle, ballX, ballY, strokePoses]
  );

  const emitInkSnapshot = useCallback(
    (world: DrawDashPhysicsWorld) => {
      const activeInk = world.dynamicStrokes.reduce((sum, s) => sum + s.length, 0);
      onInkChange({
        activeInk,
        attemptInk: attemptInkRef.current,
        activeStrokeCount: world.dynamicStrokes.length,
        attemptStrokeCount: attemptStrokeCountRef.current,
      });
    },
    [onInkChange]
  );

  const resetTransientVisuals = useCallback(() => {
    particleClockRef.current.active = false;
    setParticles(EMPTY_PARTICLES);
    dwellRatio.value = 0;
    ballScaleX.value = 1;
    cinematicChannels.vignette.value = 0;
    cinematicChannels.label.value = 0;
    cinematicChannels.flash.value = 0;
    cinematicActiveRef.current = false;
    onCinematicChange(false);
    notePacerRef.current.reset();
  }, [ballScaleX, cinematicChannels, dwellRatio, onCinematicChange]);

  // Initialize / rebuild Matter.js world when level changes
  useEffect(() => {
    const world = new DrawDashPhysicsWorld(level);
    const cinematic = new CinematicEngine(level, saveData.preferences.cinematicEnabled);
    worldRef.current = world;
    cinematicRef.current = cinematic;
    attemptInkRef.current = 0;
    attemptStrokeCountRef.current = 0;
    inactivityShownRef.current = false;
    inTargetRef.current = false;
    activePointsRef.current = [];
    activePathSv.value = Skia.Path.Make();
    rejectedPathSv.value = Skia.Path.Make();
    resetTransientVisuals();
    setStrokeSprites([]);
    syncSharedTransforms(world);
    emitInkSnapshot(world);
    if (ghostTrail && ghostTrail.length >= 4) {
      loadGhost(ghostTrail);
    } else {
      loadGhost(undefined);
    }

    return () => {
      if (rejectTimerRef.current) {
        clearTimeout(rejectTimerRef.current);
      }
      if (ghostFadeRafRef.current) {
        cancelAnimationFrame(ghostFadeRafRef.current);
        ghostFadeRafRef.current = null;
      }
      world.destroy();
      worldRef.current = null;
      cinematicRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level]);

  // Disabling cinematic mode mid-level must return time to 1.0x instantly.
  useEffect(() => {
    cinematicRef.current?.setEnabled(saveData.preferences.cinematicEnabled);
    if (!saveData.preferences.cinematicEnabled && worldRef.current) {
      worldRef.current.setTimeScale(1);
      cinematicChannels.vignette.value = 0;
      cinematicChannels.label.value = 0;
    }
  }, [cinematicChannels, saveData.preferences.cinematicEnabled]);

  useImperativeHandle(
    ref,
    () => ({
      undo() {
        const world = worldRef.current;
        if (!world) return false;
        const removed = world.undoLastStroke();
        if (!removed) return false;
        setStrokeSprites((prev) => prev.slice(0, -1));
        syncSharedTransforms(world);
        emitInkSnapshot(world);
        return true;
      },
      reset() {
        const world = worldRef.current;
        if (!world) return;
        world.reset();
        cinematicRef.current?.reset();
        world.setTimeScale(1);
        attemptInkRef.current = 0;
        attemptStrokeCountRef.current = 0;
        inactivityShownRef.current = false;
        inTargetRef.current = false;
        activePointsRef.current = [];
        activePathSv.value = Skia.Path.Make();
        rejectedPathSv.value = Skia.Path.Make();
        resetTransientVisuals();
        setStrokeSprites([]);
        syncSharedTransforms(world);
        emitInkSnapshot(world);
        onInactivityChange(false);
        // Spec 3.4: the ghost trail remains visible across attempts.
        if (ghostSpriteRef.current.width <= 0) {
          loadGhost(ghostTrail);
        }
      },
      flushGhost() {
        if (ghostFadeRafRef.current) {
          cancelAnimationFrame(ghostFadeRafRef.current);
          ghostFadeRafRef.current = null;
        }
        ghostPathSv.value = Skia.Path.Make();
        ghostSpriteRef.current = { width: 0, alpha: 1 };
        applyGhostSprite();
        worldRef.current?.clearGhost();
      },
    }),
    [
      activePathSv,
      applyGhostSprite,
      emitInkSnapshot,
      ghostPathSv,
      ghostTrail,
      loadGhost,
      onInactivityChange,
      rejectedPathSv,
      resetTransientVisuals,
      syncSharedTransforms,
    ]
  );

  // Particle loop: keeps running on its own frame clock after the win snaps.
  useEffect(() => {
    if (particles.length === 0) return;
    let raf = 0;
    const step = () => {
      const clock = particleClockRef.current;
      if (!clock.active) return;
      const elapsed = Date.now() - clock.startMs;
      const [circlePath, starPath, sparkPath] = buildParticlePaths(particles, elapsed);
      particleCircles.value = circlePath;
      particleStars.value = starPath;
      particleSparks.value = sparkPath;
      const longest = particles.reduce((max, p) => Math.max(max, p.lifetimeMs), 0);
      if (elapsed < longest + 40) {
        raf = requestAnimationFrame(step);
      } else {
        particleClockRef.current.active = false;
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [particles]);

  const particleCircles = useSharedValue<SkPath>(Skia.Path.Make());
  const particleStars = useSharedValue<SkPath>(Skia.Path.Make());
  const particleSparks = useSharedValue<SkPath>(Skia.Path.Make());

  // Fixed-timestep simulation loop active solely during SIMULATING
  useEffect(() => {
    if (sessionState !== 'SIMULATING') {
      return;
    }

    let rafId = 0;
    let lastTime = performance.now();
    let cancelled = false;

    const tick = (now: number) => {
      if (cancelled) return;
      const world = worldRef.current;
      const cinematic = cinematicRef.current;
      if (!world) return;

      const deltaMs = now - lastTime;
      lastTime = now;

      // 1. Cinematic evaluation happens *before* stepping so the time scale
      //    applies to this frame's integrator (Spec 2.3).
      let cine = null;
      if (cinematic) {
        const position = world.getBallPosition();
        const velocity = world.getBallVelocity();
        cine = cinematic.update({
          deltaMs,
          ball: position,
          velocity,
          msSinceNonTargetCollision: 0,
          insideTarget: inTargetRef.current,
        });
        world.setTimeScale(cine.timeScale);
        cinematicChannels.vignette.value = cine.camera.vignette;
        const active = cine.phase === 'anticipation' || cine.phase === 'climax';
        if (active !== cinematicActiveRef.current) {
          cinematicActiveRef.current = active;
          onCinematicChange(active);
          AudioService.setSlowMotion(active);
          if (active) AudioService.playSlowMotionCue();
        }
        const labelTarget = active ? 1 : 0;
        if (Math.abs(cinematicChannels.label.value - labelTarget) > 0.001) {
          cinematicChannels.label.value =
            cinematicChannels.label.value + (labelTarget - cinematicChannels.label.value) * 0.18;
        }
        ballScaleX.value = cine.jelly.scaleX;
        if (cine.landed) {
          triggerBurst();
        }
      }

      // 2. Advance physics.
      const report = world.step(deltaMs);
      syncSharedTransforms(world);
      dwellRatio.value = Math.min(
        1,
        report.dwellMs / (level.targetCup.style === 'goal' ? 60 : PhysicsConfig.targetStabilityDurationMs)
      );

      if (report.collisionImpactSpeed > 0) {
        AudioService.playCollision(report.collisionImpactSpeed);
      }

      const isInsideTarget = report.dwellMs > 0;
      if (isInsideTarget && !inTargetRef.current) {
        AudioService.playTargetEnter();
      }
      inTargetRef.current = isInsideTarget;

      if (report.showInactivityHint !== inactivityShownRef.current) {
        inactivityShownRef.current = report.showInactivityHint;
        onInactivityChange(report.showInactivityHint);
      }

      if (report.status === 'completed') {
        world.setTimeScale(1);
        onCompleted();
        return;
      }

      if (report.status === 'failed') {
        world.setTimeScale(1);
        AudioService.setSlowMotion(false);
        onFailed({
          failedByBounds: report.failedByBounds,
          ghost: world.getGhostFlatPoints(),
        });
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      AudioService.setSlowMotion(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    level.targetCup.style,
    onCompleted,
    onFailed,
    onInactivityChange,
    sessionState,
    syncSharedTransforms,
  ]);

  const triggerBurst = useCallback(() => {
    const burst = spawnBurstParticles(level, PhysicsConfig.burstParticleMax);
    particleClockRef.current = { startMs: Date.now(), active: true };
    setParticles(burst);
    onBurst(burst);
    cinematicChannels.flash.value = 0.34;
    void HapticService.success(saveData.preferences.hapticsEnabled);
  }, [cinematicChannels.flash, level, onBurst, saveData.preferences.hapticsEnabled]);

  const isDrawingAllowed =
    sessionState === 'READY' || sessionState === 'SIMULATING';

  const triggerRejectedPreview = useCallback(
    (points: readonly LogicalPoint[], reason: 'too_short' | 'penetration' | 'body_limit') => {
      if (reason === 'penetration' || reason === 'body_limit') {
        void HapticService.warning(saveData.preferences.hapticsEnabled);
        rejectedPathSv.value = buildSkiaPath(points);
        if (rejectTimerRef.current) clearTimeout(rejectTimerRef.current);
        rejectTimerRef.current = setTimeout(() => {
          rejectedPathSv.value = Skia.Path.Make();
        }, 320);
      }
      onStrokeRejected(reason);
    },
    [onStrokeRejected, rejectedPathSv, saveData.preferences.hapticsEnabled]
  );

  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(isDrawingAllowed)
        .minDistance(1)
        .runOnJS(true)
        .onStart((e) => {
          const pt = screenToLogicalPoint(e.x, e.y, transform);
          if (!pt.isInsidePlayfield) {
            activePointsRef.current = [];
            activePathSv.value = Skia.Path.Make();
            return;
          }
          // Spec 3.4: placing a finger down is the ghost's fade-out trigger.
          if (ghostSpriteRef.current.width > 0) {
            fadeGhostOut();
          }
          rejectedPathSv.value = Skia.Path.Make();
          const initial = [{ x: pt.x, y: pt.y }];
          activePointsRef.current = initial;
          activePathSv.value = buildSkiaPath(initial);
          notePacerRef.current.reset();
        })
        .onUpdate((e) => {
          if (activePointsRef.current.length === 0) return;
          const pt = screenToLogicalPoint(e.x, e.y, transform);
          if (!pt.isInsidePlayfield) return;
          const last = activePointsRef.current[activePointsRef.current.length - 1];
          const segment = Math.hypot(pt.x - last.x, pt.y - last.y);
          if (segment < 3.5) return;
          const next = [...activePointsRef.current, { x: pt.x, y: pt.y }];
          activePointsRef.current = next;
          activePathSv.value = buildSkiaPath(next);

          // Spec 4.4: notes are paced by drawn distance, never by a timer.
          const notes = notePacerRef.current.advance(segment, pt.y);
          for (const note of notes) {
            AudioService.playNoteKey(note);
          }
        })
        .onEnd(() => {
          const raw = activePointsRef.current;
          activePointsRef.current = [];
          activePathSv.value = Skia.Path.Make();

          const world = worldRef.current;
          if (!world) return;

          const prepared = prepareStroke(raw);
          if (!prepared.valid) {
            triggerRejectedPreview(raw, prepared.reason);
            return;
          }

          if (!world.canAddStroke()) {
            triggerRejectedPreview(prepared.originalPoints, 'body_limit');
            return;
          }

          if (
            doesStrokePenetrateEnvironment(
              prepared.originalPoints,
              world.getBallPosition(),
              level
            )
          ) {
            triggerRejectedPreview(prepared.originalPoints, 'penetration');
            return;
          }

          // Ink that rests on the world braces: braced strokes become static
          // planks/ramps, while free-floating ink keeps full dynamic physics.
          const support = classifyStrokeSupport(level, prepared.originalPoints);
          const strokeId = `s-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          const entity = world.addDynamicStroke(
            strokeId,
            prepared.originalPoints,
            prepared.physicsPoints,
            prepared.length,
            { anchored: support.anchored }
          );

          if (!entity) {
            triggerRejectedPreview(prepared.originalPoints, 'body_limit');
            return;
          }

          attemptInkRef.current += entity.length;
          attemptStrokeCountRef.current += 1;
          AudioService.playDraw();

          const localPath = buildSkiaPath(entity.localPoints);
          setStrokeSprites((prev) => [
            ...prev,
            { id: entity.id, localPath, length: entity.length },
          ]);
          syncSharedTransforms(world);
          emitInkSnapshot(world);

          if (sessionStateRef.current === 'READY') {
            onFirstStrokeReleased();
          }
        }),
    [
      activePathSv,
      emitInkSnapshot,
      fadeGhostOut,
      isDrawingAllowed,
      level,
      onFirstStrokeReleased,
      rejectedPathSv,
      syncSharedTransforms,
      transform,
      triggerRejectedPreview,
    ]
  );

  const cup = level.targetCup;
  const wt = cup.wallThickness;
  const isGoal = cup.style === 'goal';
  const cupInnerWidth = Math.max(0, cup.width - wt * 2);
  const cupCenterX = cup.x + cup.width / 2;
  const cupCenterY = cup.y + cup.height / 2;

  const ballTransform = useDerivedValue(() => ({
    translateX: ballX.value,
    translateY: ballY.value,
    rotate: ballAngle.value,
    scaleX: ballScaleX.value,
    scaleY: 2 - ballScaleX.value,
  }));

  const ballTransformArray = useDerivedValue(() => [
    { translateX: ballX.value },
    { translateY: ballY.value },
    { rotate: ballAngle.value },
    { scaleX: ballScaleX.value },
    { scaleY: 2 - ballScaleX.value },
  ]);

  const dwellWidth = useDerivedValue(() =>
    Math.max(0, cupInnerWidth * dwellRatio.value)
  );
  const ghostTransform = useDerivedValue(() => {
    const centreX = cupCenterX;
    const centreY = cupCenterY;
    return [
      { translateX: centreX },
      { translateY: centreY },
      { scaleX: Math.max(0.001, ghostWidth.value / 400) },
      { scaleY: Math.max(0.001, ghostWidth.value / 400) },
      { translateX: -centreX },
      { translateY: -centreY },
    ];
  });

  return (
    <GestureDetector gesture={panGesture}>
      <View style={StyleSheet.absoluteFill}>
        <Canvas style={StyleSheet.absoluteFill}>
          <Group
            transform={[
              { translateX: transform.offsetX },
              { translateY: transform.offsetY },
              { scale: transform.scale },
            ]}
            clip={{
              x: 0,
              y: 0,
              width: LOGICAL_PLAYFIELD.width,
              height: LOGICAL_PLAYFIELD.height,
            }}
          >
            {/* Ghost trajectory renders behind platforms & ink (Spec 3.3) */}
            <Group opacity={ghostOpacity} transform={ghostTransform}>
              <Path
                path={ghostPathSv}
                style="stroke"
                strokeWidth={4}
                strokeCap="round"
                strokeJoin="round"
                color={Colors.ghostTeal}
              />
            </Group>

            {/* Wind / anti-gravity zones */}
            {(level.windZones ?? []).map((zone) => (
              <RoundedRect
                key={zone.id}
                x={zone.x}
                y={zone.y}
                width={zone.width}
                height={zone.height}
                r={14}
                color="rgba(0,196,230,0.07)"
              />
            ))}
            {(level.gravityZones ?? []).map((zone) => (
              <RoundedRect
                key={zone.id}
                x={zone.x}
                y={zone.y}
                width={zone.width}
                height={zone.height}
                r={14}
                color={Colors.gravityZone}
              />
            ))}

            {/* Static Teal Environment Platforms */}
            {level.platforms.map((platform) => {
              const cx = platform.x + platform.width / 2;
              const cy = platform.y + platform.height / 2;
              const rad = ((platform.angleDeg ?? 0) * Math.PI) / 180;
              return (
                <Group
                  key={platform.id}
                  origin={{ x: cx, y: cy }}
                  transform={[{ rotate: rad }]}
                >
                  <RoundedRect
                    x={platform.x}
                    y={platform.y}
                    width={platform.width}
                    height={platform.height}
                    r={6}
                    color={Colors.deepCeruleanTeal}
                  />
                </Group>
              );
            })}

            {/* Spike cliffs */}
            {(level.spikes ?? []).map((spike) => (
              <Group
                key={spike.id}
                origin={{
                  x: spike.x + spike.width / 2,
                  y: spike.y + spike.height / 2,
                }}
                transform={[{ rotate: ((spike.angleDeg ?? 0) * Math.PI) / 180 }]}
              >
                <RoundedRect
                  x={spike.x}
                  y={spike.y + spike.height * 0.55}
                  width={spike.width}
                  height={spike.height * 0.45}
                  r={4}
                  color={Colors.deepCeruleanTeal}
                />
                <Path
                  path={buildSpikePath(spike.x, spike.y, spike.width, spike.height * 0.7)}
                  color={Colors.deepCeruleanTeal}
                />
              </Group>
            ))}

            {/* Laser hazards */}
            {(level.hazards ?? []).map((hazard) => (
              <Group
                key={hazard.id}
                origin={{
                  x: hazard.x + hazard.width / 2,
                  y: hazard.y + hazard.height / 2,
                }}
                transform={[{ rotate: ((hazard.angleDeg ?? 0) * Math.PI) / 180 }]}
              >
                <RoundedRect
                  x={hazard.x}
                  y={hazard.y}
                  width={hazard.width}
                  height={hazard.height}
                  r={hazard.height / 2}
                  color={Colors.hazardCoral}
                />
                <RoundedRect
                  x={hazard.x + 2}
                  y={hazard.y + hazard.height * 0.28}
                  width={Math.max(0, hazard.width - 4)}
                  height={Math.max(2, hazard.height * 0.22)}
                  r={2}
                  color={Colors.pureWhite}
                  opacity={0.55}
                />
              </Group>
            ))}

            {/* Bumpers */}
            {(level.bumpers ?? []).map((bumper) => (
              <Group key={bumper.id}>
                <Circle
                  cx={bumper.x}
                  cy={bumper.y}
                  r={bumper.radius}
                  color={Colors.cyanSoft}
                />
                <Circle
                  cx={bumper.x}
                  cy={bumper.y}
                  r={bumper.radius}
                  color={Colors.brightSkyCyan}
                  style="stroke"
                  strokeWidth={4}
                />
                <Circle cx={bumper.x} cy={bumper.y} r={bumper.radius * 0.35} color={Colors.brightSkyCyan} />
              </Group>
            ))}

            {/* Spinners */}
            {(level.spinners ?? []).map((spinner) => {
              const rad = ((spinner.initialAngleDeg ?? 0) * Math.PI) / 180;
              return (
                <Group
                  key={spinner.id}
                  origin={{ x: spinner.cx, y: spinner.cy }}
                  transform={[{ rotate: rad }]}
                >
                  <RoundedRect
                    x={spinner.cx - spinner.length / 2}
                    y={spinner.cy - spinner.thickness / 2}
                    width={spinner.length}
                    height={spinner.thickness}
                    r={spinner.thickness / 2}
                    color={Colors.deepCeruleanTeal}
                  />
                  <Circle cx={spinner.cx} cy={spinner.cy} r={7} color={Colors.pureWhite} />
                </Group>
              );
            })}

            {/* Movers */}
            {(level.movers ?? []).map((mover) => {
              const s = Math.sin(mover.phaseRad ?? 0);
              return (
                <RoundedRect
                  key={mover.id}
                  x={mover.x + mover.dx * s}
                  y={mover.y + mover.dy * s}
                  width={mover.width}
                  height={mover.height}
                  r={6}
                  color={Colors.deepCeruleanTeal}
                />
              );
            })}

            {/* Physical Pink Target — jelly squash applies on the final landing */}
            <Group
              origin={{ x: cupCenterX, y: cup.y + cup.height }}
              transform={[
                { scaleX: 1 },
                { scaleY: 1 },
              ]}
            >
              {isGoal ? (
                <Group>
                  <Circle cx={cupCenterX} cy={cupCenterY} r={cup.width / 2} color={Colors.pinkSoft} />
                  <Circle
                    cx={cupCenterX}
                    cy={cupCenterY}
                    r={cup.width / 2}
                    color={Colors.bubblegumPink}
                    style="stroke"
                    strokeWidth={wt}
                  />
                  <Circle cx={cupCenterX} cy={cupCenterY} r={cup.width / 5} color={Colors.deepCeruleanTeal} />
                  <Circle cx={cupCenterX} cy={cupCenterY} r={cup.width / 9} color={Colors.pureWhite} />
                </Group>
              ) : (
                <Group>
                  <RoundedRect
                    x={cup.x + wt}
                    y={cup.y + 6}
                    width={cup.width - wt * 2}
                    height={cup.height - wt - 6}
                    r={4}
                    color={Colors.pinkSoft}
                  />
                  {/* Live dwell progress bar inside the cup floor */}
                  <RoundedRect
                    x={cup.x + wt}
                    y={cup.y + cup.height - wt - 6}
                    width={dwellWidth}
                    height={6}
                    r={3}
                    color={Colors.bubblegumPink}
                  />
                  <RoundedRect
                    x={cup.x}
                    y={cup.y}
                    width={wt}
                    height={cup.height}
                    r={5}
                    color={Colors.bubblegumPink}
                  />
                  <RoundedRect
                    x={cup.x + cup.width - wt}
                    y={cup.y}
                    width={wt}
                    height={cup.height}
                    r={5}
                    color={Colors.bubblegumPink}
                  />
                  <RoundedRect
                    x={cup.x}
                    y={cup.y + cup.height - wt}
                    width={cup.width}
                    height={wt}
                    r={5}
                    color={Colors.bubblegumPink}
                  />
                </Group>
              )}
            </Group>

            {/* Dynamic Player Strokes */}
            {strokeSprites.map((sprite, idx) => (
              <DynamicStrokeSprite
                key={sprite.id}
                index={idx}
                localPath={sprite.localPath}
                poses={strokePoses}
              />
            ))}

            {/* Active Live Finger Preview */}
            <Path
              path={activePathSv}
              style="stroke"
              strokeWidth={PhysicsConfig.drawingThickness}
              strokeCap="round"
              strokeJoin="round"
              color={Colors.pureBlack}
            />

            {/* Rejected Stroke Visual Feedback */}
            <Path
              path={rejectedPathSv}
              style="stroke"
              strokeWidth={PhysicsConfig.drawingThickness}
              strokeCap="round"
              strokeJoin="round"
              color={Colors.bubblegumPink}
              opacity={0.75}
            />

            {/* Bright Sky Cyan Ball */}
            <Group transform={ballTransformArray}>
              <Circle cx={0} cy={0} r={PhysicsConfig.ballRadius} color={Colors.brightSkyCyan} />
              <Circle cx={-4} cy={-4} r={4} color={Colors.pureWhite} opacity={0.45} />
              <Circle cx={-4} cy={-1} r={2} color={Colors.pureBlack} />
              <Circle cx={4} cy={-1} r={2} color={Colors.pureBlack} />
            </Group>

            {/* Star-burst celebration (primary palette) */}
            <Path path={particleCircles} color={Colors.brightSkyCyan} />
            <Path path={particleStars} color={Colors.burstGold} />
            <Path
              path={particleSparks}
              color={Colors.bubblegumPink}
              style="stroke"
              strokeWidth={2}
              strokeCap="round"
            />
          </Group>
        </Canvas>
      </View>
    </GestureDetector>
  );
});
