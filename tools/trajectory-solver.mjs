import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { buildPhysicsBundle, cleanup } from './build-physics-bundle.mjs';

/**
 * Trajectory-guided solvability search.
 *
 * 1. Simulates the level with no player ink and samples the ball's free path.
 * 2. For every path sample, places candidate catch ramps / bowls / V-funnels
 *    just beneath the ball and aimed at the target cup.
 * 3. Simulates each candidate in the real Matter.js world and keeps the
 *    cheapest verified solve (fewest logical ink units).
 *
 * This mirrors how a human solves the puzzle ("put something where the ball
 * falls, and steer it into the basket") so every verified solution is a
 * genuinely playable one. Run after any level edit:
 *
 *   node tools/trajectory-solver.mjs            # all levels
 *   node tools/trajectory-solver.mjs 12 16 40   # specific levels
 */
const require = createRequire(import.meta.url);
const { outDir, preloadPath } = buildPhysicsBundle();
require(preloadPath);

const { ALL_LEVELS } = require(path.join(outDir, 'src/levels/index.js'));
const { PhysicsConfig } = require(path.join(outDir, 'src/constants/physics.js'));
const { LOGICAL_PLAYFIELD } = require(path.join(outDir, 'src/constants/playfield.js'));
const {
  DrawDashPhysicsWorld,
  classifyStrokeSupport,
  doesStrokePenetrateEnvironment,
  prepareStroke,
} = require(path.join(outDir, 'src/physics/index.js'));

const W = LOGICAL_PLAYFIELD.width;
const H = LOGICAL_PLAYFIELD.height;
const Inf = Infinity;

/* ------------------------------------------------------------- primitives */
const lerp = (a, b, t) => a + (b - a) * t;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function line(a, b, samples = 8) {
  const n = Math.max(2, samples);
  const pts = [];
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    pts.push({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });
  }
  return pts;
}

function polyline(points, step = 14) {
  const out = [];
  for (let i = 1; i < points.length; i += 1) {
    const seg = line(points[i - 1], points[i], Math.max(3, Math.round(dist(points[i - 1], points[i]) / step)));
    out.push(...(i === 1 ? seg : seg.slice(1)));
  }
  return out;
}

function pathLength(pts) {
  let total = 0;
  for (let i = 1; i < pts.length; i += 1) total += dist(pts[i - 1], pts[i]);
  return total;
}

/** Quadratic-bezier U bowl from left mouth over a low point to right mouth. */
function bowl(left, bottom, right, segments = 10) {
  const pts = [];
  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    const x = lerp(lerp(left.x, bottom.x, t), lerp(bottom.x, right.x, t), t);
    const y = lerp(lerp(left.y, bottom.y, t), lerp(bottom.y, right.y, t), t);
    pts.push({ x, y });
  }
  return pts;
}

/* --------------------------------------------------------------- simulator */
const strokeCache = new Map();
function prepare(level, raw) {
  const key = JSON.stringify(raw);
  if (strokeCache.has(key)) return strokeCache.get(key);
  const prepared = prepareStroke(raw);
  const result =
    prepared.valid && !doesStrokePenetrateEnvironment(prepared.originalPoints, level.ballSpawn, level)
      ? prepared
      : null;
  strokeCache.set(key, result);
  return result;
}

function simulate(level, strokes, maxSteps = 720, recordPath = false) {
  const world = new DrawDashPhysicsWorld(level);
  let ink = 0;
  for (let i = 0; i < strokes.length; i += 1) {
    const prepared = prepare(level, strokes[i]);
    if (!prepared) {
      world.destroy();
      return { solved: false, reason: 'invalid' };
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
      return { solved: false, reason: 'invalid' };
    }
    ink += entity.length;
  }
  const pathSamples = [];
  for (let step = 0; step < maxSteps; step += 1) {
    const report = world.step(PhysicsConfig.fixedTimestepMs);
    if (recordPath && step % 6 === 0) {
      const p = world.getBallPosition();
      pathSamples.push({ x: p.x, y: p.y, vx: report.ballVelocity.x, vy: report.ballVelocity.y });
    }
    if (report.status === 'completed') {
      world.destroy();
      return { solved: true, ink, steps: step + 1 };
    }
    if (report.status === 'failed') {
      world.destroy();
      return { solved: false, reason: report.failedByHazard ? 'hazard' : 'bounds', pathSamples };
    }
  }
  world.destroy();
  return { solved: false, reason: 'timeout', pathSamples };
}

/* ------------------------------------------------------------- generators */
/**
 * Candidate "catch" shapes anchored on a point of the free trajectory.
 * `p` is the point where the ball should land; shapes sit just beneath it.
 */
