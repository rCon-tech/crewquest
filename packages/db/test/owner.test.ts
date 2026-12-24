import { expect, it } from 'vitest';
import {
  createGame,
  createInviteLink,
  deleteGame,
  ensureOrganiser,
  everyGame,
  photoChecksMade,
  schema,
  usePhotoCheck,
} from '../src';
import { memoryDb } from './memory';

it('lists everyone’s games with the cost of every go, and keeps deleted ones', async () => {
  const db = await memoryDb();
  expect(await everyGame(db)).toEqual([]);
  expect(await photoChecksMade(db)).toBe(0);

  const linkId = await createInviteLink(db, { label: 'Lot', maxPeople: 1 });
  const [guest] = await db
    .insert(schema.inviteGuests)
    .values({ linkId, email: 'guest@example.com' })
    .returning();
  const rich = await ensureOrganiser(db, 'u1', 'rich@example.com');
  const pal = await ensureOrganiser(db, 'u2', 'guest@example.com', guest.id);
  const input = { title: 'Big Night', groupName: 'Lot', tone: 'cheeky' as const };
  const made = await createGame(db, rich.id, input);
  const gone = await createGame(db, rich.id, input);
  const busy = await createGame(db, pal.id, input);
  const untouched = await createGame(db, pal.id, input);
  for (const displayName of ['Ash', 'Bo']) {
    await db
      .insert(schema.friends)
      .values({ gameId: made, displayName, consentTokenHash: displayName });
  }
  const run = (
    gameId: string,
    organiserId: string,
    values: Partial<typeof schema.generationRuns.$inferInsert>,
  ) => db.insert(schema.generationRuns).values({ gameId, organiserId, limitUsd: '3', ...values });
  await run(made, rich.id, { status: 'failed', costUsd: '0.50' });
  await run(made, rich.id, { status: 'succeeded', costUsd: '0.13' });
  await run(made, rich.id, { kind: 'story', status: 'succeeded', costUsd: '0.98' });
  await run(gone, rich.id, {
    kind: 'read',
    status: 'succeeded',
    costUsd: '0.20',
    createdAt: new Date('2026-01-05T12:00:00Z'),
  });
  await run(busy, pal.id, { status: 'running' });
  await deleteGame(db, rich.id, gone);
  await usePhotoCheck(db, rich.id);
  await usePhotoCheck(db, pal.id);

  const rows = await everyGame(db);
  const byId = new Map(rows.map((r) => [r.id, r]));
  expect(rows).toHaveLength(4);

  // Friends and goes are counted separately, so neither multiplies the other.
  const first = byId.get(made)!;
  expect(first.game).toEqual({ title: 'Big Night', groupName: 'Lot', status: 'draft', friends: 2 });
  expect(first.maker).toEqual({ email: 'rich@example.com', guest: false });
  expect(first.spent.game).toEqual({ usd: 0.63, goes: 2, failed: 1 });
  expect(first.totalUsd).toBeCloseTo(1.61);
  expect(first.running).toBe(false);

  expect(byId.get(busy)).toMatchObject({ totalUsd: 3, running: true, maker: { guest: true } });
  expect(byId.get(untouched)).toMatchObject({ totalUsd: 0, running: false });

  // The oldest, so it's last.
  expect(rows[3]).toMatchObject({ id: gone, game: null, totalUsd: 0.2 });
  expect(rows[3].startedAt).toEqual(new Date('2026-01-05T12:00:00Z'));
  expect(await photoChecksMade(db)).toBe(2);
});
