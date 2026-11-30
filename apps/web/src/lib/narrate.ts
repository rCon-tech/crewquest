import type { BattleEvent, BattleState, Ruleset, Side } from '@crewquest/engine';
import { TYPE_LABEL } from '@crewquest/pack-schema';

const STAT_LABEL = { banter: 'Banter', composure: 'Composure', initiative: 'Initiative' } as const;
const STATUS_LABEL = { flustered: 'Flustered', hangry: 'Hangry', asleep: 'asleep' } as const;

/**
 * One line of battle text for an event, or null for events the screen shows without words.
 * `state` is the state after the events, used for names. Side 0 is the player.
 */
export function narrate(event: BattleEvent, state: BattleState, rules: Ruleset): string | null {
  const name = (side: Side, index?: number) => {
    const team = state.teams[side];
    const b = team.battlers[index ?? team.active];
    return side === 0 ? b.member.name : `Their ${b.member.name}`;
  };
  const whose = (side: Side) => (side === 0 ? 'Your' : 'Their');
  switch (event.kind) {
    case 'send-out':
      return `${name(event.side, event.index)} steps up!`;
    case 'withdraw':
      return `${name(event.side, event.index)} tags out.`;
    case 'move':
      return `${name(event.side)} uses ${rules.moves.get(event.moveId)?.name ?? event.moveId}!`;
    case 'combo': {
      const combo = rules.combos.find((c) => c.id === event.comboId);
      const mate = state.teams[event.side].battlers[event.partner].member.name;
      return `${name(event.side)} and ${mate} team up: ${combo?.name ?? 'Combo'}!`;
    }
    case 'damage':
      if (event.effectiveness >= 2) return 'It hits a nerve! Super effective.';
      if (event.effectiveness <= 0.5) return 'It barely lands.';
      return null;
    case 'hits':
      return `Hit ${event.count} times!`;
    case 'recoil':
      return `${name(event.side)} takes some of it back.`;
    case 'heal':
      return event.amount > 0 ? `${name(event.side)} gets ${event.amount} Stamina back.` : null;
    case 'status':
      return event.status === 'asleep'
        ? `${name(event.side)} nods off!`
        : `${name(event.side)} is ${STATUS_LABEL[event.status]}!`;
    case 'status-failed':
      return 'It doesn’t stick.';
    case 'status-damage':
      return `${name(event.side)} is running on empty.`;
    case 'status-end':
      return event.status === 'asleep'
        ? `${name(event.side)} wakes up.`
        : `${name(event.side)} is no longer ${STATUS_LABEL[event.status]}.`;
    case 'asleep':
      return `${name(event.side)} is fast asleep.`;
    case 'stat': {
      const up = event.change > 0;
      const big = Math.abs(event.change) > 1 ? ' sharply' : '';
      return `${name(event.side)}’s ${STAT_LABEL[event.stat]} ${up ? 'rose' : 'fell'}${big}.`;
    }
    case 'stat-limit':
      return `${name(event.side)}’s ${STAT_LABEL[event.stat]} won’t go any ${event.rising ? 'higher' : 'lower'}.`;
    case 'streak':
      return event.streak > 1 ? `${name(event.side)} is on a hot streak (${event.streak})!` : null;
    case 'streak-broken':
      return `${name(event.side)}’s streak is over.`;
    case 'energy':
      return null;
    case 'rest':
      return `${whose(event.side)} side catches its breath.`;
    case 'faint':
      return `${name(event.side)} is out of the game!`;
    case 'win':
      return event.winner === 'draw'
        ? 'Nobody is left standing. It’s a draw.'
        : event.winner === 0
          ? 'You win!'
          : 'They win this one.';
  }
}

export const typeLabel = (t: keyof typeof TYPE_LABEL) => TYPE_LABEL[t];
