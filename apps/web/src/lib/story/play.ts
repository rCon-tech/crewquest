import { designSchema, type Design } from '../art/design';
import { withBuild } from './you';
import {
  foundOn,
  GLOW_UP_LEVEL,
  levelCap,
  levelUp,
  START_LEVEL,
  type CrewMember,
  type Fight,
} from '@crewquest/engine';
import { STORY_TEXT, type Line, type Pack, type Person, type Story } from '@crewquest/pack-schema'; // prettier-ignore
import { z } from 'zod';
import type { Setting, StoryPlace } from '../stage/story-places';
import { mapIds, mapOf, solid, type Dir, type Exit, type MapId, type Placed, type Role, type Spot } from '../world/maps'; // prettier-ignore

/**
 * What happens in a story. Everything here works out what comes next from the save, so a story can be
 * closed at any moment and picked up again.
 */

export type You = {
  name: string;
  they: 'she' | 'he' | 'they';
  look: Design;
  /** What you call whoever sends you off. */
  guide: string;
};

export type Save = {
  story: string;
  you: You;
  map: MapId;
  spot: Spot;
  facing: Dir;
  /** What's been done: each `Done`, and who was picked first. */
  did: string[];
  /** Who's joined you. The first three battle, in that order. */
  crew: CrewMember[];
  /** How often each battle still to be won has been lost. */
  losses: Record<string, number>;
  won: number;
  lost: number;
};

type Done =
  | 'woken'
  | 'asked'
  | 'rival'
  | 'rival-again'
  | 'arrived'
  | 'champion'
  | 'ended'
  | `road-${number}`
  | `town-${number}`
  | `final-${number}`;

/** Who's talking: somebody in the story, one of the crew, or the narrator alone. */
export type Speaker =
  { kind: 'person'; person: Person; phone?: boolean } | { kind: 'friend'; friend: string } | null;

export type Happening =
  | { kind: 'talk'; who: Speaker; lines: Line[] }
  | { kind: 'did'; what: Done }
  | { kind: 'pick' }
  | { kind: 'battle'; fight: Fight }
  | { kind: 'joined'; friend: string }
  | { kind: 'levels'; before: CrewMember[]; after: CrewMember[] }
  | { kind: 'prize'; town: number }
  | { kind: 'ending' };

const did = (save: Save, what: Done) => save.did.includes(what);
export const finished = (save: Save) => did(save, 'ended');
const FIRST = 'first-';
/** Your first character, whoever goes first in battles now. */
export const starterOf = (save: Save) =>
  save.did.find((d) => d.startsWith(FIRST))?.slice(FIRST.length) ?? save.crew[0].id;

export const townsBeaten = (story: Story, save: Save) =>
  story.towns.filter((_, i) => did(save, `town-${i}`)).length;

export const keyOf = (fight: Fight) => Object.values(fight).join('-');

export const NAME_MAX = 16;
export const GUIDE_MAX = STORY_TEXT.name[1];
export const tidyName = (name: string, max = NAME_MAX) =>
  name.replace(/[{}]/g, '').trim().slice(0, max).trim();

export function begin(story: Story, you: You): Save {
  const room = mapOf(story, 'bedroom');
  const mat = [...room.exits.keys()][0].split(',').map(Number);
  return {
    story: story.id,
    you,
    map: 'bedroom',
    spot: { x: mat[0] + 2, y: 3 },
    facing: 'down',
    did: [],
    crew: [],
    losses: {},
    won: 0,
    lost: 0,
  };
}

/** Puts the names chosen at the start into a line. */
export function fill(text: string, you: You): string {
  const words: Record<string, string> = {
    player: you.name,
    guide: you.guide,
    them: { she: 'her', he: 'him', they: 'them' }[you.they],
    their: { she: 'her', he: 'his', they: 'their' }[you.they],
  };
  return text.replace(/\{(\w+)\}/g, (all, word: string) => words[word] ?? all);
}

/** The guide by the name the player gave them. */
export const guideOf = (story: Story, you: You): Person => ({ ...story.guide, name: you.guide });

const narrator = (...text: string[]): Happening => ({
  kind: 'talk',
  who: null,
  lines: text.map((t) => ({ by: 'narrator', text: t })),
});
const talk = (person: Person, lines: Line[], phone?: boolean): Happening => ({
  kind: 'talk',
  who: { kind: 'person', person, phone },
  lines,
});
/** What somebody says once they've nothing new to say. */
const again = (person: Person, lines: Line[]) => {
  const last = lines.findLast((l) => l.by === 'them') ?? lines[lines.length - 1];
  return talk(person, [last]);
};

