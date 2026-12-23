'use client';

import {
  activeBattler,
  availableCombo,
  effectiveness,
  legalActions,
  moveCost,
  movesOf,
  switchTargets,
  type Action,
  type BattleState,
  type Ruleset,
} from '@crewquest/engine';
import { TYPE_COLOUR, TYPE_LABEL, type Move } from '@crewquest/pack-schema';
import { useState } from 'react';
import { Avatar } from './Avatar';

const gloss = (colour: string) => ({ '--gloss': colour }) as React.CSSProperties;

export function Actions({
  rules,
  state,
  waiting,
  onAct,
}: {
  rules: Ruleset;
  state: BattleState;
  /** The turn is still playing out. */
  waiting: boolean;
  onAct: (a: Action) => void;
}) {
  const [swapping, setSwapping] = useState(false);
  const me = activeBattler(state, 0);
  const foe = activeBattler(state, 1);
  const legal = legalActions(rules, state, 0);
  const can = (a: Action) => legal.some((x) => JSON.stringify(x) === JSON.stringify(a));
  const combo = availableCombo(rules, state, 0);
  const bench = switchTargets(state, 0);
  const against = (type: Move['type']) => effectiveness(rules.chart, type, foe.member.types);

  if (swapping && !waiting) {
    return (
      <section aria-label="Swap" className="flex flex-col gap-2">
        <Bench state={state} onPick={(to) => onAct({ kind: 'switch', to })} />
        <button type="button" className="gb-button gb-violet" onClick={() => setSwapping(false)}>
          ← Back to moves
        </button>
      </section>
    );
  }
  return (
    <section
      className={`flex flex-col gap-1 transition-opacity duration-200 ${waiting ? 'opacity-45' : ''}`}
      aria-label="Your move"
      inert={waiting}
    >
      <div className="grid grid-cols-2 gap-x-2 gap-y-1">
        {movesOf(rules, me.member).map((m, index) => (
          <MoveButton
            key={m.id}
            move={m}
            cost={moveCost(me, m)}
            against={m.power > 0 ? against(m.type) : null}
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
          className="gb-button gb-combo flex items-center gap-2 px-2 py-1 text-left"
        >
          <Avatar member={me.member} size={34} />
          <Avatar member={state.teams[0].battlers[combo.partner].member} size={34} />
          <span className="min-w-0 flex-1 leading-none">
            <span className="block truncate text-lg leading-none">Team up: {combo.combo.name}</span>
            <span className="text-xs">
              <Effect against={against(combo.combo.type)} /> · once a battle
            </span>
          </span>
          <Cost cost={combo.combo.cost} />
        </button>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={bench.length === 0}
          onClick={() => setSwapping(true)}
          className="gb-button gb-green py-1"
        >
          ⇄ Swap
        </button>
        <button
          type="button"
          onClick={() => onAct({ kind: 'rest' })}
          className="gb-button gb-violet px-1 py-1"
          title="Skip your move for 1 extra energy"
        >
          Breather +1 <span className="gb-pip gb-pip-on inline-block align-middle" />
        </button>
      </div>
    </section>
  );
}

function Cost({ cost }: { cost: number }) {
  if (cost === 0) return <span className="ml-auto text-xs">FREE</span>;
  return (
    <span className="ml-auto flex shrink-0 gap-0.5" role="img" aria-label={`costs ${cost} energy`}>
      {Array.from({ length: cost }, (_, i) => (
        <span key={i} className="gb-pip gb-pip-on" />
      ))}
    </span>
  );
}

/** How well an attack's type works on whoever it would hit, in words rather than numbers. */
function Effect({ against }: { against: number }) {
  if (against > 1) return <span className="text-gold">Super effective</span>;
  return against < 1 ? <span className="opacity-75">Not effective</span> : <span>Normal</span>;
}

function MoveButton({
  move,
  cost,
  against,
  signature,
  disabled,
  onClick,
}: {
  move: Move;
  cost: number;
  /** How well its type works on whoever it would hit, or null if it doesn't attack. */
  against: number | null;
  signature: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      title={move.flavour}
      className={`gb-button flex h-[3.9rem] flex-col justify-between px-2 py-0.5 text-left ${signature ? 'gb-signature' : ''}`}
      style={gloss(move.type ? TYPE_COLOUR[move.type] : '#686890')}
    >
      <span className="line-clamp-2 text-[1.25rem] leading-[0.85]">
        {signature && <span className="text-gold">★ </span>}
        {move.name}
      </span>
      <span className="flex w-full items-center gap-1.5 text-xs leading-none">
        {against !== null ? (
          <Effect against={against} />
        ) : (
          <span>{move.type ? TYPE_LABEL[move.type] : 'Help'}</span>
        )}
        <Cost cost={cost} />
      </span>
    </button>
  );
}

function Bench({ state, onPick }: { state: BattleState; onPick: (to: number) => void }) {
  return (
    <div className="flex flex-col gap-1">
      {switchTargets(state, 0).map((to) => {
        const b = state.teams[0].battlers[to];
        return (
          <button
            key={to}
            type="button"
            onClick={() => onPick(to)}
            className="gb-button flex items-center gap-3 px-2 py-1.5 text-left"
            style={gloss(b.member.colour)}
          >
            <Avatar member={b.member} size={52} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xl leading-tight">{b.member.name}</span>
              <span className="text-xs">
                {b.member.types.map((t) => TYPE_LABEL[t]).join(' / ')} · {b.hp}/{b.stats.stamina}{' '}
                Stamina
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function ChooseReplacement({
  state,
  onPick,
}: {
  state: BattleState;
  onPick: (to: number) => void;
}) {
  return (
    <section aria-label="Who steps up next?">
      <Bench state={state} onPick={onPick} />
    </section>
  );
}
