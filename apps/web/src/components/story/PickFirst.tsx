'use client';

import { START_LEVEL } from '@crewquest/engine';
import type { CastMember } from '@crewquest/pack-schema';
import { useState } from 'react';
import { Avatar } from '../Avatar';
import { About, Spotlight } from './Card';

/** Your first character, out of everyone. */
export function PickFirst({
  cast,
  onPick,
}: {
  cast: readonly CastMember[];
  onPick: (id: string) => void;
}) {
  const [at, setAt] = useState(0);
  const member = cast[at];
  const turn = (by: number) => setAt((at + by + cast.length) % cast.length);
  const arrow = 'gb-button absolute top-[40%] z-10 mb-0 px-3 py-1 text-2xl';
  return (
    <div className="flex flex-1 flex-col gap-3">
      <div className="gb-screen relative aspect-[10/9] overflow-hidden">
        <Spotlight member={member} className="gb-arrive" />
        <h2 className="gb-logo absolute inset-x-2 top-2 text-center text-[2.6rem]">
          {member.name}
        </h2>
        <button
          type="button"
          onClick={() => turn(-1)}
          aria-label="Previous"
          className={`${arrow} left-2`}
        >
          ‹
        </button>
        <button
          type="button"
          onClick={() => turn(1)}
          aria-label="Next"
          className={`${arrow} right-2`}
        >
          ›
        </button>
      </div>
      <div className="flex justify-center gap-1.5">
        {cast.map((c, i) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setAt(i)}
            aria-label={c.name}
            aria-pressed={i === at}
            className={`gb-pick min-w-0 flex-1 max-w-14 ${i === at ? 'gb-picked' : ''}`}
          >
            <Avatar member={c} size="fill" />
          </button>
        ))}
      </div>
      <div className="gb-panel min-h-[11.5rem]">
        <About member={member} />
      </div>
      <button type="button" onClick={() => onPick(member.id)} className="gb-button gb-red text-2xl">
        Pick {member.name} <span className="text-lg">Lv{START_LEVEL}</span>
      </button>
    </div>
  );
}