const roadOfMap = (map: MapId) => (map.startsWith('road-') ? Number(map.slice(5)) : null);
const numberOf = (map: MapId) => Number(map.split('-')[1]);

/** Who somebody in a story battle is. A friend found in the grass isn't anybody's. */
export function opponentOf(story: Story, fight: Fight): Person | null {
  if (fight.kind === 'rival') return story.rival;
  if (fight.kind === 'challenger') return story.towns[fight.road].road.challenger;
  if (fight.kind === 'leader') return story.towns[fight.town].leader;
  if (fight.kind === 'finalist') return story.final.finalists[fight.index];
  if (fight.kind === 'champion') return story.final.champion;
  return null;
}

const rivalBattle = (story: Story): Happening[] => [
  talk(story.rival, story.rival.before),
  { kind: 'battle', fight: { kind: 'rival', again: false } },
];

/** What starts by itself where you are, whether you've just walked in or just opened the game. */
export function onEntering(story: Story, save: Save): Happening[] {
  const guide = guideOf(story, save.you);
  if (did(save, 'champion') && !did(save, 'ended')) return [{ kind: 'ending' }];
  if (save.map === 'bedroom' && !did(save, 'woken')) {
    return [talk(story.home.waker, story.home.waker.says), { kind: 'did', what: 'woken' }];
  }
  if (save.map === 'guide' && save.crew.length === 0) {
    const asks: Happening[] = [talk(guide, story.guide.asks), { kind: 'did', what: 'asked' }];
    return [...(did(save, 'asked') ? [] : asks), { kind: 'pick' }];
  }
  if (save.map === 'guide' && !did(save, 'rival')) return rivalBattle(story);
  if (save.map === 'final' && !did(save, 'arrived')) {
    return [
      { kind: 'talk', who: null, lines: story.final.arrive },
      { kind: 'did', what: 'arrived' },
    ];
  }
  return [];
}

export function pickFirst(story: Story, save: Save, friend: string): [Save, Happening[]] {
  return [
    { ...save, crew: [{ id: friend, level: START_LEVEL }], did: [...save.did, FIRST + friend] },
    [
      { kind: 'joined', friend },
      talk(guideOf(story, save.you), story.guide.sendsOff),
      ...rivalBattle(story),
    ],
  ];
}

/** Everyone standing on the map now. Some leave, and the finalists step aside once they're beaten. */
export function peopleHere(story: Story, save: Save): Placed[] {
  const map = mapOf(story, save.map);
  return map.people
    .filter((p) => {
      if (p.role === 'waker') return save.crew.length === 0;
      if (p.role === 'rival') return !did(save, save.map === 'guide' ? 'rival' : 'rival-again');
      return true;
    })
    .map((p) => {
      const beaten = p.role === 'finalist' && did(save, `final-${numberOf(save.map)}`);
      return beaten ? { ...p, x: p.x + 1, facing: 'left' } : p;
    });
}

/** Someone on this road who'll come over when they see you. */
export function watcher(story: Story, save: Save): Placed | null {
  const road = roadOfMap(save.map);
  if (road === null || did(save, road < story.towns.length ? `road-${road}` : 'rival-again')) {
    return null;
  }
  return peopleHere(story, save).find((p) => ['challenger', 'rival'].includes(p.role)) ?? null;
}

/** Talking to someone. */
export function onMeeting(story: Story, save: Save, role: Role): Happening[] {
  const n = numberOf(save.map);
  const meet = (
    who: Person & { before: Line[]; beaten: Line[] },
    done: Done,
    fight: Fight,
  ): Happening[] =>
    did(save, done) ? [again(who, who.beaten)] : [talk(who, who.before), { kind: 'battle', fight }];

  if (role.startsWith('local-')) {
    const local = story.towns[n].locals[Number(role.slice(6))];
    return [talk(local, local.says)];
  }
  if (role === 'waker') return [again(story.home.waker, story.home.waker.says)];
  if (role === 'guide') return [again(guideOf(story, save.you), story.guide.sendsOff)];
  if (role === 'rival' && save.map === 'guide') return rivalBattle(story);
  if (role === 'rival') {
    const { rival } = story;
    const second = { ...rival, before: rival.beforeAgain, beaten: rival.beatenAgain };
    return meet(second, 'rival-again', { kind: 'rival', again: true });
  }
  if (role === 'challenger') {
    return meet(story.towns[n].road.challenger, `road-${n}`, { kind: 'challenger', road: n });
  }
  if (role === 'leader') {
    return meet(story.towns[n].leader, `town-${n}`, { kind: 'leader', town: n });
  }
  const finalist = story.final.finalists[n];
  return finalist
    ? meet(finalist, `final-${n}`, { kind: 'finalist', index: n })
    : meet(story.final.champion, 'champion', { kind: 'champion' });
}

