export type WorldId = 1 | 2 | 3;

export type LevelState = 'locked' | 'unlocked' | 'completed' | 'perfect';

export type StarCount = 0 | 1 | 2 | 3;

/**
 * Primary gameplay session states (GDD Section 20).
 * Live drawing preview operates concurrently over READY and SIMULATING.
 */
export type GameSessionState =
  | 'INITIALIZING'
  | 'MENU'
  | 'LEVEL_SELECT'
  | 'READY'
  | 'SIMULATING'
  | 'PAUSED'
  | 'COMPLETED'
  | 'FAILED';

export interface LogicalPoint {
  x: number;
  y: number;
}

export interface StaticPlatformSpec {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  angleDeg?: number;
}

export interface BumperSpec {
  id: string;
  x: number;
  y: number;
  radius: number;
  /** Outward launch speed imparted to the cyan ball on contact */
  boostSpeed?: number;
}

export interface SpinnerSpec {
  id: string;
  cx: number;
  cy: number;
  length: number;
  thickness: number;
  /** Deterministic angular velocity in radians per simulated second */
  speedRadPerSec: number;
  initialAngleDeg?: number;
}

export interface MoverSpec {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Half-amplitude X travel in logical units around center */
  dx: number;
  /** Half-amplitude Y travel in logical units around center */
  dy: number;
  /** Oscillation angular speed in radians per simulated second */
  speedRadPerSec: number;
  phaseRad?: number;
}

export interface WindZoneSpec {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Acceleration in units relative to baseline gravityY (e.g. -1.6 lifts upward) */
  forceX: number;
  forceY: number;
}

export interface HazardSpec {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  angleDeg?: number;
}

export interface TargetCupSpec {
  x: number;
  y: number;
  width: number;
  height: number;
  wallThickness: number;
  /**
   * 'cup' (default) is the classic open-top basket.
   * 'goal' renders a ring-shaped bullseye sensor: the rim is solid but the ball
   * is captured the instant it crosses the ring (used by later worlds only).
   */
  style?: 'cup' | 'goal';
}

/** A static spike/cliff hazard: jagged teeth drawn along the top edge of a box. */
export interface SpikeSpec {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  angleDeg?: number;
}

export interface GravityFlipZoneSpec {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Gravity multiplier applied inside the zone (negative = anti-gravity). */
  gravityScale: number;
}

export type ObstacleKind =
  | 'platform'
  | 'spinner'
  | 'mover'
  | 'bumper'
  | 'hazard'
  | 'spike'
  | 'wind'
  | 'flip';

export interface InkThresholds {
  /** Maximum recommended ink budget for 3 stars (Attempt ink) */
  threeStarMaxLength: number;
  /** Maximum Attempt ink for 2 stars (beyond this grants 1 star on completion) */
  twoStarMaxLength: number;
  /** Optional stroke-count ceilings per star tier */
  threeStarMaxStrokes: number;
  twoStarMaxStrokes: number;
}

export interface LevelDefinition {
  id: number;
  worldId: WorldId;
  title: string;
  /** Current level flavour shown above the playfield title, e.g. "Balance the plank". */
  objective?: string;
  /** Primary mechanic this level teaches/stresses (drives badges + journey tags). */
  focus?: ObstacleKind | 'balance' | 'funnel' | 'minefield' | 'precision';
  ballSpawn: LogicalPoint;
  targetCup: TargetCupSpec;
  platforms: StaticPlatformSpec[];
  bumpers?: BumperSpec[];
  spinners?: SpinnerSpec[];
  movers?: MoverSpec[];
  windZones?: WindZoneSpec[];
  hazards?: HazardSpec[];
  spikes?: SpikeSpec[];
  gravityZones?: GravityFlipZoneSpec[];
  inkThresholds: InkThresholds;
  /** Reserved optional field for post-v1.0 ghost-stroke hints */
  hintPath?: LogicalPoint[];
}

/** Categorical metadata used by the level-select "journey" cards and tutorial badges. */
export interface LevelMeta {
  /** Primary new mechanic this level teaches, or the core mechanic it stresses. */
  focus: ObstacleKind | 'balance' | 'funnel' | 'minefield' | 'precision';
  /** Short skill tag shown on the level card (2-3 words). */
  tag: string;
  /** 1 = gentle, 2 = challenging, 3 = expert. Derived from the world normally. */
  tier: 1 | 2 | 3;
}

export interface InkMeterSnapshot {
  /** Total logical length of currently active drawings in the world */
  activeInk: number;
  /** Cumulative logical length of all valid drawings in the current attempt */
  attemptInk: number;
  /** Number of active strokes currently in the world */
  activeStrokeCount: number;
  /** Total valid strokes created in the current attempt */
  attemptStrokeCount: number;
}

export interface WorldMetadata {
  id: WorldId;
  name: string;
  subtitle: string;
  levelStart: number;
  levelEnd: number;
}
