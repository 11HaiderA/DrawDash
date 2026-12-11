import { createRequire } from 'node:module';
import path from 'node:path';
import { buildPhysicsBundle, cleanup } from './build-physics-bundle.mjs';

/**
 * Campaign integrity audit for the "every level is unique and harder than the
 * last" requirement.
 *
 * It checks three things that actually matter to a player:
 *   1. No level can share another's exact layout.
 *   2. No level can share another's *puzzle identity* — the same mechanics used
 *      in the same travel direction between the same corners of the board.
 *   3. Difficulty, measured as a composite of mechanic sophistication + timing
 *      pressure + required ink, must not regress within a world and must be
 *      higher in later worlds than in the first.
 *
 *   node tools/audit-uniqueness.mjs
 */
const require = createRequire(import.meta.url);
const { outDir, preloadPath } = buildPhysicsBundle();
require(preloadPath);
const { ALL_LEVELS } = require(path.join(outDir, 'src/levels/index.js'));
const { REFERENCE_STROKE_SOLUTIONS } = require(path.join(outDir, 'src/levels/solutions/index.js'));
const { prepareStroke } = require(path.join(outDir, 'src/physics/index.js'));
const { LOGICAL_PLAYFIELD } = require(path.join(outDir, 'src/constants/playfield.js'));

const W = LOGICAL_PLAYFIELD.width;
const H = LOGICAL_PLAYFIELD.height;

const r1 = (p) => ({ x: +p.x.toFixed(1), y: +p.y.toFixed(1) });

/** Full geometry fingerprint — two levels sharing this are the same board. */
function layoutFingerprint(l) {
  return JSON.stringify({
    spawn: [l.ballSpawn.x, l.ballSpawn.y],
    cup: [l.targetCup.x, l.targetCup.y, l.targetCup.width, l.targetCup.height],
    p: l.platforms.map((p) => [p.x, p.y, p.width, p.height, p.angleDeg ?? 0]),
    b: (l.bumpers ?? []).map((b) => [b.x, b.y, b.radius]),
    s: (l.spinners ?? []).map((s) => [s.cx, s.cy, s.length, s.speedRadPerSec]),
    m: (l.movers ?? []).map((m) => [m.x, m.y, m.width, m.dx, m.dy, m.speedRadPerSec]),
    k: (l.spikes ?? []).map((s) => [s.x, s.y, s.width]),
    w: (l.windZones ?? []).map((w) => [w.x, w.y, w.width, w.height, w.forceX, w.forceY]),
    g: (l.gravityZones ?? []).map((g) => [g.x, g.y, g.width, g.height, g.gravityScale]),
    h: (l.hazards ?? []).map((h) => [h.x, h.y, h.width]),
  });
}

/** Which mechanisms the level actually leans on, in priority order. */
function mechanisms(l) {
  const tags = [];
  if (l.spinners?.length) tags.push('spinner');
  if (l.movers?.length) tags.push('mover');
  if (l.gravityZones?.length) tags.push('gravity');
  if (l.windZones?.length) tags.push('wind');
  if (l.bumpers?.length) tags.push('bumper');
  if (l.spikes?.length) tags.push('spike');
  if (l.hazards?.length) tags.push('hazard');
  if (!tags.length) tags.push('platform');
  return tags;
}

const corner = (x, y) => {
  const cx = x < W / 3 ? 'L' : x > (2 * W) / 3 ? 'R' : 'C';
  const cy = y < H / 3 ? 'T' : y > (2 * H) / 3 ? 'B' : 'M';
  return `${cy}${cx}`;
};

/**
 * Puzzle identity: the same mechanisms, travelling the same way, from/to the
 * same region of the board. Two levels matching this feel like the same puzzle.
 */
function puzzleIdentity(l) {
  return [
    mechanisms(l).join('>'),
    `${corner(l.ballSpawn.x, l.ballSpawn.y)}->${corner(
      l.targetCup.x + l.targetCup.width / 2,
      l.targetCup.y + l.targetCup.height / 2,
    )}`,
  ].join('|');
}

