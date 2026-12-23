'use client';

import type { CastMember, Line } from '@crewquest/pack-schema';
import { useState } from 'react';
import type { Speaker } from '@/lib/story/play';
import { Figure } from '../Avatar';
import { MessageBox } from '../MessageBox';
import { Drawn } from './Drawn';

/** Somebody talking, over the bottom of the screen. */
export function Talk({
  who,
  lines,
  cast,
  fill,
  box,
  onDone,
}: {
  who: Speaker;
  lines: Line[];
  cast: ReadonlyMap<string, CastMember>;
  fill: (text: string) => string;
  /** The dialogue box, for the A button. */
  box: React.Ref<HTMLButtonElement>;
  onDone: () => void;
}) {
  const [at, setAt] = useState(0);
  const line = lines[at];
  const talking = line.by === 'them';
  const next = () => (at + 1 < lines.length ? setAt(at + 1) : onDone());
  const friend = who?.kind === 'friend' ? cast.get(who.friend) : null;
  const phone = who?.kind === 'person' && who.phone;
  return (
    <div className="absolute inset-0 flex flex-col justify-end">
      <div className="relative min-h-0 flex-1">
        {who && (
          <div
            className={`gb-speaker absolute right-1 bottom-0 ${who.kind === 'person' ? 'w-[52%]' : 'w-[42%]'} ${talking ? '' : 'brightness-75'} ${phone ? 'gb-phone' : ''}`}
          >
            {who.kind === 'person' ? (
              <Drawn look={who.person.look} className="w-full" />
            ) : (
              <Figure member={friend!} className="block w-full" />
            )}
          </div>
        )}
        {who && talking && (
          <p className="gb-frame absolute bottom-0 left-2 max-w-[56%] px-2 text-lg leading-tight">
            {who.kind === 'person' ? who.person.name : friend!.name}
            {phone && <span className="text-slate"> (on the phone)</span>}
          </p>
        )}
      </div>
      <MessageBox key={at} ref={box} text={fill(line.text)} size="h-[7.4rem]" onTap={next} />
    </div>
  );
}