/** Why you can't go this way yet, or null if you can. */
export function gate(story: Story, save: Save, exit: Exit): string | null {
  const n = numberOf(save.map);
  if (save.map === 'home' && exit.to === 'road-0' && !did(save, 'rival')) {
    return `${save.you.guide} is waiting for you at ${story.guide.place}. It’s the one with the striped awning.`;
  }
  if (save.map === `town-${n}` && exit.to === `road-${n + 1}` && !did(save, `town-${n}`)) {
    const { prize, leader, hall } = story.towns[n];
    return `The way on is shut to anyone without the ${prize.name}. ${leader.name} has it, at ${hall.name}.`;
  }
  if (exit.to === `room-${n + 1}` && !did(save, `final-${n}`)) {
    return `${story.final.finalists[n].name} is in the way of the stairs, and knows it.`;
  }
  return null;
}

const NOBODY_IN = [
  'You knock. Somebody turns the telly down and pretends to be out.',
  'Nobody’s in. There’s a note on the door for somebody called Not You.',
  'You ring the bell. A dog answers, at length.',
];
export const nobodyIn = (door: Spot) => [narrator(NOBODY_IN[(door.x + door.y) % NOBODY_IN.length])];

/** Who's waiting in the long grass on this road. */
export function inTheGrass(story: Story, save: Save): string[] {
  const road = roadOfMap(save.map);
  if (road === null) return [];
  return foundOn(
    story,
    road,
    save.crew.map((c) => c.id),
  );
}

export const onFinding = (save: Save, friend: string): Happening[] => [
  narrator('The long grass rustles, then giggles. There’s somebody you know in there!'),
  { kind: 'battle', fight: { kind: 'found', road: numberOf(save.map), friend } },
];

/** What a battle changes, and what happens after it. */
export function afterBattle(
  story: Story,
  save: Save,
  fight: Fight,
  won: boolean,
): [Save, Happening[]] {
  const key = keyOf(fight);
  if (!won) {
    const losses = { ...save.losses, [key]: (save.losses[key] ?? 0) + 1 };
    return [
      { ...save, losses, lost: save.lost + 1 },
      [
        narrator(
          fight.kind === 'found'
            ? 'They dash off into the long grass, laughing. They can’t have gone far.'
            : 'Your crew needs a sit-down. But that took it out of the other side too: they’ll be weaker next time.',
        ),
      ],
    ];
  }
  const { [key]: _, ...losses } = save.losses;
  const fought = save.crew.slice(0, 3);
  const cap = levelCap(story.towns.length, townsBeaten(story, save));
  let crew = save.crew.map((c) => ({ ...c, level: levelUp(c.level, cap, fought.includes(c)) }));
  const levels: Happening = { kind: 'levels', before: save.crew, after: crew };
  const next = (done: Done | null, ...happenings: Happening[]): [Save, Happening[]] => [
    { ...save, crew, losses, won: save.won + 1, did: done ? [...save.did, done] : save.did },
    happenings,
  ];
  switch (fight.kind) {
    case 'found': {
      crew = [...crew, { id: fight.friend, level: Math.min(...crew.map((c) => c.level)) }];
      return next(null, { kind: 'joined', friend: fight.friend }, levels);
    }
    case 'rival': {
      const { rival } = story;
      const lines = fight.again ? rival.beatenAgain : rival.beaten;
      return next(fight.again ? 'rival-again' : 'rival', talk(rival, lines), levels);
    }
    case 'challenger': {
      const { challenger } = story.towns[fight.road].road;
      return next(`road-${fight.road}`, talk(challenger, challenger.beaten), levels);
    }
    case 'leader': {
      const { leader, call } = story.towns[fight.town];
      return next(
        `town-${fight.town}`,
        talk(leader, leader.beaten),
        { kind: 'prize', town: fight.town },
        levels,
        talk(guideOf(story, save.you), call, true),
      );
    }
    case 'finalist': {
      const who = story.final.finalists[fight.index];
      return next(`final-${fight.index}`, talk(who, who.beaten), levels);
    }
    case 'champion': {
      const { champion } = story.final;
      return next('champion', talk(champion, champion.beaten), { kind: 'ending' });
    }
  }
}

