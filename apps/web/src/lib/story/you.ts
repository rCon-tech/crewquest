import type { Design } from '../art/design';
import type { You } from './play';

/** Who you are before you've changed anything. What you call yourself sets where you start from. */

const PLAIN = {
  skin: '#f0c8a0',
  hairColour: '#5c3820',
  faceHair: 'none',
  eyes: 'open',
  hat: 'none',
  top: '#d84848',
  shoes: '#f4f0e8',
  props: [],
  height: 'medium',
  eyeColour: '#3c8c5c',
  mouth: 'smile',
  nose: 'small',
  marks: 'none',
  glasses: 'none',
  printColour: '#f0b030',
  outerColour: '#38988c',
  trim: '#f0b030',
  neckwear: 'none',
  neckwearColour: '#f0b030',
  wristColour: '#38405c',
  bag: 'none',
  bagColour: '#7c5438',
  earrings: 'none',
  wrists: 'none',
} satisfies Partial<Design>;

const START: Record<You['they'], Design> = {
  she: { ...PLAIN, build: 'soft', face: 'oval', eyeShape: 'gentle', lashes: 'soft', brows: 'arched', hair: 'long', neck: 'crew', sleeves: 'short', print: 'none', outer: 'bomber', trousers: '#38405c', legwear: 'slim', footwear: 'hightops', shoeTrim: '#38988c', pose: 'hip' }, // prettier-ignore
  he: { ...PLAIN, build: 'broad', face: 'square', eyeShape: 'keen', lashes: 'none', brows: 'thick', hair: 'quiff', neck: 'hood', sleeves: 'long', print: 'none', outer: 'none', trousers: '#a08a68', legwear: 'cargos', footwear: 'trainers', shoeTrim: '#d84848', pose: 'ready' }, // prettier-ignore
  they: { ...PLAIN, build: 'even', face: 'oval', eyeShape: 'keen', lashes: 'none', brows: 'straight', hair: 'messy', top: '#f0b030', neck: 'crew', sleeves: 'short', print: 'none', outer: 'open', outerColour: '#4c5c94', trousers: '#686c80', legwear: 'jeans', footwear: 'hightops', shoeTrim: '#4c5c94', pose: 'pockets' }, // prettier-ignore
};

/** Your look, keeping everything you've picked for yourself. */
export const lookFor = (they: You['they'], picked: Partial<Design> = {}): Design => ({
  ...START[they],
  ...picked,
});

/** Gives someone from an older save the face and shoulders they'd get now. */
export const withBuild = (you: You): You => ({
  ...you,
  look: { ...you.look, build: you.look.build ?? START[you.they].build },
});
