import { readPack, type Pack } from '@crewquest/pack-schema';
import demo from '@crewquest/pack-schema/fixtures/thursday-lot.pack.json';

/** Game ids are unguessable tokens; the test game, `demo`, is the one fixed id. */
export const GAME_ID = /^[a-z0-9-]{4,64}$/;

/** The invented crew is for trying things out on previews and locally. The live site hasn't got it. */
const hasTestGame = () => process.env.VERCEL_ENV !== 'production';

/**
 * Finds a game's pack on the server: a published game from the database, or the test game. Only games whose status is ready and whose pack validates are served.
 */
export async function findPack(gameId: string): Promise<unknown | null> {
  if (!GAME_ID.test(gameId)) return null;
  if (gameId === 'demo') return hasTestGame() ? demo : null;
  const { db, hasDatabase, publishedPack } = await import('@crewquest/db');
  if (!hasDatabase()) return null;
  return publishedPack(db(), gameId);
}

/** Where the player gets a friend's cut-out photo. The test game's are part of the site. */
export const spriteUrl = (gameId: string, file: string) =>
  gameId === 'demo' ? `/crew/${file}` : `/api/games/${gameId}/sprites/${file}`;

export type LoadResult =
  { kind: 'ok'; pack: Pack } | { kind: 'missing' } | { kind: 'invalid'; errors: string[] };

/**
 * Loads and validates a pack in the browser. Nothing in a pack is ever executed. Sprite file names
 * come back as addresses.
 */
export async function loadPack(gameId: string, fetcher: typeof fetch = fetch): Promise<LoadResult> {
  const res = await fetcher(`/api/games/${encodeURIComponent(gameId)}/pack`);
  if (res.status === 404) return { kind: 'missing' };
  if (!res.ok) throw new Error(`Couldn't load the game (${res.status})`);
  const parsed = readPack(await res.json());
  if (!parsed.ok) {
    return { kind: 'invalid', errors: parsed.errors.map((e) => `${e.path}: ${e.message}`) };
  }
  const cast = parsed.pack.cast.map((c) =>
    c.sprite ? { ...c, sprite: { photo: spriteUrl(gameId, c.sprite.photo) } } : c,
  );
  return { kind: 'ok', pack: { ...parsed.pack, cast } };
}
