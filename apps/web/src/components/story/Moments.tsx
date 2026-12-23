'use client';

import type { CrewMember } from '@crewquest/engine';
import type { CastMember, Story } from '@crewquest/pack-schema';
import { useEffect, useState } from 'react';
import { glowUps } from '@/lib/story/play';
import { Avatar } from '../Avatar';
import { About, nameAt, Spotlight } from './Card';
import { Thing } from './Thing';

const Next = ({ onClick, children = 'Carry on' }: { onClick: () => void; children?: string }) => (
  <button type="button" onClick={onClick} className="gb-button gb-red text-2xl">
    {children}
  </button>
);

/** Somebody new in the crew. */
export function Joined({
  member,
  says,
  onDone,
}: {
  member: CastMember;
  says: string;
  onDone: () => void;
}) {
  // prettier-ignore
  return (
    <div className="flex flex-1 flex-col gap-3">
      <div className="gb-screen relative aspect-[10/9] overflow-hidden">
        <Spotlight member={member} className="gb-arrive" />
        <h2 className="gb-logo absolute inset-x-2 top-2 text-center text-[2.6rem]">
          {member.name}
        </h2>
        <p className="gb-hud absolute inset-x-0 bottom-0 py-0.5 text-center text-xl">
          joined your crew!
        </p>
      </div>
      <div className="gb-panel">
        <p className="mb-2 text-lg leading-tight">“{says}”</p>
        <About member={member} />
      </div>
      <Next onClick={onDone} />
    </div>
  );
}

/** Everyone's new levels after a win, and anyone who's become more than they were. */
export function Levels({
  cast,
  before,
  after,
  onDone,
}: {
  cast: ReadonlyMap<string, CastMember>;
  before: CrewMember[];
  after: CrewMember[];
  onDone: () => void;
}) {
  const changed = glowUps(before, after);
  const [at, setAt] = useState(-1);
  const next = () => (at + 1 < changed.length ? setAt(at + 1) : onDone());
  if (at >= 0) {
    const member = cast.get(changed[at].id)!;
    return (
      <div key={at} className="flex flex-1 flex-col gap-3">
        <p className="text-center text-xl">{member.name} is having a moment…</p>
        <div className="gb-screen relative aspect-[10/9] overflow-hidden">
          <Spotlight member={member} className="gb-glow-up gb-changing" />
          <h2 className="gb-logo gb-late absolute inset-x-2 top-2 text-center text-[2.6rem]">
            {member.glowUp.name}
          </h2>
        </div>
        <div className="gb-panel gb-late">
          <p className="text-lg leading-tight">
            {member.name} is now {member.glowUp.name}! {member.glowUp.bio}
          </p>
        </div>
        <Next onClick={next} />
      </div>
    );
  }
  return (
    <div className="flex flex-1 flex-col gap-3">
      <h2 className="gb-logo py-2 text-center text-5xl">Level up!</h2>
      <ul className="gb-panel flex flex-col gap-2">
        {before.map((b, i) => (
          <li key={b.id} className="flex items-center gap-2">
            <Avatar member={cast.get(b.id)!} size={48} />
            <div className="min-w-0 flex-1">
              <p className="flex justify-between gap-2 leading-tight">
                <span className="truncate">{nameAt(cast.get(b.id)!, b.level)}</span>
                <span className="shrink-0 tabular-nums">
                  Lv{Math.floor(b.level)}
                  {Math.floor(after[i].level) > Math.floor(b.level) && (
                    <span className="text-[#1c7840]"> ▸ Lv{Math.floor(after[i].level)}</span>
                  )}
                </span>
              </p>
              <LevelBar from={b.level} to={after[i].level} />
            </div>
          </li>
        ))}
      </ul>
      <Next onClick={next} />
    </div>
  );
}

/** How far into a level someone is. It fills up from where it was. */
export function LevelBar({ from, to }: { from?: number; to: number }) {
  const start = from === undefined || Math.floor(from) < Math.floor(to) ? 0 : from % 1;
  const [share, setShare] = useState(from === undefined ? to % 1 : start);
  useEffect(() => {
    const timer = setTimeout(() => setShare(to % 1), 250);
    return () => clearTimeout(timer);
  }, [to]);
  return (
    <span className="mt-0.5 block h-2 border border-ink bg-[#c0c8e0]">
      <span
        className="block h-full bg-[#3c94f0] transition-[width] duration-700"
        style={{ width: `${share * 100}%` }}
      />
    </span>
  );
}

/** What the leader of a town hands over. */
export function Prize({ story, town, onDone }: { story: Story; town: number; onDone: () => void }) {
  const { prize, leader } = story.towns[town];
  return (
    <div className="flex flex-1 flex-col gap-3">
      <div className="gb-screen gb-rays relative flex aspect-[10/9] items-center justify-center overflow-hidden">
        <Thing icon={prize.icon} className="gb-stamp w-[46%]" />
      </div>
      <p className="gb-panel text-center text-xl leading-tight">
        {leader.name} hands over the {prize.name}!
      </p>
      <Prizes story={story} has={(i) => i <= town} />
      <Next onClick={onDone} />
    </div>
  );
}

/** Everything there is to win, with what you haven't got yet greyed out. */
export function Prizes({ story, has }: { story: Story; has: (town: number) => boolean }) {
  const count = story.towns.filter((_, i) => has(i)).length;
  return (
    <div
      className="flex justify-center gap-2"
      role="img"
      aria-label={`${story.prizes}: ${count} of ${story.towns.length}`}
    >
      {story.towns.map((t, i) => (
        <span key={i} className="gb-frame size-11 p-1.5">
          <Thing
            icon={t.prize.icon}
            className={has(i) ? 'w-full' : 'w-full opacity-25 grayscale'}
          />
        </span>
      ))}
    </div>
  );
}
