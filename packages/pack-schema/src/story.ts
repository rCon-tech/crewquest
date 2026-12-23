import { z } from 'zod';
import { name, slug, text } from './text';

/**
 * Story mode, as data. Every story has the same shape, so every game can be finished: everyone's ego
 * gets loose for a night and takes their place, and you go from stop to stop winning your friends
 * back. What Claude writes is where, why, who's behind it, and every word.
 *
 * Anyone in the cast can play it as themselves. Your own ego turns up at the stop where you'd have
 * been, so nothing here may assume who's playing.
 */

/** The painted places a stop can be. `lib/stage/scenes.ts` in the web app draws them. */
export const SCENES = [
  'rooftop',
  'club',
  'street',
  'festival',
  'pub',
  'flat',
  'beach',
  'campsite',
] as const;
export type SceneId = (typeof SCENES)[number];

/** Things that can be lying about. `lib/story/things.ts` in the web app draws them. */
export const THINGS = [
  'bag',
  'book',
  'bottle',
  'box',
  'cake',
  'camera',
  'clock',
  'coat',
  'cup',
  'food',
  'guitar',
  'hat',
  'key',
  'lamp',
  'letter',
  'microphone',
  'phone',
  'plant',
  'shoe',
  'sign',
  'speaker',
  'ticket',
  'trophy',
  'umbrella',
] as const;
export type ThingId = (typeof THINGS)[number];

/** Fewest and most stops, counting the last. `stopsFor` says how many a cast gets. */
export const STOPS_MIN = 3;
export const STOPS_MAX = 5;
/** Friends at one stop besides its boss. */
export const LOOKOUTS_MAX = 2;

/** Everyone but the companion is at a stop, and nobody waits more than 3 to a place. */
export const stopsFor = (cast: number) => Math.min(STOPS_MAX, Math.max(STOPS_MIN, cast - 1));

/** How long each kind of text can be. The generator tells Claude the same numbers. */
export const STORY_TEXT = {
  line: [2, 160],
  choice: [2, 70],
  name: [2, 28],
  title: [2, 40],
  hook: [10, 160],
  epilogue: [10, 160],
} as const satisfies Record<string, readonly [number, number]>;

const words = (kind: keyof typeof STORY_TEXT) => text(STORY_TEXT[kind][0], STORY_TEXT[kind][1]);

/** One line of the script. `who` is null for the narrator. */
export const lineSchema = z.object({ who: slug.nullable(), text: words('line') });
export type Line = z.infer<typeof lineSchema>;
const lines = (min: number, max: number) => z.array(lineSchema).min(min).max(max);

export const stopSchema = z.object({
  name: name(STORY_TEXT.name[1]),
  scene: z.enum(SCENES),
  arrive: lines(2, 8),
  /** Things to look at. One of them gives away what will throw the boss. */
  things: z
    .array(
      z.object({
        icon: z.enum(THINGS),
        name: words('name'),
        lines: lines(1, 4),
        clue: z.boolean(),
      }),
    )
    .min(2)
    .max(3)
    .refine((t) => t.filter((x) => x.clue).length === 1, 'exactly one thing is the clue'),
  /** Friends whose egos stand between you and the boss. */
  lookouts: z
    .array(z.object({ friend: slug, challenge: lines(1, 4), beaten: lines(1, 4) }))
    .max(LOOKOUTS_MAX),
  boss: z.object({
    friend: slug,
    entrance: lines(2, 6),
    /** What the boss says that you answer. The right answer uses the clue. */
    dare: words('line'),
    replies: z
      .array(z.object({ text: words('choice'), answer: words('line'), works: z.boolean() }))
      .length(3)
      .refine((r) => r.filter((x) => x.works).length === 1, 'exactly one reply works'),
    beaten: lines(2, 6),
  }),
  stamp: z.object({ icon: z.enum(THINGS), name: name(STORY_TEXT.name[1]) }),
});
export type Stop = z.infer<typeof stopSchema>;

export const storySchema = z.object({
  /** New for every story, so a save can't carry over into a different one. */
  id: z.string().regex(/^[a-z0-9-]{4,40}$/),
  title: name(STORY_TEXT.title[1]),
  hook: words('hook'),
  /** The friend whose ego missed them. They're with you from the start. */
  companion: slug,
  opening: lines(3, 10),
  /** In order. The boss of the last one is behind it all. */
  stops: z.array(stopSchema).min(STOPS_MIN).max(STOPS_MAX),
  /** Just before the last stop, when you become your glow-up. */
  glowUp: lines(2, 6),
  ending: lines(3, 10),
  /** Where everyone ends up, one for each friend. */
  epilogue: z.array(z.object({ friend: slug, text: words('epilogue') })),
});
export type Story = z.infer<typeof storySchema>;

/** The friends met at a stop, boss last. */
export const friendsAt = (stop: Pick<Stop, 'lookouts' | 'boss'>): string[] => [
  ...stop.lookouts.map((l) => l.friend),
  stop.boss.friend,
];

type Problem = { path: (string | number)[]; message: string };

/** What's wrong between the story and the cast: someone missing, or speaking before they're back. */
export function storyProblems(story: Story, cast: readonly string[]): Problem[] {
  const problems: Problem[] = [];
  const say = (path: Problem['path'], message: string) => problems.push({ path, message });
  const speakers = new Set([story.companion]);
  const check = (path: Problem['path'], script: Line[], also: string[] = []) =>
    script.forEach((l, i) => {
      if (l.who !== null && !speakers.has(l.who) && !also.includes(l.who)) {
        say([...path, i, 'who'], `${l.who} isn’t here to say this`);
      }
    });

  if (!cast.includes(story.companion)) say(['companion'], 'the companion isn’t in the cast');
  check(['opening'], story.opening);
  const met = [story.companion];
  story.stops.forEach((stop, i) => {
    const at = ['stops', i];
    const here = friendsAt(stop);
    met.push(...here);
    check([...at, 'arrive'], stop.arrive, here);
    stop.things.forEach((t, j) => check([...at, 'things', j, 'lines'], t.lines, here));
    stop.lookouts.forEach((l, j) => {
      check([...at, 'lookouts', j, 'challenge'], l.challenge, here);
      check([...at, 'lookouts', j, 'beaten'], l.beaten, here);
    });
    check([...at, 'boss', 'entrance'], stop.boss.entrance, here);
    check([...at, 'boss', 'beaten'], stop.boss.beaten, here);
    here.forEach((id) => speakers.add(id));
    if (i === story.stops.length - 2) check(['glowUp'], story.glowUp);
  });
  check(['ending'], story.ending);
  const everyoneOnce = (ids: string[]) =>
    ids.length === cast.length && cast.every((id) => ids.includes(id));
  if (!everyoneOnce(met)) say(['stops'], 'everyone but the companion must be at exactly one stop');
  if (!everyoneOnce(story.epilogue.map((e) => e.friend))) {
    say(['epilogue'], 'everyone needs exactly one line');
  }
  return problems;
}
