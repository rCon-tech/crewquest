import {
  FINALISTS,
  LOCALS,
  SCENES,
  STORY_TEXT,
  THINGS,
  TOWN_LOOKS,
  TOWNS,
  type Line,
  type Opponent,
  type Person,
  type Story,
} from '@crewquest/pack-schema';
import { z } from 'zod';
import type { LineRules } from './check-lines';
import { lookOf, wearsSchema } from './people';

/**
 * The shape of what Claude writes for a story, and turning it into the pack's own shape. As with the
 * cast, Claude writes the words and this code makes sure the story can be finished.
 *
 * The plan says who and where. Then the start, each town and the finale are written from it, all at
 * the same time.
 */

const upTo = (kind: keyof typeof STORY_TEXT) => `Up to ${STORY_TEXT[kind][1]} characters`;
const line = z.object({
  by: z.enum(['them', 'narrator']),
  text: z.string().describe(upTo('line')),
});
const lines = (count: string) => z.array(line).describe(`${count} lines`);
const named = (what: string) => z.string().describe(`${what}. ${upTo('name')}`);
const friend = z.int().describe('The friend’s number');

const personSchema = z.object({
  name: named('What they’re called'),
  role: z.string().describe(`Who they are, such as "Head of Lost Property". ${upTo('role')}`),
  wears: wearsSchema,
});
const rivalSchema = personSchema.extend({
  character: z.string().describe('What they’re like and how they talk. Notes, not shown'),
});
const opponentSchema = rivalSchema.extend({
  ace: friend.describe(
    'The friend whose character suits them best. Different for each if possible',
  ),
});

export const planSchema = z.object({
  title: z.string().describe(upTo('title')),
  hook: z.string().describe(`1 or 2 sentences to make someone want to play. ${upTo('hook')}`),
  trouble: z.string().describe('What’s gone wrong, and why it takes a journey. Notes, not shown'),
  twist: z.string().describe('What’s behind it, and the fair hints on the way. Notes, not shown'),
  running_jokes: z.array(z.string()).describe('2 to 4 jokes that build. Notes, not shown'),
  prizes: named('What the things you win are called together, such as "Keycards"'),
  home: z.object({ name: named('Where you live'), look: z.enum(TOWN_LOOKS), waker: rivalSchema }),
  guide: rivalSchema.extend({ place: named('The building where you meet them') }),
  rival: rivalSchema,
  towns: z
    .array(
      z.object({
        name: named('The town'),
        look: z.enum(TOWN_LOOKS),
        road: named('The road that leads to it'),
        challenger: opponentSchema.describe('Somebody on that road who fancies a battle'),
        hall: named('The building the leader runs'),
        scene: z.enum(SCENES).describe('The painted picture behind the leader’s battle'),
        leader: opponentSchema,
        prize: z.object({ icon: z.enum(THINGS), name: named('What the leader gives you') }),
        happens: z.string().describe('What’s wrong here and how beating them helps. Notes'),
      }),
    )
    .describe(`Exactly ${TOWNS}, in order`),
  final: z.object({
    name: named('Where the last battles are'),
    four: named('What the four are called together, such as "The Board"'),
    look: z.enum(TOWN_LOOKS),
    road: named('The road that leads there'),
    scene: z.enum(SCENES),
    finalists: z.array(opponentSchema).describe(`Exactly ${FINALISTS}`),
    champion: opponentSchema.describe('Who’s really behind it all'),
  }),
});
export type Plan = z.infer<typeof planSchema>;

const battle = { before: lines('1 to 3'), beaten: lines('1 to 3') };

export const startSchema = z.object({
  waker: lines('2 to 5'),
  guide_asks: lines('5 to 8'),
  guide_sends_off: lines('2 to 4'),
  rival_before: lines('2 to 3'),
  rival_beaten: lines('1 to 2'),
  joins: z
    .array(z.object({ friend, text: z.string().describe(upTo('line')) }))
    .describe('What each friend’s character says as they join you. One for every friend'),
});
export type WrittenStart = z.infer<typeof startSchema>;

export const townSchema = z.object({
  sign: z.string().describe(`The sign on the way into town. ${upTo('line')}`),
  challenger: z.object(battle),
  locals: z
    .array(personSchema.extend({ says: lines('1 to 2') }))
    .describe(`Exactly ${LOCALS} people in the street`),
  leader: z.object({ before: lines('2 to 4'), beaten: lines('2 to 4') }),
  call: lines('1 to 3').describe('The guide rings you afterwards. 1 to 3 lines'),
});
export type WrittenTown = z.infer<typeof townSchema>;

