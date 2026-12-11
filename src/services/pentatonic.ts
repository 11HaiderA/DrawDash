import { PhysicsConfig } from '@/constants/physics';
import { LOGICAL_PLAYFIELD } from '@/constants/playfield';

export type PentatonicNoteKey =
  | 'c4'
  | 'd4'
  | 'g4'
  | 'a4'
  | 'd5'
  | 'e5'
  | 'g5'
  | 'a5'
  | 'c6'
  | 'd6';

/**
 * Top-to-bottom 5-band C-Major pentatonic pitch pairs (Spec 4.3).
 * Each band owns two adjacent scale tones so a vertical glide reads as a
 * gentle melodic run instead of a single repeated ping.
 */
export const PENTATONIC_BANDS: ReadonlyArray<readonly [PentatonicNoteKey, PentatonicNoteKey]> = [
  ['c6', 'd6'], // Top 20%      — bright, airy crystal ping
  ['g5', 'a5'], // Upper-mid    — melodic, chime-like
  ['d5', 'e5'], // Centre       — balanced, warm marimba
  ['g4', 'a4'], // Lower-mid    — deep, round resonance
  ['c4', 'd4'], // Bottom 20%   — grounded, woody acoustic tone
];

export const PENTATONIC_NOTE_KEYS: ReadonlyArray<PentatonicNoteKey> = [
  'c4',
  'd4',
  'g4',
  'a4',
  'd5',
  'e5',
  'g5',
  'a5',
  'c6',
  'd6',
];

/** Maps a logical canvas Y to its pentatonic band index (0 = top). */
export function bandIndexForY(logicalY: number, playfieldHeight: number = LOGICAL_PLAYFIELD.height): number {
  const ratio = clamp01(logicalY / Math.max(1, playfieldHeight));
  return Math.min(PENTATONIC_BANDS.length - 1, Math.floor(ratio * PENTATONIC_BANDS.length));
}

/**
 * Chooses the note for a logical Y position.
 * `step` alternates inside the band so repeated strokes at nearly the same
 * height arpeggiate instead of stuttering on one tone.
 */
export function noteForKey(logicalY: number, step: number, playfieldHeight: number = LOGICAL_PLAYFIELD.height): PentatonicNoteKey {
  const ratio = clamp01(logicalY / Math.max(1, playfieldHeight));
  const bandIndex = Math.min(
    PENTATONIC_BANDS.length - 1,
    Math.floor(ratio * PENTATONIC_BANDS.length)
  );
  const pair = PENTATONIC_BANDS[bandIndex];
  const intra = ratio * PENTATONIC_BANDS.length - bandIndex;
  if (intra < 0.35) return pair[1];
  if (intra > 0.65) return pair[0];
  return pair[Math.abs(step) % 2];
}

/**
 * Spec 4.4 — distance-based rhythmic pacing. Returns a note spacing in the
 * 45–55 px window; low (bottom) octaves breathe slightly slower so phrases
 * feel grounded, while the top octaves are allowed to accelerate a little.
 */
export function noteSpacingForY(
  logicalY: number,
  playfieldHeight: number = LOGICAL_PLAYFIELD.height
): number {
  const ratio = clamp01(logicalY / Math.max(1, playfieldHeight));
  return (
    PhysicsConfig.inkNoteSpacingMin +
    (PhysicsConfig.inkNoteSpacingMax - PhysicsConfig.inkNoteSpacingMin) * ratio
  );
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(0.9999, v));
}

/**
 * Distance-driven ink note scheduler. Feed it cumulative stroke length; it
 * reports how many notes should fire and the residual length carried forward.
 * Stationary fingers emit nothing because no length accumulates.
 */
export class InkNotePacer {
  private carry = 0;
  private step = 0;
  private lastLogicalY = LOGICAL_PLAYFIELD.height / 2;

  reset(): void {
    this.carry = 0;
    this.step = 0;
    this.lastLogicalY = LOGICAL_PLAYFIELD.height / 2;
  }

  /** Call on each stroke sample; returns the notes earned by the distance travelled. */
  advance(distanceDelta: number, logicalY: number): PentatonicNoteKey[] {
    if (!Number.isFinite(distanceDelta) || distanceDelta <= 0) return [];
    this.lastLogicalY = logicalY;
    this.carry += distanceDelta;
    const spacing = noteSpacingForY(logicalY);
    const notes: PentatonicNoteKey[] = [];
    // Guard against pathological deltas (fast flicks) firing a whole chord.
    let budget = 3;
    while (this.carry >= spacing && budget > 0) {
      this.carry -= spacing;
      notes.push(noteForKey(this.lastLogicalY, this.step));
      this.step += 1;
      budget -= 1;
    }
    if (this.carry > spacing * 2) {
      this.carry = 0;
    }
    return notes;
  }
}
