import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  addFriend,
  askToJoin,
  createGame,
  createInviteLink,
  deleteGame,
  EMAILS_MAX,
  ensureOrganiser,
  failRun,
  findInviteLink,
  GUEST_PHOTO_CHECKS,
  GUEST_TRIES,
  guestFor,
  invitationFailed,
  listInviteLinks,
  mayCreateGame,
  newGameId,
  schema,
  startReadRun,
  startRun,
  startStoryRun,
  switchInviteLink,
  usePhotoCheck,
} from '../src';
import { memoryDb } from './memory';

const db = await memoryDb();
const LIMITS = { runUsd: 3, monthUsd: 1000 };

beforeEach(async () => {
  await db.delete(schema.organisers);
  await db.delete(schema.inviteGuests);
  await db.delete(schema.inviteLinks);
  await db.delete(schema.generationRuns);
});

const newLink = (maxPeople = 2) => createInviteLink(db, { label: 'Lot', maxPeople });
const taken = async (id: string) => (await findInviteLink(db, id))!.taken;

async function ask(link: string, email: string) {
  const asked = await askToJoin(db, link, email);
  if (!asked.ok) throw new Error(asked.why);
  return asked;
}

/** Lets someone who has just been emailed ask again. */
const waitAMinute = () =>
  db.update(schema.inviteGuests).set({ lastSentAt: new Date(Date.now() - 61_000) });

async function join(link: string, email = `${newGameId()}@example.com`) {
  const { guest } = await ask(link, email);
  return ensureOrganiser(db, `user_${newGameId()}`, email, guest.id);
}

async function game(organiserId: string) {
  const input = { title: 'Big Night', groupName: 'Lot', tone: 'cheeky' as const };
  const id = await createGame(db, organiserId, input);
  const friend = { displayName: 'Ash', profile: {}, offLimits: [], drawnOnly: true };
  await addFriend(db, organiserId, id, friend);
  return id;
}

const endRuns = (status: 'succeeded' | 'failed') =>
  db.update(schema.generationRuns).set({ status });

describe('asking to join', () => {
  it('takes a place until there are none', async () => {
    const link = await newLink(2);
    await ask(link, 'a@example.com');
    await ask(link, 'b@example.com');
    expect(await askToJoin(db, link, 'c@example.com')).toEqual({ ok: false, why: 'full' });
    expect(await taken(link)).toBe(2);
  });

  it('never gives the last place to two people at once', async () => {
    const link = await newLink(1);
    const all = await Promise.all(
      ['a', 'b', 'c', 'd'].map((n) => askToJoin(db, link, `${n}@example.com`)),
    );
    expect(all.filter((r) => r.ok)).toHaveLength(1);
    expect(await taken(link)).toBe(1);
  });

  it('is refused by a link that’s off or made up', async () => {
    const link = await newLink();
    await switchInviteLink(db, link, false);
    expect(await askToJoin(db, link, 'a@example.com')).toEqual({ ok: false, why: 'closed' });
    expect(await askToJoin(db, 'nope', 'a@example.com')).toEqual({ ok: false, why: 'closed' });
    await switchInviteLink(db, link, true);
    expect((await askToJoin(db, link, 'a@example.com')).ok).toBe(true);
  });

  it('keeps one place for someone who asks again, and only emails them so often', async () => {
    const link = await newLink(1);
    const first = await ask(link, 'A@example.com');
    expect(await askToJoin(db, link, ' a@example.com')).toEqual({ ok: false, why: 'waiting' });
    for (let i = 1; i < EMAILS_MAX; i++) {
      await waitAMinute();
      const again = await ask(link, 'a@example.com');
      expect(again).toMatchObject({ isNew: false, guest: { id: first.guest.id } });
    }
    await waitAMinute();
    expect(await askToJoin(db, link, 'a@example.com')).toEqual({ ok: false, why: 'too_many' });
    expect(await taken(link)).toBe(1);
  });

  it('gives the place back if the first email can’t be sent', async () => {
    const link = await newLink(1);
    const { guest, isNew } = await ask(link, 'a@example.com');
    await invitationFailed(db, guest, isNew);
    expect(await taken(link)).toBe(0);
    expect((await askToJoin(db, link, 'b@example.com')).ok).toBe(true);
  });

  it('moves someone who hadn’t joined yet to a newer link', async () => {
    const [old, fresh] = [await newLink(), await newLink()];
    const { guest } = await ask(old, 'a@example.com');
    await switchInviteLink(db, old, false);
    expect(await guestFor(db, guest.id, 'a@example.com')).toMatchObject({ open: false });
    expect((await ask(fresh, 'a@example.com')).guest.id).toBe(guest.id);
    expect(await guestFor(db, guest.id, 'a@example.com')).toMatchObject({ open: true });
    expect([await taken(old), await taken(fresh)]).toEqual([0, 1]);
  });

  it('is refused once they’ve joined, and the link says so', async () => {
    const link = await newLink();
    await join(link, 'a@example.com');
    await ask(link, 'b@example.com');
    expect(await askToJoin(db, link, 'a@example.com')).toEqual({ ok: false, why: 'joined' });
    const [{ guests }] = await listInviteLinks(db);
    expect(guests).toMatchObject([
      { email: 'a@example.com', joined: true },
      { email: 'b@example.com', joined: false },
    ]);
  });
});

