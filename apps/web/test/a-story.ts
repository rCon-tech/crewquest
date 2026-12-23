import { FINALISTS, LOCALS, SCENES, TOWNS } from '@crewquest/pack-schema';
import type { Plan, WrittenFinale, WrittenStart, WrittenTown } from '@/lib/make/story-parts';

/** What Claude might answer when it's asked for each part of a story. */

const say = (count = 2) =>
  Array.from({ length: count }, (_, i) => ({
    by: i % 2 ? ('narrator' as const) : ('them' as const),
    text: `Line ${i + 1} for {player}, from {guide}.`,
  }));

const wears = {
  hair: 'short',
  hair_colour: 'ginger',
  face_hair: 'none',
  eyes: 'glasses',
  hat: 'none',
  outfit: 'suit',
  colour: 'blue',
  second_colour: 'navy',
} as const;
const person = (name: string) => ({ name, role: 'Head of Something', wears: { ...wears } });
const known = (name: string) => ({ ...person(name), character: 'Loud.' });
const opponent = (name: string, ace: number) => ({ ...known(name), ace });

const made = <T>(value: T, change: (value: T) => void) => {
  change(value);
  return value;
};

export const aPlan = (change: (p: Plan) => void = () => {}): Plan =>
  made(
    {
      title: 'The Missing Kettle',
      hook: 'The kettle’s gone. Everyone’s a suspect.',
      trouble: 'No tea.',
      twist: 'It was in the cupboard.',
      running_jokes: ['Milk first.'],
      prizes: 'Teaspoons',
      home: { name: 'Little Steeping', look: 'village', waker: known('Uncle Des') },
      guide: { ...known('Marge'), place: 'The Canteen' },
      rival: known('Kyle'),
      towns: Array.from({ length: TOWNS }, (_, i) => ({
        name: `Town ${i + 1}`,
        look: 'city' as const,
        road: `Road ${i + 1}`,
        challenger: opponent(`Walker ${i + 1}`, 1),
        hall: `Hall ${i + 1}`,
        scene: SCENES[i],
        leader: opponent(`Leader ${i + 1}`, 2),
        prize: { icon: 'cup' as const, name: `Spoon ${i + 1}` },
        happens: 'Trouble.',
      })),
      final: {
        name: 'The Tower',
        four: 'The Committee',
        look: 'business',
        road: 'The Last Road',
        scene: 'arena',
        finalists: Array.from({ length: FINALISTS }, (_, i) => opponent(`Member ${i + 1}`, 3)),
        champion: opponent('Uncle Des', 1),
      },
    } satisfies Plan,
    change,
  );

export const aStart = (friends: number, change: (s: WrittenStart) => void = () => {}) =>
  made<WrittenStart>(
    {
      waker: say(),
      guide_asks: say(5),
      guide_sends_off: say(),
      rival_before: say(),
      rival_beaten: say(1),
      joins: Array.from({ length: friends }, (_, i) => ({ friend: i + 1, text: 'I’m in.' })),
    },
    change,
  );

export const aTown = (change: (t: WrittenTown) => void = () => {}) =>
  made<WrittenTown>(
    {
      sign: 'Welcome, within reason.',
      challenger: { before: say(1), beaten: say(1) },
      locals: Array.from({ length: LOCALS }, (_, i) => ({
        ...person(`Local ${i + 1}`),
        says: say(1),
      })),
      leader: { before: say(), beaten: say() },
      call: say(1),
    },
    change,
  );

export const aFinale = (friends: number, change: (f: WrittenFinale) => void = () => {}) =>
  made<WrittenFinale>(
    {
      rival_before: say(),
      rival_beaten: say(1),
      arrive: say(1),
      finalists: Array.from({ length: FINALISTS }, () => ({ before: say(1), beaten: say(1) })),
      champion: { before: say(3), beaten: say() },
      ending: say(5),
      // Out of order, as an answer might be.
      epilogues: Array.from({ length: friends }, (_, i) => ({
        friend: friends - i,
        text: `Went to bed, thought friend ${friends - i}.`,
      })),
    },
    change,
  );
