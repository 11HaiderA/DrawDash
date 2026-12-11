import { createRequire } from 'node:module';
import path from 'node:path';
import { buildPhysicsBundle, cleanup } from './build-physics-bundle.mjs';

const require = createRequire(import.meta.url);
const { outDir, preloadPath } = buildPhysicsBundle();
require(preloadPath);
const { ALL_LEVELS } = require(path.join(outDir, 'src/levels/index.js'));
const { PhysicsConfig } = require(path.join(outDir, 'src/constants/physics.js'));
const { DrawDashPhysicsWorld, prepareStroke, doesStrokePenetrateEnvironment } = require(path.join(outDir, 'src/physics/index.js'));

const lvl = ALL_LEVELS[Number(process.argv[2] ?? 1) - 1];
const strokes = process.argv[3] ? JSON.parse(process.argv[3]) : [];
console.log(JSON.stringify(lvl, null, 1).slice(0, 800));
const w = new DrawDashPhysicsWorld(lvl);
for (const s of strokes) {
  const p = prepareStroke(s);
  console.log('prepared valid=', p.valid, 'pen=', p.valid ? doesStrokePenetrateEnvironment(p.originalPoints, w.getBallPosition(), lvl) : '-');
  if (p.valid) w.addDynamicStroke('x', p.originalPoints, p.physicsPoints, p.length);
}
for (let i = 0; i < 900; i++) {
  const r = w.step(PhysicsConfig.fixedTimestepMs);
  if (i % 20 === 0) {
    const p = w.getBallPosition();
    console.log(i, p.x.toFixed(1), p.y.toFixed(1), 'v', w.getBallVelocity().x.toFixed(2), w.getBallVelocity().y.toFixed(2));
  }
  if (r.status !== 'running') { console.log('TERMINAL', r.status, 'step', i, 'at', JSON.stringify(w.getBallPosition())); break; }
}
cleanup(outDir);
