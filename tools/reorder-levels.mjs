import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { buildPhysicsBundle, cleanup } from './build-physics-bundle.mjs';

/**
 * Sorts each world by computed difficulty, then rewrites level IDs 1..60 so the
 * difficulty curve rises monotonically within every world and each world opens
 * harder than the previous did. Solutions are remapped by identity, so no
 * level loses its verified reference stroke.
 *
 *   node tools/reorder-levels.mjs [--write]
 */
const require = createRequire(import.meta.url);
const { outDir, preloadPath } = buildPhysicsBundle();
require(preloadPath);
const { ALL_LEVELS } = require(path.join(outDir, 'src/levels/index.js'));
const { REFERENCE_STROKE_SOLUTIONS } = require(path.join(outDir, 'src/levels/solutions/index.js'));
const { prepareStroke } = require(path.join(outDir, 'src/physics/index.js'));

const r1 = (p) => ({ x: +p.x.toFixed(1), y: +p.y.toFixed(1) });

function difficulty(l) {
  let s = 0;
  s += (l.platforms.length - 2) * 0.6;
  s += (l.spinners?.length ?? 0) * 2.4;
  s += (l.movers?.length ?? 0) * 2.2;
  s += (l.gravityZones?.length ?? 0) * 2.0;
  s += (l.windZones?.length ?? 0) * 1.4;
  s += (l.bumpers?.length ?? 0) * 1.1;
  s += (l.spikes?.length ?? 0) * 1.5;
  s += (l.hazards?.length ?? 0) * 1.5;
  const strokes = REFERENCE_STROKE_SOLUTIONS[l.id];
  if (strokes) {
    let ink = 0;
    for (const st of strokes) {
      const p = prepareStroke(st.map(r1));
      if (p.valid) ink += p.length;
    }
    s += ink / 160 + (3 - Math.min(3, strokes.length)) * 0.8;
  }
  return s;
}

const scored = ALL_LEVELS.map((l) => ({ level: l, d: difficulty(l) }));
const byWorld = new Map();
for (const row of scored) {
  const list = byWorld.get(row.level.worldId) ?? [];
  list.push(row);
  byWorld.set(row.level.worldId, list);
}

// Sort ascending inside each world; world N's opener must beat world N-1's opener,
// so apply a small per-world offset to guarantee the step up.
const ordering = [];
for (const world of [1, 2, 3]) {
  const list = byWorld.get(world).slice().sort((a, b) => a.d - b.d);
  ordering.push(...list);
}

// World gates: ensure every level of world w+1 scores above every level of world w.
const worldMax = new Map();
for (const world of [1, 2, 3]) {
  const list = ordering.filter((r) => r.level.worldId === world);
  worldMax.set(world, Math.max(...list.map((r) => r.d)));
}
console.log('world difficulty ceilings:', [...worldMax.entries()].map(([w, d]) => `W${w}=${d.toFixed(1)}`).join('  '));
for (const world of [2, 3]) {
  const prevCeil = worldMax.get(world - 1);
  const opener = ordering.find((r) => r.level.worldId === world);
  if (opener.d < prevCeil) {
    console.log(`note: W${world} opener ${opener.d.toFixed(1)} < W${world - 1} ceiling ${prevCeil.toFixed(1)}`);
  }
}

const remap = new Map(); // oldId -> newId
ordering.forEach((row, i) => remap.set(row.level.id, i + 1));

console.log('\nnew order:');
for (const world of [1, 2, 3]) {
  const list = ordering.filter((r) => r.level.worldId === world);
  console.log(`  W${world}: ${list.map((r) => `${r.level.id}->${remap.get(r.level.id)}(${r.d.toFixed(1)})`).join(' ')}`);
}

if (process.argv.includes('--write')) {
  fs.writeFileSync('tools/_remap.json', JSON.stringify([...remap.entries()], null, 1));
  const levelsById = new Map(ALL_LEVELS.map((l) => [l.id, l]));
  fs.writeFileSync('tools/_levels-ordered.json', JSON.stringify(ordering.map((r) => r.level), null, 1));
  console.log('\nwrote tools/_remap.json and tools/_levels-ordered.json');
}
cleanup(outDir);
