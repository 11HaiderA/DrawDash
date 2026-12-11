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
  PathCommand,
  PathVerb,
  RoundedRect,
  SkPath,
  Skia,
} from '@shopify/react-native-skia';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import {
  SharedValue,
  useDerivedValue,
  useSharedValue,
} from 'react-native-reanimated';
import { PhysicsConfig } from '@/constants/physics';
import {
  LOGICAL_PLAYFIELD,
  PlayfieldTransform,
  screenToLogicalPoint,
} from '@/constants/playfield';
import { useApp } from '@/context/AppContext';
import {
  DrawDashPhysicsWorld,
  doesStrokePenetrateEnvironment,
  prepareStroke,
} from '@/physics';
import { AudioService } from '@/services/audio';
import { HapticService } from '@/services/haptics';
import { Colors } from '@/theme';
import {
  GameSessionState,
  InkMeterSnapshot,
  LevelDefinition,
  LogicalPoint,
} from '@/types/game';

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
}

interface PlaygroundPhysicsCanvasProps {
  level: LevelDefinition;
  transform: PlayfieldTransform;
  sessionState: GameSessionState;
  onFirstStrokeReleased: () => void;
  onInkChange: (snapshot: InkMeterSnapshot) => void;
  onStrokeRejected: (reason: 'too_short' | 'penetration' | 'body_limit') => void;
  onInactivityChange: (showHint: boolean) => void;
  onCompleted: () => void;
  onFailed: () => void;
}

function buildSkiaPath(points: readonly LogicalPoint[]): SkPath {
  if (points.length === 0) return Skia.Path.Make();
  const cmds: PathCommand[] = [[PathVerb.Move, points[0].x, points[0].y]];
  for (let i = 1; i < points.length; i += 1) {
    cmds.push([PathVerb.Line, points[i].x, points[i].y]);
  }
  return Skia.Path.MakeFromCmds(cmds) ?? Skia.Path.Make();
}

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
 * 60 FPS Skia + Matter.js physics canvas.
 * High-frequency position/angle updates flow through Reanimated SharedValues
 * without triggering React component re-renders on every physics frame.
 */
export const PlaygroundPhysicsCanvas = forwardRef<
  PlaygroundPhysicsHandle,
  PlaygroundPhysicsCanvasProps
