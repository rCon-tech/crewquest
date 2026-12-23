'use client';

import type { Look } from '@crewquest/pack-schema';
import { useEffect, useRef } from 'react';
import { BUST, bustOf, type Mood } from '@/lib/world/busts';

/** Somebody made up for the story, from the chest up. */
export function Bust({
  look,
  mood,
  className = '',
}: {
  look: Look;
  /** How they hold their face, if not in their usual way. */
  mood?: Mood;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!.getContext('2d')!;
    c.clearRect(0, 0, BUST, BUST);
    c.drawImage(bustOf(look, mood), 0, 0);
  }, [look, mood]);
  return (
    <canvas
      ref={ref}
      width={BUST}
      height={BUST}
      aria-hidden
      className={`block [image-rendering:pixelated] ${className}`}
    />
  );
}
