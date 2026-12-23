import { z } from 'zod';
import { LIBRARY_BY_ID } from './library';
import { nameProblems, textProblems } from './names';
import {
  BASE_MAX,
  BASE_MIN,
  CAST_MAX,
  CAST_MIN,
  LIBRARY_MOVES_PER_CREATURE,
  MOVE_COST_MAX,
  MOVE_POWER_MAX,
  STAGED_STATS,
  STAT_BUDGET,
  STATS,
  STATUSES,
} from './rules';
import { CREW_TYPES } from './types';

/**
 * The content pack: everything one generated game contains. Claude writes packs as data and
 * nothing in a pack is ever executed, so every pack is checked against this schema before it
 * is stored or played. Schema version 1 holds what battle mode needs; story mode's world,
 * trainers and bosses arrive with version 2.
 */

export const SCHEMA_VERSION = 1;

const slug = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'lower-case words joined by hyphens')
  .max(40);
const hex = z.string().regex(/^#[0-9a-f]{6}$/i, 'a colour like #12ab9f');
const crewType = z.enum(CREW_TYPES);
const types = z.union([
  z.tuple([crewType]),
  z.tuple([crewType, crewType]).refine(([a, b]) => a !== b, 'two types must differ'),
]);

const name = (max: number) =>
  z
    .string()
    .trim()
    .min(2)
    .max(max)
    .superRefine((value, ctx) => {
      for (const problem of nameProblems(value)) ctx.addIssue({ code: 'custom', message: problem });
    });
const text = (min: number, max: number) =>
  z
    .string()
    .trim()
    .min(min)
    .max(max)
    .superRefine((value, ctx) => {
      for (const problem of textProblems(value)) ctx.addIssue({ code: 'custom', message: problem });
    });

export const effectSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('status'),
    status: z.enum(STATUSES),
    chance: z.number().min(0.1).max(1),
  }),
  z.object({
    kind: z.literal('stat'),
    target: z.enum(['self', 'foe']),
    stat: z.enum(STAGED_STATS),
    stages: z
      .int()
      .min(-2)
      .max(2)
      .refine((n) => n !== 0, 'stages cannot be 0'),
    chance: z.number().min(0.1).max(1),
  }),
  z.object({ kind: z.literal('heal'), fraction: z.number().min(0.1).max(0.5) }),
  z.object({ kind: z.literal('recoil'), fraction: z.number().min(0.1).max(0.5) }),
  z.object({ kind: z.literal('multi'), hits: z.int().min(2).max(3) }),
  /** One hit for each teammate still able to battle, the user included. */
  z.object({ kind: z.literal('crew') }),
  /** Extra damage while a named castmate is on the user's team and still standing. */
  z.object({ kind: z.literal('partner'), partner: slug, factor: z.number().min(1.1).max(1.5) }),
  z.object({
    kind: z.literal('energy'),
    target: z.enum(['self', 'foe']),
    amount: z
      .int()
      .min(-2)
      .max(2)
      .refine((n) => n !== 0, 'amount cannot be 0'),
  }),
]);
export type MoveEffect = z.infer<typeof effectSchema>;

export const moveSchema = z
  .object({
    id: slug,
    name: name(28),
    flavour: text(3, 90),
    /** null for a move with no type: never super effective, never resisted. */
    type: crewType.nullable(),
    /** 0 for a move that does no damage. */
    power: z.int().min(0).max(MOVE_POWER_MAX),
    /** Energy taken from the side's shared pool when it's used. */
    cost: z.int().min(0).max(MOVE_COST_MAX),
    priority: z.union([z.literal(-1), z.literal(0), z.literal(1)]),
    effects: z.array(effectSchema).max(2),
  })
  .superRefine((move, ctx) => {
    if (move.power === 0 && move.effects.length === 0) {
      ctx.addIssue({ code: 'custom', message: 'a move with no power needs an effect' });
    }
    const damaging = new Set(['recoil', 'multi', 'crew']);
    if (move.power === 0 && move.effects.some((e) => damaging.has(e.kind))) {
      ctx.addIssue({ code: 'custom', message: 'recoil, multi and crew need power' });
    }
  });
export type Move = z.infer<typeof moveSchema>;

const baseStats = z
  .object(
    Object.fromEntries(STATS.map((s) => [s, z.int().min(BASE_MIN).max(BASE_MAX)])) as {
      [K in (typeof STATS)[number]]: z.ZodInt;
    },
  )
  .refine(
    (b) => STATS.reduce((sum, s) => sum + b[s], 0) === STAT_BUDGET,
    `base stats must add up to ${STAT_BUDGET}`,
  );
export type BaseStats = z.infer<typeof baseStats>;

/** How to draw a friend who has no photo (`portrait` in the web app). */
export const lookSchema = z.object({
  skin: hex,
  hair: z.enum(['short', 'curly', 'slick', 'swept', 'quiff', 'long', 'buzz', 'bald']),
  hairColour: hex,
  faceHair: z.enum(['none', 'stubble', 'beard', 'bigbeard']),
  eyes: z.enum(['open', 'round', 'glasses', 'shades']),
  hat: z.enum(['none', 'cap', 'beanie', 'trilby']),
  hatColour: hex.optional(),
  top: hex,
  outer: z.enum(['none', 'jacket', 'open']),
  outerColour: hex.optional(),
  neck: z.enum(['crew', 'collar', 'hood', 'turtle', 'v']),
  trousers: hex,
  shoes: hex,
  props: z.array(z.string().max(24)).max(2),
});
export type Look = z.infer<typeof lookSchema>;

