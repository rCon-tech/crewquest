import { db, flaggedPhoto } from '@crewquest/db';
import { requireReviewer } from '@/lib/organiser';
import { photoResponse } from '@/lib/photos';
import { isUuid } from '@/lib/uuid';

/** A reviewer's view of a flagged photo. Quarantined ones aren't found. */
export async function GET(_req: Request, { params }: { params: Promise<{ photoId: string }> }) {
  await requireReviewer();
  const { photoId } = await params;
  return photoResponse(isUuid(photoId) ? await flaggedPhoto(db(), photoId) : null);
}
