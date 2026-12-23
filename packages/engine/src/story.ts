import { LIBRARY_BY_ID, type Story } from '@crewquest/pack-schema';
import { TEAM_SIZE, type Entrant } from './engine';
import { effectiveness, memberOrThrow, type Ruleset } from './ruleset';
import { withAttacks } from './tune';

/**
 * Story mode's battles: who you face, how strong they are, and how your crew grows. The balance gate
 * makes every cast even at equal levels, so these numbers work for any story. `sim/story.test.ts`
 * plays whole stories, starting with each friend, to check they do.
 */

export const START_LEVEL = 5;
/** The first and last town leaders' levels. */
const FIRST_LEADER = 12;
const LAST_LEADER = 42;
const FIRST_FINALIST = 45;
const CHAMPION = 50;
/** From this level a character fights as their glow-up. */
export const GLOW_UP_LEVEL = 30;
/** What becoming their glow-up is worth to a character. */
const GLOW_UP_BOOST = 1.04;

/** How strong the other side is, as a share of what their level says. */
const SHARE = { found: 0.88, challenger: 0.92, leader: 0.91, rival: 0.88, final: 0.95 };
/** Added for everyone you have more than they do. */
const OUTNUMBERED_SHARE = 0.08;
/** With nobody to swap in, a bad match-up can't be helped, so it's let off lightly. */
const ALONE_SHARE = -0.1;
/** Every loss takes this much off the other side, so nobody is stuck for good. */
const MERCY_SHARE = 0.09;

/** A battle in a story. Roads are numbered by the town they lead to, and the last goes to the final. */
export type Fight =
  | { kind: 'rival'; again: boolean }
  /** One of the friends, in the long grass. */
  | { kind: 'found'; road: number; friend: string }
  | { kind: 'challenger'; road: number }
  | { kind: 'leader'; town: number }
  | { kind: 'finalist'; index: number }
  | { kind: 'champion' };

export type CrewMember = { id: string; level: number };

/** The level to be by the time you battle the leader of a town, or the final four after the last. */
export function levelCap(towns: number, beaten: number): number {
  if (beaten >= towns) return CHAMPION;
  return Math.round(FIRST_LEADER + ((LAST_LEADER - FIRST_LEADER) * beaten) / (towns - 1));
}

/** Where a road's battles start from: the last leader's level. */
const levelBefore = (towns: number, road: number) =>
  road === 0 ? START_LEVEL : levelCap(towns, road - 1);

/**
 * Levels after a win. Everyone learns, whoever battled learns most, and it always gets you most of the
 * way to the next leader without going past them.
 */
export function levelUp(level: number, cap: number, fought: boolean): number {
  if (level >= cap) return level;
  return Math.min(cap, level + Math.max(fought ? 1 : 0.5, (cap - level) * (fought ? 0.5 : 0.4)));
}

/**
 * The level the engine battles at. A real level 5 would be out in one hit, so story levels cover the
 * upper half of the engine's, and come level with battle mode at 50.
 */
const strength = (level: number) => (25 + level / 2) * (level >= GLOW_UP_LEVEL ? GLOW_UP_BOOST : 1);

/** The road where each friend can be found, shared out over the roads to the towns. */
export function roadOf(story: Story, friend: string): number {
  const at = story.crew.findIndex((c) => c.friend === friend);
  // The first two roads get one more each if they can, so a crew of three comes early.
  return at < 4 ? Math.floor(at / 2) : 2 + ((at - 4) % (story.towns.length - 2));
}

/** Who's still to be found on a road. Everyone you haven't got by the end waits on the last one. */
export function foundOn(story: Story, road: number, crew: readonly string[]): string[] {
  return story.crew
    .map((c) => c.friend)
    .filter((id) => !crew.includes(id))
    .filter((id) => (road >= story.towns.length ? true : roadOf(story, id) === road));
}

const doesNoDamage = (id: string) => LIBRARY_BY_ID.get(id)!.power === 0;

const THEIRS = 'theirs:';
/** The other side's version of a friend. */
export const theirs = (id: string) => THEIRS + id;
export const isTheirs = (id: string) => id.startsWith(THEIRS);

/**
 * The cast as a story has them, by character name, and again for the other side. Theirs only
 * know attacks: with the same character on both sides, healing and wearing each other down could go
 * on for ever.
 */
