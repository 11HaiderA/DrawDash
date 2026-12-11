import { LevelDefinition } from '@/types/game';
import { WORLD_1_LEVELS } from './world1';
import { WORLD_2_LEVELS } from './world2';
import { WORLD_3_LEVELS } from './world3';

export const ALL_LEVELS: LevelDefinition[] = [
  ...WORLD_1_LEVELS,
  ...WORLD_2_LEVELS,
  ...WORLD_3_LEVELS,
];

const LEVEL_MAP = new Map<number, LevelDefinition>(
  ALL_LEVELS.map((level) => [level.id, level])
);

export function getLevelById(levelId: number): LevelDefinition {
  const clamped = Math.max(1, Math.min(ALL_LEVELS.length, Math.floor(levelId) || 1));
  return LEVEL_MAP.get(clamped) ?? ALL_LEVELS[0];
}

export { WORLD_1_LEVELS, WORLD_2_LEVELS, WORLD_3_LEVELS };
