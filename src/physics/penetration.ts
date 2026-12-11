import { PhysicsConfig } from '@/constants/physics';
import { LevelDefinition, LogicalPoint } from '@/types/game';

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/** Shortest distance from point P to line segment AB. */
function distancePointToSegment(
  p: LogicalPoint,
  a: LogicalPoint,
  b: LogicalPoint
): number {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const lenSq = abx * abx + aby * aby;
  if (lenSq === 0) {
    return Math.hypot(p.x - a.x, p.y - a.y);
  }
  const t = clamp(((p.x - a.x) * abx + (p.y - a.y) * aby) / lenSq, 0, 1);
  const projX = a.x + t * abx;
  const projY = a.y + t * aby;
  return Math.hypot(p.x - projX, p.y - projY);
}

function orientation(a: LogicalPoint, b: LogicalPoint, c: LogicalPoint): number {
  const val = (b.y - a.y) * (c.x - b.x) - (b.x - a.x) * (c.y - b.y);
  if (Math.abs(val) < 1e-9) return 0;
  return val > 0 ? 1 : 2;
}

function onSegment(a: LogicalPoint, b: LogicalPoint, c: LogicalPoint): boolean {
  return (
    b.x <= Math.max(a.x, c.x) + 1e-9 &&
    b.x >= Math.min(a.x, c.x) - 1e-9 &&
    b.y <= Math.max(a.y, c.y) + 1e-9 &&
    b.y >= Math.min(a.y, c.y) - 1e-9
  );
}

function segmentsIntersect(
  a1: LogicalPoint,
  a2: LogicalPoint,
  b1: LogicalPoint,
  b2: LogicalPoint
): boolean {
  const o1 = orientation(a1, a2, b1);
  const o2 = orientation(a1, a2, b2);
  const o3 = orientation(b1, b2, a1);
  const o4 = orientation(b1, b2, a2);

  if (o1 !== o2 && o3 !== o4) return true;
  if (o1 === 0 && onSegment(a1, b1, a2)) return true;
  if (o2 === 0 && onSegment(a1, b2, a2)) return true;
  if (o3 === 0 && onSegment(b1, a1, b2)) return true;
  if (o4 === 0 && onSegment(b1, a2, b2)) return true;
  return false;
}

/** Tests whether line segment AB intersects or lies inside an axis-aligned box. */
function segmentIntersectsBox(
  a: LogicalPoint,
  b: LogicalPoint,
  minX: number,
  minY: number,
  maxX: number,
  maxY: number
): boolean {
  if (minX > maxX || minY > maxY) return false;
  if (
    (a.x >= minX && a.x <= maxX && a.y >= minY && a.y <= maxY) ||
    (b.x >= minX && b.x <= maxX && b.y >= minY && b.y <= maxY)
  ) {
    return true;
  }

  const tl = { x: minX, y: minY };
  const tr = { x: maxX, y: minY };
  const br = { x: maxX, y: maxY };
  const bl = { x: minX, y: maxY };

  return (
    segmentsIntersect(a, b, tl, tr) ||
    segmentsIntersect(a, b, tr, br) ||
    segmentsIntersect(a, b, br, bl) ||
    segmentsIntersect(a, b, bl, tl)
  );
}

