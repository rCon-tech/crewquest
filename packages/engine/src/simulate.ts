import { chooseAction, chooseReplacement, type Difficulty } from './cpu';
import {
  playTurn,
  replaceFainted,
  startBattle,
  type BattleState,
  type Entrant,
  type Side,
} from './engine';
import { Rng } from './rng';
import type { Ruleset } from './ruleset';

const MAX_TURNS = 300;

/** Plays a whole battle between two CPUs. Used for balance checks and tests. */
export function simulateBattle(
  rules: Ruleset,
  teams: [Entrant[], Entrant[]],
  seed: number,
  difficulty: [Difficulty, Difficulty] = ['normal', 'normal'],
): { state: BattleState; turns: number } {
  const cpuRng = new Rng(seed ^ 0x5bd1e995);
  const random = () => cpuRng.next();
  let { state } = startBattle(rules, teams, seed);
  while (state.phase.kind !== 'over') {
    if (state.turn > MAX_TURNS) throw new Error('Battle did not finish');
    if (state.phase.kind === 'replace') {
      const side = state.phase.sides[0];
      state = replaceFainted(
        rules,
        state,
        side,
        chooseReplacement(rules, state, side, difficulty[side], random),
      ).state;
      continue;
    }
    const actions = ([0, 1] as Side[]).map((side) =>
      chooseAction(rules, state, side, difficulty[side], random),
    ) as [ReturnType<typeof chooseAction>, ReturnType<typeof chooseAction>];
    state = playTurn(rules, state, actions).state;
  }
  return { state, turns: state.turn - 1 };
}
