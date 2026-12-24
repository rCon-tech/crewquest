import { and, asc, desc, eq, isNull, lt, ne, or, sql } from 'drizzle-orm';
import type { AnyDb } from './games';
import { newGameId } from './ids';
import * as schema from './schema';

/**
 * Invite links, and what people who joined through one may do. Clerk stays invite-only: a link hands
 * out Clerk invitations, up to its number of places. Everything is made on one Claude key, so a guest
 * gets one of each thing that costs money.
 */

export type InviteLink = typeof schema.inviteLinks.$inferSelect;
export type InviteGuest = typeof schema.inviteGuests.$inferSelect;
type RunKind = (typeof schema.generationRuns.$inferSelect)['kind'];

/** Goes a guest gets at each thing, counting ones that fail. Only one can succeed. */
export const GUEST_TRIES = 3;
/** Enough for a full game of 12 friends with 3 photos each, nearly three times over. */
export const GUEST_PHOTO_CHECKS = 100;
/** Invitation emails one person can ask a link for. */
export const EMAILS_MAX = 3;
const EMAIL_GAP_MS = 60_000;

const { games, generationRuns, inviteGuests, inviteLinks, organisers } = schema;

export async function createInviteLink(
  db: AnyDb,
  input: { label: string; maxPeople: number },
): Promise<string> {
  const id = newGameId();
  await db.insert(inviteLinks).values({ id, ...input });
  return id;
}

/** Switching a link off keeps out everyone who hasn't joined yet, even if they've had their email. */
export async function switchInviteLink(db: AnyDb, linkId: string, on: boolean): Promise<void> {
  await db
    .update(inviteLinks)
    .set({ switchedOffAt: on ? null : new Date() })
    .where(eq(inviteLinks.id, linkId));
}

export async function findInviteLink(db: AnyDb, linkId: string): Promise<InviteLink | null> {
  const [row] = await db.select().from(inviteLinks).where(eq(inviteLinks.id, linkId)).limit(1);
  return row ?? null;
}

/** Every link, newest first, with who has asked to join through it. */
export async function listInviteLinks(
  db: AnyDb,
): Promise<(InviteLink & { guests: { email: string; joined: boolean }[] })[]> {
  const links = await db.select().from(inviteLinks).orderBy(desc(inviteLinks.createdAt));
  const guests = await db
    .selectDistinct({
      linkId: inviteGuests.linkId,
      email: inviteGuests.email,
      joined: sql<boolean>`${organisers.id} is not null`,
      createdAt: inviteGuests.createdAt,
    })
    .from(inviteGuests)
    .leftJoin(organisers, eq(organisers.guestId, inviteGuests.id))
    .orderBy(asc(inviteGuests.createdAt));
  return links.map((link) => ({ ...link, guests: guests.filter((g) => g.linkId === link.id) }));
}

const giveBack = (db: AnyDb, linkId: string) =>
  db
    .update(inviteLinks)
    .set({ taken: sql`${inviteLinks.taken} - 1` })
    .where(eq(inviteLinks.id, linkId));

export type AskResult =
  | { ok: true; guest: InviteGuest; isNew: boolean }
  /** `waiting`: they've only just been sent an email, so nothing more is needed. */
  | { ok: false; why: 'closed' | 'full' | 'joined' | 'too_many' | 'waiting' };

/**
 * Takes a place on a link for an email address. If it's ok, the caller must now send the invitation.
 * Someone asking again keeps the place they have.
 */
export async function askToJoin(db: AnyDb, linkId: string, typed: string): Promise<AskResult> {
  const email = typed.trim().toLowerCase();
  const link = await findInviteLink(db, linkId);
  if (!link || link.switchedOffAt) return { ok: false, why: 'closed' };
  const [existing] = await db.select().from(inviteGuests).where(eq(inviteGuests.email, email));
  if (existing) {
    const [joined] = await db
      .select({ id: organisers.id })
      .from(organisers)
      .where(eq(organisers.guestId, existing.id))
      .limit(1);
    if (joined) return { ok: false, why: 'joined' };
  }

  let guest = existing;
  if (existing?.linkId !== linkId) {
    const taken = await db
      .update(inviteLinks)
      .set({ taken: sql`${inviteLinks.taken} + 1` })
      .where(
        and(
          eq(inviteLinks.id, linkId),
          isNull(inviteLinks.switchedOffAt),
          lt(inviteLinks.taken, inviteLinks.maxPeople),
        ),
      )
      .returning({ id: inviteLinks.id });
    if (taken.length === 0) return { ok: false, why: 'full' };
    // Someone who never finished joining through another link moves to this one.
    [guest] = existing
      ? await db
          .update(inviteGuests)
          .set({ linkId, emailsSent: 0, lastSentAt: null })
          .where(and(eq(inviteGuests.id, existing.id), eq(inviteGuests.linkId, existing.linkId)))
          .returning()
      : await db.insert(inviteGuests).values({ linkId, email }).onConflictDoNothing().returning();
    // A second tap got there first.
    if (!guest) {
      await giveBack(db, linkId);
      return { ok: false, why: 'waiting' };
    }
    if (existing) await giveBack(db, existing.linkId);
  }

  const [sending] = await db
    .update(inviteGuests)
    .set({ emailsSent: sql`${inviteGuests.emailsSent} + 1`, lastSentAt: new Date() })
    .where(
      and(
        eq(inviteGuests.id, guest.id),
        lt(inviteGuests.emailsSent, EMAILS_MAX),
        or(
          isNull(inviteGuests.lastSentAt),
          lt(inviteGuests.lastSentAt, new Date(Date.now() - EMAIL_GAP_MS)),
        ),
      ),
    )
    .returning();
  if (!sending) return { ok: false, why: guest.emailsSent >= EMAILS_MAX ? 'too_many' : 'waiting' };
  return { ok: true, guest: sending, isNew: !existing };
}

