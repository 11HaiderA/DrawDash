import Matter from 'matter-js';
import { PhysicsConfig } from '@/constants/physics';
import { LOGICAL_PLAYFIELD } from '@/constants/playfield';
import {
  BumperSpec,
  LevelDefinition,
  LogicalPoint,
  MoverSpec,
  SpinnerSpec,
} from '@/types/game';

const { Bodies, Body, Collision, Composite, Engine } = Matter;

export interface DynamicStrokeEntity {
  id: string;
  body: Matter.Body;
  length: number;
  /** True when the stroke was braced against static geometry and made static. */
  anchored: boolean;
  /** Original drawing points translated into body-local space around initial centroid */
  localPoints: LogicalPoint[];
}

export interface PhysicsStepReport {
  status: 'running' | 'completed' | 'failed';
  dwellMs: number;
  showInactivityHint: boolean;
  collisionImpactSpeed: number;
  ballVelocity: LogicalPoint;
  ballSpeed: number;
  lastNonTargetCollisionMsAgo: number;
  failedByHazard: boolean;
  /** True when the ball strayed past the playfield edge (ghost trail is kept). */
  failedByBounds: boolean;
  bumperHitId: string | null;
  /** Number of flat ghost coordinates recorded so far (0 or >= 4). */
  ghostPointCount: number;
}

/** Immutable static collider description shared by physics + penetration validation. */
export interface StaticColliderBox {
  cx: number;
  cy: number;
  width: number;
  height: number;
  angleDeg: number;
  kind: 'platform' | 'hazard' | 'spike' | 'mover';
  id: string;
}

/**
 * Enumerates every static *core* box in a level in the same coordinate space
 * used by `doesStrokePenetrateEnvironment`. Movers use their resting phase so
 * validation is deterministic.
 */
export function collectStaticColliderBoxes(level: LevelDefinition): StaticColliderBox[] {
  const boxes: StaticColliderBox[] = [];
  for (const p of level.platforms) {
    boxes.push({
      cx: p.x + p.width / 2,
      cy: p.y + p.height / 2,
      width: p.width,
      height: p.height,
      angleDeg: p.angleDeg ?? 0,
      kind: 'platform',
      id: p.id,
    });
  }
  for (const h of level.hazards ?? []) {
    boxes.push({
      cx: h.x + h.width / 2,
      cy: h.y + h.height / 2,
      width: h.width,
      height: h.height,
      angleDeg: h.angleDeg ?? 0,
      kind: 'hazard',
      id: h.id,
    });
  }
  for (const s of level.spikes ?? []) {
    boxes.push({
      cx: s.x + s.width / 2,
      cy: s.y + s.height / 2,
      width: s.width,
      height: s.height,
      angleDeg: s.angleDeg ?? 0,
      kind: 'spike',
      id: s.id,
    });
  }
  for (const m of level.movers ?? []) {
    const rest = Math.sin(m.phaseRad ?? 0);
    boxes.push({
      cx: m.x + m.width / 2 + m.dx * rest,
      cy: m.y + m.height / 2 + m.dy * rest,
      width: m.width,
      height: m.height,
      angleDeg: 0,
      kind: 'mover',
      id: m.id,
    });
  }
  return boxes;
}

/**
 * Encapsulates a deterministic fixed-timestep Matter.js physics world
 * operating exclusively in 400 x 700 logical coordinates.
 */
export class DrawDashPhysicsWorld {
  readonly engine: Matter.Engine;
  readonly level: LevelDefinition;
  ball: Matter.Body;
  cupWalls: Matter.Body[];
  cupSensor: Matter.Body;
  platforms: Matter.Body[];
  spikeBodies: Matter.Body[] = [];
  bumperBodies: { spec: BumperSpec; body: Matter.Body }[] = [];
  spinnerBodies: { spec: SpinnerSpec; body: Matter.Body }[] = [];
  moverBodies: { spec: MoverSpec; body: Matter.Body; cx0: number; cy0: number }[] = [];
  hazardBodies: Matter.Body[] = [];
  dynamicStrokes: DynamicStrokeEntity[] = [];

