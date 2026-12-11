import { PhysicsConfig } from '@/constants/physics';
import { LevelDefinition, LogicalPoint } from '@/types/game';

/**
 * Authoring helpers for hand-designed levels.
 *
 * Every level in DrawDash is authored as a *diagram*: spawn ledge, catch
 * geometry, hazards, and a target — then proven solvable by the automated
 * reference-solution audit. Two helpers make authoring intentional:
 *
 *  - `stroke(a, b)`  : straight player stroke between two points.
 *  - `bracedStroke(...)` : strokes whose bodies get pinned static because the
 *    majority of their length rests on level geometry (see physics/support).
 */

export function stroke(a: LogicalPoint, b: LogicalPoint, samples = 10): LogicalPoint[] {
  const points: LogicalPoint[] = [];
  for (let i = 0; i <= samples; i += 1) {
    const t = i / samples;
    points.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  }
  return points;
}

/** A three-point V: left lip → low point → right lip. */
export function vStroke(
  left: LogicalPoint,
  bottom: LogicalPoint,
  right: LogicalPoint,
  samplesPerLeg = 6
): LogicalPoint[] {
  return [...stroke(left, bottom, samplesPerLeg), ...stroke(bottom, right, samplesPerLeg).slice(1)];
}

/** A V whose right leg climbs to a lip, for chutes that drop into the cup. */
export function chute(from: LogicalPoint, to: LogicalPoint, samples = 10): LogicalPoint[] {
  return stroke(from, to, samples);
}

export const PLAY = { width: 400, height: 700, ballRadius: PhysicsConfig.ballRadius } as const;

export const cupOpeningMinWidth = PhysicsConfig.ballRadius * 2 + 16;

// ---------------------------------------------------------------------------
// Level catalogue types (kept here so world files stay declarative).
// ---------------------------------------------------------------------------

export interface AuthoredLevel extends LevelDefinition {
  /** Verified player solution, also exported to src/levels/solutions. */
  solution?: LogicalPoint[][];
}
