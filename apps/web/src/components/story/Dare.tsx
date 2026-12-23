'use client';

import type { CastMember, Stop } from '@crewquest/pack-schema';
import { useState } from 'react';
import { Figure } from '../Avatar';
import { MessageBox } from '../MessageBox';
import { Place } from './Place';

/** The boss says something, and you choose what to say back. */
export function Dare({
  stop,
  boss,
  onAnswer,
}: {
  stop: Stop;
  boss: CastMember;
  onAnswer: (index: number) => void;
}) {
  // The right answer mustn't always be in the place the writer put it.
  const [order] = useState(() => [0, 1, 2].sort(() => Math.random() - 0.5));
  return (
    <>
      <Place scene={stop.scene}>
        <div className="absolute inset-0 bg-linear-to-t from-[#100820cc] to-transparent to-60%" />
        <div className="gb-talking absolute bottom-0 left-[5%] w-[90%]">
          <Figure member={boss} className="gb-ego block w-full -scale-x-100" />
        </div>
      </Place>
      <div className="relative">
        <p
          className="gb-outlined absolute -top-4 right-4 z-10 rounded-lg border-3 border-ink px-3 text-lg leading-tight"
          style={{ background: boss.colour }}
        >
          {boss.name}
        </p>
        <MessageBox text={stop.boss.dare} size="h-[6.5rem] flex items-start pt-2.5" />
      </div>
      <div className="flex flex-col gap-1" role="group" aria-label="What do you say?">
        {order.map((i) => (
          <button
            key={i}
            type="button"
            onClick={() => onAnswer(i)}
            className="gb-button py-1.5 text-lg leading-tight"
          >
            {stop.boss.replies[i].text}
          </button>
        ))}
      </div>
    </>
  );
}
