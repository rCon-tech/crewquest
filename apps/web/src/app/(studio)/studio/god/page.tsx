import {
  db,
  endDeadRuns,
  everyGame,
  monthSpend,
  photoChecksMade,
  type OwnerGame,
  type Spent,
} from '@crewquest/db';
import Link from 'next/link';
import { GameStatus } from '@/components/studio/Status';
import { monthLimitUsd } from '@/lib/make/cost';
import { dollars } from '@/lib/make/progress';
import { requireOwner } from '@/lib/organiser';

/** Everyone's games and what each has cost. Only the owner can open it. */
export default async function GodModePage() {
  await requireOwner();
  await endDeadRuns(db());
  const games = await everyGame(db());
  const month = await monthSpend(db());
  const limit = monthLimitUsd();
  const checks = await photoChecksMade(db());

  const total = games.reduce((sum, g) => sum + g.totalUsd, 0);
  const kept = games.filter((g) => g.game);
  const ready = kept.filter((g) => g.game?.status === 'ready');
  const average = ready.reduce((sum, g) => sum + g.totalUsd, 0) / ready.length;
  const used = limit > 0 ? Math.min(100, (month / limit) * 100) : 100;

  return (
    <div className="flex flex-col gap-6 py-6">
      <h1 className="text-3xl">God Mode</h1>

      <section className="gb-panel flex flex-col gap-4">
        <div>
          <h2 className="text-slate">Claude this month</h2>
          <p>
            <span className="text-3xl">{dollars(month)}</span> of {dollars(limit)}
          </p>
          <div aria-hidden className="mt-2 h-3 overflow-hidden rounded-sm bg-mist">
            <div className="h-full rounded-r-sm bg-indigo" style={{ width: `${used}%` }} />
          </div>
        </div>
        <dl className="grid grid-cols-3 gap-3">
          <Figure name="All time" value={dollars(total)} />
          <Figure name="Ready to play" value={`${ready.length} of ${kept.length}`} />
          <Figure name="Average game" value={ready.length > 0 ? dollars(average) : '–'} />
        </dl>
        <p className="text-slate">
          Every go is counted, even ones that failed.
          {checks > 0 &&
            ` Photo checks aren’t: there ${checks === 1 ? 'has been 1' : `have been ${checks.toLocaleString('en-GB')}`}, and Claude charges for those too.`}
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-2xl">Every game</h2>
        {games.length === 0 && <p className="gb-panel">Nobody has started a game yet.</p>}
        <ul className="flex flex-col gap-3">
          {games.map((g) => (
            <GameRow key={g.id} row={g} />
          ))}
        </ul>
      </section>
    </div>
  );
}

function Figure({ name, value }: { name: string; value: string }) {
  return (
    <div className="flex flex-col justify-between">
      <dt className="text-sm text-slate">{name}</dt>
      <dd className="text-xl">{value}</dd>
    </div>
  );
}

function GameRow({ row }: { row: OwnerGame }) {
  const { game, maker, spent } = row;
  const started = row.startedAt.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Europe/Dublin',
  });
  return (
    <li className="gb-panel flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-xl break-words">{game?.title ?? 'Deleted game'}</h3>
          {game && (
            <p className="break-words text-slate">
              {game.groupName} · {game.friends} {game.friends === 1 ? 'friend' : 'friends'}
            </p>
          )}
        </div>
        {game && <GameStatus status={game.status} />}
      </div>
      <p className="break-words text-slate">
        {maker?.email ?? 'Maker unknown'}
        {maker?.guest && ' (invite link)'} · {started}
      </p>
      <dl>
        <Cost name="Game" spent={spent.game} />
        <Cost name="Story" spent={spent.story} />
        <Cost name="Reading a file" spent={spent.read} />
        <div className="flex items-baseline justify-between gap-3 border-t-2 border-mist pt-1 font-bold">
          <dt>Total</dt>
          <dd className="text-xl">{dollars(row.totalUsd)}</dd>
        </div>
      </dl>
      {row.running && (
        <p className="text-slate">
          Claude is working on this now, so it’s counted at the most it could cost.
        </p>
      )}
      {game?.status === 'ready' && (
        <Link href={`/play/${row.id}`} className="self-start text-indigo underline">
          Play it
        </Link>
      )}
    </li>
  );
}

/** One kind of thing Claude did for a game, left out if it never did. */
function Cost({ name, spent: { usd, goes, failed } }: { name: string; spent: Spent }) {
  if (goes === 0) return null;
  const tries = [goes > 1 && `${goes} goes`, failed > 0 && `${failed} failed`].filter(Boolean);
  return (
    <div className="flex justify-between gap-3">
      <dt>
        {name}
        {tries.length > 0 && <span className="text-slate"> ({tries.join(', ')})</span>}
      </dt>
      <dd>{dollars(usd)}</dd>
    </div>
  );
}
