import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { buildPhysicsBundle, cleanup } from './build-physics-bundle.mjs';

/**
 * Design-guided solver used by the campaign author.
 *
 * For a level draft it:
 *   1. runs the free trajectory,
 *   2. for each *design intent* (catch / guide / bridge / funnel / ramp to cup)
 *      generates strokes whose endpoints obey the pen rules (never inside the
 *      ball pocket, never inside static cores, starting on a drawable surface),
 *   3. simulates them all and reports the cheapest verified solve.
 *
 * Usage: node tools/design-solver.mjs [draftPath]
 * Default draft: `.author/level.json`
 */
const require = createRequire(import.meta.url);
const { outDir, preloadPath } = buildPhysicsBundle();
require(preloadPath);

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
const R = PhysicsConfig.ballRadius;
const STROKE_R = PhysicsConfig.drawingThickness / 2;

const lemn = (a, b, t) => a + (b - a) * t;
function lines(a, b, step = 14) {
  const n = Math.max(2, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / step));
  const pts = [];
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    pts.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  }
  return pts;
}
function poly(points, step = 14) {
  const out = [];
  for (let i = 1; i < points.length; i += 1) {
    const seg = lines(points[i - 1], points[i], step);
    out.push(...(i === 1 ? seg : seg.slice(1)));
  }
  return out;
}
function arc(cx, cy, rx, ry, a0, a1, n = 16) {
  const pts = [];
  for (let i = 0; i <= n; i += 1) {
    const a = lemn(a0, a1, i / n);
    pts.push({ x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry });
  }
  return pts;
}

function runSim(level, strokes, { maxSteps = 900, record = false } = {}) {
  const world = new DrawDashPhysicsWorld(level);
  let ink = 0;
  for (const raw of strokes) {
    const prepared = prepareStroke(raw);
    if (!prepared.valid) {
      world.destroy();
      return { ok: false, reason: 'too_short' };
    }
    if (doesStrokePenetrateEnvironment(prepared.originalPoints, world.getBallPosition(), level)) {
      world.destroy();
      return { ok: false, reason: 'penetration' };
    }
    const anchored = classifyStrokeSupport(level, prepared.originalPoints);
    const entity = world.addDynamicStroke(
      's',
      prepared.originalPoints,
      prepared.physicsPoints,
      prepared.length,
      { anchored: anchored.anchored }
    );
    if (!entity) {
      world.destroy();
      return { ok: false, reason: 'add_failed' };
    }
    ink += entity.length;
    world.simPending = entity;
  }
  const samples = [];
  for (let i = 0; i < maxSteps; i += 1) {
    const report = world.step(PhysicsConfig.fixedTimestepMs);
    if (record && i % 5 === 0) {
      samples.push({ ...world.getBallPosition(), v: report.ballVelocity, s: i });
    }
    if (report.status === 'completed') {
      world.destroy();
      return { ok: true, status: 'completed', steps: i + 1, ink, samples };
    }
    if (report.status === 'failed') {
      world.destroy();
      return {
        ok: false,
        status: 'failed',
        reason: report.failedByHazard ? 'hazard' : 'bounds',
        steps: i + 1,
        ink,
        samples,
      };
    }
  }
  world.destroy();
  return { ok: false, status: 'timeout', steps: maxSteps, ink, samples };
}

/* ------------------------------------------------------------ generators */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/**
 * Design intents turned into concrete strokes. `traj` is the free-fall path.
 */
