import { z } from 'zod';
import { lookSchema } from './look';
import { name, slug, text } from './text';

/**
 * Story mode, as data. Every story has the same shape, so every game can be finished: you wake up,
 * someone sends for you and asks for help, and you pick your first character. Then you go from town
 * to town, winning over the rest of the crew on the roads and beating whoever runs each place, until
 * you can take on the final four and the champion.
 *
 * The characters are the friends. Everybody else is made up for the story: who sends you off, your
 * rival, and the people who run the towns. What Claude writes is who they are, where it is, and every
 * word. The maps are drawn by the web app.
 */

/** The painted places a battle can be. `lib/stage/scenes.ts` in the web app draws them. */
export const SCENES = [
  'rooftop',
  'club',
  'street',
  'festival',
  'pub',
  'flat',
  'beach',
  'campsite',
  'meadow',
  'arena',
] as const;
export type SceneId = (typeof SCENES)[number];

/** What a town and the road into it look like. `lib/world` in the web app draws them. */
export const TOWN_LOOKS = ['village', 'city', 'seaside', 'woods', 'hills', 'business'] as const;
export type TownLook = (typeof TOWN_LOOKS)[number];

/** Pictures for what the leaders give you. `lib/story/things.ts` in the web app draws them. */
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

/** How many towns a new story gets, and the most the format allows. */
export const TOWNS = 5;
export const TOWNS_MIN = 3;
export const TOWNS_MAX = 8;
export const FINALISTS = 4;
export const LOCALS = 3;

/** How long each kind of text can be. The generator tells Claude the same numbers. */
export const STORY_TEXT = {
  line: [2, 160],
  name: [2, 28],
  title: [2, 40],
  role: [2, 40],
  hook: [10, 160],
  epilogue: [10, 160],
} as const satisfies Record<string, readonly [number, number]>;

const words = (kind: keyof typeof STORY_TEXT) => text(STORY_TEXT[kind][0], STORY_TEXT[kind][1]);

/**
 * One line of the script. Every scene has one person in it besides you, and the narrator says the
 * rest. `{player}` and `{guide}` stand for names chosen when the game starts, and `{them}` and
 * `{their}` for the player, for when people talk about them.
 */
export const lineSchema = z.object({ by: z.enum(['them', 'narrator']), text: words('line') });
export type Line = z.infer<typeof lineSchema>;
const lines = (min: number, max: number) => z.array(lineSchema).min(min).max(max);

export const personSchema = z.object({
  name: name(STORY_TEXT.name[1]),
  /** What they do, such as "Head of Payroll". */
  role: words('role'),
  look: lookSchema,
});
export type Person = z.infer<typeof personSchema>;

/** Someone you battle. The engine fills the rest of their team. */
export const opponentSchema = personSchema.extend({
  /** The character they're known for, who comes out last. */
  ace: slug,
  before: lines(1, 6),
  beaten: lines(1, 6),
});
export type Opponent = z.infer<typeof opponentSchema>;

export const townSchema = z.object({
  name: name(STORY_TEXT.name[1]),
  look: z.enum(TOWN_LOOKS),
  /** What the sign on the way in says. */
  sign: words('line'),
  road: z.object({ name: name(STORY_TEXT.name[1]), challenger: opponentSchema }),
  locals: z.array(personSchema.extend({ says: lines(1, 3) })).length(LOCALS),
  hall: z.object({ name: name(STORY_TEXT.name[1]), scene: z.enum(SCENES) }),
  leader: opponentSchema,
  /** What you get for beating the leader. */
  prize: z.object({ icon: z.enum(THINGS), name: name(STORY_TEXT.name[1]) }),
  /** The guide rings you afterwards. */
  call: lines(1, 4),
});
export type Town = z.infer<typeof townSchema>;

export const storySchema = z.object({
  /** New for every story, so a save can't carry over into a different one. */
  id: z.string().regex(/^[a-z0-9-]{4,40}$/),
  title: name(STORY_TEXT.title[1]),
  hook: words('hook'),
  /** What to call the things you win, as in "3 lanyards". */
  prizes: words('name'),
  home: z.object({
    name: name(STORY_TEXT.name[1]),
    look: z.enum(TOWN_LOOKS),
    /** Whoever gets you out of bed and says you're wanted. */
    waker: personSchema.extend({ says: lines(2, 6) }),
  }),
  guide: personSchema.extend({
    /** Where you meet them. */
    place: name(STORY_TEXT.name[1]),
    /** They explain what's wrong and ask for your help. */
    asks: lines(3, 10),
    /** Once you've picked your first character. */
    sendsOff: lines(2, 6),
  }),
  /** Picks a character after you do. */
  rival: personSchema.extend({
    before: lines(1, 5),
    beaten: lines(1, 4),
    /** The second time, on the road to the final. */
    beforeAgain: lines(1, 5),
    beatenAgain: lines(1, 4),
  }),
  towns: z.array(townSchema).min(TOWNS_MIN).max(TOWNS_MAX),
  final: z.object({
    name: name(STORY_TEXT.name[1]),
    /** What the four of them are called together. */
    four: name(STORY_TEXT.name[1]),
    look: z.enum(TOWN_LOOKS),
    road: name(STORY_TEXT.name[1]),
    scene: z.enum(SCENES),
    arrive: lines(1, 5),
    finalists: z.array(opponentSchema).length(FINALISTS),
    champion: opponentSchema,
  }),
  /** With the guide, once the champion is beaten. */
  ending: lines(3, 10),
  /** What each character says when they join you, and where they end up. */
  crew: z.array(z.object({ friend: slug, joins: words('line'), epilogue: words('epilogue') })),
});
export type Story = z.infer<typeof storySchema>;

type Problem = { path: (string | number)[]; message: string };

/** What's wrong between the story and the cast. */
export function storyProblems(story: Story, cast: readonly string[]): Problem[] {
  const problems: Problem[] = [];
  const inCast = (path: Problem['path'], id: string) => {
    if (!cast.includes(id)) problems.push({ path, message: `${id} isn’t in the cast` });
  };
  story.towns.forEach((t, i) => {
    inCast(['towns', i, 'road', 'challenger', 'ace'], t.road.challenger.ace);
    inCast(['towns', i, 'leader', 'ace'], t.leader.ace);
  });
  story.final.finalists.forEach((f, i) => inCast(['final', 'finalists', i, 'ace'], f.ace));
  inCast(['final', 'champion', 'ace'], story.final.champion.ace);
  const written = story.crew.map((c) => c.friend);
  if (written.length !== cast.length || !cast.every((id) => written.includes(id))) {
    problems.push({ path: ['crew'], message: 'everyone in the cast needs exactly one entry' });
  }
  return problems;
}
