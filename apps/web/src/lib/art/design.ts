import { hex, lookSchema } from '@crewquest/pack-schema';
import { z } from 'zod';

/**
 * Everything that can be changed about somebody's looks. A pack's `Look` is always a good `Design`: it
 * has fewer choices, and `wearing` fills in whatever it leaves out.
 */

const { shape } = lookSchema;
const more = <const T extends readonly string[], const U extends readonly string[]>(
  has: T,
  extra: U,
) => z.enum([...has, ...extra] as unknown as [T[number] | U[number]]);

export const designSchema = lookSchema.extend({
  height: z.enum(['short', 'medium', 'tall']).optional(),
  face: z.enum(['oval', 'round', 'sharp', 'square']).optional(),
  eyeShape: z.enum(['keen', 'wide', 'almond', 'sharp', 'sleepy', 'gentle']).optional(),
  eyeColour: hex.optional(),
  lashes: z.enum(['none', 'soft', 'bold']).optional(),
  brows: z.enum(['straight', 'arched', 'thick', 'thin', 'fierce', 'worried']).optional(),
  nose: z.enum(['small', 'pointed', 'button', 'broad']).optional(),
  mouth: z.enum(['smile', 'grin', 'smirk', 'calm', 'cheeky', 'laugh']).optional(),
  marks: z.enum(['none', 'freckles', 'spot', 'scar', 'plaster', 'blush', 'paint']).optional(),
  hair: more(shape.hair.options, [
    'spiky',
    'messy',
    'curtains',
    'undercut',
    'mohawk',
    'pixie',
    'wavy',
    'afro',
    'locs',
    'braids',
    'bunches',
    'spacebuns',
    'mullet',
  ]),
  streaks: hex.optional(),
  faceHair: more(shape.faceHair.options, ['moustache', 'goatee']),
  glasses: z.enum(['none', 'round', 'square', 'half', 'shades']).optional(),
  hat: more(shape.hat.options, ['backwards', 'bucket', 'beret', 'headband', 'headphones', 'headscarf']), // prettier-ignore
  earrings: z.enum(['none', 'studs', 'hoops', 'drops']).optional(),
  neck: more(shape.neck.options, ['vest', 'polo']),
  sleeves: z.enum(['short', 'long']).optional(),
  print: z.enum(['none', 'band', 'stripes', 'halves', 'sash', 'star', 'bolt', 'heart', 'check']).optional(), // prettier-ignore
  printColour: hex.optional(),
  outer: more(shape.outer.options, ['bomber', 'gilet', 'coat']),
  trim: hex.optional(),
  legwear: z.enum(['jeans', 'cargos', 'joggers', 'slim', 'shorts', 'skirt']).optional(),
  footwear: z.enum(['trainers', 'hightops', 'boots', 'sliders']).optional(),
  shoeTrim: hex.optional(),
  neckwear: z.enum(['none', 'scarf', 'bandana', 'chain', 'tie']).optional(),
  neckwearColour: hex.optional(),
  wrists: z.enum(['none', 'bands', 'watch', 'gloves', 'bangles']).optional(),
  wristColour: hex.optional(),
  bag: z.enum(['none', 'backpack', 'crossbody']).optional(),
  bagColour: hex.optional(),
  pose: z.enum(['easy', 'ready', 'hip', 'pockets', 'wave']).optional(),
});
export type Design = z.infer<typeof designSchema>;

type Build = NonNullable<Design['build']>;
/** Goes by the rest of the look for anyone drawn before there was a choice. */
export function buildOf(look: Design): Build {
  if (look.build) return look.build;
  if (look.faceHair !== 'none' || look.hair === 'bald' || look.hair === 'buzz') return 'broad';
  return ['long', 'bob', 'ponytail', 'bun'].includes(look.hair) ? 'soft' : 'even';
}

const EYES = ['#7c4c28', '#3c78b8', '#3c8c5c', '#a06c28', '#6c5c98', '#5c3c28'];
/** A number that's always the same for the same person. */
function numberOf(look: Design): number {
  const text = [look.hairColour, look.skin, look.top, look.trousers, look.hair].join();
  return [...text].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0, 7);
}

/** Someone with every choice made. */
export type Wearing = Required<Omit<Design, 'streaks'>> & { streaks?: string };

/** Fills in what hasn't been chosen, the same way each time, so that a story's people vary. */
export function wearing(look: Design): Wearing {
  const n = numberOf(look);
  const pick = <T>(from: readonly T[], place: number) => from[Math.floor(n / place) % from.length];
  const build = buildOf(look);
  const outerColour = look.outerColour ?? '#38406c';
  return {
    ...look,
    build,
    height: look.height ?? 'medium',
    face: look.face ?? { soft: 'oval' as const, even: 'oval' as const, broad: 'square' as const }[build], // prettier-ignore
    eyeShape: look.eyeShape ?? (look.eyes === 'round' ? 'wide' : { soft: 'gentle' as const, even: 'keen' as const, broad: 'keen' as const }[build]), // prettier-ignore
    eyeColour: look.eyeColour ?? pick(EYES, 1),
    lashes: look.lashes ?? (build === 'soft' ? 'soft' : 'none'),
    brows: look.brows ?? { soft: 'arched' as const, even: 'straight' as const, broad: 'thick' as const }[build], // prettier-ignore
    nose: look.nose ?? pick(['small', 'pointed', 'button', 'broad'], 5),
    mouth: look.mouth ?? 'smile',
    marks: look.marks ?? 'none',
    glasses: look.glasses ?? { glasses: 'square' as const, shades: 'shades' as const, open: 'none' as const, round: 'none' as const }[look.eyes], // prettier-ignore
    hatColour: look.hatColour ?? look.top,
    earrings: look.earrings ?? (build === 'soft' ? pick(['none', 'studs', 'hoops'], 11) : 'none'),
    sleeves: look.sleeves ?? (['hood', 'turtle'].includes(look.neck) ? 'long' : 'short'),
    print: look.print ?? (look.neck === 'crew' ? pick(['none', 'band', 'stripes', 'none'], 3) : 'none'), // prettier-ignore
    printColour: look.printColour ?? '#f4f0e8',
    outerColour,
    trim: look.trim ?? '#f0ece4',
    legwear: look.legwear ?? pick(['jeans', 'cargos', 'jeans', 'slim'], 13),
    footwear: look.footwear ?? pick(['trainers', 'hightops', 'trainers', 'boots'], 17),
    shoeTrim: look.shoeTrim ?? (look.outer === 'none' ? look.top : outerColour),
    neckwear: look.neckwear ?? (look.outer === 'jacket' && look.neck === 'collar' ? 'tie' : 'none'),
    neckwearColour: look.neckwearColour ?? '#c43c50',
    wrists: look.wrists ?? pick(['none', 'watch', 'none', 'bands'], 19),
    wristColour: look.wristColour ?? '#38405c',
    bag: look.bag ?? 'none',
    bagColour: look.bagColour ?? '#8c6c48',
    pose: look.pose ?? pick(['ready', 'hip', 'easy', 'pockets'], 7),
  };
}
