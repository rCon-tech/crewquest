import { and, eq, exists, inArray, ne, notExists, or, sql } from 'drizzle-orm';
import { CAST_MIN } from '@crewquest/pack-schema';
import type { AnyDb } from './games';
import { hashToken, newConsentToken } from './ids';
import * as schema from './schema';
import { EDITABLE_STATUSES, type Friend, type FriendInput, type Game } from './studio';

/**
 * A friend's own say over their part in a game. They have no account: the token in their link is
 * what identifies them, so every function here takes the token and only touches that friend.
 */

const { contextDocs, friends, games, photos } = schema;

/**
 * Makes a friend's link, replacing any earlier one. Only while they haven't answered: once they
 * have, their link is how they withdraw, and the organiser mustn't be able to break it.
 */
export async function makeConsentLink(
  db: AnyDb,
  organiserId: string,
  gameId: string,
  friendId: string,
): Promise<string | null> {
  const { token, hash } = newConsentToken();
  const rows = await db
    .update(friends)
    .set({ consentTokenHash: hash })
    .where(
      and(
        eq(friends.id, friendId),
        eq(friends.gameId, gameId),
        eq(friends.consentStatus, 'pending'),
        inArray(
          friends.gameId,
          db
            .select({ id: games.id })
            .from(games)
            .where(
              and(eq(games.organiserId, organiserId), inArray(games.status, EDITABLE_STATUSES)),
            ),
        ),
      ),
    )
    .returning({ id: friends.id });
  if (rows.length === 0) return null;
  await db
    .update(games)
    .set({ status: 'awaiting_consent' })
    .where(and(eq(games.id, gameId), eq(games.status, 'draft')));
  return token;
}

export type Invited = {
  friend: Friend;
  game: Pick<Game, 'title' | 'groupName' | 'tone' | 'status'>;
};

export async function friendByToken(db: AnyDb, token: string): Promise<Invited | null> {
  const [row] = await db
    .select({
      friend: friends,
      game: {
        title: games.title,
        groupName: games.groupName,
        tone: games.tone,
        status: games.status,
      },
    })
    .from(friends)
    .innerJoin(games, eq(games.id, friends.gameId))
    .where(eq(friends.consentTokenHash, hashToken(token)))
    .limit(1);
  return row ?? null;
}

const editableGame = (db: AnyDb) =>
  inArray(
    friends.gameId,
    db.select({ id: games.id }).from(games).where(inArray(games.status, EDITABLE_STATUSES)),
  );

/** The friend's own changes. They approve afterwards, having seen the result. */
export async function editByFriend(db: AnyDb, token: string, input: FriendInput): Promise<boolean> {
  const rows = await db
    .update(friends)
    .set({ ...input, consentStatus: 'pending', consentedAt: null })
    .where(
      and(
        eq(friends.consentTokenHash, hashToken(token)),
        inArray(friends.consentStatus, ['pending', 'approved']),
        editableGame(db),
      ),
    )
    .returning({ id: friends.id });
  return rows.length > 0;
}

/** Which version of a friend's profile a page showed. Any change to it gives a new value. */
export const shownVersion = (friend: Pick<Friend, 'updatedAt'>) => friend.updatedAt.toISOString();

/**
 * Records a friend's yes, with their 18-or-over declaration. Refused if anything changed since
 * the version they were shown, or if any of their photos hasn't passed its checks.
 */
export async function approveByFriend(db: AnyDb, token: string, version: string): Promise<boolean> {
  const theirs = db.select({ id: photos.id }).from(photos).where(eq(photos.friendId, friends.id));
  const rows = await db
    .update(friends)
    .set({ consentStatus: 'approved', consentedAt: new Date(), adultDeclared: true })
    .where(
      and(
        eq(friends.consentTokenHash, hashToken(token)),
        eq(friends.consentStatus, 'pending'),
        // Postgres keeps microseconds and a JavaScript date doesn't.
        sql`date_trunc('milliseconds', ${friends.updatedAt}) = ${version}::timestamptz`,
        editableGame(db),
        or(eq(friends.drawnOnly, true), exists(theirs)),
        notExists(
          db
            .select({ id: photos.id })
            .from(photos)
            .where(and(eq(photos.friendId, friends.id), ne(photos.check, 'passed'))),
        ),
      ),
    )
    .returning({ id: friends.id });
  return rows.length > 0;
}

