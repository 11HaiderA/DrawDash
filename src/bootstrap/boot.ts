/** Starts expo-router. Kept separate so the web variant can await CanvasKit first. */
export function bootRouter(): void {
  // eslint-disable-next-line @typescript-eslint/no-var-requires, global-require
  require('expo-router/entry');
}