  private accumulatorMs = 0;
  private dwellMs = 0;
  private inactivityMs = 0;
  private simElapsedMs = 0;
  private lastNonTargetCollisionAtMs = -9999;
  private pendingBumperBoostId: string | null = null;
  private terminalState: 'none' | 'completed' | 'failed' = 'none';
  private failedByHazard = false;
  private failedByBounds = false;
  private maxImpactThisFrame = 0;
  private collisionHandler: (event: Matter.IEventCollision<Matter.Engine>) => void;

  /** Flat [x0,y0,x1,y1,...] ghost trajectory buffer (Spec 3.2). */
  private ghostFlat: number[] = [];
  private ghostSampleCounter = 0;

  constructor(level: LevelDefinition) {
    this.level = level;
    this.engine = Engine.create({
      gravity: {
        x: 0,
        y: PhysicsConfig.gravityY,
        scale: PhysicsConfig.gravityScale,
      },
      positionIterations: PhysicsConfig.positionIterations,
      velocityIterations: PhysicsConfig.velocityIterations,
      constraintIterations: PhysicsConfig.constraintIterations,
    });

    this.ball = this.createBall();
    this.platforms = this.createPlatforms();
    const cup = this.createTargetCup();
    this.cupWalls = cup.walls;
    this.cupSensor = cup.sensor;

    this.spikeBodies = (level.spikes ?? []).map((spike) =>
      Bodies.rectangle(
        spike.x + spike.width / 2,
        spike.y + spike.height / 2,
        spike.width,
        spike.height,
        {
          isStatic: true,
          angle: ((spike.angleDeg ?? 0) * Math.PI) / 180,
          label: `spike:${spike.id}`,
          friction: 0.2,
          restitution: 0.05,
        }
      )
    );

    this.bumperBodies = (level.bumpers ?? []).map((spec) => ({
      spec,
      body: Bodies.circle(spec.x, spec.y, spec.radius, {
        isStatic: true,
        label: `bumper:${spec.id}`,
        restitution: 0.95,
        friction: 0.02,
      }),
    }));

    this.spinnerBodies = (level.spinners ?? []).map((spec) => {
      const angle = ((spec.initialAngleDeg ?? 0) * Math.PI) / 180;
      return {
        spec,
        body: Bodies.rectangle(spec.cx, spec.cy, spec.length, spec.thickness, {
          isStatic: true,
          angle,
          label: `spinner:${spec.id}`,
          friction: PhysicsConfig.platformFriction,
          restitution: 0.25,
        }),
      };
    });

    this.moverBodies = (level.movers ?? []).map((spec) => {
      const cx0 = spec.x + spec.width / 2;
      const cy0 = spec.y + spec.height / 2;
      const s = Math.sin(spec.phaseRad ?? 0);
      return {
        spec,
        cx0,
        cy0,
        body: Bodies.rectangle(
          cx0 + spec.dx * s,
          cy0 + spec.dy * s,
          spec.width,
          spec.height,
          {
            isStatic: true,
            label: `mover:${spec.id}`,
            friction: PhysicsConfig.platformFriction,
            restitution: PhysicsConfig.platformRestitution,
          }
        ),
      };
    });

    this.hazardBodies = (level.hazards ?? []).map((h) =>
      Bodies.rectangle(h.x + h.width / 2, h.y + h.height / 2, h.width, h.height, {
        isStatic: true,
        angle: ((h.angleDeg ?? 0) * Math.PI) / 180,
        label: `hazard:${h.id}`,
        friction: 0.1,
        restitution: 0.1,
      })
    );

    Composite.add(this.engine.world, [
      ...this.platforms,
      ...this.spikeBodies,
      ...this.bumperBodies.map((b) => b.body),
      ...this.spinnerBodies.map((s) => s.body),
      ...this.moverBodies.map((m) => m.body),
      ...this.hazardBodies,
      ...this.cupWalls,
      this.cupSensor,
      this.ball,
    ]);

    this.collisionHandler = (event) => {
      for (const pair of event.pairs) {
        if (pair.bodyA.isSensor || pair.bodyB.isSensor) continue;
        const involvesBall =
          pair.bodyA === this.ball || pair.bodyB === this.ball;
        if (!involvesBall) continue;

        const other = pair.bodyA === this.ball ? pair.bodyB : pair.bodyA;
        const label = other.label ?? '';

        if (label.startsWith('hazard:') || label.startsWith('spike:')) {
          this.terminalState = 'failed';
          this.failedByHazard = true;
          this.maxImpactThisFrame = 8;
          this.recordGhostPoint();
          return;
        }

        if (label.startsWith('bumper:')) {
          this.pendingBumperBoostId = label.slice('bumper:'.length);
        }

        // Non-target collision cooldown tracking for Golden Finish slow-mo validation (Spec 2.2)
        if (!label.startsWith('cup-wall') && !label.startsWith('cup-sensor')) {
          this.lastNonTargetCollisionAtMs = this.simElapsedMs;
        }

        const relVx = pair.bodyA.velocity.x - pair.bodyB.velocity.x;
        const relVy = pair.bodyA.velocity.y - pair.bodyB.velocity.y;
        const speed = Math.hypot(relVx, relVy);
        if (speed > this.maxImpactThisFrame) {
          this.maxImpactThisFrame = speed;
        }
      }
    };
    Matter.Events.on(this.engine, 'collisionStart', this.collisionHandler);
  }

