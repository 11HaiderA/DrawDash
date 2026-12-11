import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);
const { PhysicsConfig } = require('../.tmp-test-build/src/constants/physics.js');
const { getLevelPreview } = require('../.tmp-test-build/src/constants/worlds.js');
const {
  DrawDashPhysicsWorld,
  doesStrokePenetrateEnvironment,
  prepareStroke,
} = require('../.tmp-test-build/src/physics/index.js');

const UNIT_TEST_LEVEL = {
  id: 1,
  worldId: 1,
  title: 'Unit Fixture',
  ballSpawn: { x: 88, y: 150 },
  targetCup: { x: 264, y: 500, width: 92, height: 64, wallThickness: 10 },
  platforms: [
    { id: 'u-a', x: 36, y: 215, width: 120, height: 18, angleDeg: 0 },
    { id: 'u-b', x: 244, y: 564, width: 132, height: 18, angleDeg: 0 },
  ],
  inkThresholds: {
    threeStarMaxLength: 240,
    twoStarMaxLength: 400,
    threeStarMaxStrokes: 1,
    twoStarMaxStrokes: 3,
  },
};

test('fixed-timestep simulation is deterministic across 60Hz, 120Hz, and 30Hz deltas', () => {
  const level = UNIT_TEST_LEVEL;
  const world60 = new DrawDashPhysicsWorld(level);
  const world120 = new DrawDashPhysicsWorld(level);
  const world30 = new DrawDashPhysicsWorld(level);

  for (let i = 0; i < 60; i += 1) {
    world60.step(1000 / 60);
  }
  for (let i = 0; i < 120; i += 1) {
    world120.step(1000 / 120);
  }
  for (let i = 0; i < 30; i += 1) {
    world30.step(1000 / 30);
  }

  const p60 = world60.getBallPosition();
  const p120 = world120.getBallPosition();
  const p30 = world30.getBallPosition();

  assert.ok(Math.abs(p60.x - p120.x) < 1e-6);
  assert.ok(Math.abs(p60.y - p120.y) < 1e-6);
  assert.ok(Math.abs(p60.x - p30.x) < 1e-6);
  assert.ok(Math.abs(p60.y - p30.y) < 1e-6);

  world60.destroy();
  world120.destroy();
  world30.destroy();
});

test('dynamic player strokes respond to gravity when unsupported', () => {
  const level = getLevelPreview(1);
  const world = new DrawDashPhysicsWorld(level);

  const raw = [
    { x: 180, y: 120 },
    { x: 260, y: 150 },
  ];
  const prepared = prepareStroke(raw);
  assert.equal(prepared.valid, true);

  const entity = world.addDynamicStroke(
    's1',
    prepared.originalPoints,
    prepared.physicsPoints,
    prepared.length
  );
  assert.ok(entity);
  const startY = entity.body.position.y;

  for (let i = 0; i < 30; i += 1) {
    world.step(PhysicsConfig.fixedTimestepMs);
  }

  assert.ok(entity.body.position.y > startY, 'dynamic stroke should fall under gravity');
  world.destroy();
});

test('platform and cup surface contact tolerances allow bracing and reject interior penetration', () => {
  const level = UNIT_TEST_LEVEL;

  const surfaceTouch = [
    { x: 60, y: 218 },
    { x: 150, y: 218 },
  ];
  assert.equal(
    doesStrokePenetrateEnvironment(surfaceTouch, level.ballSpawn, level),
    false,
    'intentional contact within 6 units of platform surface should be allowed'
  );

  const deepPenetration = [
    { x: 60, y: 224 },
    { x: 150, y: 224 },
  ];
  assert.equal(
    doesStrokePenetrateEnvironment(deepPenetration, level.ballSpawn, level),
    true,
    'deep penetration inside teal platform must be rejected'
  );

  const cupRimTouch = [
    { x: level.targetCup.x - 25, y: level.targetCup.y - 10 },
    { x: level.targetCup.x + 2, y: level.targetCup.y + 2 },
  ];
  assert.equal(
    doesStrokePenetrateEnvironment(cupRimTouch, level.ballSpawn, level),
    false,
    'bracing a stroke slightly onto the pink cup outer rim should be allowed'
  );

  const ballPenetration = [
    { x: level.ballSpawn.x - 10, y: level.ballSpawn.y },
    { x: level.ballSpawn.x + 10, y: level.ballSpawn.y },
  ];
  assert.equal(
    doesStrokePenetrateEnvironment(ballPenetration, level.ballSpawn, level),
    true,
    'penetration through live ball must be rejected'
  );

  const cupPenetration = [
    { x: level.targetCup.x + 25, y: level.targetCup.y + 25 },
    { x: level.targetCup.x + 65, y: level.targetCup.y + 25 },
  ];
  assert.equal(
    doesStrokePenetrateEnvironment(cupPenetration, level.ballSpawn, level),
    true,
    'penetration inside pink target cup interior must be rejected'
  );
});

