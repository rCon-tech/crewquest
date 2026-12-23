import type { CastMember } from '@crewquest/pack-schema';
import { portrait, PORTRAIT_SIZE } from '@/lib/portrait';

/** A friend's picture: their own photo, cut out. If the pack has none, they're drawn instead. */
export function Figure({ member, className = '' }: { member: CastMember; className?: string }) {
  if (member.sprite) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={member.sprite.photo} alt="" draggable={false} className={className} />
    );
  }
  return (
    <svg
      viewBox={`-1.5 -3 ${PORTRAIT_SIZE + 3} ${PORTRAIT_SIZE + 3}`}
      shapeRendering="crispEdges"
      className={className}
      aria-hidden
    >
      {portrait(member.look).flatMap((row, y) =>
        row.map(
          (colour, x) =>
            colour && <rect key={`${x},${y}`} x={x} y={y} width={1} height={1} fill={colour} />,
        ),
      )}
    </svg>
  );
}

/** Someone's face in a tile of their own colour. */
export function Avatar({
  member,
  size = 64,
  dim = false,
}: {
  member: CastMember;
  /** Pixels, or leave it out to fill the width it's given. */
  size?: number | 'fill';
  dim?: boolean;
}) {
  const small = typeof size === 'number' && size < 48;
  return (
    <div
      className={`gb-face relative shrink-0 overflow-hidden ${small ? 'rounded-md border-2' : 'rounded-xl border-3'} ${size === 'fill' ? 'aspect-square w-full' : ''} ${dim ? 'opacity-50 grayscale' : ''}`}
      style={
        {
          '--tile': member.colour,
          ...(size === 'fill' ? {} : { width: size, height: size }),
        } as React.CSSProperties
      }
      aria-hidden
    >
      {/* Everyone's picture stands on its bottom edge, so that's the edge to line up. */}
      <Figure
        member={member}
        className={
          member.sprite
            ? 'absolute bottom-0 left-[-12%] w-[124%] max-w-none'
            : 'absolute inset-0 h-full w-full'
        }
      />
    </div>
  );
}