export async function invitationSent(
  db: AnyDb,
  guestId: string,
  clerkInvitationId: string,
): Promise<void> {
  await db.update(inviteGuests).set({ clerkInvitationId }).where(eq(inviteGuests.id, guestId));
}

/** Notes that an email didn't go. Someone who had only just asked gives their place back. */
export async function invitationFailed(
  db: AnyDb,
  guest: InviteGuest,
  isNew: boolean,
): Promise<void> {
  if (!isNew) {
    await db
      .update(inviteGuests)
      .set({ emailsSent: sql`${inviteGuests.emailsSent} - 1`, lastSentAt: null })
      .where(eq(inviteGuests.id, guest.id));
    return;
  }
  const gone = await db
    .delete(inviteGuests)
    .where(eq(inviteGuests.id, guest.id))
    .returning({ id: inviteGuests.id });
  if (gone.length > 0) await giveBack(db, guest.linkId);
}

/**
 * The place a new account was given, if it came through a link, and whether that link is still on.
 * Clerk carries the guest's id onto the account. Their email is a second way to find them, so that
 * nobody slips past the limits.
 */
export async function guestFor(
  db: AnyDb,
  guestId: string | null,
  email: string,
): Promise<{ id: string; linkId: string; open: boolean } | null> {
  const [row] = await db
    .select({
      id: inviteGuests.id,
      linkId: inviteGuests.linkId,
      open: sql<boolean>`${inviteLinks.switchedOffAt} is null`,
    })
    .from(inviteGuests)
    .innerJoin(inviteLinks, eq(inviteLinks.id, inviteGuests.linkId))
    .where(guestId ? eq(inviteGuests.id, guestId) : eq(inviteGuests.email, email.toLowerCase()))
    .limit(1);
  return row ?? null;
}

async function isGuest(db: AnyDb, organiserId: string): Promise<boolean> {
  const [row] = await db
    .select({ guestId: organisers.guestId })
    .from(organisers)
    .where(eq(organisers.id, organiserId))
    .limit(1);
  // No row means nobody we know, so they get no more than a guest would.
  return !row || row.guestId !== null;
}

/**
 * Whether someone may start another go of a kind. Goes are kept after their game is deleted, so
 * deleting one doesn't earn another. `thisRun` is the go being started, if it's already recorded.
 */
export async function mayStart(
  db: AnyDb,
  organiserId: string,
  kind: RunKind,
  thisRun?: string,
): Promise<boolean> {
  if (!(await isGuest(db, organiserId))) return true;
  const runs = await db
    .select({ status: generationRuns.status })
    .from(generationRuns)
    .where(
      and(
        eq(generationRuns.organiserId, organiserId),
        eq(generationRuns.kind, kind),
        thisRun ? ne(generationRuns.id, thisRun) : undefined,
      ),
    );
  return runs.length < GUEST_TRIES && runs.every((r) => r.status === 'failed');
}

/** Whether someone may set up another game. A guest has one at a time, and none once it's been made. */
export async function mayCreateGame(db: AnyDb, organiserId: string): Promise<boolean> {
  if (!(await isGuest(db, organiserId))) return true;
  const [game] = await db
    .select({ id: games.id })
    .from(games)
    .where(eq(games.organiserId, organiserId))
    .limit(1);
  return !game && (await mayStart(db, organiserId, 'game'));
}

/** Counts a photo check before it's made. False if a guest has had all of theirs. */
export async function usePhotoCheck(db: AnyDb, organiserId: string): Promise<boolean> {
  const rows = await db
    .update(organisers)
    .set({ photoChecks: sql`${organisers.photoChecks} + 1` })
    .where(
      and(
        eq(organisers.id, organiserId),
        or(isNull(organisers.guestId), lt(organisers.photoChecks, GUEST_PHOTO_CHECKS)),
      ),
    )
    .returning({ id: organisers.id });
  return rows.length > 0;
}
