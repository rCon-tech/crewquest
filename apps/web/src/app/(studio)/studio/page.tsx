import { db, listGames, mayCreateGame, photosToReview } from '@crewquest/db';
import Link from 'next/link';
import { GameStatus } from '@/components/studio/Status';
import { isOwner, isReviewer, requireOrganiser } from '@/lib/organiser';

export default async function StudioPage() {
  const organiser = await requireOrganiser();
  const games = await listGames(db(), organiser.id);
  const mayCreate = await mayCreateGame(db(), organiser.id);
  const reviewer = isReviewer(organiser);
  const toReview = reviewer ? (await photosToReview(db())).length : 0;
  return (
    <>
      <div className="my-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl">Your games</h1>
        {mayCreate && (
          <Link href="/studio/new" className="gb-button gb-green">
            New game
          </Link>
        )}
      </div>
      {toReview > 0 && (
        <Link href="/studio/review" className="gb-button gb-amber mb-6 block">
          {toReview} {toReview === 1 ? 'photo' : 'photos'} to review
        </Link>
      )}
      {games.length === 0 ? (
        <p className="gb-panel">
          {mayCreate
            ? 'Nothing here yet. Start a game, then add 4 to 12 friends to it.'
            : 'Your invite was for one game, and you’ve made and deleted it.'}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {games.map((g) => (
            <li key={g.id}>
              <Link
                href={`/studio/games/${g.id}`}
                className="gb-panel gb-menu-item flex flex-wrap items-center gap-3"
              >
                <span aria-hidden className="gb-cursor" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xl leading-tight font-bold">{g.title}</span>
                  <span className="block truncate text-slate">
                    {g.groupName} · {g.friends} {g.friends === 1 ? 'friend' : 'friends'}
                  </span>
                </span>
                <GameStatus status={g.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {reviewer && (
        <Link href="/studio/invites" className="gb-button gb-blue mt-6 block text-center">
          Invite people
        </Link>
      )}
      {isOwner(organiser) && (
        <Link href="/studio/god" className="gb-button gb-violet mt-4 block text-center">
          God Mode
        </Link>
      )}
    </>
  );
}
