import type {
  BaseStats,
  CastMember,
  Combo,
  Move,
  StagedStat,
  Status,
} from '@crewquest/pack-schema';
import { Rng } from './rng';
import { effectiveness, memberOrThrow, movesOf, type Ruleset } from './ruleset';
import { LEVEL, levelStats } from './stats';

/**
 * The CrewQuest battle engine. Pure and seeded: the same ruleset, teams, seed and actions always
 * give the same battle. The rules, in short:
 *
 * - Teams of up to 3, one out at a time.
 * - Each side shares one energy pool. It starts at ENERGY_START, refills by ENERGY_PER_TURN at
 *   the end of every turn (up to ENERGY_MAX), and moves spend it. Resting adds REST_ENERGY now.
 * - Damage has no random roll: power × Banter ÷ Composure, times type and same-type bonuses.
 * - No critical hits. A creature that lands damage on consecutive turns builds a visible hot
 *   streak, +10% a step up to +30%; switching out or taking a super-effective hit ends it.
 * - Order: switches and rests, then move priority, then Initiative. On an exact tie the side
 *   shown as "first on a tie" goes first, and the tie-break passes to the other side.
 * - A group combo: once a battle, two friends with a combo can team up while both stand.
 */

export type Side = 0 | 1;
export const TEAM_SIZE = 3;
export const ENERGY_START = 2;
export const ENERGY_PER_TURN = 2;
export const ENERGY_MAX = 6;
export const REST_ENERGY = 1;
export const DAMAGE_SCALE = 0.6;
export const SAME_TYPE_BONUS = 1.25;
export const STREAK_MAX = 3;
export const STREAK_STEP = 0.1;
/** Stat stages run from −3 to +3, each ±50%. */
export const MAX_STAGE = 3;
/** How many turns Flustered and Hangry last. */
export const STATUS_TURNS = 3;
/** How many of its own turns a sleeper misses. */
export const SLEEP_TURNS = 2;
export const HANGRY_BANTER = 1.25;
export const HANGRY_DRAIN = 1 / 12;

export interface Battler {
  member: CastMember;
  level: number;
  stats: BaseStats;
  hp: number;
  status: Status | null;
  /** Turns of the status left. */
  statusTurns: number;
  stages: Record<StagedStat, number>;
  streak: number;
  /** The turn it was last sent in on, so the CPU doesn't swap it straight back out. */
  cameIn?: number;
}

export interface Team {
  battlers: Battler[];
  active: number;
  energy: number;
  comboUsed: boolean;
}

export type Phase =
  | { kind: 'choose' }
  /** These sides must send in a replacement for a fainted creature before the next turn. */
  | { kind: 'replace'; sides: Side[] }
  | { kind: 'over'; winner: Side | 'draw' };

export interface BattleState {
  teams: [Team, Team];
  turn: number;
  phase: Phase;
  rng: number;
  /** Who acts first on an exact Initiative tie. Shown on screen. */
  firstOnTie: Side;
}

export type Action =
  | { kind: 'move'; index: number }
  | { kind: 'combo'; id: string }
  | { kind: 'switch'; to: number }
  /** Skip the turn to get REST_ENERGY extra energy. Always allowed. */
  | { kind: 'rest' };

/** A creature joining a battle: a cast id at level 50 and full health, or with story-mode state. */
export type Entrant =
  | string
  | { id: string; level?: number; hp?: number; status?: Status | null; statusTurns?: number };

export type BattleEvent =
  | { kind: 'send-out'; side: Side; index: number }
  | { kind: 'withdraw'; side: Side; index: number }
  | { kind: 'move'; side: Side; moveId: string }
  | { kind: 'combo'; side: Side; comboId: string; partner: number }
  | {
      kind: 'damage';
      side: Side;
      amount: number;
      hp: number;
      effectiveness: number;
      streak: number;
    }
  | { kind: 'hits'; side: Side; count: number }
  | { kind: 'recoil'; side: Side; amount: number; hp: number }
  | { kind: 'heal'; side: Side; amount: number; hp: number }
  | { kind: 'status'; side: Side; status: Status }
  | { kind: 'status-failed'; side: Side }
  | { kind: 'status-damage'; side: Side; amount: number; hp: number }
  | { kind: 'status-end'; side: Side; status: Status }
  | { kind: 'asleep'; side: Side }
  | { kind: 'stat'; side: Side; stat: StagedStat; change: number }
  | { kind: 'stat-limit'; side: Side; stat: StagedStat; rising: boolean }
  | { kind: 'streak'; side: Side; streak: number }
  | { kind: 'streak-broken'; side: Side }
  | { kind: 'energy'; side: Side; change: number; energy: number }
  | { kind: 'rest'; side: Side }
  | { kind: 'faint'; side: Side }
  | { kind: 'win'; winner: Side | 'draw' };

