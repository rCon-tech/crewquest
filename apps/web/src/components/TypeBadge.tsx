import { TYPE_COLOUR, TYPE_LABEL, type CrewType } from '@crewquest/pack-schema';

export function TypeBadge({ type }: { type: CrewType }) {
  return (
    <span className="gb-tag gb-outlined" style={{ background: TYPE_COLOUR[type] }}>
      {TYPE_LABEL[type]}
    </span>
  );
}
