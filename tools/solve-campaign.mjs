import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { buildPhysicsBundle, cleanup } from './build-physics-bundle.mjs';

/**
 * Campaign solver: reads a JSON array of LevelDefinition drafts, runs the
 * design-guided search on each, and writes the verified strokes back into
 * `.author/campaign-solutions.json` keyed by level id.
 *
 *   node tools/solve-campaign.mjs /tmp/world1_draft.json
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
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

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

function arc(cx, cy, rx, ry, a0, a1, n = 18) {
  const pts = [];
  for (let i = 0; i <= n; i += 1) {
    const a = a0 + ((a1 - a0) * i) / n;
    pts.push({ x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry });
  }
  return pts;
}

function runSim(level, strokes, { maxSteps = 1000, record = false } = {}) {
  const world = new DrawDashPhysicsWorld(level);
  let ink = 0;
  for (const rawStroke of strokes) {
    // Test exactly what gets persisted (1-decimal rounding) so verification is stable.
    const raw = rawStroke.map((pt) => ({ x: +pt.x.toFixed(1), y: +pt.y.toFixed(1) }));
    const prepared = prepareStroke(raw);
    if (!prepared.valid) return { ok: false, reason: 'too_short' };
    if (doesStrokePenetrateEnvironment(prepared.originalPoints, world.getBallPosition(), level)) {
      world.destroy();
      return { ok: false, reason: 'penetration' };
    }
    const support = classifyStrokeSupport(level, prepared.originalPoints);
    const entity = world.addDynamicStroke('s', prepared.originalPoints, prepared.physicsPoints, prepared.length, {
      anchored: support.anchored,
    });
    if (!entity) {
      world.destroy();
      return { ok: false, reason: 'add_failed' };
    }
    ink += entity.length;
  }
  const samples = [];
  for (let i = 0; i < maxSteps; i += 1) {
    const report = world.step(PhysicsConfig.fixedTimestepMs);
    if (record && i % 4 === 0) samples.push({ ...world.getBallPosition(), s: i });
    if (report.status === 'completed') {
      world.destroy();
      return { ok: true, ink, steps: i + 1 };
    }
    if (report.status === 'failed') {
      world.destroy();
      return { ok: false, reason: report.failedByHazard ? 'hazard' : 'bounds', steps: i + 1, samples };
    }
  }
  world.destroy();
  return { ok: false, reason: 'timeout', steps: maxSteps, samples };
}

function platformsUnder(level, point) {
  // Which platform surface is beneath this x at this y (nearest below within 120px)?
  for (const p of level.platforms) {
    const rad = ((p.angleDeg ?? 0) * Math.PI) / 180;
    const cx0 = p.x + p.width / 2;
    const cy0 = p.y + p.height / 2;
    const dx = point.x - cx0;
    const dy = point.y - cy0;
    const lx = dx * Math.cos(-rad) - dy * Math.sin(-rad);
    const ly = dx * Math.sin(-rad) + dy * Math.cos(-rad);
    if (Math.abs(lx) <= p.width / 2 + 8 && Math.abs(ly) <= p.height / 2 + 18) return p;
  }
  return null;
}

function candidates(level, freeSamples) {
  const cup = level.targetCup;
  const cupCx = cup.x + cup.width / 2;
  const mouthY = cup.y + 4;
  const spawn = level.ballSpawn;
  const steerRight = cupCx > spawn.x;
  const out = [];
  const add = (label, strokes) => {
    if (strokes.every((s) => s.length >= 2)) out.push({ label, strokes });
  };

  /* A. Launch ramps at the cup (single-stroke cheap solves for early levels) */
  for (const launchDx of [-120, -90, -60, -30, 0, 30, 60, 90, 120]) {
    for (const drop of [40, 70, 100, 130]) {
      const lip = { x: clamp(cupCx + launchDx, 24, W - 24), y: mouthY - drop };
      const exit = { x: clamp(cupCx + (steerRight ? 20 : -20), 24, W - 24), y: mouthY - 4 };
      add(`launch ${launchDx}`, [lines(lip, exit, 12)]);
    }
  }

  /* B. Catch ramps under the free path + cup launch */
  const pathPts = (freeSamples ?? []).filter((p) => p.x > 20 && p.x < W - 20 && p.y > 120 && p.y < H - 90);
  const stride = Math.max(1, Math.floor(pathPts.length / 12));
  for (let i = 0; i < pathPts.length; i += stride) {
    const p = pathPts[i];
    const lipY = p.y + 22;
    for (const dx of [-40, 0, 40]) {
      for (const tailDx of [90, 140, 190]) {
        const head = { x: clamp(p.x + dx, 26, W - 26), y: lipY };
        const tail = {
          x: clamp(p.x + dx + (steerRight ? tailDx : -tailDx), 26, W - 26),
          y: clamp(lipY + tailDx * 0.55, lipY + 30, H - 80),
        };
        const catchRamp = lines(head, tail, 14);
        for (const launchStyle of [0, 1, 2]) {
          const launches = [];
          if (launchStyle === 0) {
            launches.push(lines({ x: cupCx - 90, y: mouthY - 70 }, { x: cupCx + 24, y: mouthY - 4 }, 12));
          } else if (launchStyle === 1) {
            launches.push(lines({ x: cupCx + 90, y: mouthY - 70 }, { x: cupCx - 24, y: mouthY - 4 }, 12));
          } else {
            launches.push(lines({ x: cupCx, y: mouthY - 90 }, { x: cupCx + (steerRight ? 30 : -30), y: mouthY - 8 }, 12));
          }
          add(`catch@${p.x.toFixed(0)},${p.y.toFixed(0)}+launch${launchStyle}`, [catchRamp, launches[0]]);
        }
      }
    }
  }

  /* C. Bowls / V funnels under the path, optionally chuted toward the cup */
  for (let i = 0; i < pathPts.length; i += stride) {
    const p = pathPts[i];
    for (const half of [64, 88]) {
      const lip = p.y + 16;
      add(`v@${p.x.toFixed(0)},${p.y.toFixed(0)} w${half}`, [
        poly([
          { x: clamp(p.x - half, 20, W - 20), y: lip - 10 },
          { x: p.x + (steerRight ? 8 : -8), y: lip + 58 },
          { x: clamp(p.x + half, 20, W - 20), y: lip - 10 },
        ]),
      ]);
      add(`bowl@${p.x.toFixed(0)},${p.y.toFixed(0)} r${half}`, [arc(p.x, lip + 40, half, 40, Math.PI, Math.PI * 2)]);
    }
  }

  /* D. Direct cup launch when the ball rolls along a surface toward the cup
        at similar height (low-arc problems: L4 etc.) */
  const lastFree = (freeSamples ?? [])[(freeSamples ?? []).length - 1];
  if (lastFree && Math.abs(lastFree.y - (mouthY + 3)) < 120) {
    for (const lipDx of [-130, -100, -70, -40, 40, 70, 100, 130]) {
      const lip = { x: clamp(cupCx + lipDx, 24, W - 24), y: lastFree.y - 40 };
      const drop = { x: clamp(cupCx + (lipDx < 0 ? 24 : -24), 24, W - 24), y: mouthY - 3 };
      add(`lowLaunch ${lipDx}`, [lines(lip, drop, 12)]);
    }
  }

  /* E. Surface ramps on platforms whose lip meets the free path */
  for (const p of level.platforms) {
    for (const t of [0.15, 0.35, 0.55, 0.75]) {
      const rad = ((p.angleDeg ?? 0) * Math.PI) / 180;
      const cx0 = p.x + p.width / 2;
      const cy0 = p.y + p.height / 2;
      const lx = p.x + p.width * t - cx0;
      const ly = -p.height / 2 - 6;
      const surface = {
        x: cx0 + lx * Math.cos(rad) - ly * Math.sin(rad),
        y: cy0 + lx * Math.sin(rad) + ly * Math.cos(rad),
      };
      for (const len of [90, 130, 170]) {
        for (const angle of [10, 20, 30, -10, 40]) {
          const a = (angle * Math.PI) / 180;
          const end = {
            x: clamp(surface.x + Math.cos(a) * len * (angle > 0 ? 1 : 1), 24, W - 24),
            y: surface.y + Math.sin(a) * len,
          };
          if (end.y > H - 40) continue;
          add(`surf ${p.id}@${t} len${len} a${angle}`, [lines(surface, end, 14)]);
        }
      }
    }
  }

  return out;
}