export const castMemberSchema = z.object({
  id: slug,
  /** The friend's name or nickname as the group uses it. */
  friend: z.string().trim().min(1).max(30),
  /** The creature's own name: never the friend's name plus a suffix like "-mon". */
  name: name(24),
  types,
  base: baseStats,
  /** Library move ids. */
  moves: z.array(slug).length(LIBRARY_MOVES_PER_CREATURE),
  signature: moveSchema,
  bio: text(10, 200),
  colour: hex,
  look: lookSchema,
  /** The one glow-up form, named from the friend's own traits. */
  glowUp: z.object({ name: name(24), bio: text(10, 200) }),
  /** Short facts the generator used, kept so the organiser can see and edit them. */
  traits: z.array(text(2, 80)).max(8),
  /**
   * The friend's cut-out photo: a file name in the game's own sprite folder, so a pack can't point
   * the player anywhere else. Without one, the player draws them from their look.
   */
  sprite: z
    .object({
      photo: z
        .string()
        .max(60)
        .regex(/^[a-z0-9-]+\.webp$/, 'a file name like friend-1.webp'),
    })
    .optional(),
});
export type CastMember = z.infer<typeof castMemberSchema>;

/** A group combo: two friends who team up for one move, once per battle. */
export const comboSchema = z.object({
  id: slug,
  name: name(28),
  flavour: text(3, 90),
  members: z.tuple([slug, slug]),
  type: crewType,
  power: z.int().min(60).max(MOVE_POWER_MAX),
  cost: z
    .int()
    .min(3)
    .max(MOVE_COST_MAX + 1),
});
export type Combo = z.infer<typeof comboSchema>;

export const metaSchema = z.object({
  title: name(40),
  group: z.string().trim().min(1).max(40),
  tone: z.enum(['gentle', 'cheeky', 'roast']),
  language: z.literal('en-GB'),
  schemaVersion: z.literal(SCHEMA_VERSION),
  generatorVersion: z.string().max(40),
});

export const packSchema = z
  .object({
    meta: metaSchema,
    cast: z.array(castMemberSchema).min(CAST_MIN).max(CAST_MAX),
    combos: z.array(comboSchema).max(6),
  })
  .superRefine((pack, ctx) => {
    const issue = (path: (string | number)[], message: string) =>
      ctx.addIssue({ code: 'custom', path, message });
    const ids = new Set<string>();
    const moveIds = new Set<string>();
    pack.cast.forEach((c, i) => {
      if (ids.has(c.id)) issue(['cast', i, 'id'], `duplicate cast id ${c.id}`);
      ids.add(c.id);
      if (LIBRARY_BY_ID.has(c.signature.id) || moveIds.has(c.signature.id)) {
        issue(['cast', i, 'signature', 'id'], `signature move id ${c.signature.id} is taken`);
      }
      moveIds.add(c.signature.id);
    });
    const names = new Set<string>();
    pack.cast.forEach((c, i) => {
      const key = c.name.toLowerCase();
      if (names.has(key)) issue(['cast', i, 'name'], `duplicate creature name ${c.name}`);
      names.add(key);

      const library = c.moves.map((id) => LIBRARY_BY_ID.get(id));
      c.moves.forEach((id, j) => {
        if (!LIBRARY_BY_ID.has(id)) issue(['cast', i, 'moves', j], `unknown library move ${id}`);
      });
      if (new Set(c.moves).size !== c.moves.length)
        issue(['cast', i, 'moves'], 'moves must differ');
      const all = [...library.filter((x) => x !== undefined), c.signature];
      if (!all.some((x) => x.cost === 0 && x.power > 0)) {
        issue(['cast', i, 'moves'], 'needs at least one free (cost 0) damaging move');
      }
      if (!all.some((x) => x.type !== null && (c.types as string[]).includes(x.type))) {
        issue(['cast', i, 'moves'], 'at least one move must match one of its types');
      }
      if (all.filter((x) => x.power >= 100).length > 1) {
        issue(['cast', i, 'moves'], 'at most one move with power 100 or more');
      }
      c.signature.effects.forEach((e, j) => {
        if (e.kind === 'partner' && (!ids.has(e.partner) || e.partner === c.id)) {
          issue(
            ['cast', i, 'signature', 'effects', j],
            `partner ${e.partner} is not another castmate`,
          );
        }
      });
    });
    const comboCount = new Map<string, number>();
    pack.combos.forEach((combo, i) => {
      const [a, b] = combo.members;
      if (a === b) issue(['combos', i, 'members'], 'a combo needs two different friends');
      for (const id of combo.members) {
        if (!ids.has(id)) issue(['combos', i, 'members'], `unknown cast id ${id}`);
        comboCount.set(id, (comboCount.get(id) ?? 0) + 1);
      }
    });
    for (const [id, n] of comboCount) {
      if (n > 2) issue(['combos'], `${id} is in ${n} combos; the most is 2`);
    }
  });
export type Pack = z.infer<typeof packSchema>;

/** Checks an unknown value (such as parsed JSON from the generator) and returns a typed pack. */
export function parsePack(
  value: unknown,
): { ok: true; pack: Pack } | { ok: false; errors: { path: string; message: string }[] } {
  const result = packSchema.safeParse(value);
  if (result.success) return { ok: true, pack: result.data };
  return {
    ok: false,
    errors: result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
  };
}
