import { and, eq, sql } from 'drizzle-orm';
import { CAST_MIN } from '@crewquest/pack-schema';
import type { AnyDb } from './games';
import * as schema from './schema';
import { EDITABLE_STATUSES } from './studio';

const { contextDocs, friends, games, photos } = schema;

export type Blocker =
  | { kind: 'too_few'; missing: number }
  | { kind: 'game_status' }
  /** Claude read a file, and the organiser hasn't looked through what it found. */
  | { kind: 'draft_waiting' }
  | { kind: 'no_photo' | 'photo_unchecked'; friend: string };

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
  return inputBlockers(db, gameId);
}

/**
 * The same, whatever the game's status. The run looks again once it has locked the game, in case a
 * photo was added at the last moment.
 */
export async function inputBlockers(db: AnyDb, gameId: string): Promise<Blocker[]> {
  const rows = await db
    .select({
      name: friends.displayName,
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
    if (r.unchecked > 0) blockers.push({ kind: 'photo_unchecked', friend: r.name });
    else if (r.photos === 0 && !r.drawnOnly) blockers.push({ kind: 'no_photo', friend: r.name });
  }
  const drafts = await db
    .select({ id: contextDocs.id })
    .from(contextDocs)
    .where(and(eq(contextDocs.gameId, gameId), eq(contextDocs.kind, 'draft')))
    .limit(1);
  if (drafts.length > 0) blockers.push({ kind: 'draft_waiting' });
  return blockers;
}