/* ------------------------------------------------------------------- main */
const draftPath = process.argv[2];
let drafts;
if (draftPath === '--shipped') {
  // Solve against exactly what the game ships (src/levels/world*.ts).
  const { ALL_LEVELS } = require(path.join(outDir, 'src/levels/index.js'));
  drafts = JSON.parse(JSON.stringify(ALL_LEVELS));
  console.log(`loaded ${drafts.length} shipped levels`);
} else {
  drafts = JSON.parse(fs.readFileSync(draftPath, 'utf8'));
}
const outPath = '.author/campaign-solutions.json';
const levelPath = '.author/campaign-levels.json';
const inkPath = '.author/campaign-ink.json';
const loadJson = (p, fallback) => {
  if (!fs.existsSync(p)) return fallback;
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch {
    return fallback;
  }
};
let store = loadJson(outPath, {});
const levelStore = loadJson(levelPath, {});
const inkStore = loadJson(inkPath, {});

/** Nudges the cup in a small spiral so an otherwise-sound layout becomes solvable. */
function nudgeVariants(level) {
  const out = [];
  const offsets = [
    [0, 0],
    [-30, 0], [30, 0], [0, -30], [0, 30],
    [-60, 0], [60, 0], [0, -60], [0, 60],
    [-40, -40], [40, -40], [-40, 40], [40, 40],
  ];
  for (const [dx, dy] of offsets) {
    const cup = { ...level.targetCup };
    cup.x = clamp(cup.x + dx, 8, W - cup.width - 8);
    cup.y = clamp(cup.y + dy, 40, H - cup.height - 8);
    out.push({ ...level, targetCup: cup, __nudge: `${dx},${dy}` });
  }
  return out;
}


