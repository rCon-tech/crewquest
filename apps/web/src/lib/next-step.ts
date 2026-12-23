import type { Friend, Photo } from '@crewquest/db';

/** What tapping a friend's row is for right now, so adding photos isn't hidden inside. */
export function nextStep(
  friend: Pick<Friend, 'drawnOnly'>,
  photos: Pick<Photo, 'check'>[],
  uploads: boolean,
): string {
  if (!friend.drawnOnly) {
    if (photos.length === 0) return uploads ? 'Tap to add photos' : 'Tap to choose their look';
    if (photos.some((p) => p.check === 'rejected')) return 'Tap to replace a photo';
    if (photos.some((p) => p.check !== 'passed')) return 'Tap to see their photo check';
  }
  return 'Tap to see or change';
}
