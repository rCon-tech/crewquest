'use client';

import type { Look } from '@crewquest/pack-schema';
import { useEffect, useRef } from 'react';
import { CROPS, drawPerson, type Crop, type Mood } from '@/lib/art/person';

/** Canvas pixels for each unit of the drawing, so that lines stay clean on a sharp screen. */
const SHARP: Record<Crop, number> = { full: 1.4, half: 2, bust: 1.8 };

/** Somebody made up for the story, drawn from head to foot or closer in. */
export function Drawn({
  look,
  crop = 'bust',
  mood,
  className = '',
}: {
  look: Look;
  crop?: Crop;
  /** How they hold their face, if not in their usual way. */
  mood?: Mood;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { x, y, w, h } = CROPS[crop];
  const sharp = SHARP[crop];
  useEffect(() => {
    const c = ref.current!.getContext('2d')!;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, c.canvas.width, c.canvas.height);
    c.setTransform(sharp, 0, 0, sharp, -x * sharp, -y * sharp);
    drawPerson(c, look, mood);
  }, [look, mood, sharp, x, y]);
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
