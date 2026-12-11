import { PhysicsConfig } from '@/constants/physics';
import { LogicalPoint } from '@/types/game';

export type PreparedStroke =
  | { valid: false; reason: 'too_short' }
  | {
      valid: true;
      /** Unmodified captured stroke points for faithful rendering & validation */
      originalPoints: LogicalPoint[];
      /** Simplified points used to generate bounded Matter.js capsule segments */
      physicsPoints: LogicalPoint[];
      /** Logical polyline length of the original drawing */
      length: number;
    };

/** Computes total polyline length in logical playfield units. */
export function measurePolylineLength(points: readonly LogicalPoint[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  }
  return total;
}

/** Removes redundant points closer than minDistance while preserving endpoints. */
export function dedupePoints(
  points: readonly LogicalPoint[],
  minDistance: number = PhysicsConfig.minSampleDistance
): LogicalPoint[] {
  if (points.length <= 2) {
    return points.map((p) => ({ x: p.x, y: p.y }));
  }

  const result: LogicalPoint[] = [{ x: points[0].x, y: points[0].y }];
  for (let i = 1; i < points.length - 1; i += 1) {
    const prev = result[result.length - 1];
    if (Math.hypot(points[i].x - prev.x, points[i].y - prev.y) >= minDistance) {
      result.push({ x: points[i].x, y: points[i].y });
    }
  }

  const last = points[points.length - 1];
  const tail = result[result.length - 1];
  if (Math.hypot(last.x - tail.x, last.y - tail.y) > 0.5) {
    result.push({ x: last.x, y: last.y });
  }
  return result;
}

function perpendicularDistance(
  pt: LogicalPoint,
  lineStart: LogicalPoint,
  lineEnd: LogicalPoint
): number {
  const dx = lineEnd.x - lineStart.x;
  const dy = lineEnd.y - lineStart.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) {
    return Math.hypot(pt.x - lineStart.x, pt.y - lineStart.y);
  }
  const num = Math.abs(dy * pt.x - dx * pt.y + lineEnd.x * lineStart.y - lineEnd.y * lineStart.x);
  return num / Math.sqrt(lenSq);
}

/** Ramer–Douglas–Peucker path simplification preserving stroke geometry. */
export function simplifyRdp(
  points: readonly LogicalPoint[],
  epsilon: number = PhysicsConfig.rdpTolerance
): LogicalPoint[] {
  if (points.length <= 2) {
    return points.map((p) => ({ x: p.x, y: p.y }));
  }

  let maxDist = 0;
  let splitIndex = 0;
  const first = points[0];
  const last = points[points.length - 1];

  for (let i = 1; i < points.length - 1; i += 1) {
    const d = perpendicularDistance(points[i], first, last);
    if (d > maxDist) {
      maxDist = d;
      splitIndex = i;
    }
  }

  if (maxDist > epsilon) {
    const left = simplifyRdp(points.slice(0, splitIndex + 1), epsilon);
    const right = simplifyRdp(points.slice(splitIndex), epsilon);
    return [...left.slice(0, -1), ...right];
  }

  return [
    { x: first.x, y: first.y },
    { x: last.x, y: last.y },
  ];
}

/** Caps maximum segments per stroke to bound Matter.js compound body size. */
export function capSegmentCount(
  points: readonly LogicalPoint[],
  maxSegments: number = PhysicsConfig.maxSegmentsPerStroke
): LogicalPoint[] {
  const maxPoints = maxSegments + 1;
  if (points.length <= maxPoints) {
    return points.map((p) => ({ x: p.x, y: p.y }));
  }

  const sampled: LogicalPoint[] = [{ x: points[0].x, y: points[0].y }];
  const step = (points.length - 1) / maxSegments;
  for (let i = 1; i < maxSegments; i += 1) {
    const idx = Math.min(points.length - 1, Math.round(i * step));
    sampled.push({ x: points[idx].x, y: points[idx].y });
  }
  const end = points[points.length - 1];
  sampled.push({ x: end.x, y: end.y });
  return sampled;
}

/**
 * Validates minimum stroke length and builds simplified physics points
 * without altering the player's original drawing coordinates.
 */
export function prepareStroke(rawPoints: readonly LogicalPoint[]): PreparedStroke {
  if (rawPoints.length < 2) {
    return { valid: false, reason: 'too_short' };
  }

  const originalPoints = rawPoints.map((p) => ({ x: p.x, y: p.y }));
  const length = measurePolylineLength(originalPoints);
  if (length < PhysicsConfig.minStrokeLength) {
    return { valid: false, reason: 'too_short' };
  }

  const deduped = dedupePoints(originalPoints);
  const simplified = simplifyRdp(deduped);
  const physicsPoints = capSegmentCount(simplified);

  if (physicsPoints.length < 2) {
    return { valid: false, reason: 'too_short' };
  }

  return {
    valid: true,
    originalPoints,
    physicsPoints,
    length,
  };
}
