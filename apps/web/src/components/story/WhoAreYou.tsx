'use client';

import type { Pack, Story } from '@crewquest/pack-schema';
import { useState } from 'react';
import { Avatar } from '../Avatar';
import { Place } from './Place';

/** The story's cover, and choosing who you'll play it as. */
export function WhoAreYou({
  pack,
  story,
  onPick,
}: {
  pack: Pack;
  story: Story;
  onPick: (id: string) => void;
}) {
  const [me, setMe] = useState<string | null>(null);
  const chosen = pack.cast.find((c) => c.id === me);
  return (
    <div className="flex flex-col gap-4">
      <div className="[&>.gb-screen]:aspect-[2/1]">
        <Place scene={story.stops[0].scene}>
          <div className="absolute inset-0 bg-[#100820]/45" />
          <h1 className="gb-logo absolute inset-x-3 top-1/2 -translate-y-1/2 text-center text-[2.6rem]">
            {story.title}
          </h1>
        </Place>
      </div>
      <p className="text-center">{story.hook}</p>
      <h2 className="text-center text-2xl text-gold">Who are you tonight?</h2>
      <ul className="grid grid-cols-4 gap-2">
        {pack.cast.map((c) => (
          <li key={c.id}>
            <button
              type="button"
              aria-pressed={me === c.id}
              onClick={() => setMe(c.id)}
              className={`gb-pick relative block w-full ${me === c.id ? 'gb-picked' : ''}`}
            >
              <Avatar member={c} size="fill" />
              <span className="gb-outlined absolute inset-x-1 bottom-0.5 truncate text-center text-base leading-tight">
                {c.friend}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        disabled={!me}
        onClick={() => me && onPick(me)}
        className="gb-button gb-red text-2xl"
      >
        {chosen ? `Play as ${chosen.friend}` : 'Pick yourself'}
      </button>
    </div>
  );
}
