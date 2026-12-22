import { db, friendPhotos } from '@crewquest/db';
import { findInvited } from '@/lib/friend-link';
import { photoResponse } from '@/lib/photos';

/** A friend's view of the photos that would be used for them. */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ token: string; photoId: string }> },
) {
  const { token, photoId } = await params;
  const invited = await findInvited(token);
  const photos = invited ? await friendPhotos(db(), invited.friend.id) : [];
  return photoResponse(photos.find((p) => p.id === photoId && p.check === 'passed') ?? null);
}
