'use client';

import type { Person } from '@crewquest/pack-schema';
import type { Design } from '@/lib/art/design';
import { useEffect, useRef } from 'react';
import { Drawn } from './Drawn';

const SHOW_MS = 2100;

/** You against somebody, just before the battle. Tap to get on with it. */
export function Versus({
  you,
  name,
  them,
  onDone,
}: {
  you: Design;
  name: string;
  them: Person;
  onDone: () => void;
}) {
  // prettier-ignore
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    const timer = setTimeout(() => done.current(), SHOW_MS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <button type="button" onClick={onDone} className="gb-versus absolute inset-0 overflow-hidden">
      <span className="gb-from-right absolute inset-x-0 top-[6%] flex h-[42%] items-end justify-end bg-linear-to-r from-[#7c1c38] to-[#f05c50]">
        <span className="gb-outlined absolute bottom-2 left-3 w-[56%] text-left leading-none">
          <span className="block text-3xl">{them.name}</span>
          <span className="mt-1 block text-lg leading-tight">{them.role}</span>
        </span>
        <Drawn look={them.look} className="h-[118%] w-auto" />
      </span>
      <span className="gb-from-left absolute inset-x-0 bottom-[6%] flex h-[42%] items-end bg-linear-to-l from-[#1c2c74] to-[#4c94f0]">
        <Drawn look={you} className="h-[118%] w-auto -scale-x-100" />
        <span className="gb-outlined absolute right-3 bottom-2 text-3xl leading-none">{name}</span>
      </span>
      <span className="gb-result absolute inset-x-0 top-1/2 -translate-y-1/2 text-center">VS</span>
    </button>
  );
}
