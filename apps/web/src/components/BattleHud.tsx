import { ENERGY_MAX, type BattleState, type Side } from '@crewquest/engine';
import { TYPE_COLOUR, TYPE_LABEL, type CrewType } from '@crewquest/pack-schema';
import type { Shown, View } from '@/lib/playback';
import { Avatar } from './Avatar';

const STAT_SHORT = { banter: 'BAN', composure: 'COM', initiative: 'INI' } as const;

/**
 * One side's panel: who is out, how they are, and who is waiting. Each fills the corner next to its
 * own fighter: theirs at the top left, yours at the bottom right.
 */
export function SidePanel({
  state,
  view,
  side,
  levels,
}: {
  state: BattleState;
  view: View;
  side: Side;
  /** Only a story has levels. Battle mode is even. */
  levels?: ReadonlyMap<string, number>;
}) {
  const team = state.teams[side];
  const active = view.active[side];
  const { member, stats } = team.battlers[active];
  const shown = view.battlers[side][active];
  const flip = side === 0;
  return (
    <section
      aria-label={side === 0 ? 'Your crew' : 'Their crew'}
      className={`absolute flex w-[48%] gap-1 ${flip ? 'right-1.5 bottom-1.5 flex-col-reverse items-end' : 'top-1.5 left-1.5 flex-col items-start'}`}
    >
      <div className="gb-hud w-full px-1.5 pt-0.5 pb-1.5">
        <div className={`flex items-center gap-1 ${flip ? 'flex-row-reverse' : ''}`}>
          <p
            className={`min-w-0 flex-1 ${flip ? 'text-right' : ''} ${member.friend.length > (levels ? 14 : 10) ? 'line-clamp-2 text-[1.1rem] leading-[0.8]' : 'truncate text-base leading-tight'}`}
          >
            {member.friend}
          </p>
          {levels ? (
            <span className="shrink-0 text-gold">Lv{levels.get(member.id)}</span>
          ) : (
            <Types types={member.types} />
          )}
        </div>
        {/* In-game names are long, so a story gives them the line to themselves. */}
        {levels && (
          <div className={`mb-1 flex gap-1 ${flip ? 'flex-row-reverse' : ''}`}>
            <Types types={member.types} />
          </div>
        )}
        <StaminaBar hp={shown.hp} max={stats.stamina} flip={flip} />
        <div className={`mt-1 flex items-center justify-between ${flip ? 'flex-row-reverse' : ''}`}>
          <Energy amount={view.energy[side]} />
          <span className="text-[1.05rem] leading-none tabular-nums">
            {shown.hp}
            <span className="text-lilac">/{stats.stamina}</span>
          </span>
        </div>
      </div>
      <div className={`flex gap-1 ${flip ? 'flex-row-reverse items-end' : 'items-start'}`}>
        {team.battlers.map((b, i) => {
          if (i === active) return null;
          const hp = view.battlers[side][i].hp;
          return (
            <span key={i} title={b.member.friend} className="w-6">
              <span className="sr-only">
                {b.member.friend}: {hp} Stamina
              </span>
              <Avatar member={b.member} size={24} dim={hp === 0} />
              <span className="mt-0.5 block h-1.5 border border-ink bg-ink">
                <span
                  className={`block h-full ${barColour(hp / b.stats.stamina)}`}
                  style={{ width: `${(100 * hp) / b.stats.stamina}%` }}
                />
              </span>
            </span>
          );
        })}
        <Marks shown={shown} />
      </div>
    </section>
  );
}

function Types({ types }: { types: CrewType[] }) {
  return types.map((t) => (
    <span
      key={t}
      title={TYPE_LABEL[t]}
      className="gb-outlined shrink-0 rounded-sm border border-ink px-0.5 text-[0.95rem] leading-none"
      style={{ background: TYPE_COLOUR[t] }}
    >
      {TYPE_LABEL[t]}
    </span>
  ));
}

const barColour = (share: number) =>
  share > 0.5 ? 'bg-[#5cf070]' : share > 0.2 ? 'bg-gold' : 'bg-[#ff4c58]';

/** The stamina bar. A pale strip shows what the last hit took before it drains away. */
function StaminaBar({ hp, max, flip }: { hp: number; max: number; flip: boolean }) {
  const width = `${(100 * hp) / max}%`;
  return (
    <div
      role="meter"
      aria-label="Stamina"
      aria-valuenow={hp}
      aria-valuemax={max}
      aria-valuemin={0}
      className={`relative h-3.5 overflow-hidden border-2 border-[#0c0a1c] bg-[#3a2440] ${flip ? '-scale-x-100' : ''}`}
    >
      <span
        className="absolute inset-y-0 left-0 bg-white transition-[width] delay-300 duration-700"
        style={{ width }}
      />
      <span
        className={`gb-bar absolute inset-y-0 left-0 transition-[width] duration-200 ${barColour(hp / max)}`}
        style={{ width }}
      />
    </div>
  );
}

function Energy({ amount }: { amount: number }) {
  return (
    <span className="flex gap-0.5" role="img" aria-label={`${amount} energy`}>
      {Array.from({ length: ENERGY_MAX }, (_, i) => (
        <span key={i} className={`gb-pip ${i < amount ? 'gb-pip-on' : ''}`} />
      ))}
    </span>
  );
}

/** Statuses, streaks and raised or lowered stats. */
function Marks({ shown }: { shown: Shown }) {
  const stages = Object.entries(shown.stages) as [keyof typeof STAT_SHORT, number][];
  const mark = 'gb-outlined rounded-sm border border-ink px-1 text-[1rem] leading-tight';
  return (
    <span className="flex max-w-24 flex-wrap gap-0.5">
      {shown.status && (
        <span className={`${mark} bg-[#8a3cc8]`}>
          {shown.status}
          {shown.statusTurns > 0 && ` ${shown.statusTurns}`}
        </span>
      )}
      {shown.streak > 0 && (
        <span className={`${mark} bg-[#e8641c]`} title="Hot streak: +10% damage a step">
          hot ×{shown.streak}
        </span>
      )}
      {stages.map(
        ([stat, v]) =>
          v !== 0 && (
            <span key={stat} className={`${mark} ${v > 0 ? 'bg-[#2c9c50]' : 'bg-ember'}`}>
              {STAT_SHORT[stat]} {v > 0 ? `+${v}` : `−${-v}`}
            </span>
          ),
      )}
    </span>
  );
}
