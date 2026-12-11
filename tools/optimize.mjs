import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { buildPhysicsBundle, cleanup } from './build-physics-bundle.mjs';

/**
 * Anchor-based stroke search used to prove each level is solvable.
 *
 * Player strokes are *dynamic* bodies, so the reliable solutions engineers and
 * players find are strokes that brace against static geometry: platform-to-
 * platform ramps, V-chocks wedged on a surface, ramps from a ledge into the cup
 * rim, and short guide walls under the spawn. This tool enumerates those
 * families, simulates each in the real Matter.js world, and emits the best one.
 *
 * Usage: node tools/optimize.mjs [levelIds...]
 */
const require = createRequire(import.meta.url);
const { outDir, preloadPath } = buildPhysicsBundle();
require(preloadPath);

const { ALL_LEVELS } = require(path.join(outDir, 'src/levels/index.js'));
const { PhysicsConfig } = require(path.join(outDir, 'src/constants/physics.js'));
const { LOGICAL_PLAYFIELD } = require(path.join(outDir, 'src/constants/playfield.js'));
const {
  DrawDashPhysicsWorld,
  doesStrokePenetrateEnvironment,
  prepareStroke,
} = require(path.join(outDir, 'src/physics/index.js'));

const W = LOGICAL_PLAYFIELD.width;
const H = LOGICAL_PLAYFIELD.height;

/* ------------------------------------------------------------- primitives */
const lerp = (a, b, t) => a + (b - a) * t;
const line = (a, b, samples = 8) => {
  const n = Math.max(2, samples);
  const pts = [];
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    pts.push({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });
  }
  return pts;
};
const polyline = (points) => {
  const out = [];
  for (let i = 1; i < points.length; i += 1) {
    const seg = line(points[i - 1], points[i], Math.max(3, Math.round(dist(points[i - 1], points[i]) / 14)));
    out.push(...(i === 1 ? seg : seg.slice(1)));
  }
  return out;
};
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const rampAt = (cx, cy, len, angleDeg) => {
  const rad = (angleDeg * Math.PI) / 180;
  const dx = (Math.cos(rad) * len) / 2;
  const dy = (Math.sin(rad) * len) / 2;
  return line({ x: cx - dx, y: cy - dy }, { x: cx + dx, y: cy + dy }, Math.max(4, Math.round(len / 14)));
};
const rot = (p, origin, angleDeg) => {
  const rad = (angleDeg * Math.PI) / 180;
  const dx = p.x - origin.x;
  const dy = p.y - origin.y;
  return { x: origin.x + dx * Math.cos(rad) - dy * Math.sin(rad), y: origin.y + dx * Math.sin(rad) + dy * Math.cos(rad) };
};

/* --------------------------------------------------------------- simulator */
function simulate(level, strokes, maxSteps = 900) {
  const world = new DrawDashPhysicsWorld(level);
  for (let i = 0; i < strokes.length; i += 1) {
    const prepared = prepareStroke(strokes[i]);
    if (!prepared.valid) {
      world.destroy();
      return { solved: false, reason: 'too_short' };
    }
    if (doesStrokePenetrateEnvironment(prepared.originalPoints, world.getBallPosition(), level)) {
      world.destroy();
      return { solved: false, reason: 'penetration' };
    }
    const entity = world.addDynamicStroke(
      `sol-${i}`,
      prepared.originalPoints,
      prepared.physicsPoints,
      prepared.length
    );
    if (!entity) {
      world.destroy();
      return { solved: false, reason: 'add_failed' };
    }
  }

  let minY = Inf;
  let maxX = -Inf;
  let minX = Inf;
  for (let step = 0; step < maxSteps; step += 1) {
    const report = world.step(PhysicsConfig.fixedTimestepMs);
    const p = world.getBallPosition();
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    minX = Math.min(minX, p.x);
    if (report.status === 'completed') {
      world.destroy();
      return { solved: true, steps: step + 1, minY, maxX, minX };
    }
    if (report.status === 'failed') {
      world.destroy();
      return {
        solved: false,
        reason: report.failedByHazard ? 'hazard' : 'bounds',
        steps: step + 1,
        minY,
        maxX,
        minX,
      };
    }
  }
  world.destroy();
  return { solved: false, reason: 'timeout', minY, maxX, minX };
}

/* --------------------------------------------------------------- families */
function anchors(level) {
  const list = [];
  for (const p of level.platforms) {
    const rad = ((p.angleDeg ?? 0) * Math.PI) / 180;
    for (const t of [0.08, 0.3, 0.5, 0.7, 0.92]) {
      const local = { x: p.x + p.width * t, y: p.y };
      const world = rot(local, { x: p.x + p.width / 2, y: p.y + p.height / 2 }, p.angleDeg ?? 0);
      list.push({ ...world, tag: `plat:${p.id}@${t}` });
    }
  }
  const cup = level.targetCup;
  list.push({ x: cup.x - 14, y: cup.y + 10, tag: 'cupL' });
  list.push({ x: cup.x + cup.width + 14, y: cup.y + 10, tag: 'cupR' });
  return list;
}

