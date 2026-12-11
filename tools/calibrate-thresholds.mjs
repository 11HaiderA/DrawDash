import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { buildPhysicsBundle, cleanup } from './build-physics-bundle.mjs';

/**
 * Prints per-level ink thresholds derived from the verified reference solution,
 * so 3 stars is genuinely reachable and 2 stars is a comfortable margin.
 *   node tools/calibrate-thresholds.mjs
 */
const require = createRequire(import.meta.url);
const { outDir, preloadPath } = buildPhysicsBundle();
require(preloadPath);

const round10 = (n) => Math.max(120, Math.round(n / 10) * 10);
const { ALL_LEVELS } = require(path.join(outDir, 'src/levels/index.js'));
const { REFERENCE_STROKE_SOLUTIONS } = require(path.join(outDir, 'src/levels/solutions/index.js'));
const { prepareStroke } = require(path.join(outDir, 'src/physics/index.js'));

const out = {};
for (const level of ALL_LEVELS) {
  const strokes = REFERENCE_STROKE_SOLUTIONS[level.id];
  if (!strokes) continue;
  let ink = 0;
  for (const st of strokes) {
    const prepared = prepareStroke(st);
    if (!prepared.valid) continue;
    ink += prepared.length;
  }
  const three = round10(ink * 1.4);
  const two = round10(ink * 2.3);
  out[level.id] = { ink: +ink.toFixed(0), three, two, strokes: strokes.length };
}
fs.writeFileSync('.author/thresholds.json', JSON.stringify(out, null, 2));
for (const [id, v] of Object.entries(out)) {
  console.log(`L${String(id).padStart(2)} ink=${String(v.ink).padStart(4)}  3★<=${v.three}  2★<=${v.two}  strokes=${v.strokes}`);
}
cleanup(outDir);
