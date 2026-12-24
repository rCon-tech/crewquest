import {
  askToJoin,
  createInviteLink,
  ensureOrganiser,
  findInviteLink,
  findOrganiser,
  schema,
  switchInviteLink,
} from '@crewquest/db';
import { memoryDb } from '@crewquest/db/test/memory';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createInviteAction, joinAction, switchInviteAction } from '@/lib/invite-actions';
import { signedInOrganiser } from '@/lib/organiser';

const now = vi.hoisted(() => ({
  db: null as unknown,
  user: null as null | { id: string; email: string; publicMetadata: Record<string, unknown> },
}));
const clerk = vi.hoisted(() => ({ createInvitation: vi.fn(), revokeInvitation: vi.fn() }));

vi.mock('@crewquest/db', async (original) => ({
  ...(await original<typeof import('@crewquest/db')>()),
  db: () => now.db,
}));
vi.mock('@clerk/nextjs/server', () => ({
  clerkClient: async () => ({ invitations: clerk }),
  auth: async () => ({
    userId: now.user?.id ?? null,
    redirectToSignIn: () => {
      throw new Error('to sign in');
    },
  }),
  currentUser: async () =>
    now.user && { ...now.user, primaryEmailAddress: { emailAddress: now.user.email } },
}));
vi.mock('@clerk/nextjs/errors', () => ({
  isClerkAPIResponseError: (e: unknown) => 'errors' in (e as object),
}));
vi.mock('@/lib/studio-config', () => ({ studioReady: () => true }));
vi.mock('next/headers', () => ({ headers: async () => new Headers({ host: 'crew.test' }) }));
vi.mock('next/cache', () => ({ revalidatePath: () => {} }));
vi.mock('next/navigation', () => ({
  redirect: (to: string) => {
    throw new Error(`to ${to}`);
  },
  notFound: () => {
    throw new Error('not found');
  },
}));

let db: Awaited<ReturnType<typeof memoryDb>>;
let link: string;
beforeAll(async () => void (now.db = db = await memoryDb()), 60_000);
beforeEach(async () => {
  vi.resetAllMocks();
  vi.unstubAllEnvs();
  clerk.createInvitation.mockResolvedValue({ id: 'inv_1' });
  clerk.revokeInvitation.mockResolvedValue({});
  now.user = null;
  await db.delete(schema.organisers);
  await db.delete(schema.inviteGuests);
  await db.delete(schema.inviteLinks);
  link = await createInviteLink(db, { label: 'Lot', maxPeople: 2 });
});

function form(values: Record<string, string>): FormData {
  const data = new FormData();
  for (const [k, v] of Object.entries(values)) data.set(k, v);
  return data;
}
const join = (email: string) => joinAction(link, {}, form({ email }));
const taken = async () => (await findInviteLink(db, link))!.taken;
const signUp = (email: string, publicMetadata = {}) =>
  void (now.user = { id: `user_${Math.random()}`, email, publicMetadata });

describe('joining through a link', () => {
  it('has Clerk email the invitation, and never shows it on the page', async () => {
    clerk.createInvitation.mockResolvedValue({ id: 'inv_1', url: 'https://secret' });
    const state = await join('A@example.com');
    expect(state).toEqual({ saved: expect.any(Number) });
    const [sent] = clerk.createInvitation.mock.calls[0];
    expect(sent).toMatchObject({
      emailAddress: 'a@example.com',
      redirectUrl: 'http://crew.test/sign-up',
    });
    expect(sent.notify).toBeUndefined();

    signUp('a@example.com', sent.publicMetadata);
    expect((await signedInOrganiser()).guestId).not.toBeNull();
  });

  it('asks Clerk for nothing when the link is off, or the email isn’t one', async () => {
    expect((await join('not an email')).error).toBeDefined();
    await switchInviteLink(db, link, false);
    expect((await join('a@example.com')).error).toMatch('switched off');
    expect(clerk.createInvitation).not.toHaveBeenCalled();
  });

  it.each([
    ['has an account', { errors: [{ code: 'form_identifier_exists' }] }, 'already has an account'],
    ['has an invitation', { errors: [{ code: 'duplicate_record' }] }, 'already had an invite'],
    ['can’t be emailed', new Error('down'), 'couldn’t send'],
  ])('uses no place for someone who %s', async (_name, error, words) => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    clerk.createInvitation.mockRejectedValue(error);
    expect((await join('a@example.com')).error).toMatch(words);
    expect(await taken()).toBe(0);
  });

  it('replaces the invitation when it’s sent again', async () => {
    await join('a@example.com');
    await db.update(schema.inviteGuests).set({ lastSentAt: null });
    expect((await join('a@example.com')).saved).toBeDefined();
    expect(clerk.revokeInvitation).toHaveBeenCalledWith('inv_1');
    expect(await taken()).toBe(1);
  });
});

describe('a first visit to the studio', () => {
  it('is refused if the link was switched off after the email went out', async () => {
    const asked = await askToJoin(db, link, 'a@example.com');
    if (!asked.ok) throw new Error(asked.why);
    await switchInviteLink(db, link, false);
    signUp('a@example.com', { crewquestGuest: asked.guest.id });
    await expect(signedInOrganiser()).rejects.toThrow(`to /join/${link}`);
    expect(await findOrganiser(db, now.user!.id)).toBeNull();
  });

  it('is refused if the account came from a link we don’t know', async () => {
    signUp('a@example.com', { crewquestGuest: crypto.randomUUID() });
    await expect(signedInOrganiser()).rejects.toThrow('not found');
  });

  it('has no limits for someone invited in Clerk', async () => {
    signUp('b@example.com');
    expect((await signedInOrganiser()).guestId).toBeNull();
  });
});

describe('making and switching links', () => {
  const values = { label: 'Lot', maxPeople: '5' };

  it('is only for the reviewer', async () => {
    vi.stubEnv('REVIEWER_EMAIL', 'rich@example.com');
    await expect(createInviteAction({}, form(values))).rejects.toThrow('to sign in');
    signUp('b@example.com');
    await ensureOrganiser(db, now.user!.id, 'b@example.com');
    await db.update(schema.organisers).set({ adultConfirmedAt: new Date() });
    await expect(createInviteAction({}, form(values))).rejects.toThrow('not found');
    await expect(switchInviteAction(link, false)).rejects.toThrow('not found');

    await db.update(schema.organisers).set({ email: 'rich@example.com' });
    expect((await createInviteAction({}, form(values))).saved).toBeDefined();
  });

  it.each(['0', '51', '1.5', 'lots', ''])('refuses %j people', async (maxPeople) => {
    signUp('b@example.com');
    await ensureOrganiser(db, now.user!.id, 'b@example.com');
    await db.update(schema.organisers).set({ adultConfirmedAt: new Date(), isReviewer: true });
    expect((await createInviteAction({}, form({ ...values, maxPeople }))).error).toBeDefined();
  });
});
