'use client';

import { useEffect, useRef } from 'react';
import { canvas, STAGE_H, STAGE_W, type Ctx } from '@/lib/stage/pixels';
import { paintScene, type SceneId } from '@/lib/stage/scenes';

/** One of the battle scenes, moving, behind whatever is laid over it. */
export function Backdrop({
  scene,
  people,
  className = '',
}: {
  scene: SceneId;
  /** Draws whoever is standing in it, at `ms` on the scene's clock. */
  people?: (c: Ctx, ms: number) => void;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const out = ref.current!.getContext('2d')!;
    const { el, ctx } = canvas(STAGE_W, STAGE_H);
    const painted = paintScene(scene);
    const draw = (ms: number) => {
      painted.draw(ctx, ms);
      people?.(ctx, ms);
      painted.front?.(ctx, ms);
      out.drawImage(el, 0, 0);
    };
    draw(2000);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let request = 0;
    let last = 0;
    const frame = (time: number) => {
      // Pixel art looks right at 20 frames a second, and it saves the battery.
      if (time - last > 48) {
        last = time;
        draw(2000 + time);
      }
      request = requestAnimationFrame(frame);
    };
    request = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(request);
  }, [scene, people]);
  return (
    <canvas
      ref={ref}
      width={STAGE_W}
      height={STAGE_H}
      aria-hidden
      className={`block object-cover [image-rendering:pixelated] ${className}`}
    />
  );
}
