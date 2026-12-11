import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { buildPhysicsBundle, cleanup } from './build-physics-bundle.mjs';

/**
 * Interactive authoring playground.
 *
 *   node tools/author-playground.mjs
 *
 * Reads `.author/level.json` and `.author/solution.json`, then reports:
 *   - free-run trajectory (no ink) so you can see where the ball goes
 *   - each stroke's validity / penetration / support ratio (anchor state)
 *   - the full simulated outcome with per-frame ball samples near the cup
 *   - the "bounce point": where the ball first leaves the stroke
 *
 * Iterate on the JSON files and re-run; nothing else in the repo is touched.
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

const levelPath = process.argv[2] ?? '.author/level.json';
const solutionPath = process.argv[3] ?? '.author/solution.json';

const level = JSON.parse(fs.readFileSync(levelPath, 'utf8'));
const solutionSets = fs.existsSync(solutionPath)
  ? JSON.parse(fs.readFileSync(solutionPath, 'utf8'))
  : [];

function trace(level, strokes, steps = 900) {
  const world = new DrawDashPhysicsWorld(level);
  const report = [];
  for (let i = 0; i < strokes.length; i += 1) {
    const prepared = prepareStroke(strokes[i]);
    if (!prepared.valid) {
      world.destroy();
      return { ok: false, msg: `stroke ${i}: too_short` };
    }
    if (doesStrokePenetrateEnvironment(prepared.originalPoints, world.getBallPosition(), level)) {
      world.destroy();
      return { ok: false, msg: `stroke ${i}: penetration` };
    }
    const support = classifyStrokeSupport(level, prepared.originalPoints);
    const entity = world.addDynamicStroke(
      `s-${i}`,
      prepared.originalPoints,
      prepared.physicsPoints,
      prepared.length,
      { anchored: support.anchored }
    );
    report.push(
      `stroke ${i}: len=${prepared.length.toFixed(0)} bytes=${prepared.physicsPoints.length} anchor=${support.anchored} support=${support.supportedRatio.toFixed(2)}`
    );
  }
  let status = 'running';
  let stepsRun = 0;
  const samples = [];
  for (; stepsRun < steps; stepsRun += 1) {
    const r = world.step(PhysicsConfig.fixedTimestepMs);
    samples.push({ i: stepsRun, x: world.getBallPosition().x, y: world.getBallPosition().y, vx: r.ballVelocity.x, vy: r.ballVelocity.y });
    if (r.status !== 'running') {
      status = `${r.status}${r.failedByHazard ? '(hazard)' : ''}${r.failedByBounds ? '(bounds)' : ''}`;
      break;
    }
  }
  world.destroy();
  return { ok: true, report, status, stepsRun, samples };
}

// free run
const free = trace(level, [], 900);
console.log('--- free trajectory (no ink) ---', free.ok ? free.status : free.msg);
const freeSamples = free.samples ?? [];
for (let i = 0; i < freeSamples.length; i += 15) {
  const s = freeSamples[i];
  console.log(`  ${String(s.i).padStart(3)} x=${s.x.toFixed(1)} y=${s.y.toFixed(1)} v=(${s.vx.toFixed(2)},${s.vy.toFixed(2)})`);
}

for (let i = 0; i < solutionSets.length; i += 1) {
  const res = trace(level, solutionSets[i]);
  if (!res.ok) {
    console.log(`--- solution ${i}: ${res.msg}`);
    continue;
  }
  console.log(`--- solution ${i}: ${res.status} @ ${res.stepsRun} steps`);
  for (const line of res.report) console.log('  ' + line);
  const n = res.samples.length;
  for (let k = 0; k < n; k += 10) {
    const s = res.samples[k];
    console.log(`  ${String(s.i).padStart(3)} x=${s.x.toFixed(1)} y=${s.y.toFixed(1)} v=(${s.vx.toFixed(2)},${s.vy.toFixed(2)})`);
  }
  const last = res.samples[n - 1];
  if (last) console.log(`  last: x=${last.x.toFixed(1)} y=${last.y.toFixed(1)}`);
}

cleanup(outDir);
