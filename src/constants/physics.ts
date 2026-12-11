/**
 * Centralized Phase 3 + Cinematic Juice physics tuning and simulation constants.
 * Ranges documented in the GDD remain preserved and validated.
 */
export const PhysicsConfig = {
  /** Fixed simulation timestep (60 Hz deterministic update) */
  fixedTimestepMs: 1000 / 60,
  /** Clamp frame delta to avoid spiral of death on frame hitches */
  maxFrameDeltaMs: 50,
  /** Maximum fixed substeps processed in a single render frame */
  maxSubstepsPerFrame: 4,

  /** High-precision solver iterations to prevent ball tunneling and corner snags */
  positionIterations: 10,
  velocityIterations: 8,
  constraintIterations: 2,

  /** Ball radius hypothesis: 12–16 logical units */
  ballRadius: 14,
  ballRadiusRange: { min: 12, max: 16 },
  ballDensity: 0.0025,
  ballFriction: 0.055,
  ballFrictionAir: 0.0035,
  /** Ball restitution hypothesis: 0.3–0.5 */
  ballRestitution: 0.34,
  ballRestitutionRange: { min: 0.3, max: 0.5 },

  /** Player drawing thickness hypothesis: 6–8 logical units */
  drawingThickness: 7,
  drawingThicknessRange: { min: 6, max: 8 },
  strokeDensity: 0.0045,
  strokeFriction: 0.42,
  strokeFrictionAir: 0.012,
  strokeRestitution: 0.08,

  /** Interactive pinball bumper default launch speed */
  defaultBumperBoostSpeed: 8.6,

  /** Golden Finish bullet-time thresholds (Spec Section 2) */
  bullseyeProximityRadius: 45,
  bullseyeAbortDistance: 55,
  bullseyeSlowMoScale: 0.3,
  bullseyeCollisionCooldownMs: 150,

  /** Stroke sampling & simplification safeguards */
  minSampleDistance: 6,
  rdpTolerance: 2.5,
  minStrokeLength: 18,
  maxSegmentsPerStroke: 48,
  maxActiveDynamicStrokes: 24,

  /** Static teal platform & pink cup wall surface friction */
  platformFriction: 0.52,
  platformRestitution: 0.1,
  cupWallFriction: 0.65,

  /** Downward gravity Y hypothesis: 0.8–1.0 */
  gravityY: 0.9,
  gravityYRange: { min: 0.8, max: 1.0 },
  gravityScale: 0.001,

  /** Out-of-bounds automatic failure margin outside 400 x 700 playfield */
  outOfBoundsMargin: 150,

  /** Intentional teal platform surface-contact tolerance (allows drawing slightly onto obstacle edges) */
  platformContactTolerance: 6,
  /** Intentional pink cup outer wall/rim surface-contact tolerance (forbids cup interior) */
  targetContactTolerance: 5,

  /** Continuous target sensor dwell duration before triggering win */
  targetStabilityDurationMs: 400,

  /** Gentle inactivity restart suggestion delay (never auto-fails) */
  inactivitySuggestionMs: 8000,
  inactivitySpeedThreshold: 0.25,

  /* ---------------------------------------------------------------------
   * Cinematic Juice & Audio-Visual Tension System (Spec v1.0)
   * ------------------------------------------------------------------- */

  /** Time dilation interpolation (Spec 2.3): 1.0x -> 0.30x over 120ms, back over 100ms */
  bullseyeEnterDurationMs: 120,
  bullseyeExitDurationMs: 100,

  /** Camera focus framing (Spec 2.3) */
  bullseyeCameraMinZoom: 1.08,
  bullseyeCameraMaxZoom: 1.12,
  bullseyeCameraZoomResponseMs: 180,
  vignetteMaxOpacity: 0.25,
  vignetteOuterFraction: 0.15,

  /** Jelly basket squash & stretch (Spec 2.3) */
  jellySquashDurationMs: 240,
  jellySquashScaleX: 1.15,
  jellySquashScaleY: 0.8,

  /** Star-burst particle wave from the basket rim (Spec 2.3) */
  burstParticleMin: 16,
  burstParticleMax: 24,
  burstParticleLifetimeMs: [520, 860] as const,

  /** Ghost line trajectory buffer (Spec 3.2) */
  ghostSampleFrames: 3,
  ghostMinPointDistance: 6,
  ghostMaxPoints: 200,
  ghostMinBallSpeed: 0.5,
  ghostFadeDurationMs: 300,

  /** Musical ink note pacing (Spec 4.4) */
  inkNoteSpacingMin: 45,
  inkNoteSpacingMax: 55,
} as const;

