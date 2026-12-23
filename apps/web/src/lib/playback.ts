import {
  activeBattler,
  type BattleEvent,
  type BattleState,
  type Ruleset,
  type Side,
} from '@crewquest/engine';
import type { CrewType, StagedStat, Status } from '@crewquest/pack-schema';
import { narrate } from './narrate';

/**
 * Turns what the engine worked out in one go into steps the screen plays one at a time: a line of
 * text, what moves on the stage, and what the bars show by then. No drawing or timers here.
 */

/** What the screen shows of one creature. */
export type Shown = {
  hp: number;
  status: Status | null;
  statusTurns: number;
  streak: number;
  stages: Record<StagedStat, number>;
};

export type View = {
  /** Who is out, by place in the team. */
  active: [number, number];
  /** Whether they are standing on the stage. False before they arrive and once they're out. */
  up: [boolean, boolean];
  energy: [number, number];
  battlers: [Shown[], Shown[]];
};

/** What the stage plays. Sides and places in the team, never names or files. */
export type Cue =
  | { kind: 'versus' }
  | { kind: 'enter'; side: Side; index: number }
  | { kind: 'leave'; side: Side; index: number }
  /** The close-up before a signature move or a team-up. */
  | { kind: 'close-up'; side: Side; who: number[]; title: string; type: CrewType | null }
  /** `wait` is how long before the move leaves, so its name can be read first. */
  | { kind: 'attack'; side: Side; type: CrewType | null; big: boolean; mate?: number; wait: number }
  | { kind: 'cast'; side: Side; type: CrewType | null; wait: number }
  | { kind: 'hit'; side: Side; type: CrewType | null; amount: number; strength: Strength }
  | { kind: 'hurt'; side: Side; amount: number }
  | { kind: 'heal'; side: Side; amount: number }
  | { kind: 'stat'; side: Side; rising: boolean }
  | { kind: 'status'; side: Side; status: Status }
  | { kind: 'streak'; side: Side }
  | { kind: 'rest'; side: Side }
  | { kind: 'knock-out'; side: Side }
  | { kind: 'win'; winner: Side | 'draw' };

export type Strength = 'weak' | 'normal' | 'strong' | 'huge';

export type Step = {
  /** The line to type out, or null to leave the last one up. */
  text: string | null;
  cue: Cue | null;
  view: View;
  /** How long it stays up at normal speed, unless the player taps on. */
  ms: number;
};

export const TYPE_MS = 28;
/** From the moment a move leaves until it lands. */
export const FLIGHT_MS = 620;
export const CLOSE_UP_MS = 1900;

/** Long enough to type a line and then read it. */
export const readingTime = (text: string) => 1150 + 45 * text.length;

export function viewOf(state: BattleState): View {
  const side = (s: Side): Shown[] =>
    state.teams[s].battlers.map((b) => ({
      hp: b.hp,
      status: b.status,
      statusTurns: b.statusTurns,
      streak: b.streak,
      stages: { ...b.stages },
    }));
  return {
    active: [state.teams[0].active, state.teams[1].active],
    up: [activeBattler(state, 0).hp > 0, activeBattler(state, 1).hp > 0],
    energy: [state.teams[0].energy, state.teams[1].energy],
    battlers: [side(0), side(1)],
  };
}

/** The view before anyone has walked on. */
export const emptyStage = (state: BattleState): View => ({ ...viewOf(state), up: [false, false] });

/** The view once an event has happened. The view passed in is left alone. */
export function applyEvent(before: View, e: BattleEvent): View {
  const view = structuredClone(before);
  if (e.kind === 'win') return view;
  const { side } = e;
  const b = view.battlers[side][view.active[side]];
  switch (e.kind) {
    case 'send-out':
      view.active[side] = e.index;
      view.up[side] = true;
      break;
    case 'withdraw':
      view.up[side] = false;
      b.streak = 0;
      b.stages = { banter: 0, composure: 0, initiative: 0 };
      break;
    case 'damage':
    case 'recoil':
    case 'heal':
    case 'status-damage':
      b.hp = e.hp;
      break;
    case 'status':
      b.status = e.status;
      b.statusTurns = 0;
      break;
    case 'status-end':
      b.status = null;
      break;
    case 'stat':
      b.stages[e.stat] += e.change;
      break;
    case 'streak':
      b.streak = e.streak;
      break;
    case 'streak-broken':
      b.streak = 0;
      break;
    case 'energy':
      view.energy[side] = e.energy;
      break;
    case 'faint':
      view.up[side] = false;
      break;
  }
  return view;
}

/**
 * The steps for some events. `before` is what the screen shows now, and `after` is the state once
 * all of them have happened.
 */
