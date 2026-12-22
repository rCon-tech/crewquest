import type { Friend, Photo } from '@crewquest/db';

/** What tapping a friend's row is for right now, so their photos and link aren't hidden inside. */
export function nextStep(
  friend: Pick<Friend, 'consentStatus' | 'drawnOnly'>,
  photos: Pick<Photo, 'check'>[],
  uploads: boolean,
): string {
  if (friend.consentStatus === 'declined' || friend.consentStatus === 'withdrawn') {
    return 'Tap to remove';
  }
  if (!friend.drawnOnly) {
    if (photos.length === 0) return uploads ? 'Tap to add photos' : 'Tap to choose their look';
    if (photos.some((p) => p.check === 'rejected')) return 'Tap to replace a photo';
    if (photos.some((p) => p.check !== 'passed')) return 'Tap to see their photo check';
  }
  return friend.consentStatus === 'approved' ? 'Tap to see or change' : 'Tap to get their link';
}
