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
        <h1 className="text-3xl font-black">Your games</h1>
        <Link href="/studio/new" className="rounded-full bg-glow px-5 py-2.5 font-black text-ink">
          New game
        </Link>
      </div>
      {games.length === 0 ? (
        <p className="rounded-3xl border border-line bg-panel p-6 text-white/75">
          Nothing here yet. Start a game, then add 4 to 12 friends to it.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {games.map((g) => (
            <li key={g.id}>
              <Link
                href={`/studio/games/${g.id}`}
                className="flex items-center justify-between gap-3 rounded-3xl border border-line bg-panel p-4 hover:border-white/40"
              >
                <span className="min-w-0">
                  <span className="block truncate text-lg font-black">{g.title}</span>
                  <span className="block truncate text-sm text-white/60">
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
