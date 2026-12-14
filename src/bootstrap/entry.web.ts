// Web: load CanvasKit (Skia's WebAssembly engine) before expo-router evaluates any
// module that constructs the Skia API from globalThis.CanvasKit.
import { bootRouter } from './boot';

function showBootFailure(message: string): void {
  if (typeof document === 'undefined') return;
  const root = document.getElementById('root');
  if (!root) return;
  root.innerHTML = `<div style="font:16px system-ui;padding:24px;color:#333">${message}</div>`;
}

(async () => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires, global-require
    const CanvasKitInit = require('canvaskit-wasm/bin/full/canvaskit');
    const CanvasKit = await CanvasKitInit({ locateFile: () => '/canvaskit.wasm' });
    (globalThis as unknown as { CanvasKit: unknown }).CanvasKit = CanvasKit;
    bootRouter();
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('[DrawDash] Failed to load CanvasKit:', error);
    showBootFailure(
      'Could not load the drawing engine (canvaskit.wasm).<br/>Run <code>npm start</code> so the setup script stages it, then reload.'
    );
  }
})();
