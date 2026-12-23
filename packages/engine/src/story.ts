import type { Story } from '@crewquest/pack-schema';
import { TEAM_SIZE, type Entrant } from './engine';
import type { Ruleset } from './ruleset';
import { withoutHeals } from './tune';

/**
 * Story mode's battles: who you face at each stop, and how strong everyone is. The balance gate makes
 * every cast even at equal levels, so these numbers work for any story. `sim/story.test.ts` plays
 * every battle of a story as every friend to check they do.
 */

const FIRST_LEVEL = 20;
const LAST_LEVEL = 50;
/** The other side's level as a share of yours. */
const LOOKOUT_SHARE = 0.88;
const BOSS_SHARE = 0.95;
/** Added for everyone you have more than they do, so that being on your own still counts for something. */
const OUTNUMBERED_SHARE = 0.1;
/** With nobody to swap in, a bad match-up can't be helped, so it's let off lightly. */
const ALONE_SHARE = -0.12;
/** What becoming your glow-up is worth to you in levels. */
export const GLOW_UP_LEVELS = 4;
/** Every loss takes this much off the other side, so nobody is stuck for good. */
const MERCY_SHARE = 0.09;

export const crewLevel = (stop: number, stops: number) =>
  Math.round(FIRST_LEVEL + ((LAST_LEVEL - FIRST_LEVEL) * stop) / Math.max(1, stops - 1));

const EGO = 'ego:';
export const egoOf = (id: string) => EGO + id;
export const isEgo = (id: string) => id.startsWith(EGO);

/**
 * The cast twice over: everyone as themselves, and everyone's ego. An ego goes by its character's name,
 * and has an attack in place of any healing move: you can meet your own, and two of the same healer
 * can battle for ever.
 * You battle as your glow-up once you've had it.
 */
export function storyRules(rules: Ruleset, me: string, glowing: boolean): Ruleset {
  const cast = new Map(rules.cast);
  for (const [id, member] of rules.cast) {
    cast.set(egoOf(id), { ...withoutHeals(member), id: egoOf(id), friend: member.name });
  }
  const mine = cast.get(me);
  if (mine && glowing) cast.set(me, { ...mine, name: mine.glowUp.name });
  return { ...rules, cast };
}

export type Fight = { kind: 'lookout'; index: number } | { kind: 'boss' };

/** Whose egos you face, the one who matters first. */
export function foesAt(story: Story, stop: number, fight: Fight, crewSize: number): string[] {
  const here = story.stops[stop];
  if (fight.kind === 'lookout') return [here.lookouts[fight.index].friend];
  const last = stop === story.stops.length - 1;
  // Egos already beaten tonight come back to help: this stop's first, then the most recent.
  const back = [
    ...here.lookouts.map((l) => l.friend),
    ...(last ? [story.companion] : []),
    ...story.stops
      .slice(0, stop)
      .reverse()
      .map((s) => s.boss.friend),
  ];
  const size = Math.min(TEAM_SIZE, crewSize, stop + 1);
  return [here.boss.friend, ...back].slice(0, size);
}

/** Both sides, ready to battle. `rattled` is whether you found the right thing to say to the boss. */
export function storyBattle(
  story: Story,
  stop: number,
  fight: Fight,
  you: { me: string; team: string[]; glowing: boolean; losses: number; rattled: boolean },
): { team: Entrant[]; foes: Entrant[] } {
  const level = crewLevel(stop, story.stops.length);
  const foes = foesAt(story, stop, fight, you.team.length);
  const spare = Math.max(0, you.team.length - foes.length);
  const share =
    (fight.kind === 'boss' ? BOSS_SHARE : LOOKOUT_SHARE) +
    OUTNUMBERED_SHARE * spare +
    (you.team.length === 1 ? ALONE_SHARE : 0) -
    MERCY_SHARE * you.losses;
  const theirs = Math.max(5, Math.round(level * share));
  return {
    team: you.team.map((id) => ({
      id,
      level: level + (you.glowing && id === you.me ? GLOW_UP_LEVELS : 0),
    })),
    foes: foes.map((id, i) => ({
      id: egoOf(id),
      level: theirs,
      ...(you.rattled && i === 0 ? { status: 'flustered' as const } : {}),
    })),
  };
}
