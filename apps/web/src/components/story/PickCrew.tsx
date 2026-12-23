'use client';

import { TEAM_SIZE } from '@crewquest/engine';
import type { CastMember } from '@crewquest/pack-schema';
import { useState } from 'react';
import { Avatar } from '../Avatar';
import { TypeBadge } from '../TypeBadge';

/** Who battles for you. You always do, and you go first unless you say otherwise. */
export function PickCrew({
  crew,
  foes,
  last,
  losses,
  rattled,
  onFight,
  onBack,
}: {
  crew: CastMember[];
  foes: CastMember[];
  /** Who you picked before. */
  last: string[];
  losses: number;
  rattled: boolean;
  onFight: (team: string[]) => void;
  onBack: () => void;
}) {
  const size = Math.min(TEAM_SIZE, crew.length);
  const [picked, setPicked] = useState<string[]>(() => {
    const keep = last.filter((id) => crew.some((c) => c.id === id));
    return [...new Set([...keep, ...crew.map((c) => c.id)])].slice(0, size);
  });
  const tap = (id: string) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id].slice(-size)));
  return (
    <div className="flex flex-col gap-3">
      {losses > 0 && (
        <p className="gb-panel">
          So close! That took it out of them too, so they’re weaker this time.
        </p>
      )}
      <section className="gb-hud rounded-xl p-3">
        <h2 className="text-center text-xl text-gold">You’re up against</h2>
        <ul className="mt-2 flex justify-center gap-3">
          {foes.map((c, i) => (
            <li key={c.id} className="flex w-28 flex-col items-center gap-1 text-center">
              <Avatar member={c} size={i === 0 ? 84 : 68} />
              <span className="text-sm leading-none">{c.name}</span>
              <span className="flex flex-wrap justify-center gap-1">
                {c.types.map((t) => (
                  <TypeBadge key={t} type={t} />
                ))}
              </span>
              {i === 0 && rattled && (
                <span className="gb-outlined rounded-sm border border-ink bg-[#8a3cc8] px-1.5 text-sm">
                  flustered
                </span>
              )}
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2 className="mb-2 text-center text-xl">
          {crew.length > size ? `Pick ${size}. The first one goes first.` : 'Your crew'}
        </h2>
        <ul className="flex flex-wrap justify-center gap-2">
          {crew.map((c) => {
            const order = picked.indexOf(c.id);
            return (
              <li key={c.id} className="w-[calc(25%-0.375rem)]">
                <button
                  type="button"
                  aria-pressed={order >= 0}
                  onClick={() => tap(c.id)}
                  className={`gb-pick relative block w-full ${order >= 0 ? 'gb-picked' : ''}`}
                >
                  <Avatar member={c} size="fill" />
                  <span className="gb-outlined absolute inset-x-1 bottom-0.5 truncate text-center text-base leading-tight">
                    {c.friend}
                  </span>
                  {order >= 0 && (
                    <span className="gb-outlined absolute -top-1.5 -right-1.5 flex size-7 items-center justify-center rounded-full border-2 border-ink bg-ember">
                      {order + 1}
                    </span>
                  )}
                </button>
                <span className="mt-1.5 flex flex-wrap justify-center gap-0.5">
                  {c.types.map((t) => (
                    <TypeBadge key={t} type={t} />
                  ))}
                </span>
              </li>
            );
          })}
        </ul>
      </section>
      <button
        type="button"
        disabled={picked.length !== size}
        onClick={() => onFight(picked)}
        className="gb-button gb-red text-2xl uppercase"
      >
        {picked.length === size ? 'Battle!' : `Pick ${size - picked.length} more`}
      </button>
      <button type="button" onClick={onBack} className="gb-chip self-center">
        Look around first
      </button>
    </div>
  );
}
