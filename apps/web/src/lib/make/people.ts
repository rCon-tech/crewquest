import type { Look } from '@crewquest/pack-schema';
import { z } from 'zod';

/**
 * How Claude says what somebody in a story looks like. It picks the hair and clothes in a few words,
 * which is shorter than a full set of colours. Their skin is picked here, so that it never follows
 * from what someone is like or what they do.
 */

const HAIR = {
  black: '#241c24',
  brown: '#5c3820',
  ginger: '#d06830',
  blonde: '#e8c468',
  grey: '#a8acb8',
  white: '#e8e8f0',
} as const;
const CLOTHES = {
  red: '#d04848',
  orange: '#e8843c',
  yellow: '#ecb83c',
  green: '#4c9c60',
  teal: '#3c9ca0',
  blue: '#4478d0',
  navy: '#304070',
  purple: '#8858c0',
  pink: '#e07cac',
  brown: '#806048',
  black: '#30303c',
  grey: '#888c9c',
  white: '#ececf0',
} as const;
const SKIN = ['#f8d8b8', '#f0c8a0', '#d8a070', '#a86c44', '#704830', '#4c3020'];

const OUTFITS: Record<string, Pick<Look, 'neck' | 'outer'>> = {
  't-shirt': { neck: 'crew', outer: 'none' },
  shirt: { neck: 'collar', outer: 'none' },
  hoodie: { neck: 'hood', outer: 'none' },
  jumper: { neck: 'turtle', outer: 'none' },
  suit: { neck: 'collar', outer: 'jacket' },
  cardigan: { neck: 'v', outer: 'open' },
};

const names = <T extends object>(of: T) => Object.keys(of) as [keyof T & string];

export const wearsSchema = z.object({
  hair: z.enum([
    'short',
    'curly',
    'slick',
    'swept',
    'quiff',
    'long',
    'bob',
    'ponytail',
    'bun',
    'buzz',
    'bald',
  ]),
  hair_colour: z.enum(names(HAIR)),
  face_hair: z.enum(['none', 'stubble', 'beard', 'bigbeard']),
  eyes: z.enum(['open', 'round', 'glasses', 'shades']),
  hat: z.enum(['none', 'cap', 'beanie', 'trilby']),
  outfit: z.enum(names(OUTFITS)),
  colour: z.enum(names(CLOTHES)),
  second_colour: z.enum(names(CLOTHES)).describe('A hat, a jacket or a cardigan is this colour'),
});
export type Wears = z.infer<typeof wearsSchema>;

/** `turn` goes up by one for each person, so a story gets a proper mix of people. */
export function lookOf(wears: Wears, turn: number): Look {
  const second = CLOTHES[wears.second_colour];
  return {
    skin: SKIN[(turn * 5 + 1) % SKIN.length],
    hair: wears.hair,
    hairColour: HAIR[wears.hair_colour],
    faceHair: wears.face_hair,
    eyes: wears.eyes,
    hat: wears.hat,
    hatColour: second,
    top: CLOTHES[wears.colour],
    ...OUTFITS[wears.outfit],
    outerColour: second,
    trousers: '#38405c',
    shoes: '#2c2430',
    props: [],
  };
}
