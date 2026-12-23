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
import { TYPE_COLOUR, TYPE_LABEL, type Move } from '@crewquest/pack-schema';
import { useEffect, useMemo, useState } from 'react';
import { narrate } from '@/lib/narrate';
import { saveResult } from '@/lib/record';
import { Avatar } from './Avatar';
import { HomeLink, Screen } from './Handheld';
import { TypeBadge } from './TypeBadge';

const LOG_LINES = 4;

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

  // Team select is a long page on a phone. Without this the battle would open part-way down.
  // In braces because newer browsers return a promise here, which React would take for a clean-up.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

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
    if (next.phase.kind === 'over') saveResult(next.phase.winner);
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
    <main className="flex min-h-dvh flex-col gap-2 p-3">
      <header className="flex items-center justify-between gap-2">
        <button type="button" onClick={onExit} className="gb-button shrink-0 py-1">
          ← Crew
        </button>
        <h1 className="sr-only">{title}</h1>
        <span
          className="gb-tag shrink-0"
          title="On an exact Initiative tie, this side goes first. Then it passes to the other side."
        >
          Ties: {state.firstOnTie === 0 ? 'you' : 'them'} first
        </span>
      </header>

      <Screen className="flex flex-col gap-5 p-2.5 pb-4">
        <SidePanel rules={rules} state={state} side={1} />
        <SidePanel rules={rules} state={state} side={0} />
      </Screen>

      <section aria-live="polite" className="gb-panel min-h-32 text-sm">
        {log.slice(-LOG_LINES).map((line, i, shown) => (
          <p
            key={log.length - shown.length + i}
            className={i === shown.length - 1 ? 'font-semibold' : 'text-slate'}
          >
            {line}
          </p>
        ))}
      </section>

      {phase.kind === 'over' && (
        <div className="flex flex-col items-center gap-3 gb-panel text-center">
          <p className="text-3xl font-bold">
            {phase.winner === 0 ? 'You win!' : phase.winner === 1 ? 'They win.' : 'A draw.'}
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={onExit} className="gb-button gb-green">
              Pick a new crew
            </button>
            <HomeLink />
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
      className={`flex items-end gap-2 ${side === 0 ? 'flex-row-reverse' : ''}`}
    >
      <div className="gb-frame min-w-0 flex-1 p-2 pb-2.5">
        <div className="flex flex-wrap items-center justify-between text-sm">
          <span className={side === 0 ? 'text-indigo' : 'text-ember'}>
            {side === 0 ? 'You' : 'Them'}
          </span>
          <Energy amount={team.energy} />
        </div>
        <p className="text-lg leading-tight">{b.member.name}</p>
        <div className="mt-1 flex flex-wrap items-center gap-1">
          {b.member.types.map((t) => (
            <TypeBadge key={t} type={t} />
          ))}
          {b.status && (
            <span className="gb-tag bg-ink text-paper">
              {b.status} · {b.statusTurns}
            </span>
          )}
          {b.streak > 0 && (
            <span className="gb-tag bg-gold" title="Hot streak: +10% damage a step">
              Hot ×{b.streak}
            </span>
          )}
        </div>
        <StaminaBar b={b} />
        <Stages b={b} />
      </div>
      <div className="flex w-24 shrink-0 flex-col items-center gap-2">
        <div className="relative">
          <span aria-hidden className="absolute -inset-x-2 -bottom-2 h-6 rounded-[50%] bg-ink/25" />
          <Avatar member={b.member} size={72} dim={b.hp === 0} />
        </div>
        <ul className="flex gap-2" aria-label="Bench">
          {team.battlers.map((x, i) =>
            i === team.active ? null : (
              <li key={i} className="w-10" title={x.member.friend}>
                <span className="sr-only">{x.member.friend}</span>
                <span className="flex justify-center">
                  <Avatar member={x.member} size={30} dim={x.hp === 0} />
                </span>
                <Bar value={x.hp} max={x.stats.stamina} />
              </li>
            ),
          )}
        </ul>
      </div>
    </section>
  );
}

