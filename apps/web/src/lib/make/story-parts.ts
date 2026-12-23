import {
  friendsAt,
  LOOKOUTS_MAX,
  SCENES,
  STORY_TEXT,
  stopsFor,
  THINGS,
  type Line,
  type Stop,
  type Story,
} from '@crewquest/pack-schema';
import { z } from 'zod';
import type { LineRules } from './check-lines';

/**
 * The shape of what Claude writes for a story, and turning it into the pack's own shape. As with the
 * cast, Claude writes the words and this code makes sure the story can be finished.
 */

const upTo = (kind: keyof typeof STORY_TEXT) => `Up to ${STORY_TEXT[kind][1]} characters`;
const line = z.object({
  who: z.int().describe('The number of the friend who says it, or 0 for the narrator'),
  text: z.string().describe(upTo('line')),
});
const lines = (count: string) => z.array(line).describe(`${count} lines`);
const friend = z.int().describe('The friend’s number');

export const planSchema = z.object({
  title: z.string().describe(upTo('title')),
  hook: z.string().describe(`1 or 2 sentences to make someone want to play. ${upTo('hook')}`),
  cause: z.string().describe('How the egos got loose, in a sentence or two. Notes, not shown'),
  motive: z.string().describe('Why the last boss’s ego did it. Notes, not shown'),
  companion: friend,
  stops: z.array(
    z.object({
      name: z.string().describe(`What the place is called. ${upTo('name')}`),
      scene: z.enum(SCENES),
      boss: friend,
      lookouts: z.array(z.int()).describe(`The other friends here: 0 to ${LOOKOUTS_MAX}`),
      happens: z.string().describe('What’s going on here, and what the boss’s ego is up to. Notes'),
      weakness: z.string().describe('What the boss can’t bear anybody mentioning. Notes'),
      clue: z.string().describe('The thing lying about that gives the weakness away. Notes'),
      leads_on: z.string().describe('What points to the next stop or the culprit. Notes'),
    }),
  ),
  opening: lines('7 to 10'),
  glow_up: lines('3 to 5'),
  ending: lines('6 to 9'),
  epilogue: z.array(z.object({ friend, text: z.string().describe(upTo('epilogue')) })),
});
export type Plan = z.infer<typeof planSchema>;

export const stopSchema = z.object({
  arrive: lines('3 to 5'),
  things: z
    .array(
      z.object({
        icon: z.enum(THINGS),
        name: z.string().describe(upTo('name')),
        lines: lines('1 to 3'),
        clue: z.boolean(),
      }),
    )
    .describe('Exactly 3 things, and exactly 1 of them is the clue'),
  lookouts: z
    .array(z.object({ friend, challenge: lines('2 to 3'), beaten: lines('2 to 4') }))
    .describe('One for each lookout in the plan, or none'),
  boss: z.object({
    entrance: lines('3 to 5'),
    dare: z.string().describe(`The boss’s boast. ${upTo('line')}`),
    replies: z
      .array(
        z.object({
          text: z.string().describe(`What the player says. ${upTo('choice')}`),
          answer: z.string().describe(`What the boss says back. ${upTo('line')}`),
          works: z.boolean(),
        }),
      )
      .describe('Exactly 3, and exactly 1 of them works'),
    beaten: lines('3 to 6'),
  }),
  stamp: z.object({ icon: z.enum(THINGS), name: z.string().describe(upTo('name')) }),
});
export type WrittenStop = z.infer<typeof stopSchema>;

