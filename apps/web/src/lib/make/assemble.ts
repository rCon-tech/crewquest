import type { Friend, Game } from '@crewquest/db';
import {
  BASE_MAX,
  BASE_MIN,
  CREW_TYPES,
  LIBRARY_BY_ID,
  LIBRARY_MOVES_PER_CREATURE,
  MOVE_LIBRARY,
  SCHEMA_VERSION,
  STAT_BUDGET,
  STATS,
  TYPE_COLOUR,
  type BaseStats,
  type CrewType,
  type Look,
  type Move,
  type Pack,
} from '@crewquest/pack-schema';
import { z } from 'zod';

/**
 * Turns what Claude wrote into a content pack. Claude makes the choices that need a sense of who
 * someone is, and this code owns every number and id, so a pack can't come out malformed.
 */

export const GENERATOR_VERSION = 'claude-2';

type Shape = Pick<Move, 'power' | 'cost' | 'priority' | 'effects'>;

const shape = (
  power: number,
  cost: number,
  effects: Move['effects'] = [],
  priority: Move['priority'] = 0,
): Shape => ({ power, cost, priority, effects });

/** What a signature move can do. The text is for Claude; the numbers are only a starting point. */
export const SIGNATURES = {
  big_hit: { does: 'One solid hit.', ...shape(75, 2) },
  goes_first: { does: 'A quick hit that lands first.', ...shape(45, 1, [], 1) },
  comeback: {
    does: 'Lands last, and heals the user a little.',
    ...shape(60, 2, [{ kind: 'heal', fraction: 0.15 }], -1),
  },
  flusters: {
    does: 'May leave the target Flustered: slower, and its moves cost more.',
    ...shape(65, 2, [{ kind: 'status', status: 'flustered', chance: 0.4 }]),
  },
  sends_to_sleep: {
    does: 'May send the target to sleep.',
    ...shape(60, 3, [{ kind: 'status', status: 'asleep', chance: 0.3 }]),
  },
  boosts_banter: {
    does: 'Hits, and raises the user’s Banter.',
    ...shape(55, 2, [{ kind: 'stat', target: 'self', stat: 'banter', stages: 1, chance: 1 }]),
  },
  boosts_composure: {
    does: 'Hits, and raises the user’s Composure.',
    ...shape(60, 2, [{ kind: 'stat', target: 'self', stat: 'composure', stages: 1, chance: 1 }]),
  },
  slows_target: {
    does: 'Hits, and lowers the target’s Initiative.',
    ...shape(65, 2, [{ kind: 'stat', target: 'foe', stat: 'initiative', stages: -1, chance: 1 }]),
  },
  hits_twice: { does: 'Hits twice.', ...shape(35, 2, [{ kind: 'multi', hits: 2 }]) },
  drains_energy: {
    does: 'Hits, and takes energy from the other side.',
    ...shape(55, 1, [{ kind: 'energy', target: 'foe', amount: -1 }]),
  },
} satisfies Record<string, Shape & { does: string }>;

const SIGNATURE_IDS = Object.keys(SIGNATURES) as [keyof typeof SIGNATURES];
const rating = z.int().describe('1 (hopeless) to 10 (legendary)');

/** What Claude is asked for. Lengths and names are checked line by line afterwards. */
export const writtenSchema = z.object({
  cast: z.array(
    z.object({
      friend: z.int().describe('The friend’s number'),
      name: z.string().describe('The character’s name, up to 24 characters'),
      bio: z.string().describe('1 or 2 sentences, 10 to 200 characters'),
      types: z.array(z.enum(CREW_TYPES)).describe('1 or 2 different types'),
      ratings: z.object({
        stamina: rating,
        banter: rating,
        composure: rating,
        initiative: rating,
      }),
      library_moves: z
        .array(z.enum(MOVE_LIBRARY.map((m) => m.id) as [string]))
        .describe('Exactly 3 different library move ids'),
      signature: z.object({
        name: z.string().describe('Up to 28 characters'),
        flavour: z.string().describe('3 to 90 characters'),
        type: z.enum(CREW_TYPES).describe('One of the character’s own types'),
        does: z.enum(SIGNATURE_IDS),
      }),
      glow_up: z.object({
        name: z.string().describe('Up to 24 characters'),
        bio: z.string().describe('10 to 200 characters'),
      }),
    }),
  ),
  combos: z.array(
    z.object({
      friends: z.array(z.int()).describe('The numbers of exactly 2 different friends'),
      name: z.string().describe('Up to 28 characters'),
      flavour: z.string().describe('3 to 90 characters'),
      type: z.enum(CREW_TYPES),
    }),
  ),
});
export type Written = z.infer<typeof writtenSchema>;

/** Sorts the cast to match the friends, or says what's wrong with it. */
export function tidyWritten(written: Written, friendCount: number): Written {
  const cast = Array.from({ length: friendCount }, (_, i) => {
    const mine = written.cast.filter((c) => c.friend === i + 1);
    if (mine.length !== 1) throw new Error(`Friend ${i + 1} was written ${mine.length} times`);
    if (mine[0].types.length === 0) throw new Error(`Friend ${i + 1} has no type`);
    return mine[0];
  });
  const uses = new Map<number, number>();
  const combos = written.combos.filter(({ friends }) => {
    const valid =
      friends.length === 2 &&
      friends[0] !== friends[1] &&
      friends.every((n) => n >= 1 && n <= friendCount && (uses.get(n) ?? 0) < 2);
    if (valid) friends.forEach((n) => uses.set(n, (uses.get(n) ?? 0) + 1));
    return valid;
  });
  return { cast, combos: combos.slice(0, 6) };
}

