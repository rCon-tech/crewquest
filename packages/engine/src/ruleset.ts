import {
  DEFAULT_CHART,
  LIBRARY_BY_ID,
  type CastMember,
  type Combo,
  type CrewType,
  type Move,
  type Pack,
  type TypeChart,
} from '@crewquest/pack-schema';

/**
 * Everything the engine needs to know about one game's content. The engine never imports
 * content; it is handed a Ruleset built from a validated pack.
 */
export interface Ruleset {
  chart: TypeChart;
  cast: ReadonlyMap<string, CastMember>;
  /** Library moves plus every signature move in the pack, by id. */
  moves: ReadonlyMap<string, Move>;
  combos: readonly Combo[];
}

export function buildRuleset(pack: Pack, chart: TypeChart = DEFAULT_CHART): Ruleset {
  const moves = new Map(LIBRARY_BY_ID);
  for (const c of pack.cast) moves.set(c.signature.id, c.signature);
  return {
    chart,
    cast: new Map(pack.cast.map((c) => [c.id, c])),
    moves,
    combos: pack.combos,
  };
}

/** A creature's 4 moves in order: its 3 library moves, then its signature move. */
export function movesOf(rules: Ruleset, member: CastMember): Move[] {
  return [...member.moves.map((id) => moveOrThrow(rules, id)), member.signature];
}

export function moveOrThrow(rules: Ruleset, id: string): Move {
  const move = rules.moves.get(id);
  if (!move) throw new Error(`Unknown move ${id}`);
  return move;
}

export function memberOrThrow(rules: Ruleset, id: string): CastMember {
  const member = rules.cast.get(id);
  if (!member) throw new Error(`Unknown cast member ${id}`);
  return member;
}

/** Multiplier for one attacking type into one defending type: 2, 1 or 0.5. */
export function typeMultiplier(chart: TypeChart, attack: CrewType, defend: CrewType): number {
  if (chart.strong[attack].includes(defend)) return 2;
  if (chart.weak[attack].includes(defend)) return 0.5;
  return 1;
}

/** Against two types both values multiply, so the result is 4, 2, 1, 0.5 or 0.25. */
export function effectiveness(
  chart: TypeChart,
  attack: CrewType | null,
  defender: readonly CrewType[],
): number {
  if (attack === null) return 1;
  return defender.reduce((m, t) => m * typeMultiplier(chart, attack, t), 1);
}
