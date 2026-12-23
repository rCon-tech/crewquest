'use client';

import { TEAM_SIZE, type Difficulty } from '@crewquest/engine';
import { BASE_MAX, STATS, type CastMember, type Pack } from '@crewquest/pack-schema';
import Link from 'next/link';
import { useState } from 'react';
import { Avatar, Figure } from './Avatar';
import { Backdrop } from './Backdrop';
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
  onBack,
  onStart,
}: {
  pack: Pack;
  /** Back to choosing a mode, for a game that has more than one. */
  onBack?: () => void;
  onStart: (team: string[], difficulty: Difficulty) => void;
}) {
  const size = Math.min(TEAM_SIZE, Math.floor(pack.cast.length / 2));
  const [picked, setPicked] = useState<string[]>([]);
  const [looking, setLooking] = useState<CastMember | null>(null);
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const drop = (id: string) => setPicked((p) => p.filter((x) => x !== id));
  const tap = (member: CastMember) => {
    setLooking(member);
    if (picked.includes(member.id)) drop(member.id);
    else if (picked.length < size) setPicked([...picked, member.id]);
  };

  return (
    <main className="flex flex-col gap-3 px-2 pt-[max(0.375rem,env(safe-area-inset-top))] pb-48">
      <header className="flex items-center gap-3">
        {onBack ? (
          <button type="button" onClick={onBack} className="gb-chip">
            ← Menu
          </button>
        ) : (
          <Link href="/" className="gb-chip">
            ← Home
          </Link>
        )}
        <h1 className="min-w-0 flex-1 truncate text-right text-xl">{pack.meta.title}</h1>
      </header>

      <Preview member={looking ?? pack.cast[0]} />

      <p className="flex min-h-11 items-center justify-center text-center text-sm text-lilac">
        {looking?.bio ?? `Tap ${size} friends for your crew. The first one you pick leads.`}
      </p>

      <ul className="grid grid-cols-4 gap-2">
        {pack.cast.map((c) => {
          const order = picked.indexOf(c.id);
          return (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => tap(c)}
                aria-pressed={order >= 0}
                aria-label={c.name}
                className={`gb-pick relative block w-full ${order >= 0 ? 'gb-picked' : ''} ${looking?.id === c.id ? 'gb-looking' : ''}`}
              >
                <Avatar member={c} size="fill" />
                <span className="gb-outlined absolute inset-x-1 bottom-0.5 truncate text-center text-base leading-tight">
                  {c.friend}
                </span>
                {order >= 0 && (
                  <span className="gb-outlined absolute -top-1.5 -right-1.5 flex size-7 items-center justify-center rounded-full border-2 border-ink bg-ember">
                    {order + 1}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>

      <footer className="fixed inset-x-0 bottom-0 mx-auto flex max-w-phone flex-col gap-2 border-t-4 border-[#241c5c] bg-[#362a80] p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <div className="flex items-stretch gap-2">
          <div className="flex gap-1.5" role="group" aria-label="Your crew">
            {Array.from({ length: size }, (_, i) => {
              const member = pack.cast.find((c) => c.id === picked[i]);
              return member ? (
                <button
                  key={member.id}
                  type="button"
                  aria-label={`Drop ${member.friend}`}
                  onClick={() => drop(member.id)}
                >
                  <Avatar member={member} size={52} />
                </button>
              ) : (
                <span
                  key={i}
                  className="flex size-[52px] items-center justify-center rounded-xl border-3 border-dashed border-[#6a5cc0] text-xl text-[#8a7cd8]"
                >
                  {i + 1}
                </span>
              );
            })}
          </div>
          <div
            className="grid flex-1 grid-cols-3 overflow-hidden rounded-xl border-3 border-[#16142c] bg-[#16142c]"
            role="radiogroup"
            aria-label="CPU difficulty"
          >
            {DIFFICULTIES.map((d) => (
              <button
                key={d.id}
                type="button"
                role="radio"
                aria-checked={difficulty === d.id}
                onClick={() => setDifficulty(d.id)}
                className={`text-sm ${difficulty === d.id ? 'gb-outlined bg-[#e4a440]' : 'text-lilac'}`}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>
        <button
          type="button"
          disabled={picked.length !== size}
          onClick={() => onStart(picked, difficulty)}
          className="gb-button gb-red py-1.5 text-2xl uppercase"
        >
          {picked.length === size ? 'Battle!' : `Pick ${size - picked.length} more`}
        </button>
      </footer>
    </main>
  );
}

/** Whoever you tapped last, full size, with what they're good at. */
function Preview({ member }: { member: CastMember }) {
  return (
    <section
      aria-label={member.name}
      className="gb-screen relative h-[15.75rem] overflow-hidden text-paper"
    >
      <Backdrop scene="club" className="absolute inset-0 h-full w-full" />
      <div
        className="absolute inset-0 opacity-55 mix-blend-hard-light"
        style={{ background: `linear-gradient(100deg, transparent 20%, ${member.colour} 75%)` }}
      />
      <div key={member.id} className="gb-arrive absolute bottom-3 -left-5 w-60">
        <span
          className="absolute inset-x-7 -bottom-2 h-8 rounded-[50%] border-3 border-ink shadow-[0_5px_0_#16142c]"
          style={{ background: member.colour }}
        />
        <Figure member={member} className="relative block w-full" />
      </div>
      <div className="absolute inset-y-1.5 right-1.5 flex w-[10.75rem] flex-col gap-1.5">
        <div className="gb-hud flex-1 px-2 py-1.5">
          <p className="text-xl leading-none text-gold">{member.name}</p>
          <div className="mt-1.5 flex flex-wrap gap-1">
            {member.types.map((t) => (
              <TypeBadge key={t} type={t} />
            ))}
          </div>
          <dl className="mt-1.5 flex flex-col gap-0.5">
            {STATS.map((s) => (
              <div key={s}>
                <dt className="flex justify-between text-[1.05rem] leading-tight">
                  <span className="text-lilac">{STAT_LABEL[s]}</span>
                  <span>{member.base[s]}</span>
                </dt>
                <dd className="h-2 border border-[#0c0a1c] bg-[#3a2440]">
                  <div
                    className="gb-bar h-full bg-[#5ce0ff] transition-[width] duration-300"
                    style={{ width: `${(100 * member.base[s]) / BASE_MAX}%` }}
                  />
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-1.5 text-[1.05rem] leading-none">
            <span className="text-gold">★</span> {member.signature.name}
          </p>
        </div>
      </div>
    </section>
  );
}
