import { db, isQuarantined, photosToReview } from '@crewquest/db';
import { requireReviewer } from '@/lib/organiser';
import { decidePhotoAction } from '@/lib/studio-actions';

/** Photos Claude wasn't sure about, for a person to decide. */
export default async function ReviewPage() {
  await requireReviewer();
  const items = await photosToReview(db());
  return (
    <div className="flex flex-col gap-6 py-6">
      <h1 className="text-3xl">Photos to review</h1>
      <p>Approve a photo only if you’re sure it fits the content policy. If in doubt, reject it.</p>
      {items.length === 0 && <p className="gb-panel">Nothing to review.</p>}
      <ul className="flex flex-col gap-3">
        {items.map(({ flagId, photo, reason, groupName, createdAt }) => (
          <li key={flagId} className="gb-panel flex flex-col gap-3">
            <p className="text-slate">
              {groupName} ·{' '}
              {createdAt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
            </p>
            {isQuarantined(photo) ? (
              <>
                <h2 className="text-xl">Urgent: possible child abuse image</h2>
                <p>
                  We’ve locked this photo and frozen its game. Don’t try to open, copy or delete it.
                  Report it today to the{' '}
                  <a href="https://report.iwf.org.uk" className="underline">
                    Internet Watch Foundation
                  </a>
                  , or call the police on 101 if you think a child is at risk, and 999 in an
                  emergency. Photo reference: <span className="break-all">{photo.id}</span>
                </p>
              </>
            ) : (
              <>
                <img
                  src={`/studio/review/${photo.id}`}
                  alt="Flagged upload"
                  className="gb-frame max-h-96 object-contain"
                />
                <p>{reason}</p>
                <div className="flex gap-3">
                  <form action={decidePhotoAction.bind(null, photo.id, true)}>
                    <button type="submit" className="gb-button gb-green">
                      Approve
                    </button>
                  </form>
                  <form action={decidePhotoAction.bind(null, photo.id, false)}>
                    <button type="submit" className="gb-button gb-red">
                      Reject
                    </button>
                  </form>
                </div>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
