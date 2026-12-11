import { PhysicsConfig } from '@/constants/physics';
import { LevelDefinition, LogicalPoint } from '@/types/game';

/**
 * Cinematic Juice & Audio-Visual Tension System — Golden Finish engine.
 *
 * This module is intentionally free of React/Reanimated imports so it can be
 * unit-tested headlessly and reused from any renderer. It owns:
 *  - closed-loop time-dilation interpolation (1.0x -> 0.3x -> 1.0x)
 *  - vignette strength easing
 *  - camera focus/zoom framing
 *  - jelly basket squash & stretch spring
 *  - star-burst particle kinematics (16–24 particles)
 */

export type CinematicPhase = 'idle' | 'anticipation' | 'climax' | 'abort';

export interface CinematicFrameInput {
  /** Frame delta in real (wall-clock) milliseconds. */
  deltaMs: number;
  /** Ball centre in logical playfield units. */
  ball: LogicalPoint;
  /** Ball velocity in logical units per fixed timestep (Matter.js convention). */
  velocity: LogicalPoint;
  /** Milliseconds since the last non-target collision (Spec 2.2 cooldown). */
  msSinceNonTargetCollision: number;
  /** True while the ball sits inside the target sensor/cavity. */
  insideTarget: boolean;
}

export interface CinematicCamera {
  /** Uniform zoom around `focus`; 1 = default framing. */
  zoom: number;
  /** Logical playfield point the camera is centred around. */
  focusX: number;
  focusY: number;
  /** 0..1 label opacity fade used while the camera punches in. */
  vignette: number;
  /** 0..1 intensity used to dim HUD chrome. */
  hudDim: number;
}

export interface JellyState {
  scaleX: number;
  scaleY: number;
  /** True while the basket is actively springing back. */
  active: boolean;
}

export interface BurstParticle {
  x0: number;
  y0: number;
  vx: number;
  vy: number;
  /** 0 = circle, 1 = star, 2 = small spark */
  shape: 0 | 1 | 2;
  /** Palette index (0 cyan, 1 pink, 2 gold) */
  color: 0 | 1 | 2;
  size: number;
  lifetimeMs: number;
  spin: number;
  /** Deterministic pseudo-random phase for alpha shimmer */
  seed: number;
}

export interface CinematicSnapshot {
  phase: CinematicPhase;
  timeScale: number;
  camera: CinematicCamera;
  jelly: JellyState;
  /** True on the frame the target was confirmed (used to spawn the burst once). */
  landed: boolean;
}

const CAM = PhysicsConfig;
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const approach = (current: number, target: number, maxDelta: number) => {
  if (Math.abs(target - current) <= maxDelta) return target;
  return current + Math.sign(target - current) * maxDelta;
};

/** Target-cup centre (logical) used for proximity math. */
export function targetCenter(level: LevelDefinition): LogicalPoint {
  return {
    x: level.targetCup.x + level.targetCup.width / 2,
    y: level.targetCup.y + level.targetCup.height / 2,
  };
}

/** Cup mouth mid-point — the visual anchor for the star-burst rim. */
export function targetRim(level: LevelDefinition): LogicalPoint {
  const cup = level.targetCup;
  return { x: cup.x + cup.width / 2, y: cup.y + Math.min(14, cup.height * 0.25) };
}

export class CinematicEngine {
  private level: LevelDefinition;
  private phase: CinematicPhase = 'idle';
  private firedThisAttempt = false;
  private wasInsideZone = false;
  private timeScale = 1;
  private vignette = 0;
  private zoomTarget = 1;
  private zoom = 1;
  private focusX: number;
  private focusY: number;
  private jellyScaleX = 1;
  private jellyScaleY = 1;
  private jellyVelocityY = 0;
  private jellyActive = false;
  private jellyTimer = 0;
  private landedFlag = false;
  private lastInsideTarget = false;
  private enabled: boolean;

  constructor(level: LevelDefinition, enabled = true) {
    this.level = level;
    this.enabled = enabled;
    const centre = targetCenter(level);
    this.focusX = centre.x;
    this.focusY = centre.y;
  }

  setLevel(level: LevelDefinition): void {
    this.level = level;
    const centre = targetCenter(level);
    this.focusX = centre.x;
    this.focusY = centre.y;
    this.reset();
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) this.reset();
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  getPhase(): CinematicPhase {
    return this.phase;
  }

