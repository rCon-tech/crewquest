import { lookSchema, type Look } from '@crewquest/pack-schema';
import demo from '@crewquest/pack-schema/fixtures/thursday-lot.pack.json';
import { expect, it } from 'vitest';
import { portrait, PORTRAIT_SIZE } from '@/lib/portrait';

it('draws every choice of look differently, in plain colours', () => {
  const base = demo.cast[0].look as Look;
  for (const key of ['hair', 'faceHair', 'eyes', 'hat', 'outer', 'neck'] as const) {
    // Hats cover hair, so nothing else hides the choice being tested.
    const drawings = lookSchema.shape[key].options.map((value) =>
      portrait({ ...base, outer: 'none', [key]: value }),
    );
    expect(new Set(drawings.map((d) => JSON.stringify(d))).size).toBe(drawings.length);
    for (const d of drawings) {
      expect(d).toHaveLength(PORTRAIT_SIZE);
      expect(d.every((row) => row.length === PORTRAIT_SIZE)).toBe(true);
      expect(d.flat().every((c) => c === null || /^#[0-9a-f]{6}$/i.test(c))).toBe(true);
    }
  }
});