/** Transforms a world point into a centered rotated box's local coordinate space. */
function toBoxLocal(
  pt: LogicalPoint,
  cx: number,
  cy: number,
  angleDeg = 0
): LogicalPoint {
  const rad = -(angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = pt.x - cx;
  const dy = pt.y - cy;
  return {
    x: dx * cos - dy * sin,
    y: dx * sin + dy * cos,
  };
}

/**
 * Checks whether any segment of a player stroke penetrates:
 * 1. The live cyan ball
 * 2. The pink target cup interior cavity or deep wall cores (allowing outer rim bracing)
 * 3. Any static teal platform core, mover core, spinner sweep/bar, bumper, or hazard bar.
 */
export function doesStrokePenetrateEnvironment(
  points: readonly LogicalPoint[],
  ballPosition: LogicalPoint,
  level: LevelDefinition
): boolean {
  if (points.length < 2) return false;

  const strokeRadius = PhysicsConfig.drawingThickness / 2;
  const ballClearance = PhysicsConfig.ballRadius + strokeRadius;
  const platformTol = PhysicsConfig.platformContactTolerance;
  const cupTol = PhysicsConfig.targetContactTolerance;
  const cup = level.targetCup;
  const wt = cup.wallThickness;

  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];

    // 1. Live ball penetration check
    if (distancePointToSegment(ballPosition, a, b) < ballClearance) {
      return true;
    }

    // 2a. Pink target cup interior pocket check (strictly forbidden)
    if (
      segmentIntersectsBox(
        a,
        b,
        cup.x + wt - 1,
        cup.y + 4,
        cup.x + cup.width - wt + 1,
        cup.y + cup.height - wt + 1
      )
    ) {
      return true;
    }

    // 2b. Pink cup wall cores (allow outer rim/side contact within targetContactTolerance)
    const leftWallCore = segmentIntersectsBox(
      a,
      b,
      cup.x + cupTol,
      cup.y + cupTol,
      cup.x + wt - 1,
      cup.y + cup.height - cupTol
    );
    const rightWallCore = segmentIntersectsBox(
      a,
      b,
      cup.x + cup.width - wt + 1,
      cup.y + cupTol,
      cup.x + cup.width - cupTol,
      cup.y + cup.height - cupTol
    );
    const bottomWallCore = segmentIntersectsBox(
      a,
      b,
      cup.x + cupTol,
      cup.y + cup.height - wt + 1,
      cup.x + cup.width - cupTol,
      cup.y + cup.height - cupTol
    );
    if (leftWallCore || rightWallCore || bottomWallCore) {
      return true;
    }

    // 3. Static teal platform core checks (allow surface bracing within platformContactTolerance)
    for (const platform of level.platforms) {
      const cx = platform.x + platform.width / 2;
      const cy = platform.y + platform.height / 2;
      const localA = toBoxLocal(a, cx, cy, platform.angleDeg ?? 0);
      const localB = toBoxLocal(b, cx, cy, platform.angleDeg ?? 0);
      const halfW = Math.max(2, platform.width / 2 - platformTol);
      const halfH = Math.max(2, platform.height / 2 - platformTol);

      if (segmentIntersectsBox(localA, localB, -halfW, -halfH, halfW, halfH)) {
        return true;
      }
    }

    // 4. Bumpers (no drawing inside bumper discs)
    if (level.bumpers) {
      for (const bumper of level.bumpers) {
        if (distancePointToSegment(bumper, a, b) < bumper.radius + strokeRadius - 2) {
          return true;
        }
      }
    }

    // 5. Spinners (protect pivot core & bar clearance)
    if (level.spinners) {
      for (const spinner of level.spinners) {
        if (distancePointToSegment({ x: spinner.cx, y: spinner.cy }, a, b) < 12 + strokeRadius) {
          return true;
        }
      }
    }

    // 6. Moving platforms initial footprint core check
    if (level.movers) {
      for (const mover of level.movers) {
        const cx = mover.x + mover.width / 2;
        const cy = mover.y + mover.height / 2;
        const localA = toBoxLocal(a, cx, cy, 0);
        const localB = toBoxLocal(b, cx, cy, 0);
        const halfW = Math.max(2, mover.width / 2 - platformTol);
        const halfH = Math.max(2, mover.height / 2 - platformTol);
        if (segmentIntersectsBox(localA, localB, -halfW, -halfH, halfW, halfH)) {
          return true;
        }
      }
    }

    // 7. Hazards (cannot draw inside hazard bars)
    if (level.hazards) {
      for (const hazard of level.hazards) {
        const cx = hazard.x + hazard.width / 2;
        const cy = hazard.y + hazard.height / 2;
        const localA = toBoxLocal(a, cx, cy, hazard.angleDeg ?? 0);
        const localB = toBoxLocal(b, cx, cy, hazard.angleDeg ?? 0);
        const halfW = hazard.width / 2 + strokeRadius - 1;
        const halfH = hazard.height / 2 + strokeRadius - 1;
        if (segmentIntersectsBox(localA, localB, -halfW, -halfH, halfW, halfH)) {
          return true;
        }
      }
    }
  }

  return false;
}