  getTimeScale(): number {
    return this.timeScale;
  }

  /** Resets per-attempt state (called by Restart, not by per-frame resets). */
  reset(): void {
    this.phase = 'idle';
    this.firedThisAttempt = false;
    this.wasInsideZone = false;
    this.timeScale = 1;
    this.vignette = 0;
    this.zoom = 1;
    this.zoomTarget = 1;
    this.jellyScaleX = 1;
    this.jellyScaleY = 1;
    this.jellyVelocityY = 0;
    this.jellyActive = false;
    this.jellyTimer = 0;
    this.landedFlag = false;
    this.lastInsideTarget = false;
  }

  /** Spec 2.2 trigger validation, evaluated against the *previous* substep state. */
  private shouldTrigger(input: CinematicFrameInput): boolean {
    if (!this.enabled || this.firedThisAttempt) return false;
    if (input.insideTarget) return false;
    const centre = targetCenter(this.level);
    const dx = input.ball.x - centre.x;
    const dy = input.ball.y - centre.y;
    const distance = Math.hypot(dx, dy);
    const inZone = distance <= CAM.bullseyeProximityRadius;

    if (!inZone) {
      // Leaving the zone re-arms the trigger (single-trigger-per-entry rule).
      if (this.wasInsideZone) this.wasInsideZone = false;
      return false;
    }

    this.wasInsideZone = true;
    if (input.velocity.y <= 0) return false;
    if (input.msSinceNonTargetCollision < CAM.bullseyeCollisionCooldownMs) return false;
    // Trajectory must actually aim at the cup mouth, not merely drift past it.
    if (input.velocity.y < 0.4) return false;
    return true;
  }

  /**
   * Advances cinematic state by one real-time frame. Must be called before
   * `world.step`, so the time scale applies to this frame's simulation.
   */
  update(input: CinematicFrameInput): CinematicSnapshot {
    const dt = clamp(input.deltaMs, 0, CAM.maxFrameDeltaMs);

    // A landing always snaps time back instantly (Spec 2.3 "Instant Time Restoration").
    this.landedFlag = false;
    if (input.insideTarget && !this.lastInsideTarget && (this.phase === 'anticipation' || this.phase === 'climax')) {
      this.landedFlag = true;
      this.triggerJellyRecoil();
      this.phase = 'idle';
      this.firedThisAttempt = true;
      this.zoomTarget = 1;
      this.vignette = 0;
      this.timeScale = 1;
    }
    this.lastInsideTarget = input.insideTarget;

    if (this.phase === 'idle' && this.shouldTrigger(input)) {
      this.phase = 'anticipation';
      this.firedThisAttempt = true;
    }

    if (this.phase === 'anticipation' || this.phase === 'climax') {
      const centre = targetCenter(this.level);
      const distance = Math.hypot(input.ball.x - centre.x, input.ball.y - centre.y);
      const missedOut =
        distance > CAM.bullseyeAbortDistance ||
        (input.velocity.y < 0 && distance > CAM.bullseyeProximityRadius * 0.7);
      if (missedOut && !input.insideTarget) {
        this.phase = 'abort';
      }
    }

    const backToNormal =
      Math.abs(this.timeScale - 1) < 0.001 && this.zoom < 1.002 && this.vignette < 0.002;

    let timeTarget = 1;
    if (this.phase === 'anticipation') {
      timeTarget = CAM.bullseyeSlowMoScale;
      this.zoomTarget = CAM.bullseyeCameraMaxZoom;
      // Resolve to "climax" once fully dilated for HUD purposes.
      if (this.timeScale <= CAM.bullseyeSlowMoScale + 0.005) this.phase = 'climax';
    } else {
      this.zoomTarget = 1;
    }

    if (this.phase === 'abort' && backToNormal && !this.jellyActive) {
      this.phase = 'idle';
    }

    // Closed-loop time dilation interpolation.
    const tau = timeTarget < this.timeScale ? CAM.bullseyeEnterDurationMs : CAM.bullseyeExitDurationMs;
    const maxStep = (dt / tau) * (1 - CAM.bullseyeSlowMoScale);
    this.timeScale = clamp(approach(this.timeScale, timeTarget, maxStep), CAM.bullseyeSlowMoScale, 1);

    // Vignette tracks dilation (0 -> 0.25).
    const vigTarget = this.phase === 'anticipation' || this.phase === 'climax' ? CAM.vignetteMaxOpacity : 0;
    const vigStep = (dt / (vigTarget > this.vignette ? CAM.bullseyeEnterDurationMs : CAM.bullseyeExitDurationMs)) * CAM.vignetteMaxOpacity;
    this.vignette = clamp(approach(this.vignette, vigTarget, vigStep), 0, CAM.vignetteMaxOpacity);

    // Camera framing: zoom centred on the ball↔basket midpoint.
    const zoomStep = (dt / CAM.bullseyeCameraZoomResponseMs) * (CAM.bullseyeCameraMaxZoom - 1);
    this.zoom = clamp(approach(this.zoom, this.zoomTarget, zoomStep), 1, CAM.bullseyeCameraMaxZoom);
    const centre = targetCenter(this.level);
    const desiredFocusX = (input.ball.x + centre.x) / 2;
    const desiredFocusY = (input.ball.y + centre.y) / 2;
    const focusBlend = clamp(dt / 140, 0, 1);
    this.focusX += (desiredFocusX - this.focusX) * focusBlend;
    this.focusY += (desiredFocusY - this.focusY) * focusBlend;

    this.stepJelly(dt);

    return {
      phase: this.phase,
      timeScale: this.timeScale,
      camera: {
        zoom: this.zoom,
        focusX: this.focusX,
        focusY: this.focusY,
        vignette: this.vignette,
        hudDim: this.vignette / CAM.vignetteMaxOpacity,
      },
      jelly: { scaleX: this.jellyScaleX, scaleY: this.jellyScaleY, active: this.jellyActive },
      landed: this.landedFlag,
    };
  }

