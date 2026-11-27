/**
 * CrewQuest types are personalities, not elements, so they fit real people. Nine types, each
 * strong against exactly 3 and resisted by exactly 3, so no type is the obvious pick.
 */
export const CREW_TYPES = [
  'smarts',
  'muscle',
  'chaos',
  'chill',
  'charm',
  'hype',
  'swagger',
  'grind',
  'flair',
] as const;
export type CrewType = (typeof CREW_TYPES)[number];

export const TYPE_LABEL: Record<CrewType, string> = {
  smarts: 'Smarts',
  muscle: 'Muscle',
  chaos: 'Chaos',
  chill: 'Chill',
  charm: 'Charm',
  hype: 'Hype',
  swagger: 'Swagger',
  grind: 'Grind',
  flair: 'Flair',
};

export const TYPE_COLOUR: Record<CrewType, string> = {
  smarts: '#6c5ce7',
  muscle: '#e1663a',
  chaos: '#d63384',
  chill: '#3fa9d8',
  charm: '#f28cb8',
  hype: '#f4c430',
  swagger: '#2f4b8f',
  grind: '#a86b32',
  flair: '#2a9d76',
};

/** A type chart: attacker type to the defender types it hits for 2x and for 0.5x. */
export interface TypeChart {
  strong: Record<CrewType, CrewType[]>;
  weak: Record<CrewType, CrewType[]>;
}

/** The template's default chart. Packs use it unless a ruleset swaps it for another. */
export const DEFAULT_CHART: TypeChart = {
  strong: {
    smarts: ['muscle', 'chill', 'flair'],
    muscle: ['chaos', 'charm', 'grind'],
    chaos: ['chill', 'hype', 'swagger'],
    chill: ['charm', 'smarts', 'flair'],
    charm: ['hype', 'muscle', 'grind'],
    hype: ['smarts', 'chaos', 'swagger'],
    swagger: ['charm', 'muscle', 'grind'],
    grind: ['chill', 'smarts', 'flair'],
    flair: ['hype', 'chaos', 'swagger'],
  },
  weak: {
    smarts: ['smarts', 'hype', 'swagger'],
    muscle: ['smarts', 'muscle', 'flair'],
    chaos: ['muscle', 'chaos', 'grind'],
    chill: ['chaos', 'chill', 'swagger'],
    charm: ['chill', 'charm', 'flair'],
    hype: ['charm', 'hype', 'grind'],
    swagger: ['swagger', 'smarts', 'chill'],
    grind: ['grind', 'hype', 'chaos'],
    flair: ['flair', 'muscle', 'charm'],
  },
};
