'use client';

import type { CastMember, SceneId } from '@crewquest/pack-schema';
import { useState } from 'react';
import { onStage, type Speech } from '@/lib/story/play';
import { Figure } from '../Avatar';
import { MessageBox } from '../MessageBox';
import { Place } from './Place';

/** A conversation, a line at a time. Tap anywhere to carry on. */
export function Talk({
  scene,
  lines,
  me,
  cast,
  behind,
  onDone,
}: {
  scene: SceneId;
  lines: Speech[];
  me: string;
  cast: ReadonlyMap<string, CastMember>;
  /** Who's in the background: everyone, for the end of the night, or just you, lit up. */
  behind?: 'everyone' | 'glow-up';
  onDone: () => void;
}) {
  const [at, setAt] = useState(0);
  const line = lines[at];
  const { left, right, talking } = onStage(lines, at);
  const go = () => (at + 1 < lines.length ? setAt(at + 1) : onDone());
  const nameOf = (s: Speech) => {
    const member = cast.get(s.who!)!;
    return s.ego ? member.name : s.who === me ? 'You' : member.friend;
  };
  return (
    <>
      <Place scene={scene} onTap={go}>
        <div className="absolute inset-0 bg-linear-to-t from-[#100820cc] to-transparent to-60%" />
        {behind === 'everyone' && <Everyone members={[...cast.values()]} dim={talking !== null} />}
        {behind === 'glow-up' && !talking && (
          <div className="gb-breathe absolute bottom-0 left-[5%] w-[90%]">
            <Figure member={cast.get(me)!} className="gb-glow-up block w-full" />
          </div>
        )}
        {(['left', 'right'] as const).map((side) => {
          const s = side === 'left' ? left : right;
          // In a crowd, whoever isn't talking goes back to their place in it.
          return (
            s &&
            (!behind || talking === side) && (
              <Speaker
                key={`${side} ${s.who} ${s.ego}`}
                member={cast.get(s.who!)!}
                side={side}
                ego={s.ego}
                talking={talking === side}
              />
            )
          );
        })}
        {lines.length > 1 && (
          <button
            type="button"
            className="gb-chip absolute top-2 right-2"
            onClick={(e) => {
              e.stopPropagation();
              onDone();
            }}
          >
            Skip
          </button>
        )}
      </Place>
      <div className="relative">
        {line.who !== null && (
          <p
            className={`gb-outlined absolute -top-4 z-10 rounded-lg border-3 border-ink px-3 text-lg leading-tight ${talking === 'right' ? 'right-4' : 'left-4'}`}
            style={{ background: cast.get(line.who)!.colour }}
          >
            {nameOf(line)}
          </p>
        )}
        <MessageBox
          key={at}
          text={line.text}
          size="h-[8.25rem] flex items-start pt-2.5"
          onTap={go}
        />
      </div>
    </>
  );
}

function Speaker({
  member,
  side,
  ego,
  talking,
}: {
  member: CastMember;
  side: 'left' | 'right';
  ego: boolean;
  talking: boolean;
}) {
  return (
    <div
      className={`gb-speaker absolute bottom-0 w-[82%] ${side === 'left' ? 'left-[-14%]' : 'right-[-14%]'} ${talking ? 'gb-talking z-10' : 'brightness-50'}`}
      style={{ '--from': side === 'left' ? '-60%' : '60%' } as React.CSSProperties}
    >
      <Figure
        member={member}
        className={`block w-full ${side === 'right' ? '-scale-x-100' : ''} ${ego ? 'gb-ego' : ''}`}
      />
    </div>
  );
}

function Everyone({ members, dim }: { members: CastMember[]; dim: boolean }) {
  const half = Math.ceil(members.length / 2);
  return (
    <div className={`transition-[filter] ${dim ? 'brightness-50' : ''}`}>
      {[members.slice(half), members.slice(0, half)].map((row, front) =>
        row.map((m, i) => (
          <div
            key={m.id}
            className="absolute w-[42%] -translate-x-1/2"
            style={{
              left: `${(100 * (i + 0.5 + (front ? 0 : 0.15))) / row.length}%`,
              bottom: front ? 0 : '19%',
            }}
          >
            <Figure member={m} className="block w-full" />
          </div>
        )),
      )}
    </div>
  );
}
