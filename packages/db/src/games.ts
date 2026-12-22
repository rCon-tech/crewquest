import { parsePack, type Pack } from '@crewquest/pack-schema';
import { and, eq } from 'drizzle-orm';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import * as schema from './schema';

export type AnyDb = PgDatabase<PgQueryResultHKT, typeof schema>;

/** A published game's pack, or null if it isn't ready or doesn't validate. */
export async function publishedPack(db: AnyDb, gameId: string): Promise<Pack | null> {
  const [row] = await db
    .select({ pack: schema.games.pack })
    .from(schema.games)
    .where(and(eq(schema.games.id, gameId), eq(schema.games.status, 'ready')))
    .limit(1);
  if (!row?.pack) return null;
  const parsed = parsePack(row.pack);
  return parsed.ok ? parsed.pack : null;
}

/** Whether every friend in a game has approved, so generation may start (design doc, section 8). */
export async function allConsented(db: AnyDb, gameId: string): Promise<boolean> {
  const rows = await db
    .select({ status: schema.friends.consentStatus })
    .from(schema.friends)
    .where(eq(schema.friends.gameId, gameId));
  return rows.length > 0 && rows.every((r) => r.status === 'approved');
}
