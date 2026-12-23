import {
  addPhoto,
  db,
  forgetPhotos,
  isQuarantined,
  photoFileDeleted,
  savePhotoVerdict,
  usePhotoCheck,
  type AddPhotoResult,
  type Photo,
} from '@crewquest/db';
import { randomUUID } from 'node:crypto';
import { checkPhoto, hasPhotoChecks } from './photo-check';
import { cleanPhoto } from './photo-image';
import { deletePhotoFiles, hasPhotoStore, readPhoto, storePhoto } from './photo-store';

/** Keeps photo files and their database rows in step. Callers decide who may do what. */

/**
 * The settings this deployment is running without, by name only. Photos can't be taken until both
 * are there. Vercel gives a deployment the settings that existed when it was built.
 */
export const missingPhotoSettings = (): string[] => [
  ...(hasPhotoStore() ? [] : ['BLOB_STORE_ID']),
  ...(hasPhotoChecks() ? [] : ['ANTHROPIC_API_KEY']),
];

export const photosReady = () => missingPhotoSettings().length === 0;

const REFUSED: Record<Exclude<AddPhotoResult, { ok: true }>['why'], string> = {
  full: 'That’s as many photos as we need for one friend.',
  drawn: 'This friend is being drawn without a photo.',
  not_found: 'This friend can’t be changed right now. Refresh the page to see where things are.',
};

const NO_CHECKS = 'You’ve added as many photos as we can check. Use the ones you have.';

/** Stores and checks one upload. Returns what to tell the organiser if it wasn't taken. */
export async function takePhoto(
  organiserId: string,
  gameId: string,
  friendId: string,
  upload: Buffer,
): Promise<string | undefined> {
  const clean = await cleanPhoto(upload);
  if (!clean.ok) return clean.error;
  if (!(await usePhotoCheck(db(), organiserId))) return NO_CHECKS;
  const key = `photos/${randomUUID()}.jpg`;
  await storePhoto(key, clean.bytes);
  let added: AddPhotoResult;
  try {
    added = await addPhoto(db(), organiserId, gameId, friendId, key);
  } catch (error) {
    await deletePhotoFiles([key]);
    throw error;
  }
  if (!added.ok) {
    await deletePhotoFiles([key]);
    return REFUSED[added.why];
  }
  await runCheck(added.photo, clean.bytes);
}

/** Checks a photo whose first check didn't finish. */
export async function recheckPhoto(photo: Photo): Promise<void> {
  if (photo.check !== 'pending') return;
  const bytes = await readPhoto(photo.storageKey);
  if (bytes) await runCheck(photo, bytes);
}

/** If the check can't be done the photo stays unchecked, which blocks everything that needs it. */
async function runCheck(photo: Photo, bytes: Buffer): Promise<void> {
  try {
    const verdict = await checkPhoto(bytes);
    const saved = await savePhotoVerdict(db(), photo.id, verdict);
    if (saved && verdict.check === 'rejected' && !verdict.quarantine) {
      await deleteRejectedFile(photo);
    }
  } catch (error) {
    console.error('Photo check failed', photo.id, error);
  }
}

/** A refused photo isn't kept, only the reason for it. */
export async function deleteRejectedFile(photo: Photo): Promise<void> {
  await deletePhotoFiles([photo.storageKey]);
  await photoFileDeleted(db(), photo.id);
}

/**
 * Deletes photos for good, except quarantined ones. Files go first: if that fails, the rows still
 * say what is left to delete.
 */
export async function deletePhotos(photos: Photo[]): Promise<void> {
  const going = photos.filter((p) => !isQuarantined(p));
  await deletePhotoFiles(going.map((p) => p.storageKey).filter(Boolean));
  await forgetPhotos(
    db(),
    going.map((p) => p.id),
  );
}

/** A photo as a response that nothing may keep a copy of. */
export async function photoResponse(photo: Photo | null): Promise<Response> {
  const bytes =
    photo?.storageKey && photo.check !== 'rejected' ? await readPhoto(photo.storageKey) : null;
  if (!bytes) return new Response('Not found', { status: 404 });
  return new Response(new Uint8Array(bytes), {
    headers: {
      'Content-Type': 'image/jpeg',
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
