import { parsePack, type Pack } from '@crewquest/pack-schema';
import demo from '@crewquest/pack-schema/fixtures/thursday-lot.pack.json';

/** Game ids are unguessable tokens; the demo is the one fixed id. */
export const GAME_ID = /^[a-z0-9-]{4,64}$/;

/**
 * Finds a game's pack on the server: the invented demo crew, or a published game from the
 * database. Only games whose status is ready and whose pack validates are served.
 */
export async function findPack(gameId: string): Promise<unknown | null> {
  if (!GAME_ID.test(gameId)) return null;
  if (gameId === 'demo') return demo;
  const { db, hasDatabase, publishedPack } = await import('@crewquest/db');
  if (!hasDatabase()) return null;
  return publishedPack(db(), gameId);
}

export type LoadResult =
  { kind: 'ok'; pack: Pack } | { kind: 'missing' } | { kind: 'invalid'; errors: string[] };

/** Loads and validates a pack in the browser. Nothing in a pack is ever executed. */
export async function loadPack(gameId: string, fetcher: typeof fetch = fetch): Promise<LoadResult> {
  const res = await fetcher(`/api/games/${encodeURIComponent(gameId)}/pack`);
  if (res.status === 404) return { kind: 'missing' };
  if (!res.ok) throw new Error(`Couldn't load the game (${res.status})`);
  const parsed = parsePack(await res.json());
  if (!parsed.ok) {
    return { kind: 'invalid', errors: parsed.errors.map((e) => `${e.path}: ${e.message}`) };
  }
  return { kind: 'ok', pack: parsed.pack };
}