function candidateSolutions(level) {
  const cands = [];
  const cup = level.targetCup;
  const cupCx = cup.x + cup.width / 2;
  const cupMouthY = cup.y + 6;
  const spawn = level.ballSpawn;
  const anch = anchors(level);

  const push = (strokes, label) => {
    if (!strokes || strokes.length === 0) return;
    if (strokes.some((s) => s.length < 2 || polylineLength(s) < PhysicsConfig.minStrokeLength)) return;
    cands.push({ strokes, label });
  };

  // A. Single ramps under the ball spawn (floating catch ramps).
  for (const drop of [70, 110, 150, 190, 230]) {
    for (const angle of [-40, -32, -26, -20, -14, -8, 8, 14, 20, 26, 32, 40]) {
      const len = 150;
      const rad = (angle * Math.PI) / 180;
      const cx = spawn.x + (Math.cos(rad) * len) / 2;
      const cy = spawn.y + drop + (Math.sin(rad) * len) / 2;
      if (cx < 30 || cx > W - 30 || cy > H - 40) continue;
      push([rampAt(cx, cy, len, angle)], `spawnRamp d${drop} a${angle}`);
    }
  }

  // B. Braced ramps between platform anchors (surface-to-surface planks).
  for (let i = 0; i < anch.length; i += 1) {
    for (let j = i + 1; j < anch.length; j += 1) {
      const a = anch[i];
      const b = anch[j];
      const d = dist(a, b);
      if (d < 70 || d > 330) continue;
      if (Math.abs(a.y - b.y) < 10) continue; // ignore flat planks between equal heights
      push([line(a, b, Math.round(d / 14))], `plank ${a.tag}->${b.tag}`);
    }
  }

  // C. Ramps anchored to platform surface aimed into the cup mouth.
  for (const a of anch) {
    for (const dropY of [0, 30, 60]) {
      const b = { x: cupCx, y: cupMouthY - dropY };
      const d = dist(a, b);
      if (d >= 60 && d <= 320) {
        push([line(a, b, Math.round(d / 14))], `cupRamp ${a.tag}`);
      }
    }
  }

  // D. V chocks: two segments sharing a low point, resting between anchors.
  for (const a of anch) {
    for (const b of anch) {
      if (a === b) continue;
      const span = dist(a, b);
      if (span < 110 || span > 300) continue;
      const midX = (a.x + b.x) / 2;
      const midY = Math.max(a.y, b.y) + 55;
      if (midY > H - 30) continue;
      push([polyline([a, { x: midX, y: midY }, b])], `chock ${a.tag}/${b.tag}`);
    }
  }

  // E. Triangle wedges resting on one platform (classic chock).
  for (const a of anch) {
    for (const len of [90, 130, 170]) {
      for (const angle of [70, 90, 110]) {
        const rad = (angle * Math.PI) / 180;
        const apex = { x: a.x + Math.cos(rad) * len, y: a.y + Math.sin(rad) * len };
        const base = { x: a.x + Math.cos(rad) * len * 1.6, y: a.y + Math.sin(rad) * len * 0.2 };
        if (apex.y > H - 20 || base.y > H - 10 || apex.x < 20 || apex.x > W - 20) continue;
        push([polyline([a, apex, { x: base.x, y: a.y }, a])], `wedge ${a.tag} ${len}@${angle}`);
      }
    }
  }

  return cands;
}

function polylineLength(pts) {
  let total = 0;
  for (let i = 1; i < pts.length; i += 1) total += dist(pts[i - 1], pts[i]);
  return total;
}

/* ------------------------------------------------------------------ search */
const Inf = Infinity;
const levelIds = process.argv.slice(2).map(Number).filter(Number.isFinite);
const targets = levelIds.length > 0 ? ALL_LEVELS.filter((l) => levelIds.includes(l.id)) : ALL_LEVELS;

const best = {};
let solved = 0;
let attempts = 0;

for (const level of targets) {
  const cands = candidateSolutions(level);
  let winner = null;
  for (const c of cands) {
    attempts += 1;
    const res = simulate(level, c.strokes);
    if (res.solved) {
      const ink = c.strokes.reduce((s, st) => s + polylineLength(st), 0);
      if (!winner || ink < winner.ink) {
        winner = { ...res, ink, strokes: c.strokes, label: c.label };
      }
    }
    if (winner && attempts % 7 === 0) break; // early exit once a clean solve exists
  }
  if (winner) {
    solved += 1;
    best[level.id] = winner.strokes.map((s) =>
      s.map((p) => ({ x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 }))
    );
    console.log(
      `L${String(level.id).padStart(2)} ${level.title.padEnd(24)} SOLVED  ${winner.label.padEnd(30)} ink=${winner.ink.toFixed(0)} steps=${winner.steps}`
    );
  } else {
    console.log(`L${String(level.id).padStart(2)} ${level.title.padEnd(24)} UNSOLVED (${cands.length} candidates)`);
  }
}

console.log(`\n${solved}/${targets.length} levels solved (${attempts} simulations)`);
fs.mkdirSync('.tmp-solutions', { recursive: true });
const outPath = '.tmp-solutions/optimized.json';
let merged = {};
if (fs.existsSync(outPath)) {
  try {
    merged = JSON.parse(fs.readFileSync(outPath, 'utf8'));
  } catch {
    merged = {};
  }
}
fs.writeFileSync(outPath, JSON.stringify({ ...merged, ...best }, null, 2));
console.log(`solutions written to ${outPath}`);

cleanup(outDir);
