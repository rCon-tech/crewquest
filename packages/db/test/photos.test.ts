import { PGlite } from '@electric-sql/pglite';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  addFriend,
  addPhoto,
  createGame,
  decidePhoto,
  deleteGame,
  ensureOrganiser,
  flaggedPhoto,
  forgetPhotos,
  gamePhotos,
  gameWithFriends,
  generationBlockers,
  newGameId,
  ownPhoto,
  photosToReview,
  savePhotoVerdict,
  schema,
} from '../src';

const db = drizzle(new PGlite(), { schema });

beforeAll(async () => {
  await migrate(db, { migrationsFolder: fileURLToPath(new URL('../migrations', import.meta.url)) });
});

const GAME = { title: 'Big Night', groupName: 'The Lot', tone: 'cheeky' as const };
const input = (displayName: string, drawnOnly = false) => ({
  displayName,
  profile: { look: 'red hair' },
  offLimits: ['work'],
  drawnOnly,
});
const organiser = () => ensureOrganiser(db, `user_${newGameId()}`, 'organiser@example.com');

/** A game with some friends in it. */
async function setUp({ friends = 1, drawnOnly = false } = {}) {
  const o = await organiser();
  const id = await createGame(db, o.id, GAME);
  for (let i = 0; i < friends; i++) await addFriend(db, o.id, id, input(`Friend ${i}`, drawnOnly));
  const people = (await gameWithFriends(db, o.id, id))!.friends;
  return { o, id, people, friendId: people[0].id };
}

async function upload(o: { id: string }, gameId: string, friendId: string) {
  const added = await addPhoto(db, o.id, gameId, friendId, `photos/${newGameId()}.jpg`);
  if (!added.ok) throw new Error(added.why);
  return added.photo;
}

const gameStatus = async (id: string) =>
  (await db.select().from(schema.games).where(eq(schema.games.id, id)))[0].status;

describe('photos', () => {
  it('stop at 3, and aren’t taken for a friend who is drawn', async () => {
    const { o, id, friendId } = await setUp();
    for (let i = 0; i < 3; i++) await upload(o, id, friendId);
    expect(await addPhoto(db, o.id, id, friendId, 'k')).toEqual({ ok: false, why: 'full' });
    const drawn = await setUp({ drawnOnly: true });
    expect(await addPhoto(db, drawn.o.id, drawn.id, drawn.friendId, 'k')).toEqual({
      ok: false,
      why: 'drawn',
    });
  });

  it('can’t be added to or seen in another organiser’s game', async () => {
    const { o, id, friendId } = await setUp();
    const photo = await upload(o, id, friendId);
    const other = await setUp();
    for (const gameId of [id, other.id]) {
      expect((await addPhoto(db, other.o.id, gameId, friendId, 'k')).ok).toBe(false);
    }
    expect(await gamePhotos(db, other.o.id, id)).toEqual([]);
    expect(await ownPhoto(db, other.o.id, photo.id)).toBeNull();
    expect((await ownPhoto(db, o.id, photo.id))?.id).toBe(photo.id);
  });

  it('keep the first verdict they are given', async () => {
    const { o, id, friendId } = await setUp();
    const photo = await upload(o, id, friendId);
    expect(await savePhotoVerdict(db, photo.id, { check: 'rejected', reason: 'No' })).toBe(true);
    expect(await savePhotoVerdict(db, photo.id, { check: 'passed' })).toBe(false);
    expect((await gamePhotos(db, o.id, id))[0].check).toBe('rejected');
  });

  it('go to a person when flagged, who decides once', async () => {
    const { o, id, friendId } = await setUp();
    const photo = await upload(o, id, friendId);
    await savePhotoVerdict(db, photo.id, { check: 'flagged', reason: 'Might be under 18' });
    const waiting = async () =>
      (await photosToReview(db)).filter((r) => r.photo.id === photo.id).map((r) => r.reason);
    expect(await waiting()).toEqual(['Might be under 18']);
    expect((await flaggedPhoto(db, photo.id))?.id).toBe(photo.id);
    expect(await decidePhoto(db, o.id, photo.id, false)).toBe(true);
    expect(await decidePhoto(db, o.id, photo.id, true)).toBe(false);
    expect(await waiting()).toEqual([]);
    expect((await gamePhotos(db, o.id, id))[0].check).toBe('rejected');
  });

  it('that are quarantined freeze the game and can’t be opened or deleted', async () => {
    const { o, id, friendId } = await setUp();
    const photo = await upload(o, id, friendId);
    await savePhotoVerdict(db, photo.id, { check: 'rejected', reason: 'Urgent', quarantine: true });
    expect(await gameStatus(id)).toBe('hidden');
    expect(await flaggedPhoto(db, photo.id)).toBeNull();
    await forgetPhotos(db, [photo.id]);
    expect(await deleteGame(db, o.id, id)).toBe(false);
    expect(await gamePhotos(db, o.id, id)).toHaveLength(1);
    expect((await photosToReview(db)).some((r) => r.photo.id === photo.id)).toBe(true);
  });
});

describe('making a game', () => {
  it('waits for enough friends and every photo check', async () => {
    const { o, id, people } = await setUp({ friends: 3 });
    const kinds = async () => (await generationBlockers(db, id)).map((b) => b.kind);
    expect(await kinds()).toEqual(['too_few', 'no_photo', 'no_photo', 'no_photo']);

    await addFriend(db, o.id, id, input('Drawn', true));
    const photos = [];
    for (const p of people) photos.push(await upload(o, id, p.id));
    expect(await kinds()).toEqual(Array(3).fill('photo_unchecked'));
    for (const p of photos) await savePhotoVerdict(db, p.id, { check: 'passed' });
    expect(await kinds()).toEqual([]);

    // One rejected photo is enough to stop it.
    const bad = await upload(o, id, people[0].id);
    await savePhotoVerdict(db, bad.id, { check: 'rejected', reason: 'No' });
    expect(await kinds()).toEqual(['photo_unchecked']);
  });

  it('waits for the context document too', async () => {
    const { id } = await setUp();
    await db.insert(schema.contextDocs).values({ gameId: id, kind: 'text', body: 'hi' });
    expect(await generationBlockers(db, id)).toContainEqual({ kind: 'context_unchecked' });
  });

  it('is refused for a game that doesn’t exist or is frozen', async () => {
    expect(await generationBlockers(db, 'nope')).toEqual([{ kind: 'game_status' }]);
  });
});