  private createBall(): Matter.Body {
    return Bodies.circle(
      this.level.ballSpawn.x,
      this.level.ballSpawn.y,
      PhysicsConfig.ballRadius,
      {
        label: 'ball',
        density: PhysicsConfig.ballDensity,
        friction: PhysicsConfig.ballFriction,
        frictionAir: PhysicsConfig.ballFrictionAir,
        restitution: PhysicsConfig.ballRestitution,
        slop: 0.01,
      }
    );
  }

  private createPlatforms(): Matter.Body[] {
    return this.level.platforms.map((p) => {
      const cx = p.x + p.width / 2;
      const cy = p.y + p.height / 2;
      const angle = ((p.angleDeg ?? 0) * Math.PI) / 180;
      return Bodies.rectangle(cx, cy, p.width, p.height, {
        isStatic: true,
        angle,
        label: `platform:${p.id}`,
        friction: PhysicsConfig.platformFriction,
        restitution: PhysicsConfig.platformRestitution,
      });
    });
  }

  private createTargetCup(): { walls: Matter.Body[]; sensor: Matter.Body } {
    const cup = this.level.targetCup;
    const wt = cup.wallThickness;

    if (cup.style === 'goal') {
      // Bullseye pad: solid rim, instant capture when the ball crosses the ring.
      const pad = Bodies.rectangle(
        cup.x + cup.width / 2,
        cup.y + cup.height / 2,
        cup.width,
        cup.height,
        {
          isStatic: true,
          label: 'cup-wall-bottom',
          friction: PhysicsConfig.cupWallFriction,
          restitution: 0.2,
        }
      );
      const sensor = Bodies.rectangle(
        cup.x + cup.width / 2,
        cup.y + cup.height / 2 - 6,
        Math.max(16, cup.width * 0.82),
        Math.max(16, cup.height * 0.7),
        { isStatic: true, isSensor: true, label: 'cup-sensor' }
      );
      return { walls: [pad], sensor };
    }

    const leftWall = Bodies.rectangle(
      cup.x + wt / 2,
      cup.y + cup.height / 2,
      wt,
      cup.height,
      {
        isStatic: true,
        label: 'cup-wall-left',
        friction: PhysicsConfig.cupWallFriction,
        restitution: 0.18,
      }
    );

    const rightWall = Bodies.rectangle(
      cup.x + cup.width - wt / 2,
      cup.y + cup.height / 2,
      wt,
      cup.height,
      {
        isStatic: true,
        label: 'cup-wall-right',
        friction: PhysicsConfig.cupWallFriction,
        restitution: 0.18,
      }
    );

    const bottomWall = Bodies.rectangle(
      cup.x + cup.width / 2,
      cup.y + cup.height - wt / 2,
      cup.width,
      wt,
      {
        isStatic: true,
        label: 'cup-wall-bottom',
        friction: PhysicsConfig.cupWallFriction,
        restitution: 0.15,
      }
    );

    const sensorW = Math.max(12, cup.width - wt * 2 - 4);
    const sensorH = Math.max(12, cup.height - wt - 10);
    const sensor = Bodies.rectangle(
      cup.x + cup.width / 2,
      cup.y + 8 + sensorH / 2,
      sensorW,
      sensorH,
      {
        isStatic: true,
        isSensor: true,
        label: 'cup-sensor',
      }
    );

    return { walls: [leftWall, rightWall, bottomWall], sensor };
  }