function intents(level, traj) {
  const cup = level.targetCup;
  const cupCx = cup.x + cup.width / 2;
  const mouthY = cup.y + 6;
  const spawn = level.ballSpawn;
  const out = [];
  const maybeAdd = (label, strokes) => {
    if (strokes.every((s) => s.length >= 2)) out.push({ label, strokes });
  };

  const steerRight = cupCx > spawn.x;

  /* 1. Catch ramp: high lip just under the spawn, tail aimed at the cup.
        The lip must start below the ball's resting pocket (spawnY + R + strokeR + 2)
        so the pen rule allows it. */
  const pocketBottom = spawn.y + R + STROKE_R + 6;
  for (const lipX of [spawn.x - 26, spawn.x, spawn.x + 26, spawn.x + 52]) {
    for (const exitDx of [160, 200, 250, 300]) {
      const exitX = clamp(spawn.x + (steerRight ? exitDx : -exitDx), 30, W - 30);
      const exitY = clamp(mouthY + 20, pocketBottom + 60, H - 120);
      const head = lines(
        { x: lipX, y: pocketBottom },
        { x: clamp(lemn(lipX, exitX, 0.5) + 18, 24, W - 24), y: clamp(lemn(pocketBottom, exitY, 0.55), 60, H - 80) },
        14
      );
      const tail = lines(head[head.length - 1], { x: exitX, y: exitY }, 14);
      maybeAdd(`catchLip(${lipX},${pocketBottom})->(${exitX},${exitY})`, [[...head, ...tail.slice(1)]]);
    }
  }

  /* 2. Cup-mouth ramp: a lip directly above the cup mouth that the ball rolls down. */
  for (const lipDx of [-90, -55, -20, 20, 55, 90]) {
    const lip = { x: clamp(cupCx + lipDx, 24, W - 24), y: mouthY - 55 };
    const drop = { x: clamp(steerRight ? lip.x + 40 : lip.x - 40, 24, W - 24), y: mouthY - 4 };
    maybeAdd(`mouthRamp lip(${lip.x})`, [lines(lip, drop, 12)]);
  }

  /* 3. Bridge between platform surfaces under the trajectory. */
  const anchors = [];
  for (const p of level.platforms) {
    for (const t of [0.12, 0.3, 0.5, 0.7, 0.88]) {
      const rad = ((p.angleDeg ?? 0) * Math.PI) / 180;
      const cx0 = p.x + p.width / 2;
      const cy0 = p.y + p.height / 2;
      const lx = p.x + p.width * t - cx0;
      const ly = -p.height / 2;
      anchors.push({
        x: cx0 + lx * Math.cos(rad) - ly * Math.sin(rad),
        y: cy0 + lx * Math.sin(rad) + ly * Math.cos(rad),
        tag: p.id,
      });
    }
  }
  for (let i = 0; i < anchors.length; i += 1) {
    for (let j = 0; j < anchors.length; j += 1) {
      if (i === j) continue;
      const a = anchors[i];
      const b = anchors[j];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d < 60 || d > 340) continue;
      maybeAdd(`bridge ${a.tag}->${b.tag}`, [lines(a, b, 14)]);
    }
  }

  /* 4. Braced ramp from a platform edge into the cup mouth. */
  for (const a of anchors) {
    for (const target of [
      { x: cupCx - 20, y: mouthY - 2 },
      { x: cupCx + 20, y: mouthY - 2 },
      { x: cupCx, y: mouthY - 40 },
    ]) {
      const d = Math.hypot(a.x - target.x, a.y - target.y);
      if (d < 60 || d > 330) continue;
      maybeAdd(`braced ${a.tag}->cup`, [lines(a, target, 14)]);
    }
  }

  /* 5. Catch-ramp pairs: primary catch under the ball path, then a second ramp
        that re-launches the ball into the cup mouth (proven pattern). */
  for (let i = 2; i < Math.min(traj.length, 34); i += 2) {
    const p = traj[i];
    if (!p || p.y < 150 || p.y > H - 200) continue;
    const lipY = clamp(p.y + 24, 120, H - 180);
    const start = { x: clamp(p.x + (steerRight ? -30 : 30), 26, W - 26), y: lipY };
    for (const tailDx of [80, 120, 160, 200]) {
      const tail = {
        x: clamp(start.x + (steerRight ? tailDx : -tailDx), 26, W - 26),
        y: clamp(lipY + tailDx * 0.65, lipY + 30, H - 90),
      };
      const catchRamp = lines(start, tail, 14);
      // re-launch ramp near the cup mouth, angling into it
      for (const launchDx of [-80, -40, 0, 40, 80]) {
        const launchX = clamp(cupCx + launchDx, 26, W - 26);
        const launchLip = { x: launchX, y: mouthY - 70 };
        const launchExit = { x: clamp(cupCx + (steerRight ? 24 : -24), 26, W - 24), y: mouthY - 4 };
        const launch = lines(launchLip, launchExit, 12);
        maybeAdd(`catch+launch @${p.x.toFixed(0)},${p.y.toFixed(0)}`, [catchRamp, launch]);
      }
    }
  }

  /* 6. Collection bowls under the first trajectory segment. */
  for (let i = 2; i < Math.min(traj.length, 26); i += 3) {
    const p = traj[i];
    if (!p || p.y < 120) continue;
    const half = steerRight ? 78 : 62;
    const lipY = p.y - 4;
    const bowlPts = [...arc(p.x, lipY + 34, 78, 38, Math.PI, Math.PI * 2, 18)];
    maybeAdd(`bowl@(${p.x.toFixed(0)},${lipY.toFixed(0)})`, [bowlPts]);
    maybeAdd(`v@(${p.x.toFixed(0)},${lipY.toFixed(0)})`, [
      poly([
        { x: p.x - 58, y: lipY - 14 },
        { x: p.x + 6, y: lipY + 52 },
        { x: p.x + half, y: lipY - 14 },
      ]),
    ]);
  }

  return out;
}

/* ------------------------------------------------------------------- main */
const draftPath = process.argv[2] ?? '.author/level.json';
const level = JSON.parse(fs.readFileSync(draftPath, 'utf8'));

const free = runSim(level, [], { record: true, maxSteps: 500 });
console.log(
  `free run: ${free.status}${free.reason ? `(${free.reason})` : ''} samples=${free.samples?.length ?? 0}`
);

const traj = free.samples ?? [];
const candidates = intents(level, traj);
console.log(`intents: ${candidates.length}`);

let best = null;
let solved = 0;
for (const c of candidates) {
  const res = runSim(level, c.strokes);
  if (res.ok) {
    solved += 1;
    if (!best || res.ink < best.ink) best = { ...res, ...c };
    console.log(`  SOLVED ${c.label} ink=${res.ink.toFixed(0)} steps=${res.steps}`);
  }
}

if (best) {
  console.log(`\nBEST: ${best.label} ink=${best.ink.toFixed(0)} steps=${best.steps}`);
  console.log('solution:', JSON.stringify(best.strokes.map((s) => s.map((p) => ({ x: +p.x.toFixed(1), y: +p.y.toFixed(1) })))));
  fs.mkdirSync('.author', { recursive: true });
  fs.writeFileSync('.author/best.json', JSON.stringify({ label: best.label, strokes: best.strokes }, null, 2));
} else {
  console.log(`\nNo verified solve yet (${solved} solved). Free trajectory:`);
  for (let i = 0; i < traj.length; i += 6) {
    const p = traj[i];
    console.log(`  ${String(p.s).padStart(3)} (${p.x.toFixed(0)},${p.y.toFixed(0)})`);
  }
}

cleanup(outDir);
