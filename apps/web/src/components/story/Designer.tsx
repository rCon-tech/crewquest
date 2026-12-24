'use client';

import { useDeferredValue, useEffect, useRef, useState } from 'react';
import { wearing, type Design } from '@/lib/art/design';
import { SECTIONS, surprise, type Part } from '@/lib/art/wardrobe';
import { figureOf } from '@/lib/world/people';
import { Drawn } from './Drawn';

/** Changes further apart than this are undone one at a time. Dragging about in a colour picker isn't. */
const SAME_GO_MS = 700;

/** Where you design your character: what you look like at the top, and everything you can change below. */
export function Designer({
  look,
  name,
  onChange,
}: {
  look: Design;
  name?: string;
  /** Gets the whole of the new look, and just the parts that changed. */
  onChange: (look: Design, changed: Partial<Design>) => void;
}) {
  const [open, setOpen] = useState(SECTIONS[0].id);
  /** Overrides how close in the picture is, until another section's opened. */
  const [whole, setWhole] = useState<boolean | null>(null);
  const [past, setPast] = useState<Design[]>([]);
  const last = useRef({ key: '', at: 0 });
  const section = SECTIONS.find((s) => s.id === open)!;
  const on = wearing(look);
  /** The little pictures can catch up a moment after the big one. */
  const worn = useDeferredValue(look);
  const full = whole ?? section.crop === 'full';

  const change = (changed: Partial<Design>) => {
    const key = Object.keys(changed).join();
    const now = Date.now();
    const same = last.current.key === key && now - last.current.at < SAME_GO_MS;
    if (!same) setPast([...past.slice(-49), look]);
    last.current = { key, at: now };
    onChange({ ...look, ...changed }, changed);
  };
  const undo = () => {
    const before = past[past.length - 1];
    last.current.key = '';
    setPast(past.slice(0, -1));
    onChange(before, before);
  };

  return (
    <>
      <div className="sticky top-0 z-10 -mx-2 flex flex-col gap-2 bg-[#483c9c] px-2 pt-1 pb-2 shadow-[0_6px_10px_rgb(20_16_54/0.45)]">
        <div className="gb-screen gb-dream relative flex h-[38dvh] min-h-52 items-end justify-center overflow-hidden">
          <Drawn
            look={look}
            crop={full ? 'full' : section.crop === 'full' ? 'half' : section.crop}
            className={full ? 'h-[97%] w-auto' : 'h-full w-auto'}
          />
          {name && <p className="gb-frame absolute top-2 left-2 px-2 text-lg">{name}</p>}
          <div className="absolute bottom-2 left-2">
            <OnTheMap look={look} />
          </div>
          <div className="absolute top-2 right-2 flex flex-col items-end gap-2">
            <button type="button" className="gb-chip" onClick={() => change(surprise(look))}>
              Surprise me
            </button>
            <button
              type="button"
              className="gb-chip disabled:opacity-40"
              disabled={past.length === 0}
              onClick={undo}
            >
              Undo
            </button>
          </div>
          <button
            type="button"
            className="gb-chip absolute right-2 bottom-2"
            onClick={() => setWhole(!full)}
          >
            {full ? 'Closer' : 'Head to toe'}
          </button>
        </div>
        <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="What to change">
          {SECTIONS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              aria-pressed={id === open}
              onClick={() => {
                setOpen(id);
                setWhole(null);
                window.scrollTo(0, 0);
              }}
              className={`gb-tag px-0 py-0.5 text-center ${id === open ? 'bg-gold' : ''}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div key={open} className="gb-panel flex flex-col gap-4">
        {section.parts
          .filter((part) => part.when?.(on) ?? true)
          .map((part) => (
            <section key={part.key} aria-label={part.label}>
              <h3 className="mb-1.5 text-lg leading-none">{part.label}</h3>
              {part.kind === 'style' ? (
                <Styles part={part} look={worn} now={String(on[part.key])} onPick={change} />
              ) : (
                <Colours
                  part={part}
                  now={part.key === 'streaks' ? look.streaks : String(on[part.key])}
                  onPick={change}
                />
              )}
            </section>
          ))}
        {open === 'hair' && on.hat === 'headscarf' && (
          <p className="text-slate">Your headscarf covers your hair, so this won’t show.</p>
        )}
      </div>
    </>
  );
}

/** One of each style, worn by you. */
function Styles({
  part,
  look,
  now,
  onPick,
}: {
  part: Part & { kind: 'style' };
  look: Design;
  now: string;
  onPick: (changed: Partial<Design>) => void;
}) {
  return (
    <div className="grid grid-cols-4 gap-2">
      {part.options.map(([value, label]) => (
        <button
          key={value}
          type="button"
          aria-pressed={now === value}
          onClick={() => now !== value && onPick({ [part.key]: value })}
          className={`gb-pick min-w-0 overflow-hidden rounded-lg border-2 border-ink bg-[#c8c4ec] ${now === value ? 'gb-picked' : ''}`}
        >
          <Drawn
            look={{ ...look, ...part.bare, [part.key]: value }}
            crop={part.crop}
            sharp={part.crop === 'full' ? 0.4 : part.crop === 'face' ? 1.2 : 0.6}
            className={part.crop === 'full' ? 'mx-auto h-28 w-auto' : 'w-full'}
          />
          <span className="block truncate border-t-2 border-ink bg-white px-0.5 text-xs leading-tight">
            {label}
          </span>
        </button>
      ))}
    </div>
  );
}

