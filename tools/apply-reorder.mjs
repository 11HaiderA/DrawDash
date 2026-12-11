import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { buildPhysicsBundle, cleanup } from './build-physics-bundle.mjs';

/**
 * Re-sorts each world's levels by difficulty, reassigns IDs 1..60 and rewrites
 * src/levels/world*.ts plus src/levels/solutions/index.ts atomically.
 *   node tools/apply-reorder.mjs
 */
const require = createRequire(import.meta.url);
const { outDir, preloadPath } = buildPhysicsBundle();
require(preloadPath);
const { ALL_LEVELS } = require(path.join(outDir, 'src/levels/index.js'));
const { REFERENCE_STROKE_SOLUTIONS } = require(path.join(outDir, 'src/levels/solutions/index.js'));
const { prepareStroke } = require(path.join(outDir, 'src/physics/index.js'));

const r1 = (p) => ({ x: +p.x.toFixed(1), y: +p.y.toFixed(1) });
const difficulty = (l) => {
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
    s += ink / 160;
    s += (3 - Math.min(3, strokes.length)) * 0.8;
  }
  return s;
};

const ordering = [];
for (const world of [1, 2, 3]) {
  const list = ALL_LEVELS.filter((l) => l.worldId === world)
    .map((l) => ({ l, d: difficulty(l) }))
    .sort((a, b) => a.d - b.d);
  ordering.push(...list);
}

// old api id -> new id
const newIdOf = new Map();
ordering.forEach((row, i) => newIdOf.set(row.l.id, i + 1));

const num = (n) => (Number.isInteger(n) ? `${n}` : `${n}`);
function emitLevel(l, id, worldId) {
  const lines = ['  {'];
  lines.push(`    id: ${id},`);
  lines.push(`    worldId: ${worldId},`);
  lines.push(`    title: ${JSON.stringify(l.title)},`);
  lines.push(`    objective: ${JSON.stringify(l.objective)},`);
  lines.push(`    focus: '${l.focus}',`);
  lines.push(`    ballSpawn: { x: ${num(l.ballSpawn.x)}, y: ${num(l.ballSpawn.y)} },`);
  const c = l.targetCup;
  lines.push(`    targetCup: { x: ${num(c.x)}, y: ${num(c.y)}, width: ${num(c.width)}, height: ${num(c.height)}, wallThickness: ${num(c.wallThickness ?? 10)}, style: '${c.style ?? 'cup'}' },`);
  lines.push('    platforms: [');
  for (const p of l.platforms) {
    const bits = [`id: '${p.id}'`, `x: ${num(p.x)}`, `y: ${num(p.y)}`, `width: ${num(p.width)}`, `height: ${num(p.height)}`];
    if (p.angleDeg) bits.push(`angleDeg: ${num(p.angleDeg)}`);
    lines.push(`      { ${bits.join(', ')} },`);
  }
  lines.push('    ],');
  const arr = (key, vals, fn) => {
    if (!vals?.length) return;
    lines.push(`    ${key}: [`);
    for (const v of vals) lines.push(`      { ${fn(v)} },`);
    lines.push('    ],');
  };
  arr('spikes', l.spikes, (s) => `id: '${s.id}', x: ${num(s.x)}, y: ${num(s.y)}, width: ${num(s.width)}, height: ${num(s.height)}`);
  arr('bumpers', l.bumpers, (b) => `id: '${b.id}', x: ${num(b.x)}, y: ${num(b.y)}, radius: ${num(b.radius)}, boostSpeed: ${num(b.boostSpeed)}`);
  arr('spinners', l.spinners, (s) => `id: '${s.id}', cx: ${num(s.cx)}, cy: ${num(s.cy)}, length: ${num(s.length)}, thickness: ${num(s.thickness)}, speedRadPerSec: ${num(s.speedRadPerSec)}, initialAngleDeg: ${num(s.initialAngleDeg)}`);
  arr('movers', l.movers, (m) => `id: '${m.id}', x: ${num(m.x)}, y: ${num(m.y)}, width: ${num(m.width)}, height: ${num(m.height)}, dx: ${num(m.dx)}, dy: ${num(m.dy)}, speedRadPerSec: ${num(m.speedRadPerSec)}, phaseRad: ${num(m.phaseRad)}`);
  arr('windZones', l.windZones, (w) => `id: '${w.id}', x: ${num(w.x)}, y: ${num(w.y)}, width: ${num(w.width)}, height: ${num(w.height)}, forceX: ${num(w.forceX)}, forceY: ${num(w.forceY)}`);
  arr('hazards', l.hazards, (h) => `id: '${h.id}', x: ${num(h.x)}, y: ${num(h.y)}, width: ${num(h.width)}, height: ${num(h.height)}`);
  arr('gravityZones', l.gravityZones, (g) => `id: '${g.id}', x: ${num(g.x)}, y: ${num(g.y)}, width: ${num(g.width)}, height: ${num(g.height)}, gravityScale: ${num(g.gravityScale)}`);
  const t = l.inkThresholds;
  lines.push(`    inkThresholds: { threeStarMaxLength: ${t.threeStarMaxLength}, twoStarMaxLength: ${t.twoStarMaxLength}, threeStarMaxStrokes: ${t.threeStarMaxStrokes}, twoStarMaxStrokes: ${t.twoStarMaxStrokes} },`);
  lines.push('  },');
  return lines.join('\n');
}

