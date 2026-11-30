import { TYPE_COLOUR, TYPE_LABEL, type CrewType } from '@crewquest/pack-schema';

export function TypeBadge({ type }: { type: CrewType }) {
  return (
    <span
      className="rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white"
      style={{ background: TYPE_COLOUR[type] }}
    >
      {TYPE_LABEL[type]}
    </span>
  );
}
