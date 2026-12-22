import type { CastMember } from '@crewquest/pack-schema';

/**
 * A creature's picture. Until the sprite service exists, every creature is drawn as a badge in
 * its colour with its initials; packs with sprites will show those instead.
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
  const initials = member.friend
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  const src = member.sprite?.drawn ?? member.sprite?.photo;
  return (
    <div
      className={`relative flex shrink-0 items-center justify-center rounded-lg border-ink font-bold gb-outlined shadow-[inset_0_-6px_0_rgb(40_40_72/0.2)] ${size < 48 ? 'border-2' : 'border-4'} ${dim ? 'opacity-40' : ''}`}
      style={{ width: size, height: size, background: member.colour, fontSize: size * 0.45 }}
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
        initials
      )}
    </div>
  );
}
