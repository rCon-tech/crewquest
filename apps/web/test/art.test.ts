import { lookSchema } from '@crewquest/pack-schema';
import demo from '@crewquest/pack-schema/fixtures/thursday-lot.pack.json';
import { expect, it } from 'vitest';
import { designSchema, wearing, type Design } from '@/lib/art/design';
import { HAIR } from '@/lib/art/hair';
import '@/lib/art/person';
import { SECTIONS, surprise } from '@/lib/art/wardrobe';
import { lookFor } from '@/lib/story/you';
import { dice } from '@/lib/stage/pixels';

const parts = SECTIONS.flatMap((s) => s.parts);

it('loads on a server, which has no canvas, with different hair for every style', () => {
  expect(typeof Path2D).toBe('undefined');
  const { bald, ...grown } = HAIR;
  expect(bald.front).toBeUndefined();
  expect(Object.keys(HAIR).sort()).toEqual([...designSchema.shape.hair.options].sort());
  expect(new Set(Object.values(grown).map((h) => h.front)).size).toBe(Object.keys(grown).length);
});

it('offers every choice there is, and nothing that can’t be saved', () => {
  // `eyes` is only for packs: a design has a shape and glasses of its own.
  const { props: _, eyes: __, ...choices } = designSchema.shape;
  expect(parts.map((p) => p.key).sort()).toEqual(Object.keys(choices).sort());
  for (const part of parts) {
    const schema = designSchema.shape[part.key];
    if (part.kind === 'colour') {
      expect(new Set(part.colours).size).toBe(part.colours.length);
      for (const colour of part.colours) expect(schema.safeParse(colour).success).toBe(true);
      continue;
    }
    const inner = 'unwrap' in schema ? schema.unwrap() : schema;
    const all = (inner as unknown as { options: string[] }).options;
    expect(part.options.map(([value]) => value).sort(), part.key).toEqual([...all].sort());
  }
});

it('keeps what you’ve picked when you change what people call you', () => {
  const picked: Partial<Design> = { hair: 'mohawk', streaks: '#3878d0', legwear: 'skirt' };
  for (const they of ['she', 'he', 'they'] as const) {
    expect(designSchema.parse(lookFor(they, picked))).toMatchObject(picked);
  }
  expect(lookFor('she').hair).not.toBe(lookFor('he').hair);
});

it('makes looks by chance that can all be saved', () => {
  const roll = dice(4);
  const looks = Array.from({ length: 200 }, () => surprise(lookFor('they'), roll));
  for (const look of looks) expect(designSchema.safeParse(look).success).toBe(true);
  expect(new Set(looks.map((l) => l.hair)).size).toBe(designSchema.shape.hair.options.length);
});

it('dresses anyone from a pack in full, the same way each time', () => {
  for (const { look } of demo.cast) {
    const person = lookSchema.parse(look);
    const dressed = wearing(person);
    expect(dressed).toEqual(wearing({ ...person }));
    const { streaks: _, ...rest } = designSchema.shape;
    for (const key of Object.keys(rest)) expect(dressed, key).toHaveProperty(key);
  }
});
