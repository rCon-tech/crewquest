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
        <p className="text-sm uppercase tracking-widest text-white/50">{pack.meta.group}</p>
        <h1 className="text-3xl font-black">{pack.meta.title}</h1>
        <p className="mt-1 text-white/70">
          Pick {size} for your crew. The first one you pick leads.
        </p>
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
                className={`flex w-full flex-col gap-2 rounded-3xl border-2 bg-panel p-3 text-left transition ${on ? 'border-glow shadow-[0_0_0_3px_rgba(255,207,74,0.25)]' : 'border-line hover:border-white/40'}`}
              >
                <div className="flex items-center gap-3">
                  <Avatar member={c} size={56} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-lg font-black">{c.name}</p>
                    <p className="text-sm text-white/60">{c.friend}</p>
                    <div className="mt-1 flex gap-1">
                      {c.types.map((t) => (
                        <TypeBadge key={t} type={t} />
                      ))}
                    </div>
                  </div>
                  {on && (
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-glow font-black text-ink">
                      {order + 1}
                    </span>
                  )}
                </div>
                <p className="text-sm text-white/75">{c.bio}</p>
                <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                  {STATS.map((s) => (
                    <div key={s}>
                      <dt className="flex justify-between text-white/60">
                        <span>{STAT_LABEL[s]}</span>
                        <span>{c.base[s]}</span>
                      </dt>
                      <dd className="h-1.5 rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full bg-mint"
                          style={{ width: `${(100 * c.base[s]) / BASE_MAX}%` }}
                        />
                      </dd>
                    </div>
                  ))}
                </dl>
                <p className="text-xs text-white/60">
                  Signature: <span className="font-bold text-white">{c.signature.name}</span>
                </p>
              </button>
            </li>
          );
        })}
      </ul>

      <footer className="fixed inset-x-0 bottom-0 border-t border-line bg-ink/95 p-3 backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
          <div className="flex gap-1" role="radiogroup" aria-label="CPU difficulty">
            {DIFFICULTIES.map((d) => (
              <button
                key={d.id}
                type="button"
                role="radio"
                aria-checked={difficulty === d.id}
                onClick={() => setDifficulty(d.id)}
                className={`rounded-full px-3 py-1.5 text-sm font-bold ${difficulty === d.id ? 'bg-white text-ink' : 'bg-panel text-white/70'}`}
              >
                {d.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={picked.length !== size}
            onClick={() => onStart(picked, difficulty)}
            className="rounded-full bg-glow px-6 py-3 font-black text-ink disabled:opacity-40"
          >
            {picked.length === size ? 'Battle!' : `Pick ${size - picked.length} more`}
          </button>
        </div>
      </footer>
    </main>
  );
}