/** Puts everyone in exactly one place, or says why the plan can't be used. */
export function tidyPlan(plan: Plan, friends: number): Plan {
  const everyone = Array.from({ length: friends }, (_, i) => i + 1);
  const wanted = stopsFor(friends);
  if (plan.stops.length !== wanted) throw new Error(`${plan.stops.length} stops, not ${wanted}`);
  const placed = [plan.companion, ...plan.stops.map((s) => s.boss)];
  if (new Set(placed).size !== placed.length || !placed.every((n) => everyone.includes(n))) {
    throw new Error('The companion and the bosses must be different friends');
  }
  const stops = plan.stops.map((s) => ({
    ...s,
    lookouts: s.lookouts.filter((n) => {
      const free = everyone.includes(n) && !placed.includes(n);
      if (free) placed.push(n);
      return free;
    }),
  }));
  for (const s of stops) for (const n of s.lookouts.splice(LOOKOUTS_MAX)) placed.splice(placed.indexOf(n), 1); // prettier-ignore
  for (const n of everyone.filter((n) => !placed.includes(n))) {
    // The last stop is for the culprit alone, unless there's nowhere else.
    const room = stops.filter((s) => s.lookouts.length < LOOKOUTS_MAX);
    const early = room.filter((s) => s !== stops.at(-1));
    const choice = early.length > 0 ? early : room;
    choice.reduce((a, b) => (b.lookouts.length < a.lookouts.length ? b : a)).lookouts.push(n);
  }
  const ends = plan.epilogue.filter((e, i) => plan.epilogue.findIndex((x) => x.friend === e.friend) === i); // prettier-ignore
  if (!everyone.every((n) => ends.some((e) => e.friend === n))) {
    throw new Error('Somebody has no epilogue');
  }
  if (plan.opening.length < 3 || plan.glow_up.length < 2 || plan.ending.length < 3) {
    throw new Error('A scene is too short');
  }
  return { ...plan, stops, epilogue: ends.filter((e) => everyone.includes(e.friend)) };
}

export function tidyStop(stop: WrittenStop, plan: Plan['stops'][number]): WrittenStop {
  const { things, boss } = stop;
  const one = (list: boolean[]) => list.filter(Boolean).length === 1;
  if (things.length !== 3 || !one(things.map((t) => t.clue))) {
    throw new Error('There must be 3 things and 1 clue');
  }
  if (boss.replies.length !== 3 || !one(boss.replies.map((r) => r.works))) {
    throw new Error('There must be 3 replies and 1 that works');
  }
  const lookouts = plan.lookouts.map((n) => {
    const mine = stop.lookouts.find((l) => l.friend === n);
    if (!mine) throw new Error(`Lookout ${n} wasn’t written`);
    return mine;
  });
  const scenes = [
    [stop.arrive, 2],
    [boss.entrance, 2],
    [boss.beaten, 2],
    ...things.map((t) => [t.lines, 1] as const),
    ...lookouts.flatMap((l) => [[l.challenge, 1] as const, [l.beaten, 1] as const]),
  ] as const;
  if (scenes.some(([script, least]) => script.length < least)) {
    throw new Error('A scene is too short');
  }
  return { ...stop, lookouts };
}

const idOf = (n: number) => `friend-${n}`;

/** The whole story in the pack's shape. Text that's too long is still too long: it's checked next. */
export function assembleStory(id: string, plan: Plan, written: WrittenStop[]): Story {
  const companion = idOf(plan.companion);
  const back = new Set([companion]);
  // Someone who isn't there can't speak, so the companion says it for them.
  const script = (from: Plan['opening'], most: number, here: string[] = []): Line[] =>
    from.slice(0, most).map(({ who, text }) => {
      const speaker = idOf(who);
      if (who === 0) return { who: null, text };
      return { who: back.has(speaker) || here.includes(speaker) ? speaker : companion, text };
    });

  const opening = script(plan.opening, 10);
  let glowUp: Line[] = [];
  const stops = plan.stops.map((p, i): Stop => {
    const w = written[i];
    const stop: Stop = {
      name: p.name,
      scene: p.scene,
      arrive: [],
      things: [],
      lookouts: p.lookouts.map((n) => ({ friend: idOf(n), challenge: [], beaten: [] })),
      boss: {
        friend: idOf(p.boss),
        entrance: [],
        dare: w.boss.dare,
        replies: w.boss.replies.map((r) => ({ ...r })),
        beaten: [],
      },
      stamp: { ...w.stamp },
    };
    const here = friendsAt(stop);
    stop.arrive = script(w.arrive, 8, here);
    stop.things = w.things.map((t) => ({ ...t, lines: script(t.lines, 4, here) }));
    stop.lookouts.forEach((l, j) => {
      l.challenge = script(w.lookouts[j].challenge, 4, here);
      l.beaten = script(w.lookouts[j].beaten, 4, here);
    });
    stop.boss.entrance = script(w.boss.entrance, 6, here);
    stop.boss.beaten = script(w.boss.beaten, 6, here);
    here.forEach((f) => back.add(f));
    if (i === plan.stops.length - 2) glowUp = script(plan.glow_up, 6);
    return stop;
  });
  return {
    id,
    title: plan.title,
    hook: plan.hook,
    companion,
    opening,
    stops,
    glowUp,
    ending: script(plan.ending, 10),
    epilogue: plan.epilogue.map((e) => ({ friend: idOf(e.friend), text: e.text })),
  };
}

