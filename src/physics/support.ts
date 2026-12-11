import { PhysicsConfig } from '@/constants/physics';
import { LevelDefinition, LogicalPoint } from '@/types/game';
import { collectStaticColliderBoxes, StaticColliderBox } from './physicsWorld';

/**
 * Ink bracing (physics integrity):
 *
 * Player strokes are dynamic rigid bodies, so a plank drawn in mid-air must
 * fall — that is what makes weight, levers and moving barriers possible. But a
 * stroke drawn *between* two surfaces (or resting along a ledge) should behave
 * like the braced ramp the player clearly intended.
 *
 * A stroke is therefore promoted to a static body when enough of its length
 * lies within `braceTolerance` of static geometry. The rule is geometric,
 * deterministic, and easy to explain: "ink that touches the world sticks."
 */
export const BRACE_TOLERANCE = 9;
/** Fraction of sampled stroke points that must rest on static geometry. */
export const BRACE_SUPPORT_RATIO = 0.85;

function distanceToBox(point: LogicalPoint, box: StaticColliderBox): number {
  const rad = (-(box.angleDeg ?? 0) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = point.x - box.cx;
  const dy = point.y - box.cy;
  const lx = dx * cos - dy * sin;
  const ly = dx * sin + dy * cos;
  const halfW = box.width / 2;
  const halfH = box.height / 2;
  const outsideX = Math.max(0, Math.abs(lx) - halfW);
  const outsideY = Math.max(0, Math.abs(ly) - halfH);
  if (outsideX === 0 && outsideY === 0) return 0;
  return Math.hypot(outsideX, outsideY);
}

/** Distance from a point to the nearest static surface (0 when inside). */
export function distanceToStaticGeometry(
  level: LevelDefinition,
  point: LogicalPoint,
  boxes: StaticColliderBox[] = collectStaticColliderBoxes(level)
): number {
  let best = Infinity;
  for (const box of boxes) {
    const d = distanceToBox(point, box);
    if (d < best) {
      best = d;
      if (best === 0) return 0;
    }
  }

  // Pink target walls also brace ink (players routinely lean ramps on the cup).
  const cup = level.targetCup;
  if (cup.style === 'goal') {
    const cx = cup.x + cup.width / 2;
    const cy = cup.y + cup.height / 2;
    const ring = Math.abs(Math.hypot(point.x - cx, point.y - cy) - cup.width / 2);
    best = Math.min(best, ring);
  } else {
    const wt = cup.wallThickness;
    const walls: StaticColliderBox[] = [
      { cx: cup.x + wt / 2, cy: cup.y + cup.height / 2, width: wt, height: cup.height, angleDeg: 0, kind: 'platform', id: 'cup-l' },
      { cx: cup.x + cup.width - wt / 2, cy: cup.y + cup.height / 2, width: wt, height: cup.height, angleDeg: 0, kind: 'platform', id: 'cup-r' },
      { cx: cup.x + cup.width / 2, cy: cup.y + cup.height - wt / 2, width: cup.width, height: wt, angleDeg: 0, kind: 'platform', id: 'cup-b' },
    ];
    for (const wall of walls) {
      best = Math.min(best, distanceToBox(point, wall));
    }
  }
  return best;
}

export interface StrokeSupport {
  /** True when the stroke should become a static, braced body. */
  anchored: boolean;
  /** Fraction of sampled points resting on static geometry. */
  supportedRatio: number;
  /** True when at least one endpoint touches static geometry. */
  touchesSurface: boolean;
}

/**
 * Samples the stroke uniformly and decides whether it is braced enough to
 * become static. Endpoints are always sampled so short spokes are classified
 * correctly.
 */
export function classifyStrokeSupport(
  level: LevelDefinition,
  points: readonly LogicalPoint[],
  tolerance: number = BRACE_TOLERANCE
): StrokeSupport {
  if (points.length < 2) {
    return { anchored: false, supportedRatio: 0, touchesSurface: false };
  }
  const boxes = collectStaticColliderBoxes(level);
  const samples = resample(points, 14);
  let supported = 0;
  for (const sample of samples) {
    if (distanceToStaticGeometry(level, sample, boxes) <= tolerance) supported += 1;
  }
  const supportedRatio = samples.length === 0 ? 0 : supported / samples.length;
  const firstPoint = points[0];
  const lastPoint = points[points.length - 1];
  const touchesSurface =
    distanceToStaticGeometry(level, firstPoint, boxes) <= tolerance ||
    distanceToStaticGeometry(level, lastPoint, boxes) <= tolerance;

  return {
    anchored: supportedRatio >= BRACE_SUPPORT_RATIO,
    supportedRatio,
    touchesSurface,
  };
}

/** Uniform resampling of a polyline into roughly `count` points. */
export function resample(points: readonly LogicalPoint[], count: number): LogicalPoint[] {
  if (points.length < 2) return points.map((p) => ({ x: p.x, y: p.y }));
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  }
  if (total === 0) return [{ ...points[0] }];
  const stepLength = total / Math.max(1, count - 1);
  const out: LogicalPoint[] = [{ x: points[0].x, y: points[0].y }];
  let carried = 0;
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    const segLen = Math.hypot(b.x - a.x, b.y - a.y);
    if (segLen === 0) continue;
    let travelled = stepLength - carried;
    while (travelled <= segLen) {
      const t = travelled / segLen;
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      travelled += stepLength;
    }
    carried = segLen - (travelled - stepLength);
  }
  const last = points[points.length - 1];
  const tail = out[out.length - 1];
  if (Math.hypot(tail.x - last.x, tail.y - last.y) > 0.5) {
    out.push({ x: last.x, y: last.y });
  }
  return out;
}

/** Convenience helper used by levels/tests to describe a braced plank. */
export function isBraceable(level: LevelDefinition, points: readonly LogicalPoint[]): boolean {
  return classifyStrokeSupport(level, points).anchored;
}

export const INK_BRACING_ENABLED = true;
export const INK_BRACE_TOLERANCE = PhysicsConfig.platformContactTolerance + 3;
