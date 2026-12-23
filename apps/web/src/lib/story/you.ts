import type { Look } from '@crewquest/pack-schema';
import type { You } from './play';

/** Who you are before you've changed anything. What you call yourself sets where you start from. */

export const SKIN = ['#f8d8b8', '#f0c8a0', '#d8a070', '#a86c44', '#704830', '#4c3020'];
export const HAIR_COLOURS = ['#241814', '#5c3820', '#a86830', '#e8c060', '#d05830', '#b8bcc8', '#8c50c8']; // prettier-ignore
export const TOPS = ['#d84848', '#3c78d8', '#3ca068', '#f0b030', '#8858c8', '#e878a8', '#38405c'];

const PLAIN = {
  skin: SKIN[1],
  hairColour: HAIR_COLOURS[1],
  faceHair: 'none',
  eyes: 'open',
  hat: 'none',
  top: TOPS[0],
  shoes: '#e8ecf0',
  props: [],
} satisfies Partial<Look>;

const START: Record<You['they'], Look> = {
  she: { ...PLAIN, trousers: '#4c5c94', build: 'soft', hair: 'long', outer: 'open', outerColour: '#4868a8', neck: 'crew' }, // prettier-ignore
  he: { ...PLAIN, trousers: '#a08a68', build: 'broad', hair: 'short', outer: 'none', neck: 'hood' }, // prettier-ignore
  they: { ...PLAIN, trousers: '#484c5c', build: 'even', hair: 'bob', outer: 'jacket', outerColour: '#38406c', neck: 'hood' }, // prettier-ignore
};

/** Your look, keeping everything you've picked for yourself. */
export const lookFor = (they: You['they'], picked: Partial<Look> = {}): Look => ({
  ...START[they],
  ...picked,
});

/** Gives someone from an older save the face and shoulders they'd get now. */
export const withBuild = (you: You): You => ({
  ...you,
  look: { ...you.look, build: you.look.build ?? START[you.they].build },
});