/** What to do next, in a line. */
export function goal(story: Story, save: Save): string {
  if (did(save, 'ended')) return 'You did it. Everyone’s talking about it.';
  if (!did(save, 'rival')) return `Go and see ${save.you.guide} at ${story.guide.place}.`;
  const n = townsBeaten(story, save);
  const town = story.towns[n];
  if (town) return `Beat ${town.leader.name}, ${town.leader.role}, in ${town.name}.`;
  const left = story.final.finalists.filter((_, i) => !did(save, `final-${i}`)).length;
  if (left === story.final.finalists.length) return `Take on ${story.final.four} at ${story.final.name}.`; // prettier-ignore
  return left > 0 ? `${story.final.four}: ${left} to go.` : 'One more flight of stairs.';
}

/** The names of everyone who's become their glow-up between two sets of levels. */
export const glowUps = (before: CrewMember[], after: CrewMember[]) =>
  after.filter(
    (c) =>
      c.level >= GLOW_UP_LEVEL &&
      (before.find((b) => b.id === c.id)?.level ?? GLOW_UP_LEVEL) < GLOW_UP_LEVEL,
  );

const saveSchema = z.object({
  story: z.string(),
  you: z.object({
    name: z.string().min(1).max(NAME_MAX),
    they: z.enum(['she', 'he', 'they']),
    look: designSchema,
    guide: z.string().min(1).max(GUIDE_MAX),
  }),
  map: z.string(),
  spot: z.object({ x: z.int(), y: z.int() }),
  facing: z.enum(['up', 'down', 'left', 'right']),
  did: z.array(z.string().max(60)).max(200),
  crew: z.array(z.object({ id: z.string(), level: z.number().min(1).max(100) })),
  losses: z.record(z.string(), z.int().min(0)),
  won: z.int().min(0),
  lost: z.int().min(0),
});

/** Reads a save, or gives null if it's missing, damaged or from another story. */
export function readSave(text: string | null, pack: Pack): Save | null {
  if (!text || !pack.story) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  const parsed = saveSchema.safeParse(raw);
  if (!parsed.success) return null;
  const save = { ...parsed.data, you: withBuild(parsed.data.you) } as Save;
  const { story } = pack;
  if (save.story !== story.id || !mapIds(story).includes(save.map)) return null;
  const ids = save.crew.map((c) => c.id);
  if (new Set(ids).size !== ids.length || !ids.every((id) => pack.cast.some((c) => c.id === id))) {
    return null;
  }
  if (solid(mapOf(story, save.map), save.spot)) return null;
  return save;
}

const slot = (gameId: string) => `crewquest.story.${gameId}.v2`;

export function savedGame(gameId: string): string | null {
  try {
    return localStorage.getItem(slot(gameId));
  } catch {
    return null;
  }
}

/** Private browsing may refuse. The story still plays, but won't be there next time. */
export function keepSave(gameId: string, save: Save | null): void {
  try {
    if (save) localStorage.setItem(slot(gameId), JSON.stringify(save));
    else localStorage.removeItem(slot(gameId));
  } catch {
    // Nothing to be done.
  }
}

/** Where a story battle is fought, which looks like the part of the map it starts on. */
export function sceneOf(story: Story, fight: Fight): StoryPlace {
  const [setting, map] = whereIs(story, fight);
  return `${setting}-${mapOf(story, map).look}`;
}

function whereIs(story: Story, fight: Fight): [Setting, MapId] {
  switch (fight.kind) {
    case 'found':
      return ['grass', `road-${fight.road}`];
    case 'challenger':
      return ['road', `road-${fight.road}`];
    case 'rival':
      // First at the guide's, then on the last road.
      return fight.again ? ['road', `road-${story.towns.length}`] : ['home', 'guide'];
    case 'leader':
      return ['hall', `hall-${fight.town}`];
    case 'finalist':
      return ['final', `room-${fight.index}`];
    case 'champion':
      return ['final', `room-${story.final.finalists.length}`];
  }
}
