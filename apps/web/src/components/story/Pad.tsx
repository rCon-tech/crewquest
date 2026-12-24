'use client';

import type { Dir } from '@/lib/world/maps';

const ARROWS: { dir: Dir; label: string; at: string; point: string }[] = [
  { dir: 'up', label: 'Up', at: 'left-1/3 top-0', point: '50% 25%, 80% 70%, 20% 70%' },
  { dir: 'down', label: 'Down', at: 'left-1/3 bottom-0', point: '20% 30%, 80% 30%, 50% 75%' },
  { dir: 'left', label: 'Left', at: 'left-0 top-1/3', point: '25% 50%, 70% 20%, 70% 80%' },
  { dir: 'right', label: 'Right', at: 'right-0 top-1/3', point: '30% 20%, 75% 50%, 30% 80%' },
];

/** The console's bottom half: a pad to walk with, an A button, and the way into the menus. */
export function Pad({
  onHold,
  onA,
  onCrew,
  onMap,
  onYou,
  busy,
}: {
  onHold: (dir: Dir | null) => void;
  onA: () => void;
  onCrew: () => void;
  onMap: () => void;
  onYou: () => void;
  /** Someone's talking, so only A does anything. */
  busy: boolean;
}) {
  const under = (e: React.PointerEvent) => {
    const box = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - box.left - box.width / 2;
    const y = e.clientY - box.top - box.height / 2;
    if (Math.abs(x) > Math.abs(y)) return x > 0 ? 'right' : 'left';
    return y > 0 ? 'down' : 'up';
  };
  return (
    <div className="flex touch-none items-center justify-between px-2 select-none">
      <div
        className="relative size-40 touch-none"
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          onHold(under(e));
        }}
        onPointerMove={(e) => e.buttons > 0 && onHold(under(e))}
        onPointerUp={() => onHold(null)}
        onPointerCancel={() => onHold(null)}
      >
        <span aria-hidden className="gb-pad absolute inset-y-0 left-1/3 w-1/3" />
        <span aria-hidden className="gb-pad absolute inset-x-0 top-1/3 h-1/3" />
        <span aria-hidden className="absolute inset-1/3 bg-[#3a3848]" />
        {ARROWS.map(({ dir, label, at, point }) => (
          <span key={dir} role="img" aria-label={label} className={`absolute size-1/3 p-3 ${at}`}>
            <span
              className="block size-full bg-[#8a86a4]"
              style={{ clipPath: `polygon(${point})` }}
            />
          </span>
        ))}
      </div>
      <div className="flex flex-col items-end gap-3">
        <button type="button" onClick={onA} aria-label="A: talk, or carry on" className="gb-a">
          A
        </button>
        <div className="flex gap-2">
          <button type="button" disabled={busy} onClick={onYou} className="gb-chip">
            You
          </button>
          <button type="button" disabled={busy} onClick={onCrew} className="gb-chip">
            Crew
          </button>
          <button type="button" disabled={busy} onClick={onMap} className="gb-chip">
            Map
          </button>
        </div>
      </div>
    </div>
  );
}
