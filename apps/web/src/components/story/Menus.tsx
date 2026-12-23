'use client';

import type { CrewMember } from '@crewquest/engine';
import type { CastMember, Story } from '@crewquest/pack-schema';
import { useState } from 'react';
import { goal, townsBeaten, type Save } from '@/lib/story/play';
import { Avatar } from '../Avatar';
import { About, nameAt } from './Card';
import { LevelBar, Prizes } from './Moments';

const FIGHTING = 3;

/** Everyone who's joined you. The first three do the battling. */
export function CrewMenu({
  crew,
  cast,
  onChange,
}: {
  crew: CrewMember[];
  cast: ReadonlyMap<string, CastMember>;
  onChange: (crew: CrewMember[]) => void;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const up = (i: number) => {
    const next = [...crew];
    [next[i - 1], next[i]] = [next[i], next[i - 1]];
    onChange(next);
  };
  return (
    <>
      <h2 className="text-2xl">Your crew</h2>
      <p className="text-lilac">
        {crew.length > FIGHTING
          ? 'The first three do the battling. Move people up to swap them in.'
          : 'More of them are on the roads, in the long grass.'}
      </p>
      <ol className="flex flex-col gap-2">
        {crew.map((c, i) => {
          const member = cast.get(c.id)!;
          const name = nameAt(member, c.level);
          return (
            <li key={c.id} className={`gb-panel ${i < FIGHTING ? '' : 'opacity-80'}`}>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setOpen(open === c.id ? null : c.id)}
                  aria-expanded={open === c.id}
                  className="flex min-w-0 flex-1 items-center gap-2 text-left"
                >
                  <Avatar member={member} size={48} />
                  <span className="min-w-0 flex-1">
                    <span className="flex justify-between gap-2 leading-tight">
                      <span className="truncate">{name}</span>
                      <span className="shrink-0">Lv{Math.floor(c.level)}</span>
                    </span>
                    <LevelBar to={c.level} />
                    {i < FIGHTING && (
                      <span className="block text-base leading-tight text-ember">
                        {i === 0 ? 'Goes first' : 'Battling'}
                      </span>
                    )}
                  </span>
                </button>
                {i > 0 && (
                  <button
                    type="button"
                    onClick={() => up(i)}
                    aria-label={`Move ${name} up`}
                    className="gb-button mb-1 px-3 py-0.5"
                  >
                    ▲
                  </button>
                )}
              </div>
              {open === c.id && (
                <div className="mt-2">
                  <About member={member} level={c.level} />
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </>
  );
}

/** Where you've been, what you've won, and what's next. */
export function MapMenu({
  story,
  save,
  onRestart,
}: {
  story: Story;
  save: Save;
  onRestart: () => void;
}) {
  const [sure, setSure] = useState(false);
  const beaten = townsBeaten(story, save);
  const [kind, number] = save.map.split('-');
  // Home is 0, the first town 1, and the final one past the last town.
  const here = ['town', 'hall'].includes(kind)
    ? Number(number) + 1
    : kind === 'road'
      ? Number(number) + 0.5
      : ['final', 'room'].includes(kind)
        ? story.towns.length + 1
        : 0;
  const places = [
    { name: story.home.name, note: 'Home', done: beaten > 0 || save.crew.length > 0 },
    ...story.towns.map((t, i) => ({
      name: i <= beaten ? t.name : '???',
      note: i < beaten ? `${t.leader.name}, beaten` : i === beaten ? t.leader.name : '',
      done: i < beaten,
    })),
    { name: story.final.name, note: story.final.four, done: save.did.includes('champion') },
  ];
  const you = <span className="gb-tag bg-gold">You’re here</span>;
  return (
    <>
      <h2 className="text-2xl">{story.title}</h2>
      <p className="gb-frame px-3 py-1.5 leading-tight">{goal(story, save)}</p>
      <Prizes story={story} has={(i) => i < beaten} />
      <ol className="gb-panel flex flex-col-reverse">
        {places.map((p, i) => (
          <li key={i} className="relative pl-8">
            {i > 0 && (
              <div className="flex min-h-5 items-center">
                <span className="absolute left-[0.55rem] h-5 border-l-4 border-dotted border-slate" />
                {here === i - 0.5 && you}
              </div>
            )}
            <div className="flex min-h-8 items-center gap-2">
              <span
                className={`absolute left-1 size-4 rounded-full border-3 border-ink ${here === i ? 'bg-ember' : p.done ? 'bg-leaf' : 'bg-white'}`}
              />
              <span className="min-w-0 flex-1 truncate">{p.name}</span>
              {here === i ? you : <span className="shrink-0 text-base text-slate">{p.note}</span>}
            </div>
          </li>
        ))}
      </ol>
      <button
        type="button"
        onClick={() => (sure ? onRestart() : setSure(true))}
        className={`gb-button text-lg ${sure ? 'gb-red' : 'gb-violet'}`}
      >
        {sure ? 'Tap again to lose this and start over' : 'Start the story again'}
      </button>
    </>
  );
}
