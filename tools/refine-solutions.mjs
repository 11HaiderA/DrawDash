import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { buildPhysicsBundle, cleanup } from './build-physics-bundle.mjs';

/**
 * Round-trip refinement: takes stored solutions, then for any that fail
 * verification, re-searches with *rounded* strokes (the exact form that gets
 * persisted) so the solver and tools/verify-solutions.mjs can never disagree.
 *
 *   node tools/refine-solutions.mjs
 */
const require = createRequire(import.meta.url);
const { outDir, preloadPath } = buildPhysicsBundle();
require(preloadPath);

const { PhysicsConfig } = require(path.join(outDir, 'src/constants/physics.js'));
const { ALL_LEVELS } = require(path.join(outDir, 'src/levels/index.js'));
const { REFERENCE_STROKE_SOLUTIONS } = require(path.join(outDir, 'src/levels/solutions/index.js'));
const {
  DrawDashPhysicsWorld,
  classifyStrokeSupport,
  doesStrokePenetrateEnvironment,
  prepareStroke,
} = require(path.join(outDir, 'src/physics/index.js'));

const r1 = (p) => ({ x: +p.x.toFixed(1), y: +p.y.toFixed(1) });

function simulate(level, strokes, maxSteps = 1000) {
  const world = new DrawDashPhysicsWorld(level);
  for (let i = 0; i < strokes.length; i += 1) {
    const prepared = prepareStroke(strokes[i]);
    if (!prepared.valid) { world.destroy(); return { solved: false, reason: 'too_short' }; }
    if (doesStrokePenetrateEnvironment(prepared.originalPoints, world.getBallPosition(), level)) {
      world.destroy();
      return { solved: false, reason: 'penetration' };
    }
    const entity = world.addDynamicStroke(`s-${i}`, prepared.originalPoints, prepared.physicsPoints, prepared.length, {
      anchored: classifyStrokeSupport(level, prepared.originalPoints).anchored,
    });
    if (!entity) { world.destroy(); return { solved: false, reason: 'add_failed' }; }
  }
  for (let step = 0; step < maxSteps; step += 1) {
    const report = world.step(PhysicsConfig.fixedTimestepMs);
    if (report.status === 'completed') { world.destroy(); return { solved: true, steps: step + 1 }; }
    if (report.status === 'failed') {
      world.destroy();
      return { solved: false, reason: report.failedByHazard ? 'hazard' : 'bounds', steps: step + 1 };
    }
  }
  world.destroy();
  return { solved: false, reason: 'timeout' };
}

function lines(a, b, step = 13) {
  const n = Math.max(2, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / step));
  return Array.from({ length: n + 1 }, (_, i) => r1({ x: a.x + ((b.x - a.x) * i) / n, y: a.y + ((b.y - a.y) * i) / n }));
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Perturb existing strokes (nudge each point) and try trimmed/augmented variants. */
function* refinements(strokes, level) {
  const cup = level.targetCup;
  const cupCx = cup.x + cup.width / 2;
  const mouthY = cup.y + 6;
  // 1. straight resample at other spacings
  for (const step of [9, 11, 12, 14, 16, 18]) {
    yield strokes.map((st) => {
      const out = [];
      for (let i = 1; i < st.length; i += 1) {
        const seg = lines(st[i - 1], st[i], step);
        out.push(...(i === 1 ? seg : seg.slice(1)));
      }
      return out.map(r1);
    });
  }
  // 2. small global offsets
  for (const [dx, dy] of [[0, -3], [0, 3], [-3, 0], [3, 0], [-5, -5], [5, 5], [0, -6], [0, 6], [-6, 0], [6, 0]]) {
    yield strokes.map((st) => st.map((p) => r1({ x: clamp(p.x + dx, 20, 380), y: clamp(p.y + dy, 30, 660) })));
  }
  // 3. re-aim the final stroke's tip at the cup mouth
  for (const exitDx of [-18, -10, 0, 10, 18]) {
    yield strokes.map((st, i) => {
      if (i !== strokes.length - 1) return st.map(r1);
      const head = st[0];
      return lines(head, r1({ x: cupCx + exitDx, y: mouthY - 2 }), 12);
    });
  }
  // 4. extend / shorten the final stroke
  for (const extra of [20, 40, 60, -20]) {
    yield strokes.map((st, i) => {
      if (i !== strokes.length - 1) return st.map(r1);
      const last = st[st.length - 1];
      const prev = st[st.length - 2] ?? st[0];
      const dx = last.x - prev.x;
      const dy = last.y - prev.y;
      const len = Math.hypot(dx, dy) || 1;
      const tip = r1({ x: clamp(last.x + (dx / len) * extra, 20, 380), y: clamp(last.y + (dy / len) * extra, 30, 660) });
      return [...st.map(r1), tip];
    });
  }
}

const results = [];
const updated = {};
const failures = [];
for (const level of ALL_LEVELS) {
  const stored = REFERENCE_STROKE_SOLUTIONS[level.id];
  if (!stored) { failures.push({ id: level.id, reason: 'missing' }); continue; }
  const rounded = stored.map((st) => st.map(r1));
  let res = simulate(level, rounded);
  if (!res.solved) {
    let fixed = null;
    for (const candidate of refinements(rounded, level)) {
      const tryRes = simulate(level, candidate);
      if (tryRes.solved) { fixed = { candidate, tryRes }; break; }
    }
    if (fixed) { res = fixed.tryRes; updated[level.id] = fixed.candidate; }
  }
  results.push({ id: level.id, ...res });
  if (!res.solved) failures.push({ id: level.id, reason: res.reason });
}

console.log(`verified ${results.length - failures.length}/${results.length}`);
if (failures.length) console.log('still failing:', failures.map((f) => `L${f.id}(${f.reason})`).join(' '));
const fixedIds = Object.keys(updated).map(Number);
console.log('refined:', fixedIds.length ? fixedIds.join(',') : 'none');
if (fixedIds.length) fs.writeFileSync('.author/refined.json', JSON.stringify(updated, null, 2));
cleanup(outDir);
process.exitCode = failures.length === 0 ? 0 : 1;
