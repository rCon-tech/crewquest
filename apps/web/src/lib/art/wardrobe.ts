import { designSchema, type Design, type Wearing } from './design';
import type { Crop } from './person';

/** Everything in the character designer, in the order it's shown. */

type Key = Exclude<keyof Design, 'props' | 'eyes'>;
export type Part = {
  label: string;
  key: Key;
  /** Only shown when it would make a difference. */
  when?: (d: Wearing) => boolean;
} & (
  | {
      kind: 'style';
      options: readonly (readonly [value: string, label: string])[];
      crop: Crop;
      /** What to take off so that you can see it in the little pictures. */
      bare?: Partial<Design>;
    }
  | {
      kind: 'colour';
      colours: readonly string[];
      /** What to call having none at all. */
      none?: string;
    }
);
export type Section = { id: string; label: string; crop: Crop; parts: readonly Part[] };

export const SKIN = ['#fbe4d0', '#f8d8b8', '#f0c8a0', '#e4b088', '#d8a070', '#c08858', '#a86c44', '#8c5838', '#704830', '#583824', '#40281c']; // prettier-ignore
export const HAIR_COLOURS = ['#241814', '#3c2820', '#5c3820', '#8c5430', '#a86830', '#c89048', '#e8c060', '#f4e4b0', '#d05830', '#a83028', '#b8bcc8', '#f0f0f4', '#8c50c8', '#e868a8', '#3878d0', '#38a890', '#58b048']; // prettier-ignore
export const CLOTH = ['#f4f0e8', '#b8bcc8', '#686c80', '#38405c', '#24202c', '#d84848', '#e8742c', '#f0b030', '#a8c848', '#3ca068', '#38988c', '#58b8e0', '#3c78d8', '#4c5c94', '#8858c8', '#e878a8', '#a83058', '#a08a68', '#7c5438']; // prettier-ignore
const EYE_COLOURS = ['#7c4c28', '#4c3020', '#a06c28', '#c89030', '#3c8c5c', '#68a848', '#3c78b8', '#58b0d8', '#6c7088', '#6c5c98', '#b04058']; // prettier-ignore

const style = (
  label: string,
  key: Key,
  crop: Crop,
  options: Record<string, string>,
  more: { bare?: Partial<Design>; when?: Part['when'] } = {},
): Part => ({ kind: 'style', label, key, crop, options: Object.entries(options), ...more });
const colour = (
  label: string,
  key: Key,
  colours: readonly string[],
  more: { none?: string; when?: Part['when'] } = {},
): Part => ({ kind: 'colour', label, key, colours, ...more });

const HATLESS: Partial<Design> = { hat: 'none' };
const TOP_ONLY: Partial<Design> = { outer: 'none', neckwear: 'none', bag: 'none' };

