import { lookSchema } from '@crewquest/pack-schema';
import { expect, it } from 'vitest';
import { HAIR } from '@/lib/art/hair';
import '@/lib/art/person';

it('loads on a server, which has no canvas, with different hair for every style', () => {
  expect(typeof Path2D).toBe('undefined');
  const { bald, ...grown } = HAIR;
  expect(bald.front).toBeUndefined();
  expect(Object.keys(HAIR).sort()).toEqual([...lookSchema.shape.hair.options].sort());
  expect(new Set(Object.values(grown).map((h) => h.front)).size).toBe(Object.keys(grown).length);
});