export const finaleSchema = z.object({
  rival_before: lines('2 to 3'),
  rival_beaten: lines('1 to 2'),
  arrive: lines('1 to 3'),
  finalists: z.array(z.object(battle)).describe(`Exactly ${FINALISTS}, in the plan’s order`),
  champion: z.object({ before: lines('3 to 5'), beaten: lines('2 to 4') }),
  ending: lines('5 to 8'),
  epilogues: z
    .array(z.object({ friend, text: z.string().describe(upTo('epilogue')) }))
    .describe('Where each friend’s character ends up. One for every friend'),
});
export type WrittenFinale = z.infer<typeof finaleSchema>;

const everyone = (friends: number) => Array.from({ length: friends }, (_, i) => i + 1);

/** Checks that there's the right number of everything, and that everyone's best character exists. */
export function tidyPlan(plan: Plan, friends: number): Plan {
  if (plan.towns.length !== TOWNS) throw new Error(`${plan.towns.length} towns, not ${TOWNS}`);
  const { finalists } = plan.final;
  if (finalists.length !== FINALISTS) throw new Error(`${finalists.length} finalists`);
  let turn = 0;
  const real = <T extends { ace: number }>(who: T): T => {
    turn += 1;
    return everyone(friends).includes(who.ace) ? who : { ...who, ace: (turn % friends) + 1 };
  };
  return {
    ...plan,
    towns: plan.towns.map((t) => ({
      ...t,
      challenger: real(t.challenger),
      leader: real(t.leader),
    })),
    final: { ...plan.final, finalists: finalists.map(real), champion: real(plan.final.champion) },
  };
}

function needs(scenes: (readonly [script: Line[], least: number])[]): void {
  if (scenes.some(([script, least]) => script.length < least)) {
    throw new Error('A scene is too short');
  }
}

/** One entry for each friend, in order. */
function forEach<T extends { friend: number }>(entries: T[], friends: number): T[] {
  return everyone(friends).map((n) => {
    const mine = entries.find((e) => e.friend === n);
    if (!mine) throw new Error(`Friend ${n} was left out`);
    return mine;
  });
}

export function tidyStart(start: WrittenStart, friends: number): WrittenStart {
  needs([
    [start.waker, 2],
    [start.guide_asks, 3],
    [start.guide_sends_off, 2],
    [start.rival_before, 1],
    [start.rival_beaten, 1],
  ]);
  return { ...start, joins: forEach(start.joins, friends) };
}

export function tidyTown(town: WrittenTown): WrittenTown {
  if (town.locals.length !== LOCALS) throw new Error(`${town.locals.length} locals, not ${LOCALS}`);
  needs([
    [town.challenger.before, 1],
    [town.challenger.beaten, 1],
    [town.leader.before, 1],
    [town.leader.beaten, 1],
    [town.call, 1],
    ...town.locals.map((l) => [l.says, 1] as const),
  ]);
  return town;
}

export function tidyFinale(finale: WrittenFinale, friends: number): WrittenFinale {
  if (finale.finalists.length !== FINALISTS)
    throw new Error(`${finale.finalists.length} finalists`);
  needs([
    [finale.rival_before, 1],
    [finale.rival_beaten, 1],
    [finale.arrive, 1],
    ...finale.finalists.flatMap((f) => [[f.before, 1] as const, [f.beaten, 1] as const]),
    [finale.champion.before, 1],
    [finale.champion.beaten, 1],
    [finale.ending, 3],
  ]);
  return { ...finale, epilogues: forEach(finale.epilogues, friends) };
}

const idOf = (n: number) => `friend-${n}`;