function catchesAt(level, p, cupCx, cupMouthY) {
  const out = [];
  const drop = PhysicsConfig.ballRadius + PhysicsConfig.drawingThickness / 2 + 2;
  const baseY = p.y + drop;
  const towardCup = cupCx > p.x ? 1 : -1;

  // 1. Tilted landing ramp that redirects into the cup direction.
  for (const len of [110, 150, 190]) {
    for (const angle of [10, 18, 26, 34]) {
      const a = towardCup === 1 ? angle : 180 + angle;
      const rad = (a * Math.PI) / 180;
      const cx = p.x + (Math.cos(rad) * len) / 2;
      const cy = baseY + (Math.sin(rad) * len) / 2;
      out.push({
        label: `landRamp L${len} A${angle}`,
        strokes: [line({ x: cx - (Math.cos(rad) * len) / 2, y: cy - (Math.sin(rad) * len) / 2 }, { x: cx + (Math.cos(rad) * len) / 2, y: cy + (Math.sin(rad) * len) / 2 }, Math.round(len / 14))],
      });
    }
  }

  // 2. U bowl that swallows the ball and drains toward the cup.
  for (const halfW of [55, 80, 105]) {
    for (const depth of [45, 65]) {
      const left = { x: p.x - halfW, y: baseY - 10 };
      const right = { x: p.x + halfW, y: baseY - 10 };
      const bottom = { x: p.x + towardCup * halfW * 0.35, y: baseY + depth };
      out.push({ label: `bowl W${halfW} D${depth}`, strokes: [bowl(left, bottom, right)] });
      // + a drain chute from the bowl lip toward the cup
      if (cupMouthY > baseY) {
        const lip = towardCup === 1 ? right : left;
        const chute = line(lip, { x: lerp(lip.x, cupCx, 0.55), y: cupMouthY + 4 }, 10);
        out.push({ label: `bowl+chute W${halfW}`, strokes: [bowl(left, bottom, right), chute] });
      }
    }
  }

  // 3. V-funnel directly under the ball, then a chute to the cup.
  for (const halfW of [60, 90]) {
    const throatY = baseY + 60;
    const leftTop = { x: p.x - halfW, y: baseY - 20 };
    const rightTop = { x: p.x + halfW, y: baseY - 20 };
    const throat = { x: p.x + towardCup * 6, y: throatY };
    out.push({ label: `vFunnel W${halfW}`, strokes: [polyline([leftTop, throat, rightTop])] });
  }

  // 4. Straight diagonal chute: catch lip near the ball, exit lip just above the cup mouth.
  for (const lipOffset of [-40, 0, 40]) {
    const start = { x: p.x + lipOffset, y: baseY };
    const end = { x: cupCx + towardCup * -8, y: cupMouthY - 6 };
    if (end.y - start.y > 30 && dist(start, end) < 360) {
      out.push({ label: `chute ${lipOffset}`, strokes: [line(start, end, Math.round(dist(start, end) / 14))] });
    }
  }

  return out;
}

/* ------------------------------------------------------------------- search */
const levelIds = process.argv.slice(2).map(Number).filter(Number.isFinite);
const targets = levelIds.length > 0 ? ALL_LEVELS.filter((l) => levelIds.includes(l.id)) : ALL_LEVELS;

const outPath = path.join(process.cwd(), '.tmp-solutions', 'solutions.json');
fs.mkdirSync(path.dirname(outPath), { recursive: true });
let store = {};
if (fs.existsSync(outPath)) {
  try {
    store = JSON.parse(fs.readFileSync(outPath, 'utf8'));
  } catch {
    store = {};
  }
}

let solvedCount = 0;
const unsolved = [];
const report = [];

for (const level of targets) {
  const cup = level.targetCup;
  const cupCx = cup.x + cup.width / 2;
  const cupMouthY = cup.y + 4;

  const free = simulate(level, [], 480, true);
  const samples = (free.pathSamples ?? []).filter(
    (s) => s.x > 24 && s.x < W - 24 && s.y > 40 && s.y < H - 60 && s.vy > 0
  );

  let best = null;
  let tried = 0;
  const step = Math.max(1, Math.floor(samples.length / 14));
  for (let i = 0; i < samples.length; i += step) {
    const p = samples[i];
    const candidates = catchesAt(level, p, cupCx, cupMouthY);
    for (const c of candidates) {
      // cheap pre-check: reject strokes that are obviously not drawable
      if (c.strokes.some((s) => pathLength(s) < PhysicsConfig.minStrokeLength)) continue;
      tried += 1;
      const res = simulate(level, c.strokes);
      if (res.solved) {
        if (!best || res.ink < best.ink) best = { ...res, strokes: c.strokes, label: c.label };
      }
      if (best && tried > 60) break;
    }
    if (best && tried > 60) break;
  }

  if (best) {
    solvedCount += 1;
    store[level.id] = best.strokes.map((s) =>
      s.map((pt) => ({ x: Math.round(pt.x * 10) / 10, y: Math.round(pt.y * 10) / 10 }))
    );
    report.push(`L${String(level.id).padStart(2)} ${level.title.padEnd(24)} SOLVED  ${best.label.padEnd(22)} ink=${best.ink.toFixed(0)} sims=${tried}`);
  } else {
    unsolved.push(level.id);
    report.push(`L${String(level.id).padStart(2)} ${level.title.padEnd(24)} UNSOLVED freefall=${free.reason ?? 'loops'} sims=${tried}`);
  }
  console.log(report[report.length - 1]);
}

fs.writeFileSync(outPath, JSON.stringify(store, null, 2));
console.log(`\n${solvedCount}/${targets.length} solved. Unsolved: ${unsolved.join(', ') || 'none'}`);
console.log(`solutions -> ${outPath}`);
cleanup(outDir);