  setTimeScale(scale: number): void {
    this.engine.timing.timeScale = Math.max(0.15, Math.min(1, scale));
  }

  getTimeScale(): number {
    return this.engine.timing.timeScale;
  }

  getBallPosition(): LogicalPoint {
    return { x: this.ball.position.x, y: this.ball.position.y };
  }

  getBallVelocity(): LogicalPoint {
    return { x: this.ball.velocity.x, y: this.ball.velocity.y };
  }

  getBallSpeed(): number {
    return Math.hypot(this.ball.velocity.x, this.ball.velocity.y);
  }

  /** Copy of the flat ghost trail [x0,y0,x1,y1,...] for persistence/rendering. */
  getGhostFlatPoints(): number[] {
    return this.ghostFlat.slice();
  }

  /** Clears the trajectory buffer (Spec 3.4 lifecycle). */
  clearGhost(): void {
    this.ghostFlat = [];
    this.ghostSampleCounter = 0;
  }

  /**
   * Spec 3.2 recording: one sample per 3 physics frames while moving faster
   * than 0.5 units/step, discarding points closer than 6 units, capped at 200.
   */
  private recordGhostPoint(): void {
    const { x, y } = this.ball.position;
    const flat = this.ghostFlat;
    if (flat.length >= 2) {
      const lastX = flat[flat.length - 2];
      const lastY = flat[flat.length - 1];
      if (Math.hypot(x - lastX, y - lastY) < PhysicsConfig.ghostMinPointDistance) {
        return;
      }
    }
    flat.push(Math.round(x * 10) / 10, Math.round(y * 10) / 10);
    if (flat.length > PhysicsConfig.ghostMaxPoints * 2) {
      flat.splice(0, flat.length - PhysicsConfig.ghostMaxPoints * 2);
    }
  }

  /** Advances the ghost recorder after a physics substep. */
  private tickGhostRecorder(): void {
    this.ghostSampleCounter += 1;
    if (this.ghostSampleCounter < PhysicsConfig.ghostSampleFrames) return;
    this.ghostSampleCounter = 0;
    if (this.getBallSpeed() > PhysicsConfig.ghostMinBallSpeed) {
      this.recordGhostPoint();
    }
  }

  /** Safety clamp so high-energy trajectories can never tunnel 18-unit platforms. */
  private clampBallSpeed(): void {
    const speed = Math.hypot(this.ball.velocity.x, this.ball.velocity.y);
    const maxSpeed = 20;
    if (speed > maxSpeed) {
      Body.setVelocity(this.ball, {
        x: (this.ball.velocity.x / speed) * maxSpeed,
        y: (this.ball.velocity.y / speed) * maxSpeed,
      });
    }
  }

  getSpinnerAngles(): number[] {
    return this.spinnerBodies.map((s) => s.body.angle);
  }

  getMoverPositions(): LogicalPoint[] {
    return this.moverBodies.map((m) => ({
      x: m.body.position.x - m.spec.width / 2,
      y: m.body.position.y - m.spec.height / 2,
    }));
  }

  canAddStroke(): boolean {
    return this.dynamicStrokes.length < PhysicsConfig.maxActiveDynamicStrokes;
  }

