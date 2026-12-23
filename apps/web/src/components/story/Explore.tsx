'use client';

import type { CastMember, Stop, Story } from '@crewquest/pack-schema';
import { useEffect, useRef, useState } from 'react';
import { lookoutsLeft, type Progress } from '@/lib/story/play';
import { Figure } from '../Avatar';
import { Place } from './Place';
import { Thing } from './Thing';

/** Where things and people stand: how far across, and how far down their feet are, in percent. */
const THING_SPOTS = [
  { x: 11, y: 69 },
  { x: 34, y: 67 },
  { x: 57, y: 69 },
];
const LOOKOUT_SPOTS = [
  { x: 47, y: 97 },
  { x: 73, y: 99 },
];
const BOSS_SPOT = { x: 79, y: 90 };
const START = 16;
const WALK_MS = 550;

/** Walking round a stop. Tap someone or something, here or on the buttons below, to go over to it. */
export function Explore({
  story,
  stop,
  progress,
  cast,
  onThing,
  onLookout,
  onBoss,
}: {
  story: Story;
  stop: Stop;
  progress: Progress;
  cast: ReadonlyMap<string, CastMember>;
  onThing: (index: number) => void;
  onLookout: (index: number) => void;
  onBoss: () => void;
}) {
  const [walk, setWalk] = useState<{ to: number; flip: boolean } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const goTo = (x: number, then: () => void) => {
    if (walk) return;
    // Stop just short, on the near side.
    const to = Math.max(10, Math.min(80, x + (x > START ? -17 : 13)));
    setWalk({ to, flip: to < START });
    timer.current = setTimeout(then, WALK_MS);
  };

  const left = lookoutsLeft(story, progress);
  const boss = cast.get(stop.boss.friend)!;
  const known = stop.things.some((t, i) => t.clue && progress.seen.includes(i));
  const task =
    left.length > 0
      ? `${left.length > 1 ? 'Two egos are' : 'Another ego is'} in the way of ${boss.name}.`
      : known
        ? `You’ve found something ${boss.name} won’t want to hear. Use it!`
        : `Look around for something that’ll get to ${boss.name}.`;

  return (
    <>
      <Place scene={stop.scene}>
        {stop.things.map((t, i) => {
          const spot = THING_SPOTS[i];
          const seen = progress.seen.includes(i);
          return (
            <button
              key={i}
              type="button"
              aria-label={t.name}
              onClick={() => goTo(spot.x, () => onThing(i))}
              className="absolute w-[15%] -translate-x-1/2 -translate-y-full"
              style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
            >
              <span className="absolute inset-x-1 -bottom-1 h-2.5 rounded-[50%] bg-[#0c0620]/50" />
              <Thing
                icon={t.icon}
                className={`relative block w-full ${seen ? 'opacity-80' : 'gb-shine'}`}
              />
              {seen && <Tick />}
            </button>
          );
        })}
        {left.map((i) => (
          <Standing
            key={i}
            member={cast.get(stop.lookouts[i].friend)!}
            spot={LOOKOUT_SPOTS[i]}
            size={38}
            onTap={() => goTo(LOOKOUT_SPOTS[i].x, () => onLookout(i))}
          />
        ))}
        <Standing
          member={boss}
          spot={BOSS_SPOT}
          size={left.length > 0 ? 48 : 56}
          dim={left.length > 0}
          onTap={left.length > 0 ? undefined : () => goTo(BOSS_SPOT.x, onBoss)}
        />
        <div
          className="pointer-events-none absolute w-[42%] -translate-x-1/2 -translate-y-full transition-[left] ease-in-out"
          style={{
            left: `${walk?.to ?? START}%`,
            top: '99%',
            transitionDuration: `${WALK_MS}ms`,
          }}
        >
          <div className={walk ? 'gb-waddle' : 'gb-breathe'}>
            <Figure
              member={cast.get(progress.me)!}
              className={`block w-full ${walk?.flip ? '-scale-x-100' : ''}`}
            />
          </div>
        </div>
      </Place>

      <p className="gb-panel leading-tight">{task}</p>
      <div className="flex flex-col gap-1.5">
        <div className="grid grid-cols-3 gap-2">
          {stop.things.map((t, i) => (
            <button
              key={i}
              type="button"
              onClick={() => goTo(THING_SPOTS[i].x, () => onThing(i))}
              className="gb-button gb-violet flex flex-col items-center justify-center gap-1 px-1 py-1.5 text-sm leading-none"
            >
              <span className="relative">
                <Thing icon={t.icon} className="size-7" />
                {progress.seen.includes(i) && <Tick />}
              </span>
              {t.name}
            </button>
          ))}
        </div>
        {left.length > 0 ? (
          left.map((i) => (
            <button
              key={i}
              type="button"
              onClick={() => goTo(LOOKOUT_SPOTS[i].x, () => onLookout(i))}
              className="gb-button gb-amber text-xl"
            >
              Face {cast.get(stop.lookouts[i].friend)!.name}
            </button>
          ))
        ) : (
          <button
            type="button"
            onClick={() => goTo(BOSS_SPOT.x, onBoss)}
            className="gb-button gb-red text-xl"
          >
            Face {boss.name}
          </button>
        )}
      </div>
    </>
  );
}

function Tick() {
  return (
    <span className="gb-outlined absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full border-2 border-ink bg-leaf text-sm leading-none">
      ✓
    </span>
  );
}

/** An ego, standing on its own colour. */
function Standing({
  member,
  spot,
  size,
  dim = false,
  onTap,
}: {
  member: CastMember;
  spot: { x: number; y: number };
  size: number;
  dim?: boolean;
  onTap?: () => void;
}) {
  return (
    <button
      type="button"
      disabled={!onTap}
      aria-label={member.name}
      onClick={onTap}
      className={`absolute -translate-x-1/2 -translate-y-full ${dim ? 'brightness-75' : ''}`}
      style={{ left: `${spot.x}%`, top: `${spot.y}%`, width: `${size}%` }}
    >
      <span
        className="absolute inset-x-[16%] -bottom-[3%] h-[12%] rounded-[50%] border-3 border-ink"
        style={{ background: member.colour }}
      />
      <span className="gb-breathe relative block">
        <Figure member={member} className="gb-ego block w-full -scale-x-100" />
      </span>
    </button>
  );
}
