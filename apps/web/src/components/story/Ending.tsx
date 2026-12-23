'use client';

import type { CastMember, Story } from '@crewquest/pack-schema';
import { useState } from 'react';
import { guideOf, type Save } from '@/lib/story/play';
import { Figure } from '../Avatar';
import { Backdrop } from '../Backdrop';
import { Spotlight, nameAt } from './Card';
import { Talk } from './Talk';

/** The last scene, then where everybody ends up, then the credits everyone will screenshot. */
export function Ending({
  story,
  save,
  cast,
  fill,
  box,
  onDone,
}: {
  story: Story;
  save: Save;
  cast: ReadonlyMap<string, CastMember>;
  fill: (text: string) => string;
  box: React.Ref<HTMLButtonElement>;
  onDone: () => void;
}) {
  /** 0 is the scene, then one for each of the crew, then the last page. */
  const [at, setAt] = useState(0);
  const crew = save.crew.map((c) => ({
    member: cast.get(c.id)!,
    name: nameAt(cast.get(c.id)!, c.level),
    epilogue: story.crew.find((s) => s.friend === c.id)!.epilogue,
  }));
  const next = () => setAt(at + 1);
  const line = (
    <div className="absolute inset-x-0 bottom-0 flex h-[62%] items-end justify-center">
      {crew.slice(0, 8).map(({ member }, i, all) => (
        <div
          key={member.id}
          className="shrink-0"
          style={{
            width: `${Math.min(40, 190 / all.length)}%`,
            margin: `0 ${all.length > 3 ? -5.5 : 0}% ${i % 2 ? 9 : 0}%`,
            zIndex: i % 2 ? 0 : 1,
          }}
        >
          <Figure member={member} className="gb-breathe block w-full" />
        </div>
      ))}
    </div>
  );
  if (at === 0) {
    return (
      <div className="gb-screen relative aspect-[10/11] overflow-hidden">
        <Backdrop scene="meadow" className="absolute inset-0 h-full w-full" />
        <div className="absolute inset-x-0 top-0 bottom-[7.4rem]">{line}</div>
        <Talk
          who={{ kind: 'person', person: guideOf(story, save.you) }}
          lines={story.ending}
          cast={cast}
          fill={fill}
          box={box}
          onDone={next}
        />{' '}
        {/* prettier-ignore */}
      </div>
    );
  }
  if (at <= crew.length) {
    const { member, name, epilogue } = crew[at - 1];
    return (
      <div className="flex flex-1 flex-col gap-3">
        <div className="gb-screen relative aspect-[10/9] overflow-hidden">
          <Spotlight member={member} className="gb-arrive" />
          <h2 className="gb-logo absolute inset-x-2 top-2 text-center text-[2.6rem]">{name}</h2>
        </div>
        <p className="gb-panel min-h-[6rem] text-lg leading-tight">{fill(epilogue)}</p>
        <button type="button" onClick={next} className="gb-button gb-red text-2xl">
          Next
        </button>
      </div>
    );
  }
  return (
    <div className="flex flex-1 flex-col gap-3">
      <div className="gb-screen relative aspect-[10/9] overflow-hidden">
        <Backdrop scene="festival" className="absolute inset-0 h-full w-full" />
        {line}
        <h2 className="gb-logo absolute inset-x-2 top-3 text-center text-6xl">The end</h2>
      </div>
      <p className="gb-panel text-center text-lg leading-tight">
        {save.you.name} and the crew finished {story.title}. {save.won} battles won,{' '}
        {save.lost === 0 ? 'none lost' : `${save.lost} lost`}.
      </p>
      <button type="button" onClick={onDone} className="gb-button gb-red text-2xl">
        Go home
      </button>
    </div>
  );
}
