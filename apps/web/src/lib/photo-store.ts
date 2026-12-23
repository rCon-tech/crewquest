import { del, get, list, put } from '@vercel/blob';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

/**
 * Where photo files live: a private Vercel Blob store, so a file's address alone never opens it.
 * Connecting the store to the Vercel project sets BLOB_STORE_ID, and Vercel signs requests itself.
 * On a developer's machine without a store, files go in a folder git ignores.
 */

const LOCAL = path.join(process.cwd(), '.local-photos');

const hasBlob = () => Boolean(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN);
const hasLocal = () => process.env.NODE_ENV !== 'production';

export const hasPhotoStore = () => hasBlob() || hasLocal();

function localPath(key: string): string {
  const file = path.join(LOCAL, key);
  if (!file.startsWith(LOCAL + path.sep)) throw new Error('Bad photo key');
  return file;
}

export async function storePhoto(
  key: string,
  bytes: Buffer,
  contentType: 'image/jpeg' | 'image/webp' = 'image/jpeg',
): Promise<void> {
  if (hasBlob()) {
    // A short cache time, so a deleted photo doesn't linger on Vercel's network.
    await put(key, bytes, {
      access: 'private',
      contentType,
      cacheControlMaxAge: 60,
    });
    return;
  }
  if (!hasLocal()) throw new Error('No photo store is connected');
  await mkdir(path.dirname(localPath(key)), { recursive: true });
  await writeFile(localPath(key), bytes);
}

export async function readPhoto(key: string): Promise<Buffer | null> {
  if (hasBlob()) {
    const found = await get(key, { access: 'private', useCache: false });
    if (found?.statusCode !== 200) return null;
    return Buffer.from(await new Response(found.stream).arrayBuffer());
  }
  if (!hasLocal()) return null;
  return readFile(localPath(key)).catch(() => null);
}

/** Deletes files. One that has already gone is fine. */
export async function deletePhotoFiles(keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  if (hasBlob()) return del(keys);
  if (!hasLocal()) throw new Error('No photo store is connected');
  await Promise.all(keys.map((key) => rm(localPath(key), { force: true })));
}

/** Where a game keeps its cut-out photos. The names come from its pack. */
const spriteFolder = (gameId: string) => `sprites/${gameId}/`;

export const storeSprite = (gameId: string, file: string, bytes: Buffer) =>
  storePhoto(spriteFolder(gameId) + file, bytes, 'image/webp');

export const readSprite = (gameId: string, file: string) => readPhoto(spriteFolder(gameId) + file);

/** Deletes every cut-out a game has, except any in `keep`. */
export async function deleteSprites(gameId: string, keep: string[] = []): Promise<void> {
  const folder = spriteFolder(gameId);
  const kept = new Set(keep.map((file) => folder + file));
  let keys: string[] = [];
  if (hasBlob()) {
    let cursor: string | undefined;
    do {
      const page = await list({ prefix: folder, cursor });
      keys.push(...page.blobs.map((b) => b.pathname));
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
  } else if (hasLocal()) {
    keys = (await readdir(localPath(folder)).catch(() => [])).map((file) => folder + file);
  }
  await deletePhotoFiles(keys.filter((key) => !kept.has(key)));
}