  /**
   * Builds a dynamic compound rigid body from simplified capsule segments
   * and adds it live to the Matter.js world without pausing simulation.
   */
  addDynamicStroke(
    id: string,
    originalPoints: readonly LogicalPoint[],
    physicsPoints: readonly LogicalPoint[],
    length: number,
    options: { anchored?: boolean } = {}
  ): DynamicStrokeEntity | null {
    if (physicsPoints.length < 2 || !this.canAddStroke()) {
      return null;
    }

    const thickness = PhysicsConfig.drawingThickness;
    const radius = thickness / 2;
    const parts: Matter.Body[] = [];

    for (let i = 1; i < physicsPoints.length; i += 1) {
      const a = physicsPoints[i - 1];
      const b = physicsPoints[i];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const segLen = Math.hypot(dx, dy);
      if (segLen < 0.5) continue;

      const midX = (a.x + b.x) / 2;
      const midY = (a.y + b.y) / 2;
      const angle = Math.atan2(dy, dx);

      parts.push(
        Bodies.rectangle(midX, midY, segLen, thickness, {
          angle,
          friction: PhysicsConfig.strokeFriction,
          restitution: PhysicsConfig.strokeRestitution,
          density: PhysicsConfig.strokeDensity,
          slop: 0.01,
        })
      );

      parts.push(
        Bodies.circle(a.x, a.y, radius, {
          friction: PhysicsConfig.strokeFriction,
          restitution: PhysicsConfig.strokeRestitution,
          density: PhysicsConfig.strokeDensity,
          slop: 0.01,
        })
      );
    }

    const tail = physicsPoints[physicsPoints.length - 1];
    parts.push(
      Bodies.circle(tail.x, tail.y, radius, {
        friction: PhysicsConfig.strokeFriction,
        restitution: PhysicsConfig.strokeRestitution,
        density: PhysicsConfig.strokeDensity,
        slop: 0.01,
      })
    );

    if (parts.length === 0) {
      return null;
    }

    const compoundBody = Body.create({
      parts,
      isStatic: options.anchored === true,
      label: `stroke:${id}`,
      density: PhysicsConfig.strokeDensity,
      friction: PhysicsConfig.strokeFriction,
      frictionAir: PhysicsConfig.strokeFrictionAir,
      restitution: PhysicsConfig.strokeRestitution,
    });

    const anchorX = compoundBody.position.x;
    const anchorY = compoundBody.position.y;
    const localPoints = originalPoints.map((pt) => ({
      x: pt.x - anchorX,
      y: pt.y - anchorY,
    }));

    Composite.add(this.engine.world, compoundBody);

    const entity: DynamicStrokeEntity = {
      id,
      body: compoundBody,
      length,
      anchored: options.anchored === true,
      localPoints,
    };
    this.dynamicStrokes.push(entity);
    return entity;
  }

  /**
   * Safely removes only the most recently created player stroke without
   * rewinding the ball or restarting physics.
   */
  undoLastStroke(): DynamicStrokeEntity | null {
    const removed = this.dynamicStrokes.pop();
    if (!removed) return null;

    Composite.remove(this.engine.world, removed.body);
    return removed;
  }

