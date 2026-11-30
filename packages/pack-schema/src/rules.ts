/** Numbers every pack and the engine agree on. Rebalance here, not in packs. */

/** The four battle stats. Stamina is health; Banter hits, Composure soaks, Initiative goes first. */
export const STATS = ['stamina', 'banter', 'composure', 'initiative'] as const;
export type StatKey = (typeof STATS)[number];
/** Stats that moves can raise or lower in stages during a battle. */
export const STAGED_STATS = ['banter', 'composure', 'initiative'] as const;
export type StagedStat = (typeof STAGED_STATS)[number];

export const STATUSES = ['flustered', 'hangry', 'asleep'] as const;
export type Status = (typeof STATUSES)[number];

/** Base stats add up to exactly this, each between BASE_MIN and BASE_MAX. */
export const STAT_BUDGET = 320;
export const BASE_MIN = 40;
export const BASE_MAX = 120;

/** A cast is one creature per friend. */
export const CAST_MIN = 4;
export const CAST_MAX = 12;

/** Each creature knows 3 library moves plus its own signature move. */
export const LIBRARY_MOVES_PER_CREATURE = 3;
export const MOVE_COST_MAX = 4;
export const MOVE_POWER_MAX = 120;