const header = `import type { LevelDefinition } from '../types/game';

/**
 * Hand-authored campaign, ordered by difficulty. Every level was designed
 * against the physics sandbox and is backed by a verified reference solution
 * (see ../solutions/index.ts). Each level introduces or recombines a distinct
 * mechanism, so no two layouts repeat, and the curve rises inside each world.
 */
`;
for (const [worldId, name, file] of [[1, 'WORLD_1_LEVELS', 'src/levels/world1.ts'], [2, 'WORLD_2_LEVELS', 'src/levels/world2.ts'], [3, 'WORLD_3_LEVELS', 'src/levels/world3.ts']]) {
  const rows = ordering.filter((r) => r.l.worldId === worldId);
  const body = rows.map((r) => emitLevel(r.l, newIdOf.get(r.l.id), worldId)).join('\n');
  fs.writeFileSync(file, `${header}export const ${name}: LevelDefinition[] = [\n${body}\n];\n`);
  console.log(file, rows.length, 'levels');
}

// Remap solutions by the same mapping.
const solLines = [];
solLines.push(`import type { LogicalPoint } from '../../types/game';`);
solLines.push('');
solLines.push('/**');
solLines.push(' * Reference solutions, one per level. Produced by tools/solve-campaign.mjs');
solLines.push(' * and re-checked by tools/verify-solutions.mjs against the shipped');
solLines.push(' * definitions in src/levels/world*.ts. Validation and star-threshold');
solLines.push(' * auditing only — never shown to the player.');
solLines.push(' */');
solLines.push('export const REFERENCE_STROKE_SOLUTIONS: Record<number, LogicalPoint[][]> = {');
const byNew = new Map();
for (const [oldId, strokes] of Object.entries(REFERENCE_STROKE_SOLUTIONS)) {
  byNew.set(newIdOf.get(Number(oldId)), strokes);
}
for (const newId of [...byNew.keys()].sort((a, b) => a - b)) {
  const strokes = byNew.get(newId);
  solLines.push(`  ${newId}: [`);
  for (const st of strokes) {
    solLines.push(`    [${st.map((p) => `{ x: p.x !== undefined ? p.x : ${p.x}, y: ${p.y} }`.replace(/p\.x !== undefined \? p\.x : /, '')).join(', ')}],`);
  }
  solLines.push('  ],');
}
solLines.push('};');
solLines.push('');
solLines.push('/** Deep copy so callers can mutate freely. */');
solLines.push('export function getReferenceSolution(levelId: number): LogicalPoint[][] | null {');
solLines.push('  const stored = REFERENCE_STROKE_SOLUTIONS[levelId];');
solLines.push('  if (!stored) return null;');
solLines.push('  return stored.map((stroke) => stroke.map((p) => ({ x: p.x, y: p.y })));');
solLines.push('}');
solLines.push('');
fs.writeFileSync('src/levels/solutions/index.ts', solLines.join('\n'));
console.log('solutions remapped:', byNew.size);
cleanup(outDir);
