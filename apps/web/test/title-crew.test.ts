import { lookSchema } from '@crewquest/pack-schema';
import { expect, it } from 'vitest';
import { poseAt, TITLE_CREW } from '@/lib/world/title-crew';

it('the title crew are drawn from ordinary looks', () => {
  for (const { look } of TITLE_CREW) expect(lookSchema.safeParse(look).success).toBe(true);
});

it('most of the title crew face you at any moment, and never hop below the floor', () => {
  for (let ms = 0; ms < 9000; ms += 48) {
    const poses = TITLE_CREW.map((_, i) => poseAt(i, ms));
    expect(poses.filter((p) => p.dir === 'down').length).toBeGreaterThan(TITLE_CREW.length / 2);
    for (const { up } of poses) expect(up).toBeGreaterThanOrEqual(0);
  }
});
