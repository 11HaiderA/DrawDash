import { createRequire } from 'node:module';
import path from 'node:path';
import { buildPhysicsBundle, cleanup } from './build-physics-bundle.mjs';

/**
 * Verifies every stored reference solution against the *current* level files
 * and physics tuning. Run after editing levels:
 *   node tools/verify-solutions.mjs
 */
const require = createRequire(import.meta.url);
const { outDir, preloadPath } = buildPhysicsBundle();
require(preloadPath);

const { ALL_LEVELS } = require(path.join(outDir, 'src/levels/index.js'));
const { getReferenceSolution } = require(path.join(outDir, 'src/levels/solutions/index.js'));
const { PhysicsConfig } = require(path.join(outDir, 'src/constants/physics.js'));
const {
  DrawDashPhysicsWorld,
  classifyStrokeSupport,
  doesStrokePenetrateEnvironment,
  prepareStroke,
} = require(path.join(outDir, 'src/physics/index.js'));

function simulate(level, strokes, maxSteps = 1000) {
  const world = new DrawDashPhysicsWorld(level);
  for (let i = 0; i < strokes.length; i += 1) {
    const prepared = prepareStroke(strokes[i]);
    if (!prepared.valid) return { solved: false, reason: 'too_short' };
    if (doesStrokePenetrateEnvironment(prepared.originalPoints, world.getBallPosition(), level)) {
      world.destroy();
      return { solved: false, reason: 'penetration' };
    }
    const entity = world.addDynamicStroke(
      `s-${i}`,
      prepared.originalPoints,
      prepared.physicsPoints,
      prepared.length,
      { anchored: classifyStrokeSupport(level, prepared.originalPoints).anchored }
    );
    if (!entity) {
      world.destroy();
      return { solved: false, reason: 'add_failed' };
    }
  }
  for (let step = 0; step < maxSteps; step += 1) {
    const report = world.step(PhysicsConfig.fixedTimestepMs);
    if (report.status === 'completed') {
      world.destroy();
      return { solved: true, steps: step + 1 };
    }
    if (report.status === 'failed') {
      world.destroy();
      return { solved: false, reason: report.failedByHazard ? 'hazard' : 'bounds', steps: step + 1 };
    }
  }
  world.destroy();
  return { solved: false, reason: 'timeout' };
}

const results = [];
for (const level of ALL_LEVELS) {
  const strokes = getReferenceSolution(level.id);
  if (!strokes) {
    results.push({ id: level.id, solved: false, reason: 'missing' });
    continue;
  }
  const res = simulate(level, strokes);
  results.push({ id: level.id, ...res });
}

const failed = results.filter((r) => !r.solved);
for (const r of results) {
  if (!r.solved) console.log(`L${String(r.id).padStart(2)} FAILED  ${r.reason}`);
}
console.log(`\n${results.length - failed.length}/${results.length} reference solutions verified`);
cleanup(outDir);
process.exitCode = failed.length === 0 ? 0 : 1;