/** Shares out the stat budget in proportion to the ratings, in steps of 5. */
export function statsFrom(ratings: Record<keyof BaseStats, number>): BaseStats {
  const wanted = STATS.map((s) => Math.min(10, Math.max(1, ratings[s])) + 6);
  const total = wanted.reduce((a, b) => a + b, 0);
  const base = wanted.map((w) =>
    Math.min(BASE_MAX, Math.max(BASE_MIN, Math.round((w / total) * (STAT_BUDGET / 5)) * 5)),
  );
  for (let left = STAT_BUDGET - base.reduce((a, b) => a + b, 0); left !== 0;) {
    const step = Math.sign(left) * 5;
    // Take from the highest, or give to the lowest.
    const i = base.indexOf(step < 0 ? Math.max(...base) : Math.min(...base));
    base[i] += step;
    left -= step;
  }
  return Object.fromEntries(STATS.map((s, i) => [s, base[i]])) as BaseStats;
}

/** Claude's picks where they make a legal set, and the types' own moves where they don't. */
export function movesFrom(picks: string[], types: CrewType[]): string[] {
  const own = MOVE_LIBRARY.filter((m) => m.type !== null && types.includes(m.type));
  const free = (id: string) => {
    const m = LIBRARY_BY_ID.get(id);
    return m !== undefined && m.cost === 0 && m.power > 0;
  };
  const wanted = [...new Set([...picks, ...own.map((m) => m.id)])];
  // Every character needs a free move that hurts. Prefer one Claude picked, then one of its type.
  const first = wanted.find(free)!;
  const chosen = [first];
  let heavy = 0;
  // Two creatures that mostly heal can battle for ever, so nobody gets more than one such move.
  let harmless = 0;
  for (const id of wanted) {
    const move = LIBRARY_BY_ID.get(id);
    if (!move || chosen.includes(id) || chosen.length === LIBRARY_MOVES_PER_CREATURE) continue;
    if (move.power >= 100 && heavy++ > 0) continue;
    if (move.power === 0 && harmless++ > 0) continue;
    chosen.push(id);
  }
  return chosen;
}

/** Every line of text a player would read, by id. `title` and `group` come from the organiser. */
export type Lines = Map<string, string>;

export function linesOf(written: Written): Lines {
  const lines: Lines = new Map();
  written.cast.forEach((c) => {
    lines.set(`${c.friend}.name`, c.name);
    lines.set(`${c.friend}.bio`, c.bio);
    lines.set(`${c.friend}.signature.name`, c.signature.name);
    lines.set(`${c.friend}.signature.flavour`, c.signature.flavour);
    lines.set(`${c.friend}.glow_up.name`, c.glow_up.name);
    lines.set(`${c.friend}.glow_up.bio`, c.glow_up.bio);
  });
  written.combos.forEach((c, i) => {
    lines.set(`combo${i + 1}.name`, c.name);
    lines.set(`combo${i + 1}.flavour`, c.flavour);
  });
  return lines;
}

export function assemble(
  game: Pick<Game, 'title' | 'groupName' | 'tone'>,
  friends: Pick<Friend, 'displayName'>[],
  looks: Look[],
  /** Each friend's cut-out photo, or null to draw them from their look. */
  sprites: (string | null)[],
  written: Written,
  lines: Lines,
): Pack {
  const line = (id: string) => lines.get(id)!.trim();
  const id = (n: number) => `friend-${n}`;
  return {
    meta: {
      title: game.title,
      group: game.groupName,
      tone: game.tone,
      language: 'en-GB',
      schemaVersion: SCHEMA_VERSION,
      generatorVersion: GENERATOR_VERSION,
    },
    cast: written.cast.map((c, i) => {
      const types = [...new Set(c.types)].slice(0, 2) as [CrewType] | [CrewType, CrewType];
      const { does: _, ...numbers } = SIGNATURES[c.signature.does];
      return {
        id: id(c.friend),
        friend: friends[i].displayName,
        name: line(`${c.friend}.name`),
        types,
        base: statsFrom(c.ratings),
        moves: movesFrom(c.library_moves, types),
        signature: {
          id: `${id(c.friend)}-signature`,
          name: line(`${c.friend}.signature.name`),
          flavour: line(`${c.friend}.signature.flavour`),
          type: types.find((t) => t === c.signature.type) ?? types[0],
          ...structuredClone(numbers),
        },
        bio: line(`${c.friend}.bio`),
        colour: TYPE_COLOUR[types[0]],
        look: looks[i],
        ...(sprites[i] && { sprite: { photo: sprites[i] } }),
        glowUp: { name: line(`${c.friend}.glow_up.name`), bio: line(`${c.friend}.glow_up.bio`) },
        traits: [],
      };
    }),
    combos: written.combos.map((c, i) => ({
      id: `combo-${i + 1}`,
      name: line(`combo${i + 1}.name`),
      flavour: line(`combo${i + 1}.flavour`),
      members: [id(c.friends[0]), id(c.friends[1])],
      type: c.type,
      power: 100,
      cost: 4,
    })),
  };
}
