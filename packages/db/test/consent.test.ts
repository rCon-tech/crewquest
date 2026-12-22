import { PGlite } from '@electric-sql/pglite';
import demo from '@crewquest/pack-schema/fixtures/thursday-lot.pack.json';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  addFriend,
  addPhoto,
  approveByFriend,
  createGame,
  decidePhoto,
  deleteGame,
  editByFriend,
  ensureOrganiser,
  flaggedPhoto,
  forgetPhotos,
  friendByToken,
  friendPhotos,
  gamePhotos,
  gameWithFriends,
  generationBlockers,
  makeConsentLink,
  newGameId,
  ownPhoto,
  photosToReview,
  publishedPack,
  refuseByFriend,
  savePhotoVerdict,
  schema,
  shownVersion,
  updateFriend,
  updateGame,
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

/** A game with some friends in it, and a link for each. */
async function setUp({ friends = 1, drawnOnly = false } = {}) {
  const o = await organiser();
  const id = await createGame(db, o.id, GAME);
  for (let i = 0; i < friends; i++) await addFriend(db, o.id, id, input(`Friend ${i}`, drawnOnly));
  const rows = (await gameWithFriends(db, o.id, id))!.friends;
  const people = [];
  for (const f of rows) {
    people.push({ id: f.id, token: (await makeConsentLink(db, o.id, id, f.id))! });
  }
  return { o, id, people, friendId: people[0].id, token: people[0].token };
}

async function upload(o: { id: string }, gameId: string, friendId: string) {
  const added = await addPhoto(db, o.id, gameId, friendId, `photos/${newGameId()}.jpg`);
  if (!added.ok) throw new Error(added.why);
  return added.photo;
}

const version = async (token: string) => shownVersion((await friendByToken(db, token))!.friend);
const approve = async (token: string) => approveByFriend(db, token, await version(token));
const status = async (token: string) => (await friendByToken(db, token))!.friend.consentStatus;
const gameStatus = async (id: string) =>
  (await db.select().from(schema.games).where(eq(schema.games.id, id)))[0].status;

describe('a friend’s link', () => {
  it('opens only their own page, and a new one replaces the old', async () => {
    const { o, id, friendId, token } = await setUp();
    expect((await friendByToken(db, token))!.friend.id).toBe(friendId);
    expect(await friendByToken(db, 'x'.repeat(32))).toBeNull();
    expect(await gameStatus(id)).toBe('awaiting_consent');
    const next = await makeConsentLink(db, o.id, id, friendId);
    expect(await friendByToken(db, token)).toBeNull();
    expect((await friendByToken(db, next!))!.friend.id).toBe(friendId);
  });

  it('can’t be made by another organiser, or replaced once they’ve answered', async () => {
    const { o, id, friendId, token } = await setUp({ drawnOnly: true });
    expect(await makeConsentLink(db, (await organiser()).id, id, friendId)).toBeNull();
    expect(await approve(token)).toBe(true);
    expect(await makeConsentLink(db, o.id, id, friendId)).toBeNull();
    await refuseByFriend(db, token);
    expect(await makeConsentLink(db, o.id, id, friendId)).toBeNull();
  });
});

describe('approving', () => {
  it('needs a photo that passed, or a drawn look', async () => {
    const { o, id, friendId, token } = await setUp();
    expect(await approve(token)).toBe(false);
    const photo = await upload(o, id, friendId);
    expect(await approve(token)).toBe(false);
    await savePhotoVerdict(db, photo.id, { check: 'flagged', reason: 'Unsure' });
    expect(await approve(token)).toBe(false);
    await decidePhoto(db, o.id, photo.id, true);
    expect(await approve(token)).toBe(true);
    expect((await friendByToken(db, token))!.friend).toMatchObject({
      consentStatus: 'approved',
      adultDeclared: true,
    });
  });

  it('counts only for the version they were shown', async () => {
    const { o, id, friendId, token } = await setUp({ drawnOnly: true });
    const shown = await version(token);
    await new Promise((r) => setTimeout(r, 5));
    await updateFriend(db, o.id, id, friendId, input('Someone else', true));
    expect(await approveByFriend(db, token, shown)).toBe(false);
    expect(await approve(token)).toBe(true);
  });

  it('is undone by a new photo, a new tone, or their own edit, but not a new title', async () => {
    const { o, id, friendId, token } = await setUp();
    await savePhotoVerdict(db, (await upload(o, id, friendId)).id, { check: 'passed' });
    await approve(token);
    await updateGame(db, o.id, id, { ...GAME, title: 'Bigger Night' });
    expect(await status(token)).toBe('approved');
    await updateGame(db, (await organiser()).id, id, { ...GAME, tone: 'roast' });
    expect(await status(token)).toBe('approved');
    await updateGame(db, o.id, id, { ...GAME, tone: 'roast' });
    expect(await status(token)).toBe('pending');

    await approve(token);
    await savePhotoVerdict(db, (await upload(o, id, friendId)).id, { check: 'passed' });
    expect(await status(token)).toBe('pending');

    await approve(token);
    expect(await editByFriend(db, token, input('Ash'))).toBe(true);
    expect((await friendByToken(db, token))!.friend).toMatchObject({
      displayName: 'Ash',
      consentStatus: 'pending',
    });
  });
});

