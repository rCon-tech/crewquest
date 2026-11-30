'use client';

import {
  ENERGY_MAX,
  Rng,
  activeBattler,
  availableCombo,
  chooseAction,
  chooseReplacement,
  effectiveness,
  legalActions,
  moveCost,
  moveDamage,
  movesOf,
  playTurn,
  replaceFainted,
  startBattle,
  switchTargets,
  type Action,
  type BattleEvent,
  type BattleState,
  type Battler,
  type Difficulty,
  type Ruleset,
  type Side,
} from '@crewquest/engine';
import { TYPE_COLOUR, type Move } from '@crewquest/pack-schema';
import { useMemo, useState } from 'react';
import { narrate } from '@/lib/narrate';
import { Avatar } from './Avatar';
import { TypeBadge } from './TypeBadge';

const LOG_LINES = 5;

export function Battle({
  rules,
  title,
  team,
  foes,
  difficulty,
  seed,
  onExit,
}: {
  rules: Ruleset;
  title: string;
  team: string[];
  foes: string[];
  difficulty: Difficulty;
  seed: number;
  onExit: () => void;
}) {
  const cpuRandom = useMemo(() => {
    const rng = new Rng(seed ^ 0x2f6b);
    return () => rng.next();
  }, [seed]);
  const [{ state, log }, setBattle] = useState(() => {
    const start = startBattle(rules, [team, foes], seed);
    return { state: start.state, log: lines(start.events, start.state, rules) };
  });

  /** Applies the player's step, then whatever the CPU must do before the player's next choice. */
  const advance = (step: (s: BattleState) => { state: BattleState; events: BattleEvent[] }) => {
    let { state: next, events } = step(state);
    const out = [...lines(events, next, rules)];
    // The CPU sends in its replacement straight away when the player has nothing to choose.
    while (next.phase.kind === 'replace' && !next.phase.sides.includes(0)) {
      const r = replaceFainted(
        rules,
        next,
        1,
        chooseReplacement(rules, next, 1, difficulty, cpuRandom),
      );
      next = r.state;
      out.push(...lines(r.events, next, rules));
    }
    setBattle({ state: next, log: [...log, ...out].slice(-40) });
  };

  const act = (action: Action) =>
    advance((s) => playTurn(rules, s, [action, chooseAction(rules, s, 1, difficulty, cpuRandom)]));

  const replace = (to: number) =>
    advance((s) => {
      let r = replaceFainted(rules, s, 0, to);
      const events = [...r.events];
      if (r.state.phase.kind === 'replace' && r.state.phase.sides.includes(1)) {
        r = replaceFainted(
          rules,
          r.state,
          1,
          chooseReplacement(rules, r.state, 1, difficulty, cpuRandom),
        );
        events.push(...r.events);
      }
      return { state: r.state, events };
    });

  const phase = state.phase;
  return (
    <main className="mx-auto flex min-h-dvh max-w-5xl flex-col gap-3 p-3">
      <header className="flex items-center justify-between gap-2">
        <button type="button" onClick={onExit} className="text-sm text-white/60 hover:text-white">
          ← Crew
        </button>
        <h1 className="truncate text-sm font-bold uppercase tracking-widest text-white/60">
          {title}
        </h1>
        <span
          className="rounded-full bg-panel px-3 py-1 text-xs text-white/70"
          title="On an exact Initiative tie, this side goes first. Then it passes to the other side."
        >
          Ties: {state.firstOnTie === 0 ? 'you' : 'them'} first
        </span>
      </header>

      <div className="grid gap-3 md:grid-cols-2">
        <SidePanel rules={rules} state={state} side={1} />
        <SidePanel rules={rules} state={state} side={0} />
      </div>

      <section
        aria-live="polite"
        className="min-h-28 rounded-2xl border border-line bg-panel/60 p-3 text-sm"
      >
        {log.slice(-LOG_LINES).map((line, i, shown) => (
          <p
            key={log.length - shown.length + i}
            className={i === shown.length - 1 ? 'font-bold' : 'text-white/60'}
          >
            {line}
          </p>
        ))}
      </section>

      {phase.kind === 'over' && (
        <div className="flex flex-col items-center gap-3 rounded-3xl bg-panel p-6 text-center">
          <p className="text-3xl font-black">
            {phase.winner === 0 ? 'You win!' : phase.winner === 1 ? 'They win.' : 'A draw.'}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onExit}
              className="rounded-full bg-glow px-5 py-2 font-black text-ink"
            >
              Pick a new crew
            </button>
          </div>
        </div>
      )}

      {phase.kind === 'replace' && phase.sides.includes(0) && (
        <ChooseReplacement state={state} onPick={replace} />
      )}

      {phase.kind === 'choose' && <Actions rules={rules} state={state} onAct={act} />}
    </main>
  );
}

