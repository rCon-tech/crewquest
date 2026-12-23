import type { ThingId } from '@crewquest/pack-schema';
import { THING_ART, THING_COLOURS, THING_SIZE } from '@/lib/story/things';

/** A small pixel picture of something you can look at, or of a stamp. */
export function Thing({ icon, className = '' }: { icon: ThingId; className?: string }) {
  return (
    <svg
      viewBox={`0 0 ${THING_SIZE} ${THING_SIZE}`}
      shapeRendering="crispEdges"
      className={className}
      aria-hidden
    >
      {THING_ART[icon].flatMap((row, y) =>
        [...row].map(
          (letter, x) =>
            letter !== '.' && (
              <rect
                key={`${x},${y}`}
                x={x}
                y={y}
                width={1}
                height={1}
                fill={THING_COLOURS[letter]}
              />
            ),
        ),
      )}
    </svg>
  );
}
