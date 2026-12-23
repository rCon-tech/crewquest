import { z } from 'zod';

export const hex = z.string().regex(/^#[0-9a-f]{6}$/i, 'a colour like #12ab9f');

/** How to draw someone: a friend with no photo, or anyone met in a story. */
export const lookSchema = z.object({
  /** The shape of their face and shoulders. Worked out from the rest if it's missing. */
  build: z.enum(['soft', 'even', 'broad']).optional(),
  skin: hex,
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
  hairColour: hex,
  faceHair: z.enum(['none', 'stubble', 'beard', 'bigbeard']),
  eyes: z.enum(['open', 'round', 'glasses', 'shades']),
  hat: z.enum(['none', 'cap', 'beanie', 'trilby']),
  hatColour: hex.optional(),
  top: hex,
  outer: z.enum(['none', 'jacket', 'open']),
  outerColour: hex.optional(),
  neck: z.enum(['crew', 'collar', 'hood', 'turtle', 'v']),
  trousers: hex,
  shoes: hex,
  props: z.array(z.string().max(24)).max(2),
});
export type Look = z.infer<typeof lookSchema>;