/** The whole story in the pack's shape. Text that's too long is still too long: it's checked next. */
export function assembleStory(
  id: string,
  plan: Plan,
  written: { start: WrittenStart; towns: WrittenTown[]; finale: WrittenFinale },
): Story {
  const { start, finale } = written;
  let turn = 0;
  const person = ({ name, role, wears }: z.infer<typeof personSchema>): Person => ({
    name,
    role,
    look: lookOf(wears, turn++),
  });
  const script = (from: Line[], most: number) => from.slice(0, most).map((l) => ({ ...l }));
  const opponent = (
    who: z.infer<typeof opponentSchema>,
    says: { before: Line[]; beaten: Line[] },
  ): Opponent => ({
    ...person(who),
    ace: idOf(who.ace),
    before: script(says.before, 6),
    beaten: script(says.beaten, 6),
  });
  const { home, guide, rival, towns, final } = plan;
  return {
    id,
    title: plan.title,
    hook: plan.hook,
    prizes: plan.prizes,
    home: {
      name: home.name,
      look: home.look,
      waker: { ...person(home.waker), says: script(start.waker, 6) },
    },
    guide: {
      ...person(guide),
      place: guide.place,
      asks: script(start.guide_asks, 10),
      sendsOff: script(start.guide_sends_off, 6),
    },
    rival: {
      ...person(rival),
      before: script(start.rival_before, 5),
      beaten: script(start.rival_beaten, 4),
      beforeAgain: script(finale.rival_before, 5),
      beatenAgain: script(finale.rival_beaten, 4),
    },
    towns: towns.map((t, i) => {
      const w = written.towns[i];
      return {
        name: t.name,
        look: t.look,
        sign: w.sign,
        road: { name: t.road, challenger: opponent(t.challenger, w.challenger) },
        locals: w.locals.map((l) => ({ ...person(l), says: script(l.says, 3) })),
        hall: { name: t.hall, scene: t.scene },
        leader: opponent(t.leader, w.leader),
        prize: { ...t.prize },
        call: script(w.call, 4),
      };
    }),
    final: {
      name: final.name,
      four: final.four,
      look: final.look,
      road: final.road,
      scene: final.scene,
      arrive: script(finale.arrive, 5),
      finalists: final.finalists.map((f, i) => opponent(f, finale.finalists[i])),
      champion: opponent(final.champion, finale.champion),
    },
    ending: script(finale.ending, 10),
    crew: start.joins.map((j, i) => ({
      friend: idOf(j.friend),
      joins: j.text,
      epilogue: finale.epilogues[i].text,
    })),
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
    from.forEach((l, i) => add(`${id}.${i + 1}${l.by === 'them' ? '' : '.narrator'}`, 'line', l, 'text')); // prettier-ignore
  const person = (id: string, who: Person) => {
    add(`${id}.name`, 'name', who, 'name');
    add(`${id}.role`, 'role', who, 'role');
  };
  const opponent = (id: string, who: Opponent) => {
    person(id, who);
    script(`${id}.before`, who.before);
    script(`${id}.beaten`, who.beaten);
  };
  const { home, guide, rival, final } = story;
  add('story.title', 'title', story, 'title');
  add('story.hook', 'hook', story, 'hook');
  add('story.prizes', 'name', story, 'prizes');
  add('home.name', 'name', home, 'name');
  person('waker', home.waker);
  script('waker.says', home.waker.says);
  person('guide', guide);
  add('guide.place', 'name', guide, 'place');
  script('guide.asks', guide.asks);
  script('guide.sends-off', guide.sendsOff);
  person('rival', rival);
  script('rival.before', rival.before);
  script('rival.beaten', rival.beaten);
  script('rival.before-again', rival.beforeAgain);
  script('rival.beaten-again', rival.beatenAgain);
  story.towns.forEach((t, i) => {
    const at = `town${i + 1}`;
    add(`${at}.name`, 'name', t, 'name');
    add(`${at}.sign`, 'line', t, 'sign');
    add(`${at}.road.name`, 'name', t.road, 'name');
    opponent(`${at}.challenger`, t.road.challenger);
    t.locals.forEach((l, j) => {
      person(`${at}.local${j + 1}`, l);
      script(`${at}.local${j + 1}.says`, l.says);
    });
    add(`${at}.hall.name`, 'name', t.hall, 'name');
    opponent(`${at}.leader`, t.leader);
    add(`${at}.prize.name`, 'name', t.prize, 'name');
    script(`${at}.guide-calls`, t.call);
  });
  add('final.name', 'name', final, 'name');
  add('final.four', 'name', final, 'four');
  add('final.road', 'name', final, 'road');
  script('final.arrive', final.arrive);
  final.finalists.forEach((f, i) => opponent(`finalist${i + 1}`, f));
  opponent('champion', final.champion);
  script('ending.guide', story.ending);
  for (const c of story.crew) {
    add(`${c.friend}.joins`, 'line', c, 'joins');
    add(`${c.friend}.epilogue`, 'epilogue', c, 'epilogue');
  }
  return all;
}

/** Only things people say can have the player's name in them. */
const SPOKEN: Kind[] = ['line', 'epilogue'];
const STANDS_FOR = ['player', 'guide', 'them', 'their'];

/** Makes a text ready to print: a slip with a placeholder must never reach the screen. */
export function readyText(kind: Kind, text: string): string {
  return text
    .replace(/\{(\w*)\}/g, (all, word: string) =>
      SPOKEN.includes(kind) && STANDS_FOR.includes(word) ? all : word === 'player' ? 'you' : '',
    )
    .replace(/ {2,}/g, ' ')
    .trim();
}

const PLAIN: Record<Kind, string> = {
  title: 'The Big Adventure',
  hook: 'Something’s gone wrong, and it’s going to take the whole crew to fix it.',
  line: 'Right, then. Here we go.',
  name: 'Somebody New',
  role: 'Just passing through',
  epilogue: 'Went home happy, all things considered.',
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