function lines(events: BattleEvent[], state: BattleState, rules: Ruleset): string[] {
  return events.flatMap((e) => {
    const line = narrate(e, state, rules);
    return line ? [line] : [];
  });
}

function SidePanel({ rules, state, side }: { rules: Ruleset; state: BattleState; side: Side }) {
  const team = state.teams[side];
  const b = activeBattler(state, side);
  return (
    <section
      aria-label={side === 0 ? 'Your crew' : 'Their crew'}
      className={`flex flex-col gap-3 rounded-3xl border-2 p-3 ${side === 0 ? 'border-mint/50 bg-panel' : 'border-coral/40 bg-panel'}`}
    >
      <div className="flex items-center justify-between text-xs font-bold uppercase tracking-widest">
        <span className={side === 0 ? 'text-mint' : 'text-coral'}>
          {side === 0 ? 'You' : 'Them'}
        </span>
        <Energy amount={team.energy} />
      </div>
      <div className="flex items-center gap-3">
        <Avatar member={b.member} size={88} dim={b.hp === 0} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-xl font-black">{b.member.name}</p>
          <div className="mt-1 flex flex-wrap items-center gap-1">
            {b.member.types.map((t) => (
              <TypeBadge key={t} type={t} />
            ))}
            {b.status && (
              <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-bold uppercase text-ink">
                {b.status} · {b.statusTurns}
              </span>
            )}
            {b.streak > 0 && (
              <span
                className="rounded-full bg-glow px-2 py-0.5 text-[11px] font-black text-ink"
                title="Hot streak: +10% damage a step"
              >
                🔥 ×{b.streak}
              </span>
            )}
          </div>
          <StaminaBar b={b} />
          <Stages b={b} />
        </div>
      </div>
      <ul className="flex gap-2" aria-label="Bench">
        {team.battlers.map((x, i) =>
          i === team.active ? null : (
            <li key={i} className="flex items-center gap-2 rounded-xl bg-ink/40 p-1.5 pr-3">
              <Avatar member={x.member} size={32} dim={x.hp === 0} />
              <div className="w-16">
                <p className="truncate text-xs font-bold">{x.member.friend}</p>
                <Bar value={x.hp} max={x.stats.stamina} />
              </div>
            </li>
          ),
        )}
      </ul>
    </section>
  );
}

function StaminaBar({ b }: { b: Battler }) {
  return (
    <div className="mt-2">
      <Bar value={b.hp} max={b.stats.stamina} />
      <p className="mt-0.5 text-right text-xs tabular-nums text-white/70">
        {b.hp} / {b.stats.stamina} Stamina
      </p>
    </div>
  );
}