const other = (side: Side): Side => (side === 0 ? 1 : 0);
const NO_STAGES = (): Record<StagedStat, number> => ({ banter: 0, composure: 0, initiative: 0 });

function makeBattler(rules: Ruleset, entry: Entrant): Battler {
  const e = typeof entry === 'string' ? { id: entry } : entry;
  const member = memberOrThrow(rules, e.id);
  const level = e.level ?? LEVEL;
  const stats = levelStats(member.base, level);
  const status = e.status ?? null;
  return {
    member,
    level,
    stats,
    hp: Math.max(0, Math.min(stats.stamina, e.hp ?? stats.stamina)),
    status,
    statusTurns: status ? (e.statusTurns ?? (status === 'asleep' ? SLEEP_TURNS : STATUS_TURNS)) : 0,
    stages: NO_STAGES(),
    streak: 0,
  };
}

/** Starts a battle. Each team lists its picks with the lead first. */
export function startBattle(
  rules: Ruleset,
  teams: [Entrant[], Entrant[]],
  seed: number,
): { state: BattleState; events: BattleEvent[] } {
  for (const team of teams) {
    if (team.length < 1 || team.length > TEAM_SIZE) {
      throw new Error(`A team needs 1 to ${TEAM_SIZE} creatures`);
    }
  }
  const sides = teams.map((t) => t.map((e) => makeBattler(rules, e)));
  const lead = (battlers: Battler[]) =>
    Math.max(
      0,
      battlers.findIndex((b) => b.hp > 0),
    );
  const team = (battlers: Battler[]): Team => ({
    battlers,
    active: lead(battlers),
    energy: ENERGY_START,
    comboUsed: false,
  });
  const rng = new Rng(seed);
  const state: BattleState = {
    teams: [team(sides[0]), team(sides[1])],
    turn: 1,
    phase: { kind: 'choose' },
    firstOnTie: rng.chance(0.5) ? 0 : 1,
    rng: rng.state,
  };
  return {
    state,
    events: [
      { kind: 'send-out', side: 1, index: state.teams[1].active },
      { kind: 'send-out', side: 0, index: state.teams[0].active },
    ],
  };
}

export function activeBattler(state: BattleState, side: Side): Battler {
  const team = state.teams[side];
  return team.battlers[team.active];
}

/** +1 is 1.5x, +3 is 2.5x, −1 is 1/1.5, −3 is 1/2.5. */
export function stageMultiplier(stage: number): number {
  return stage >= 0 ? 1 + stage / 2 : 1 / (1 - stage / 2);
}

export function effectiveStat(b: Battler, stat: StagedStat): number {
  let value = b.stats[stat] * stageMultiplier(b.stages[stat]);
  if (stat === 'initiative' && b.status === 'flustered') value /= 2;
  if (stat === 'banter' && b.status === 'hangry') value *= HANGRY_BANTER;
  return value;
}

/** What a move costs this battler right now: Flustered adds 1. */
export function moveCost(b: Battler, move: Move): number {
  return move.cost + (b.status === 'flustered' ? 1 : 0);
}

/** Bench indices a side could switch to: not active and not fainted. */
export function switchTargets(state: BattleState, side: Side): number[] {
  const team = state.teams[side];
  return team.battlers.flatMap((b, i) => (i !== team.active && b.hp > 0 ? [i] : []));
}

/** How many of a side's creatures can still battle, the one out included. */
export function standing(state: BattleState, side: Side): number {
  return Math.max(1, state.teams[side].battlers.filter((b) => b.hp > 0).length);
}

