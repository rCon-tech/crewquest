import { SCENES, stopsFor } from '@crewquest/pack-schema';
import type { Plan, WrittenStop } from '@/lib/make/story-parts';

/** What Claude might answer when it's asked for a story, with friend 1 as the companion. */

const say = (...who: number[]) => who.map((n) => ({ who: n, text: `Something ${n} would say.` }));

export function aPlan(friends: number, change: (p: Plan) => void = () => {}): Plan {
  const count = stopsFor(friends);
  const plan: Plan = {
    title: 'A Night of It',
    hook: 'Everyone’s ego is loose. Good luck.',
    cause: 'A cursed karaoke machine.',
    motive: 'They wanted the good seat.',
    companion: 1,
    stops: Array.from({ length: count }, (_, i) => ({
      name: `Place ${i + 1}`,
      scene: SCENES[i],
      boss: i + 2,
      lookouts: i === 0 ? [count + 2] : [],
      happens: 'Trouble.',
      weakness: 'The hat.',
      clue: 'A hat.',
      leads_on: 'A hat box.',
    })),
    opening: say(0, 1, 0),
    glow_up: say(0, 1),
    ending: say(0, 2, 1),
    epilogue: Array.from({ length: friends }, (_, i) => ({ friend: i + 1, text: 'Went to bed.' })),
  };
  change(plan);
  return plan;
}

export function aStop(change: (s: WrittenStop) => void = () => {}): WrittenStop {
  const stop: WrittenStop = {
    arrive: say(0, 1),
    things: [0, 1, 2].map((i) => ({ icon: 'hat', name: `Hat ${i}`, lines: say(0), clue: i === 1 })),
    lookouts: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((friend) => ({
      friend,
      challenge: say(friend),
      beaten: say(0, friend),
    })),
    boss: {
      entrance: say(0, 1),
      dare: 'Go on, then.',
      replies: [0, 1, 2].map((i) => ({ text: `Reply ${i}`, answer: 'Oh.', works: i === 2 })),
      beaten: say(0, 1),
    },
    stamp: { icon: 'hat', name: 'Hats Off' },
  };
  change(stop);
  return stop;
}
