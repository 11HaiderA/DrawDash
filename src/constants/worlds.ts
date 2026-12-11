import { ALL_LEVELS, getLevelById } from '../levels';
import { LevelDefinition, LevelState, WorldMetadata } from '../types/game';
import { SaveData } from '../types/progress';

export const TOTAL_LEVELS = ALL_LEVELS.length;

export const WORLDS: WorldMetadata[] = [
  {
    id: 1,
    name: 'Playground',
    subtitle: 'Drawing basics & gentle gravity',
    levelStart: 1,
    levelEnd: 20,
  },
  {
    id: 2,
    name: 'Challenges',
    subtitle: 'Gaps, slopes & fixed obstacles',
    levelStart: 21,
    levelEnd: 40,
  },
  {
    id: 3,
    name: 'Mastermind',
    subtitle: 'Multi-stroke spatial puzzles',
    levelStart: 41,
    levelEnd: 60,
  },
];

export function getWorldForLevel(levelId: number): WorldMetadata {
  if (levelId <= 20) return WORLDS[0];
  if (levelId <= 40) return WORLDS[1];
  return WORLDS[2];
}

export function getLevelState(levelId: number, save: SaveData): LevelState {
  const record = save.levels[levelId];
  if (record?.completed) {
    return record.bestStars === 3 ? 'perfect' : 'completed';
  }
  if (levelId <= save.highestUnlockedLevel) {
    return 'unlocked';
  }
  return 'locked';
}

export function getLevelPreview(levelId: number): LevelDefinition {
  return getLevelById(levelId);
}
