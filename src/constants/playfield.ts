/**
 * Locked logical playfield dimensions and uniform scaling helpers (GDD Section 25).
 * Physics and level layouts always run in 400 x 700 logical units.
 */
export const LOGICAL_PLAYFIELD = {
  width: 400,
  height: 700,
} as const;

export interface PlayfieldTransform {
  scale: number;
  offsetX: number;
  offsetY: number;
  renderWidth: number;
  renderHeight: number;
}

/**
 * Computes uniform scaling centered within the available safe-area container.
 */
export function computePlayfieldTransform(
  containerWidth: number,
  containerHeight: number
): PlayfieldTransform {
  if (containerWidth <= 0 || containerHeight <= 0) {
    return {
      scale: 1,
      offsetX: 0,
      offsetY: 0,
      renderWidth: LOGICAL_PLAYFIELD.width,
      renderHeight: LOGICAL_PLAYFIELD.height,
    };
  }

  const scale = Math.min(
    containerWidth / LOGICAL_PLAYFIELD.width,
    containerHeight / LOGICAL_PLAYFIELD.height
  );
  const renderWidth = LOGICAL_PLAYFIELD.width * scale;
  const renderHeight = LOGICAL_PLAYFIELD.height * scale;

  return {
    scale,
    offsetX: (containerWidth - renderWidth) / 2,
    offsetY: (containerHeight - renderHeight) / 2,
    renderWidth,
    renderHeight,
  };
}

/**
 * Converts screen-space coordinates (relative to the playfield viewport)
 * into logical 400 x 700 playfield coordinates.
 */
export function screenToLogicalPoint(
  screenX: number,
  screenY: number,
  transform: PlayfieldTransform
): { x: number; y: number; isInsidePlayfield: boolean } {
  const x = (screenX - transform.offsetX) / transform.scale;
  const y = (screenY - transform.offsetY) / transform.scale;
  const isInsidePlayfield =
    x >= 0 &&
    x <= LOGICAL_PLAYFIELD.width &&
    y >= 0 &&
    y <= LOGICAL_PLAYFIELD.height;

  return { x, y, isInsidePlayfield };
}