describe('finding a new account’s place', () => {
  it('goes by the id on the account, or else the email', async () => {
    const { guest } = await ask(await newLink(), 'a@example.com');
    expect((await guestFor(db, guest.id, 'changed@example.com'))?.id).toBe(guest.id);
    expect((await guestFor(db, null, 'A@example.com'))?.id).toBe(guest.id);
    expect(await guestFor(db, null, 'someone@example.com')).toBeNull();
  });
});

describe('a guest', () => {
  it('makes one game, and deleting it doesn’t earn another', async () => {
    const o = await join(await newLink());
    expect(await mayCreateGame(db, o.id)).toBe(true);
    const id = await game(o.id);
    expect(await mayCreateGame(db, o.id)).toBe(false);
    expect((await startRun(db, o.id, id, LIMITS)).ok).toBe(true);
    await endRuns('succeeded');
    await db.update(schema.games).set({ status: 'draft' });
    expect(await startRun(db, o.id, id, LIMITS)).toEqual({ ok: false, why: 'used_up' });
    expect(await deleteGame(db, o.id, id)).toBe(true);
    expect(await mayCreateGame(db, o.id)).toBe(false);
  });

  it('can start again after deleting a draft', async () => {
    const o = await join(await newLink());
    await deleteGame(db, o.id, await game(o.id));
    expect(await mayCreateGame(db, o.id)).toBe(true);
  });

  it('gets a few tries at a game that fails', async () => {
    const o = await join(await newLink());
    const id = await game(o.id);
    for (let i = 0; i < GUEST_TRIES; i++) {
      const run = await startRun(db, o.id, id, LIMITS);
      if (!run.ok) throw new Error(run.why);
      await failRun(db, run.runId, id, 'failed', 'No');
    }
    expect(await startRun(db, o.id, id, LIMITS)).toEqual({ ok: false, why: 'used_up' });
    expect(await db.select().from(schema.generationRuns)).toHaveLength(GUEST_TRIES);
  });

  it('gets one story and one file read', async () => {
    const o = await join(await newLink());
    const id = await game(o.id);
    expect((await startReadRun(db, o.id, id, LIMITS)).ok).toBe(true);
    await db.update(schema.games).set({ status: 'ready' });
    expect((await startStoryRun(db, o.id, id, LIMITS)).ok).toBe(true);
    await endRuns('succeeded');
    expect(await startStoryRun(db, o.id, id, LIMITS)).toEqual({ ok: false, why: 'used_up' });
    await db.update(schema.games).set({ status: 'draft' });
    expect(await startReadRun(db, o.id, id, LIMITS)).toEqual({ ok: false, why: 'used_up' });
  });

  it('can’t have photos checked for ever', async () => {
    const o = await join(await newLink());
    await db
      .update(schema.organisers)
      .set({ photoChecks: GUEST_PHOTO_CHECKS - 1 })
      .where(eq(schema.organisers.id, o.id));
    expect(await usePhotoCheck(db, o.id)).toBe(true);
    expect(await usePhotoCheck(db, o.id)).toBe(false);
  });
});

it('leaves everyone else without limits of their own', async () => {
  const o = await ensureOrganiser(db, 'user_rich', 'o@example.com');
  for (let i = 0; i < 2; i++) {
    const id = await game(o.id);
    expect((await startRun(db, o.id, id, LIMITS)).ok).toBe(true);
    await endRuns('succeeded');
  }
  expect(await mayCreateGame(db, o.id)).toBe(true);
  await db.update(schema.organisers).set({ photoChecks: GUEST_PHOTO_CHECKS });
  expect(await usePhotoCheck(db, o.id)).toBe(true);
});