  private triggerJellyRecoil(): void {
    this.jellyActive = true;
    this.jellyTimer = 0;
    this.jellyScaleX = CAM.jellySquashScaleX;
    this.jellyScaleY = CAM.jellySquashScaleY;
    // Upward spring velocity in scale-units/second, tuned for a single bouncy overshoot.
    this.jellyVelocityY = 1.6;
  }

  /** Critically-under-damped spring returning scaleY 0.8 -> 1 with one bounce. */
  private stepJelly(dtMs: number): void {
    if (!this.jellyActive) {
      this.jellyScaleX = 1;
      this.jellyScaleY = 1;
      return;
    }
    this.jellyTimer += dtMs;
    const stiffness = 190;
    const damping = 13;
    const dt = dtMs / 1000;
    const accel = -stiffness * (this.jellyScaleY - 1) - damping * this.jellyVelocityY;
    this.jellyVelocityY += accel * dt;
    this.jellyScaleY += this.jellyVelocityY * dt;
    // Volume-ish preservation: X stretches as Y compresses.
    this.jellyScaleX = 1 + (1 - this.jellyScaleY) * 0.75;
    if (this.jellyTimer >= CAM.jellySquashDurationMs && Math.abs(this.jellyScaleY - 1) < 0.02) {
      this.jellyScaleY = 1;
      this.jellyScaleX = 1;
      this.jellyActive = false;
    }
  }
}

/** Deterministic 16–24 particle star burst using the primary palette (Spec 2.3). */
export function spawnBurstParticles(
  level: LevelDefinition,
  count = CAM.burstParticleMax
): BurstParticle[] {
  const rim = targetRim(level);
  const n = clamp(Math.round(count), CAM.burstParticleMin, CAM.burstParticleMax);
  const particles: BurstParticle[] = [];
  for (let i = 0; i < n; i += 1) {
    const angle = (Math.PI * 2 * i) / n + (i % 3) * 0.11;
    const speed = 0.32 + ((i * 37) % 11) / 11 * 0.42;
    particles.push({
      x0: rim.x,
      y0: rim.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed * 0.82 - 0.18,
      shape: (i % 3 === 0 ? 1 : i % 5 === 0 ? 2 : 0) as 0 | 1 | 2,
      color: (i % 3) as 0 | 1 | 2,
      size: 3.2 + ((i * 13) % 7) * 0.55,
      lifetimeMs: 520 + ((i * 53) % 340),
      spin: ((i % 2 === 0 ? 1 : -1) * (1.4 + (i % 4) * 0.7)),
      seed: ((i * 2654435761) % 997) / 997,
    });
  }
  return particles;
}
