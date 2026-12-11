export { DrawDashPhysicsWorld, collectStaticColliderBoxes } from './physicsWorld';
export type { DynamicStrokeEntity, PhysicsStepReport, StaticColliderBox } from './physicsWorld';
export { doesStrokePenetrateEnvironment } from './penetration';
export {
  classifyStrokeSupport,
  distanceToStaticGeometry,
  isBraceable,
  resample,
  BRACE_TOLERANCE,
  BRACE_SUPPORT_RATIO,
} from './support';
export type { StrokeSupport } from './support';
export {
  prepareStroke,
  measurePolylineLength,
  dedupePoints,
  simplifyRdp,
  capSegmentCount,
} from './strokeSimplifier';
export type { PreparedStroke } from './strokeSimplifier';

export {
  CinematicEngine,
  spawnBurstParticles,
  targetCenter,
  targetRim,
} from '../gameplay/cinematics';
export type {
  BurstParticle,
  CinematicCamera,
  CinematicFrameInput,
  CinematicPhase,
  CinematicSnapshot,
  JellyState,
} from '../gameplay/cinematics';
