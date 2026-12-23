'use client';

import type { Look } from '@crewquest/pack-schema';
import { useEffect, useRef } from 'react';
import { BUST, bustOf } from '@/lib/world/people';

/** Somebody made up for the story, from the waist up. */
export function Bust({ look, className = '' }: { look: Look; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!.getContext('2d')!;
    c.clearRect(0, 0, BUST, BUST);
    c.drawImage(bustOf(look), 0, 0);
  }, [look]);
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
