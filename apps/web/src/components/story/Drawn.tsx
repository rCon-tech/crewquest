'use client';

import { useEffect, useRef } from 'react';
import type { Design } from '@/lib/art/design';
import { CROPS, drawPerson, type Crop } from '@/lib/art/person';

/** Enough canvas pixels that lines stay clean on a sharp screen. */
const SHARP: Partial<Record<Crop, number>> = { full: 1.4, half: 2, bust: 1.8 };

/** Somebody made up for the story, drawn from head to foot or closer in. */
export function Drawn({
  look,
  crop = 'bust',
  sharp = SHARP[crop] ?? 1,
  className = '',
}: {
  look: Design;
  crop?: Crop;
  /** Canvas pixels for each unit of the drawing. */
  sharp?: number;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { x, y, w, h } = CROPS[crop];
  useEffect(() => {
    const c = ref.current!.getContext('2d')!;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, c.canvas.width, c.canvas.height);
    c.setTransform(sharp, 0, 0, sharp, -x * sharp, -y * sharp);
    drawPerson(c, look);
  }, [look, sharp, x, y]);
  return (
    <canvas
      ref={ref}
      width={w * sharp}
      height={h * sharp}
      aria-hidden
      className={`block ${className}`}
    />
  );
}