test('prepareStroke preserves original drawing coordinates untouched', () => {
  const raw = [
    { x: 10, y: 20 },
    { x: 12, y: 21 },
    { x: 40, y: 65 },
    { x: 95, y: 120 },
  ];
  const prepared = prepareStroke(raw);
  assert.equal(prepared.valid, true);
  assert.deepEqual(prepared.originalPoints, raw);
});

test('target cup requires ~400 ms continuous dwell before completing', () => {
  const level = getLevelPreview(1);
  const cupCenterLevel = {
    ...level,
    ballSpawn: {
      x: level.targetCup.x + level.targetCup.width / 2,
      y: level.targetCup.y + 20,
    },
  };
  const world = new DrawDashPhysicsWorld(cupCenterLevel);

  let completedAtMs = -1;
  let elapsed = 0;
  for (let i = 0; i < 60; i += 1) {
    const dt = PhysicsConfig.fixedTimestepMs;
    elapsed += dt;
    const report = world.step(dt);
    if (report.status === 'completed') {
      completedAtMs = elapsed;
      break;
    }
  }

  assert.ok(
    completedAtMs >= PhysicsConfig.targetStabilityDurationMs - 1,
    `expected completion after >= 400ms dwell, got ${completedAtMs}ms`
  );
  world.destroy();
});

test('undo removes latest stroke without rewinding the ball, and reset clears all', () => {
  const level = getLevelPreview(1);
  const world = new DrawDashPhysicsWorld(level);

  const s1 = prepareStroke([
    { x: 180, y: 100 },
    { x: 240, y: 100 },
  ]);
  const s2 = prepareStroke([
    { x: 180, y: 140 },
    { x: 240, y: 140 },
  ]);
  assert.equal(s1.valid && s2.valid, true);

  world.addDynamicStroke('s1', s1.originalPoints, s1.physicsPoints, s1.length);
  world.addDynamicStroke('s2', s2.originalPoints, s2.physicsPoints, s2.length);

  for (let i = 0; i < 20; i += 1) {
    world.step(PhysicsConfig.fixedTimestepMs);
  }
  const ballBeforeUndo = world.getBallPosition();

  const removed = world.undoLastStroke();
  assert.equal(removed?.id, 's2');
  assert.equal(world.dynamicStrokes.length, 1);

  const ballAfterUndo = world.getBallPosition();
  assert.deepEqual(ballAfterUndo, ballBeforeUndo, 'Undo must not rewind the ball');

  world.reset();
  assert.equal(world.dynamicStrokes.length, 0);
  assert.deepEqual(world.getBallPosition(), level.ballSpawn);
  world.destroy();
});

test('out-of-bounds triggers fail while stationary ball shows 8s inactivity hint without auto-failing', () => {
  const level = UNIT_TEST_LEVEL;
  const world = new DrawDashPhysicsWorld(level);

  let sawHint = false;
  let status = 'running';
  const totalSteps = Math.ceil(
    (PhysicsConfig.inactivitySuggestionMs + 1000) / PhysicsConfig.fixedTimestepMs
  );
  for (let i = 0; i < totalSteps; i += 1) {
    const report = world.step(PhysicsConfig.fixedTimestepMs);
    status = report.status;
    if (report.showInactivityHint) {
      sawHint = true;
    }
  }
  assert.equal(status, 'running', 'stationary ball must never auto-fail');
  assert.equal(sawHint, true, 'should surface gentle restart suggestion after ~8 seconds');
  world.destroy();

  const oobLevel = {
    ...level,
    ballSpawn: { x: 200, y: 690 },
  };
  const oobWorld = new DrawDashPhysicsWorld(oobLevel);
  let failed = false;
  for (let i = 0; i < 120; i += 1) {
    const report = oobWorld.step(PhysicsConfig.fixedTimestepMs);
    if (report.status === 'failed') {
      failed = true;
      break;
    }
  }
  assert.equal(failed, true, 'ball falling past 150-unit OOB margin must fail');
  oobWorld.destroy();
});