function Colours({
  part,
  now,
  onPick,
}: {
  part: Part & { kind: 'colour' };
  now: string | undefined;
  onPick: (changed: Partial<Design>) => void;
}) {
  const own = now !== undefined && !part.colours.includes(now);
  const pick = (colour: string | undefined) => colour !== now && onPick({ [part.key]: colour });
  return (
    <div className="flex flex-wrap gap-2.5">
      {part.none && (
        <button
          type="button"
          aria-pressed={now === undefined}
          onClick={() => pick(undefined)}
          className={`h-10 rounded-lg border-2 border-ink bg-white px-2 text-xs ${now === undefined ? 'gb-picked' : ''}`}
        >
          {part.none}
        </button>
      )}
      {part.colours.map((colour, i) => (
        <button
          key={colour}
          type="button"
          aria-label={`${part.label} ${i + 1}`}
          aria-pressed={now === colour}
          onClick={() => pick(colour)}
          className={`size-10 rounded-lg border-2 border-ink ${now === colour ? 'gb-picked' : ''}`}
          style={{ background: colour }}
        />
      ))}
      <label
        className={`relative flex h-10 items-center rounded-lg border-2 border-ink px-2 text-xs has-focus-visible:outline-3 has-focus-visible:outline-gold ${own ? 'gb-picked' : ''}`}
        style={{
          background: 'linear-gradient(90deg, #f8b0b0, #f8e8a0, #b0e8b8, #a8d0f8, #d8b8f8)',
        }}
      >
        Any colour
        <input
          type="color"
          aria-label={`${part.label}, any colour`}
          value={now ?? '#e868a8'}
          onChange={(e) => pick(e.target.value)}
          className="absolute inset-0 size-full cursor-pointer opacity-0"
        />
      </label>
    </div>
  );
}

/** How you'll look walking about. */
function OnTheMap({ look }: { look: Design }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const figure = figureOf(look, 'down', 0);
    const el = ref.current!;
    el.width = figure.width;
    el.height = figure.height;
    el.getContext('2d')!.drawImage(figure, 0, 0);
  }, [look]);
  return (
    <canvas ref={ref} aria-hidden className="block h-20 w-auto" style={{ imageRendering: 'pixelated' }} /> // prettier-ignore
  );
}
