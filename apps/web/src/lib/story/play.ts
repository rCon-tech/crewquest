import type { Fight } from '@crewquest/engine';
import { friendsAt, type Line, type Pack, type Story } from '@crewquest/pack-schema';

/**
 * Where someone is in a story, and what comes next. Nothing here draws or waits, and everything in
 * `Playing` can be saved as it is, so closing the app always comes back to the same moment.
 */

/** What's on screen. Anything with a script is talked through a line at a time. */
export type Moment =
  | { kind: 'opening' }
  /** The night's card: where you've been and where's next. */
  | { kind: 'card' }
  | { kind: 'glow-up' }
  | { kind: 'arrive' }
  /** Walking round a stop, choosing what to look at and who to face. */
  | { kind: 'explore' }
  | { kind: 'thing'; index: number }
  | { kind: 'challenge'; index: number }
  | { kind: 'entrance' }
  | { kind: 'dare' }
  | { kind: 'answer'; index: number }
  /** Picking who battles. */
  | { kind: 'crew'; fight: Fight }
  | { kind: 'battle'; fight: Fight; team: string[] }
  | { kind: 'won'; fight: Fight }
  | { kind: 'stamp' }
  | { kind: 'ending' }
  | { kind: 'epilogue' };

export type Progress = {
  /** Who's playing. */
  me: string;
  stop: number;
  /** Things looked at, and friends won back, at this stop. */
  seen: number[];
  back: string[];
  /** Whether the right thing was said to this stop's boss. */
  rattled: boolean;
  glowing: boolean;
  /** Losses in a row in the battle you're on. */
  losses: number;
  /** For the end of the night. */
  won: number;
  lost: number;
  nerves: number;
  /** The last crew picked, to offer again. */
  team: string[];
};

export type Playing = { progress: Progress; moment: Moment };

export const begin = (me: string): Playing => ({
  progress: {
    me,
    stop: 0,
    seen: [],
    back: [],
    rattled: false,
    glowing: false,
    losses: 0,
    won: 0,
    lost: 0,
    nerves: 0,
    team: [],
  },
  moment: { kind: 'opening' },
});

/** Everyone who can battle for you, you first. */
export function crewOf(story: Story, p: Progress): string[] {
  const earlier = story.stops.slice(0, p.stop).flatMap(friendsAt);
  return [...new Set([p.me, story.companion, ...earlier, ...p.back])];
}

/** Friends still missing at this stop who aren't its boss. They have to be faced first. */
export const lookoutsLeft = (story: Story, p: Progress) =>
  story.stops[p.stop].lookouts.flatMap((l, index) => (p.back.includes(l.friend) ? [] : [index]));

export const friendIn = (story: Story, p: Progress, fight: Fight) =>
  fight.kind === 'boss'
    ? story.stops[p.stop].boss.friend
    : story.stops[p.stop].lookouts[fight.index].friend;

/** What follows a moment the player has only to read, or null if there's a choice to make. */
export function next(story: Story, { progress: p, moment: m }: Playing): Playing | null {
  const to = (moment: Moment, change: Partial<Progress> = {}): Playing => ({
    progress: { ...p, ...change },
    moment,
  });
  const last = p.stop === story.stops.length - 1;
  switch (m.kind) {
    case 'opening':
      return to({ kind: 'card' });
    case 'card':
      return last && !p.glowing ? to({ kind: 'glow-up' }) : to({ kind: 'arrive' });
    case 'glow-up':
      return to({ kind: 'arrive' }, { glowing: true });
    case 'arrive':
    case 'thing':
      return to({ kind: 'explore' });
    case 'challenge':
      return to({ kind: 'crew', fight: { kind: 'lookout', index: m.index } });
    case 'entrance':
      return to({ kind: 'dare' });
    case 'answer':
      return to({ kind: 'crew', fight: { kind: 'boss' } });
    case 'won':
      return to({ kind: m.fight.kind === 'boss' ? 'stamp' : 'explore' });
    case 'stamp':
      if (last) return to({ kind: 'ending' });
      // The card already shows where's next, so it's straight on from there.
      return next(
        story,
        to({ kind: 'card' }, { stop: p.stop + 1, seen: [], back: [], rattled: false }),
      );
    case 'ending':
      return to({ kind: 'epilogue' });
    default:
      return null;
  }
}

export const lookAt = ({ progress: p }: Playing, index: number): Playing => ({
  progress: { ...p, seen: [...new Set([...p.seen, index])] },
  moment: { kind: 'thing', index },
});

export function answer(story: Story, { progress: p }: Playing, index: number): Playing {
  const works = story.stops[p.stop].boss.replies[index].works;
  return {
    progress: { ...p, rattled: works, nerves: p.nerves + (works ? 1 : 0) },
    moment: { kind: 'answer', index },
  };
}

/** After a battle. A draw goes to them, but every loss makes the next go easier. */
export function finish(
  story: Story,
  { progress: p }: Playing,
  fight: Fight,
  won: boolean,
): Playing {
  if (!won) {
    return {
      progress: { ...p, losses: p.losses + 1, lost: p.lost + 1 },
      moment: { kind: 'crew', fight },
    };
  }
  return {
    progress: {
      ...p,
      losses: 0,
      won: p.won + 1,
      back: [...p.back, friendIn(story, p, fight)],
    },
    moment: { kind: 'won', fight },
  };
}