/** The combo the side's active creature could start now, with the partner's bench index. */
export function availableCombo(
  rules: Ruleset,
  state: BattleState,
  side: Side,
): { combo: Combo; partner: number } | null {
  const team = state.teams[side];
  if (team.comboUsed) return null;
  const me = activeBattler(state, side);
  for (const combo of rules.combos) {
    if (!combo.members.includes(me.member.id)) continue;
    const partnerId = combo.members.find((id) => id !== me.member.id);
    const partner = team.battlers.findIndex(
      (b, i) => i !== team.active && b.member.id === partnerId && b.hp > 0,
    );
    if (partner >= 0 && team.energy >= combo.cost) return { combo, partner };
  }
  return null;
}

/** Everything a side may do this turn. */
export function legalActions(rules: Ruleset, state: BattleState, side: Side): Action[] {
  const b = activeBattler(state, side);
  const energy = state.teams[side].energy;
  const moves = movesOf(rules, b.member).flatMap((m, index) =>
    moveCost(b, m) <= energy ? [{ kind: 'move' as const, index }] : [],
  );
  const combo = availableCombo(rules, state, side);
  const switches = switchTargets(state, side).map((to) => ({ kind: 'switch' as const, to }));
  return [
    ...moves,
    ...(combo ? [{ kind: 'combo' as const, id: combo.combo.id }] : []),
    ...switches,
    { kind: 'rest' },
  ];
}

function isLegal(rules: Ruleset, state: BattleState, side: Side, action: Action): boolean {
  return legalActions(rules, state, side).some((a) => JSON.stringify(a) === JSON.stringify(action));
}

/** Whether a creature's team still has a given castmate standing, the creature itself aside. */
function partnerStanding(team: Team, self: Battler, partnerId: string): boolean {
  return team.battlers.some((b) => b !== self && b.member.id === partnerId && b.hp > 0);
}

/**
 * Damage for one hit. No random roll: what you see on the card is what you get.
 * `banter` overrides the attacker's own (combos average both friends').
 */
export function computeDamage(
  rules: Ruleset,
  attacker: Battler,
  defender: Battler,
  move: Pick<Move, 'power' | 'type'>,
  options: { banter?: number; sameType?: boolean; factor?: number } = {},
): number {
  const a = options.banter ?? effectiveStat(attacker, 'banter');
  const d = effectiveStat(defender, 'composure');
  const sameType =
    (options.sameType ??
    (move.type !== null && (attacker.member.types as string[]).includes(move.type)))
      ? SAME_TYPE_BONUS
      : 1;
  const type = effectiveness(rules.chart, move.type, defender.member.types);
  const streak = 1 + STREAK_STEP * attacker.streak;
  return Math.max(
    1,
    Math.floor(
      move.power * DAMAGE_SCALE * (a / d) * sameType * type * streak * (options.factor ?? 1),
    ),
  );
}

/**
 * The total damage a move would do right now from `side`'s active creature to the other side's,
 * counting multi-hits, crew hits and partner bonuses. Exact, because damage has no roll: the
 * battle screen shows this number on the move button.
 */
export function moveDamage(rules: Ruleset, state: BattleState, side: Side, move: Move): number {
  if (move.power === 0) return 0;
  const user = activeBattler(state, side);
  const target = activeBattler(state, other(side));
  const multi = move.effects.find((e) => e.kind === 'multi');
  const crew = move.effects.some((e) => e.kind === 'crew');
  const hits = multi?.kind === 'multi' ? multi.hits : crew ? standing(state, side) : 1;
  const partner = move.effects.find((e) => e.kind === 'partner');
  const factor =
    partner?.kind === 'partner' && partnerStanding(state.teams[side], user, partner.partner)
      ? partner.factor
      : 1;
  return computeDamage(rules, user, target, move, { factor }) * hits;
}

class Turn {
  events: BattleEvent[] = [];
  rng: Rng;
  /** Sides whose active creature landed damage this turn, for hot streaks. */
  landed = new Set<Side>();

  constructor(
    public rules: Ruleset,
    public state: BattleState,
  ) {
    this.rng = new Rng(state.rng);
  }

  active(side: Side) {
    return activeBattler(this.state, side);
  }

