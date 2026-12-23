import { friendsAt, type CastMember, type Pack, type Story } from '@crewquest/pack-schema';
import { crewOf, type Progress } from '@/lib/story/play';
import { Avatar } from '../Avatar';
import { Thing } from './Thing';

/** The night so far: a stamp for each stop you've finished, who's back, and where's next. */
export function NightCard({
  pack,
  story,
  progress,
  finished = false,
  onGo,
}: {
  pack: Pack;
  story: Story;
  progress: Progress;
  /** Whether the stop you're on has just been stamped. */
  finished?: boolean;
  onGo: () => void;
}) {
  const crew = crewOf(story, progress);
  const now = finished ? progress.stop + 1 : progress.stop;
  const next = story.stops[now];
  const byId = new Map<string, CastMember>(pack.cast.map((c) => [c.id, c]));
  const missing = pack.cast.filter((c) => !crew.includes(c.id));
  return (
    <div className="flex flex-col gap-3">
      <section className="gb-panel">
        <h2 className="text-center text-2xl leading-none">{story.title}</h2>
        <ol className="mt-3 flex flex-col gap-2">
          {story.stops.map((stop, i) => {
            const done = i < now;
            const here = i === now;
            const fresh = finished && i === progress.stop;
            return (
              <li
                key={i}
                aria-current={here ? 'step' : undefined}
                className={`flex items-center gap-3 rounded-lg border-2 px-2 py-1 ${here ? 'border-ink bg-gold' : 'border-dashed border-[#b8b8d0]'}`}
              >
                <span
                  className={`relative flex size-12 shrink-0 items-center justify-center rounded-full border-3 ${done ? 'border-ember bg-[#ffe8e0]' : 'border-dashed border-slate/50 text-slate'}`}
                >
                  {done ? (
                    <Thing
                      icon={stop.stamp.icon}
                      className={`size-7 ${fresh ? 'gb-stamp' : '-rotate-12'}`}
                    />
                  ) : (
                    i + 1
                  )}
                </span>
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="block truncate text-lg">
                    {done || here ? stop.name : 'Not yet known'}
                  </span>
                  {done && <span className="block text-sm text-ember">{stop.stamp.name}</span>}
                  {here && <span className="block text-sm">Next stop</span>}
                </span>
                {done && (
                  <span className="flex -space-x-2">
                    {friendsAt(stop).map((id) => (
                      <Avatar key={id} member={byId.get(id)!} size={34} />
                    ))}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </section>
      <section aria-label="Your crew" className="flex flex-wrap items-center justify-center gap-1">
        {crew.map((id) => (
          <Avatar key={id} member={byId.get(id)!} size={42} />
        ))}
        {missing.map((c) => (
          <span
            key={c.id}
            title={`${c.friend} is still missing`}
            className="flex size-[42px] items-center justify-center rounded-xl border-3 border-dashed border-[#6a5cc0] text-xl text-[#8a7cd8]"
          >
            <span className="sr-only">{c.friend} is still missing</span>
            <span aria-hidden>?</span>
          </span>
        ))}
      </section>
      <button type="button" onClick={onGo} className="gb-button gb-red text-2xl">
        {next ? `Go to ${next.name}` : 'Carry on'}
      </button>
    </div>
  );
}