/** Composite difficulty: mechanic sophistication, timing pressure, ink demand. */
function difficulty(l) {
  let score = 0;
  score += (l.platforms.length - 2) * 0.6; // more surfaces to route around
  score += (l.spinners?.length ?? 0) * 2.4; // timing reads
  score += (l.movers?.length ?? 0) * 2.2; // moving targets
  score += (l.gravityZones?.length ?? 0) * 2.0; // inverted intuition
  score += (l.windZones?.length ?? 0) * 1.4; // constant correction
  score += (l.bumpers?.length ?? 0) * 1.1; // energy routing
  score += (l.spikes?.length ?? 0) * 1.5; // instant-fail zones
  score += (l.hazards?.length ?? 0) * 1.5;
  score += (l.bumpers?.reduce((a, b) => a + (b.boostSpeed ?? 8) / 10, 0) ?? 0) * 0.2;

  const strokes = REFERENCE_STROKE_SOLUTIONS[l.id];
  if (strokes) {
    let ink = 0;
    for (const st of strokes) {
      const prepared = prepareStroke(st.map(r1));
      if (prepared.valid) ink += prepared.length;
    }
    // Long solutions mean long travel: more chances to lose the ball.
    score += ink / 160;
    // Fewer strokes for a hard board means precision.
    score += (3 - Math.min(3, strokes.length)) * 0.8;
  }
  return Math.round(score * 10) / 10;
}

const problems = [];
const seenLayout = new Map();
const seenIdentity = new Map();
const rows = [];

for (const l of ALL_LEVELS) {
  const fp = layoutFingerprint(l);
  if (seenLayout.has(fp)) problems.push(`L${l.id} reuses the exact layout of L${seenLayout.get(fp)}`);
  else seenLayout.set(fp, l.id);

  const id = puzzleIdentity(l);
  if (seenIdentity.has(id)) {
    problems.push(`L${l.id} is the same puzzle as L${seenIdentity.get(id)} (${id})`);
  } else seenIdentity.set(id, l.id);

  rows.push({ id: l.id, world: l.worldId, title: l.title, mech: mechanisms(l).join('+'), d: difficulty(l), identity: id });
}

// Escalation inside each world.
for (const world of [1, 2, 3]) {
  const list = rows.filter((r) => r.world === world);
  for (let i = 1; i < list.length; i += 1) {
    if (list[i].d < list[i - 1].d) {
      problems.push(
        `World ${world}: L${list[i].id} (difficulty ${list[i].d}) is easier than L${list[i - 1].id} (${list[i - 1].d})`,
      );
    }
  }
}

// Each world must open harder than the last one did.
const worldStart = [1, 2, 3].map((w) => ({ w, d: rows.find((r) => r.world === w).d }));
for (let i = 1; i < worldStart.length; i += 1) {
  if (worldStart[i].d < worldStart[i - 1].d) {
    problems.push(`World ${worldStart[i].w} opens easier (${worldStart[i].d}) than world ${worldStart[i - 1].w} (${worldStart[i - 1].d})`);
  }
}
const worldMean = [1, 2, 3].map((w) => {
  const list = rows.filter((r) => r.world === w);
  return { w, d: list.reduce((a, r) => a + r.d, 0) / list.length };
});
for (let i = 1; i < worldMean.length; i += 1) {
  if (worldMean[i].d < worldMean[i - 1].d) {
    problems.push(`World ${worldMean[i].w} averages easier (${worldMean[i].d.toFixed(1)}) than world ${worldMean[i - 1].w} (${worldMean[i - 1].d.toFixed(1)})`);
  }
}

console.log(`levels: ${ALL_LEVELS.length}`);
console.log(`distinct layouts: ${seenLayout.size}/${ALL_LEVELS.length}`);
console.log(`distinct puzzles: ${seenIdentity.size}/${ALL_LEVELS.length}`);
console.log(`world difficulty means: ${worldMean.map((m) => `W${m.w}=${m.d.toFixed(1)}`).join('  ')}`);
console.log('\ndifficulty curve:');
for (const world of [1, 2, 3]) {
  const list = rows.filter((r) => r.world === world);
  console.log(`  W${world}: ${list.map((r) => `${r.id}:${r.d}`).join(' ')}`);
}

if (problems.length) {
  console.log(`\n${problems.length} problem(s):`);
  for (const p of problems) console.log('  !', p);
  process.exitCode = 1;
} else {
  console.log('\nuniqueness + escalation audit passed');
}
cleanup(outDir);
