import { isQuarantined, photoReason, PHOTOS_MAX, type Friend, type Photo } from '@crewquest/db';
import { recheckPhotoAction, removePhotoAction, uploadPhotoAction } from '@/lib/studio-actions';
import { PhotoUpload } from './PhotoUpload';
import { PhotoStatus } from './Status';

/** A friend's photos in the studio, and the way to add more. */
export function FriendPhotos({
  gameId,
  friend,
  photos,
  uploads,
}: {
  gameId: string;
  friend: Friend;
  photos: Photo[];
  /** Whether photo storage and checks are set up. */
  uploads: boolean;
}) {
  if (friend.drawnOnly) return <p>We’ll draw {friend.displayName} without a photo.</p>;
  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-xl">Photos</h3>
      <p className="text-slate">
        Add 1 to {PHOTOS_MAX}, each with a clear view of their face and nobody else in it. Claude
        checks every photo.
      </p>
      {photos.length > 0 && (
        <ul className="flex flex-col gap-3">
          {photos.map((p) => (
            <li key={p.id} className="flex items-start gap-3">
              {p.check !== 'rejected' && (
                <img
                  src={`/studio/photos/${p.id}`}
                  alt={`${friend.displayName}, uploaded photo`}
                  className="gb-frame size-24 shrink-0 object-cover"
                />
              )}
              <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
                <PhotoStatus status={p.check} />
                {p.check === 'rejected' && <p>{photoReason(p)}</p>}
                {p.check === 'flagged' && (
                  <p>A person needs to look at this one. It can take up to 3 days.</p>
                )}
                <div className="flex flex-wrap gap-x-3">
                  {p.check === 'pending' && uploads && (
                    <form action={recheckPhotoAction.bind(null, gameId, p.id)}>
                      <button type="submit" className="gb-button">
                        Check again
                      </button>
                    </form>
                  )}
                  {!isQuarantined(p) && (
                    <form action={removePhotoAction.bind(null, gameId, p.id)}>
                      <button type="submit" className="gb-button gb-red">
                        Remove
                      </button>
                    </form>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      {!uploads && (
        <p>
          Photo uploads aren’t switched on yet. You can tick “Draw them instead of using a photo”
          below.
        </p>
      )}
      {uploads && photos.length < PHOTOS_MAX && (
        <PhotoUpload
          action={uploadPhotoAction.bind(null, gameId, friend.id)}
          friendName={friend.displayName}
        />
      )}
    </section>
  );
}