/* ------------------------------------------------------- staged beam search */
/** Generates ramp strokes that intercept the recorded ball path. */
function interceptStrokes(level, samples, existing) {
  const cup = level.targetCup;
  const cupCx = cup.x + cup.width / 2;
  const mouthY = cup.y + 6;
  const out = [];
  const pts = samples.filter((p) => p.x > 24 && p.x < W - 24 && p.y > 100 && p.y < H - 40);
  if (!pts.length) return out;
  const stride = Math.max(1, Math.floor(pts.length / 7));
  for (let i = 1; i < pts.length; i += stride) {
    const p = pts[i];
    const prev = pts[i - 1];
    const toCup = cupCx - p.x;
    const s = Math.sign(toCup) || 1;
    // how far below the current sample the ramp lip should sit
    for (const drop of [2, 10, 22]) {
      for (const angle of [4, 14, 24, 34, 44, 58]) {
        for (const len of [80, 130, 190]) {
          const a = (angle * Math.PI) / 180;
          const lip = { x: clamp(p.x - s * 8, 22, W - 22), y: p.y + drop };
          const end = {
            x: clamp(lip.x + s * Math.cos(a) * len, 22, W - 22),
            y: lip.y + Math.sin(a) * len,
          };
          if (end.y > H - 30 || end.y < 40) continue;
          // dedupe: skip if we already have a nearly identical stroke
          const near = existing.some(
            (st) => Math.hypot(st[0].x - lip.x, st[0].y - lip.y) < 14,
          );
          if (near) continue;
          out.push({ label: `i@${p.x.toFixed(0)},${p.y.toFixed(0)} a${angle} l${len} d${drop}`, strokes: [lines(lip, end, 14)] });
        }
      }
    }
  }
  return out;
}

/** Aim strokes straight at the cup mouth from a sample (final shot). */
function cupShots(level, samples, existing) {
  const cup = level.targetCup;
  const cupCx = cup.x + cup.width / 2;
  const mouthY = cup.y + 4;
  const out = [];
  const pts = samples.filter((p) => p.x > 24 && p.x < W - 24 && p.y > 80 && p.y < H - 30);
  const stride = Math.max(1, Math.floor(pts.length / 8));
  for (let i = 0; i < pts.length; i += stride) {
    const p = pts[i];
    for (const lipDx of [-70, -40, -15, 15, 40, 70]) {
      const lip = { x: clamp(cupCx + lipDx, 22, W - 22), y: clamp(Math.min(p.y, mouthY - 30) - 6, 90, H - 60) };
      for (const exitDx of [-14, 14]) {
        const exit = { x: clamp(cupCx + exitDx, 22, W - 22), y: mouthY - 2 };
        if (Math.hypot(exit.x - lip.x, exit.y - lip.y) < 30) continue;
        out.push({ label: `shot@${p.x.toFixed(0)},${p.y.toFixed(0)} ${lipDx}`, strokes: [lines(lip, exit, 12)] });
      }
    }
  }
  return out;
}

