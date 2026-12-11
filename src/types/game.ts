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
}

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
  ballSpawn: LogicalPoint;
  targetCup: TargetCupSpec;
  platforms: StaticPlatformSpec[];
  bumpers?: BumperSpec[];
  spinners?: SpinnerSpec[];
  movers?: MoverSpec[];
  windZones?: WindZoneSpec[];
  hazards?: HazardSpec[];
  inkThresholds: InkThresholds;
  /** Reserved optional field for post-v1.0 ghost-stroke hints */
  hintPath?: LogicalPoint[];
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