function Bar({ value, max }: { value: number; max: number }) {
  const pct = (100 * value) / max;
  const colour = pct > 50 ? 'bg-mint' : pct > 20 ? 'bg-glow' : 'bg-coral';
  return (
    <div
      className="h-2 overflow-hidden rounded-full bg-white/10"
      role="meter"
      aria-valuenow={value}
      aria-valuemax={max}
      aria-valuemin={0}
    >
      <div
        className={`h-full rounded-full transition-all duration-500 ${colour}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

function Stages({ b }: { b: Battler }) {
  const shown = (Object.entries(b.stages) as [string, number][]).filter(([, v]) => v !== 0);
  if (shown.length === 0) return null;
  return (
    <p className="mt-1 flex flex-wrap gap-1 text-[11px]">
      {shown.map(([stat, v]) => (
        <span
          key={stat}
          className={`rounded px-1.5 font-bold ${v > 0 ? 'bg-mint/20 text-mint' : 'bg-coral/20 text-coral'}`}
        >
          {stat} {v > 0 ? `+${v}` : v}
        </span>
      ))}
    </p>
  );
}

function Energy({ amount }: { amount: number }) {
  return (
    <span className="flex items-center gap-1" aria-label={`${amount} energy`}>
      {Array.from({ length: ENERGY_MAX }, (_, i) => (
        <span
          key={i}
          className={`h-2.5 w-2.5 rotate-45 ${i < amount ? 'bg-glow' : 'bg-white/15'}`}
        />
      ))}
    </span>
  );
}

function Actions({
  rules,
  state,
  onAct,
}: {
  rules: Ruleset;
  state: BattleState;
  onAct: (a: Action) => void;
}) {
  const me = activeBattler(state, 0);
  const foe = activeBattler(state, 1);
  const legal = legalActions(rules, state, 0);
  const can = (a: Action) => legal.some((x) => JSON.stringify(x) === JSON.stringify(a));
  const combo = availableCombo(rules, state, 0);
  return (
    <section className="flex flex-col gap-2" aria-label="Your move">
      <div className="grid grid-cols-2 gap-2">
        {movesOf(rules, me.member).map((m, index) => (
          <MoveButton
            key={m.id}
            move={m}
            cost={moveCost(me, m)}
            damage={moveDamage(rules, state, 0, m)}
            multiplier={m.power > 0 ? effectiveness(rules.chart, m.type, foe.member.types) : 1}
            signature={index === 3}
            disabled={!can({ kind: 'move', index })}
            onClick={() => onAct({ kind: 'move', index })}
          />
        ))}
      </div>
      {combo && (
        <button
          type="button"
          onClick={() => onAct({ kind: 'combo', id: combo.combo.id })}
          className="rounded-2xl border-2 border-glow bg-glow/10 p-3 text-left font-black"
        >
          Team up with {state.teams[0].battlers[combo.partner].member.friend}: {combo.combo.name}
          <span className="ml-2 text-xs font-normal text-white/70">
            Power {combo.combo.power} · costs {combo.combo.cost} · once a battle
          </span>
        </button>
      )}
      <div className="flex flex-wrap gap-2">
        {switchTargets(state, 0).map((to) => (
          <button
            key={to}
            type="button"
            onClick={() => onAct({ kind: 'switch', to })}
            className="rounded-full bg-panel px-4 py-2 text-sm font-bold hover:bg-line"
          >
            Tag in {state.teams[0].battlers[to].member.friend}
          </button>
        ))}
        <button
          type="button"
          onClick={() => onAct({ kind: 'rest' })}
          className="rounded-full bg-panel px-4 py-2 text-sm font-bold hover:bg-line"
          title="Skip your move for 1 extra energy"
        >
          Catch your breath (+1 energy)
        </button>
      </div>
    </section>
  );
}

function MoveButton({
  move,
  cost,
  damage,
  multiplier,
  signature,
  disabled,
  onClick,
}: {
  move: Move;
  cost: number;
  damage: number;
  multiplier: number;
  signature: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  const colour = move.type ? TYPE_COLOUR[move.type] : '#8a85a8';
  const tag = multiplier >= 2 ? `×${multiplier}` : multiplier < 1 ? `×${multiplier}` : null;
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      title={move.flavour}
      className="flex flex-col gap-1 rounded-2xl border-l-8 bg-panel p-3 text-left transition hover:bg-line disabled:opacity-35"
      style={{ borderColor: colour }}
    >
      <span className="flex items-center justify-between gap-2">
        <span className="truncate font-black">
          {signature && <span className="mr-1 text-glow">★</span>}
          {move.name}
        </span>
        <span className="flex shrink-0 gap-0.5" aria-label={`costs ${cost} energy`}>
          {cost === 0 ? (
            <span className="text-[11px] font-bold text-mint">FREE</span>
          ) : (
            Array.from({ length: cost }, (_, i) => (
              <span key={i} className="h-2 w-2 rotate-45 bg-glow" />
            ))
          )}
        </span>
      </span>
      <span className="flex items-center justify-between text-xs text-white/70">
        <span className="truncate">{move.flavour}</span>
        {move.power > 0 && (
          <span
            className={`shrink-0 font-bold ${multiplier >= 2 ? 'text-mint' : multiplier < 1 ? 'text-coral' : 'text-white'}`}
          >
            {damage} dmg{tag ? ` ${tag}` : ''}
          </span>
        )}
      </span>
    </button>
  );
}

function ChooseReplacement({
  state,
  onPick,
}: {
  state: BattleState;
  onPick: (to: number) => void;
}) {
  return (
    <section className="rounded-3xl bg-panel p-4">
      <p className="mb-2 font-black">Who steps up next?</p>
      <div className="flex flex-wrap gap-2">
        {switchTargets(state, 0).map((to) => {
          const b = state.teams[0].battlers[to];
          return (
            <button
              key={to}
              type="button"
              onClick={() => onPick(to)}
              className="flex items-center gap-2 rounded-2xl bg-ink/50 p-2 pr-4 hover:bg-line"
            >
              <Avatar member={b.member} size={40} />
              <span className="font-bold">{b.member.name}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
