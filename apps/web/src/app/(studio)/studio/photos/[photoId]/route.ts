import { db, ownPhoto } from '@crewquest/db';
import { requireOrganiser } from '@/lib/organiser';
import { photoResponse } from '@/lib/photos';
import { isUuid } from '@/lib/uuid';

/** An organiser's view of a photo they uploaded. */
export async function GET(_req: Request, { params }: { params: Promise<{ photoId: string }> }) {
  const organiser = await requireOrganiser();
  const { photoId } = await params;
  return photoResponse(isUuid(photoId) ? await ownPhoto(db(), organiser.id, photoId) : null);
}