function StaminaBar({ b }: { b: Battler }) {
  return (
    <div className="mt-2">
      <Bar value={b.hp} max={b.stats.stamina} />
      <p className="mt-0.5 text-right text-xs tabular-nums">
        {b.hp} / {b.stats.stamina} Stamina
      </p>
    </div>
  );
}

function Bar({ value, max }: { value: number; max: number }) {
  const pct = (100 * value) / max;
  const colour = pct > 50 ? 'bg-leaf' : pct > 20 ? 'bg-gold' : 'bg-ember';
  return (
    <div
      className="h-3 overflow-hidden rounded-full border-2 border-ink bg-white"
      role="meter"
      aria-valuenow={value}
      aria-valuemax={max}
      aria-valuemin={0}
    >
      <div
        className={`h-full transition-all duration-500 ${colour}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

function Stages({ b }: { b: Battler }) {
  const shown = (Object.entries(b.stages) as [string, number][]).filter(([, v]) => v !== 0);
  if (shown.length === 0) return null;
  return (
    <p className="mt-1 flex flex-wrap gap-1">
      {shown.map(([stat, v]) => (
        <span key={stat} className={`gb-tag ${v > 0 ? 'bg-leaf' : 'bg-ember text-paper'}`}>
          {stat} {v > 0 ? `+${v}` : v}
        </span>
      ))}
    </p>
  );
}

function Energy({ amount }: { amount: number }) {
  return (
    <span className="flex items-center gap-0.5" aria-label={`${amount} energy`}>
      {Array.from({ length: ENERGY_MAX }, (_, i) => (
        <span
          key={i}
          className={`size-3 rounded-full border-2 border-ink ${i < amount ? 'bg-gold' : 'bg-paper'}`}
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
          className="gb-button gb-amber"
        >
          Team up with {state.teams[0].battlers[combo.partner].member.friend}: {combo.combo.name}
          <span className="block text-sm">
            Power {combo.combo.power} · costs {combo.combo.cost} · once a battle
          </span>
        </button>
      )}
      <div className="grid grid-cols-2 gap-2">
        {switchTargets(state, 0).map((to) => (
          <button
            key={to}
            type="button"
            onClick={() => onAct({ kind: 'switch', to })}
            className="gb-button"
          >
            Tag in {state.teams[0].battlers[to].member.friend}
          </button>
        ))}
        <button
          type="button"
          onClick={() => onAct({ kind: 'rest' })}
          className="gb-button gb-violet col-span-2"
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
  const tag = multiplier >= 2 ? `×${multiplier}` : multiplier < 1 ? `×${multiplier}` : null;
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      title={move.flavour}
      className="gb-button flex flex-col px-2.5 py-1.5 text-left"
      style={{ '--gloss': move.type ? TYPE_COLOUR[move.type] : '#787898' } as React.CSSProperties}
    >
      <span className="leading-tight">
        {signature && <span className="mr-1 text-gold">★</span>}
        {move.name}
      </span>
      <span className="flex flex-wrap items-center gap-x-2 text-sm">
        {move.type && <span>{TYPE_LABEL[move.type]}</span>}
        {move.power > 0 && (
          <span className={multiplier >= 2 ? 'rounded bg-ink px-1.5 text-gold' : ''}>
            {damage} dmg{tag ? ` ${tag}` : ''}
          </span>
        )}
        <span className="ml-auto flex shrink-0 gap-0.5" aria-label={`costs ${cost} energy`}>
          {cost === 0 ? (
            <span className="text-sm">FREE</span>
          ) : (
            Array.from({ length: cost }, (_, i) => (
              <span key={i} className="h-3.5 w-3.5 rounded-full border-2 border-ink bg-gold" />
            ))
          )}
        </span>
      </span>
      {move.power === 0 && <span className="text-xs">{move.flavour}</span>}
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
    <section className="gb-panel">
      <p className="mb-3 font-bold">Who steps up next?</p>
      <div className="flex flex-wrap gap-2">
        {switchTargets(state, 0).map((to) => {
          const b = state.teams[0].battlers[to];
          return (
            <button
              key={to}
              type="button"
              onClick={() => onPick(to)}
              className="flex items-center gap-2 gb-frame p-2 pr-4 hover:bg-[#fff4c0]"
            >
              <Avatar member={b.member} size={40} />
              <span>{b.member.name}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
