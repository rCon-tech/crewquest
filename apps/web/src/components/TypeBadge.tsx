import { TYPE_LABEL, type CrewType } from '@crewquest/pack-schema';

export function TypeBadge({ type }: { type: CrewType }) {
  return <span className="gb-tag">{TYPE_LABEL[type]}</span>;
}
