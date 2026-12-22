'use client';

import { TEAM_SIZE, type Difficulty } from '@crewquest/engine';
import { BASE_MAX, STATS, type Pack } from '@crewquest/pack-schema';
import { useState } from 'react';
import { Avatar } from './Avatar';
import { TypeBadge } from './TypeBadge';

const STAT_LABEL = {
  stamina: 'Stamina',
  banter: 'Banter',
  composure: 'Composure',
  initiative: 'Initiative',
};
const DIFFICULTIES: { id: Difficulty; label: string }[] = [
  { id: 'easy', label: 'Easy' },
  { id: 'normal', label: 'Normal' },
  { id: 'hard', label: 'Hard' },
];

export function TeamSelect({
  pack,
  onStart,
}: {
  pack: Pack;
  onStart: (team: string[], difficulty: Difficulty) => void;
}) {
  const size = Math.min(TEAM_SIZE, Math.floor(pack.cast.length / 2));
  const [picked, setPicked] = useState<string[]>([]);
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const toggle = (id: string) =>
    setPicked((p) =>
      p.includes(id) ? p.filter((x) => x !== id) : p.length < size ? [...p, id] : p,
    );

  return (
    <main className="mx-auto max-w-5xl p-4 pb-32">
      <header className="mb-4">
        <p className="text-slate">{pack.meta.group}</p>
        <h1 className="text-3xl">{pack.meta.title}</h1>
        <p className="mt-1">Pick {size} for your crew. The first one you pick leads.</p>
      </header>

      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {pack.cast.map((c) => {
          const order = picked.indexOf(c.id);
          const on = order >= 0;
          return (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => toggle(c.id)}
                aria-pressed={on}
                className={`flex w-full flex-col gap-2 gb-frame h-full p-3 text-left ${on ? 'bg-gold shadow-[inset_0_0_0_2px_#fff,0_3px_0_rgb(40_40_72/0.35)]' : 'hover:bg-[#fff4c0]'}`}
              >
                <div className="flex items-center gap-3">
                  <Avatar member={c} size={56} />
                  <div className="min-w-0 flex-1">
                    <p className="text-lg leading-tight font-bold">{c.name}</p>
                    <p>{c.friend}</p>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {c.types.map((t) => (
                        <TypeBadge key={t} type={t} />
                      ))}
                    </div>
                  </div>
                  {on && (
                    <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-ink bg-ember font-bold text-paper">
                      {order + 1}
                    </span>
                  )}
                </div>
                <p className="text-sm">{c.bio}</p>
                <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                  {STATS.map((s) => (
                    <div key={s}>
                      <dt className="flex justify-between">
                        <span>{STAT_LABEL[s]}</span>
                        <span>{c.base[s]}</span>
                      </dt>
                      <dd className="h-2.5 overflow-hidden rounded-full border-2 border-ink bg-paper">
                        <div
                          className="h-full bg-leaf"
                          style={{ width: `${(100 * c.base[s]) / BASE_MAX}%` }}
                        />
                      </dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-auto text-xs">
                  Signature: <span className="font-bold">{c.signature.name}</span>
                </p>
              </button>
            </li>
          );
        })}
      </ul>

      <footer className="fixed inset-x-0 bottom-0 border-t-4 border-ink bg-mist p-3">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
          <div className="flex gap-1" role="radiogroup" aria-label="CPU difficulty">
            {DIFFICULTIES.map((d) => (
              <button
                key={d.id}
                type="button"
                role="radio"
                aria-checked={difficulty === d.id}
                onClick={() => setDifficulty(d.id)}
                className={`gb-button ${difficulty === d.id ? 'gb-button-primary' : ''}`}
              >
                {d.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={picked.length !== size}
            onClick={() => onStart(picked, difficulty)}
            className="gb-button gb-button-primary"
          >
            {picked.length === size ? 'Battle!' : `Pick ${size - picked.length} more`}
          </button>
        </div>
      </footer>
    </main>
  );
}
