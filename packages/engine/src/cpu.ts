import type { Move } from '@crewquest/pack-schema';
import {
  activeBattler,
  availableCombo,
  computeDamage,
  effectiveStat,
  legalActions,
  standing,
  switchTargets,
  type Action,
  type BattleState,
  type Battler,
  type Side,
} from './engine';
import { movesOf, type Ruleset } from './ruleset';

export type Difficulty = 'easy' | 'normal' | 'hard';

/** How often Normal picks a random move instead of its best one. */
export const NORMAL_SLIP = 0.5;

/** A float in [0, 1). */
export type Random = () => number;

const other = (side: Side): Side => (side === 0 ? 1 : 0);

/** What one point of energy is worth, as a share of the target's max Stamina. */
const ENERGY_WORTH = 0.05;

/** Total damage of one use, counting multi-hits, crew hits and partner bonuses. */
function expectedDamage(
  rules: Ruleset,
  state: BattleState,
  side: Side,
  user: Battler,
  target: Battler,
  move: Move,
): number {
  if (move.power === 0) return 0;
  const multi = move.effects.find((e) => e.kind === 'multi');
  const hits =
    multi?.kind === 'multi'
      ? multi.hits
      : move.effects.some((e) => e.kind === 'crew')
        ? standing(state, side)
        : 1;
  const partner = move.effects.find((e) => e.kind === 'partner');
  const factor =
    partner?.kind === 'partner' &&
    state.teams[side].battlers.some(
      (b) => b !== user && b.member.id === partner.partner && b.hp > 0,
    )
      ? partner.factor
      : 1;
  return computeDamage(rules, user, target, move, { factor }) * hits;
}

/** The most damage a battler can do to a target with a single move, ignoring energy. */
function threatFrom(rules: Ruleset, state: BattleState, side: Side, b: Battler, target: Battler) {
  return Math.max(
    ...movesOf(rules, b.member).map((m) => expectedDamage(rules, state, side, b, target, m)),
  );
}

/** How much a move is worth right now, in rough HP-equivalent units. */
function moveValue(rules: Ruleset, state: BattleState, side: Side, move: Move): number {
  const user = activeBattler(state, side);
  const target = activeBattler(state, other(side));
  const worth = target.stats.stamina * ENERGY_WORTH;
  const healthy = user.hp / user.stats.stamina;
  const damage = Math.min(expectedDamage(rules, state, side, user, target, move), target.hp);
  let value = damage;
  // Finishing the target off is worth more than the HP it had left.
  if (move.power > 0 && damage >= target.hp) value += target.stats.stamina * 0.3;
  for (const e of move.effects) {
    switch (e.kind) {
      case 'recoil':
        value -= damage * e.fraction * 0.5;
        break;
      case 'heal':
        value +=
          healthy < 0.6
            ? Math.min(user.stats.stamina - user.hp, user.stats.stamina * e.fraction) * 0.9
            : -5;
        break;
      case 'status':
        if (target.status === null) {
          value += target.stats.stamina * (e.status === 'asleep' ? 0.35 : 0.25) * e.chance;
        }
        break;
      case 'stat': {
        const subject = e.target === 'self' ? user : target;
        const stage = subject.stages[e.stat];
        const helpful = (e.target === 'self') === e.stages > 0;
        if (e.target === 'self' && e.stages < 0) value -= target.stats.stamina * 0.05;
        else if (helpful && Math.abs(stage) < 2 && (e.target === 'foe' || healthy > 0.5)) {
          if (e.stat === 'initiative') {
            const faster = effectiveStat(user, 'initiative') > effectiveStat(target, 'initiative');
            value += faster ? 2 : target.stats.stamina * 0.15 * e.chance;
          } else value += target.stats.stamina * 0.18 * e.chance * Math.abs(e.stages);
        }
        break;
      }
      case 'energy':
        value += Math.abs(e.amount) * worth;
        break;
      default:
        break;
    }
  }
  return value - move.cost * worth;
}

function bestAttack(
  rules: Ruleset,
  state: BattleState,
  side: Side,
): { action: Action; value: number } {
  const user = activeBattler(state, side);
  const target = activeBattler(state, other(side));
  const moves = movesOf(rules, user.member);
  let best: { action: Action; value: number } = { action: { kind: 'rest' }, value: 0 };
  for (const action of legalActions(rules, state, side)) {
    let value: number;
    if (action.kind === 'move') value = moveValue(rules, state, side, moves[action.index]);
    else if (action.kind === 'combo') {
      const found = availableCombo(rules, state, side)!;
      const mate = state.teams[side].battlers[found.partner];
      const banter = (effectiveStat(user, 'banter') + effectiveStat(mate, 'banter')) / 2;
      const damage = Math.min(
        computeDamage(rules, user, target, found.combo, { banter }),
        target.hp,
      );
      value =
        damage +
        (damage >= target.hp ? target.stats.stamina * 0.3 : 0) -
        found.combo.cost * target.stats.stamina * ENERGY_WORTH;
    } else continue;
    if (value > best.value) best = { action, value };
  }
  return best;
}

function randomMove(rules: Ruleset, state: BattleState, side: Side, random: Random): Action {
  const moves = legalActions(rules, state, side).filter(
    (a) => a.kind === 'move' || a.kind === 'combo',
  );
  if (moves.length === 0) return { kind: 'rest' };
  return moves[Math.floor(random() * moves.length)];
}

/** Picks an action for a CPU-controlled side. */
export function chooseAction(
  rules: Ruleset,
  state: BattleState,
  side: Side,
  difficulty: Difficulty,
  random: Random,
): Action {
  if (difficulty === 'easy') return randomMove(rules, state, side, random);
  if (difficulty === 'normal' && random() < NORMAL_SLIP)
    return randomMove(rules, state, side, random);
  const { action } = bestAttack(rules, state, side);
  if (difficulty === 'hard') {
    const team = state.teams[side];
    const me = activeBattler(state, side);
    const foe = activeBattler(state, other(side));
    const threat = threatFrom(rules, state, other(side), foe, me);
    const myBest = threatFrom(rules, state, side, me, foe);
    const canFinish = myBest >= foe.hp;
    // One that has just come in stays for a turn, or two Hard CPUs could swap back and forth.
    const justIn = me.cameIn === state.turn - 1;
    if (threat >= me.hp * 0.5 && !canFinish && !justIn) {
      const safer = switchTargets(state, side)
        .map((i) => ({
          i,
          threat:
            threatFrom(rules, state, other(side), foe, team.battlers[i]) / team.battlers[i].hp,
        }))
        .sort((a, b) => a.threat - b.threat)[0];
      if (safer && safer.threat < threat / me.hp / 2) return { kind: 'switch', to: safer.i };
    }
  }
  return action;
}

/** Picks which benched creature to send in after a faint. */
export function chooseReplacement(
  rules: Ruleset,
  state: BattleState,
  side: Side,
  difficulty: Difficulty,
  random: Random,
): number {
  const options = switchTargets(state, side);
  if (difficulty === 'easy' || (difficulty === 'normal' && random() < NORMAL_SLIP)) {
    return options[Math.floor(random() * options.length)];
  }
  const foe = activeBattler(state, other(side));
  const team = state.teams[side];
  const score = (i: number) => {
    const b = team.battlers[i];
    const dealt = threatFrom(rules, state, side, b, foe) / foe.hp;
    const taken = threatFrom(rules, state, other(side), foe, b) / b.hp;
    return dealt - taken;
  };
  return options.reduce((best, i) => (score(i) > score(best) ? i : best), options[0]);
}
