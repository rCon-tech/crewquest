import { GLOW_UP_LEVEL } from '@crewquest/engine';
import type { CastMember } from '@crewquest/pack-schema';
import { Figure } from '../Avatar';
import { TypeBadge } from '../TypeBadge';

export const nameAt = (member: CastMember, level: number) =>
  level >= GLOW_UP_LEVEL ? member.glowUp.name : member.name;

/** A friend standing in the light, for picking them, meeting them, and when they change. */
export function Spotlight({ member, className = '' }: { member: CastMember; className?: string }) {
  return (
    <div
      className="gb-spotlight relative flex h-full items-end justify-center overflow-hidden"
      style={{ '--tile': member.colour } as React.CSSProperties}
    >
      <div key={member.id} className={`relative aspect-square h-[94%] ${className}`}>
        <div className="gb-breathe h-full">
          <Figure member={member} className="block h-full w-full" />
        </div>
      </div>
    </div>
  );
}

/** What makes someone who they are: their types, their own move, and a line about them. */
export function About({ member, level = 1 }: { member: CastMember; level?: number }) {
  return (
    <>
      <p className="flex flex-wrap items-center gap-1.5">
        {member.types.map((t) => (
          <TypeBadge key={t} type={t} />
        ))}
        <span className="text-slate">really {member.friend}</span>
      </p>
      <p className="mt-1 leading-tight">
        {level >= GLOW_UP_LEVEL ? member.glowUp.bio : member.bio}
      </p>
      <p className="mt-1.5 leading-tight">
        <span className="text-ember">★ {member.signature.name}</span>{' '}
        <span className="text-slate">{member.signature.flavour}</span>
      </p>
    </>
  );
}
