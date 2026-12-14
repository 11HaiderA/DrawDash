import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Stages CanvasKit's wasm binary into public/ so the web build can load it.
 *
 * Skia on web is powered by CanvasKit (a WebAssembly build of Skia). index.js
 * loads it before expo-router boots, requesting `/canvaskit.wasm`. Expo serves
 * anything in public/ at the web root, so the binary just needs to be there.
 *
 * Runs automatically via the npm `prestart` / `preweb` hooks.
 */
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'node_modules', 'canvaskit-wasm', 'bin', 'full', 'canvaskit.wasm');
const publicDir = path.join(root, 'public');
const dest = path.join(publicDir, 'canvaskit.wasm');

if (!fs.existsSync(src)) {
  console.error(`[stage-web-canvaskit] Missing ${src}. Run npm install first.`);
  process.exit(1);
}

fs.mkdirSync(publicDir, { recursive: true });
if (!fs.existsSync(dest) || fs.statSync(dest).size !== fs.statSync(src).size) {
  fs.copyFileSync(src, dest);
  console.log('[stage-web-canvaskit] staged public/canvaskit.wasm');
} else {
  console.log('[stage-web-canvaskit] public/canvaskit.wasm already up to date');
}
