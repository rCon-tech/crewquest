import type { BaseStats } from '@crewquest/pack-schema';

/** Battle mode's level. Story mode (phase 2) runs levels 1 to MAX_LEVEL. */
export const LEVEL = 50;
export const MAX_LEVEL = 100;

/**
 * Stats at a level. Linear in level, so a level-100 creature is about twice a level-50 one.
 * At level 50, Stamina is 2 × base + 40 and the rest are base + 20.
 */
export function levelStats(base: BaseStats, level: number = LEVEL): BaseStats {
  const scale = level / LEVEL;
  return {
    stamina: Math.floor((2 * base.stamina + 40) * scale),
    banter: Math.floor((base.banter + 20) * scale),
    composure: Math.floor((base.composure + 20) * scale),
    initiative: Math.floor((base.initiative + 20) * scale),
  };
}
