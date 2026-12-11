/**
 * Official DrawDash color palette (GDD Section 2.2).
 * Strict consistency across all screens, overlays, and canvas elements.
 */
export const Colors = {
  /** Base Canvas — 60% usage (backgrounds, open drawing area, modal cards) */
  pureWhite: '#FFFFFF',
  /** Subtle Texture — notebook lines, margins, doodles, secondary surfaces */
  paleIceBlue: '#E6F3F5',
  /** Primary Hero — 15% usage (main ball, primary buttons, active UI, highlights) */
  brightSkyCyan: '#00C4E6',
  /** Secondary Hero — 10% usage (target cup, star accents, important highlights) */
  bubblegumPink: '#FF549A',
  /** Environment — 10% usage (platforms, walls, obstacles, headers, secondary controls) */
  deepCeruleanTeal: '#008FA3',
  /** Interactive Ink — 5% usage (player strokes, eyes, important text, outlines) */
  pureBlack: '#000000',

  /** Soft tinted surface helpers derived from official palette */
  cyanSoft: 'rgba(0, 196, 230, 0.12)',
  pinkSoft: 'rgba(255, 84, 154, 0.14)',
  tealSoft: 'rgba(0, 143, 163, 0.10)',
  overlayScrim: 'rgba(0, 143, 163, 0.28)',
  blackMuted: 'rgba(0, 0, 0, 0.62)',
  blackSubtle: 'rgba(0, 0, 0, 0.36)',

  /** Golden trophy accent reserved strictly for the Level 60 Finale trophy */
  trophyGold: '#F4B400',
  trophyGoldHighlight: '#FFE066',

  /* ---- Cinematic Juice accents (Spec v1.0) ---- */
  /** Ghost trajectory trail — muted pale teal at 22% alpha (Spec 3.3) */
  ghostTeal: 'rgba(0, 143, 163, 0.22)',
  ghostTealSolid: '#008FA3',
  /** Celebration star-burst gold (Spec 2.3) */
  burstGold: '#FFB800',
  /** Laser hazard red-violet used only for hazard teeth/scan lines */
  hazardCoral: '#FF6B6B',
  hazardGlow: 'rgba(255, 107, 107, 0.22)',
  /** Anti-gravity / flip zone accent (reuse deep teal, low alpha) */
  gravityZone: 'rgba(0, 196, 230, 0.10)',
  goalGold: '#FFD34D',
} as const;
