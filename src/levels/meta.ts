import { LevelDefinition, LevelMeta, LevelState } from '@/types/game';
import { SaveData } from '@/types/progress';

/**
 * Metadata that gives every level a distinct identity in the journey map:
 * what it teaches (focus), a 2-3 word skill tag, and a difficulty tier.
 * Level definitions store `objective` + `focus`; the tag/tier derive here so
 * the 60 levels stay declarative and typo-proof.
 */
const FOCUS_TAGS: Record<LevelMeta['focus'], string> = {
  platform: 'Gravity & slopes',
  funnel: 'Funnels',
  balance: 'Balance',
  spinner: 'Timing',
  mover: 'Moving parts',
  bumper: 'Pinball ricochet',
  hazard: 'Laser dodging',
  spike: 'Spike walls',
  wind: 'Wind riding',
  flip: 'Anti-gravity',
  minefield: 'Hazard maze',
  precision: 'Precision drop',
};

export function getLevelMeta(level: LevelDefinition): LevelMeta {
  const tier: LevelMeta['tier'] = level.worldId === 1 ? 1 : level.worldId === 2 ? 2 : 3;
  const focus = level.focus ?? 'platform';
  return { focus, tag: level.objective ? FOCUS_TAGS[focus] : FOCUS_TAGS.platform, tier };
}

/** The next level the player should attempt (clamped to the journey end). */
export function getNextPlayableLevel(save: SaveData, totalLevels: number): number {
  return Math.max(1, Math.min(totalLevels, save.highestUnlockedLevel));
}

export interface JourneySummary {
  solved: number;
  total: number;
  stars: number;
  maxStars: number;
  current: number;
  currentWorld: number;
}

export function summarizeJourney(save: SaveData, totalLevels: number): JourneySummary {
  let solved = 0;
  let stars = 0;
  for (const record of Object.values(save.levels)) {
    if (record.completed) solved += 1;
    stars += record.bestStars;
  }
  const current = getNextPlayableLevel(save, totalLevels);
  return {
    solved,
    total: totalLevels,
    stars,
    maxStars: totalLevels * 3,
    current,
    currentWorld: current <= 20 ? 1 : current <= 40 ? 2 : 3,
  };
}

/** A short, encouraging subtitle for the level card / completion modal. */
export function encouragementFor(state: LevelState, id: number): string {
  if (state === 'perfect') return 'Perfect solve — replay for a fresh route';
  if (state === 'completed') return 'Cleared — chase the 3rd star';
  if (state === 'unlocked') return 'Fresh puzzle · your route to invent';
  return `Clear level ${id - 1} to unlock`;
}
