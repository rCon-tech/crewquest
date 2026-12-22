import { FRIEND_PIXELS, OUTLINE, TROUSERS } from '@/lib/friend-pixels';

/** A small invented character for the title screen. Never drawn from a real person. */
export function Friend({ hair, skin, top }: { hair: string; skin: string; top: string }) {
  const fill: Record<string, string> = {
    o: OUTLINE,
    h: hair,
    s: skin,
    t: top,
    p: TROUSERS,
  };
  return (
    <svg viewBox="0 0 12 14" width={60} height={70} shapeRendering="crispEdges">
      {FRIEND_PIXELS.flatMap((row, y) =>
        [...row].map((c, x) =>
          fill[c] ? (
            <rect key={`${x},${y}`} x={x} y={y} width={1} height={1} fill={fill[c]} />
          ) : null,
        ),
      )}
    </svg>
  );
}