  team(side: Side) {
    return this.state.teams[side];
  }

  changeEnergy(side: Side, amount: number) {
    const team = this.team(side);
    const before = team.energy;
    team.energy = Math.max(0, Math.min(ENERGY_MAX, before + amount));
    if (team.energy !== before) {
      this.events.push({ kind: 'energy', side, change: team.energy - before, energy: team.energy });
    }
  }

  switchIn(side: Side, to: number) {
    const team = this.team(side);
    const leaving = team.battlers[team.active];
    if (leaving.hp > 0) {
      this.events.push({ kind: 'withdraw', side, index: team.active });
      // Stat stages and streaks don't survive a switch; statuses do.
      leaving.stages = NO_STAGES();
      leaving.streak = 0;
    }
    team.active = to;
    team.battlers[to].cameIn = this.state.turn;
    this.events.push({ kind: 'send-out', side, index: to });
  }

  applyDamage(side: Side, amount: number): number {
    const b = this.active(side);
    const dealt = Math.min(b.hp, amount);
    b.hp -= dealt;
    return dealt;
  }

  /** Returns false if the creature can't act this turn. */
  canAct(side: Side): boolean {
    const b = this.active(side);
    if (b.status === 'asleep') {
      this.events.push({ kind: 'asleep', side });
      b.statusTurns--;
      if (b.statusTurns <= 0) this.endStatus(side);
      return false;
    }
    return true;
  }

  endStatus(side: Side) {
    const b = this.active(side);
    if (!b.status) return;
    this.events.push({ kind: 'status-end', side, status: b.status });
    b.status = null;
    b.statusTurns = 0;
  }

  useMove(side: Side, index: number) {
    const user = this.active(side);
    if (user.hp === 0 || !this.canAct(side)) return;
    const move = movesOf(this.rules, user.member)[index];
    const cost = moveCost(user, move);
    if (cost > 0) this.changeEnergy(side, -cost);
    this.events.push({ kind: 'move', side, moveId: move.id });
    this.execute(side, move);
  }

  useCombo(side: Side, comboId: string) {
    const user = this.active(side);
    if (user.hp === 0 || !this.canAct(side)) return;
    const found = availableCombo(this.rules, this.state, side);
    // The partner may have fainted earlier this turn: the combo fizzles and nothing is spent.
    if (!found || found.combo.id !== comboId) return;
    const { combo, partner } = found;
    const team = this.team(side);
    team.comboUsed = true;
    this.changeEnergy(side, -combo.cost);
    this.events.push({ kind: 'combo', side, comboId, partner });
    const foeSide = other(side);
    const foe = this.active(foeSide);
    if (foe.hp === 0) return;
    const mate = team.battlers[partner];
    const banter = (effectiveStat(user, 'banter') + effectiveStat(mate, 'banter')) / 2;
    const sameType = [...user.member.types, ...mate.member.types].includes(combo.type);
    const amount = computeDamage(this.rules, user, foe, combo, { banter, sameType });
    this.hit(side, combo.type, amount);
  }

  /** Lands one hit on the other side's active creature. */
  hit(side: Side, type: Move['type'], amount: number): number {
    const foeSide = other(side);
    const foe = this.active(foeSide);
    const dealt = this.applyDamage(foeSide, amount);
    const eff = effectiveness(this.rules.chart, type, foe.member.types);
    this.events.push({
      kind: 'damage',
      side: foeSide,
      amount,
      hp: foe.hp,
      effectiveness: eff,
      streak: this.active(side).streak,
    });
    if (eff >= 2 && foe.streak > 0) {
      foe.streak = 0;
      this.events.push({ kind: 'streak-broken', side: foeSide });
    }
    if (dealt > 0) this.landed.add(side);
    return dealt;
  }

