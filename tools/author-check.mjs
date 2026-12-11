import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { buildPhysicsBundle, cleanup } from './build-physics-bundle.mjs';

/**
 * Author-time validation for a level draft.
 *
 *   node tools/author-check.mjs '<level json>' '<solutions json>'
 *
 * Drop a single LevelDefinition plus its candidate strokes in and it reports
 * validity, penetration, anchor state, and the full simulation outcome. Used
 * while hand-designing the 60-level campaign so nothing ships unproven.
 */
const require = createRequire(import.meta.url);
const { outDir, preloadPath } = buildPhysicsBundle();
require(preloadPath);

const { PhysicsConfig } = require(path.join(outDir, 'src/constants/physics.js'));
const {
  DrawDashPhysicsWorld,
  classifyStrokeSupport,
  doesStrokePenetrateEnvironment,
  prepareStroke,
} = require(path.join(outDir, 'src/physics/index.js'));

const level = JSON.parse(process.argv[2] ?? '{}');
const solutionSets = JSON.parse(process.argv[3] ?? '[]');

for (let s = 0; s < solutionSets.length; s += 1) {
  const strokes = solutionSets[s];
  const world = new DrawDashPhysicsWorld(level);
  let ok = true;
  const details = [];
  for (let i = 0; i < strokes.length; i += 1) {
    const prepared = prepareStroke(strokes[i]);
    if (!prepared.valid) {
      details.push(`stroke ${i}: too_short`);
      ok = false;
      break;
    }
    const penetration = doesStrokePenetrateEnvironment(
      prepared.originalPoints,
      world.getBallPosition(),
      level
    );
    const support = classifyStrokeSupport(level, prepared.originalPoints);
    if (penetration) {
      details.push(`stroke ${i}: penetration`);
      ok = false;
      break;
    }
    world.addDynamicStroke(
      `s-${i}`,
      prepared.originalPoints,
      prepared.physicsPoints,
      prepared.length,
      { anchored: support.anchored }
    );
    details.push(
      `stroke ${i}: len=${prepared.length.toFixed(0)} anchor=${support.anchored} support=${support.supportedRatio.toFixed(2)}`
    );
  }
  if (!ok) {
    console.log(`solution ${s}: INVALID ${details.join(' | ')}`);
    world.destroy();
    continue;
  }
  let status = 'running';
  let steps = 0;
  let path = [];
  for (; steps < 1000; steps += 1) {
    const report = world.step(PhysicsConfig.fixedTimestepMs);
    if (steps % 10 === 0) path.push({ x: world.getBallPosition().x, y: world.getBallPosition().y });
    if (report.status !== 'running') {
      status = `${report.status}${report.failedByHazard ? '(hazard)' : report.failedByBounds ? '(bounds)' : ''}`;
      break;
    }
  }
  console.log(`solution ${s}: ${status} steps=${steps} :: ${details.join(' | ')}`);
  if (status !== 'completed') {
    console.log('  path:', path.slice(-12).map((p) => `${p.x.toFixed(0)},${p.y.toFixed(0)}`).join(' '));
  }
  world.destroy();
}

cleanup(outDir);