>(function PlaygroundPhysicsCanvas(
  {
    level,
    transform,
    sessionState,
    onFirstStrokeReleased,
    onInkChange,
    onStrokeRejected,
    onInactivityChange,
    onCompleted,
    onFailed,
  },
  ref
) {
  const { saveData } = useApp();

  const worldRef = useRef<DrawDashPhysicsWorld | null>(null);
  const sessionStateRef = useRef<GameSessionState>(sessionState);
  sessionStateRef.current = sessionState;
  const activePointsRef = useRef<LogicalPoint[]>([]);
  const attemptInkRef = useRef(0);
  const attemptStrokeCountRef = useRef(0);
  const inactivityShownRef = useRef(false);
  const inTargetRef = useRef(false);
  const rejectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [strokeSprites, setStrokeSprites] = useState<StrokeSpriteSpec[]>([]);

  const ballX = useSharedValue(level.ballSpawn.x);
  const ballY = useSharedValue(level.ballSpawn.y);
  const ballAngle = useSharedValue(0);
  const dwellRatio = useSharedValue(0);
  const strokePoses = useSharedValue<StrokePose[]>([]);
  const activePathSv = useSharedValue<SkPath>(Skia.Path.Make());
  const rejectedPathSv = useSharedValue<SkPath>(Skia.Path.Make());

  const syncSharedTransforms = useCallback((world: DrawDashPhysicsWorld) => {
    ballX.value = world.ball.position.x;
    ballY.value = world.ball.position.y;
    ballAngle.value = world.ball.angle;
    strokePoses.value = world.dynamicStrokes.map((s) => ({
      x: s.body.position.x,
      y: s.body.position.y,
      angle: s.body.angle,
    }));
  }, [ballAngle, ballX, ballY, strokePoses]);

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

  // Initialize / rebuild Matter.js world when level changes
  useEffect(() => {
    const world = new DrawDashPhysicsWorld(level);
    worldRef.current = world;
    attemptInkRef.current = 0;
    attemptStrokeCountRef.current = 0;
    inactivityShownRef.current = false;
    inTargetRef.current = false;
    activePointsRef.current = [];
    activePathSv.value = Skia.Path.Make();
    rejectedPathSv.value = Skia.Path.Make();
    dwellRatio.value = 0;
    setStrokeSprites([]);
    syncSharedTransforms(world);
    emitInkSnapshot(world);

    return () => {
      if (rejectTimerRef.current) {
        clearTimeout(rejectTimerRef.current);
      }
      world.destroy();
      worldRef.current = null;
    };
  }, [
    activePathSv,
    dwellRatio,
    emitInkSnapshot,
    level,
    rejectedPathSv,
    syncSharedTransforms,
  ]);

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
        attemptInkRef.current = 0;
        attemptStrokeCountRef.current = 0;
        inactivityShownRef.current = false;
        inTargetRef.current = false;
        activePointsRef.current = [];
        activePathSv.value = Skia.Path.Make();
        rejectedPathSv.value = Skia.Path.Make();
        dwellRatio.value = 0;
        setStrokeSprites([]);
        syncSharedTransforms(world);
        emitInkSnapshot(world);
        onInactivityChange(false);
      },
    }),
    [
      activePathSv,
      dwellRatio,
      emitInkSnapshot,
      onInactivityChange,
      rejectedPathSv,
      syncSharedTransforms,
    ]
  );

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
      if (!world) return;

      const deltaMs = now - lastTime;
      lastTime = now;

      const report = world.step(deltaMs);
      syncSharedTransforms(world);
      dwellRatio.value = Math.min(
        1,
        report.dwellMs / PhysicsConfig.targetStabilityDurationMs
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
        onCompleted();
        return;
      }

      if (report.status === 'failed') {
        onFailed();
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [
    dwellRatio,
    onCompleted,
    onFailed,
    onInactivityChange,
    sessionState,
    syncSharedTransforms,
  ]);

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
          rejectedPathSv.value = Skia.Path.Make();
          const initial = [{ x: pt.x, y: pt.y }];
          activePointsRef.current = initial;
          activePathSv.value = buildSkiaPath(initial);
        })
        .onUpdate((e) => {
          if (activePointsRef.current.length === 0) return;
          const pt = screenToLogicalPoint(e.x, e.y, transform);
          if (!pt.isInsidePlayfield) return;
          const last = activePointsRef.current[activePointsRef.current.length - 1];
          if (Math.hypot(pt.x - last.x, pt.y - last.y) < 3.5) return;
          const next = [...activePointsRef.current, { x: pt.x, y: pt.y }];
          activePointsRef.current = next;
          activePathSv.value = buildSkiaPath(next);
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

          const strokeId = `s-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          const entity = world.addDynamicStroke(
            strokeId,
            prepared.originalPoints,
            prepared.physicsPoints,
            prepared.length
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
  const cupInnerWidth = useSharedValue(Math.max(0, cup.width - wt * 2));

  useEffect(() => {
    cupInnerWidth.value = Math.max(0, cup.width - wt * 2);
  }, [cup.width, cupInnerWidth, wt]);

  const ballTransform = useDerivedValue(() => [
    { translateX: ballX.value },
    { translateY: ballY.value },
    { rotate: ballAngle.value },
  ]);

  const dwellWidth = useDerivedValue(() =>
    Math.max(0, cupInnerWidth.value * dwellRatio.value)
  );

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

            {/* Physical Pink Target Cup/Basket + 400ms Dwell Sensor Indicator */}
            <Group>
              <RoundedRect
                x={cup.x + wt}
                y={cup.y + 6}
                width={cup.width - wt * 2}
                height={cup.height - wt - 6}
                r={4}
                color={Colors.pinkSoft}
              />
              {/* Live 400ms dwell progress bar inside the cup floor */}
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
            <Group transform={ballTransform}>
              <Circle
                cx={0}
                cy={0}
                r={PhysicsConfig.ballRadius}
                color={Colors.brightSkyCyan}
              />
              <Circle
                cx={-4}
                cy={-4}
                r={4}
                color={Colors.pureWhite}
                opacity={0.45}
              />
              <Circle cx={-4} cy={-1} r={2} color={Colors.pureBlack} />
              <Circle cx={4} cy={-1} r={2} color={Colors.pureBlack} />
            </Group>
          </Group>
        </Canvas>
      </View>
    </GestureDetector>
  );
});