  private applyDeterministicWorldActuators(scaledDtMs: number): void {
    const tSec = this.simElapsedMs / 1000;

    // 1. Kinematic deterministic spinners
    for (const s of this.spinnerBodies) {
      const nextAngle =
        ((s.spec.initialAngleDeg ?? 0) * Math.PI) / 180 +
        s.spec.speedRadPerSec * tSec;
      Body.setAngularVelocity(s.body, (s.spec.speedRadPerSec * scaledDtMs) / 1000);
      Body.setAngle(s.body, nextAngle);
    }

    // 2. Kinematic deterministic moving platforms
    for (const m of this.moverBodies) {
      const phase = (m.spec.phaseRad ?? 0) + m.spec.speedRadPerSec * tSec;
      const offset = Math.sin(phase);
      const nextX = m.cx0 + m.spec.dx * offset;
      const nextY = m.cy0 + m.spec.dy * offset;
      Body.setVelocity(m.body, {
        x: nextX - m.body.position.x,
        y: nextY - m.body.position.y,
      });
      Body.setPosition(m.body, { x: nextX, y: nextY });
    }

    const bx = this.ball.position.x;
    const by = this.ball.position.y;
    const unitScale =
      PhysicsConfig.gravityY * PhysicsConfig.gravityScale * this.ball.mass;
    const inside = (x: number, y: number, w: number, h: number) =>
      bx >= x && bx <= x + w && by >= y && by <= y + h;

    // 3. Wind / Updraft force zones (scaled relative to gravity * mass)
    for (const z of this.level.windZones ?? []) {
      if (inside(z.x, z.y, z.width, z.height)) {
        Body.applyForce(this.ball, this.ball.position, {
          x: z.forceX * unitScale,
          y: z.forceY * unitScale,
        });
      }
    }

    // 4. Gravity modulation zones. Matter always applies baseline gravity, so
    //    only the *delta* required to reach the zone multiplier is added.
    for (const z of this.level.gravityZones ?? []) {
      if (inside(z.x, z.y, z.width, z.height)) {
        Body.applyForce(this.ball, this.ball.position, {
          x: 0,
          y: (z.gravityScale - 1) * unitScale,
        });
      }
    }
  }

  /**
   * Advances simulation using a deterministic 60 Hz fixed-timestep accumulator.
   */
  step(frameDeltaMs: number): PhysicsStepReport {
    if (this.terminalState !== 'none') {
      return this.buildTerminalReport();
    }

    const clampedDelta = Math.min(
      Math.max(0, frameDeltaMs),
      PhysicsConfig.maxFrameDeltaMs
    );
    this.accumulatorMs += clampedDelta;
    this.maxImpactThisFrame = 0;

    let substeps = 0;
    const dt = PhysicsConfig.fixedTimestepMs;
    let frameBumperHitId: string | null = null;
    const isGoalTarget = this.level.targetCup.style === 'goal';

    while (
      this.accumulatorMs >= dt &&
      substeps < PhysicsConfig.maxSubstepsPerFrame
    ) {
      const timeScale = this.engine.timing.timeScale;
      const scaledDt = dt * timeScale;
      this.simElapsedMs += scaledDt;

      this.applyDeterministicWorldActuators(scaledDt);
      Engine.update(this.engine, dt);
      this.clampBallSpeed();
      this.tickGhostRecorder();

      if (this.pendingBumperBoostId) {
        const hitId = this.pendingBumperBoostId;
        this.pendingBumperBoostId = null;
        frameBumperHitId = hitId;
        const entry = this.bumperBodies.find((b) => b.spec.id === hitId);
        if (entry) {
          const dx = this.ball.position.x - entry.body.position.x;
          const dy = this.ball.position.y - entry.body.position.y;
          const len = Math.hypot(dx, dy) || 1;
          const boost = entry.spec.boostSpeed ?? PhysicsConfig.defaultBumperBoostSpeed;
          Body.setVelocity(this.ball, {
            x: (dx / len) * boost,
            y: (dy / len) * boost,
          });
        }
      }

      this.accumulatorMs -= dt;
      substeps += 1;

      if (this.failedByHazard) {
        this.terminalState = 'failed';
        this.failedByBounds = false;
        return this.buildTerminalReport(frameBumperHitId);
      }

      const inCup = Collision.collides(this.ball, this.cupSensor) !== null;
      if (inCup) {
        this.dwellMs += dt;
        this.inactivityMs = 0;
        const requiredDwell = isGoalTarget ? dt : PhysicsConfig.targetStabilityDurationMs;
        if (this.dwellMs >= requiredDwell) {
          this.terminalState = 'completed';
          // Spec 3.4: a successful run destroys the ghost buffer.
          this.clearGhost();
          return this.buildTerminalReport(frameBumperHitId);
        }
      } else {
        this.dwellMs = 0;
      }

      if (this.isBallOutOfBounds()) {
        this.terminalState = 'failed';
        this.failedByBounds = true;
        this.recordGhostPoint();
        return this.buildTerminalReport(frameBumperHitId);
      }

      const speed = Math.hypot(this.ball.velocity.x, this.ball.velocity.y);
      if (!inCup && speed < PhysicsConfig.inactivitySpeedThreshold) {
        this.inactivityMs += scaledDt;
      } else {
        this.inactivityMs = 0;
      }
    }

    return {
      status: 'running',
      dwellMs: this.dwellMs,
      showInactivityHint: this.inactivityMs >= PhysicsConfig.inactivitySuggestionMs,
      collisionImpactSpeed: this.maxImpactThisFrame,
      ballVelocity: { x: this.ball.velocity.x, y: this.ball.velocity.y },
      ballSpeed: this.getBallSpeed(),
      lastNonTargetCollisionMsAgo: Math.max(
        0,
        this.simElapsedMs - this.lastNonTargetCollisionAtMs
      ),
      failedByHazard: this.failedByHazard,
      failedByBounds: false,
      bumperHitId: frameBumperHitId,
      ghostPointCount: this.ghostFlat.length,
    };
  }