export function storyRules(rules: Ruleset, crew: readonly CrewMember[], foeLevel: number): Ruleset {
  const cast = new Map(rules.cast);
  for (const [id, member] of rules.cast) {
    const called = (level: number) => (level >= GLOW_UP_LEVEL ? member.glowUp.name : member.name);
    const mine = called(crew.find((c) => c.id === id)?.level ?? 0);
    const foe = called(foeLevel);
    cast.set(id, { ...member, name: mine, friend: mine });
    cast.set(theirs(id), {
      ...withAttacks(member, doesNoDamage),
      id: theirs(id),
      name: foe,
      friend: foe,
    });
  }
  return { ...rules, cast };
}

/** The first character your rival picks: whoever does best against yours. */
export function rivalPick(rules: Ruleset, starter: string): string {
  const mine = memberOrThrow(rules, starter);
  const edge = (id: string) => {
    const { types } = memberOrThrow(rules, id);
    const best = (from: typeof types, to: typeof types) =>
      Math.max(...from.map((t) => effectiveness(rules.chart, t, to)));
    return best(types, mine.types) - best(mine.types, types);
  };
  const others = [...rules.cast.keys()].filter((id) => id !== starter && !isTheirs(id));
  return others.reduce((a, b) => (edge(b) > edge(a) ? b : a));
}

/** Everyone they bring if you have a full team, the one they're known for last. */
function fullTeam(rules: Ruleset, story: Story, fight: Fight, starter: string): string[] {
  const everyone = story.crew.map((c) => c.friend);
  const { towns, final } = story;
  const [ace, turn, size] =
    fight.kind === 'found'
      ? [fight.friend, 0, 1]
      : fight.kind === 'rival'
        ? [rivalPick(rules, starter), 5, fight.again ? 3 : 1]
        : fight.kind === 'challenger'
          ? [towns[fight.road].road.challenger.ace, fight.road, fight.road === 0 ? 1 : 2]
          : fight.kind === 'leader'
            ? [towns[fight.town].leader.ace, fight.town + 3, fight.town === 0 ? 2 : 3]
            : fight.kind === 'finalist'
              ? [final.finalists[fight.index].ace, fight.index + 1, 3]
              : [final.champion.ace, 6, 3];
  const team = [ace];
  // A different walk through the cast for each battle, so nobody has the same team twice.
  for (let i = 0; team.length < Math.min(size, TEAM_SIZE); i++) {
    const next = everyone[(turn * 3 + 1 + i) % everyone.length];
    if (!team.includes(next)) team.unshift(next);
  }
  return team;
}

/** What level the other side is meant to be, before anything is let off. */
function targetLevel(story: Story, fight: Fight): number {
  const towns = story.towns.length;
  if (fight.kind === 'rival') return fight.again ? FIRST_FINALIST : START_LEVEL;
  if (fight.kind === 'leader') return levelCap(towns, fight.town);
  if (fight.kind === 'finalist') {
    return (
      FIRST_FINALIST + ((CHAMPION - FIRST_FINALIST) * fight.index) / story.final.finalists.length
    );
  }
  if (fight.kind === 'champion') return CHAMPION;
  const from = levelBefore(towns, fight.road);
  const to = fight.road >= towns ? FIRST_FINALIST : levelCap(towns, fight.road);
  return from + (to - from) * (fight.kind === 'found' ? 0.2 : 0.6);
}

/** Both sides of a story battle, ready to start. */
export function storyBattle(
  rules: Ruleset,
  story: Story,
  fight: Fight,
  you: { team: readonly CrewMember[]; starter: string; losses: number },
): {
  rules: Ruleset;
  team: Entrant[];
  foes: Entrant[];
  /** The levels to show, by who has them. */
  levels: Map<string, number>;
} {
  const full = fullTeam(rules, story, fight, you.starter);
  const foes = full.slice(-Math.min(full.length, you.team.length));
  const spare = you.team.length - foes.length;
  const kind = fight.kind === 'finalist' || fight.kind === 'champion' ? 'final' : fight.kind;
  const share =
    SHARE[kind] +
    OUTNUMBERED_SHARE * spare +
    (you.team.length === 1 ? ALONE_SHARE : 0) -
    MERCY_SHARE * you.losses;
  const level = Math.round(targetLevel(story, fight));
  const power = Math.max(10, Math.round(strength(level) * share));
  return {
    rules: storyRules(rules, you.team, level),
    team: you.team.map((c) => ({ id: c.id, level: Math.round(strength(c.level)) })),
    foes: foes.map((id) => ({ id: theirs(id), level: power })),
    levels: new Map([
      ...you.team.map((c) => [c.id, Math.floor(c.level)] as const),
      ...foes.map((id) => [theirs(id), level] as const),
    ]),
  };
}