/** Beam search: up to `depth` strokes, each intercepting the current path. */
function stagedSearch(level, { depth = 3, beam = 3, verbose = false } = {}) {
  const seeds = [{ strokes: [], res: runSim(level, [], { record: true, maxSteps: 460 }) }];
  let frontier = seeds;
  let bestOverall = null;
  for (let d = 0; d < depth; d += 1) {
    const scored = [];
    for (const node of frontier) {
      const samples = node.res.samples ?? [];
      const candidates = [...cupShots(level, samples, node.strokes), ...interceptStrokes(level, samples, node.strokes)];
      let tried = 0;
      for (const c of candidates) {
        if (tried >= 150) break;
        tried += 1;
        const strokes = [...node.strokes, ...c.strokes];
        const res = runSim(level, strokes, { record: true, maxSteps: 520 });
        if (res.ok) {
          const total = strokes.reduce((sum, st, i) => sum + (res.perStrokeInk?.[i] ?? 0), 0);
          const candidate = { strokes, res, label: c.label, score: -1000 - (total || res.ink) };
          if (!bestOverall || candidate.score > bestOverall.score) bestOverall = candidate;
          continue;
        }
        const tail = (res.samples ?? []).slice(-1)[0];
        if (!tail) continue;
        const cupItem = level.targetCup;
        const cupCx = cupItem.x + cupItem.width / 2;
        const cupCy = cupItem.y + cupItem.height / 2;
        const d2 = Math.hypot(tail.x - cupCx, tail.y - cupCy);
        const score = -d2 - strokes.length * 25 - (res.reason === 'bounds' ? 400 : res.reason === 'hazard' ? 300 : 0);
        scored.push({ strokes, res, label: c.label, score });
      }
    }
    if (bestOverall) return bestOverall;
    scored.sort((a, b) => b.score - a.score);
    frontier = scored.slice(0, beam);
    if (!frontier.length) break;
    if (verbose) console.log(`    stage ${d + 1}: best d=${(-frontier[0].score).toFixed(0)}`);
  }
  return bestOverall;
}

const nudgeReport = {};
const summary = [];
for (const level of drafts) {
  const free = runSim(level, [], { record: true, maxSteps: 470 });
  const cands = candidates(level, free.samples);
  let best = null;
  let tried = 0;
  const limit = 420;
  for (const c of cands) {
    if (tried >= limit * 3) break;
    tried += 1;
    const res = runSim(level, c.strokes);
    if (res.ok && (!best || res.ink < best.ink)) {
      best = { ...res, ...c };
      // Once a clean cheap solve exists, stop early.
      if (res.ink <= level.inkThresholds.threeStarMaxLength) break;
    }
  }

  if (!best) {
    const staged = stagedSearch(level, { depth: 3, beam: 3 });
    if (staged) {
      const ink = staged.strokes.reduce((sum, st) => sum + st.length * 0, 0);
      // Recompute ink properly by replaying
      const replay = runSim(level, staged.strokes);
      best = { ok: true, ink: replay.ink ?? 0, steps: replay.steps, label: `staged x${staged.strokes.length} ${staged.label}`, strokes: staged.strokes };
      console.log(`  L${level.id} staged(${staged.strokes.length}) solved`);
    }
  }

  const allowNudge = draftPath !== '--shipped';
  if (!best && allowNudge) {
    // Third pass: allow the cup itself to move slightly so the puzzle stays solvable.
    for (const variant of nudgeVariants(level)) {
      if (best) break;
      const free2 = runSim(variant, [], { record: true, maxSteps: 460 });
      const cands2 = candidates(variant, free2.samples);
      for (const c of cands2) {
        const res = runSim(variant, c.strokes, { maxSteps: 1000 });
        if (res.ok) {
          best = { ...res, ...c };
          nudgeReport[level.id] = variant.targetCup;
          break;
        }
      }
    }
  }

  if (best) {
    store[level.id] = best.strokes.map((s) => s.map((p) => ({ x: +p.x.toFixed(1), y: +p.y.toFixed(1) })));
    levelStore[level.id] = { ...level, targetCup: nudgeReport[level.id] ?? level.targetCup };
    inkStore[level.id] = { ink: Math.round(best.ink), steps: best.steps, strokes: best.strokes.length };
    const nudged = nudgeReport[level.id] ? ` NUDGE cup=${nudgeReport[level.id].x},${nudgeReport[level.id].y}` : '';
    const line = `L${String(level.id).padStart(2)} SOLVED  ${best.label.padEnd(34)} ink=${best.ink.toFixed(0)}  cands=${cands.length}${nudged}`;
    console.log(line);
    summary.push({ id: level.id, solved: true, ink: best.ink });
  } else {
    const line = `L${String(level.id).padStart(2)} UNSOLVED free=${free.reason ?? 'running'} cands=${cands.length}`;
    console.log(line);
    summary.push({ id: level.id, solved: false });
  }
}

fs.writeFileSync(outPath, JSON.stringify(store, null, 2));
fs.writeFileSync(levelPath, JSON.stringify(levelStore, null, 2));
fs.writeFileSync(inkPath, JSON.stringify(inkStore, null, 2));
const solvedCount = summary.filter((s) => s.solved).length;
console.log(`\n${solvedCount}/${drafts.length} solved -> ${outPath}`);
cleanup(outDir);
