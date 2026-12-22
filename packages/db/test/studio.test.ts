import { PGlite } from '@electric-sql/pglite';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  addFriend,
  confirmAdult,
  createGame,
  deleteGame,
  ensureOrganiser,
  findOrganiser,
  gameWithFriends,
  listGames,
  newGameId,
  removeFriend,
  schema,
  updateFriend,
  updateGame,
} from '../src';

const db = drizzle(new PGlite(), { schema });

beforeAll(async () => {
  await migrate(db, { migrationsFolder: fileURLToPath(new URL('../migrations', import.meta.url)) });
});

const GAME = { title: 'Big Night', groupName: 'The Lot', tone: 'cheeky' as const };
const friend = (displayName: string) => ({
  displayName,
  profile: { knownFor: 'being late' },
  offLimits: ['work'],
  drawnOnly: false,
});
const organiser = () => ensureOrganiser(db, `user_${newGameId()}`, 'organiser@example.com');

async function gameWithOne() {
  const o = await organiser();
  const id = await createGame(db, o.id, GAME);
  await addFriend(db, o.id, id, friend('Ash'));
  const found = await gameWithFriends(db, o.id, id);
  return { o, id, friendId: found!.friends[0].id };
}

describe('organisers', () => {
  it('get one row however often they sign in, with their latest email', async () => {
    const clerkId = `user_${newGameId()}`;
    expect(await findOrganiser(db, clerkId)).toBeNull();
    const first = await ensureOrganiser(db, clerkId, 'old@example.com');
    const again = await ensureOrganiser(db, clerkId, 'new@example.com');
    expect(again.id).toBe(first.id);
    expect(again.email).toBe('new@example.com');
    expect(again.isReviewer).toBe(false);
  });

  it('keep the time of their first 18-or-over declaration', async () => {
    const o = await organiser();
    expect(o.adultConfirmedAt).toBeNull();
    await confirmAdult(db, o.id);
    const first = (await findOrganiser(db, o.clerkUserId))!.adultConfirmedAt;
    expect(first).toBeInstanceOf(Date);
    await confirmAdult(db, o.id);
    expect((await findOrganiser(db, o.clerkUserId))!.adultConfirmedAt).toEqual(first);
  });
});

describe('games', () => {
  it('are listed with their friend count', async () => {
    const { o, id } = await gameWithOne();
    await createGame(db, o.id, { ...GAME, title: 'Empty' });
    const games = await listGames(db, o.id);
    expect(games).toHaveLength(2);
    expect(games.find((g) => g.id === id)?.friends).toBe(1);
    expect(games.find((g) => g.title === 'Empty')?.friends).toBe(0);
  });

  it("can't be seen or changed by another organiser", async () => {
    const { o, id, friendId } = await gameWithOne();
    const other = await organiser();
    const theirs = await createGame(db, other.id, GAME);
    expect(await listGames(db, other.id)).toHaveLength(1);
    expect(await gameWithFriends(db, other.id, id)).toBeNull();
    expect(await updateGame(db, other.id, id, { ...GAME, title: 'Mine now' })).toBe(false);
    expect(await addFriend(db, other.id, id, friend('Eve'))).toBe('not_found');
    for (const gameId of [id, theirs]) {
      expect(await updateFriend(db, other.id, gameId, friendId, friend('Eve'))).toBe(false);
      expect(await removeFriend(db, other.id, gameId, friendId)).toBe(false);
    }
    expect(await deleteGame(db, other.id, id)).toBe(false);
    const mine = await gameWithFriends(db, o.id, id);
    expect(mine?.game.title).toBe('Big Night');
    expect(mine?.friends.map((f) => f.displayName)).toEqual(['Ash']);
  });

  it('are fixed while they are being made', async () => {
    const { o, id, friendId } = await gameWithOne();
    await db.update(schema.games).set({ status: 'generating' }).where(eq(schema.games.id, id));
    expect(await updateGame(db, o.id, id, GAME)).toBe(false);
    expect(await addFriend(db, o.id, id, friend('Bo'))).toBe('not_found');
    expect(await updateFriend(db, o.id, id, friendId, friend('Bo'))).toBe(false);
    expect(await removeFriend(db, o.id, id, friendId)).toBe(false);
  });

  it('take their friends with them when deleted', async () => {
    const { o, id, friendId } = await gameWithOne();
    expect(await deleteGame(db, o.id, id)).toBe(true);
    const left = await db.select().from(schema.friends).where(eq(schema.friends.id, friendId));
    expect(left).toHaveLength(0);
  });
});

describe('friends', () => {
  it('stop at 12', async () => {
    const o = await organiser();
    const id = await createGame(db, o.id, GAME);
    for (let i = 0; i < 12; i++) {
      expect(await addFriend(db, o.id, id, friend(`Friend ${i}`))).toBe('added');
    }
    expect(await addFriend(db, o.id, id, friend('One more'))).toBe('full');
  });

  it('must approve again after an edit, and an edit never undoes a no', async () => {
    const { o, id, friendId } = await gameWithOne();
    const setStatus = (consentStatus: 'approved' | 'declined' | 'withdrawn') =>
      db
        .update(schema.friends)
        .set({ consentStatus, consentedAt: new Date() })
        .where(eq(schema.friends.id, friendId));
    const read = async () => (await gameWithFriends(db, o.id, id))!.friends[0];

    await setStatus('approved');
    expect(await updateFriend(db, o.id, id, friendId, friend('Ashley'))).toBe(true);
    expect(await read()).toMatchObject({
      displayName: 'Ashley',
      consentStatus: 'pending',
      consentedAt: null,
    });
    for (const no of ['declined', 'withdrawn'] as const) {
      await setStatus(no);
      await updateFriend(db, o.id, id, friendId, friend('Ash'));
      expect((await read()).consentStatus).toBe(no);
    }
  });
});
