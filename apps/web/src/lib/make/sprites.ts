import { randomUUID } from 'node:crypto';
import { cutOut } from '../cutout';
import { readPhoto, storeSprite } from '../photo-store';
import { MakeError } from './claude';
import type { Seen } from './looks';

/**
 * Cuts each friend out of their best photo and stores it. Gives file names in the friends' order,
 * and null for a friend with no photos, who is drawn instead.
 */
export async function cutSprites(
  gameId: string,
  seen: Pick<Seen, 'pictures'>[],
): Promise<(string | null)[]> {
  const files: (string | null)[] = [];
  // One at a time: each already uses every core it can get.
  for (const { pictures } of seen) {
    let file: string | null = null;
    for (const { photo, head } of pictures) {
      const bytes = await readPhoto(photo.storageKey);
      if (!bytes) throw new MakeError('We couldn’t open one of the photos. Please try again.');
      const sprite = await cutOut(bytes, head);
      if (!sprite) continue;
      // Unguessable, and new each time, so a phone never shows an old photo from its cache.
      file = `${randomUUID()}.webp`;
      await storeSprite(gameId, file, sprite);
      break;
    }
    if (!file && pictures.length > 0) console.error('Nobody could be cut out', gameId);
    files.push(file);
  }
  return files;
}
