export { DrawDashPhysicsWorld } from './physicsWorld';
export type { DynamicStrokeEntity, PhysicsStepReport } from './physicsWorld';
export { doesStrokePenetrateEnvironment } from './penetration';
export {
  prepareStroke,
  measurePolylineLength,
  dedupePoints,
  simplifyRdp,
  capSegmentCount,
} from './strokeSimplifier';
export type { PreparedStroke } from './strokeSimplifier';