  private buildTerminalReport(bumperHitId: string | null = null): PhysicsStepReport {
    return {
      status: this.terminalState === 'none' ? 'running' : this.terminalState,
      dwellMs: this.dwellMs,
      showInactivityHint: false,
      collisionImpactSpeed:
        this.terminalState === 'failed' ? Math.max(this.maxImpactThisFrame, 3) : 0,
      ballVelocity: { x: this.ball.velocity.x, y: this.ball.velocity.y },
      ballSpeed: this.getBallSpeed(),
      lastNonTargetCollisionMsAgo: Math.max(
        0,
        this.simElapsedMs - this.lastNonTargetCollisionAtMs
      ),
      failedByHazard: this.failedByHazard,
      failedByBounds: this.failedByBounds,
      bumperHitId,
      ghostPointCount: this.ghostFlat.length,
    };
  }

  private isBallOutOfBounds(): boolean {
    const margin = PhysicsConfig.outOfBoundsMargin;
    const { x, y } = this.ball.position;
    return (
      x < -margin ||
      x > LOGICAL_PLAYFIELD.width + margin ||
      y < -margin ||
      y > LOGICAL_PLAYFIELD.height + margin
    );
  }

  /** Resets the entire level world—ball, dynamic strokes, actuators, timers, and state. */
  reset(): void {
    for (const stroke of this.dynamicStrokes) {
      Composite.remove(this.engine.world, stroke.body);
    }
    this.dynamicStrokes = [];
    this.accumulatorMs = 0;
    this.dwellMs = 0;
    this.inactivityMs = 0;
    this.simElapsedMs = 0;
    this.lastNonTargetCollisionAtMs = -9999;
    this.pendingBumperBoostId = null;
    this.terminalState = 'none';
    this.failedByHazard = false;
    this.failedByBounds = false;
    this.maxImpactThisFrame = 0;
    this.engine.timing.timeScale = 1;

    for (const s of this.spinnerBodies) {
      const initRad = ((s.spec.initialAngleDeg ?? 0) * Math.PI) / 180;
      Body.setAngularVelocity(s.body, 0);
      Body.setAngle(s.body, initRad);
    }

    for (const m of this.moverBodies) {
      const s = Math.sin(m.spec.phaseRad ?? 0);
      Body.setVelocity(m.body, { x: 0, y: 0 });
      Body.setPosition(m.body, {
        x: m.cx0 + m.spec.dx * s,
        y: m.cy0 + m.spec.dy * s,
      });
    }

    Body.setPosition(this.ball, {
      x: this.level.ballSpawn.x,
      y: this.level.ballSpawn.y,
    });
    Body.setVelocity(this.ball, { x: 0, y: 0 });
    Body.setAngularVelocity(this.ball, 0);
    Body.setAngle(this.ball, 0);
  }

  destroy(): void {
    Matter.Events.off(this.engine, 'collisionStart', this.collisionHandler);
    Composite.clear(this.engine.world, false);
    Engine.clear(this.engine);
    this.dynamicStrokes = [];
    this.ghostFlat = [];
  }
}