describe('saying no', () => {
  it('wipes what was written, stays a no, and stops more being collected', async () => {
    const { o, id, friendId, token } = await setUp();
    expect(await refuseByFriend(db, token)).toBe(true);
    expect((await friendByToken(db, token))!.friend).toMatchObject({
      consentStatus: 'declined',
      profile: {},
      offLimits: [],
    });
    expect(await approve(token)).toBe(false);
    expect(await editByFriend(db, token, input('Ash'))).toBe(false);
    expect(await updateFriend(db, o.id, id, friendId, input('Ash'))).toBe(false);
    expect(await addPhoto(db, o.id, id, friendId, 'k')).toEqual({ ok: false, why: 'not_found' });
    expect(await refuseByFriend(db, token)).toBe(false);
  });

  it('takes a finished game down', async () => {
    const { id, token } = await setUp({ drawnOnly: true });
    await approve(token);
    await db
      .update(schema.games)
      .set({ status: 'ready', pack: demo })
      .where(eq(schema.games.id, id));
    expect(await publishedPack(db, id)).not.toBeNull();
    expect(await refuseByFriend(db, token)).toBe(true);
    expect(await status(token)).toBe('withdrawn');
    expect(await publishedPack(db, id)).toBeNull();
    expect(await gameStatus(id)).toBe('awaiting_consent');
  });
});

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
    expect((await friendPhotos(db, friendId))[0].check).toBe('rejected');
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
    expect((await friendPhotos(db, friendId))[0].check).toBe('rejected');
  });

  it('that are quarantined freeze the game and can’t be opened or deleted', async () => {
    const { o, id, friendId } = await setUp();
    const photo = await upload(o, id, friendId);
    await savePhotoVerdict(db, photo.id, { check: 'rejected', reason: 'Urgent', quarantine: true });
    expect(await gameStatus(id)).toBe('hidden');
    expect(await flaggedPhoto(db, photo.id)).toBeNull();
    await forgetPhotos(db, [photo.id]);
    expect(await deleteGame(db, o.id, id)).toBe(false);
    expect(await friendPhotos(db, friendId)).toHaveLength(1);
    expect((await photosToReview(db)).some((r) => r.photo.id === photo.id)).toBe(true);
  });
});

describe('making a game', () => {
  it('waits for enough friends, every approval and every check', async () => {
    const { o, id, people } = await setUp({ friends: 3 });
    const kinds = async () => (await generationBlockers(db, id)).map((b) => b.kind);
    expect(await kinds()).toEqual([
      'too_few',
      ...Array(3).fill(['no_photo', 'not_approved']).flat(),
    ]);

    await addFriend(db, o.id, id, input('Drawn', true));
    const drawn = (await gameWithFriends(db, o.id, id))!.friends[3];
    await approve((await makeConsentLink(db, o.id, id, drawn.id))!);
    const photos = [];
    for (const p of people) photos.push(await upload(o, id, p.id));
    expect(await kinds()).toEqual(Array(3).fill(['photo_unchecked', 'not_approved']).flat());

    for (const p of photos) await savePhotoVerdict(db, p.id, { check: 'passed' });
    expect(await kinds()).toEqual(Array(3).fill('not_approved'));
    for (const p of people) await approve(p.token);
    expect(await kinds()).toEqual([]);

    // One rejected photo is enough to stop it, until it's removed and they've approved again.
    const bad = await upload(o, id, people[0].id);
    await savePhotoVerdict(db, bad.id, { check: 'rejected', reason: 'No' });
    expect(await kinds()).toEqual(['photo_unchecked', 'not_approved']);

    await refuseByFriend(db, people[1].token);
    expect(await kinds()).toContain('said_no');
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
