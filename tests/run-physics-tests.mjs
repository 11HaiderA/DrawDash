import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, '.tmp-test-build');

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

const toPosix = (p) => p.replace(/\\/g, '/');

try {
  const tempTsConfig = path.join(outDir, 'tsconfig.test.json');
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
          paths: {
            '@/*': [toPosix(path.join(rootDir, 'src/*'))],
          },
        },
        include: [
          toPosix(path.join(rootDir, 'src/physics/**/*.ts')),
          toPosix(path.join(rootDir, 'src/levels/**/*.ts')),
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

  const testArg = process.argv[2] === 'levels' ? 'tests/levels.test.mjs' : process.argv[2] === 'all' ? null : 'tests/physics.test.mjs';
  const testFiles = testArg
    ? [path.join(rootDir, testArg)]
    : [
        path.join(rootDir, 'tests/physics.test.mjs'),
        path.join(rootDir, 'tests/levels.test.mjs'),
      ];

  execFileSync(
    process.execPath,
    ['--require', preloadPath, '--test', ...testFiles],
    { cwd: rootDir, stdio: 'inherit' }
  );
} finally {
  fs.rmSync(outDir, { recursive: true, force: true });
}
