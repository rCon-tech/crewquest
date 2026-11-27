import { describe, expect, it } from 'vitest';
import {
  ENERGY_MAX,
  ENERGY_PER_TURN,
  ENERGY_START,
  REST_ENERGY,
  STREAK_MAX,
  activeBattler,
  computeDamage,
  legalActions,
  movesOf,
  playTurn,
  simulateBattle,
  startBattle,
  type Action,
} from '../src';
import { rules } from './helpers';

const R = rules();
const rest: Action = { kind: 'rest' };
const move = (index: number): Action => ({ kind: 'move', index });

describe('battles', () => {
  it('replay exactly from the same seed', () => {
    const a = simulateBattle(
      R,
      [
        ['priya', 'dev', 'jo'],
        ['sam', 'tom', 'ade'],
      ],
      42,
    );
    const b = simulateBattle(
      R,
      [
        ['priya', 'dev', 'jo'],
        ['sam', 'tom', 'ade'],
      ],
      42,
    );
    expect(a.state).toEqual(b.state);
    expect(a.state.phase.kind).toBe('over');
  });

  it('take teams of 1 to 3', () => {
    expect(() => startBattle(R, [['priya', 'dev', 'jo', 'sam'], ['tom']], 1)).toThrow();
    expect(() => startBattle(R, [[], ['tom']], 1)).toThrow();
  });

  it('reject an unknown cast id', () => {
    expect(() => startBattle(R, [['nobody'], ['tom']], 1)).toThrow(/Unknown cast member/);
  });

  it('every CPU battle finishes, across many seeds and every difficulty', () => {
    for (let seed = 0; seed < 100; seed++) {
      const { state } = simulateBattle(
        R,
        [
          ['marcus', 'niamh', 'jo'],
          ['priya', 'dev', 'ade'],
        ],
        seed,
        [(['easy', 'normal', 'hard'] as const)[seed % 3], 'hard'],
      );
      expect(state.phase.kind).toBe('over');
    }
  });
});

describe('damage', () => {
  it('has no random roll: the same hit always does the same damage', () => {
    const { state } = startBattle(R, [['jo'], ['tom']], 7);
    const jo = activeBattler(state, 0);
    const tom = activeBattler(state, 1);
    const snack = movesOf(R, jo.member)[0];
    const values = new Set(Array.from({ length: 5 }, () => computeDamage(R, jo, tom, snack)));
    expect(values.size).toBe(1);
  });

  it('matches what the move preview says', () => {
    // Name Drop has no side effects, so the HP lost is exactly the preview.
    const { state } = startBattle(R, [['tom'], ['jo']], 7);
    const tom = activeBattler(state, 0);
    const preview = computeDamage(R, tom, activeBattler(state, 1), movesOf(R, tom.member)[0]);
    const { state: next } = playTurn(R, state, [move(0), rest]);
    const jo = activeBattler(next, 1);
    expect(jo.stats.stamina - jo.hp).toBe(preview);
  });

  it('doubles super-effective hits (chaos into swagger)', () => {
    const { state } = startBattle(R, [['jo'], ['tom']], 7);
    const jo = activeBattler(state, 0);
    const tom = activeBattler(state, 1);
    const neutral = computeDamage(R, jo, tom, { power: 60, type: null }, { sameType: false });
    const superHit = computeDamage(R, jo, tom, { power: 60, type: 'chaos' }, { sameType: false });
    expect(superHit / neutral).toBeCloseTo(2, 1);
  });
});

describe('energy', () => {
  it('starts at ENERGY_START and refills by ENERGY_PER_TURN, up to ENERGY_MAX', () => {
    let { state } = startBattle(R, [['dev'], ['tom']], 1);
    expect(state.teams[0].energy).toBe(ENERGY_START);
    state = playTurn(R, state, [rest, rest]).state;
    expect(state.teams[0].energy).toBe(ENERGY_START + REST_ENERGY + ENERGY_PER_TURN);
    for (let i = 0; i < 5; i++) state = playTurn(R, state, [rest, rest]).state;
    expect(state.teams[0].energy).toBe(ENERGY_MAX);
  });

  it('a move costs energy, and one you cannot afford is not legal', () => {
    const { state } = startBattle(R, [['jo'], ['tom']], 1);
    // Fire Drill costs 4; Jo starts with 2.
    expect(legalActions(R, state, 0)).not.toContainEqual(move(2));
    expect(() => playTurn(R, state, [move(2), rest])).toThrow(/Illegal/);
    const { state: next } = playTurn(R, state, [move(1), rest]);
    expect(next.teams[0].energy).toBe(ENERGY_START - 2 + ENERGY_PER_TURN);
  });

  it('resting is always legal', () => {
    const { state } = startBattle(R, [['jo'], ['tom']], 1);
    state.teams[0].energy = 0;
    expect(legalActions(R, state, 0)).toContainEqual(rest);
  });

  it('an energy-drain move takes energy from the other side', () => {
    let { state } = startBattle(R, [['tom'], ['dev']], 1);
    // Tom's signature, Expense Account, costs 1 and drains 1.
    state = playTurn(R, state, [move(3), rest]).state;
    expect(state.teams[1].energy).toBe(ENERGY_START + REST_ENERGY - 1 + ENERGY_PER_TURN);
  });
});

