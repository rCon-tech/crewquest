import { CAST_MAX } from '@crewquest/pack-schema';
import { and, asc, count, desc, eq, exists, inArray, ne, sql } from 'drizzle-orm';
import type { AnyDb } from './games';
import { newConsentToken, newGameId } from './ids';
import * as schema from './schema';

/**
 * What an organiser can do in the studio. Every function that touches a game takes the
 * organiser's id and only ever matches that organiser's rows, so a guessed game or friend id
 * behaves exactly like one that doesn't exist.
 */

export type Organiser = typeof schema.organisers.$inferSelect;
export type Game = typeof schema.games.$inferSelect;
export type Friend = typeof schema.friends.$inferSelect;
export type Tone = Game['tone'];

export type GameInput = Pick<Game, 'title' | 'groupName' | 'tone'>;
export type FriendInput = Pick<Friend, 'displayName' | 'profile' | 'offLimits' | 'drawnOnly'>;

/** Once checks start, the inputs are fixed until the game is finished or sent back. */
export const EDITABLE_STATUSES: Game['status'][] = [
  'draft',
  'awaiting_consent',
  'rejected',
  'failed',
];

export const isEditable = (game: Pick<Game, 'status'>) => EDITABLE_STATUSES.includes(game.status);

export async function findOrganiser(db: AnyDb, clerkUserId: string): Promise<Organiser | null> {
  const [row] = await db
    .select()
    .from(schema.organisers)
    .where(eq(schema.organisers.clerkUserId, clerkUserId))
    .limit(1);
  return row ?? null;
}

/** Creates the organiser's row on their first visit. Safe if two requests race. */
export async function ensureOrganiser(
  db: AnyDb,
  clerkUserId: string,
  email: string,
): Promise<Organiser> {
  const [row] = await db
    .insert(schema.organisers)
    .values({ clerkUserId, email })
    .onConflictDoUpdate({ target: schema.organisers.clerkUserId, set: { email } })
    .returning();
  return row;
}

/** Records the 18-or-over declaration, keeping the first time it was made. */
export async function confirmAdult(db: AnyDb, organiserId: string): Promise<void> {
  await db
    .update(schema.organisers)
    .set({ adultConfirmedAt: sql`coalesce(${schema.organisers.adultConfirmedAt}, now())` })
    .where(eq(schema.organisers.id, organiserId));
}

const owned = (organiserId: string, gameId: string) =>
  and(eq(schema.games.id, gameId), eq(schema.games.organiserId, organiserId));

const editable = (organiserId: string, gameId: string) =>
  and(owned(organiserId, gameId), inArray(schema.games.status, EDITABLE_STATUSES));

export async function listGames(db: AnyDb, organiserId: string) {
  return db
    .select({
      id: schema.games.id,
      title: schema.games.title,
      groupName: schema.games.groupName,
      status: schema.games.status,
      friends: count(schema.friends.id),
    })
    .from(schema.games)
    .leftJoin(schema.friends, eq(schema.friends.gameId, schema.games.id))
    .where(eq(schema.games.organiserId, organiserId))
    .groupBy(schema.games.id)
    .orderBy(desc(schema.games.createdAt));
}

export async function createGame(
  db: AnyDb,
  organiserId: string,
  input: GameInput,
): Promise<string> {
  const id = newGameId();
  await db.insert(schema.games).values({ id, organiserId, ...input });
  return id;
}

export async function gameWithFriends(
  db: AnyDb,
  organiserId: string,
  gameId: string,
): Promise<{ game: Game; friends: Friend[] } | null> {
  const [game] = await db.select().from(schema.games).where(owned(organiserId, gameId)).limit(1);
  if (!game) return null;
  const friends = await db
    .select()
    .from(schema.friends)
    .where(eq(schema.friends.gameId, gameId))
    .orderBy(asc(schema.friends.createdAt), asc(schema.friends.id));
  return { game, friends };
}

export async function updateGame(
  db: AnyDb,
  organiserId: string,
  gameId: string,
  input: GameInput,
): Promise<boolean> {
  // Friends approve the tone along with everything else, so a new tone means asking again.
  await db
    .update(schema.friends)
    .set({ consentStatus: 'pending', consentedAt: null })
    .where(
      and(
        eq(schema.friends.gameId, gameId),
        inArray(schema.friends.consentStatus, ['pending', 'approved']),
        exists(
          db
            .select({ id: schema.games.id })
            .from(schema.games)
            .where(and(editable(organiserId, gameId), ne(schema.games.tone, input.tone))),
        ),
      ),
    );
  const rows = await db
    .update(schema.games)
    .set(input)
    .where(editable(organiserId, gameId))
    .returning({ id: schema.games.id });
  return rows.length > 0;
}

/**
 * Deletes a game and, by cascade, everything recorded about its friends. The caller deletes the
 * photo files first. A frozen game (status hidden) holds something under investigation and stays.
 */
export async function deleteGame(db: AnyDb, organiserId: string, gameId: string): Promise<boolean> {
  const rows = await db
    .delete(schema.games)
    .where(and(owned(organiserId, gameId), ne(schema.games.status, 'hidden')))
    .returning({ id: schema.games.id });
  return rows.length > 0;
}

export type AddFriendResult = 'added' | 'full' | 'not_found';

export async function addFriend(
  db: AnyDb,
  organiserId: string,
  gameId: string,
  input: FriendInput,
): Promise<AddFriendResult> {
  const [game] = await db
    .select({ friends: count(schema.friends.id) })
    .from(schema.games)
    .leftJoin(schema.friends, eq(schema.friends.gameId, schema.games.id))
    .where(editable(organiserId, gameId))
    .groupBy(schema.games.id);
  if (!game) return 'not_found';
  if (game.friends >= CAST_MAX) return 'full';
  // The column needs a hash from the start. This token is thrown away, so no link works until
  // makeConsentLink issues a real one.
  await db
    .insert(schema.friends)
    .values({ gameId, ...input, consentTokenHash: newConsentToken().hash });
  return 'added';
}

const editableFriend = (db: AnyDb, organiserId: string, gameId: string, friendId: string) =>
  and(
    eq(schema.friends.id, friendId),
    inArray(
      schema.friends.gameId,
      db.select({ id: schema.games.id }).from(schema.games).where(editable(organiserId, gameId)),
    ),
  );

/**
 * Edits a friend. They approved exactly what they were shown, so an edit sends an approval back
 * to pending. Nothing can be written about a friend who declined or withdrew.
 */
export async function updateFriend(
  db: AnyDb,
  organiserId: string,
  gameId: string,
  friendId: string,
  input: FriendInput,
): Promise<boolean> {
  const rows = await db
    .update(schema.friends)
    .set({ ...input, consentStatus: 'pending', consentedAt: null })
    .where(
      and(
        editableFriend(db, organiserId, gameId, friendId),
        inArray(schema.friends.consentStatus, ['pending', 'approved']),
      ),
    )
    .returning({ id: schema.friends.id });
  return rows.length > 0;
}

export async function removeFriend(
  db: AnyDb,
  organiserId: string,
  gameId: string,
  friendId: string,
): Promise<boolean> {
  const rows = await db
    .delete(schema.friends)
    .where(editableFriend(db, organiserId, gameId, friendId))
    .returning({ id: schema.friends.id });
  return rows.length > 0;
}