/** A line ready to say. */
export type Speech = {
  /** Who's talking, or null for the narrator. */
  who: string | null;
  /** Whether it's their ego. */
  ego: boolean;
  text: string;
};

const narrator = (text: string): Line => ({ who: null, text });

/**
 * What's said in a moment. Stories are written without knowing who'll play them, so when the ego at a
 * stop is your own, a few stock lines take over the parts that wouldn't make sense.
 */
export function script(story: Story, { progress: p, moment: m }: Playing): Speech[] {
  const stop = story.stops[p.stop];
  const say = (lines: Line[]): Speech[] =>
    lines.map(({ who, text }) => ({
      who,
      text,
      ego: who !== null && friendsAt(stop).includes(who) && !p.back.includes(who),
    }));
  const meets = (friend: string, lines: Line[]) =>
    say(
      friend === p.me
        ? [
            narrator('It turns round, and it’s you. Same face, same shoes, twice the volume.'),
            ...lines,
          ]
        : lines,
    );
  const returns = (friend: string, lines: Line[]) =>
    say(
      friend === p.me
        ? [
            narrator('Your ego shrinks back to its usual size and climbs into your pocket.'),
            // The first line says how the ego goes, and you can't be there to be found.
            ...lines.filter((l, i) => l.who !== friend && !(i === 0 && l.who === null)),
          ]
        : lines,
    );
  switch (m.kind) {
    case 'opening':
      return say(story.opening).map((s) => ({ ...s, ego: false }));
    case 'glow-up':
      return say(story.glowUp).map((s) => ({ ...s, ego: false }));
    case 'arrive':
      return say(stop.arrive);
    case 'thing':
      return say(stop.things[m.index].lines);
    case 'challenge':
      return meets(stop.lookouts[m.index].friend, stop.lookouts[m.index].challenge);
    case 'entrance':
      return meets(stop.boss.friend, stop.boss.entrance);
    case 'answer': {
      const { text, works } = {
        text: stop.boss.replies[m.index].answer,
        works: stop.boss.replies[m.index].works,
      };
      return say([
        { who: stop.boss.friend, text },
        narrator(
          works
            ? 'That hit a nerve! They start the battle Flustered.'
            : 'It doesn’t bother them at all. This will have to be settled the hard way.',
        ),
      ]);
    }
    case 'won':
      return m.fight.kind === 'boss'
        ? returns(stop.boss.friend, stop.boss.beaten)
        : returns(stop.lookouts[m.fight.index].friend, stop.lookouts[m.fight.index].beaten);
    case 'ending':
      return say(story.ending).map((s) => ({ ...s, ego: false }));
    default:
      return [];
  }
}

/** Who stands where as a line is said. Egos face you from the right; two friends face each other. */
export type OnStage = {
  left: Speech | null;
  right: Speech | null;
  talking: 'left' | 'right' | null;
};

export function onStage(lines: Speech[], at: number): OnStage {
  let left: Speech | null = null;
  let right: Speech | null = null;
  let talking: OnStage['talking'] = null;
  for (const line of lines.slice(0, at + 1)) {
    if (line.who === null) {
      talking = null;
      continue;
    }
    const same = (s: Speech | null) => s?.who === line.who && s.ego === line.ego;
    if (same(left)) talking = 'left';
    else if (same(right)) talking = 'right';
    else if (line.ego) talking = 'right';
    // A friend takes over from whoever spoke least recently, but never from an ego.
    else talking = left && !right?.ego && talking !== 'right' ? 'right' : 'left';
    if (talking === 'left') left = line;
    else right = line;
  }
  return { left, right, talking };
}

/** Saves live on this phone, one for each game. */
const key = (gameId: string) => `crewquest.story.${gameId}.v1`;

export function saveStory(gameId: string, story: Story, playing: Playing): void {
  const { moment } = playing;
  // A battle isn't saved part-way, so it's back to picking who fights.
  const at: Moment = moment.kind === 'battle' ? { kind: 'crew', fight: moment.fight } : moment;
  try {
    localStorage.setItem(
      key(gameId),
      JSON.stringify({ story: story.id, progress: playing.progress, moment: at }),
    );
  } catch {
    // Storage is full or blocked. The story still plays, it just won't be there next time.
  }
}

export function clearStory(gameId: string): void {
  try {
    localStorage.removeItem(key(gameId));
  } catch {
    // Nothing was saved either.
  }
}

/** The saved text, or null if there's none or the browser blocks storage. */
export function savedStory(gameId: string): string | null {
  try {
    return localStorage.getItem(key(gameId));
  } catch {
    return null;
  }
}

/** Reads a save, or gives null if it's damaged or belongs to a different story. */
export function readStory(saved: string | null, pack: Pack): Playing | null {
  const { story } = pack;
  if (!story || !saved) return null;
  try {
    const data = JSON.parse(saved) as { story: string } & Playing;
    const { progress: p, moment } = data;
    const known = (ids: string[]) => ids.every((id) => pack.cast.some((c) => c.id === id));
    if (data.story !== story.id || !story.stops[p.stop]) return null;
    if (!known([p.me, ...p.back, ...p.team]) || !Array.isArray(p.seen)) return null;
    const playing = { progress: p, moment };
    // Throws if the moment points at something that isn't in the story.
    script(story, playing);
    if (moment.kind === 'crew') friendIn(story, p, moment.fight);
    return playing;
  } catch {
    return null;
  }
}