  /** Everything a move does once it's been called: damage, then its effects in order. */
  execute(side: Side, move: Move) {
    const user = this.active(side);
    const foeSide = other(side);
    const foe = this.active(foeSide);
    let dealt = 0;

    if (move.power > 0 && foe.hp > 0) {
      const multi = move.effects.find((e) => e.kind === 'multi');
      const crew = move.effects.some((e) => e.kind === 'crew');
      const hits = multi?.kind === 'multi' ? multi.hits : crew ? standing(this.state, side) : 1;
      const partner = move.effects.find((e) => e.kind === 'partner');
      const factor =
        partner?.kind === 'partner' && partnerStanding(this.team(side), user, partner.partner)
          ? partner.factor
          : 1;
      let count = 0;
      for (let i = 0; i < hits && foe.hp > 0; i++) {
        dealt += this.hit(side, move.type, computeDamage(this.rules, user, foe, move, { factor }));
        count++;
      }
      if (hits > 1) this.events.push({ kind: 'hits', side: foeSide, count });
    }

    for (const effect of move.effects) {
      switch (effect.kind) {
        case 'recoil': {
          if (dealt === 0) break;
          const amount = this.applyDamage(side, Math.max(1, Math.floor(dealt * effect.fraction)));
          this.events.push({ kind: 'recoil', side, amount, hp: user.hp });
          break;
        }
        case 'heal': {
          if (user.hp === 0) break;
          const amount = Math.min(
            user.stats.stamina - user.hp,
            Math.floor(user.stats.stamina * effect.fraction),
          );
          user.hp += amount;
          this.events.push({ kind: 'heal', side, amount, hp: user.hp });
          break;
        }
        case 'status': {
          if (foe.hp === 0) break;
          if (effect.chance < 1 && !this.rng.chance(effect.chance)) break;
          if (foe.status !== null) {
            if (move.power === 0) this.events.push({ kind: 'status-failed', side: foeSide });
            break;
          }
          foe.status = effect.status;
          foe.statusTurns = effect.status === 'asleep' ? SLEEP_TURNS : STATUS_TURNS;
          this.events.push({ kind: 'status', side: foeSide, status: effect.status });
          break;
        }
        case 'stat': {
          const targetSide = effect.target === 'self' ? side : foeSide;
          const target = this.active(targetSide);
          if (target.hp === 0) break;
          if (effect.chance < 1 && !this.rng.chance(effect.chance)) break;
          const before = target.stages[effect.stat];
          const after = Math.max(-MAX_STAGE, Math.min(MAX_STAGE, before + effect.stages));
          if (after === before) {
            this.events.push({
              kind: 'stat-limit',
              side: targetSide,
              stat: effect.stat,
              rising: effect.stages > 0,
            });
          } else {
            target.stages[effect.stat] = after;
            this.events.push({
              kind: 'stat',
              side: targetSide,
              stat: effect.stat,
              change: after - before,
            });
          }
          break;
        }
        case 'energy':
          this.changeEnergy(effect.target === 'self' ? side : foeSide, effect.amount);
          break;
        default:
          // multi, crew and partner shape the damage above.
          break;
      }
    }
  }

  /** Streaks, Hangry's drain, status countdowns and the energy refill. */
  endOfTurn() {
    for (const side of [0, 1] as Side[]) {
      const b = this.active(side);
      if (b.hp > 0) {
        if (this.landed.has(side)) {
          if (b.streak < STREAK_MAX) {
            b.streak++;
            this.events.push({ kind: 'streak', side, streak: b.streak });
          }
        } else if (b.streak > 0) {
          b.streak = 0;
          this.events.push({ kind: 'streak-broken', side });
        }
      }
      if (b.hp > 0 && b.status === 'hangry') {
        const amount = this.applyDamage(
          side,
          Math.max(1, Math.floor(b.stats.stamina * HANGRY_DRAIN)),
        );
        this.events.push({ kind: 'status-damage', side, amount, hp: b.hp });
      }
      if (b.hp > 0 && (b.status === 'hangry' || b.status === 'flustered')) {
        b.statusTurns--;
        if (b.statusTurns <= 0) this.endStatus(side);
      }
    }
    for (const side of [0, 1] as Side[]) this.changeEnergy(side, ENERGY_PER_TURN);
  }

  /** Records faints and works out the next phase. */
  settle() {
    const needs: Side[] = [];
    const out: Side[] = [];
    for (const side of [0, 1] as Side[]) {
      const team = this.team(side);
      if (team.battlers.every((x) => x.hp === 0)) out.push(side);
      else if (team.battlers[team.active].hp === 0) needs.push(side);
    }
    if (out.length > 0) {
      const winner: Side | 'draw' = out.length === 2 ? 'draw' : other(out[0]);
      this.state.phase = { kind: 'over', winner };
      this.events.push({ kind: 'win', winner });
    } else if (needs.length > 0) {
      this.state.phase = { kind: 'replace', sides: needs };
    } else {
      this.state.phase = { kind: 'choose' };
    }
  }