export function playback(
  rules: Ruleset,
  before: View,
  after: BattleState,
  events: readonly BattleEvent[],
): Step[] {
  const steps: Step[] = [];
  let view = before;
  /** The type of the move being played, for the hits that follow it. */
  let type: CrewType | null = null;
  let big = false;
  const add = (text: string | null, cue: Cue | null, ms: number) =>
    steps.push({ text, cue, view, ms });

  for (const e of events) {
    view = applyEvent(view, e);
    // Names come from who was out at that moment, not who was left standing at the end.
    const then = {
      ...after,
      teams: after.teams.map((t, side) => ({ ...t, active: view.active[side as Side] })),
    } as BattleState;
    const text = narrate(e, then, rules);
    const read = text ? readingTime(text) : 0;

    switch (e.kind) {
      case 'move': {
        const { member } = activeBattler(then, e.side);
        const move = rules.moves.get(e.moveId);
        type = move?.type ?? null;
        big = member.signature.id === e.moveId;
        if (big) {
          const who = [view.active[e.side]];
          add(text, { kind: 'close-up', side: e.side, who, title: move?.name ?? '', type }, CLOSE_UP_MS); // prettier-ignore
        }
        const wait = big ? 120 : (text?.length ?? 0) * TYPE_MS + 160;
        const cue = { side: e.side, type, wait };
        add(
          big ? null : text,
          move && move.power > 0 ? { kind: 'attack', big, ...cue } : { kind: 'cast', ...cue },
          wait + FLIGHT_MS,
        );
        break;
      }
      case 'combo': {
        const combo = rules.combos.find((c) => c.id === e.comboId);
        type = combo?.type ?? null;
        big = true;
        const who = [view.active[e.side], e.partner];
        add(text, { kind: 'close-up', side: e.side, who, title: combo?.name ?? '', type }, CLOSE_UP_MS + 300); // prettier-ignore
        add(null, { kind: 'attack', side: e.side, type, big, mate: e.partner, wait: 300 }, 300 + FLIGHT_MS); // prettier-ignore
        break;
      }
      case 'damage': {
        const strength: Strength =
          e.effectiveness >= 2 ? (big ? 'huge' : 'strong') : e.effectiveness <= 0.5 ? 'weak' : big ? 'strong' : 'normal'; // prettier-ignore
        const cue: Cue = { kind: 'hit', side: e.side, type, amount: e.amount, strength };
        add(text, cue, Math.max(text ? read : 0, big ? 1000 : 780));
        break;
      }
      case 'energy':
        // Paying for a move shows with the move. Anything else is worth a beat of its own.
        if (e.change > 0) add(null, null, 260);
        break;
      case 'streak':
        // Said once. After that the flames and the counter say it, and the turn keeps moving.
        if (e.streak === 2) add(text, cueFor(e), read);
        else add(null, cueFor(e), 500);
        break;
      case 'streak-broken':
        // No need to say so about someone who is about to fall over.
        add(view.battlers[e.side][view.active[e.side]].hp > 0 ? text : null, null, read);
        break;
      default:
        add(text, cueFor(e), Math.max(read, MINIMUM[e.kind] ?? 0));
    }
  }
  return merged(steps);
}

const MINIMUM: Partial<Record<BattleEvent['kind'], number>> = {
  'send-out': 1100,
  withdraw: 800,
  faint: 1700,
};

function cueFor(e: BattleEvent): Cue | null {
  switch (e.kind) {
    case 'send-out':
      return { kind: 'enter', side: e.side, index: e.index };
    case 'withdraw':
      return { kind: 'leave', side: e.side, index: e.index };
    case 'recoil':
    case 'status-damage':
      return { kind: 'hurt', side: e.side, amount: e.amount };
    case 'heal':
      return e.amount > 0 ? { kind: 'heal', side: e.side, amount: e.amount } : null;
    case 'status':
      return { kind: 'status', side: e.side, status: e.status };
    case 'asleep':
      return { kind: 'status', side: e.side, status: 'asleep' };
    case 'stat':
      return { kind: 'stat', side: e.side, rising: e.change > 0 };
    case 'streak':
      return { kind: 'streak', side: e.side };
    case 'rest':
      return { kind: 'rest', side: e.side };
    case 'faint':
      return { kind: 'knock-out', side: e.side };
    case 'win':
      return { kind: 'win', winner: e.winner };
    default:
      return null;
  }
}

/** Drops steps that show nothing, handing what they changed to the step before. */
function merged(steps: Step[]): Step[] {
  const out: Step[] = [];
  for (const step of steps) {
    const last = out.at(-1);
    if (last && !step.text && !step.cue) {
      last.view = step.view;
      continue;
    }
    if (step.ms > 0) out.push(step);
  }
  return out;
}
