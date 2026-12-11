import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { VERIFIED_LEVEL_SOLUTIONS } from './levelSolutions.mjs';

const require = createRequire(import.meta.url);
const { PhysicsConfig } = require('../.tmp-test-build/src/constants/physics.js');
const { LOGICAL_PLAYFIELD } = require('../.tmp-test-build/src/constants/playfield.js');
const { ALL_LEVELS } = require('../.tmp-test-build/src/levels/index.js');
const {
  DrawDashPhysicsWorld,
  doesStrokePenetrateEnvironment,
  prepareStroke,
} = require('../.tmp-test-build/src/physics/index.js');

function simulateAttempt(level, strokeList, maxSteps = 960) {
  const world = new DrawDashPhysicsWorld(level);
  let totalInk = 0;

  for (let i = 0; i < strokeList.length; i += 1) {
    const raw = strokeList[i];
    const prepared = prepareStroke(raw);
    if (!prepared.valid) {
      world.destroy();
      return { solved: false, reason: 'too_short' };
    }
    if (doesStrokePenetrateEnvironment(prepared.originalPoints, world.getBallPosition(), level)) {
      world.destroy();
      return { solved: false, reason: 'penetration' };
    }
    const entity = world.addDynamicStroke(
      `sol-${i}`,
      prepared.originalPoints,
      prepared.physicsPoints,
      prepared.length
    );
    if (!entity) {
      world.destroy();
      return { solved: false, reason: 'add_failed' };
    }
    totalInk += entity.length;
  }

  for (let step = 0; step < maxSteps; step += 1) {
    const report = world.step(PhysicsConfig.fixedTimestepMs);
    if (report.status === 'completed') {
      world.destroy();
      return { solved: true, totalInk, steps: step + 1 };
    }
    if (report.status === 'failed') {
      world.destroy();
      return { solved: false, reason: 'oob' };
    }
  }

  world.destroy();
  return { solved: false, reason: 'timeout' };
}

test('all 60 levels exist with valid world assignments, bounds, and ink thresholds', () => {
  assert.equal(ALL_LEVELS.length, 60);

  const seenIds = new Set();
  for (let i = 0; i < 60; i += 1) {
    const level = ALL_LEVELS[i];
    const expectedId = i + 1;
    assert.equal(level.id, expectedId, `Expected level ID ${expectedId}`);
    assert.equal(seenIds.has(level.id), false, `Duplicate level ID ${level.id}`);
    seenIds.add(level.id);

    const expectedWorld = expectedId <= 20 ? 1 : expectedId <= 40 ? 2 : 3;
    assert.equal(level.worldId, expectedWorld, `Wrong worldId on level ${level.id}`);

    assert.ok(
      level.ballSpawn.x >= 20 && level.ballSpawn.x <= LOGICAL_PLAYFIELD.width - 20,
      `Level ${level.id} ballSpawn.x out of safe margin`
    );
    assert.ok(
      level.ballSpawn.y >= 20 && level.ballSpawn.y <= LOGICAL_PLAYFIELD.height - 120,
      `Level ${level.id} ballSpawn.y out of safe margin`
    );

    const cup = level.targetCup;
    assert.ok(cup.x >= 0 && cup.x + cup.width <= LOGICAL_PLAYFIELD.width);
    assert.ok(cup.y >= 0 && cup.y + cup.height <= LOGICAL_PLAYFIELD.height);
    assert.ok(
      cup.width - cup.wallThickness * 2 >= PhysicsConfig.ballRadius * 2 + 16,
      `Level ${level.id} cup opening too narrow`
    );

    for (const p of level.platforms) {
      assert.ok(p.x >= 0 && p.x + p.width <= LOGICAL_PLAYFIELD.width + 1);
      assert.ok(p.y >= 0 && p.y + p.height <= LOGICAL_PLAYFIELD.height + 1);
    }

    const spawnSegment = [
      { x: level.ballSpawn.x - 1, y: level.ballSpawn.y },
      { x: level.ballSpawn.x + 1, y: level.ballSpawn.y },
    ];
    assert.equal(
      doesStrokePenetrateEnvironment(spawnSegment, { x: -500, y: -500 }, level),
      false,
      `Level ${level.id} ballSpawn overlaps static obstacle or cup`
    );

    assert.ok(level.inkThresholds.threeStarMaxLength > 0);
    assert.ok(
      level.inkThresholds.threeStarMaxLength < level.inkThresholds.twoStarMaxLength
    );
    assert.ok(
      level.inkThresholds.threeStarMaxStrokes >= 1 &&
        level.inkThresholds.threeStarMaxStrokes <= level.inkThresholds.twoStarMaxStrokes
    );
  }
});

test('no level auto-solves with 0 strokes', () => {
  const autoSolved = [];
  for (const level of ALL_LEVELS) {
    const res = simulateAttempt(level, [], 600);
    if (res.solved) {
      autoSolved.push(level.id);
    }
  }
  assert.deepEqual(
    autoSolved,
    [],
    `Levels auto-solved with 0 player strokes: ${autoSolved.join(', ')}`
  );
});

test('all 60 levels solve deterministically in Matter.js with valid non-penetrating dynamic strokes', () => {
  const failures = [];

  for (const level of ALL_LEVELS) {
    const strokes = VERIFIED_LEVEL_SOLUTIONS[level.id];
    assert.ok(
      Array.isArray(strokes) && strokes.length > 0,
      `Missing reference solution for level ${level.id}`
    );
    const result = simulateAttempt(level, strokes);
    if (!result.solved) {
      failures.push({ id: level.id, reason: result.reason });
    }
  }

  assert.deepEqual(failures, [], `Unsolved levels: ${JSON.stringify(failures)}`);
});