  finish(): { state: BattleState; events: BattleEvent[] } {
    this.state.rng = this.rng.state;
    return { state: this.state, events: this.events };
  }
}

function pushFaints(turn: Turn, fainted: Set<Side>) {
  for (const side of [0, 1] as Side[]) {
    if (!fainted.has(side) && turn.active(side).hp === 0) {
      fainted.add(side);
      turn.events.push({ kind: 'faint', side });
    }
  }
}

/** The priority an action acts at: switching and resting go before any move. */
function priorityOf(rules: Ruleset, b: Battler, action: Action): number {
  if (action.kind === 'switch' || action.kind === 'rest') return 10;
  if (action.kind === 'combo') return 0;
  return movesOf(rules, b.member)[action.index].priority;
}

/** Order for this turn: priority, then Initiative, then the visible tie-break. */
export function actionOrder(
  rules: Ruleset,
  state: BattleState,
  actions: [Action, Action],
): { order: [Side, Side]; tie: boolean } {
  const key = (side: Side) => {
    const b = activeBattler(state, side);
    return [priorityOf(rules, b, actions[side]), effectiveStat(b, 'initiative')] as const;
  };
  const [p0, i0] = key(0);
  const [p1, i1] = key(1);
  if (p0 !== p1) return { order: p0 > p1 ? [0, 1] : [1, 0], tie: false };
  if (i0 !== i1) return { order: i0 > i1 ? [0, 1] : [1, 0], tie: false };
  const first = state.firstOnTie;
  return { order: [first, other(first)], tie: true };
}

/** Resolves one turn where both sides act at once. */
export function playTurn(
  rules: Ruleset,
  state: BattleState,
  actions: [Action, Action],
): { state: BattleState; events: BattleEvent[] } {
  if (state.phase.kind !== 'choose')
    throw new Error(`Can't play a turn during ${state.phase.kind}`);
  for (const side of [0, 1] as Side[]) {
    if (!isLegal(rules, state, side, actions[side])) {
      throw new Error(`Illegal action for side ${side}: ${JSON.stringify(actions[side])}`);
    }
  }
  const turn = new Turn(rules, structuredClone(state));
  const { order, tie } = actionOrder(rules, turn.state, actions);
  if (tie) turn.state.firstOnTie = other(turn.state.firstOnTie);
  const fainted = new Set<Side>();
  const over = () => turn.state.teams.some((t) => t.battlers.every((b) => b.hp === 0));
  for (const side of order) {
    const action = actions[side];
    if (action.kind === 'switch') turn.switchIn(side, action.to);
    else if (action.kind === 'rest') {
      turn.events.push({ kind: 'rest', side });
      turn.changeEnergy(side, REST_ENERGY);
    } else if (action.kind === 'combo') turn.useCombo(side, action.id);
    else turn.useMove(side, action.index);
    pushFaints(turn, fainted);
    if (over()) break;
  }
  if (!over()) {
    turn.endOfTurn();
    pushFaints(turn, fainted);
  }
  turn.state.turn++;
  turn.settle();
  return turn.finish();
}

/** Sends in a replacement for a side whose active creature fainted. */
export function replaceFainted(
  rules: Ruleset,
  state: BattleState,
  side: Side,
  to: number,
): { state: BattleState; events: BattleEvent[] } {
  const phase = state.phase;
  if (phase.kind !== 'replace' || !phase.sides.includes(side)) {
    throw new Error(`Side ${side} has nothing to replace`);
  }
  if (!switchTargets(state, side).includes(to)) throw new Error(`Can't send in ${to}`);
  const turn = new Turn(rules, structuredClone(state));
  turn.switchIn(side, to);
  const rest = phase.sides.filter((s) => s !== side);
  turn.state.phase = rest.length > 0 ? { kind: 'replace', sides: rest } : { kind: 'choose' };
  return turn.finish();
}