describe('order', () => {
  it('higher Initiative goes first', () => {
    // Jo (90 base) is faster than Dev (60 base).
    const { state } = startBattle(R, [['dev'], ['jo']], 1);
    const { events } = playTurn(R, state, [move(0), move(0)]);
    const first = events.find((e) => e.kind === 'move');
    expect(first).toMatchObject({ side: 1 });
  });

  it('priority beats Initiative', () => {
    // Sam's Front of the Queue has priority +1; Jo is faster.
    const { state } = startBattle(R, [['sam'], ['jo']], 1);
    const { events } = playTurn(R, state, [move(3), move(0)]);
    expect(events.find((e) => e.kind === 'move')).toMatchObject({ side: 0 });
  });

  it('an exact tie goes to the side shown, and the tie-break then passes over', () => {
    let { state } = startBattle(R, [['priya'], ['priya']], 3);
    const first = state.firstOnTie;
    const r = playTurn(R, state, [move(0), move(0)]);
    expect(r.events.find((e) => e.kind === 'move')).toMatchObject({ side: first });
    expect(r.state.firstOnTie).toBe(first === 0 ? 1 : 0);
  });
});

describe('hot streaks', () => {
  it('build each turn you land a hit, up to the cap', () => {
    let { state } = startBattle(R, [['dev'], ['marcus']], 1);
    for (let i = 0; i < STREAK_MAX + 2; i++) state = playTurn(R, state, [move(0), rest]).state;
    expect(activeBattler(state, 0).streak).toBe(STREAK_MAX);
  });

  it('end when the creature does not land a hit', () => {
    let { state } = startBattle(R, [['dev'], ['marcus']], 1);
    state = playTurn(R, state, [move(0), rest]).state;
    expect(activeBattler(state, 0).streak).toBe(1);
    state = playTurn(R, state, [rest, rest]).state;
    expect(activeBattler(state, 0).streak).toBe(0);
  });

  it('end when it takes a super-effective hit', () => {
    // Priya (smarts/grind) hits Dev (chill) super effectively with Fun Fact.
    let { state } = startBattle(R, [['dev'], ['priya']], 1);
    state = playTurn(R, state, [move(0), rest]).state;
    expect(activeBattler(state, 0).streak).toBe(1);
    const { events } = playTurn(R, state, [rest, move(0)]);
    expect(events).toContainEqual({ kind: 'streak-broken', side: 0 });
  });
});

describe('statuses', () => {
  it('Flustered costs one more energy per move and wears off after 3 turns', () => {
    let { state } = startBattle(R, [['sam'], ['dev']], 1);
    state.teams[0].energy = 6;
    // Sam's Cold Shoulder always Flusters.
    state = playTurn(R, state, [move(2), rest]).state;
    const dev = activeBattler(state, 1);
    expect(dev.status).toBe('flustered');
    state.teams[1].energy = 1;
    // Lie-In costs 2, so 3 while Flustered.
    expect(legalActions(R, state, 1)).not.toContainEqual(move(1));
    for (let i = 0; i < 3; i++) state = playTurn(R, state, [rest, rest]).state;
    expect(activeBattler(state, 1).status).toBe(null);
  });

  it('a sleeper misses its turns', () => {
    let { state } = startBattle(R, [['dev'], ['tom']], 1);
    state.teams[0].battlers[0].status = 'asleep';
    state.teams[0].battlers[0].statusTurns = 2;
    const { events } = playTurn(R, state, [move(0), rest]);
    expect(events).toContainEqual({ kind: 'asleep', side: 0 });
    expect(events.some((e) => e.kind === 'move' && e.side === 0)).toBe(false);
  });
});

describe('group combos', () => {
  it('need both friends standing, and work once a battle', () => {
    let { state } = startBattle(
      R,
      [
        ['priya', 'dev'],
        ['tom', 'sam'],
      ],
      1,
    );
    state.teams[0].energy = 6;
    const combo: Action = { kind: 'combo', id: 'plan-b' };
    expect(legalActions(R, state, 0)).toContainEqual(combo);
    const r = playTurn(R, state, [combo, rest]);
    expect(r.events.some((e) => e.kind === 'combo')).toBe(true);
    state = r.state;
    state.teams[0].energy = 6;
    expect(legalActions(R, state, 0)).not.toContainEqual(combo);
  });

  it('are not offered without the partner', () => {
    const { state } = startBattle(R, [['priya', 'jo'], ['tom']], 1);
    state.teams[0].energy = 6;
    expect(legalActions(R, state, 0).some((a) => a.kind === 'combo')).toBe(false);
  });
});

describe('partner moves', () => {
  it('hit harder while the named partner is on the team', () => {
    const solo = startBattle(R, [['marcus'], ['tom']], 1).state;
    const duo = startBattle(R, [['marcus', 'niamh'], ['tom']], 1).state;
    const hitOf = (s: typeof solo) =>
      playTurn(R, s, [move(3), rest]).events.find((e) => e.kind === 'damage');
    const a = hitOf(solo);
    const b = hitOf(duo);
    expect(a?.kind === 'damage' && b?.kind === 'damage' && b.amount > a.amount).toBe(true);
  });
});