export const SECTIONS: readonly Section[] = [
  {
    id: 'body',
    label: 'Body',
    crop: 'full',
    parts: [
      colour('Skin', 'skin', SKIN),
      style('Build', 'build', 'full', { soft: 'Slim', even: 'Medium', broad: 'Broad' }),
      style('Height', 'height', 'full', { short: 'Short', medium: 'Medium', tall: 'Tall' }),
      style('Pose', 'pose', 'full', { easy: 'Easy', ready: 'Ready', hip: 'Hand on hip', pockets: 'Pockets', wave: 'Wave' }), // prettier-ignore
    ],
  },
  {
    id: 'face',
    label: 'Face',
    crop: 'head',
    parts: [
      style('Shape', 'face', 'head', { oval: 'Oval', round: 'Round', sharp: 'Sharp', square: 'Square' }), // prettier-ignore
      style('Mouth', 'mouth', 'face', { smile: 'Smile', grin: 'Grin', laugh: 'Laugh', smirk: 'Smirk', cheeky: 'Cheeky', calm: 'Calm' }), // prettier-ignore
      style('Nose', 'nose', 'face', { small: 'Small', pointed: 'Pointed', button: 'Button', broad: 'Broad' }), // prettier-ignore
      style('Marks', 'marks', 'face', { none: 'None', freckles: 'Freckles', spot: 'Beauty spot', blush: 'Blush', scar: 'Scar', plaster: 'Plaster', paint: 'Face paint' }), // prettier-ignore
      style('Facial hair', 'faceHair', 'head', { none: 'None', stubble: 'Stubble', moustache: 'Moustache', goatee: 'Goatee', beard: 'Beard', bigbeard: 'Big beard' }), // prettier-ignore
    ],
  },
  {
    id: 'eyes',
    label: 'Eyes',
    crop: 'head',
    parts: [
      style('Shape', 'eyeShape', 'face', { keen: 'Keen', wide: 'Wide', gentle: 'Gentle', almond: 'Almond', sharp: 'Sharp', sleepy: 'Sleepy' }, { bare: { glasses: 'none' } }), // prettier-ignore
      colour('Eye colour', 'eyeColour', EYE_COLOURS),
      style('Lashes', 'lashes', 'face', { none: 'None', soft: 'Soft', bold: 'Bold' }, { bare: { glasses: 'none' } }), // prettier-ignore
      style('Brows', 'brows', 'face', { straight: 'Straight', arched: 'Arched', thick: 'Thick', thin: 'Thin', fierce: 'Fierce', worried: 'Worried' }), // prettier-ignore
      style('Glasses', 'glasses', 'face', { none: 'None', round: 'Round', square: 'Square', half: 'Half', shades: 'Shades' }), // prettier-ignore
    ],
  },
  {
    id: 'hair',
    label: 'Hair',
    crop: 'bust',
    parts: [
      colour('Hair colour', 'hairColour', HAIR_COLOURS),
      style('Style', 'hair', 'bust', {
        short: 'Short', spiky: 'Spiky', messy: 'Messy', swept: 'Swept', curtains: 'Curtains', quiff: 'Quiff',
        slick: 'Slicked', undercut: 'Undercut', mohawk: 'Mohawk', buzz: 'Buzzed', bald: 'None', pixie: 'Pixie',
        bob: 'Bob', long: 'Long', wavy: 'Wavy', ponytail: 'Ponytail', bun: 'Bun', spacebuns: 'Two buns',
        bunches: 'Bunches', braids: 'Braids', locs: 'Locs', curly: 'Curly', afro: 'Afro', mullet: 'Mullet',
      }, { bare: HATLESS }), // prettier-ignore
      colour('Streaks', 'streaks', HAIR_COLOURS, { none: 'No streaks', when: (d) => !['bald', 'buzz'].includes(d.hair) }), // prettier-ignore
    ],
  },
  {
    id: 'top',
    label: 'Top',
    crop: 'half',
    parts: [
      style('Top', 'neck', 'body', { crew: 'T-shirt', v: 'V-neck', polo: 'Polo', collar: 'Shirt', vest: 'Vest', hood: 'Hoodie', turtle: 'Roll-neck' }, { bare: TOP_ONLY }), // prettier-ignore
      colour('Top colour', 'top', CLOTH),
      style('Sleeves', 'sleeves', 'body', { short: 'Short', long: 'Long' }, { bare: TOP_ONLY, when: (d) => d.neck !== 'vest' }), // prettier-ignore
      style('Pattern', 'print', 'body', { none: 'Plain', band: 'Band', stripes: 'Stripes', check: 'Check', halves: 'Halves', sash: 'Sash', star: 'Star', bolt: 'Bolt', heart: 'Heart' }, { bare: TOP_ONLY }), // prettier-ignore
      colour('Pattern colour', 'printColour', CLOTH, { when: (d) => d.print !== 'none' || d.neck === 'polo' }), // prettier-ignore
    ],
  },
  {
    id: 'jacket',
    label: 'Jacket',
    crop: 'half',
    parts: [
      style('Jacket', 'outer', 'body', { none: 'None', open: 'Overshirt', bomber: 'Bomber', jacket: 'Blazer', gilet: 'Gilet', coat: 'Long coat' }), // prettier-ignore
      colour('Jacket colour', 'outerColour', CLOTH, { when: (d) => d.outer !== 'none' }),
      colour('Trim', 'trim', CLOTH, { when: (d) => ['bomber', 'gilet', 'jacket', 'coat'].includes(d.outer) }), // prettier-ignore
    ],
  },
  {
    id: 'legs',
    label: 'Legs',
    crop: 'full',
    parts: [
      style('Bottoms', 'legwear', 'legs', { jeans: 'Jeans', slim: 'Slim', cargos: 'Cargos', joggers: 'Joggers', shorts: 'Shorts', skirt: 'Skirt' }), // prettier-ignore
      colour('Colour', 'trousers', CLOTH),
    ],
  },
  {
    id: 'shoes',
    label: 'Shoes',
    crop: 'full',
    parts: [
      style('Shoes', 'footwear', 'feet', { trainers: 'Trainers', hightops: 'High-tops', boots: 'Boots', sliders: 'Sliders' }), // prettier-ignore
      colour('Shoe colour', 'shoes', CLOTH),
      colour('Trim', 'shoeTrim', CLOTH),
    ],
  },
  {
    id: 'hats',
    label: 'Hats',
    crop: 'bust',
    parts: [
      style('Hat', 'hat', 'bust', { none: 'None', cap: 'Cap', backwards: 'Backwards', beanie: 'Beanie', bucket: 'Bucket', trilby: 'Trilby', beret: 'Beret', headband: 'Headband', headphones: 'Headphones', headscarf: 'Headscarf' }), // prettier-ignore
      colour('Hat colour', 'hatColour', CLOTH, { when: (d) => d.hat !== 'none' }),
    ],
  },
  {
    id: 'extras',
    label: 'Extras',
    crop: 'half',
    parts: [
      style('Earrings', 'earrings', 'head', { none: 'None', studs: 'Studs', hoops: 'Hoops', drops: 'Drops' }, { when: (d) => d.hat !== 'headscarf' }), // prettier-ignore
      style('Round your neck', 'neckwear', 'bust', { none: 'None', scarf: 'Scarf', bandana: 'Bandana', chain: 'Chain', tie: 'Tie' }), // prettier-ignore
      colour('Neck colour', 'neckwearColour', CLOTH, { when: (d) => !['none', 'chain'].includes(d.neckwear) }), // prettier-ignore
      style('Wrists', 'wrists', 'half', { none: 'None', bands: 'Wristbands', watch: 'Watch', bangles: 'Bangles', gloves: 'Gloves' }, { bare: { pose: 'ready', outer: 'none', sleeves: 'short' } }), // prettier-ignore
      colour('Wrist colour', 'wristColour', CLOTH, { when: (d) => d.wrists !== 'none' }),
      style('Bag', 'bag', 'half', { none: 'None', backpack: 'Backpack', crossbody: 'Shoulder bag' }), // prettier-ignore
      colour('Bag colour', 'bagColour', CLOTH, { when: (d) => d.bag !== 'none' }),
    ],
  },
];

/** Things most people haven't got, so they shouldn't all turn up at once. */
const RARE: ReadonlySet<Key> = new Set(['marks', 'faceHair', 'glasses', 'hat', 'neckwear', 'wrists', 'bag', 'streaks', 'print', 'outer', 'earrings']); // prettier-ignore

/** A whole new look, by chance. `roll` gives a number from 0 up to 1. */
export function surprise(look: Design, roll: () => number = Math.random): Design {
  const next: Record<string, unknown> = { ...look };
  for (const part of SECTIONS.flatMap((s) => s.parts)) {
    const values = part.kind === 'style' ? part.options.map(([value]) => value) : part.colours;
    const plain = part.kind === 'style' ? 'none' : undefined;
    const skip = RARE.has(part.key) && roll() < 0.6;
    next[part.key] = skip ? plain : values[Math.floor(roll() * values.length)];
  }
  return designSchema.parse(next);
}
