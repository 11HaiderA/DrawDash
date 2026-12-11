import { createRequire } from 'node:module';
import path from 'node:path';
import { buildPhysicsBundle, cleanup } from './build-physics-bundle.mjs';

/**
 * Headless trajectory search used to *prove* every level is solvable before it
 * ships. For each level it tries candidate player strokes (line ramps, bowls,
 * V-funnels, horizontal bridges) at a coarse grid, simulates each in the real
 * Matter.js world, and reports the best verified solution.
 *
 * Usage:  node tools/solve.mjs [levelIds...]
 */
const require = createRequire(import.meta.url);
const { outDir, preloadPath } = buildPhysicsBundle();
// Install the '@/...' resolver before requiring compiled modules.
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

/* ------------------------------------------------------------------ helpers */
const lerp = (a, b, t) => a + (b - a) * t;

function line(a, b, samples = 8) {
  const pts = [];
  for (let i = 0; i <= samples; i += 1) {
    const t = i / samples;
    pts.push({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });
  }
  return pts;
}

/** Straight ramp at angleDeg below horizontal, starting at (x, y). */
function ramp(x, y, length, angleDeg) {
  const rad = (angleDeg * Math.PI) / 180;
  const end = { x: x + Math.cos(rad) * length, y: y + Math.sin(rad) * length };
  return line({ x, y }, end, Math.max(4, Math.round(length / 16)));
}

/** Straight ramp centred at cx,cY with length and angle. */
function centredRamp(cx, cy, length, angleDeg) {
  const rad = (angleDeg * Math.PI) / 180;
  const dx = (Math.cos(rad) * length) / 2;
  const dy = (Math.sin(rad) * length) / 2;
  return line({ x: cx - dx, y: cy - dy }, { x: cx + dx, y: cy + dy }, Math.max(4, Math.round(length / 16)));
}

/** Broad open-top bowl centred at cx (three segments each side). */
function bowl(cx, mouthY, halfWidth, depth, segments = 6) {
  const pts = [];
  const leftTop = { x: cx - halfWidth, y: mouthY };
  const bottom = { x: cx, y: mouthY + depth };
  const rightTop = { x: cx + halfWidth, y: mouthY };
  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    // quadratic bezier through bottom
    const x = lerp(lerp(leftTop.x, bottom.x, t), lerp(bottom.x, rightTop.x, t), t);
    const y = lerp(lerp(leftTop.y, bottom.y, t), lerp(bottom.y, rightTop.y, t), t);
    pts.push({ x, y });
  }
  return pts;
}

/** V funnel centred at cx feeding a narrow throat. */
function funnel(cx, mouthY, mouthWidth, throatY, throatWidth = 26) {
  const halfMouth = mouthWidth / 2;
  const halfThroat = throatWidth / 2;
  const pts = [];
  const steps = 6;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    pts.push({ x: lerp(cx - halfMouth, cx - halfThroat, t), y: lerp(mouthY, throatY, t) });
  }
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    pts.push({ x: lerp(cx - halfThroat, cx - halfMouth, t), y: lerp(throatY, mouthY, t) });
  }
  return pts;
}

function simulate(level, strokes, maxSteps = 1100) {
  const world = new DrawDashPhysicsWorld(level);
  let totalInk = 0;
  let minY = Infinity;
  let minX = Infinity;
  let maxX = -Infinity;
  for (let i = 0; i < strokes.length; i += 1) {
    const raw = strokes[i];
    const prepared = prepareStroke(raw);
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
    totalInk += entity.length;
  }

  for (let step = 0; step < maxSteps; step += 1) {
    const report = world.step(PhysicsConfig.fixedTimestepMs);
    const p = world.getBallPosition();
    minY = Math.min(minY, p.y);
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    if (report.status === 'completed') {
      world.destroy();
      return { solved: true, totalInk, steps: step + 1, minY, minX, maxX };
    }
    if (report.status === 'failed') {
      world.destroy();
      return { solved: false, reason: report.failedByHazard ? 'hazard' : 'oob', steps: step + 1, minY, minX, maxX };
    }
  }
  world.destroy();
  return { solved: false, reason: 'timeout' };
}