/**
 * Records a friend's no, or a change of mind after a yes, and wipes what was written about them.
 * Works whatever the game is doing. A game that was made or being made goes back to waiting, so
 * it can't be played with them in it. Their photo files are deleted by the caller.
 */
export async function refuseByFriend(db: AnyDb, token: string): Promise<boolean> {
  const { consentStatus } = friends;
  const [row] = await db
    .update(friends)
    .set({
      consentStatus: sql`case when ${consentStatus} = 'approved' then 'withdrawn'::consent_status else 'declined'::consent_status end`,
      consentedAt: null,
      profile: {},
      offLimits: [],
    })
    .where(
      and(
        eq(friends.consentTokenHash, hashToken(token)),
        inArray(consentStatus, ['pending', 'approved']),
      ),
    )
    .returning({ gameId: friends.gameId });
  if (!row) return false;
  // The pack holds their likeness and jokes about them, so it goes too.
  await db
    .update(games)
    .set({
      pack: null,
      status: sql`case when ${games.status} in ('checking', 'generating', 'in_review', 'ready') then 'awaiting_consent'::game_status else ${games.status} end`,
    })
    .where(eq(games.id, row.gameId));
  return true;
}

export type Blocker =
  | { kind: 'too_few'; missing: number }
  | { kind: 'game_status' }
  | { kind: 'context_unchecked' }
  | { kind: 'not_approved' | 'said_no' | 'no_photo' | 'photo_unchecked'; friend: string };

/**
 * Everything standing between a game and being made. Generation must not start, and nothing may
 * be sent to Claude to write from, unless this is empty.
 */
export async function generationBlockers(db: AnyDb, gameId: string): Promise<Blocker[]> {
  const [game] = await db
    .select({ status: games.status })
    .from(games)
    .where(eq(games.id, gameId))
    .limit(1);
  if (!game || !EDITABLE_STATUSES.includes(game.status)) return [{ kind: 'game_status' }];
  const rows = await db
    .select({
      name: friends.displayName,
      status: friends.consentStatus,
      adult: friends.adultDeclared,
      drawnOnly: friends.drawnOnly,
      photos: sql<number>`count(${photos.id})::int`,
      unchecked: sql<number>`(count(*) filter (where ${photos.check} <> 'passed'))::int`,
    })
    .from(friends)
    .leftJoin(photos, eq(photos.friendId, friends.id))
    .where(eq(friends.gameId, gameId))
    .groupBy(friends.id)
    .orderBy(friends.createdAt, friends.id);
  const blockers: Blocker[] = [];
  if (rows.length < CAST_MIN) blockers.push({ kind: 'too_few', missing: CAST_MIN - rows.length });
  for (const r of rows) {
    if (r.status === 'declined' || r.status === 'withdrawn') {
      blockers.push({ kind: 'said_no', friend: r.name });
      continue;
    }
    if (r.unchecked > 0) blockers.push({ kind: 'photo_unchecked', friend: r.name });
    else if (r.photos === 0 && !r.drawnOnly) blockers.push({ kind: 'no_photo', friend: r.name });
    if (r.status !== 'approved' || !r.adult)
      blockers.push({ kind: 'not_approved', friend: r.name });
  }
  const docs = await db
    .select({ id: contextDocs.id })
    .from(contextDocs)
    .where(and(eq(contextDocs.gameId, gameId), ne(contextDocs.check, 'passed')))
    .limit(1);
  if (docs.length > 0) blockers.push({ kind: 'context_unchecked' });
  return blockers;
}
