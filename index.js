// Custom entry point (referenced by package.json "main").
//
// On native, Skia is built in, so we hand over to expo-router immediately.
// On web, Skia is powered by CanvasKit (WebAssembly). CanvasKit must be loaded
// before expo-router (and every screen that imports Skia) is evaluated, so we
// load it first and then hand over.

require('./src/bootstrap/entry');