/* --------------------------------------------------------------- candidates */
function candidateStrokes(level) {
  const cup = level.targetCup;
  const cupCx = cup.x + cup.width / 2;
  const cupMouthY = cup.y;
  const spawn = level.ballSpawn;
  const out = [];

  const add = (strokes, label) => {
    if (strokes && strokes.length > 0 && strokes.every((s) => s.length >= 2)) {
      out.push({ strokes, label });
    }
  };

  // 1. Catch the ball directly under the spawn and funnel toward the cup.
  const funnelCx = lerp(spawn.x, cupCx, 0.62);
  const funnelMouthY = Math.max(spawn.y + 70, Math.min(cupMouthY - 150, spawn.y + 160));
  if (spawn.y < cupMouthY - 90) {
    add([funnel(funnelCx, funnelMouthY, 170, funnelMouthY + 90, 30)], 'funnel');
    add([bowl(funnelCx, funnelMouthY, 90, 52)], 'bowl');
  }

  // 2. Ramp angled toward the cup from under spawn.
  for (const angle of [16, 24, 32, -16, -24, -32]) {
    const len = 150;
    const startX = spawn.x;
    const startY = spawn.y + 80;
    const rad = (angle * Math.PI) / 180;
    const endX = startX + Math.cos(rad) * len;
    const endY = startY + Math.sin(rad) * len;
    if (endX > 20 && endX < W - 20) {
      add([ramp(startX, startY, len, angle)], `ramp${angle}`);
    }
  }

  // 3. Vertical drop chute: two parallel walls under the spawn guiding down.
  if (Math.abs(spawn.x - cupCx) < 120 && spawn.y < cupMouthY) {
    const left = { x: spawn.x - 30, y: spawn.y + 60 };
    const right = { x: spawn.x + 30, y: spawn.y + 60 };
    add([line(left, { x: left.x, y: cupMouthY - 40 }, 6)], 'left wall');
  }

  // 4. Catch platform slightly below spawn + ramp into the cup mouth.
  const catchY = spawn.y + 130;
  if (catchY < cupMouthY - 120) {
    add([centredRamp(cupCx, cupMouthY - 120, 120, 10)], 'high bridge');
  }

  // 5. Cup rim ramp (guide into mouth).
  add([ramp(cupCx - 110, cupMouthY - 60, 130, 18)], 'rim ramp');
  add([ramp(cupCx + 110, cupMouthY - 60, 130, 162)], 'rim ramp2');

  return out;
}

/* ---------------------------------------------------------------- main loop */
const levelIds = process.argv.slice(2).map(Number).filter(Number.isFinite);
const targets = levelIds.length > 0 ? ALL_LEVELS.filter((l) => levelIds.includes(l.id)) : ALL_LEVELS;

const results = {};
let solvedCount = 0;

for (const level of targets) {
  const candidates = candidateStrokes(level);
  let best = null;
  for (const candidate of candidates) {
    const res = simulate(level, candidate.strokes);
    if (res.solved) {
      if (!best || res.totalInk < best.totalInk) {
        best = { ...res, strokes: candidate.strokes, label: candidate.label };
      }
    }
  }
  if (best) {
    solvedCount += 1;
    results[level.id] = best.strokes.map((s) => s.map((p) => ({ x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 })));
    console.log(`L${level.id} ${level.title.padEnd(22)} SOLVED  via ${best.label}  ink=${best.totalInk.toFixed(0)} steps=${best.steps}`);
  } else {
    console.log(`L${level.id} ${level.title.padEnd(22)} ---- UNSOLVED by candidate generator`);
  }
}

console.log(`\n${solvedCount}/${targets.length} solved by candidates`);

import fs from 'node:fs';
fs.mkdirSync('.tmp-solutions', { recursive: true });
fs.writeFileSync('.tmp-solutions/candidates.json', JSON.stringify(results, null, 2));

cleanup(outDir);
