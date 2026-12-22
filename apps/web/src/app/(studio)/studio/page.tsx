import { db, listGames } from '@crewquest/db';
import Link from 'next/link';
import { GameStatus } from '@/components/studio/Status';
import { requireOrganiser } from '@/lib/organiser';

export default async function StudioPage() {
  const organiser = await requireOrganiser();
  const games = await listGames(db(), organiser.id);
  return (
    <>
      <div className="my-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-base">Your games</h1>
        <Link href="/studio/new" className="gb-button gb-button-primary">
          New game
        </Link>
      </div>
      {games.length === 0 ? (
        <p className="gb-panel">Nothing here yet. Start a game, then add 4 to 12 friends to it.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {games.map((g) => (
            <li key={g.id}>
              <Link
                href={`/studio/games/${g.id}`}
                className="gb-panel gb-menu-item flex flex-wrap items-center gap-3"
              >
                <span aria-hidden className="gb-cursor max-sm:hidden" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-display text-xs leading-normal">
                    {g.title}
                  </span>
                  <span className="block truncate text-fern">
                    {g.groupName} · {g.friends} {g.friends === 1 ? 'friend' : 'friends'}
                  </span>
                </span>
                <GameStatus status={g.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
