import type { CastMember } from '@crewquest/pack-schema';
import { portrait, PORTRAIT_SIZE } from '@/lib/portrait';

/**
 * A creature's picture: the friend drawn from the look in their pack, on their colour. Packs with
 * sprites, once the sprite service exists, will show those instead.
 */
export function Avatar({
  member,
  size = 64,
  dim = false,
}: {
  member: CastMember;
  size?: number;
  dim?: boolean;
}) {
  const src = member.sprite?.drawn ?? member.sprite?.photo;
  return (
    <div
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-lg border-ink shadow-[inset_0_-6px_0_rgb(40_40_72/0.2)] ${size < 48 ? 'border-2' : 'border-4'} ${dim ? 'opacity-40' : ''}`}
      style={{ width: size, height: size, background: member.colour }}
      aria-hidden
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          className="h-full w-full object-contain [image-rendering:pixelated]"
        />
      ) : (
        <svg
          viewBox={`0 0 ${PORTRAIT_SIZE} ${PORTRAIT_SIZE}`}
          shapeRendering="crispEdges"
          className="h-full w-full"
        >
          {portrait(member.look).flatMap((row, y) =>
            row.map(
              (colour, x) =>
                colour && <rect key={`${x},${y}`} x={x} y={y} width={1} height={1} fill={colour} />,
            ),
          )}
        </svg>
      )}
    </div>
  );
}
