'use client';

import type { Pack, Story } from '@crewquest/pack-schema';
import Link from 'next/link';
import { useState } from 'react';
import { readStory, savedStory } from '@/lib/story/play';
import { Figure } from './Avatar';
import { Backdrop } from './Backdrop';

/** A game's front page, for a game with a story: play it, or just battle. */
export function ModeMenu({
  gameId,
  pack,
  story,
  onStory,
  onBattle,
}: {
  gameId: string;
  pack: Pack;
  story: Story;
  onStory: () => void;
  onBattle: () => void;
}) {
  const [saved] = useState(() => readStory(savedStory(gameId), pack));
  const progress =
    !saved || saved.moment.kind === 'opening'
      ? story.hook
      : saved.moment.kind === 'epilogue'
        ? 'You finished it! Play it again as someone else.'
        : `Carry on at stop ${saved.progress.stop + 1} of ${story.stops.length}`;
  return (
    <main className="flex min-h-dvh flex-col gap-4 px-2 pt-[max(0.375rem,env(safe-area-inset-top))] pb-6">
      <header>
        <Link href="/" className="gb-chip">
          ← Home
        </Link>
      </header>
      <div className="gb-screen relative isolate aspect-[10/9] overflow-hidden">
        <Backdrop scene={story.stops[0].scene} className="absolute inset-0 -z-10 h-full w-full" />
        <h1 className="gb-logo absolute inset-x-3 top-4 text-center text-[2.8rem]">
          {pack.meta.title}
        </h1>
        <div aria-hidden>
          {pack.cast.slice(0, 5).map((c, i) => (
            <div
              key={c.id}
              className="absolute bottom-0 w-[46%]"
              style={{ left: `${[-10, 8, 27, 46, 64][i]}%`, zIndex: [1, 0, 2, 0, 1][i] }}
            >
              <Figure member={c} className="block w-full" />
            </div>
          ))}
        </div>
      </div>
      <button type="button" onClick={onStory} className="gb-button gb-red py-3">
        <span className="block text-4xl leading-none uppercase">Story mode</span>
        <span className="mt-1 block text-lg leading-tight">{story.title}</span>
      </button>
      <p className="-mt-2 text-center text-lilac">{progress}</p>
      <button type="button" onClick={onBattle} className="gb-button gb-amber py-2.5">
        <span className="block text-3xl leading-none uppercase">Battle mode</span>
        <span className="block text-base">Pick 3 friends and take on the rest</span>
      </button>
    </main>
  );
}
