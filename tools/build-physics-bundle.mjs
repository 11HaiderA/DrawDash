import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Builds the typed physics/level modules for the headless solver/simulation
 * tools. Mirrors tests/run-physics-tests.mjs so both share identical maths.
 * The output directory is intentionally inside the repo's ignored tmp folder.
 */
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, '.tmp-test-build');

const toPosix = (p) => p.replace(/\\/g, '/');

export function buildPhysicsBundle() {
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });

  const tempTsConfig = path.join(outDir, 'tsconfig.tools.json');
  fs.writeFileSync(
    tempTsConfig,
    JSON.stringify(
      {
        compilerOptions: {
          strict: true,
          target: 'ES2022',
          module: 'commonjs',
          esModuleInterop: true,
          skipLibCheck: true,
          noEmit: false,
          outDir: toPosix(outDir),
          rootDir: toPosix(rootDir),
          paths: { '@/*': [toPosix(path.join(rootDir, 'src/*'))] },
        },
        include: [
          toPosix(path.join(rootDir, 'src/physics/**/*.ts')),
          toPosix(path.join(rootDir, 'src/gameplay/**/*.ts')),
          toPosix(path.join(rootDir, 'src/levels/**/*.ts')),
          toPosix(path.join(rootDir, 'src/services/pentatonic.ts')),
          toPosix(path.join(rootDir, 'src/constants/physics.ts')),
          toPosix(path.join(rootDir, 'src/constants/playfield.ts')),
          toPosix(path.join(rootDir, 'src/constants/worlds.ts')),
          toPosix(path.join(rootDir, 'src/types/**/*.ts')),
        ],
      },
      null,
      2
    ),
    'utf8'
  );

  execFileSync(
    process.execPath,
    [path.join(rootDir, 'node_modules', 'typescript', 'bin', 'tsc'), '-p', tempTsConfig],
    { cwd: rootDir, stdio: 'inherit' }
  );

  const preloadPath = path.join(outDir, 'alias-hook.cjs');
  fs.writeFileSync(
    preloadPath,
    `const Module = require('module');
const path = require('path');
const origResolve = Module._resolveFilename;
const srcRoot = ${JSON.stringify(path.join(outDir, 'src'))};
Module._resolveFilename = function (request, parent, isMain, options) {
  if (request.startsWith('@/')) {
    request = path.join(srcRoot, request.slice(2));
  }
  return origResolve.call(this, request, parent, isMain, options);
};
`,
    'utf8'
  );

  return { outDir, preloadPath };
}

export function cleanup(outDir) {
  fs.rmSync(outDir, { recursive: true, force: true });
}