type Kind = keyof typeof STORY_TEXT;
/** A piece of text in a story, and where to put it back. */
type Text = { id: string; kind: Kind; get: () => string; set: (text: string) => void };

/** Every piece of text a player would read, with an id that says where it is. */
export function textsOf(story: Story): Text[] {
  const all: Text[] = [];
  const add = <K extends string>(id: string, kind: Kind, holder: Record<K, string>, key: K) =>
    all.push({
      id,
      kind,
      get: () => holder[key],
      set: (text) => void (holder[key] = text as (typeof holder)[K]),
    });
  const script = (id: string, from: Line[]) =>
    from.forEach((l, i) => add(`${id}.${i + 1}.${l.who ?? 'narrator'}`, 'line', l, 'text'));
  add('story.title', 'title', story, 'title');
  add('story.hook', 'hook', story, 'hook');
  script('opening', story.opening);
  story.stops.forEach((s, i) => {
    const at = `stop${i + 1}`;
    add(`${at}.name`, 'name', s, 'name');
    script(`${at}.arrive`, s.arrive);
    s.things.forEach((t, j) => {
      add(`${at}.thing${j + 1}.name`, 'name', t, 'name');
      script(`${at}.thing${j + 1}`, t.lines);
    });
    s.lookouts.forEach((l, j) => {
      script(`${at}.lookout${j + 1}.challenge`, l.challenge);
      script(`${at}.lookout${j + 1}.beaten`, l.beaten);
    });
    script(`${at}.boss.entrance`, s.boss.entrance);
    add(`${at}.boss.dare`, 'line', s.boss, 'dare');
    s.boss.replies.forEach((r, j) => {
      add(`${at}.reply${j + 1}.text`, 'choice', r, 'text');
      add(`${at}.reply${j + 1}.answer`, 'line', r, 'answer');
    });
    script(`${at}.boss.beaten`, s.boss.beaten);
    add(`${at}.stamp.name`, 'name', s.stamp, 'name');
  });
  script('glow-up', story.glowUp);
  script('ending', story.ending);
  for (const e of story.epilogue) add(`epilogue.${e.friend}`, 'epilogue', e, 'text');
  return all;
}

const PLAIN: Record<Kind, string> = {
  title: 'The Big Night Out',
  hook: 'Everyone’s ego has got loose. Get your friends back before the night’s over.',
  line: 'Right, then. Here we go.',
  choice: 'Is that the best you’ve got?',
  name: 'Something Odd',
  epilogue: 'Had a lovely time, all things considered.',
};

export function storyRulesFor(texts: Text[]): LineRules {
  const kinds = new Map(texts.map((t) => [t.id, t.kind]));
  return {
    length: (id) => STORY_TEXT[kinds.get(id)!],
    isName: (id) => ['title', 'name'].includes(kinds.get(id)!),
    isUnique: () => false,
    plain: (id) => PLAIN[kinds.get(id)!],
  };
}
