import { PathCommand, PathVerb, Skia, SkPath } from '@shopify/react-native-skia';
import { LOGICAL_PLAYFIELD } from '@/constants/playfield';
import { BurstParticle } from '@/gameplay/cinematics';
import { Colors } from '@/theme';
import { LogicalPoint } from '@/types/game';

/** Builds a polyline SkPath from logical points. */
export function buildSkiaPath(points: readonly LogicalPoint[]): SkPath {
  if (points.length === 0) return Skia.Path.Make();
  const cmds: PathCommand[] = [[PathVerb.Move, points[0].x, points[0].y]];
  for (let i = 1; i < points.length; i += 1) {
    cmds.push([PathVerb.Line, points[i].x, points[i].y]);
  }
  return Skia.Path.MakeFromCmds(cmds) ?? Skia.Path.Make();
}

/** Converts a flat [x0,y0,x1,y1,...] ghost buffer into a polyline path. */
export function buildGhostPath(flat: readonly number[]): SkPath {
  if (flat.length < 4) return Skia.Path.Make();
  const cmds: PathCommand[] = [[PathVerb.Move, flat[0], flat[1]]];
  for (let i = 2; i < flat.length - 1; i += 2) {
    cmds.push([PathVerb.Line, flat[i], flat[i + 1]]);
  }
  return Skia.Path.MakeFromCmds(cmds) ?? Skia.Path.Make();
}

/**
 * Dotted "ghost line" polyline (Spec 3.3): 4 logical px wide (half of active
 * ink), muted pale teal, with perfectly circular dots produced by a round cap
 * and a zero-length dash interval (robust on every Skia backend, including web).
 */
export function buildGhostDotPath(flat: readonly number[], dotSpacing = 11): SkPath {
  if (flat.length < 4) return Skia.Path.Make();
  const cmds: PathCommand[] = [];
  let distanceSinceDot = 0;
  const spacing = Math.max(6, dotSpacing);
  cmds.push([PathVerb.Move, flat[0], flat[1]]);
  for (let i = 2; i < flat.length - 1; i += 2) {
    const x0 = flat[i - 2];
    const y0 = flat[i - 1];
    const x1 = flat[i];
    const y1 = flat[i + 1];
    const segLen = Math.hypot(x1 - x0, y1 - y0);
    if (segLen <= 0) continue;
    let t = distanceSinceDot;
    while (t <= segLen) {
      const ratio = t / segLen;
      const px = x0 + (x1 - x0) * ratio;
      const py = y0 + (y1 - y0) * ratio;
      // Zero-length dash renders exactly one round dot per step.
      cmds.push([PathVerb.Move, px + 0.01, py]);
      cmds.push([PathVerb.Line, px, py]);
      t += spacing;
    }
    distanceSinceDot = t - segLen;
  }
  if (cmds.length < 2) return Skia.Path.Make();
  return Skia.Path.MakeFromCmds(cmds) ?? Skia.Path.Make();
}

/** Star glyph commands centred at (cx, cy) for celebration particles. */
function pushStar(cmds: PathCommand[], cx: number, cy: number, outer: number, spin: number): void {
  const inner = outer * 0.45;
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = spin - Math.PI / 2 + (i * Math.PI) / 5;
    const x = cx + Math.cos(angle) * radius;
    const y = cy + Math.sin(angle) * radius;
    cmds.push([i === 0 ? PathVerb.Move : PathVerb.Line, x, y]);
  }
  cmds.push([PathVerb.Close]);
}

export interface ParticleFrame {
  /** Flat [x,y,t] triple per particle (t = normalised age 0..1) */
  flat: number[];
}

const PARTICLE_COLORS = [Colors.brightSkyCyan, Colors.bubblegumPink, Colors.burstGold];

/**
 * Renders the star-burst wave. Particles are ballistic + shrink/fade with age so
 * the whole celebration is pure path geometry per frame (no React re-renders).
 */
export function buildParticlePaths(
  particles: readonly BurstParticle[],
  elapsedMs: number
): SkPath[] {
  const circleCmds: PathCommand[] = [];
  const starCmds: PathCommand[] = [];
  const sparkCmds: PathCommand[] = [];

  for (const p of particles) {
    const age = elapsedMs / p.lifetimeMs;
    if (age < 0 || age > 1) continue;
    const t = elapsedMs / 1000;
    const drag = 1 - age * 0.55;
    const x = p.x0 + p.vx * t * 260 * drag;
    const y = p.y0 + p.vy * t * 260 * drag + 0.5 * 520 * t * t * (1 - age * 0.35);
    const size = p.size * (1 - age * 0.62);
    if (size <= 0.4) continue;
    if (p.shape === 1) {
      pushStar(starCmds, x, y, size * 1.5, p.spin * t);
    } else if (p.shape === 2) {
      sparkCmds.push([PathVerb.Move, x - size * 0.5, y]);
      sparkCmds.push([PathVerb.Line, x + size * 0.5, y]);
      sparkCmds.push([PathVerb.Move, x, y - size * 0.5]);
      sparkCmds.push([PathVerb.Line, x, y + size * 0.5]);
    } else {
      // 12-segment polygon approximation of a circle (cheap + smooth at 3-9 px).
      for (let i = 0; i < 12; i += 1) {
        const angle = (i / 12) * Math.PI * 2;
        circleCmds.push([
          i === 0 ? PathVerb.Move : PathVerb.Line,
          x + Math.cos(angle) * size,
          y + Math.sin(angle) * size,
        ]);
      }
      circleCmds.push([PathVerb.Close]);
    }
  }

  const make = (cmds: PathCommand[]) =>
    cmds.length < 2 ? Skia.Path.Make() : Skia.Path.MakeFromCmds(cmds) ?? Skia.Path.Make();
  return [make(circleCmds), make(starCmds), make(sparkCmds)];
}

export const PARTICLE_PALETTE = PARTICLE_COLORS;

/** Builds the clipped zig-zag teeth polygon used for spike hazards. */
export function buildSpikePath(
  x: number,
  y: number,
  width: number,
  height: number,
  toothWidth = 16
): SkPath {
  const teeth = Math.max(2, Math.round(width / toothWidth));
  const step = width / teeth;
  const cmds: PathCommand[] = [[PathVerb.Move, x, y + height]];
  for (let i = 0; i < teeth; i += 1) {
    cmds.push([PathVerb.Line, x + step * i + step / 2, y]);
    cmds.push([PathVerb.Line, x + step * (i + 1), y + height]);
  }
  cmds.push([PathVerb.Close]);
  return Skia.Path.MakeFromCmds(cmds) ?? Skia.Path.Make();
}

/** Clip rect for the locked playfield viewport. */
export function playfieldClipRect() {
  return {
    x: 0,
    y: 0,
    width: LOGICAL_PLAYFIELD.width,
    height: LOGICAL_PLAYFIELD.height,
  };
}
